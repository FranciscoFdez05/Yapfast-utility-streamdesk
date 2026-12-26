import commonjs from "@rollup/plugin-commonjs";
import nodeResolve from "@rollup/plugin-node-resolve";
import terser from "@rollup/plugin-terser";
import typescript from "@rollup/plugin-typescript";
import fs from "node:fs";
import path from "node:path";
import url from "node:url";

const isWatching = !!process.env.ROLLUP_WATCH;
const sdPlugin = "com.franciscofdez05.yapfast-utility-streamdesk.sdPlugin";

/** Texts of the licenses of every library that ends up in the bundle, and of those in `ui`. */
function thirdPartyNotices(bundle) {
	const folders = new Set();
	for (const { modules = {} } of Object.values(bundle)) {
		for (const [id, { renderedLength }] of Object.entries(modules)) {
			const folder = /^.*[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+/.exec(id.replace(/^\0/, ""))?.[0];
			if (folder && renderedLength > 0) {
				folders.add(folder);
			}
		}
	}
	const notices = [...folders].sort().map((folder) => {
		const { name, version, license } = JSON.parse(fs.readFileSync(path.join(folder, "package.json"), "utf8"));
		const file = fs.readdirSync(folder).find((entry) => /^licen[cs]e/i.test(entry));
		if (!file) {
			throw new Error(`${name} has no license file`);
		}
		return `${name} ${version} (${license})\n\n${fs.readFileSync(path.join(folder, file), "utf8").trim()}\n`;
	});
	return [...notices, fs.readFileSync("scripts/ui-notices.txt", "utf8")].join(`\n${"-".repeat(80)}\n\n`).replaceAll("\r\n", "\n");
}

/**
 * @type {import('rollup').RollupOptions}
 */
const config = {
	input: "src/plugin.ts",
	output: {
		file: `${sdPlugin}/bin/plugin.js`,
		sourcemap: isWatching,
		sourcemapPathTransform: (relativeSourcePath, sourcemapPath) => {
			return url.pathToFileURL(path.resolve(path.dirname(sourcemapPath), relativeSourcePath)).href;
		},
	},
	plugins: [
		{
			name: "watch-externals",
			buildStart: function () {
				this.addWatchFile(`${sdPlugin}/manifest.json`);
			},
		},
		typescript({
			include: ["src/**/*.ts"],
			mapRoot: isWatching ? "./" : undefined,
		}),
		nodeResolve({
			browser: false,
			exportConditions: ["node"],
			preferBuiltins: true,
		}),
		commonjs(),
		!isWatching && terser(),
		{
			name: "emit-module-package-file",
			generateBundle(options, bundle) {
				this.emitFile({ fileName: "THIRD-PARTY-NOTICES.txt", source: thirdPartyNotices(bundle), type: "asset" });
				this.emitFile({ fileName: "package.json", source: `{ "type": "module" }`, type: "asset" });
			},
		},
	],
};

export default config;
