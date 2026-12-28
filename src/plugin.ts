import streamDeck from "@elgato/streamdeck";

import type { ActionServices } from "./actions/bridge-action";
import { HoldMicrophoneAction } from "./actions/hold-microphone-action";
import { JoinChannelAction } from "./actions/join-channel-action";
import { OpenAppAction } from "./actions/open-app-action";
import { PersonAction } from "./actions/person-action";
import { PlaySoundAction } from "./actions/play-sound-action";
import { LeaveCallAction, ToggleDeafenAction, ToggleMuteAction } from "./actions/press-actions";
import { ShowChannelAction } from "./actions/show-channel-action";
import { BridgeClient } from "./bridge/bridge-client";
import { BridgeMonitor } from "./bridge/bridge-monitor";
import { parseConnectionSettings } from "./settings/connection-settings";
import { SoundLibrary } from "./settings/sound-library";
import { loadKeyImages } from "./ui/image-library";

// Finer levels write every message to the log, the settings with the token among them.
streamDeck.logger.setLevel("info");

const reportError = (error: unknown): void => {
	streamDeck.logger.warn(error instanceof Error ? error.message : String(error));
};
const monitor = new BridgeMonitor((settings) => new BridgeClient(settings), reportError);
const translate = (key: string): string => streamDeck.i18n.translate(key);

/** Tells the open property inspector, if any, how the connection is. */
const sendStatus = async (): Promise<void> => {
	const { status } = monitor.snapshot;
	await streamDeck.ui.sendToPropertyInspector({
		event: "status",
		isConnected: status === "connected",
		message: translate(`status.${status}.detail`),
	});
};

const services: ActionServices = {
	monitor,
	channelNames: new Map(),
	soundLibrary: new SoundLibrary(),
	// Both programs start the plugin in its own folder.
	images: loadKeyImages(process.cwd()),
	translate,
	reportError,
	sendStatus,
};

streamDeck.actions.registerAction(new ToggleMuteAction(services));
streamDeck.actions.registerAction(new ToggleDeafenAction(services));
streamDeck.actions.registerAction(new HoldMicrophoneAction(services));
streamDeck.actions.registerAction(new LeaveCallAction(services));
streamDeck.actions.registerAction(new JoinChannelAction(services));
streamDeck.actions.registerAction(new PlaySoundAction(services));
const personAction = new PersonAction(services);
streamDeck.actions.registerAction(personAction);
streamDeck.actions.registerAction(new ShowChannelAction(services));
streamDeck.actions.registerAction(new OpenAppAction(services));

streamDeck.system.onApplicationDidLaunch(() => monitor.setAppRunning(true));
streamDeck.system.onApplicationDidTerminate(() => monitor.setAppRunning(false));
streamDeck.ui.onDidAppear(() => void sendStatus());
monitor.onChange(() => void sendStatus());

let lastSettings = "";
streamDeck.settings.onDidReceiveGlobalSettings((ev) => applySettings(ev.settings));

await streamDeck.connect();
applySettings(await streamDeck.settings.getGlobalSettings());

/**
 * Connects with the stored settings. The same ones arrive more than once, as OpenDeck also sends the
 * event for settings that were asked for.
 * @param stored Global settings.
 */
function applySettings(stored: Parameters<typeof parseConnectionSettings>[0]): void {
	services.soundLibrary.load(stored);
	// Shown until the user says otherwise.
	personAction.showSpeaking(stored.showSpeaking !== false);
	const settings = parseConnectionSettings(stored);
	const signature = JSON.stringify(settings ?? null);
	if (signature !== lastSettings) {
		lastSettings = signature;
		monitor.configure(settings);
	}
}
