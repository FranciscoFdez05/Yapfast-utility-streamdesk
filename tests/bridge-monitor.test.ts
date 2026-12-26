import { afterEach, describe, expect, it, vi } from "vitest";

import { BridgeClient } from "../src/bridge/bridge-client";
import { type BridgeConnection, BridgeMonitor } from "../src/bridge/bridge-monitor";
import type { BridgeCommand } from "../src/bridge/protocol";
import { FakeCall, FakeYapfast } from "./fake-yapfast";

const cleanups: (() => Promise<void> | void)[] = [];

afterEach(async () => {
	for (const cleanup of cleanups.splice(0).reverse()) {
		await cleanup();
	}
});

async function start(port = 0): Promise<{ yapfast: FakeYapfast; call: FakeCall }> {
	const call = new FakeCall();
	const yapfast = new FakeYapfast(call.handle);
	await yapfast.listen(port);
	cleanups.push(() => yapfast.close());
	return { yapfast, call };
}

function watch(port: number, token: string): BridgeMonitor {
	const monitor = new BridgeMonitor((settings) => new BridgeClient(settings));
	cleanups.push(() => monitor.configure(undefined));
	monitor.configure({ port, token });
	return monitor;
}

describe("BridgeMonitor", () => {
	it("follows changes as they happen, with one request for each", async () => {
		const { yapfast, call } = await start();
		const monitor = watch(yapfast.port, yapfast.token);
		await vi.waitFor(() => expect(yapfast.heard).toHaveLength(2));
		call.change({ muted: true });
		await vi.waitFor(() => expect(monitor.snapshot.call?.muted).toBe(true));
		await vi.waitFor(() => expect(yapfast.heard).toEqual(["GET /v1/state", "GET /v1/state?since=1-0", "GET /v1/state?since=1-1"]));
	});

	it("asks about new channels at once, together, and stays connected", async () => {
		const { yapfast } = await start();
		const monitor = watch(yapfast.port, yapfast.token);
		const statuses: string[] = [];
		monitor.onChange(({ status }) => statuses.push(status));
		await vi.waitFor(() => expect(yapfast.heard).toHaveLength(2));
		monitor.watchRooms(["discord:1:3"]);
		monitor.watchRooms(["discord:1:3", "discord:1:2"]);
		await vi.waitFor(() => expect(yapfast.heard.slice(2)).toEqual(["GET /v1/state?since=1-0&rooms=discord:1:2,discord:1:3"]));
		monitor.watchRooms(["discord:1:2"]);
		await new Promise((resolve) => setTimeout(resolve, 200));
		expect(yapfast.heard).toHaveLength(3);
		expect(new Set(statuses)).toEqual(new Set(["connected"]));
	});

	it("reconnects by itself when Yapfast comes back, and says why it was away", async () => {
		const first = await start();
		const { port, token } = first.yapfast;
		const monitor = watch(port, token);
		await vi.waitFor(() => expect(monitor.snapshot.status).toBe("connected"));

		await first.yapfast.close();
		await vi.waitFor(() => expect(monitor.snapshot).toEqual({ status: "appClosed" }));
		monitor.setAppRunning(true);
		expect(monitor.snapshot.status).toBe("pluginOffline");

		await start(port);
		await vi.waitFor(() => expect(monitor.snapshot.status).toBe("connected"), { timeout: 8_000 });
	}, 10_000);

	it("stays unauthorized with a wrong token and connects once it is corrected", async () => {
		const { yapfast } = await start();
		const monitor = watch(yapfast.port, "wrong");
		await vi.waitFor(() => expect(monitor.snapshot.status).toBe("unauthorized"));
		await expect(monitor.run("toggleMute")).rejects.toMatchObject({ failure: "unauthorized" });
		monitor.configure({ port: yapfast.port, token: yapfast.token });
		await vi.waitFor(() => expect(monitor.snapshot.status).toBe("connected"));
	});

	it("runs commands in the order they were asked for", async () => {
		const order: BridgeCommand[] = [];
		const connection: BridgeConnection = {
			readState: () => new Promise(() => {}),
			run: async (command) => {
				await new Promise((resolve) => setTimeout(resolve, command === "muteOff" ? 30 : 0));
				order.push(command);
			},
			listRooms: async () => [], readAvatar: async () => "",
		};
		const monitor = new BridgeMonitor(() => connection);
		monitor.configure({ port: 1, token: "t" });
		await Promise.all([monitor.run("muteOff"), monitor.run("muteOn")]);
		expect(order).toEqual(["muteOff", "muteOn"]);
	});

	it("refuses commands while there are no settings", async () => {
		const monitor = new BridgeMonitor(() => {
			throw new Error("not used");
		});
		await expect(monitor.run("toggleMute")).rejects.toMatchObject({ failure: "unreachable" });
		expect(monitor.snapshot.status).toBe("notConfigured");
	});
});
