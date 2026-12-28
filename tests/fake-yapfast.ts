import http from "node:http";
import type { AddressInfo } from "node:net";

/** One request that got past the token, for a test to answer. */
export type Incoming = {
	method: string;
	path: string;
	respond: (status: number, body: unknown) => void;
};

/**
 * Stands in for Yapfast's `net.listen`: loopback only, a bearer token, and its plugin behind.
 */
export class FakeYapfast {
	readonly token = "yf_test-token";
	/** Every request the plugin heard of, as `METHOD path`. */
	readonly heard: string[] = [];
	private readonly server: http.Server;

	constructor(private readonly handle: (incoming: Incoming) => void) {
		this.server = http.createServer((request, response) => {
			const respond = (status: number, body: unknown): void => {
				response.writeHead(status, { "content-type": "application/json", connection: "close" });
				response.end(JSON.stringify(body));
			};
			if (request.headers.authorization !== `Bearer ${this.token}`) {
				respond(401, {});
				return;
			}
			const incoming = { method: request.method ?? "", path: request.url ?? "", respond };
			this.heard.push(`${incoming.method} ${incoming.path}`);
			this.handle(incoming);
		});
	}

	get port(): number {
		return (this.server.address() as AddressInfo).port;
	}

	async listen(port = 0): Promise<void> {
		await new Promise<void>((resolve, reject) => {
			this.server.once("error", reject);
			this.server.listen(port, "127.0.0.1", resolve);
		});
	}

	async close(): Promise<void> {
		const closed = new Promise((resolve) => this.server.close(resolve));
		this.server.closeAllConnections();
		await closed;
	}
}

/** A state answer's body, for a call with nothing muted unless said otherwise. */
export function stateBody(revision: string, changes: Record<string, unknown> = {}): Record<string, unknown> {
	return { protocol: 1, revision, inCall: true, muted: false, deafened: false, serverMuted: false, speaking: false, room: "discord:1:2", pendingRoom: null, ...changes };
}

/**
 * A plugin behind the endpoint that holds requests as the real one does.
 */
export class FakeCall {
	private body = stateBody("1-0");
	private changes = 0;
	private held: Incoming[] = [];
	private people: { id: string; name: string; silenced: boolean; avatar?: string | null; muted?: boolean; deafened?: boolean; speaking?: boolean }[] = [
		{ id: "7", name: "Ada", silenced: false },
		{ id: "8", name: "Bob", silenced: false },
	];
	/** A plugin from before 1.0.0, with no channels. */
	isOutdated = false;
	rooms = [
		{ id: "discord:1:2", name: "Lounge", server: "Home" },
		{ id: "discord:1:3", name: "Music", server: "Home" },
		{ id: "discord:5:6", name: "Lounge", server: "Work" },
	];

	readonly handle = (incoming: Incoming): void => {
		if (incoming.method === "GET") {
			if (incoming.path.startsWith("/v1/person/avatar")) {
				incoming.respond(200, { picture: "iVBORw0KGgoAAAA=" });
			} else if (incoming.path === "/v1/rooms") {
				incoming.respond(this.isOutdated ? 404 : 200, { rooms: this.rooms });
			} else if (new URLSearchParams(incoming.path.split("?")[1]).get("since") === this.body.revision) {
				this.held.push(incoming);
			} else {
				incoming.respond(200, this.body);
			}
			return;
		}
		const [path, query] = incoming.path.split("?");
		if (path === "/v1/call/join") {
			incoming.respond(202, { ok: true, waiting: true });
			this.change({ pendingRoom: new URLSearchParams(query).get("room") });
			return;
		}
		if (!this.body.inCall) {
			incoming.respond(409, { error: "notInCall" });
			return;
		}
		incoming.respond(200, { ok: true });
		if (path === "/v1/person/toggle") {
			const id = new URLSearchParams(query).get("person");
			this.setPeople(this.people.map((person) => (person.id === id ? { ...person, silenced: !person.silenced } : person)));
			return;
		}
		const changesByPath: Record<string, Record<string, unknown>> = {
			"/v1/mute/toggle": { muted: !this.body.muted },
			"/v1/mute/on": { muted: true },
			"/v1/mute/off": { muted: false },
			"/v1/deafen/toggle": { deafened: !this.body.deafened },
			"/v1/call/leave": { inCall: false, room: null },
		};
		this.change(changesByPath[incoming.path] ?? {});
	};

	setPeople(people: FakeCall["people"]): void {
		this.people = people;
		this.change({ people });
	}

	change(changes: Record<string, unknown>): void {
		this.changes++;
		this.body = { ...this.body, ...changes, revision: `1-${this.changes}` };
		for (const incoming of this.held.splice(0)) {
			incoming.respond(200, this.body);
		}
	}
}
