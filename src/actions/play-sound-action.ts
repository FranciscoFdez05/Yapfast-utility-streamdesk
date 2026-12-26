import streamDeck, { action, type KeyDownEvent, type SendToPluginEvent } from "@elgato/streamdeck";
import type { JsonValue } from "@elgato/utils";

import { parseSound, type SoundSettings } from "../settings/key-settings";
import { discordSounds, readSound, type SavedSound } from "../settings/sound-library";
import { describeSoundKey } from "../ui/key-view";
import { type ActionServices, BridgeAction } from "./bridge-action";

/** What the property inspector's list takes: sounds grouped by server. */
type SoundGroup = { label: string; children: { label: string; value: string }[] };

/** Plays a soundboard sound for everyone in the call. */
@action({ UUID: "com.franciscofdez05.yapfast-utility-streamdesk.sound" })
export class PlaySoundAction extends BridgeAction<SoundSettings> {
	constructor(services: ActionServices) {
		super(services, (snapshot, settings) => {
			const sound = parseSound(settings);
			const own = discordSounds.find(({ id }) => id === sound);
			const name = own ? services.translate(`sounds.${own.key}`) : services.soundLibrary.find(sound)?.name;
			return describeSoundKey(sound, name, snapshot);
		});
		services.soundLibrary.onChange(() => this.redraw());
	}

	override async onKeyDown(ev: KeyDownEvent<SoundSettings>): Promise<void> {
		const sound = parseSound(ev.payload.settings);
		if (sound) {
			await this.runFor(ev.action, { playSound: sound });
		} else {
			await ev.action.showAlert();
		}
	}

	override async onSendToPlugin(ev: SendToPluginEvent<JsonValue, SoundSettings>): Promise<void> {
		await super.onSendToPlugin(ev);
		const { payload } = ev;
		if (typeof payload !== "object" || payload === null || !("event" in payload)) {
			return;
		}
		if (payload.event === "getSounds") {
			const items = this.listSounds(await ev.action.getSettings());
			await streamDeck.ui.sendToPropertyInspector({ event: "getSounds", items });
		} else if (payload.event === "addSound" || payload.event === "removeSound") {
			const sound = readSound(payload);
			if (sound) {
				await this.save(sound, payload.event === "addSound");
			}
			await streamDeck.ui.sendToPropertyInspector({ event: "soundsChanged", added: payload.event === "addSound" ? (sound?.id ?? "") : null });
		}
	}

	/** Puts a sound in the list, in place of the one with its id, or takes it out. */
	private async save(sound: SavedSound, isAdded: boolean): Promise<void> {
		// Read at the moment, as the token is kept beside them.
		const stored = await streamDeck.settings.getGlobalSettings();
		this.services.soundLibrary.load(stored);
		const others = this.services.soundLibrary.sounds.filter(({ id }) => id !== sound.id);
		const next = { ...stored, sounds: isAdded ? [...others, sound] : others };
		await streamDeck.settings.setGlobalSettings(next);
		this.services.soundLibrary.load(next);
	}

	/** Lists Discord's sounds and the added ones by server, always with the chosen one. */
	private listSounds(settings: SoundSettings | null): SoundGroup[] {
		const { translate, soundLibrary } = this.services;
		const groups = new Map<string, SoundGroup>();
		const add = (group: string, label: string, value: string): void => {
			const { children } = groups.get(group) ?? { children: [] };
			groups.set(group, { label: group, children: [...children, { label, value }] });
		};
		for (const { id, key, emoji } of discordSounds) {
			add("Discord", `${emoji} ${translate(`sounds.${key}`)}`, id);
		}
		for (const { id, name, server } of soundLibrary.sounds) {
			add(server || translate("sounds.added"), name, id);
		}
		// The property inspector opens its form with this one, which no key plays.
		add(translate("sounds.servers"), `➕ ${translate("sounds.add")}`, "add");
		const chosen = settings?.sound;
		if (chosen && ![...groups.values()].some(({ children }) => children.some(({ value }) => value === chosen))) {
			add(translate("sounds.chosen"), parseSound(settings) ?? chosen, chosen);
		}
		return [...groups.values()];
	}
}
