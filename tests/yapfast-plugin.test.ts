import { afterEach, describe, expect, it, vi } from "vitest";

import { BridgeClient } from "../src/bridge/bridge-client";
import { BridgeMonitor } from "../src/bridge/bridge-monitor";
import { voiceView, YapfastHelper } from "./yapfast-helper";

// The name Yapfast's own harness uses for the path to its `yapfast-plugins` helper.
const helperPath = process.env.YAPFAST_PLUGINS ?? "";
let helper: YapfastHelper | undefined;
let monitor: BridgeMonitor | undefined;

afterEach(async () => {
	monitor?.configure(undefined);
	await helper?.stop();
	helper = monitor = undefined;
});

async function start(prepare: (helper: YapfastHelper) => void = () => {}): Promise<YapfastHelper> {
	helper = new YapfastHelper(helperPath);
	helper.voice = voiceView();
	prepare(helper);
	await helper.activate();
	return helper;
}

async function connect(yapfast: YapfastHelper): Promise<BridgeMonitor> {
	await vi.waitFor(() => expect(yapfast.endpoint).toBeDefined());
	const endpoint = yapfast.endpoint!;
	monitor = new BridgeMonitor((settings) => new BridgeClient(settings));
	monitor.configure({ port: endpoint.port, token: endpoint.token });
	await vi.waitFor(() => expect(monitor?.snapshot.status).toBe("connected"));
	return monitor;
}

