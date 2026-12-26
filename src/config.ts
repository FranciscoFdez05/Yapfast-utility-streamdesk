/**
 * Every fixed value of the plugin, in one place.
 */

/** Port declared by the Yapfast plugin in its `yapfast-plugin.json`. */
export const defaultPort = 28765;

/** The only address the bridge is ever looked for. Yapfast serves on loopback and nowhere else. */
export const bridgeHost = "127.0.0.1";

/** Version of the bridge's answers this plugin can read. */
export const supportedProtocol = 1;

/**
 * Longest wait for a state request. The bridge answers within 20 seconds even when nothing changes,
 * and Yapfast gives up on its plugin at 30, so anything longer is a connection that died in silence.
 */
export const stateTimeoutMs = 35_000;

/** Longest wait for a key press to be carried out. */
export const commandTimeoutMs = 5_000;

/** Waits between connection attempts; the last one repeats. */
export const retryDelaysMs: readonly number[] = [500, 1_000, 2_000, 5_000];

/** Wait after a refusal that only new settings or a new Yapfast plugin can fix. */
export const refusedRetryDelayMs = 10_000;

/** Wait before asking again for an avatar that could not be read. */
export const avatarRetryDelayMs = 60_000;

/** Wait for the rest of the keys of a page before asking about their channels. */
export const watchDelayMs = 100;

/** Waits between attempts to end a hold, so a key that is up never leaves the microphone open. */
export const releaseRetryDelaysMs: readonly number[] = [300, 1_000, 2_000];
