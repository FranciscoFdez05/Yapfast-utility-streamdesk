import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import type { ConnectionStatus } from "../src/bridge/bridge-monitor";
import { parseCallState } from "../src/bridge/protocol";
import { parseConnectionSettings } from "../src/settings/connection-settings";
import { parseRoom, parseSound } from "../src/settings/key-settings";
import { describeActiveChannelKey, describeKey, describePersonKey, wrapTitle } from "../src/ui/key-view";
import { stateBody } from "./fake-yapfast";

const pluginDirectory = path.join(import.meta.dirname, "..", "com.franciscofdez05.yapfast-utility-streamdesk.sdPlugin");

describe("describeKey", () => {
	const connected = (changes: Record<string, unknown>) => ({ status: "connected" as const, call: parseCallState(stateBody("1-0", changes)) });

	it.each([
		[{}, "mic-on"],
		[{ speaking: true }, "mic-speaking"],
		[{ muted: true, speaking: true }, "mic-muted"],
		[{ serverMuted: true }, "mic-muted"],
		[{ deafened: true }, "mic-muted"],
	])("draws the microphone for %j as %s", (changes, image) => {
		expect(describeKey("microphone", connected(changes))).toEqual({ image });
	});

	it("says there is no call instead of guessing", () => {
		expect(describeKey("sound", connected({ inCall: false }))).toEqual({ image: "sound-idle", titleKey: "status.noCall.title" });
	});

	it("marks who is muted, deafened or speaking, and the border only when it is wanted", () => {
		const draw = (changes: Record<string, unknown>, hasSpeakingBorder = true) => {
			const person = { id: "7", name: "Ada", silenced: false, ...changes };
			const { picture } = describePersonKey(person, undefined, connected({ people: [person] }), hasSpeakingBorder);
			return picture && Buffer.from(picture.split(",")[1], "base64").toString();
		};
		expect(draw({})).toBeUndefined();
		expect(draw({ speaking: true })).toContain("#3b9dff");
		expect(draw({ speaking: true }, false)).toBeUndefined();
		const [muted, deafened] = [draw({ muted: true }), draw({ muted: true, deafened: true })];
		expect(muted).toContain("#f2545b");
		expect(deafened).toContain("#f2545b");
		expect(muted).not.toBe(deafened);
		// Someone silenced who speaks is still crossed out.
		expect(draw({ silenced: true, speaking: true })).toMatch(/M44 16 100 76[^]*#3b9dff/);
	});

	it("names the channel of the call, from the list when the Yapfast plugin is older", () => {
		expect(describeActiveChannelKey(undefined, connected({ roomName: "Lounge" }))).toEqual({ image: "channel-joined", name: "Lounge" });
		expect(describeActiveChannelKey("Music", connected({}))).toEqual({ image: "channel-joined", name: "Music" });
		expect(describeActiveChannelKey(undefined, connected({}))).toEqual({ image: "warning", titleKey: "status.incompatible.title" });
	});

	it("has words for every status in every language", () => {
		const statuses: ConnectionStatus[] = [
			"notConfigured",
			"connecting",
			"connected",
			"appClosed",
			"pluginOffline",
			"unauthorized",
			"incompatible",
			"notResponding",
		];
		for (const language of ["en", "es"]) {
			const file = JSON.parse(fs.readFileSync(path.join(pluginDirectory, `${language}.json`), "utf8"));
			for (const status of statuses) {
				expect(file.Localization.status[status].detail, `${language} ${status}`).toBeTruthy();
			}
		}
	});
});

describe("parseConnectionSettings", () => {
	it("uses the default port and cleans up a pasted token", () => {
		expect(parseConnectionSettings({ token: "  Bearer yf_1 \n" })).toEqual({ port: 28765, token: "yf_1" });
		expect(parseConnectionSettings({ token: "yf_1", port: "4000" })).toEqual({ port: 4000, token: "yf_1" });
	});

	it.each([{}, { token: " " }, { token: "with space" }, { token: "t", port: "abc" }, { token: "t", port: "80" }, { token: "t", port: "70000" }])(
		"refuses %j",
		(stored) => {
			expect(parseConnectionSettings(stored)).toBeUndefined();
		},
	);
});

describe("wrapTitle", () => {
	it.each([
		["Lounge", "Lounge"],
		["Vine boom", "Vine boom"],
		["Sala de juegos", "Sala de\njuegos"],
		["Videojuegos", "Videojue…"],
		["Sala de espera larga", "Sala de\nespera…"],
		["🎮🎮🎮🎮🎮🎮🎮🎮🎮🎮", "🎮🎮🎮🎮🎮🎮🎮🎮…"],
	])("fits %j", (name, title) => {
		expect(wrapTitle(name)).toBe(title);
	});
});

describe("the settings of a key", () => {
	it.each([
		[{ room: "discord:1:2" }, "discord:1:2"],
		[{ room: "discord:1:2", link: " https://discord.com/channels/3/4 " }, "discord:3:4"],
		[{ link: "https://ptb.discord.com/channels/3/4/" }, "discord:3:4"],
		[{ room: "discord:1:2", link: "https://example.com/channels/3/4" }, undefined],
		[{ link: "https://discord.com/channels/@me/4" }, undefined],
		[{}, undefined],
		[null, undefined],
	])("read the channel in %j", (settings, room) => {
		expect(parseRoom(settings)).toBe(room);
	});

	it.each([
		[{ sound: "3", soundId: "99" }, "3"],
		[{ sound: "custom", soundId: "https://cdn.discordapp.com/soundboard-sounds/99" }, "99"],
		[{ sound: "custom", soundId: "airhorn" }, undefined],
		[{ sound: "custom" }, undefined],
		[{}, undefined],
		[null, undefined],
	])("read the sound in %j", (settings, sound) => {
		expect(parseSound(settings)).toBe(sound);
	});
});

describe("the two manifests", () => {
	it("agree on the port", () => {
		const yapfastManifest = JSON.parse(fs.readFileSync(path.join(pluginDirectory, "..", "yapfast-plugin", "yapfast-plugin.json"), "utf8"));
		expect(parseConnectionSettings({ token: "t" })?.port).toBe(yapfastManifest.permissions["listen-port"]);
	});
});
