import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
	{ ignores: ["node_modules/", "dist/", "*.sdPlugin/bin/", "*.sdPlugin/ui/sdpi-components.js"] },
	js.configs.recommended,
	...tseslint.configs.recommended,
	{
		files: ["src/**/*.ts", "tests/**/*.ts"],
		rules: {
			"@typescript-eslint/naming-convention": [
				"error",
				{ selector: ["variable", "parameter", "function", "classProperty", "classMethod"], format: ["camelCase"] },
				{ selector: "typeLike", format: ["PascalCase"] },
			],
		},
	},
	{
		files: ["**/*.mjs"],
		languageOptions: { globals: { process: "readonly", console: "readonly", Buffer: "readonly" } },
	},
	{
		files: ["*.sdPlugin/ui/*.js"],
		languageOptions: { sourceType: "script", globals: { document: "readonly", SDPIComponents: "readonly" } },
	},
	{
		// They share the page with connection.js, which defines the last two.
		files: ["*.sdPlugin/ui/sound.js", "*.sdPlugin/ui/join.js"],
		languageOptions: { globals: { Audio: "readonly", i18n: "readonly", streamDeckClient: "readonly" } },
	},
	{
		// Yapfast runs the file as a function body, with `yapfast` as its argument.
		files: ["yapfast-plugin/plugin.js"],
		languageOptions: { sourceType: "script", globals: { yapfast: "readonly" } },
	},
);
