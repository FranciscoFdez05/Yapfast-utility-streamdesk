import type { JsonObject } from "@elgato/utils";

import { defaultPort } from "../config";

/** Where the bridge is and the token it asks for. */
export type ConnectionSettings = {
	port: number;
	token: string;
};

/**
 * Reads the global settings the property inspector saves, which are whatever the user typed.
 * @param stored Settings as stored.
 * @returns Usable settings, or `undefined` while the token is missing or the port is not valid.
 */
export function parseConnectionSettings(stored: JsonObject): ConnectionSettings | undefined {
	// Accepts the whole header as well: it is easy to copy it from Yapfast's own error message.
	const token = String(stored.token ?? "")
		.trim()
		.replace(/^Bearer\s+/i, "");
	const portText = String(stored.port ?? "").trim();
	const port = portText === "" ? defaultPort : Number(portText);

	// Yapfast's tokens are plain ASCII words; anything else is a bad paste that fetch would refuse.
	if (!/^[\x21-\x7e]+$/.test(token) || !Number.isInteger(port) || port < 1024 || port > 65_535) {
		return undefined;
	}

	return { port, token };
}
