import { type ChildProcess, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { FakeYapfast, type Incoming } from "./fake-yapfast";

export const yapfastPluginDirectory = path.join(import.meta.dirname, "..", "yapfast-plugin");

const requestFrame = 2;
const replyFrame = 3;
const headerBytes = 13;

type Frame = Record<string, unknown> & { t: string; call?: number; request?: { method: string; payload: Record<string, unknown> } };

/**
 * Runs the Yapfast plugin in Yapfast's own helper, `yapfast-plugins run`, and stands where the app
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
	clockMs = 1_767_225_600_000;
	endpoint?: FakeYapfast;
	private readonly manifest = JSON.parse(fs.readFileSync(path.join(yapfastPluginDirectory, "yapfast-plugin.json"), "utf8"));
	private readonly cacheDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "yapfast-helper-"));
	private readonly process: ChildProcess;
	private readonly waiting = new Map<number, Incoming>();
	private buffer = Buffer.alloc(0);
	private nextFrame = 1;
	private nextRequest = 1;
	private onActivated = (): void => {};

	constructor(helperPath: string) {
		this.process = spawn(helperPath, ["run", "--cache", this.cacheDirectory, "--store", yapfastPluginDirectory], {
			stdio: ["pipe", "pipe", "ignore"],
		});
		this.process.stdout?.on("data", (chunk: Buffer) => this.read(chunk));
	}

	async activate(): Promise<void> {
		const activated = new Promise<void>((resolve, reject) => {
			this.onActivated = resolve;
			this.process.once("exit", () => reject(new Error(`the helper stopped: ${this.problems.join()} after ${this.calls.join()}`)));
		});
		this.write(1, { t: "hello", api: 1 });
		this.write(requestFrame, {
			t: "activate",
			plugin: this.manifest.id,
			load: { wasm: path.join(yapfastPluginDirectory, "plugin.wasm"), memory_pages: this.manifest.limits.memory_pages, wasi: false },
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

	async stop(): Promise<void> {
		if (this.process.exitCode === null) {
			const exited = new Promise((resolve) => this.process.once("exit", resolve));
			this.process.kill();
			await exited;
		}
		await this.endpoint?.close();
		fs.rmSync(this.cacheDirectory, { recursive: true, force: true });
	}

	private write(kind: number, message: Record<string, unknown>, id = this.nextFrame++): void {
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
			case "voice.leave":
				this.voice = null;
				this.event("voice_state", { room: null, people: [] });
				return { ok: true };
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
