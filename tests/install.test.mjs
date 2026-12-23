import path from "node:path";
import { expect, it } from "vitest";

import { nextBuildVersion } from "../scripts/build-version.mjs";
import { listOpenDeckFolders } from "../scripts/opendeck-folder.mjs";

const home = path.join("home", "ada");

it("looks for OpenDeck's package first and its Flatpak after, on Linux", () => {
	const flatpak = path.join(home, ".var", "app", "me.amankhanna.opendeck", "config", "opendeck");
	expect(listOpenDeckFolders("linux", {}, home)).toEqual([path.join(home, ".config", "opendeck"), flatpak]);
	expect(listOpenDeckFolders("linux", { XDG_CONFIG_HOME: "conf" }, home)).toEqual([path.join("conf", "opendeck"), flatpak]);
});

it("looks in APPDATA on Windows", () => {
	expect(listOpenDeckFolders("win32", { APPDATA: "roaming" }, home)).toEqual([path.join("roaming", "opendeck")]);
});

it.each([
	["0.10.0", undefined, "0.10.0.0"],
	["0.10.0", "0.9.0.0", "0.10.0.0"],
	["0.10.0", "0.10.0.0", "0.10.0.1"],
	["0.10.0", "0.10.0.9", "0.10.0.10"],
	["0.1.0", "0.10.0.3", "0.1.0.0"],
])("packs %s over %s as %s", (version, installed, expected) => {
	expect(nextBuildVersion(version, installed)).toBe(expected);
});
