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
 * Decides how the key that shows the channel of the call looks.
 * @param listedName The channel's name in the list of channels, when it has been read.
 * @param snapshot State of the connection and the call.
 * @returns The view to draw.
 */
export function describeActiveChannelKey(listedName: string | undefined, snapshot: BridgeSnapshot): KeyView {
	const call = connectedCall(snapshot);
	if ("image" in call) {
		return call;
	}
	if (!call.inCall) {
		return { image: "channel-idle", titleKey: "status.noCall.title" };
	}
	const name = call.roomName ?? listedName;
	return name === undefined ? { image: "warning", titleKey: "status.incompatible.title" } : { image: "channel-joined", name };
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
 * @param hasSpeakingBorder Whether to mark them while they speak.
 * @returns The view to draw.
 */
export function describePersonKey(
	person: CallPerson | undefined,
	avatar: string | undefined,
	snapshot: BridgeSnapshot,
	hasSpeakingBorder: boolean,
): KeyView {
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
	const isSpeaking = hasSpeakingBorder && person.speaking === true;
	const isPlain = !avatar && !person.muted && !person.deafened && !isSpeaking;
	return { image: silenced ? "person-muted" : "person", picture: isPlain ? undefined : drawPerson(person, avatar, isSpeaking), name };
}

const background = "#1e1f26";
const red = "#f2545b";
const blue = "#3b9dff";

/** What stands for someone without an avatar, as in `person.png`. */
const personGlyph = `<g transform="translate(38.4 12) scale(2.8)" fill="#f2f3f5"><circle cx="12" cy="8" r="4.5"/><path d="M3.5 20.5a8.5 6.5 0 0 1 17 0z"/></g>`;

/** Signs of the badge, on a 24 x 24 grid, as in the keys of the user's own microphone and sound. */
const micSign = `<rect x="9" y="3" width="6" height="11" rx="3" fill="${red}"/><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5V21M9 21h6" fill="none" stroke="${red}" stroke-width="2" stroke-linecap="round"/>`;
const soundSign = `<path d="M4 15v-3a8 8 0 0 1 16 0v3" fill="none" stroke="${red}" stroke-width="2" stroke-linecap="round"/><rect x="3" y="14" width="5" height="7" rx="2" fill="${red}"/><rect x="16" y="14" width="5" height="7" rx="2" fill="${red}"/>`;

/**
 * Draws someone over the whole key: their avatar, darker under the name, crossed out when this account
 * has silenced them, with a badge when they are muted or deafened and a border while they speak. Only
 * plain shapes, as Stream Deck and OpenDeck don't draw the same SVG otherwise.
 */
function drawPerson({ name, silenced: isSilenced, muted, deafened }: CallPerson, avatar: string | undefined, isSpeaking: boolean): string {
	const bandHeight = wrapTitle(name).includes("\n") ? 58 : 34;
	const picture = avatar
		? `<image width="144" height="144" xlink:href="${avatar}"/>
<rect y="${144 - bandHeight}" width="144" height="${bandHeight}" fill="${background}" fill-opacity="0.7"/>`
		: `<rect width="144" height="144" fill="${background}"/>${personGlyph}`;
	const silenced = `<rect width="144" height="144" fill="${background}" fill-opacity="0.55"/>
<path d="M44 16 100 76" fill="none" stroke="${background}" stroke-width="20" stroke-linecap="round"/>
<path d="M44 16 100 76" fill="none" stroke="${red}" stroke-width="10" stroke-linecap="round"/>`;
	// Speaking goes first: being crossed out already says they are silenced.
	const borderColor = isSpeaking ? blue : isSilenced ? red : undefined;
	const border = borderColor ? `<rect x="5" y="5" width="134" height="134" rx="18" fill="none" stroke="${borderColor}" stroke-width="8"/>` : "";
	// Deafened includes muted, as in Yapfast.
	const badge =
		deafened || muted
			? `<circle cx="112" cy="32" r="21" fill="${background}"/>
<g transform="translate(96.4 16.4) scale(1.3)">${deafened ? soundSign : micSign}<path d="M4 3.5 20 20.5" stroke="${background}" stroke-width="5" stroke-linecap="round"/><path d="M4 3.5 20 20.5" stroke="${red}" stroke-width="2" stroke-linecap="round"/></g>`
			: "";
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="144" height="144" viewBox="0 0 144 144">
${picture}
${isSilenced ? silenced : ""}${border}${badge}</svg>`;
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
