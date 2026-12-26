import streamDeck, { action, type DidReceiveSettingsEvent, type KeyDownEvent, type SendToPluginEvent, type WillAppearEvent, type WillDisappearEvent } from "@elgato/streamdeck";
import type { JsonValue } from "@elgato/utils";

import type { ConnectionStatus } from "../bridge/bridge-monitor";
import { BridgeError, type VoiceRoom } from "../bridge/protocol";
import { type JoinSettings, parseRoom } from "../settings/key-settings";
import { describeChannelKey } from "../ui/key-view";
import { type ActionServices, BridgeAction } from "./bridge-action";

/** What the property inspector's list takes: channels grouped by server. */
type RoomGroup = { label: string; children: { label: string; value: string }[] };

/** Joins a voice channel, which Yapfast asks the user to confirm. */
@action({ UUID: "com.franciscofdez05.yapfast-utility-streamdesk.join" })
export class JoinChannelAction extends BridgeAction<JoinSettings> {
	private lastStatus?: ConnectionStatus;

	constructor(services: ActionServices) {
		super(services, (snapshot, settings) => {
			const room = parseRoom(settings);
			return describeChannelKey(room, services.channelNames.get(room ?? ""), snapshot);
		});
		services.monitor.onChange(({ status }) => {
			// Each connection reads the names again, in case one has changed.
			if (status === "connected" && this.lastStatus !== status && this.keySettings.size > 0) {
				void this.loadNames();
			}
			this.lastStatus = status;
		});
	}

	override async onWillAppear(ev: WillAppearEvent<JoinSettings>): Promise<void> {
		await super.onWillAppear(ev);
		this.watchRooms();
		await this.loadMissingName(ev.payload.settings);
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<JoinSettings>): Promise<void> {
		await super.onDidReceiveSettings(ev);
		this.watchRooms();
		await this.loadMissingName(ev.payload.settings);
	}

	override async onWillDisappear(ev: WillDisappearEvent<JoinSettings>): Promise<void> {
		await super.onWillDisappear(ev);
		this.watchRooms();
	}

	override async onKeyDown(ev: KeyDownEvent<JoinSettings>): Promise<void> {
		const room = parseRoom(ev.payload.settings);
		if (room) {
			await this.runFor(ev.action, { joinRoom: room });
		} else {
			await ev.action.showAlert();
		}
	}

	override async onSendToPlugin(ev: SendToPluginEvent<JsonValue, JoinSettings>): Promise<void> {
		await super.onSendToPlugin(ev);
		const payload = ev.payload;
		if (typeof payload === "object" && payload !== null && "event" in payload && payload.event === "getRooms") {
			const list = await this.listRooms(((await ev.action.getSettings()) as JoinSettings | null)?.room);
			await streamDeck.ui.sendToPropertyInspector({ event: "getRooms", ...list });
		}
	}

	/** Asks whether there are people in the channels of the keys on screen. */
	private watchRooms(): void {
		this.services.monitor.watchRooms([...this.keySettings.values()].flatMap((settings) => parseRoom(settings) ?? []));
	}

	/** Reads the channels, and shows their names on the keys. */
	private async readRooms(): Promise<VoiceRoom[]> {
		const rooms = await this.services.monitor.listRooms();
		for (const { id, name } of rooms) {
			this.services.channelNames.set(id, name);
		}
		this.redraw();
		return rooms;
	}

	private async loadNames(): Promise<void> {
		try {
			await this.readRooms();
		} catch (error) {
			// The keys work without a name.
			this.services.reportError(error);
		}
	}

	private async loadMissingName(settings: JoinSettings): Promise<void> {
		const room = parseRoom(settings);
		if (room && !this.services.channelNames.has(room) && this.services.monitor.snapshot.status === "connected") {
			await this.loadNames();
		}
	}

	/**
	 * Lists the channels, always with the chosen one, so it doesn't seem lost without a connection.
	 * `problem` says why the others are missing, and is empty when they aren't.
	 */
	private async listRooms(chosen: string | undefined): Promise<{ items: RoomGroup[]; problem: string }> {
		const groups = new Map<string, RoomGroup>();
		let problem = "";
		try {
			for (const room of await this.readRooms()) {
				const group = groups.get(room.server) ?? { label: room.server, children: [] };
				group.children.push({ label: room.name, value: room.id });
				groups.set(room.server, group);
			}
		} catch (error) {
			this.services.reportError(error);
			// A Yapfast plugin from before 1.0.0 connects like any other, but knows nothing of channels.
			const isOutdated = error instanceof BridgeError && error.failure === "incompatible";
			problem = this.services.translate(isOutdated ? "rooms.outdated" : "rooms.failed");
		}

		const items = [...groups.values()];
		if (items.length === 0 && problem === "") {
			problem = this.services.translate("rooms.empty");
		}
		if (chosen && !items.some((group) => group.children.some((room) => room.value === chosen))) {
			items.unshift({ label: this.services.translate("rooms.chosen"), children: [{ label: this.services.channelNames.get(chosen) ?? chosen, value: chosen }] });
		}
		return { items, problem };
	}
}
