import type { BridgeSnapshot } from "../bridge/bridge-monitor";
import type { CallPerson, CallState } from "../bridge/protocol";

/** What a key is about. */
export type KeySubject = "microphone" | "sound" | "call";

/** The channel or the sound a key was given, if any. */
export type KeyTarget = string | undefined;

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
	"channel",
	"channel-joined",
	"channel-occupied",
	"channel-idle",
	"effect",
	"effect-idle",
	"person",
	"person-muted",
	"person-idle",
	"open",
	"offline",
	"warning",
] as const;

export type KeyImage = (typeof keyImages)[number];

/** How a key looks: an image and a title, which is the localization key of a message or, without one, a name. */
export type KeyView = {
	image: KeyImage;
	/** Data URI drawn in place of `image`. */
	picture?: string;
	titleKey?: string;
	name?: string;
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
	const call = connectedCall(snapshot);
	if ("image" in call) {
		return call;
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

/**
 * Decides how a key that joins a voice channel looks.
 * @param room The key's channel.
 * @param name The channel's name, when it is known.
 * @param snapshot State of the connection and the call.
 * @returns The view to draw.
 */
export function describeChannelKey(room: KeyTarget, name: string | undefined, snapshot: BridgeSnapshot): KeyView {
	const call = connectedCall(snapshot);
	if ("image" in call) {
		return call;
	}
	if (!room) {
		return { image: "channel-idle", titleKey: "status.noChannel.title" };
	}
	if (call.pendingRoom === room) {
		return { image: "channel-idle", titleKey: "status.confirmJoin.title" };
	}
	if (call.room === room) {
		return { image: "channel-joined", name };
	}
	return { image: call.occupied?.includes(room) ? "channel-occupied" : "channel", name };
}

/**
 * Decides how a key that plays a soundboard sound looks.
 * @param sound The key's sound.
 * @param name The sound's name, when it is known.
 * @param snapshot State of the connection and the call.
 * @returns The view to draw.
 */
export function describeSoundKey(sound: KeyTarget, name: string | undefined, snapshot: BridgeSnapshot): KeyView {
	const call = connectedCall(snapshot);
	if ("image" in call) {
		return call;
	}
	if (!sound) {
		return { image: "effect-idle", titleKey: "status.noSound.title" };
	}
	if (!call.inCall) {
		return name ? { image: "effect-idle", name } : { image: "effect-idle", titleKey: "status.noCall.title" };
	}
	// Discord plays no sounds for someone deafened or muted by the server.
	return { image: call.deafened || call.serverMuted ? "effect-idle" : "effect", name };
}

/**
 * Decides how a key that silences someone looks.
 * @param person Who the key is about, if there is anyone left for it.
 * @param avatar Their avatar as a data URI, once it is read.
 * @param snapshot State of the connection and the call.
 * @returns The view to draw.
 */
export function describePersonKey(person: CallPerson | undefined, avatar: string | undefined, snapshot: BridgeSnapshot): KeyView {
	const call = connectedCall(snapshot);
	if ("image" in call) {
		return call;
	}
	if (!call.people) {
		return { image: "warning", titleKey: "status.incompatible.title" };
	}
	if (!call.inCall) {
		return { image: "person-idle", titleKey: "status.noCall.title" };
	}
	if (!person) {
		return { image: "person-idle" };
	}
	const { name, silenced } = person;
	return { image: silenced ? "person-muted" : "person", picture: avatar && drawAvatar(avatar, name, silenced), name };
}

/**
 * Draws an avatar over the whole key, darker under the name, and crossed out when silenced. Only
 * plain shapes, as Stream Deck and OpenDeck don't draw the same SVG otherwise.
 */
function drawAvatar(avatar: string, name: string, isSilenced: boolean): string {
	const bandHeight = wrapTitle(name).includes("\n") ? 58 : 34;
	const silenced = `<rect width="144" height="144" fill="#1e1f26" fill-opacity="0.55"/>
<path d="M44 16 100 76" fill="none" stroke="#1e1f26" stroke-width="20" stroke-linecap="round"/>
<path d="M44 16 100 76" fill="none" stroke="#f2545b" stroke-width="10" stroke-linecap="round"/>
<rect x="5" y="5" width="134" height="134" rx="18" fill="none" stroke="#f2545b" stroke-width="8"/>`;
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="144" height="144" viewBox="0 0 144 144">
<image width="144" height="144" xlink:href="${avatar}"/>
<rect y="${144 - bandHeight}" width="144" height="${bandHeight}" fill="#1e1f26" fill-opacity="0.7"/>
${isSilenced ? silenced : ""}</svg>`;
	return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/** What fits under the picture of a key. */
const titleLines = 2;
const titleLineLength = 9;

/**
 * Breaks a name into the lines of a key's title, cutting what doesn't fit.
 * @param name Name of a channel or a sound.
 * @returns The title.
 */
export function wrapTitle(name: string): string {
	const lines: string[] = [];
	for (const word of name.trim().split(/\s+/)) {
		const last = lines.at(-1);
		if (last !== undefined && [...last, ...word].length < titleLineLength) {
			lines[lines.length - 1] = `${last} ${word}`;
		} else {
			lines.push(word);
		}
	}
	const hasMore = lines.length > titleLines;
	return lines
		.slice(0, titleLines)
		.map((line, index) => {
			// By code points, so an emoji isn't cut in half.
			const letters = [...line];
			const isCut = letters.length > titleLineLength || (hasMore && index === titleLines - 1);
			return isCut ? `${letters.slice(0, titleLineLength - 1).join("")}…` : line;
		})
		.join("\n");
}

/** The call, or how every key looks while there is no connection to know it by. */
function connectedCall({ status, call }: BridgeSnapshot): CallState | KeyView {
	if (status === "connecting") {
		return { image: "offline" };
	}
	return status === "connected" && call ? call : { image: "warning", titleKey: `status.${status}.title` };
}
