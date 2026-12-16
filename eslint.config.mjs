import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
	{ ignores: ["node_modules/", "dist/", "yapfast-plugin/target/", "*.sdPlugin/bin/", "*.sdPlugin/ui/sdpi-components.js"] },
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
);
