import { bridgeHost, commandTimeoutMs, stateTimeoutMs } from "../config";
import type { ConnectionSettings } from "../settings/connection-settings";
import { type BridgeCommand, BridgeError, type BridgeFailure, type CallState, parseCallState, parseRooms, pathOf, type VoiceRoom } from "./protocol";

/** Failures by HTTP status. 401 and 503 are Yapfast's own answers; the rest are its plugin's. */
const failuresByStatus: Readonly<Record<number, BridgeFailure>> = {
	401: "unauthorized",
	403: "unauthorized",
	404: "incompatible",
	409: "notInCall",
	422: "refused",
	500: "commandFailed",
	503: "notResponding",
	504: "notResponding",
};

/**
 * Talks to the endpoint Yapfast serves for its plugin. One request per call and no state of its own.
 */
export class BridgeClient {
	/**
	 * @param settings Port and token of the endpoint.
	 */
	constructor(private readonly settings: ConnectionSettings) {}

	/**
	 * Reads the state of the call.
	 * @param since Revision already known. With one, the answer is held until there is a newer state.
	 * @param signal Cancels the request.
	 * @returns The current state.
	 * @throws {BridgeError} When the endpoint can't be reached or refuses the request.
	 */
	async readState(since: string | undefined, signal: AbortSignal): Promise<CallState> {
		const query = since === undefined ? "" : `?since=${encodeURIComponent(since)}`;
		const response = await this.request("GET", `/v1/state${query}`, AbortSignal.any([signal, AbortSignal.timeout(stateTimeoutMs)]));

		return parseCallState(await response.json().catch(() => undefined));
	}

	/**
	 * Carries out a key press.
	 * @param command What to do.
	 * @throws {BridgeError} When it was not done.
	 */
	async run(command: BridgeCommand): Promise<void> {
		const response = await this.request("POST", pathOf(command), AbortSignal.timeout(commandTimeoutMs));
		await response.body?.cancel();
	}

	/**
	 * Reads the voice channels the account may join.
	 * @returns The channels, in Yapfast's order.
	 * @throws {BridgeError} When they can't be read.
	 */
	async listRooms(): Promise<VoiceRoom[]> {
		const response = await this.request("GET", "/v1/rooms", AbortSignal.timeout(commandTimeoutMs));
		return parseRooms(await response.json().catch(() => undefined));
	}

	private async request(method: string, path: string, signal: AbortSignal): Promise<Response> {
		let response: Response;
		try {
			response = await fetch(`http://${bridgeHost}:${this.settings.port}${path}`, {
				method,
				signal,
				// A redirect would carry the token to wherever it points.
				redirect: "error",
				headers: { authorization: `Bearer ${this.settings.token}` },
			});
		} catch (error) {
			if (error instanceof Error && error.name === "TimeoutError") {
				throw new BridgeError("notResponding", `${method} ${path} timed out`);
			}
			const cause = error instanceof Error && error.cause instanceof Error ? error.cause.message : String(error);
			throw new BridgeError("unreachable", cause);
		}

		if (!response.ok) {
			const body = (await response.json().catch(() => undefined)) as { reason?: unknown } | null | undefined;
			const reason = typeof body?.reason === "string" ? `: ${body.reason}` : "";
			throw new BridgeError(failuresByStatus[response.status] ?? "incompatible", `${method} ${path} answered ${response.status}${reason}`);
		}

		return response;
	}
}
