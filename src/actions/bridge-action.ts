import {
	type KeyAction,
	type SendToPluginEvent,
	SingletonAction,
	type WillAppearEvent,
	type WillDisappearEvent,
} from "@elgato/streamdeck";
import type { JsonObject, JsonValue } from "@elgato/utils";

import type { BridgeMonitor } from "../bridge/bridge-monitor";
import type { BridgeCommand } from "../bridge/protocol";
import { describeKey, type KeyImage, type KeySubject } from "../ui/key-view";

/** What every action needs, handed over by `plugin.ts`. */
export type ActionServices = {
	monitor: BridgeMonitor;
	images: Readonly<Record<KeyImage, string>>;
	translate: (key: string) => string;
	reportError: (error: unknown) => void;
	sendStatus: () => Promise<void>;
};

/** Base of the actions: draws the keys from the bridge's state and runs commands on it. */
export abstract class BridgeAction<T extends JsonObject = JsonObject> extends SingletonAction<T> {
	/** Last view sent to each key. Speaking changes often, and OpenDeck saves the profile on every image. */
	private readonly drawnViews = new Map<string, string>();

	/**
	 * @param services Shared services.
	 * @param subject What this action's keys show.
	 */
	constructor(
		protected readonly services: ActionServices,
		private readonly subject: KeySubject,
	) {
		super();
		services.monitor.onChange(() => {
			for (const action of this.actions) {
				if (action.isKey()) {
					void this.draw(action);
				}
			}
		});
	}

	override async onWillAppear(ev: WillAppearEvent<T>): Promise<void> {
		this.drawnViews.delete(ev.action.id);
		if (ev.action.isKey()) {
			await this.draw(ev.action);
		}
	}

	override onWillDisappear(ev: WillDisappearEvent<T>): Promise<void> | void {
		this.drawnViews.delete(ev.action.id);
	}

	override async onSendToPlugin(ev: SendToPluginEvent<JsonValue, T>): Promise<void> {
		const payload = ev.payload;
		if (typeof payload === "object" && payload !== null && "event" in payload && payload.event === "getStatus") {
			await this.services.sendStatus();
		}
	}

	/**
	 * Runs a command for a key, with the alert sign on it when it fails.
	 * @param action Key that was pressed.
	 * @param command What to do.
	 * @returns Whether it was done.
	 */
	protected async runFor(action: KeyAction<T>, command: BridgeCommand): Promise<boolean> {
		try {
			await this.services.monitor.run(command);
			return true;
		} catch (error) {
			this.services.reportError(error);
			await action.showAlert();
			return false;
		}
	}

	private async draw(action: KeyAction<T>): Promise<void> {
		const view = describeKey(this.subject, this.services.monitor.snapshot);
		const signature = `${view.image}|${view.titleKey ?? ""}`;
		if (this.drawnViews.get(action.id) === signature) {
			return;
		}
		this.drawnViews.set(action.id, signature);
		await Promise.all([
			action.setImage(this.services.images[view.image]),
			// Without a title of ours, the user's own shows again.
			action.setTitle(view.titleKey && this.services.translate(view.titleKey)),
		]);
	}
}
