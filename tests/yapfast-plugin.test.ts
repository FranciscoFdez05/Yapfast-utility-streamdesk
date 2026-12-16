import { afterEach, describe, expect, it, vi } from "vitest";

import { BridgeClient } from "../src/bridge/bridge-client";
import { BridgeMonitor } from "../src/bridge/bridge-monitor";
import { voiceView, YapfastHelper } from "./yapfast-helper";

// The name Yapfast's own harness uses for the path to its `yapfast-plugins` helper.
const helperPath = process.env.YAPFAST_PLUGINS ?? "";
let helper: YapfastHelper | undefined;
let monitor: BridgeMonitor | undefined;

afterEach(async () => {
	monitor?.configure(undefined);
	await helper?.stop();
	helper = monitor = undefined;
});

async function start(prepare: (helper: YapfastHelper) => void = () => {}): Promise<YapfastHelper> {
	helper = new YapfastHelper(helperPath);
	helper.voice = voiceView();
	prepare(helper);
	await helper.activate();
	return helper;
}

async function connect(yapfast: YapfastHelper): Promise<BridgeMonitor> {
	await vi.waitFor(() => expect(yapfast.endpoint).toBeDefined());
	const endpoint = yapfast.endpoint!;
	monitor = new BridgeMonitor((settings) => new BridgeClient(settings));
	monitor.configure({ port: endpoint.port, token: endpoint.token });
	await vi.waitFor(() => expect(monitor?.snapshot.status).toBe("connected"));
	return monitor;
}

/** Time for the plugin to take in what it was last sent, which nothing tells from outside. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 200));

describe.skipIf(!helperPath)("plugin.wasm in Yapfast's own helper", () => {
	it("tells the state as it changes and carries out every command", async () => {
		const yapfast = await start();
		const bridge = await connect(yapfast);
		const callIs = (expected: Record<string, unknown>) => vi.waitFor(() => expect(bridge.snapshot.call).toMatchObject(expected));
		await callIs({ inCall: true, muted: false, speaking: false });

		yapfast.event("speaking", { person: "7", speaking: true });
		yapfast.event("speaking", { person: "9", speaking: true });
		await callIs({ speaking: true });
		await bridge.run("toggleMute");
		await callIs({ muted: true });
		await bridge.run("muteOff");
		await callIs({ muted: false });
		await bridge.run("toggleDeafen");
		await callIs({ muted: true, deafened: true });
		await bridge.run("leaveCall");
		await callIs({ inCall: false });
		await expect(bridge.run("toggleMute")).rejects.toMatchObject({ failure: "notInCall" });
		expect(yapfast.calls.filter((call) => call.startsWith("voice.set"))).toHaveLength(3);
		expect(yapfast.problems).toEqual([]);
	});

	it("answers a held request in time when nothing changes", async () => {
		const yapfast = await start();
		const bridge = await connect(yapfast);
		const heard = yapfast.endpoint!.heard;
		await vi.waitFor(() => expect(heard).toHaveLength(2));
		await settle();
		yapfast.clockMs += 5_000;
		yapfast.tick();
		await settle();
		expect(heard).toHaveLength(2);
		yapfast.clockMs += 5_000;
		yapfast.tick();
		await vi.waitFor(() => expect(heard).toHaveLength(3));
		expect(bridge.snapshot.status).toBe("connected");
	});

	it("opens the endpoint again after a long silence", async () => {
		const yapfast = await start();
		await vi.waitFor(() => expect(yapfast.endpoint).toBeDefined());
		await settle();
		yapfast.clockMs += 60_000;
		yapfast.tick();
		await vi.waitFor(() => expect(yapfast.calls.filter((call) => call.startsWith("net.listen"))).toHaveLength(2));
		await connect(yapfast);
		expect(yapfast.problems).toEqual([]);
	});

	it("waits for the switch in Advanced, saying so once, and takes a no for an answer", async () => {
		const switchOff = { denied: { reason: "it needs `net.listen`, a powerful permission, and powerful plugins are off: the person turns them on" } };
		const personSaidNo = { denied: { reason: "the person said no to it using `net.listen`" } };
		const yapfast = await start((prepared) => prepared.refusals.push(switchOff, switchOff, personSaidNo));
		const asked = (name: string) => yapfast.calls.filter((call) => call.startsWith(name)).length;
		for (const expected of [1, 2, 3]) {
			await vi.waitFor(() => expect(asked("net.listen")).toBe(expected));
			await settle();
			yapfast.tick();
		}
		await settle();
		expect(asked("net.listen")).toBe(3);
		expect(asked("ui.toast")).toBe(1);
	});
});
