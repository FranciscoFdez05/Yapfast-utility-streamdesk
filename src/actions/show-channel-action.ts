import { action, type KeyDownEvent } from "@elgato/streamdeck";

import { launchApp, locateYapfast } from "../app/yapfast-app";
import { describeActiveChannelKey } from "../ui/key-view";
import { type ActionServices, BridgeAction } from "./bridge-action";
import type { OpenSettings } from "./open-app-action";

/**
 * Shows the channel of the call. A press brings Yapfast to the front: it lets no plugin open a
 * conversation without a click in its own window.
 */
@action({ UUID: "com.franciscofdez05.yapfast-utility-streamdesk.channel" })
export class ShowChannelAction extends BridgeAction<OpenSettings> {
	constructor(services: ActionServices) {
		super(services, (snapshot) => describeActiveChannelKey(services.channelNames.get(snapshot.call?.room ?? ""), snapshot));
	}

	override async onKeyDown(ev: KeyDownEvent<OpenSettings>): Promise<void> {
		try {
			await launchApp(await locateYapfast((ev.payload.settings as OpenSettings | null)?.appPath));
		} catch (error) {
			this.services.reportError(error);
			await ev.action.showAlert();
		}
	}
}
