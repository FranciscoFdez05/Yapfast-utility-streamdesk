import { afterEach, describe, expect, it } from "vitest";

import { BridgeClient } from "../src/bridge/bridge-client";
import { FakeYapfast, type Incoming, stateBody } from "./fake-yapfast";

const never = new AbortController().signal;
let server: FakeYapfast | undefined;

async function serve(handle: (incoming: Incoming) => void): Promise<FakeYapfast> {
	server = new FakeYapfast(handle);
	await server.listen();
	return server;
}

afterEach(async () => {
	await server?.close();
	server = undefined;
});

describe("BridgeClient", () => {
	it("reads the state with the right token", async () => {
		const { port, token } = await serve((incoming) => incoming.respond(200, stateBody("7-1", { muted: true })));
		const state = await new BridgeClient({ port, token }).readState(undefined, never);
		expect(state).toMatchObject({ revision: "7-1", inCall: true, muted: true });
	});

	it.each(["", "wrong"])("is turned away with the token %j, and the plugin never hears of it", async (token) => {
		const yapfast = await serve((incoming) => incoming.respond(200, stateBody("1-0")));
		const client = new BridgeClient({ port: yapfast.port, token });
		await expect(client.readState(undefined, never)).rejects.toMatchObject({ failure: "unauthorized" });
		await expect(client.run("toggleMute")).rejects.toMatchObject({ failure: "unauthorized" });
		expect(yapfast.heard).toEqual([]);
	});

	it("never puts the token in an error", async () => {
		const { port } = await serve(() => {});
		const token = "secret-token";
		const error = await new BridgeClient({ port, token }).run("leaveCall").catch(String);
		expect(error).not.toContain(token);
	});

	it.each([
		[409, "notInCall"],
		[422, "refused"],
		[500, "commandFailed"],
		[503, "notResponding"],
		[504, "notResponding"],
		[404, "incompatible"],
		[418, "incompatible"],
	])("names an answer of %i as %s", async (status, failure) => {
		const { port, token } = await serve((incoming) => incoming.respond(status, {}));
		await expect(new BridgeClient({ port, token }).run("toggleMute")).rejects.toMatchObject({ failure });
	});

	it.each([{}, { protocol: 2, revision: "1-0" }, "hello", null])("refuses a body that is not a state: %j", async (body) => {
		const { port, token } = await serve((incoming) => incoming.respond(200, body));
		await expect(new BridgeClient({ port, token }).readState(undefined, never)).rejects.toMatchObject({ failure: "incompatible" });
	});

	it("says so when nothing listens", async () => {
		const yapfast = await serve(() => {});
		const { port, token } = yapfast;
		await yapfast.close();
		server = undefined;
		await expect(new BridgeClient({ port, token }).run("toggleMute")).rejects.toMatchObject({ failure: "unreachable" });
	});
});
