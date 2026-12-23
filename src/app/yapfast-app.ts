import { spawn } from "node:child_process";
import { stat } from "node:fs/promises";
import path from "node:path";

/** What finding the program depends on, so tests can stand in for it. */
export type AppEnvironment = {
	platform: NodeJS.Platform;
	variables: Readonly<Record<string, string | undefined>>;
};

/**
 * Finds Yapfast's program.
 * @param typedPath Path the user typed, which is the only one tried when there is one.
 * @param environment Where to look.
 * @returns Full path of the program.
 * @throws {Error} When it isn't there.
 */
export async function locateYapfast(
	typedPath: string | undefined,
	environment: AppEnvironment = { platform: process.platform, variables: process.env },
): Promise<string> {
	// Windows' "Copy as path" puts quotes around it.
	const typed = String(typedPath ?? "")
		.trim()
		.replace(/^"+|"+$/g, "");
	const candidates = typed === "" ? knownPaths(environment) : [typed];
	for (const candidate of candidates) {
		if (path.isAbsolute(candidate) && (await isFile(candidate))) {
			return candidate;
		}
	}
	throw new Error(typed === "" ? "Yapfast was not found; type its path in the key's settings" : `there is no program at ${typed}`);
}

/**
 * Starts Yapfast apart from this plugin, so it outlives it. When it is already open, Yapfast itself shows
 * the window it has and the new process ends.
 * @param file Full path of the program.
 */
export function launchApp(file: string): Promise<void> {
	return new Promise((resolve, reject) => {
		const child = spawn(file, [], { cwd: path.dirname(file), detached: true, stdio: "ignore" });
		child.once("error", reject);
		child.once("spawn", () => {
			child.unref();
			resolve();
		});
	});
}

/** Where the installer puts it, for one user or for all, and then the PATH. */
function knownPaths({ platform, variables }: AppEnvironment): string[] {
	const isWindows = platform === "win32";
	const name = isWindows ? "yapfast.exe" : "yapfast";
	const installed = isWindows
		? [variables.LOCALAPPDATA && path.join(variables.LOCALAPPDATA, "Programs", "Yapfast"), variables.ProgramFiles && path.join(variables.ProgramFiles, "Yapfast")]
		: [];
	// Windows names it "Path", and a copy of the environment tells the case apart.
	const searched = (variables.PATH ?? variables.Path ?? "").split(path.delimiter);
	return [...installed, ...searched].filter((folder) => !!folder).map((folder) => path.join(folder as string, name));
}

async function isFile(file: string): Promise<boolean> {
	try {
		return (await stat(file)).isFile();
	} catch {
		return false;
	}
}
