// Stream Desk: local bridge for the yapfast-utility-streamdesk Stream Deck plugin.
//
// Yapfast serves a small HTTP endpoint for this plugin (`net.listen`), on loopback and behind a
// token it makes and checks itself, so a request only has to be recognised here. The Stream Deck
// plugin reads the call's state from it, as a request held until something changes, and posts the
// key presses to it.
//
// Plain JavaScript for Yapfast's plugin API 2: no build step, the file is what runs.

/** Raised when an answer changes in a way an older client can't read. */
const PROTOCOL_VERSION = 1;
const TICK_TAG = "tick";
const TICK_MS = 10_000;
/** Yapfast answers 504 for the plugin after 30 seconds. With one tick of slack, a held request is always answered before that. */
const HOLD_MS = 10_000;
/**
 * A connected client always has a request held, so this long without one means nobody is
 * connected, or that the endpoint is gone: turning powerful plugins off closes it without telling
 * the plugin.
 */
const SILENCE_MS = 60_000;

/** The call as the keys need it. Nobody else's data is kept: no channel, no other person. */
function emptyState() {
	return { inCall: false, muted: false, deafened: false, serverMuted: false, speaking: false, ownId: null };
}

/** Reads `voice.state`'s answer or a `voice_state` event's payload: `null` or a `null` room is no call. */
function stateFromVoiceView(view) {
	if (!view || typeof view.room !== "string") {
		return emptyState();
	}
	const own = Array.isArray(view.people) ? view.people.find((person) => person && person.own === true) : undefined;
	return {
		inCall: true,
		muted: view.muted === true,
		deafened: view.deafened === true,
		serverMuted: own?.server_muted === true,
		speaking: own?.speaking === true,
		ownId: typeof own?.id === "string" ? own.id : null,
	};
}

function sameState(a, b) {
	return (
		a.inCall === b.inCall &&
		a.muted === b.muted &&
		a.deafened === b.deafened &&
		a.serverMuted === b.serverMuted &&
		a.speaking === b.speaking &&
		a.ownId === b.ownId
	);
}

/**
 * Recognises a request by its method and its path. Commands carry everything in the path: there
 * is no body to decode and nothing free-form for a caller to get wrong.
 */
function parseRoute(method, fullPath) {
	const [path, query = ""] = String(fullPath).split("?", 2);
	if (method === "GET" && path === "/v1/state") {
		const pair = query.split("&").find((part) => part.startsWith("since="));
		const since = pair ? decodeURIComponent(pair.slice("since=".length)) : "";
		return { kind: "readState", since: since || null };
	}
	if (method === "POST") {
		const command = {
			"/v1/mute/toggle": { name: "toggleMute" },
			"/v1/mute/on": { name: "setMuted", muted: true },
			"/v1/mute/off": { name: "setMuted", muted: false },
			"/v1/deafen/toggle": { name: "toggleDeafen" },
			"/v1/call/leave": { name: "leaveCall" },
		}[path];
		if (command) {
			return { kind: "run", command };
		}
	}
	return { kind: "unknown" };
}

function log(level, message) {
	yapfast.post("log", { level, message });
}

/** Whether a host answer says the call was taken: `ok`, or `pending`, which is only Yapfast being slower than this call. */
function accepted(answer) {
	return answer !== null && typeof answer === "object" && ("ok" in answer || "pending" in answer);
}

function describe(answer) {
	if (answer === "unsupported") {
		return "unsupported";
	}
	return answer?.denied?.reason ?? answer?.error?.message ?? JSON.stringify(answer);
}

