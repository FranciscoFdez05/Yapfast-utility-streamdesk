/**
 * Decide la versión del paquete. Stream Deck no instala encima un plugin con la misma versión, así que el
 * cuarto número sube con respecto al instalado. Sin nada instalado, como en la release, es 0.
 * @param {string} version Versión del proyecto, con tres números.
 * @param {string | undefined} installed Versión instalada, con cuatro.
 * @returns {string} Versión con cuatro números.
 */
export function nextBuildVersion(version, installed) {
	const build = installed?.startsWith(`${version}.`) ? Number(installed.slice(version.length + 1)) + 1 : 0;
	return `${version}.${Number.isInteger(build) ? build : 0}`;
}
