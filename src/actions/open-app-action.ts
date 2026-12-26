import { action, type KeyDownEvent } from "@elgato/streamdeck";

import { launchApp, locateYapfast } from "../app/yapfast-app";
import { type ActionServices, BridgeAction } from "./bridge-action";

/** `appPath` is for a Yapfast that isn't where its installer puts it. */
export type OpenSettings = {
	appPath?: string;
};

/** Opens Yapfast, or brings its window to the front. It needs no connection: a closed Yapfast is what it is for. */
@action({ UUID: "com.franciscofdez05.yapfast-utility-streamdesk.open" })
export class OpenAppAction extends BridgeAction<OpenSettings> {
	constructor(services: ActionServices) {
		super(services, () => ({ image: "open" }));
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
