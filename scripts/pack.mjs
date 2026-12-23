// Crea el .streamDeckPlugin en dist/, con la versión del proyecto. Con --reinstall sube el cuarto número,
// para que Stream Deck lo instale encima del que haya.

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { nextBuildVersion } from "./build-version.mjs";

const pluginFolder = "com.franciscofdez05.yapfast-utility-streamdesk.sdPlugin";
const root = path.join(import.meta.dirname, "..");

/** Versión del plugin en Stream Deck, o undefined si no está instalado. */
function readInstalledVersion() {
	try {
		const manifestPath = path.join(process.env.APPDATA ?? "", "Elgato", "StreamDeck", "Plugins", pluginFolder, "manifest.json");
		return JSON.parse(readFileSync(manifestPath, "utf8")).Version;
	} catch {
		return undefined;
	}
}

const { version } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const cliPath = path.join(root, "node_modules", "@elgato", "cli", "bin", "streamdeck.mjs");
const installed = process.argv.includes("--reinstall") ? readInstalledVersion() : undefined;
// El comando escribe la versión en el manifest del proyecto y ahí la deja: luego se pone como estaba.
const manifestPath = path.join(root, pluginFolder, "manifest.json");
const manifest = readFileSync(manifestPath);
const packArguments = ["pack", pluginFolder, "--output", "dist", "--force", "--version", nextBuildVersion(version, installed)];
try {
	execFileSync(process.execPath, [cliPath, ...packArguments], { cwd: root, stdio: "inherit" });
} catch (error) {
	// El propio comando ya ha dicho qué falla.
	process.exitCode = error.status || 1;
} finally {
	writeFileSync(manifestPath, manifest);
}
