import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { KeyImage } from "../src/ui/key-view";
import { loadKeyImages } from "../src/ui/image-library";
import { FakeHost, hosts, pluginDirectory } from "./fake-host";
import { FakeCall, FakeYapfast } from "./fake-yapfast";

const images = loadKeyImages(pluginDirectory);
const cleanups: (() => Promise<void>)[] = [];

afterEach(async () => {
	for (const cleanup of cleanups.splice(0).reverse()) {
		await cleanup();
	}
});

async function startAll(name: keyof typeof hosts, language?: string) {
	const call = new FakeCall();
	const yapfast = new FakeYapfast(call.handle);
	await yapfast.listen();
	cleanups.push(() => yapfast.close());
	const host = await FakeHost.start(name, { port: String(yapfast.port), token: yapfast.token }, language);
	cleanups.push(() => host.stop());
	const commands = () => yapfast.heard.filter((line) => line.startsWith("POST"));
	const shows = (key: string, image: KeyImage, title?: string) =>
		vi.waitFor(
			() => {
				expect(host.sentTo(key, "setImage").at(-1)?.image === images[image], `${key} shows ${image}`).toBe(true);
				expect(host.sentTo(key, "setTitle").at(-1)?.title).toBe(title);
			},
			{ timeout: 8_000 },
		);
	return { call, yapfast, host, commands, shows };
}

