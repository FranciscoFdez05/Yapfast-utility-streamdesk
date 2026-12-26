/** `room` is picked from the list; `link` is typed and goes first. */
export type JoinSettings = {
	room?: string;
	link?: string;
};

/** `sound` is an id. The first keys had `custom` there and the id in `soundId`. */
export type SoundSettings = {
	sound?: string;
	soundId?: string;
};

/**
 * Finds the voice channel of a key.
 * @param settings Settings of the key, which a damaged profile may have as `null`.
 * @returns Yapfast's id for the channel, or `undefined` when there is none or the link isn't a server channel's.
 */
export function parseRoom(settings: JoinSettings | null): string | undefined {
	const { room, link } = settings ?? {};
	const typed = String(link ?? "").trim();
	if (typed === "") {
		return room || undefined;
	}
	const ids = /^(?:https:\/\/(?:\w+\.)?discord\.com\/channels\/|discord:)(\d{1,20})[/:](\d{1,20})\/?$/.exec(typed);
	return ids ? `discord:${ids[1]}:${ids[2]}` : undefined;
}

/**
 * Finds the soundboard sound of a key.
 * @param settings Settings of the key, which a damaged profile may have as `null`.
 * @returns The sound's id, or `undefined` when there is none.
 */
export function parseSound(settings: SoundSettings | null): string | undefined {
	const { sound, soundId } = settings ?? {};
	return parseSoundId(sound === "custom" ? soundId : sound);
}

/**
 * Reads a sound's id as typed.
 * @param typed The id, or the address of the sound's file.
 * @returns The id, or `undefined` when it isn't one.
 */
export function parseSoundId(typed: unknown): string | undefined {
	return /^(?:https:\/\/cdn\.discordapp\.com\/soundboard-sounds\/)?(\d{1,20})$/.exec(String(typed ?? "").trim())?.[1];
}
