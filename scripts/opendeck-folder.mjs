import path from "node:path";

/**
 * Lists where OpenDeck may keep its configuration, the likeliest first.
 * @param {NodeJS.Platform} platform Operating system.
 * @param {Record<string, string | undefined>} environment Environment variables.
 * @param {string} homeDirectory Home folder of the user.
 * @returns {string[]} Candidate folders.
 */
export function listOpenDeckFolders(platform, environment, homeDirectory) {
	if (platform === "win32") {
		return [path.join(environment.APPDATA ?? path.join(homeDirectory, "AppData", "Roaming"), "opendeck")];
	}
	return [
		path.join(environment.XDG_CONFIG_HOME || path.join(homeDirectory, ".config"), "opendeck"),
		path.join(homeDirectory, ".var", "app", "me.amankhanna.opendeck", "config", "opendeck"),
	];
}
