import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import type { ConnectionStatus } from "../src/bridge/bridge-monitor";
import { parseCallState } from "../src/bridge/protocol";
import { parseConnectionSettings } from "../src/settings/connection-settings";
import { describeKey } from "../src/ui/key-view";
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

describe("the two manifests", () => {
	it("agree on the port", () => {
		const yapfastManifest = JSON.parse(fs.readFileSync(path.join(pluginDirectory, "..", "yapfast-plugin", "yapfast-plugin.json"), "utf8"));
		expect(parseConnectionSettings({ token: "t" })?.port).toBe(yapfastManifest.permissions["listen-port"]);
	});
});
