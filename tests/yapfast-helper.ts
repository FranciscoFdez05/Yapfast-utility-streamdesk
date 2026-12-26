import { type ChildProcess, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { FakeYapfast, type Incoming } from "./fake-yapfast";

export const yapfastPluginDirectory = path.join(import.meta.dirname, "..", "yapfast-plugin");

const requestFrame = 2;
const replyFrame = 3;
const headerBytes = 13;

type Frame = Record<string, unknown> & { t: string; call?: number; request?: { method: string; payload: Record<string, unknown> } };

/**
 * Runs the Yapfast plugin (plugin API 2) in Yapfast's own helper, `yapfast-plugins run`, and stands where the app
 * would: answers its calls and serves its endpoint. The frames are a 13-byte header (u32 length, u8
 * kind, u64 id, little-endian) and a JSON payload, as the official harness speaks them.
 */
export class YapfastHelper {
	/** Host calls the plugin made, as `method payload`. */
	readonly calls: string[] = [];
	readonly problems: string[] = [];
	voice: Record<string, unknown> | null = null;
	/** Answers to `net.listen` other than serving, used up in order. */
	readonly refusals: Record<string, unknown>[] = [];
	/** What `rooms.list` answers. */
	rooms: Record<string, unknown>[] = [
		{ id: "discord:1:2", name: "Lounge", server: "1", kind: "voice" },
		{ id: "discord:1:3", name: "Music", server: "1", kind: "voice" },
		{ id: "discord:1:4", name: "general", server: "1", kind: "text" },
		{ id: "discord:1:5", name: "Staff", server: "1", kind: "voice", locked: true },
		{ id: "discord:@me:7", name: "Ada", kind: "dm", dm: true },
	];
	/** Someone comes into a channel, or everyone leaves it, as Yapfast tells of it. */
	setPeopleIn(id: string, people: string[]): void {
		const room = this.rooms.find((listed) => listed.id === id)!;
		const kind = people.length > 0 ? "voice_join" : "voice_leave";
		room.voice = people.map((person) => ({ id: person, name: person, own: false }));
		this.event(kind, { person: "7", room: id });
	}

	/** How each person sounds, by id, as Yapfast has them. */
	readonly volumes: Record<string, { percent: number; muted: boolean }> = {};
	/** Avatars Yapfast can tell of now, by person. */
	readonly avatars: Record<string, string> = {};
	/** The avatar each person's one message in the server comes with, by person. */
	readonly authors: Record<string, string> = {};
	readonly storage: Record<string, unknown> = {};
	/** Whether the person has just done something in Yapfast for the plugin. */
	private hasGesture = false;
	clockMs = 1_767_225_600_000;
	endpoint?: FakeYapfast;
	private readonly manifest = JSON.parse(fs.readFileSync(path.join(yapfastPluginDirectory, "yapfast-plugin.json"), "utf8"));
	private readonly process: ChildProcess;
	private readonly waiting = new Map<number, Incoming>();
	private buffer = Buffer.alloc(0);
	private nextFrame = 1;
	private nextRequest = 1;
	private onActivated = (): void => {};

	constructor(helperPath: string) {
		this.process = spawn(helperPath, ["run", "--store", yapfastPluginDirectory], {
			stdio: ["pipe", "pipe", "ignore"],
		});
		this.process.stdout?.on("data", (chunk: Buffer) => this.read(chunk));
	}

	async activate(): Promise<void> {
		const activated = new Promise<void>((resolve, reject) => {
			this.onActivated = resolve;
			this.process.once("exit", () => reject(new Error(`the helper stopped: ${this.problems.join()} after ${this.calls.join()}`)));
		});
		this.write(1, { t: "hello", api: 2 });
		const scriptPath = path.join(yapfastPluginDirectory, this.manifest.script);
		this.write(requestFrame, {
			t: "activate",
			plugin: this.manifest.id,
			load: { script: scriptPath, script_sha256: createHash("sha256").update(fs.readFileSync(scriptPath)).digest("hex"), memory_pages: this.manifest.limits.memory_pages },
		});
		await activated;
	}

	/** Sends an event, if the manifest asks for it and may have it, as Yapfast does. */
	event(kind: string, payload: Record<string, unknown>): void {
		if (!this.manifest.activation.on.includes(`event:${kind}`)) {
			throw new Error(`the manifest doesn't ask for ${kind}`);
		}
		const envelope = { kind, network: "discord", at: this.clockMs, room: null, author: null, own: false, payload };
		this.write(requestFrame, { t: "event", plugin: this.manifest.id, events: [envelope] });
	}

	tick(): void {
		this.write(requestFrame, { t: "kick", plugin: this.manifest.id, timer: "tick" });
	}

	/** Something the person does in Yapfast, which counts as their gesture. */
	input(input: Record<string, unknown>): void {
		this.hasGesture = true;
		this.write(requestFrame, { t: "input", plugin: this.manifest.id, input });
	}

	async stop(): Promise<void> {
		if (this.process.exitCode === null) {
			const exited = new Promise((resolve) => this.process.once("exit", resolve));
			this.process.kill();
			await exited;
		}
		await this.endpoint?.close();
	}

	private write(kind: number, message: Record<string, unknown>, id = this.nextFrame++): void {
		// A late answer may come after `stop`. If the helper stops by itself, writing still fails.
		if (this.process.killed) {
			return;
		}
		const payload = Buffer.from(JSON.stringify(message));
		const header = Buffer.alloc(headerBytes);
		header.writeUInt32LE(payload.length, 0);
		header.writeUInt8(kind, 4);
		header.writeBigUInt64LE(BigInt(id), 5);
		this.process.stdin?.write(Buffer.concat([header, payload]));
	}

	private read(chunk: Buffer): void {
		this.buffer = Buffer.concat([this.buffer, chunk]);
		while (this.buffer.length >= headerBytes) {
			const end = headerBytes + this.buffer.readUInt32LE(0);
			if (this.buffer.length < end) {
				return;
			}
			const id = Number(this.buffer.readBigUInt64LE(5));
			const frame = JSON.parse(this.buffer.subarray(headerBytes, end).toString()) as Frame;
			this.buffer = this.buffer.subarray(end);
			this.handle(id, frame);
		}
	}

	private handle(id: number, frame: Frame): void {
		if (frame.t === "activated") {
			this.onActivated();
		} else if (frame.t === "fault" || (frame.t === "log" && JSON.stringify(frame).includes('"error"'))) {
			this.problems.push(JSON.stringify(frame));
		} else if (frame.t === "call" && frame.request && frame.call !== undefined) {
			const { method, payload } = frame.request;
			const call = frame.call;
			this.calls.push(`${method} ${JSON.stringify(payload)}`);
			void this.answer(method, payload, call).then((answer) => this.write(replyFrame, { t: "return", plugin: this.manifest.id, call, answer }, id));
		}
	}

	private async answer(method: string, payload: Record<string, unknown>, call: number): Promise<Record<string, unknown>> {
		switch (method) {
			case "app.now":
				return { ok: this.clockMs };
			case "voice.state":
				return { ok: this.voice };
			case "voice.set":
				this.changeVoice(payload);
				return { ok: true };
			case "people.get": {
				const avatar = this.avatars[payload.person as string];
				return { ok: avatar ? { id: payload.person, name: "", own: false, bot: false, avatar } : null };
			}
			case "messages.search": {
				// Discord answers it, later than the call can wait.
				await new Promise((resolve) => setTimeout(resolve, 600));
				const person = String(payload.query).replace("from:", "");
				const hits = this.authors[person] ? [{ room: "discord:1:4", message: "d:1234567890123456789", author: person, body: "secret", at: 0 }] : [];
				return { ok: { total: hits.length, hits, indexing: false } };
			}
			case "messages.history":
				return { ok: Object.entries(this.authors).map(([id, avatar]) => ({ id: "d:1234567890123456789", author: { id, name: "", avatar }, body: "secret" })) };
			case "media.get":
				return { ok: { bytes: 11, bytes_base64: "iVBORw0KGgoAAAA=" } };
			case "storage.get":
				return { ok: this.storage[payload.key as string] ?? null };
			case "storage.set":
				this.storage[payload.key as string] = payload.value;
				return { ok: true };
			case "voice.person_volume":
				return { ok: this.volumes[payload.person as string] ?? { percent: 100, muted: false } };
			case "voice.set_person_volume":
				this.volumes[payload.person as string] = { percent: payload.percent as number, muted: false };
				return { ok: true };
			case "voice.leave":
				this.voice = null;
				this.event("voice_state", { room: null, people: [] });
				return { ok: true };
			case "voice.join":
				if (!this.hasGesture) {
					return { denied: { reason: "that needs a click of yours first" } };
				}
				this.voice = { ...voiceView(), room: payload.room };
				this.event("voice_state", this.voice);
				return { ok: true };
			case "voice.soundboard_play":
				return payload.sound === "1" ? { ok: true } : { error: { message: "the soundboard doesn't offer that sound in this call" } };
			case "rooms.list":
				return { ok: this.rooms };
			case "rooms.get":
				return { ok: this.rooms.find((room) => room.id === payload.room) ?? null };
			case "servers.list":
				// Discord answers it, later than the call can wait.
				await new Promise((resolve) => setTimeout(resolve, 600));
				return { ok: [{ id: "1", name: "Home" }] };
			case "net.listen":
				return this.refusals.shift() ?? (await this.serve(call));
			case "net.respond": {
				const incoming = this.waiting.get(payload.request as number);
				this.waiting.delete(payload.request as number);
				incoming?.respond(payload.status as number, JSON.parse(payload.text as string));
				return incoming ? { ok: true } : { error: { message: "that request is no longer waiting" } };
			}
			case "timers.every":
				return { ok: true };
			case "ui.toast":
				return { ok: { drawn: true } };
			default:
				return { denied: { reason: `${method} was not expected` } };
		}
	}

	/** Mute and deafen go together as Yapfast's own buttons have them. */
	changeVoice(change: Record<string, unknown>): void {
		const next = { ...this.voice, ...change };
		if (change.muted === false) {
			next.deafened = false;
		}
		if (change.deafened !== undefined) {
			next.muted = change.deafened;
		}
		this.voice = next;
		this.event("voice_state", next);
	}

	private async serve(call: number): Promise<Record<string, unknown>> {
		const port = this.endpoint?.port ?? 0;
		await this.endpoint?.close();
		this.waiting.clear();
		this.nextRequest = 1;
		const endpoint = new FakeYapfast((incoming) => {
			const request = this.nextRequest++;
			this.waiting.set(request, incoming);
			const answer = { ok: { request, method: incoming.method, path: incoming.path, headers: [], body_base64: "" } };
			this.write(replyFrame, { t: "return", plugin: this.manifest.id, call, answer });
		});
		await endpoint.listen(port);
		this.endpoint = endpoint;
		return { ok: { listening: true, port: endpoint.port, url: `http://127.0.0.1:${endpoint.port}/` } };
	}
}

/** A call as `voice.state` answers it, with someone else in it. */
export function voiceView(): Record<string, unknown> {
	const person = { muted: false, deafened: false, server_muted: false, speaking: false, streaming: false, video: false };
	return {
		room: "discord:1:2",
		name: "Lounge",
		phase: "connected",
		muted: false,
		deafened: false,
		streaming: false,
		video: false,
		people: [
			{ ...person, id: "7", name: "Ada", own: false },
			{ ...person, id: "9", name: "Me", own: true },
		],
	};
}
