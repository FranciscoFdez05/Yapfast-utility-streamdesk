import {
	type DidReceiveSettingsEvent,
	type KeyAction,
	type SendToPluginEvent,
	SingletonAction,
	type WillAppearEvent,
	type WillDisappearEvent,
} from "@elgato/streamdeck";
import type { JsonObject, JsonValue } from "@elgato/utils";

import type { BridgeMonitor, BridgeSnapshot } from "../bridge/bridge-monitor";
import type { BridgeCommand } from "../bridge/protocol";
import type { SoundLibrary } from "../settings/sound-library";
import { type KeyImage, type KeyView, wrapTitle } from "../ui/key-view";

/** What every action needs, handed over by `plugin.ts`. */
export type ActionServices = {
	monitor: BridgeMonitor;
	/** Names of the voice channels seen so far, by id. */
	channelNames: Map<string, string>;
	soundLibrary: SoundLibrary;
	images: Readonly<Record<KeyImage, string>>;
	translate: (key: string) => string;
	reportError: (error: unknown) => void;
	sendStatus: () => Promise<void>;
};

/** Base of the actions: draws the keys from the bridge's state and runs commands on it. */
export abstract class BridgeAction<T extends JsonObject = JsonObject> extends SingletonAction<T> {
	/** Last view sent to each key. Speaking changes often, and OpenDeck saves the profile on every image. */
	private readonly drawnViews = new Map<string, string>();
	/** Settings of each key on screen. */
	protected readonly keySettings = new Map<string, T>();

	/**
	 * @param services Shared services.
	 * @param describe Decides how a key looks, from its settings, the state and its id.
	 */
	constructor(
		protected readonly services: ActionServices,
		private readonly describe: (snapshot: BridgeSnapshot, settings: T, keyId: string) => KeyView,
	) {
		super();
		services.monitor.onChange(() => this.redraw());
	}

	/** Draws every key whose view has changed. */
	protected redraw(): void {
		for (const action of this.actions) {
			if (action.isKey()) {
				void this.draw(action);
			}
		}
	}

	override async onWillAppear(ev: WillAppearEvent<T>): Promise<void> {
		this.drawnViews.delete(ev.action.id);
		this.keySettings.set(ev.action.id, ev.payload.settings);
		if (ev.action.isKey()) {
			await this.draw(ev.action);
		}
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<T>): Promise<void> {
		this.keySettings.set(ev.action.id, ev.payload.settings);
		if (ev.action.isKey()) {
			await this.draw(ev.action);
		}
	}

	override onWillDisappear(ev: WillDisappearEvent<T>): Promise<void> | void {
		this.drawnViews.delete(ev.action.id);
		this.keySettings.delete(ev.action.id);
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
		const view = this.describe(this.services.monitor.snapshot, this.keySettings.get(action.id) ?? ({} as T), action.id);
		const title = view.titleKey ? this.services.translate(view.titleKey) : view.name && wrapTitle(view.name);
		const image = view.picture ?? this.services.images[view.image];
		const signature = `${view.picture ?? view.image}|${title ?? ""}`;
		if (this.drawnViews.get(action.id) === signature) {
			return;
		}
		this.drawnViews.set(action.id, signature);
		await Promise.all([
			action.setImage(image),
			// Without a title of ours, the user's own shows again.
			action.setTitle(title),
		]);
	}
}
