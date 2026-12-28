import { action, type KeyDownEvent, type WillAppearEvent, type WillDisappearEvent } from "@elgato/streamdeck";

import type { CallPerson } from "../bridge/protocol";
import { avatarRetryDelayMs } from "../config";
import { describePersonKey } from "../ui/key-view";
import { type ActionServices, BridgeAction } from "./bridge-action";

/** An avatar, once it is read, or when to ask for it again. */
type Avatar = { picture?: string; retryAtMs: number };

/** Where a key is, to hand out people in reading order. */
type KeyPlace = { device: string; row: number; column: number };

/**
 * Silences someone in the call for this account alone. Each key takes one person by itself, and
 * keeps them while they are in the call, so nobody moves to another key when others come and go.
 */
@action({ UUID: "com.franciscofdez05.yapfast-utility-streamdesk.person" })
export class PersonAction extends BridgeAction {
	/** Ids of the people, by the id of their key. */
	private readonly people: Map<string, string>;
	/** Avatars of the people in the call, by address. */
	private readonly avatars: Map<string, Avatar>;
	private readonly places = new Map<string, KeyPlace>();
	private readonly look: { hasSpeakingBorder: boolean };

	constructor(services: ActionServices) {
		const people = new Map<string, string>();
		const avatars = new Map<string, Avatar>();
		const look = { hasSpeakingBorder: true };
		super(services, (...[snapshot, , keyId]) => {
			const id = people.get(keyId);
			const person = snapshot.call?.people?.find((other) => other.id === id);
			return describePersonKey(person, avatars.get(person?.avatar ?? "")?.picture, snapshot, look.hasSpeakingBorder);
		});
		this.people = people;
		this.avatars = avatars;
		this.look = look;
	}

	/**
	 * Chooses whether the keys mark who is speaking.
	 * @param isShown Whether they do.
	 */
	showSpeaking(isShown: boolean): void {
		if (this.look.hasSpeakingBorder !== isShown) {
			this.look.hasSpeakingBorder = isShown;
			this.redraw();
		}
	}

	protected override redraw(): void {
		this.assignPeople();
		super.redraw();
		this.loadAvatars();
	}

	override async onWillAppear(ev: WillAppearEvent): Promise<void> {
		const { row, column } = "coordinates" in ev.payload ? ev.payload.coordinates : { row: 0, column: 0 };
		this.places.set(ev.action.id, { device: ev.action.device.id, row, column });
		this.assignPeople();
		await super.onWillAppear(ev);
		this.loadAvatars();
	}

	override async onWillDisappear(ev: WillDisappearEvent): Promise<void> {
		await super.onWillDisappear(ev);
		this.places.delete(ev.action.id);
		this.people.delete(ev.action.id);
		// Whoever it had may fit on a key that had nobody.
		this.redraw();
	}

	override async onKeyDown(ev: KeyDownEvent): Promise<void> {
		const person = this.people.get(ev.action.id);
		if (person) {
			await this.runFor(ev.action, { togglePerson: person });
		} else {
			await ev.action.showAlert();
		}
	}

	/** Reads the avatars missing from the keys, and forgets those of people who left. */
	private loadAvatars(): void {
		const people = this.services.monitor.snapshot.call?.people;
		if (!people) {
			return;
		}
		for (const address of this.avatars.keys()) {
			if (!people.some(({ avatar }) => avatar === address)) {
				this.avatars.delete(address);
			}
		}
		const shown = new Set(this.people.values());
		for (const person of people) {
			if (person.avatar && shown.has(person.id) && Date.now() >= (this.avatars.get(person.avatar)?.retryAtMs ?? 0)) {
				void this.loadAvatar(person, person.avatar);
			}
		}
	}

	private async loadAvatar({ id }: CallPerson, address: string): Promise<void> {
		// Also keeps a second request from starting meanwhile.
		this.avatars.set(address, { retryAtMs: Date.now() + avatarRetryDelayMs });
		try {
			const picture = await this.services.monitor.readAvatar(id);
			this.avatars.set(address, { picture, retryAtMs: Infinity });
			this.redraw();
		} catch (error) {
			// The key works without it.
			this.services.reportError(error);
		}
	}

	/** Frees the keys of those who left and gives the free ones to those without a key, on each device. */
	private assignPeople(): void {
		const { call } = this.services.monitor.snapshot;
		if (!call) {
			// Without a connection nobody is known to have left.
			return;
		}
		const present = (call.people ?? []).map(({ id }) => id);
		for (const [key, person] of this.people) {
			if (!present.includes(person)) {
				this.people.delete(key);
			}
		}
		const keys = [...this.places].sort(([, a], [, b]) => a.row - b.row || a.column - b.column);
		for (const device of new Set(keys.map(([, place]) => place.device))) {
			const own = keys.filter(([, place]) => place.device === device).map(([key]) => key);
			const shown = new Set(own.map((key) => this.people.get(key)));
			const waiting = present.filter((person) => !shown.has(person));
			for (const key of own.filter((key) => !this.people.has(key))) {
				const next = waiting.shift();
				if (next === undefined) {
					break;
				}
				this.people.set(key, next);
			}
		}
	}
}
