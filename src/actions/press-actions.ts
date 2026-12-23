import { action, type KeyDownEvent } from "@elgato/streamdeck";

import { describeKey } from "../ui/key-view";
import { type ActionServices, BridgeAction } from "./bridge-action";

/** Mutes the microphone, or unmutes it. */
@action({ UUID: "com.franciscofdez05.yapfast-utility-streamdesk.mute" })
export class ToggleMuteAction extends BridgeAction {
	constructor(services: ActionServices) {
		super(services, (snapshot) => describeKey("microphone", snapshot));
	}

	override async onKeyDown(ev: KeyDownEvent): Promise<void> {
		await this.runFor(ev.action, "toggleMute");
	}
}

/** Deafens the account, or undeafens it. */
@action({ UUID: "com.franciscofdez05.yapfast-utility-streamdesk.deafen" })
export class ToggleDeafenAction extends BridgeAction {
	constructor(services: ActionServices) {
		super(services, (snapshot) => describeKey("sound", snapshot));
	}

	override async onKeyDown(ev: KeyDownEvent): Promise<void> {
		await this.runFor(ev.action, "toggleDeafen");
	}
}

/** Leaves the call. */
@action({ UUID: "com.franciscofdez05.yapfast-utility-streamdesk.leave" })
export class LeaveCallAction extends BridgeAction {
	constructor(services: ActionServices) {
		super(services, (snapshot) => describeKey("call", snapshot));
	}

	override async onKeyDown(ev: KeyDownEvent): Promise<void> {
		await this.runFor(ev.action, "leaveCall");
	}
}