// These run `bin/plugin.js`, so `npm run build` comes first.
describe.each(Object.keys(hosts) as (keyof typeof hosts)[])("the built plugin under %s", (name) => {
	it("draws the real state and carries out the keys", async () => {
		const { call, host, commands, shows } = await startAll(name);
		for (const key of ["mute", "deafen", "leave"]) {
			host.key("willAppear", key);
		}
		await shows("mute", "mic-on");
		await shows("deafen", "sound-on");
		await shows("leave", "call-leave");

		call.change({ speaking: true });
		await shows("mute", "mic-speaking");
		host.key("keyDown", "mute");
		await shows("mute", "mic-muted");
		host.key("keyDown", "deafen");
		await shows("deafen", "sound-off");
		host.key("keyDown", "leave");
		await shows("leave", "call-idle", "No call");
		expect(commands()).toEqual(["POST /v1/mute/toggle", "POST /v1/deafen/toggle", "POST /v1/call/leave"]);

		host.key("keyDown", "mute");
		await vi.waitFor(() => expect(host.sentTo("mute", "showAlert")).toHaveLength(1));
		expect(host.printed).toBe("");
	});

	it("opens the microphone while a key is held, and closes it if the key goes away", async () => {
		const { host, commands, shows } = await startAll(name);
		host.key("willAppear", "hold");
		await shows("hold", "mic-on");
		host.key("keyDown", "hold");
		host.key("keyUp", "hold");
		await vi.waitFor(() => expect(commands()).toEqual(["POST /v1/mute/off", "POST /v1/mute/on"]));

		host.key("keyDown", "hold");
		host.key("willDisappear", "hold");
		await vi.waitFor(() => expect(commands().slice(2)).toEqual(["POST /v1/mute/off", "POST /v1/mute/on"]));
	});

	it("push to mute leaves a microphone that was muted as it was", async () => {
		const { call, host, commands, shows } = await startAll(name);
		host.key("willAppear", "hold", { mode: "mute" });
		await shows("hold", "mic-on");
		host.key("keyDown", "hold", { mode: "mute" });
		host.key("keyUp", "hold", { mode: "mute" });
		await vi.waitFor(() => expect(commands()).toEqual(["POST /v1/mute/on", "POST /v1/mute/off"]));

		call.change({ muted: true });
		await shows("hold", "mic-muted");
		host.key("keyDown", "hold", { mode: "mute" });
		host.key("keyUp", "hold", { mode: "mute" });
		await vi.waitFor(() => expect(commands()).toHaveLength(3));
		call.change({ speaking: false });
		await new Promise((resolve) => setTimeout(resolve, 200));
		expect(commands()).toHaveLength(3);
	});

	it("push to mute never opens a microphone it did not close", async () => {
		const { call, host, commands, shows } = await startAll(name);
		call.change({ inCall: false });
		host.key("willAppear", "hold", { mode: "mute" });
		await shows("hold", "mic-idle", "No call");
		host.key("keyDown", "hold", { mode: "mute" });
		host.key("keyUp", "hold", { mode: "mute" });
		await vi.waitFor(() => expect(host.sentTo("hold", "showAlert")).toHaveLength(1));
		await new Promise((resolve) => setTimeout(resolve, 200));
		expect(commands()).toEqual(["POST /v1/mute/on"]);
	});

	it("joins the chosen channel and says to confirm it", async () => {
		const { call, host, commands, shows } = await startAll(name);
		host.key("willAppear", "join");
		await shows("join", "channel-idle", "Choose\nchannel");
		host.key("didReceiveSettings", "join", { room: "discord:1:3" });
		await shows("join", "channel", "Music");
		host.key("keyDown", "join", { room: "discord:1:3" });
		await shows("join", "channel-idle", "Confirm\nin app");
		call.change({ room: "discord:1:3", pendingRoom: null });
		await shows("join", "channel-joined", "Music");
		expect(commands()).toEqual(["POST /v1/call/join?room=discord%3A1%3A3"]);
		expect(host.printed).toBe("");
	});

	it("marks the channels with people in, unless it is the one you are in", async () => {
		const { call, host, yapfast, shows } = await startAll(name);
		host.key("willAppear", "join", { room: "discord:1:3" });
		await shows("join", "channel", "Music");
		await vi.waitFor(() => expect(yapfast.heard.at(-1)).toContain("rooms=discord:1:3"));
		call.change({ occupied: ["discord:1:3"] });
		await shows("join", "channel-occupied", "Music");
		call.change({ room: "discord:1:3" });
		await shows("join", "channel-joined", "Music");
		call.change({ inCall: false, room: null });
		await shows("join", "channel-occupied", "Music");
		call.change({ occupied: [] });
		await shows("join", "channel", "Music");
	});

	it("lists the channels in the property inspector, with the chosen one always there", async () => {
		const { host, shows } = await startAll(name);
		const settings = { room: "discord:8:9" };
		host.key("willAppear", "join", settings);
		host.key("propertyInspectorDidAppear", "join", settings);
		await shows("join", "channel");
		host.send({ event: "sendToPlugin", action: "com.franciscofdez05.yapfast-utility-streamdesk.join", context: "join", payload: { event: "getRooms" } });
		await vi.waitFor(() =>
			expect(host.sentTo("join", "sendToPropertyInspector").at(-1)).toEqual({
				event: "getRooms",
				items: [
					{ label: "Chosen channel", children: [{ label: "discord:8:9", value: "discord:8:9" }] },
					{
						label: "Home",
						children: [
							{ label: "Lounge", value: "discord:1:2" },
							{ label: "Music", value: "discord:1:3" },
						],
					},
					{ label: "Work", children: [{ label: "Lounge", value: "discord:5:6" }] },
				],
				problem: "",
			}),
		);
	});

	it("says when the Yapfast plugin is too old to list channels", async () => {
		const { host, call, shows } = await startAll(name, "es");
		call.isOutdated = true;
		host.key("willAppear", "join");
		host.key("propertyInspectorDidAppear", "join");
		await shows("join", "channel-idle", "Elige\ncanal");
		host.send({ event: "sendToPlugin", action: "com.franciscofdez05.yapfast-utility-streamdesk.join", context: "join", payload: { event: "getRooms" } });
		await vi.waitFor(() =>
			expect(host.sentTo("join", "sendToPropertyInspector").at(-1)).toMatchObject({ event: "getRooms", items: [], problem: expect.stringContaining("versión antigua") }),
		);
	});

	it("plays the chosen sound, only in a call", async () => {
		const { host, call, commands, shows } = await startAll(name);
		const settings = { sound: "custom", soundId: " 1106714396018884649 " };
		host.key("willAppear", "sound", settings);
		await shows("sound", "effect");
		host.key("keyDown", "sound", settings);
		await vi.waitFor(() => expect(commands()).toEqual(["POST /v1/sound/play?sound=1106714396018884649"]));
		call.change({ inCall: false });
		await shows("sound", "effect-idle", "No call");
	});

	it("gives each key someone in the call, who keeps it, and silences them", async () => {
		const { host, call, commands, shows } = await startAll(name);
		const appear = (context: string, column: number) =>
			host.send({
				event: "willAppear",
				action: "com.franciscofdez05.yapfast-utility-streamdesk.person",
				context,
				device: "device",
				payload: { settings: {}, coordinates: { row: 0, column }, controller: "Keypad", state: 0, isInMultiAction: false },
			});
		appear("first", 0);
		await shows("first", "warning", "Wrong\nversion");
		const [ada, bob, eve] = ["Ada", "Bob", "Eve"].map((person, index) => ({ id: String(7 + index), name: person, silenced: false }));
		call.setPeople([ada, bob]);
		appear("second", 1);
		appear("third", 2);
		await shows("first", "person", "Ada");
		await shows("second", "person", "Bob");
		await shows("third", "person-idle");

		host.send({ event: "keyDown", action: "com.franciscofdez05.yapfast-utility-streamdesk.person", context: "second", device: "device", payload: { settings: {}, coordinates: { row: 0, column: 1 }, controller: "Keypad", state: 0, isInMultiAction: false } });
		await shows("second", "person-muted", "Bob");
		expect(commands()).toEqual(["POST /v1/person/toggle?person=8"]);

		call.setPeople([eve, { ...bob, silenced: true }]);
		await shows("first", "person", "Eve");
		await shows("second", "person-muted", "Bob");
		const pictureOf = (key: string) => {
			const [type, data] = String(host.sentTo(key, "setImage").at(-1)?.image).split(";base64,");
			return type === "data:image/svg+xml" ? Buffer.from(data, "base64").toString() : "";
		};
		call.setPeople([{ ...eve, avatar: "https://cdn.discordapp.com/avatars/9/a.png" }, { ...bob, silenced: true }]);
		await vi.waitFor(() => expect(pictureOf("first")).toContain('xlink:href="data:image/png;base64,iVBORw0KGgoAAAA="'));
		expect(pictureOf("first")).not.toContain("#f2545b");
		call.setPeople([{ ...eve, silenced: true, avatar: "https://cdn.discordapp.com/avatars/9/a.png" }, { ...bob, silenced: true }]);
		await vi.waitFor(() => expect(pictureOf("first")).toContain("#f2545b"));

		call.change({ inCall: false, people: [] });
		await shows("second", "person-idle", "No call");
		expect(host.printed).toBe("");
	});

	it("puts a border on whoever speaks until the setting is turned off, and a badge on the muted", async () => {
		const { host, call, shows } = await startAll(name);
		const ada = { id: "7", name: "Ada", silenced: false };
		call.setPeople([{ ...ada, speaking: true }]);
		host.key("willAppear", "person");
		const picture = () => Buffer.from(String(host.sentTo("person", "setImage").at(-1)?.image).split(",")[1] ?? "", "base64").toString();
		await vi.waitFor(() => expect(picture()).toContain("#3b9dff"));
		const settings = host.globalSettings;
		host.saveGlobalSettings({ ...settings, showSpeaking: false });
		await shows("person", "person", "Ada");
		host.saveGlobalSettings({ ...settings, showSpeaking: true });
		await vi.waitFor(() => expect(picture()).toContain("#3b9dff"));
		call.setPeople([{ ...ada, muted: true }]);
		await vi.waitFor(() => expect(picture()).toContain("#f2545b"));
		expect(picture()).not.toContain("#3b9dff");
		expect(host.printed).toBe("");
	});

	it("shows the channel you are in", async () => {
		const { host, call, shows } = await startAll(name);
		call.change({ roomName: "Lounge" });
		host.key("willAppear", "channel");
		await shows("channel", "channel-joined", "Lounge");
		call.change({ room: "discord:1:3", roomName: "Music" });
		await shows("channel", "channel-joined", "Music");
		call.change({ inCall: false, room: null, roomName: null });
		await shows("channel", "channel-idle", "No call");
		host.key("keyDown", "channel", { appPath: "/nowhere/yapfast" });
		await vi.waitFor(() => expect(host.sentTo("channel", "showAlert")).toHaveLength(1));
		expect(host.printed).toBe("");
	});

	it("opens the app with no token and no connection, and alerts when it can't", async () => {
		const { host, commands, shows } = await startAll(name);
		host.key("willAppear", "open");
		host.key("willAppear", "mute");
		host.saveGlobalSettings({});
		await shows("mute", "warning", "No token");
		await shows("open", "open");
		// Any program that ends by itself does for Yapfast here.
		host.key("keyDown", "open", { appPath: process.execPath });
		host.key("keyDown", "open", { appPath: "/nowhere/yapfast" });
		await vi.waitFor(() => expect(host.sentTo("open", "showAlert")).toHaveLength(1));
		expect(commands()).toEqual([]);
		expect(host.printed).toBe("");
	});

	it("keeps the sounds the user adds, beside the token, and names the keys after them", async () => {
		const { host, shows } = await startAll(name);
		const { token } = host.globalSettings;
		const ask = (payload: Record<string, unknown>) =>
			host.send({ event: "sendToPlugin", action: "com.franciscofdez05.yapfast-utility-streamdesk.sound", context: "sound", payload });
		const answered = (expected: Record<string, unknown>) =>
			vi.waitFor(() => expect(host.sentTo("sound", "sendToPropertyInspector").at(-1)).toMatchObject(expected));
		host.key("willAppear", "sound", { sound: "2" });
		host.key("propertyInspectorDidAppear", "sound", { sound: "2" });
		await shows("sound", "effect", "Airhorn");

		ask({ event: "addSound", id: "airhorn", name: "x" });
		await answered({ event: "soundsChanged", added: "" });
		ask({ event: "addSound", id: " 1106714396018884649 ", name: "Vine boom", server: "Home" });
		await answered({ event: "soundsChanged", added: "1106714396018884649" });
		expect(host.globalSettings).toMatchObject({ token, sounds: [{ id: "1106714396018884649", name: "Vine boom", server: "Home" }] });
		host.key("didReceiveSettings", "sound", { sound: "1106714396018884649" });
		await shows("sound", "effect", "Vine boom");

		ask({ event: "getSounds" });
		await answered({ event: "getSounds" });
		const { items } = host.sentTo("sound", "sendToPropertyInspector").at(-1) as { items: { label: string; children: unknown[] }[] };
		expect(items.map(({ label, children }) => [label, children.length])).toEqual([["Discord", 6], ["Home", 1], ["Servers", 1]]);

		ask({ event: "removeSound", id: "1106714396018884649" });
		await vi.waitFor(() => expect(host.globalSettings).toMatchObject({ token, sounds: [] }));
		await shows("sound", "effect");
	});

	it("explains what is wrong, on the key and in the property inspector, until it is fixed", async () => {
		const { host, yapfast, shows } = await startAll(name, "es");
		const settings = host.globalSettings;
		host.key("willAppear", "mute");
		host.key("propertyInspectorDidAppear", "mute");
		await shows("mute", "mic-on");

		host.saveGlobalSettings({ ...settings, token: "" });
		await shows("mute", "warning", "Sin token");
		host.saveGlobalSettings({ ...settings, token: "wrong" });
		await shows("mute", "warning", "Token\nerróneo");
		host.saveGlobalSettings(settings);
		await shows("mute", "mic-on");

		host.send({ event: "sendToPlugin", action: "com.franciscofdez05.yapfast-utility-streamdesk.mute", context: "mute", payload: { event: "getStatus" } });
		await vi.waitFor(() =>
			expect(host.sentTo("mute", "sendToPropertyInspector").at(-1)).toEqual({ event: "status", isConnected: true, message: "Conectado a Yapfast." }),
		);

		await yapfast.close();
		await shows("mute", "warning", "Yapfast\ncerrado");
		host.send({ event: "applicationDidLaunch", payload: { application: "yapfast.exe" } });
		await shows("mute", "warning", "Plugin\ninactivo");
	}, 15_000);
});

