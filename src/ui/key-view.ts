import type { BridgeSnapshot } from "../bridge/bridge-monitor";

/** What a key is about. */
export type KeySubject = "microphone" | "sound" | "call";

/** Images under `imgs/keys`, by file name. */
export const keyImages = [
	"mic-on",
	"mic-speaking",
	"mic-muted",
	"mic-idle",
	"sound-on",
	"sound-off",
	"sound-idle",
	"call-leave",
	"call-idle",
	"offline",
	"warning",
] as const;

export type KeyImage = (typeof keyImages)[number];

/** How a key looks: an image and, when something needs saying, the localization key of its title. */
export type KeyView = {
	image: KeyImage;
	titleKey?: string;
};

const idleImages: Readonly<Record<KeySubject, KeyImage>> = {
	microphone: "mic-idle",
	sound: "sound-idle",
	call: "call-idle",
};

/**
 * Decides how a key looks.
 * @param subject What the key is about.
 * @param snapshot State of the connection and the call.
 * @returns The view to draw.
 */
export function describeKey(subject: KeySubject, snapshot: BridgeSnapshot): KeyView {
	const { status, call } = snapshot;
	if (status === "connecting") {
		return { image: "offline" };
	}
	if (status !== "connected" || !call) {
		return { image: "warning", titleKey: `status.${status}.title` };
	}
	if (!call.inCall) {
		return { image: idleImages[subject], titleKey: "status.noCall.title" };
	}

	switch (subject) {
		case "microphone":
			if (call.muted || call.deafened || call.serverMuted) {
				return { image: "mic-muted" };
			}
			return { image: call.speaking ? "mic-speaking" : "mic-on" };
		case "sound":
			return { image: call.deafened ? "sound-off" : "sound-on" };
		case "call":
			return { image: "call-leave" };
	}
}