/** Time for the plugin to take in what it was last sent, which nothing tells from outside. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 200));

describe.skipIf(!helperPath)("plugin.js in Yapfast's own helper", () => {
	it("tells the state as it changes and carries out every command", async () => {
		const yapfast = await start();
		const bridge = await connect(yapfast);
		const callIs = (expected: Record<string, unknown>) => vi.waitFor(() => expect(bridge.snapshot.call).toMatchObject(expected));
		await callIs({ inCall: true, muted: false, speaking: false });

		yapfast.event("speaking", { person: "7", speaking: true });
		yapfast.event("speaking", { person: "9", speaking: true });
		await callIs({ speaking: true });
		await bridge.run("toggleMute");
		await callIs({ muted: true });
		await bridge.run("muteOff");
		await callIs({ muted: false });
		await bridge.run("toggleDeafen");
		await callIs({ muted: true, deafened: true });
		await bridge.run("leaveCall");
		await callIs({ inCall: false });
		await expect(bridge.run("toggleMute")).rejects.toMatchObject({ failure: "notInCall" });
		expect(yapfast.calls.filter((call) => call.startsWith("voice.set"))).toHaveLength(3);
		expect(yapfast.problems).toEqual([]);
	});

	it("tells who else is muted, deafened or speaking, and the channel's name", async () => {
		const yapfast = await start();
		const bridge = await connect(yapfast);
		const adaIs = (expected: Record<string, unknown>) => vi.waitFor(() => expect(bridge.snapshot.call?.people?.[0]).toMatchObject(expected));
		await adaIs({ id: "7", muted: false, deafened: false, speaking: false });
		expect(bridge.snapshot.call?.roomName).toBe("Lounge");

		yapfast.event("speaking", { person: "7", speaking: true });
		await adaIs({ speaking: true });
		expect(bridge.snapshot.call?.speaking).toBe(false);
		// Volumes are read again, which must not lose who is speaking.
		yapfast.tick();
		await settle();
		await adaIs({ speaking: true });
		yapfast.event("speaking", { person: "7", speaking: false });
		await adaIs({ speaking: false });

		const view = voiceView();
		const [ada, me] = view.people as Record<string, unknown>[];
		yapfast.event("voice_state", { ...view, people: [{ ...ada, muted: true, deafened: true }, me] });
		await adaIs({ muted: true, deafened: true });
		yapfast.event("voice_state", { ...view, people: [{ ...ada, server_muted: true }, me] });
		await adaIs({ muted: true, deafened: false });
		expect(yapfast.problems).toEqual([]);
	});

	it("lists the voice channels the account may join, by server", async () => {
		const yapfast = await start();
		const bridge = await connect(yapfast);
		expect(await bridge.listRooms()).toEqual([
			{ id: "discord:1:2", name: "Lounge", server: "Home" },
			{ id: "discord:1:3", name: "Music", server: "Home" },
		]);
		expect(yapfast.problems).toEqual([]);
	});

	it.each([
		{ gesture: "a click on its toast", input: { kind: "clicked", from: "toast", id: "join:discord:1:3" } },
		{ gesture: "its keybind", input: { kind: "keybind", action: "join" } },
	])("joins a channel only once the person says so with $gesture", async ({ input }) => {
		const yapfast = await start((prepared) => (prepared.voice = null));
		const bridge = await connect(yapfast);
		await bridge.run({ joinRoom: "discord:1:3" });
		await vi.waitFor(() => expect(bridge.snapshot.call).toMatchObject({ inCall: false, pendingRoom: "discord:1:3" }));
		expect(yapfast.calls.some((call) => call.startsWith("ui.toast") && call.includes("Music"))).toBe(true);

		yapfast.input(input);
		await vi.waitFor(() => expect(bridge.snapshot.call).toMatchObject({ inCall: true, room: "discord:1:3", pendingRoom: undefined }));
		expect(yapfast.problems).toEqual([]);
	});

	it("forgets a join nobody confirmed", async () => {
		const yapfast = await start((prepared) => (prepared.voice = null));
		const bridge = await connect(yapfast);
		await bridge.run({ joinRoom: "discord:1:3" });
		await vi.waitFor(() => expect(bridge.snapshot.call?.pendingRoom).toBe("discord:1:3"));
		yapfast.clockMs += 30_000;
		yapfast.input({ kind: "keybind", action: "join" });
		await vi.waitFor(() => expect(bridge.snapshot.call?.pendingRoom).toBeUndefined());
		await settle();
		expect(yapfast.calls.filter((call) => call.startsWith("voice.join"))).toHaveLength(1);
		expect(yapfast.voice).toBeNull();
	});

	it("never joins a direct message, which would ring", async () => {
		const yapfast = await start();
		const bridge = await connect(yapfast);
		await expect(bridge.run({ joinRoom: "discord:@me:7" })).rejects.toMatchObject({ failure: "refused" });
		expect(yapfast.calls.some((call) => call.startsWith("voice.join"))).toBe(false);
	});

	it("plays a sound, and says why it can't", async () => {
		const yapfast = await start();
		const bridge = await connect(yapfast);
		await bridge.run({ playSound: "1" });
		expect(yapfast.calls).toContain('voice.soundboard_play {"sound":"1"}');
		await expect(bridge.run({ playSound: "2" })).rejects.toThrow("doesn't offer that sound");
		await bridge.run("leaveCall");
		await vi.waitFor(() => expect(bridge.snapshot.call?.inCall).toBe(false));
		await expect(bridge.run({ playSound: "1" })).rejects.toMatchObject({ failure: "notInCall" });
	});

	it("silences someone for this account alone, and gives their volume back", async () => {
		const yapfast = await start((prepared) => (prepared.volumes["7"] = { percent: 150, muted: false }));
		const bridge = await connect(yapfast);
		const adaIs = (silenced: boolean) => vi.waitFor(() => expect(bridge.snapshot.call?.people).toMatchObject([{ id: "7", name: "Ada", silenced, avatar: null }]));
		await adaIs(false);
		await bridge.run({ togglePerson: "7" });
		await adaIs(true);
		expect(yapfast.volumes["7"].percent).toBe(0);
		await bridge.run({ togglePerson: "7" });
		await adaIs(false);
		expect(yapfast.volumes["7"].percent).toBe(150);
		await expect(bridge.run({ togglePerson: "9" })).rejects.toMatchObject({ failure: "refused" });

		// Muted in Yapfast's own menu, which no event tells of and no plugin can undo.
		yapfast.volumes["7"].muted = true;
		yapfast.tick();
		await adaIs(true);
		await expect(bridge.run({ togglePerson: "7" })).rejects.toThrow("only the menu can undo");
		expect(yapfast.volumes["7"].percent).toBe(150);
		expect(yapfast.problems).toEqual([]);
	});

	it("finds avatars as Yapfast learns them, and remembers them", async () => {
		const avatar = "https://cdn.discordapp.com/avatars/7/a_1.webp?size=64";
		const yapfast = await start();
		const bridge = await connect(yapfast);
		await expect(bridge.readAvatar("7")).rejects.toMatchObject({ failure: "refused" });
		yapfast.avatars["7"] = avatar;
		yapfast.tick();
		await vi.waitFor(() => expect(bridge.snapshot.call?.people?.[0].avatar).toBe(avatar));
		expect(await bridge.readAvatar("7")).toBe("data:image/png;base64,iVBORw0KGgoAAAA=");
		expect(yapfast.calls).toContain('media.get {"url":"https://cdn.discordapp.com/avatars/7/a_1.png?size=128"}');
		const { storage } = yapfast;
		bridge.configure(undefined);
		await yapfast.stop();

		const next = await connect(await start((prepared) => Object.assign(prepared.storage, storage)));
		expect(next.snapshot.call?.people?.[0].avatar).toBe(avatar);
	});

	it("searches for the avatar of someone Yapfast doesn't tell of, once", async () => {
		const avatar = "https://cdn.discordapp.com/avatars/7/b.png?size=128";
		const yapfast = await start((prepared) => (prepared.authors["7"] = avatar));
		const bridge = await connect(yapfast);
		yapfast.tick();
		await vi.waitFor(() => expect(bridge.snapshot.call?.people?.[0].avatar).toBe(avatar), 3_000);
		yapfast.tick();
		await settle();
		expect(yapfast.calls.filter((call) => call.startsWith("messages."))).toEqual([
			'messages.search {"place":"1","query":"from:7"}',
			'messages.history {"after":"1234567890123456788","limit":1,"room":"discord:1:4"}',
		]);
		expect(JSON.stringify(yapfast.storage)).toContain(avatar);
		expect(JSON.stringify(yapfast.storage)).not.toContain("secret");
		expect(yapfast.problems).toEqual([]);
	});

	it("waits before searching again for someone without messages", async () => {
		const yapfast = await start();
		await connect(yapfast);
		const searches = () => yapfast.calls.filter((call) => call.startsWith("messages.search")).length;
		yapfast.tick();
		await vi.waitFor(() => expect(searches()).toBe(1));
		await new Promise((resolve) => setTimeout(resolve, 800));
		yapfast.tick();
		await settle();
		expect(searches()).toBe(1);
		yapfast.clockMs += 30 * 60_000;
		yapfast.tick();
		await settle();
		// That long without a request opens the endpoint again first; the client has to come back.
		await vi.waitFor(() => {
			yapfast.tick();
			expect(searches()).toBe(2);
		}, { timeout: 4_000, interval: 300 });
		expect(yapfast.problems).toEqual([]);
	});

	it.each(["x", [1], { volumes: "abc", avatars: [1] }, { volumes: { 7: "loud" }, avatars: { 7: 3 } }])("does without stored data that is damaged: %j", async (stored) => {
		const yapfast = await start((prepared) => (prepared.storage.people = stored));
		const bridge = await connect(yapfast);
		expect(bridge.snapshot.call?.people).toMatchObject([{ id: "7", name: "Ada", silenced: false, avatar: null }]);
		await expect(bridge.readAvatar("7")).rejects.toMatchObject({ failure: "refused" });
		yapfast.volumes["7"] = { percent: 0, muted: false };
		await bridge.run({ togglePerson: "7" });
		expect(yapfast.volumes["7"].percent).toBe(100);
		expect(yapfast.problems).toEqual([]);
	});

	it("tells which of the watched channels have people", async () => {
		const yapfast = await start((prepared) => (prepared.rooms[0].voice = [{ id: "7", name: "Ada", own: false }]));
		const bridge = await connect(yapfast);
		const occupiedAre = (rooms: string[]) => vi.waitFor(() => expect(bridge.snapshot.call?.occupied).toEqual(rooms));
		await occupiedAre([]);
		bridge.watchRooms(["discord:1:3", "discord:1:2", "discord:9:9"]);
		await occupiedAre(["discord:1:2"]);
		yapfast.setPeopleIn("discord:1:3", ["8"]);
		await occupiedAre(["discord:1:2", "discord:1:3"]);
		yapfast.setPeopleIn("discord:1:2", []);
		await occupiedAre(["discord:1:3"]);

		// Nobody's key is about this one.
		const reads = () => yapfast.calls.filter((call) => call.startsWith("rooms.get")).length;
		const before = reads();
		yapfast.setPeopleIn("discord:1:5", ["8"]);
		await settle();
		expect(reads()).toBe(before);

		// A change no event told of.
		yapfast.rooms[1].voice = [];
		yapfast.tick();
		await occupiedAre([]);
		expect(yapfast.problems).toEqual([]);
	});

	it("answers a held request in time when nothing changes", async () => {
		const yapfast = await start();
		const bridge = await connect(yapfast);
		const heard = yapfast.endpoint!.heard;
		await vi.waitFor(() => expect(heard).toHaveLength(2));
		await settle();
		yapfast.clockMs += 5_000;
		yapfast.tick();
		await settle();
		expect(heard).toHaveLength(2);
		yapfast.clockMs += 5_000;
		yapfast.tick();
		await vi.waitFor(() => expect(heard).toHaveLength(3));
		expect(bridge.snapshot.status).toBe("connected");
	});

	it("opens the endpoint again after a long silence", async () => {
		const yapfast = await start();
		await vi.waitFor(() => expect(yapfast.endpoint).toBeDefined());
		await settle();
		yapfast.clockMs += 60_000;
		yapfast.tick();
		await vi.waitFor(() => expect(yapfast.calls.filter((call) => call.startsWith("net.listen"))).toHaveLength(2));
		await connect(yapfast);
		expect(yapfast.problems).toEqual([]);
	});

	it("waits for the switch in Advanced, saying so once, and takes a no for an answer", async () => {
		const switchOff = { denied: { reason: "it needs `net.listen`, a powerful permission, and powerful plugins are off: the person turns them on" } };
		const personSaidNo = { denied: { reason: "the person said no to it using `net.listen`" } };
		const yapfast = await start((prepared) => prepared.refusals.push(switchOff, switchOff, personSaidNo));
		const asked = (name: string) => yapfast.calls.filter((call) => call.startsWith(name)).length;
		for (const expected of [1, 2, 3]) {
			await vi.waitFor(() => expect(asked("net.listen")).toBe(expected));
			await settle();
			yapfast.tick();
		}
		await settle();
		expect(asked("net.listen")).toBe(3);
		expect(asked("ui.toast")).toBe(1);
	});
});
