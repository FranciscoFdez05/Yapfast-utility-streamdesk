import type { JsonObject } from "@elgato/utils";

import { parseSoundId } from "./key-settings";

/** A sound the user added: Yapfast doesn't tell plugins which ones a server has. */
export type SavedSound = {
	id: string;
	name: string;
	server: string;
};

/** Discord's own sounds. Their files 6 and 7 are the same one. `key` finds the name in the localization. */
export const discordSounds = [
	{ id: "1", key: "quack", emoji: "🦆" },
	{ id: "2", key: "airhorn", emoji: "📣" },
	{ id: "3", key: "cricket", emoji: "🦗" },
	{ id: "4", key: "golfClap", emoji: "👏" },
	{ id: "5", key: "sadHorn", emoji: "🎺" },
	{ id: "7", key: "baDumTss", emoji: "🥁" },
] as const;

const longestText = 60;

/** The sounds the user added, which every key shares. */
export class SoundLibrary {
	private saved: readonly SavedSound[] = [];
	private readonly listeners = new Set<() => void>();

	/** The sounds, in the order they were added. */
	get sounds(): readonly SavedSound[] {
		return this.saved;
	}

	/**
	 * Listens for changes.
	 * @param listener Called after each one.
	 */
	onChange(listener: () => void): void {
		this.listeners.add(listener);
	}

	/**
	 * Takes the sounds from the global settings.
	 * @param stored Settings as stored.
	 */
	load(stored: JsonObject): void {
		const next = (Array.isArray(stored.sounds) ? stored.sounds : []).map(readSound).filter((sound) => sound !== undefined);
		if (JSON.stringify(next) !== JSON.stringify(this.saved)) {
			this.saved = next;
			for (const listener of this.listeners) {
				listener();
			}
		}
	}

	/**
	 * Finds a sound.
	 * @param id The sound's id.
	 * @returns The sound, if the user added it.
	 */
	find(id: string | undefined): SavedSound | undefined {
		return this.saved.find((sound) => sound.id === id);
	}
}

/**
 * Reads a sound from the property inspector or the settings.
 * @param value What came.
 * @returns The sound, named by its id if it has no name, or `undefined` when the id isn't one.
 */
export function readSound(value: unknown): SavedSound | undefined {
	const { id, name, server } = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
	const soundId = parseSoundId(id);
	const clean = (text: unknown): string => (typeof text === "string" ? text.trim().slice(0, longestText) : "");
	return soundId ? { id: soundId, name: clean(name) || soundId, server: clean(server) } : undefined;
}
