import fs from "node:fs";
import path from "node:path";

import { type KeyImage, keyImages } from "./key-view";

/**
 * Loads the key images as data URIs, the one form both Elgato's software and OpenDeck draw the same:
 * each looks for files by a path in its own way.
 * @param pluginDirectory Folder of the plugin, where `manifest.json` is.
 * @returns The images by name.
 */
export function loadKeyImages(pluginDirectory: string): Readonly<Record<KeyImage, string>> {
	const entries = keyImages.map((name) => {
		const bytes = fs.readFileSync(path.join(pluginDirectory, "imgs", "keys", `${name}@2x.png`));
		return [name, `data:image/png;base64,${bytes.toString("base64")}`];
	});

	return Object.fromEntries(entries) as Record<KeyImage, string>;
}