describe("the manifest, read as OpenDeck reads it", () => {
	const read = (name: string) => JSON.parse(fs.readFileSync(path.join(pluginDirectory, name), "utf8"));

	it("runs natively on Linux and watches the Linux process", () => {
		// `read_manifest` merges `manifest.<os>.json`, and a `.js` code path is what makes it use Node.
		const manifest = { ...read("manifest.json"), ...read("manifest.linux.json") };
		expect(manifest.OS).toEqual([{ Platform: "linux" }]);
		expect(manifest.ApplicationsToMonitor.linux).toEqual(["yapfast"]);
		expect(manifest.CodePath).toBe("bin/plugin.js");
	});

	it("names only files that exist, with the case Linux asks for", () => {
		const manifest = read("manifest.json");
		const exists = (relativePath: string) => {
			const { dir, base } = path.parse(path.join(pluginDirectory, relativePath));
			return fs.readdirSync(dir).includes(base);
		};
		const pictures: string[] = [manifest.Icon, manifest.CategoryIcon];
		for (const action of manifest.Actions) {
			pictures.push(action.Icon, ...action.States.map((state: { Image: string }) => state.Image));
			expect(exists(action.PropertyInspectorPath), action.PropertyInspectorPath).toBe(true);
		}
		for (const picture of pictures) {
			expect(exists(`${picture}.png`) && exists(`${picture}@2x.png`), picture).toBe(true);
		}
	});
});
