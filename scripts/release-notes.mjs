// Guarda en un archivo la descripción de la release de una versión: su parte de CHANGELOG.md y, detrás,
// las instrucciones de docs/instalacion-release.md.
// Uso: node scripts/release-notes.mjs 1.2.0 notes.md

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [version, outputPath] = process.argv.slice(2);
const read = (...names) => readFileSync(path.join(import.meta.dirname, "..", ...names), "utf8").replaceAll("\r\n", "\n");
const changelog = read("CHANGELOG.md");
const section = changelog.split(/^## /m).find((part) => part.split(/\s/, 1)[0] === version);
if (!section) {
	throw new Error(`CHANGELOG.md no tiene la versión ${version}`);
}
const changes = section.slice(section.indexOf("\n")).trim();
writeFileSync(outputPath, `${changes}\n\n${read("docs", "instalacion-release.md").trim()}\n`);
