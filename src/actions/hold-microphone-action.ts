import { action, type KeyDownEvent, type KeyUpEvent, type WillDisappearEvent } from "@elgato/streamdeck";
import { setTimeout as wait } from "node:timers/promises";

import type { BridgeCommand } from "../bridge/protocol";
import { releaseRetryDelaysMs } from "../config";
import { describeKey } from "../ui/key-view";
import { type ActionServices, BridgeAction } from "./bridge-action";

/** `talk` opens the microphone while the key is held; `mute` closes it. */
export type HoldSettings = {
	mode?: "talk" | "mute";
};

/** Opens or closes the microphone for as long as the key is held. */
@action({ UUID: "com.franciscofdez05.yapfast-utility-streamdesk.hold" })
export class HoldMicrophoneAction extends BridgeAction<HoldSettings> {
	/** What ends each hold, by key, known once its press is done. `undefined` when there is nothing to undo. */
	private readonly releases = new Map<string, Promise<BridgeCommand | undefined>>();

	constructor(services: ActionServices) {
		super(services, (snapshot) => describeKey("microphone", snapshot));
	}

	override async onKeyDown(ev: KeyDownEvent<HoldSettings>): Promise<void> {
		if ((ev.payload.settings as HoldSettings | null)?.mode === "mute") {
			// Opening the microphone is only right if it is known to have been open, and this key closed it.
			const wasOpen = this.services.monitor.snapshot.call?.muted === false;
			const press = this.runFor(ev.action, "muteOn");
			this.releases.set(
				ev.action.id,
				press.then((isDone) => (isDone && wasOpen ? "muteOff" : undefined)),
			);
			await press;
			return;
		}

		// The release stays even if the press fails: it may have been carried out without an answer, and
		// closing the microphone is always the safe side.
		this.releases.set(ev.action.id, Promise.resolve("muteOn"));
		await this.runFor(ev.action, "muteOff");
	}

	override async onKeyUp(ev: KeyUpEvent<HoldSettings>): Promise<void> {
		if (!(await this.release(ev.action.id))) {
			await ev.action.showAlert();
		}
	}

	/** OpenDeck sends no key up when the profile changes with the key held, only this. */
	override async onWillDisappear(ev: WillDisappearEvent<HoldSettings>): Promise<void> {
		await super.onWillDisappear(ev);
		await this.release(ev.action.id);
	}

	/**
	 * Ends a hold, insisting for a moment if the bridge fails.
	 * @param actionId Key that was held.
	 * @returns Whether the microphone is as it should be.
	 */
	private async release(actionId: string): Promise<boolean> {
		const release = this.releases.get(actionId);
		this.releases.delete(actionId);
		const command = await release;
		if (!command) {
			return true;
		}

		for (const delayMs of [...releaseRetryDelaysMs, undefined]) {
			try {
				await this.services.monitor.run(command);
				return true;
			} catch (error) {
				this.services.reportError(error);
				const { status, call } = this.services.monitor.snapshot;
				if (status === "connected" && !call?.inCall) {
					// Outside a call there is no microphone left open.
					return true;
				}
				// A new hold on the same key brings its own release.
				if (delayMs === undefined || this.releases.has(actionId)) {
					return false;
				}
				await wait(delayMs);
			}
		}
		return false;
	}
}
