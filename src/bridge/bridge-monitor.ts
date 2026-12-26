import { refusedRetryDelayMs, retryDelaysMs, watchDelayMs } from "../config";
import type { ConnectionSettings } from "../settings/connection-settings";
import type { BridgeClient } from "./bridge-client";
import { type BridgeCommand, BridgeError, type BridgeFailure, type CallState, type VoiceRoom } from "./protocol";

/** Where the connection stands, in terms of what the user would have to do. */
export type ConnectionStatus =
	| "notConfigured"
	| "connecting"
	| "connected"
	| "appClosed"
	| "pluginOffline"
	| "unauthorized"
	| "incompatible"
	| "notResponding";

/** Everything the keys are drawn from. `call` is only there while connected. */
export type BridgeSnapshot = {
	status: ConnectionStatus;
	call?: CallState;
};

/** The part of the client the monitor needs, so tests can stand in for it. */
export type BridgeConnection = Pick<BridgeClient, "readState" | "run" | "listRooms" | "readAvatar">;

/**
 * Keeps one connection to the bridge: follows the call's state, reconnects by itself and runs the key
 * presses in order.
 */
export class BridgeMonitor {
	private current: BridgeSnapshot = { status: "notConfigured" };
	private readonly listeners = new Set<(snapshot: BridgeSnapshot) => void>();
	private connection?: BridgeConnection;
	private loop?: AbortController;
	private wake?: () => void;
	private lastCommand: Promise<void> = Promise.resolve();
	private isAppRunning = false;
	private rooms: readonly string[] = [];
	/** The state request under way, and the channels it asks about. */
	private poll?: { rooms: readonly string[]; abort: () => void };
	private watchTimer?: NodeJS.Timeout;

	/**
	 * @param connect Makes a connection for some settings.
	 * @param reportError Receives the failures worth a line in the log.
	 */
	constructor(
		private readonly connect: (settings: ConnectionSettings) => BridgeConnection,
		private readonly reportError: (error: unknown) => void = () => {},
	) {}

	/** The latest snapshot. */
	get snapshot(): BridgeSnapshot {
		return this.current;
	}

	/**
	 * Listens for changes.
	 * @param listener Called with each new snapshot.
	 */
	onChange(listener: (snapshot: BridgeSnapshot) => void): void {
		this.listeners.add(listener);
	}

	/**
	 * Starts again with other settings.
	 * @param settings New settings, or `undefined` to stay disconnected until there are some.
	 */
	configure(settings: ConnectionSettings | undefined): void {
		this.loop?.abort();
		this.loop = undefined;
		this.connection = undefined;

		if (!settings) {
			this.publish({ status: "notConfigured" });
			return;
		}

		this.publish({ status: "connecting" });
		this.connection = this.connect(settings);
		this.loop = new AbortController();
		void this.follow(this.connection, this.loop.signal);
	}

	/**
	 * Notes whether Yapfast is open, which tells a closed Yapfast from one whose plugin is off.
	 * @param isRunning Whether it is.
	 */
	setAppRunning(isRunning: boolean): void {
		this.isAppRunning = isRunning;
		if (this.current.status === "appClosed" || this.current.status === "pluginOffline") {
			this.publish({ status: this.statusFor("unreachable") });
		}
		this.retryNow();
	}

	/**
	 * Chooses the voice channels whose people the state tells of.
	 * @param rooms Ids of the channels.
	 */
	watchRooms(rooms: Iterable<string>): void {
		this.rooms = [...new Set(rooms)].sort();
		// Asking less can wait for the next request, but a new channel can't.
		this.watchTimer ??= setTimeout(() => {
			this.watchTimer = undefined;
			const { poll } = this;
			if (poll && this.rooms.some((room) => !poll.rooms.includes(room))) {
				poll.abort();
			}
		}, watchDelayMs);
	}

	/**
	 * Runs a command after the ones already asked for, so a press and its release can't cross.
	 * @param command What to do.
	 * @throws {BridgeError} When it was not done.
	 */
	run(command: BridgeCommand): Promise<void> {
		const result = this.lastCommand.then(async () => {
			if (!this.connection) {
				throw new BridgeError("unreachable", "the connection is not configured");
			}
			// Pressing a key is also how a user checks whether it works again.
			this.retryNow();
			await this.connection.run(command);
		});
		this.lastCommand = result.catch(() => {});

		return result;
	}

	/**
	 * Reads the voice channels the account may join.
	 * @returns The channels.
	 * @throws {BridgeError} When they can't be read.
	 */
	async listRooms(): Promise<VoiceRoom[]> {
		if (!this.connection) {
			throw new BridgeError("unreachable", "the connection is not configured");
		}
		return this.connection.listRooms();
	}

	/**
	 * Reads the avatar of someone in the call.
	 * @param person Id of the person.
	 * @returns The picture as a data URI.
	 * @throws {BridgeError} When it can't be read.
	 */
	async readAvatar(person: string): Promise<string> {
		if (!this.connection) {
			throw new BridgeError("unreachable", "the connection is not configured");
		}
		return this.connection.readAvatar(person);
	}

	private retryNow(): void {
		this.wake?.();
	}

	/** Follows the state until `signal` says these settings are no longer the current ones. */
	private async follow(connection: BridgeConnection, signal: AbortSignal): Promise<void> {
		let revision: string | undefined;
		let failures = 0;

		while (!signal.aborted) {
			const restart = new AbortController();
			const poll = { rooms: this.rooms, abort: () => restart.abort() };
			this.poll = poll;
			try {
				const call = await connection.readState(revision, AbortSignal.any([signal, restart.signal]), poll.rooms);
				if (signal.aborted) {
					return;
				}
				revision = call.revision;
				failures = 0;
				this.publish({ status: "connected", call });
			} catch (error) {
				if (signal.aborted) {
					return;
				}
				if (restart.signal.aborted) {
					continue;
				}
				const failure = error instanceof BridgeError ? error.failure : "incompatible";
				const status = this.statusFor(failure);
				if (status !== this.current.status) {
					this.reportError(error);
				}
				this.publish({ status });
				revision = undefined;
				const isRefused = failure === "unauthorized" || failure === "incompatible";
				await this.pause(isRefused ? refusedRetryDelayMs : retryDelaysMs[Math.min(failures, retryDelaysMs.length - 1)], signal);
				failures++;
			}
		}
	}

	private statusFor(failure: BridgeFailure): ConnectionStatus {
		switch (failure) {
			case "unreachable":
				return this.isAppRunning ? "pluginOffline" : "appClosed";
			case "unauthorized":
			case "incompatible":
				return failure;
			default:
				return "notResponding";
		}
	}

	/** Waits, unless the settings change or something suggests trying at once. */
	private pause(delayMs: number, signal: AbortSignal): Promise<void> {
		return new Promise((resolve) => {
			const finish = (): void => {
				clearTimeout(timer);
				signal.removeEventListener("abort", finish);
				this.wake = undefined;
				resolve();
			};
			const timer = setTimeout(finish, delayMs);
			signal.addEventListener("abort", finish);
			this.wake = finish;
		});
	}

	private publish(next: BridgeSnapshot): void {
		const isSame = next.status === this.current.status && next.call?.revision === this.current.call?.revision;
		if (isSame) {
			return;
		}
		this.current = next;
		for (const listener of this.listeners) {
			listener(next);
		}
	}
}
