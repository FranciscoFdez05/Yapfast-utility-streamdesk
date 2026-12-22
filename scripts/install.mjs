// Instala el plugin ya compilado en Elgato Stream Deck o en OpenDeck, y explica el paso de Yapfast.
// Uso: instalar.cmd o instalar.sh, o node scripts/install.mjs [elgato|opendeck]

import { execFileSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";

import { listOpenDeckFolders } from "./opendeck-folder.mjs";

const pluginUuid = "com.franciscofdez05.yapfast-utility-streamdesk";
const pluginFolder = `${pluginUuid}.sdPlugin`;
const root = path.join(import.meta.dirname, "..");
const scriptPath = path.join(root, "yapfast-plugin", "plugin.js");
const isWindows = process.platform === "win32";

/** Abre algo con el Explorador, que termina con código 1 aunque funcione. */
function openExplorer(argument) {
	try {
		execFileSync("explorer.exe", [argument]);
	} catch {
		// Código de salida sin significado.
	}
}

/** Copia el texto al portapapeles de Windows. Devuelve si lo ha conseguido. */
function copyToClipboard(text) {
	try {
		// clip.exe reconoce el UTF-16, así funcionan también las rutas con tildes. Con BOM, lo pegaría delante.
		execFileSync("clip.exe", { input: Buffer.from(text, "utf16le"), stdio: ["pipe", "ignore", "ignore"] });
		return true;
	} catch {
		return false;
	}
}

function installInElgato() {
	if (!isWindows) {
		throw new Error("El software de Elgato no existe para este sistema. Usa OpenDeck.");
	}
	const installedPath = path.join(process.env.APPDATA ?? "", "Elgato", "StreamDeck", "Plugins", pluginFolder);
	// Con la carpeta enlazada, el paquete sobrescribiría el propio código del proyecto.
	if (lstatSync(installedPath, { throwIfNoEntry: false })?.isSymbolicLink()) {
		const cliPath = path.join(root, "node_modules", "@elgato", "cli", "bin", "streamdeck.mjs");
		execFileSync(process.execPath, [cliPath, "restart", pluginUuid], { cwd: root, stdio: "ignore" });
		return "El plugin ya estaba enlazado con esta carpeta. Lo he actualizado y reiniciado.";
	}
	openExplorer(path.join(root, "dist", `${pluginUuid}.streamDeckPlugin`));
	return "Confirma la instalación en la ventana de Stream Deck.";
}

function installInOpenDeck() {
	const openDeckPath = listOpenDeckFolders(process.platform, process.env, os.homedir()).find((folder) => existsSync(folder));
	if (!openDeckPath) {
		throw new Error("No encuentro OpenDeck. Instálalo, ábrelo una vez y repite este paso.");
	}
	const targetPath = path.join(openDeckPath, "plugins", pluginFolder);
	const sourcePath = path.join(root, pluginFolder);
	try {
		rmSync(targetPath, { recursive: true, force: true });
		cpSync(sourcePath, targetPath, {
			recursive: true,
			filter: (source) => path.relative(sourcePath, source) !== "logs",
		});
	} catch (error) {
		// Windows no deja borrar la carpeta mientras el plugin está en marcha.
		throw new Error(`Cierra OpenDeck desde la bandeja y repite este paso (${error.code ?? error.message}).`, { cause: error });
	}
	return "Plugin copiado. Cierra OpenDeck desde la bandeja y vuelve a abrirlo.";
}

/** Yapfast pide permiso en su ventana para cada plugin, así que esta parte no se puede automatizar. */
function explainYapfast() {
	// Con la ruta copiada no hace falta buscar la carpeta en el selector de Yapfast.
	const copied = isWindows && copyToClipboard(path.resolve(scriptPath));
	const pickStep = copied
		? `"Install a plugin", pega con Ctrl+V en "Nombre de archivo" y pulsa Abrir.
     Ya tienes copiada la ruta de este archivo, que no tienes que mover de su carpeta:`
		: `"Install a plugin" y elige este archivo, sin moverlo de su carpeta.
     Si no lo ves, escribe su ruta en "Nombre de archivo":`;
	console.log(`
Falta el plugin de Yapfast, si no lo tienes ya:
  1. Settings > Plugins > Advanced: activa "Allow powerful plugins".
  2. Ahí mismo, ${pickStep}
     ${path.resolve(scriptPath)}
  3. Actívalo en Installed y acepta el aviso rojo.
  4. En Details, pulsa "Copy token" y pégalo en los ajustes de una tecla.`);

	const yapfastPath = path.join(process.env.LOCALAPPDATA ?? "", "Programs", "Yapfast");
	// Solo las versiones con plugins traen este segundo ejecutable.
	if (isWindows && existsSync(path.join(yapfastPath, "yapfast.exe")) && !existsSync(path.join(yapfastPath, "yapfast-plugins.exe"))) {
		console.log(`
ATENCIÓN: tu Yapfast no admite plugins. Instala antes la versión 0.6.0-nightly.20261222.32 o una posterior:
  https://github.com/yapfast/yapfast/releases`);
	}
}

const installers = { elgato: installInElgato, opendeck: installInOpenDeck };

async function askProgram() {
	if (!isWindows) {
		return "opendeck";
	}
	const prompt = createInterface({ input: process.stdin, output: process.stdout });
	const answer = await prompt.question("¿Dónde quieres instalarlo?\n  1. Elgato Stream Deck\n  2. OpenDeck\nEscribe 1 o 2: ");
	prompt.close();
	return { 1: "elgato", 2: "opendeck" }[answer.trim()];
}

try {
	const install = installers[process.argv[2] ?? (await askProgram())];
	if (!install) {
		throw new Error("Opción no válida. Escribe 1 o 2.");
	}
	console.log(`\n${install()}`);
	explainYapfast();
} catch (error) {
	console.error(`\nNo se ha podido instalar: ${error.message}`);
	process.exitCode = 1;
}
