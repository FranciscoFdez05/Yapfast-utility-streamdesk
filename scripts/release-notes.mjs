// Guarda en un archivo la parte de CHANGELOG.md de una versión, que es la descripción de su release.
// Uso: node scripts/release-notes.mjs 1.1.0 notes.md

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [version, outputPath] = process.argv.slice(2);
const changelog = readFileSync(path.join(import.meta.dirname, "..", "CHANGELOG.md"), "utf8").replaceAll("\r\n", "\n");
const section = changelog.split(/^## /m).find((part) => part.split(/\s/, 1)[0] === version);
if (!section) {
	throw new Error(`CHANGELOG.md no tiene la versión ${version}`);
}
writeFileSync(outputPath, `${section.slice(section.indexOf("\n")).trim()}\n`);
