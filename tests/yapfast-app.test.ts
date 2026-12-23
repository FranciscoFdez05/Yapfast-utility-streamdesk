import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { launchApp, locateYapfast } from "../src/app/yapfast-app";

let root: string;

async function place(...parts: string[]): Promise<string> {
	const file = path.join(root, ...parts);
	await fs.mkdir(path.dirname(file), { recursive: true });
	await fs.writeFile(file, "");
	return file;
}

beforeAll(async () => {
	root = await fs.mkdtemp(path.join(os.tmpdir(), "yapfast-app-"));
});
afterAll(() => fs.rm(root, { recursive: true, force: true }));

describe("locateYapfast", () => {
	it("finds the user's installation on Windows before the PATH", async () => {
		const installed = await place("local", "Programs", "Yapfast", "yapfast.exe");
		const onPath = await place("bin", "yapfast.exe");
		const variables = { LOCALAPPDATA: path.join(root, "local"), Path: path.dirname(onPath) };
		expect(await locateYapfast("", { platform: "win32", variables })).toBe(installed);
		expect(await locateYapfast(undefined, { platform: "win32", variables: { Path: variables.Path } })).toBe(onPath);
	});

	it("finds it on the PATH on Linux", async () => {
		const file = await place("usr", "yapfast");
		const variables = { PATH: [path.join(root, "nothing"), path.dirname(file)].join(path.delimiter) };
		expect(await locateYapfast("", { platform: "linux", variables })).toBe(file);
	});

	it("takes a typed path, quotes and all, and never falls back from a wrong one", async () => {
		const file = await place("portable", "yapfast.exe");
		const environment = { platform: "win32" as const, variables: { Path: path.dirname(file) } };
		expect(await locateYapfast(` "${file}" `, environment)).toBe(file);
		await expect(locateYapfast(path.join(root, "gone.exe"), environment)).rejects.toThrow("no program");
	});

	it("says so when it isn't installed", async () => {
		await expect(locateYapfast("", { platform: "win32", variables: {} })).rejects.toThrow("not found");
	});
});

describe("launchApp", () => {
	it("starts a program, and fails for one that can't start", async () => {
		await expect(launchApp(process.execPath)).resolves.toBeUndefined();
		await expect(launchApp(path.join(root, "gone.exe"))).rejects.toThrow();
	});
});
