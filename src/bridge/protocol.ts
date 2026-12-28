import { supportedProtocol } from "../config";

/** Someone else in the call. */
export type CallPerson = {
	id: string;
	name: string;
	/** Whether their microphone is off, by them or by the server. An older Yapfast plugin says none of these three. */
	muted?: boolean;
	deafened?: boolean;
	speaking?: boolean;
	/** Whether this account has silenced them for itself. */
	silenced: boolean;
	/** Address of their avatar, which tells one picture from the next, when Yapfast knows it. */
	avatar?: string | null;
};

/** The call, as the Yapfast plugin reports it. */
export type CallState = {
	revision: string;
	inCall: boolean;
	/** Voice channel of the call. */
	room?: string;
	/** Name of that channel. An older Yapfast plugin doesn't say. */
	roomName?: string;
	/** Voice channel that waits for the user's yes in Yapfast. */
	pendingRoom?: string;
	muted: boolean;
	deafened: boolean;
	serverMuted: boolean;
	speaking: boolean;
	/** Everyone else in the call. An older Yapfast plugin doesn't say. */
	people?: CallPerson[];
	/** The watched voice channels with someone in. An older Yapfast plugin doesn't say. */
	occupied?: string[];
};

/** What a key can ask for, and the route that does it. */
export const commandPaths = {
	toggleMute: "/v1/mute/toggle",
	muteOn: "/v1/mute/on",
	muteOff: "/v1/mute/off",
	toggleDeafen: "/v1/deafen/toggle",
	leaveCall: "/v1/call/leave",
} as const;

/** A command with nothing to add, or one about a channel, a sound or a person. */
export type BridgeCommand = keyof typeof commandPaths | { joinRoom: string } | { playSound: string } | { togglePerson: string };

/** A voice channel the account may join. */
export type VoiceRoom = {
	id: string;
	name: string;
	server: string;
};

/**
 * Finds the route of a command.
 * @param command What to do.
 * @returns Path and query to post to.
 */
export function pathOf(command: BridgeCommand): string {
	if (typeof command === "string") {
		return commandPaths[command];
	}
	if ("joinRoom" in command) {
		return `/v1/call/join?room=${encodeURIComponent(command.joinRoom)}`;
	}
	return "playSound" in command
		? `/v1/sound/play?sound=${encodeURIComponent(command.playSound)}`
		: `/v1/person/toggle?person=${encodeURIComponent(command.togglePerson)}`;
}

/**
 * Reads an avatar's answer.
 * @param value Decoded body of the answer.
 * @returns The picture as a data URI.
 * @throws {BridgeError} `refused` when it isn't a PNG.
 */
export function parseAvatar(value: unknown): string {
	const picture = (value as { picture?: unknown } | undefined)?.picture;
	// Every PNG starts like this in base64. It goes inside an SVG, so nothing else may.
	if (typeof picture !== "string" || !/^iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(picture)) {
		throw new BridgeError("refused", "the avatar isn't a PNG");
	}
	return `data:image/png;base64,${picture}`;
}

/** Why the bridge could not be used. */
export type BridgeFailure = "unreachable" | "unauthorized" | "incompatible" | "notResponding" | "notInCall" | "refused" | "commandFailed";

/** A failed exchange with the bridge, named by what the user can do about it. */
export class BridgeError extends Error {
	/**
	 * @param failure What went wrong.
	 * @param detail Text for the log. It must never hold the token.
	 */
	constructor(
		public readonly failure: BridgeFailure,
		detail: string,
	) {
		super(`${failure}: ${detail}`);
		this.name = "BridgeError";
	}
}

/**
 * Reads a state answer.
 * @param value Decoded body of the answer.
 * @returns The state.
 * @throws {BridgeError} `incompatible` when the body is not a state of a supported protocol, which is
 * also what another program listening on the same port looks like.
 */
export function parseCallState(value: unknown): CallState {
	const body = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
	if (body.protocol !== supportedProtocol || typeof body.revision !== "string") {
		throw new BridgeError("incompatible", `unexpected protocol ${String(body.protocol)}`);
	}

	return {
		revision: body.revision,
		inCall: body.inCall === true,
		room: typeof body.room === "string" ? body.room : undefined,
		roomName: typeof body.roomName === "string" ? body.roomName : undefined,
		pendingRoom: typeof body.pendingRoom === "string" ? body.pendingRoom : undefined,
		muted: body.muted === true,
		deafened: body.deafened === true,
		serverMuted: body.serverMuted === true,
		speaking: body.speaking === true,
		people: Array.isArray(body.people) ? body.people.filter(isPerson) : undefined,
		occupied: Array.isArray(body.occupied) ? body.occupied.filter((room) => typeof room === "string") : undefined,
	};
}

function isPerson(value: unknown): value is CallPerson {
	const person = value as Partial<CallPerson> | null | undefined;
	return typeof person?.id === "string" && typeof person.name === "string" && typeof person.silenced === "boolean";
}

/**
 * Reads the list of voice channels.
 * @param value Decoded body of the answer.
 * @returns The channels, without the entries that aren't one.
 */
export function parseRooms(value: unknown): VoiceRoom[] {
	const rooms = (value as { rooms?: unknown } | undefined)?.rooms;
	return (Array.isArray(rooms) ? rooms : []).filter(
		(room): room is VoiceRoom => typeof room?.id === "string" && typeof room.name === "string" && typeof room.server === "string",
	);
}
