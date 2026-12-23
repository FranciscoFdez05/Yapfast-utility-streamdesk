import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { type WebSocket, WebSocketServer } from "ws";

const pluginId = "com.franciscofdez05.yapfast-utility-streamdesk";
export const pluginDirectory = path.join(import.meta.dirname, "..", `${pluginId}.sdPlugin`);

type Message = Record<string, unknown> & { event: string; context?: string; id?: string; payload?: Record<string, unknown> };

/**
 * Where the two programs differ in what a Node plugin sees. OpenDeck's column is from its source at
 * 42d777d: `plugins/mod.rs`, `plugins/info_param.rs` and `events/outbound/settings.rs`.
 */
export const hosts = {
	elgato: { pluginUuid: pluginId, version: "7.5.1.22901", echoesIds: true },
	// The UUID is the folder's name, answers carry no id, and a plugin is told "windows" on Linux too.
	openDeck: { pluginUuid: `${pluginId}.sdPlugin`, version: "7.1.0", echoesIds: false },
} as const;

/** Runs the built plugin as Stream Deck's software does, with one device and whatever keys a test adds. */
export class FakeHost {
	readonly messages: Message[] = [];
	globalSettings: Record<string, unknown> = {};
	private output = "";

	private constructor(
		private readonly host: (typeof hosts)[keyof typeof hosts],
		private readonly server: WebSocketServer,
		private readonly process: ChildProcess,
		private readonly socket: WebSocket,
	) {}

	static async start(name: keyof typeof hosts, globalSettings: Record<string, unknown>, language = "en"): Promise<FakeHost> {
		const host = hosts[name];
		const server = new WebSocketServer({ host: "127.0.0.1", port: 0 });
		await once(server, "listening");
		const info = {
			application: { font: "sans", language, platform: "windows", platformVersion: "10.0.19045", version: host.version },
			plugin: { uuid: host.pluginUuid, version: "1.0.0.0" },
			devicePixelRatio: 1,
			colors: {},
			devices: [{ id: "device", name: "Deck", size: { rows: 3, columns: 5 }, type: 0 }],
		};
		const child = spawn(
			process.env.PLUGIN_NODE ?? process.execPath,
			[
				path.join("bin", "plugin.js"),
				...["-port", String((server.address() as AddressInfo).port)],
				...["-pluginUUID", host.pluginUuid],
				...["-registerEvent", "registerPlugin"],
				...["-info", JSON.stringify(info)],
			],
			{ cwd: pluginDirectory, stdio: ["ignore", "pipe", "pipe"] },
		);
		const [socket] = (await once(server, "connection")) as [WebSocket];
		const fake = new FakeHost(host, server, child, socket);
		fake.globalSettings = globalSettings;
		for (const stream of [child.stdout, child.stderr]) {
			stream?.on("data", (chunk: Buffer) => (fake.output += chunk.toString()));
		}
		socket.on("message", (data) => fake.receive(JSON.parse(data.toString())));
		return fake;
	}

	/** Everything the plugin printed, which is empty unless it broke. */
	get printed(): string {
		return this.output;
	}

	private receive(message: Message): void {
		this.messages.push(message);
		if (message.event === "getGlobalSettings") {
			this.sendGlobalSettings(this.host.echoesIds ? message.id : undefined);
		} else if (message.event === "setGlobalSettings") {
			this.globalSettings = message.payload ?? {};
		}
	}

	private sendGlobalSettings(id?: string): void {
		this.send({ event: "didReceiveGlobalSettings", payload: { settings: this.globalSettings }, ...(id && { id }) });
	}

	send(message: Record<string, unknown>): void {
		this.socket.send(JSON.stringify(message));
	}

	/** Settings saved in the property inspector. */
	saveGlobalSettings(settings: Record<string, unknown>): void {
		this.globalSettings = settings;
		this.sendGlobalSettings();
	}

	/** Sends an event about a key of ours, whose context is the action's name. */
	key(event: string, action: string, settings: Record<string, unknown> = {}): void {
		this.send({
			event,
			action: `${pluginId}.${action}`,
			context: action,
			device: "device",
			payload: { settings, coordinates: { row: 0, column: 0 }, controller: "Keypad", state: 0, isInMultiAction: false },
		});
	}

	/** Payloads of one kind of message about a key, oldest first. */
	sentTo(context: string, event: string): Record<string, unknown>[] {
		return this.messages.filter((message) => message.event === event && message.context === context).map((message) => message.payload ?? {});
	}

	async stop(): Promise<void> {
		const exited = once(this.process, "exit");
		this.process.kill();
		await exited;
		this.socket.terminate();
		this.server.close();
	}
}
