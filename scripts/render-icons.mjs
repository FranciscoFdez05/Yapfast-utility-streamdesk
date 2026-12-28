// Draws every icon of both plugins from the shapes below. Run it with `npm run icons`.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const projectDirectory = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const imagesDirectory = path.join(projectDirectory, "com.franciscofdez05.yapfast-utility-streamdesk.sdPlugin", "imgs");
const assetsDirectory = path.join(projectDirectory, "assets");

const palette = { white: "#f2f3f5", red: "#f2545b", green: "#3ecf7a", grey: "#80848e", amber: "#f0b232", blue: "#3b9dff", background: "#1e1f26", accent: "#5b6ee1" };

// Shapes on a 24 x 24 grid. `color` fills or strokes them.
const shapes = {
	mic: (color) =>
		`<rect x="9" y="3" width="6" height="11" rx="3" fill="${color}"/><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5V21M9 21h6" ${stroke(color)}/>`,
	sound: (color) =>
		`<path d="M4 15v-3a8 8 0 0 1 16 0v3" ${stroke(color)}/><rect x="3" y="14" width="5" height="7" rx="2" fill="${color}"/><rect x="16" y="14" width="5" height="7" rx="2" fill="${color}"/>`,
	call: (color) => `<path d="M2 14.2C2 10.8 6.5 8 12 8s10 2.8 10 6.2c0 1.4-.6 2.4-1.8 2.2l-3-.5c-.8-.1-1.2-.7-1.2-1.5v-1.7a13 13 0 0 0-8 0v1.7c0 .8-.4 1.4-1.2 1.5l-3 .5C2.6 16.6 2 15.6 2 14.2z" fill="${color}"/>`,
	channel: (color) =>
		`<path d="M3 9.5v5h3.5L11 18.5v-13L6.5 9.5z" fill="${color}" stroke="${color}" stroke-width="1.5" stroke-linejoin="round"/><path d="M14.5 9a4.2 4.2 0 0 1 0 6M17.5 6a8.4 8.4 0 0 1 0 12" ${stroke(color)}/>`,
	effect: (color) =>
		`<path d="M9 17.5V5.5l10-2v12" ${stroke(color)}/><circle cx="6.5" cy="17.5" r="3" fill="${color}"/><circle cx="16.5" cy="15.5" r="3" fill="${color}"/>`,
	person: (color) => `<circle cx="12" cy="8" r="4.5" fill="${color}"/><path d="M3.5 20.5a8.5 6.5 0 0 1 17 0z" fill="${color}"/>`,
	open: (color) => `<path d="M11 4.5H6A1.5 1.5 0 0 0 4.5 6v12A1.5 1.5 0 0 0 6 19.5h12a1.5 1.5 0 0 0 1.5-1.5v-5M15 4.5h4.5V9M19 5 10 14" ${stroke(color)}/>`,
	warning: (color) => `<path d="M12 4 21.5 20H2.5z" ${stroke(color)}/><path d="M12 10v4.5" ${stroke(color)}/><circle cx="12" cy="17.2" r="1.2" fill="${color}"/>`,
	slash: (color) => `<path d="M4 3.5 20 20.5" stroke="${palette.background}" stroke-width="5" stroke-linecap="round"/><path d="M4 3.5 20 20.5" ${stroke(color)}/>`,
	plainSlash: (color) => `<path d="M4 3.5 20 20.5" ${stroke(color)}/>`,
	waves: (color) => `<path d="M3.5 7.5v5M20.5 7.5v5" ${stroke(color)}/>`,
};

function stroke(color) {
	return `fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;
}

/** A 144 x 144 key. A key with a title keeps its lower part free. */
function keySvg(content, { hasTitle = false, ring } = {}) {
	const scale = hasTitle ? 2.8 : 4;
	const offsetX = 72 - 12 * scale;
	const offsetY = hasTitle ? 12 : offsetX;
	const border = ring ? `<rect x="5" y="5" width="134" height="134" rx="18" fill="none" stroke="${ring}" stroke-width="8"/>` : "";
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144"><rect width="144" height="144" fill="${palette.background}"/>${border}<g transform="translate(${offsetX} ${offsetY}) scale(${scale})">${content}</g></svg>`;
}