const plugin = {
	state: emptyState(),
	/** Tells this instance's revisions from an earlier one's, whose count started at zero as well. */
	startedMs: 0,
	changes: 0,
	/** State requests waiting for something to change: `{ request, sinceMs }`. */
	held: [],
	/** `closed` (not asked, or worth asking again), `opening`, `open`, or `refused` (the person said no). */
	endpoint: "closed",
	listenTag: null,
	/** `voice.state`, when its answer comes after the activation. */
	stateTag: null,
	lastRequestMs: 0,
	/** The person has been told why the endpoint isn't open. */
	hasWarned: false,

	revision() {
		return `${this.startedMs}-${this.changes}`;
	},

	body() {
		const { inCall, muted, deafened, serverMuted, speaking } = this.state;
		return { protocol: PROTOCOL_VERSION, revision: this.revision(), inCall, muted, deafened, serverMuted, speaking };
	},

	/** The time, or the last one known when Yapfast is too busy to say. */
	nowMs() {
		const answer = yapfast.call("app.now", {});
		return typeof answer?.ok === "number" ? answer.ok : this.lastRequestMs;
	},

	/** Asks Yapfast to serve the endpoint. Asking again replaces the last one, whose requests are numbered apart, so none may still be held. */
	openEndpoint() {
		this.answerHeld(() => true);
		this.lastRequestMs = this.nowMs();
		this.endpoint = "opening";
		const answer = yapfast.call("net.listen", {});
		if (answer?.pending) {
			this.listenTag = String(answer.pending.tag);
		} else {
			this.handleListenAnswer(answer);
		}
	},

	/** Reads one answer to `net.listen`: that it serves, a request, or why not. */
	handleListenAnswer(answer) {
		if (answer?.ok && typeof answer.ok.request === "number") {
			this.handleRequest(answer.ok);
		} else if (answer?.ok) {
			this.endpoint = "open";
			this.hasWarned = false;
		} else if (answer?.denied && /powerful/i.test(String(answer.denied.reason))) {
			this.reportClosed("Turn on Allow powerful plugins in Settings > Plugins > Advanced to connect your Stream Deck.");
		} else if (answer?.denied) {
			this.endpoint = "refused";
			log("warn", `the endpoint was refused: ${answer.denied.reason}`);
		} else if (answer?.error) {
			this.reportClosed(`Stream Desk can't connect. ${answer.error.message}`);
		} else {
			this.reportClosed("This Yapfast can't serve the Stream Deck endpoint.");
		}
	},

	/** Says why the endpoint isn't open, once: it is tried again every tick, and a toast every ten seconds would be worse than the problem. */
	reportClosed(message) {
		this.endpoint = "closed";
		if (!this.hasWarned) {
			this.hasWarned = true;
			log("warn", message);
			yapfast.post("ui.toast", { title: "Stream Desk", text: message });
		}
	},

	handleRequest(incoming) {
		const request = incoming.request;
		this.lastRequestMs = this.nowMs();
		const route = parseRoute(incoming.method, incoming.path);
		if (route.kind === "readState" && route.since === this.revision()) {
			this.held.push({ request, sinceMs: this.lastRequestMs });
		} else if (route.kind === "readState") {
			respond(request, 200, this.body());
		} else if (route.kind === "run" && !this.state.inCall) {
			respond(request, 409, { error: "notInCall" });
		} else if (route.kind === "run") {
			const answer = this.run(route.command);
			if (accepted(answer)) {
				respond(request, 200, { ok: true });
			} else {
				log("error", `${route.command.name} failed: ${describe(answer)}`);
				respond(request, 500, { error: "commandFailed" });
			}
		} else {
			respond(request, 404, { error: "unknownRoute" });
		}
	},

	/** Does what Yapfast's own button does. The new state isn't assumed: it arrives as a `voice_state` event, like any change made in the window. */
	run(command) {
		switch (command.name) {
			case "toggleMute":
				return yapfast.call("voice.set", { muted: !this.state.muted });
			case "setMuted":
				return yapfast.call("voice.set", { muted: command.muted });
			case "toggleDeafen":
				return yapfast.call("voice.set", { deafened: !this.state.deafened });
			default:
				return yapfast.call("voice.leave", {});
		}
	},

	/** Keeps a new state and tells whoever is waiting, if it is new. */
	update(next) {
		if (!sameState(next, this.state)) {
			this.state = next;
			this.changes += 1;
			this.answerHeld(() => true);
		}
	},

	/** Answers the held requests `isDue` picks with the state as it is now. */
	answerHeld(isDue) {
		const body = this.body();
		this.held = this.held.filter((held) => {
			if (!isDue(held)) {
				return true;
			}
			// An error here is a client that has already gone away.
			respond(held.request, 200, body);
			return false;
		});
	},

	tick() {
		const nowMs = this.nowMs();
		if (this.startedMs === 0) {
			this.startedMs = nowMs;
		}
		this.answerHeld((held) => nowMs - held.sinceMs >= HOLD_MS);
		const isSilent = nowMs - this.lastRequestMs >= SILENCE_MS;
		if (this.endpoint === "closed" || (this.endpoint === "open" && isSilent)) {
			this.openEndpoint();
		}
	},
};

/** Answers one HTTP request with JSON. */
function respond(request, status, body) {
	const answer = yapfast.call("net.respond", {
		request,
		status,
		headers: [["content-type", "application/json"]],
		text: JSON.stringify(body),
	});
	if (!accepted(answer)) {
		log("info", `a request went unanswered: ${describe(answer)}`);
	}
}

yapfast.register({
	activate() {
		// Nothing here may throw for Yapfast being slow: a failed activation is a fault, and three of them suspend the plugin.
		plugin.startedMs = plugin.nowMs();
		// The timer keeps the instance alive and, should it be evicted anyway, starts a new one that opens the endpoint again.
		yapfast.call("timers.every", { interval_ms: TICK_MS, tag: TICK_TAG });
		const answer = yapfast.call("voice.state", {});
		if (answer?.pending) {
			plugin.stateTag = String(answer.pending.tag);
		} else if (answer && typeof answer === "object" && "ok" in answer) {
			plugin.state = stateFromVoiceView(answer.ok);
		} else {
			log("warn", `the call couldn't be read: ${describe(answer)}`);
		}
		plugin.openEndpoint();
	},

	event({ events = [], results = [], timers = [] }) {
		for (const { call, answer } of results) {
			const tag = String(call);
			if (tag === plugin.listenTag) {
				plugin.handleListenAnswer(answer);
			} else if (tag === plugin.stateTag) {
				plugin.stateTag = null;
				// An event that came first is newer than this answer.
				if (plugin.changes === 0 && answer && typeof answer === "object" && "ok" in answer) {
					plugin.update(stateFromVoiceView(answer.ok));
				}
			}
		}
		for (const event of events) {
			if (event.kind === "voice_state") {
				plugin.update(stateFromVoiceView(event.payload));
			} else if (event.kind === "speaking") {
				const person = event.payload?.person;
				if (typeof person === "string" && person === plugin.state.ownId) {
					plugin.update({ ...plugin.state, speaking: event.payload.speaking === true });
				}
			}
		}
		if (timers.includes(TICK_TAG)) {
			plugin.tick();
		}
	},
});