function glyphSvg(content) {
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${content}</svg>`;
}

const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144">
<rect width="144" height="144" rx="30" fill="${palette.background}"/>
<rect x="16" y="16" width="72" height="72" rx="14" fill="${palette.accent}"/>
<g transform="translate(22 22) scale(2.5)">${shapes.mic(palette.white)}</g>
<rect x="98" y="16" width="30" height="30" rx="8" fill="${palette.green}"/>
<rect x="98" y="58" width="30" height="30" rx="8" fill="${palette.grey}"/>
<rect x="16" y="98" width="30" height="30" rx="8" fill="${palette.grey}"/>
<rect x="58" y="98" width="30" height="30" rx="8" fill="${palette.grey}"/>
<rect x="98" y="98" width="30" height="30" rx="8" fill="${palette.red}"/>
</svg>`;

const keys = {
	"mic-on": keySvg(shapes.mic(palette.white)),
	"mic-speaking": keySvg(shapes.mic(palette.green), { ring: palette.green }),
	"mic-muted": keySvg(shapes.mic(palette.red) + shapes.slash(palette.red)),
	"mic-idle": keySvg(shapes.mic(palette.grey), { hasTitle: true }),
	"sound-on": keySvg(shapes.sound(palette.white)),
	"sound-off": keySvg(shapes.sound(palette.red) + shapes.slash(palette.red)),
	"sound-idle": keySvg(shapes.sound(palette.grey), { hasTitle: true }),
	"call-leave": keySvg(shapes.call(palette.red)),
	"call-idle": keySvg(shapes.call(palette.grey), { hasTitle: true }),
	// These keep room for a title, as only the user can say which channel or sound a key is.
	channel: keySvg(shapes.channel(palette.white), { hasTitle: true }),
	"channel-joined": keySvg(shapes.channel(palette.green), { hasTitle: true, ring: palette.green }),
	"channel-occupied": keySvg(shapes.channel(palette.white), { hasTitle: true, ring: palette.blue }),
	"channel-idle": keySvg(shapes.channel(palette.grey), { hasTitle: true }),
	effect: keySvg(shapes.effect(palette.white), { hasTitle: true }),
	"effect-idle": keySvg(shapes.effect(palette.grey), { hasTitle: true }),
	person: keySvg(shapes.person(palette.white), { hasTitle: true }),
	"person-muted": keySvg(shapes.person(palette.red) + shapes.slash(palette.red), { hasTitle: true }),
	"person-idle": keySvg(shapes.person(palette.grey), { hasTitle: true }),
	open: keySvg(shapes.open(palette.white)),
	offline: keySvg([6, 12, 18].map((x) => `<circle cx="${x}" cy="12" r="1.8" fill="${palette.grey}"/>`).join("")),
	warning: keySvg(shapes.warning(palette.amber), { hasTitle: true }),
};

// The actions list asks for one colour on a transparent background.
const actions = {
	mute: glyphSvg(shapes.mic("#ffffff") + shapes.plainSlash("#ffffff")),
	deafen: glyphSvg(shapes.sound("#ffffff") + shapes.plainSlash("#ffffff")),
	hold: glyphSvg(shapes.mic("#ffffff") + shapes.waves("#ffffff")),
	leave: glyphSvg(shapes.call("#ffffff")),
	join: glyphSvg(shapes.channel("#ffffff")),
	sound: glyphSvg(shapes.effect("#ffffff")),
	person: glyphSvg(shapes.person("#ffffff")),
	channel: glyphSvg(`<circle cx="12" cy="12" r="10" ${stroke("#ffffff")}/><g transform="translate(5.6 5.4) scale(0.55)">${shapes.channel("#ffffff")}</g>`),
	open: glyphSvg(shapes.open("#ffffff")),
};

/** Writes an image at its size and, for screens with twice the pixels, at double. */
async function writePair(svg, folder, name, size, doubleSize = size * 2) {
	const directory = path.join(imagesDirectory, folder);
	await fs.mkdir(directory, { recursive: true });
	await render(svg, size).png().toFile(path.join(directory, `${name}.png`));
	await render(svg, doubleSize).png().toFile(path.join(directory, `${name}@2x.png`));
}

function render(svg, size) {
	return sharp(Buffer.from(svg), { density: 600 }).resize(size, size);
}

for (const [name, svg] of Object.entries(keys)) {
	await writePair(svg, "keys", name, 72);
}
for (const [name, svg] of Object.entries(actions)) {
	await writePair(svg, "actions", name, 20);
}
await writePair(glyphSvg(shapes.mic("#ffffff")), "plugin", "category", 28);
await writePair(logoSvg, "plugin", "plugin", 256);
await render(logoSvg, 128).webp({ quality: 90 }).toFile(path.join(projectDirectory, "yapfast-plugin", "icon.webp"));

// The README's pictures: the logo and the keys as they look, side by side.
await fs.mkdir(assetsDirectory, { recursive: true });
await fs.writeFile(path.join(assetsDirectory, "logo.svg"), `${logoSvg}\n`);
const shown = ["mic-on", "mic-speaking", "mic-muted", "sound-on", "sound-off", "call-leave"];
const tiles = await Promise.all(shown.map((name) => render(keys[name], 144).png().toBuffer()));
await sharp({ create: { width: shown.length * 160 + 16, height: 176, channels: 4, background: "#0f1014" } })
	.composite(tiles.map((input, index) => ({ input, left: 16 + index * 160, top: 16 })))
	.png()
	.toFile(path.join(assetsDirectory, "preview.png"));
