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
/** How long a join waits for the person to say yes in Yapfast. */
const JOIN_WAIT_MS = 30_000;
/** Starts the id of the toast that asks; the room follows. */
const JOIN_TOAST = "join:";
const JOIN_KEYBIND = "join";

/** The call as the keys need it. Nobody else's data is kept. */
function emptyState() {
	return { inCall: false, room: null, muted: false, deafened: false, serverMuted: false, speaking: false, ownId: null };
}

/** Reads `voice.state`'s answer or a `voice_state` event's payload: `null` or a `null` room is no call. */
function stateFromVoiceView(view) {
	if (!view || typeof view.room !== "string") {
		return emptyState();
	}
	const own = Array.isArray(view.people) ? view.people.find((person) => person && person.own === true) : undefined;
	return {
		inCall: true,
		room: view.room,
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
		a.room === b.room &&
		a.muted === b.muted &&
		a.deafened === b.deafened &&
		a.serverMuted === b.serverMuted &&
		a.speaking === b.speaking &&
		a.ownId === b.ownId
	);
}

/** One value of a query, decoded, or an empty string when it is missing or malformed. */
function queryValue(query, name) {
	const pair = query.split("&").find((part) => part.startsWith(`${name}=`));
	try {
		return pair ? decodeURIComponent(pair.slice(name.length + 1)) : "";
	} catch {
		return "";
	}
}

/**
 * Recognises a request by its method and its path. Commands carry everything in the path: there
 * is no body to decode and nothing free-form for a caller to get wrong.
 */
function parseRoute(method, fullPath) {
	const [path, query = ""] = String(fullPath).split("?", 2);
	if (method === "GET" && path === "/v1/state") {
		return { kind: "readState", since: queryValue(query, "since") || null };
	}
	if (method === "GET" && path === "/v1/rooms") {
		return { kind: "listRooms" };
	}
	if (method === "POST" && path === "/v1/call/join") {
		const room = queryValue(query, "room");
		// A server's channel only: joining a DM's call would ring the people in it.
		return /^discord:\d{1,20}:\d{1,20}$/.test(room) ? { kind: "join", room } : { kind: "invalid" };
	}
	if (method === "POST" && path === "/v1/sound/play") {
		const sound = queryValue(query, "sound");
		return /^\d{1,20}$/.test(sound) ? { kind: "run", command: { name: "playSound", sound } } : { kind: "invalid" };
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
	/** What to do with the answers still to come, by their call's tag. */
	waiting: new Map(),
	/** Counts the endpoints opened: each numbers its requests from the start, so a late answer must not reach another's. */
	endpointCount: 0,
	/** The join waiting for the person: `{ room, sinceMs }`. */
	pendingJoin: null,
	lastRequestMs: 0,
	/** The person has been told why the endpoint isn't open. */
	hasWarned: false,

	revision() {
		return `${this.startedMs}-${this.changes}`;
	},

	body() {
		const { inCall, room, muted, deafened, serverMuted, speaking } = this.state;
		const pendingRoom = this.pendingJoin?.room ?? null;
		return { protocol: PROTOCOL_VERSION, revision: this.revision(), inCall, room, pendingRoom, muted, deafened, serverMuted, speaking };
	},

	/** Makes a call and hands over its answer, now or when it comes. */
	ask(method, payload, onAnswer) {
		const answer = yapfast.call(method, payload);
		if (answer?.pending) {
			this.waiting.set(String(answer.pending.tag), onAnswer);
		} else {
			onAnswer(answer);
		}
	},

	/** Answers one request later on, unless its endpoint is gone by then. */
	answerLater(request) {
		const endpoint = this.endpointCount;
		return (status, body) => {
			if (endpoint === this.endpointCount) {
				respond(request, status, body);
			}
		};
	},

	/** The time, or the last one known when Yapfast is too busy to say. */
	nowMs() {
		const answer = yapfast.call("app.now", {});
		return typeof answer?.ok === "number" ? answer.ok : this.lastRequestMs;
	},

	/** Asks Yapfast to serve the endpoint. Asking again replaces the last one, whose requests are numbered apart, so none may still be held. */
	openEndpoint() {
		this.answerHeld(() => true);
		this.endpointCount += 1;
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
		} else if (route.kind === "listRooms") {
			this.listRooms(this.answerLater(request));
		} else if (route.kind === "join") {
			this.join(route.room, this.answerLater(request));
		} else if (route.kind === "invalid") {
			respond(request, 422, { error: "refused", reason: "the room or the sound isn't valid" });
		} else if (route.kind === "run" && !this.state.inCall) {
			respond(request, 409, { error: "notInCall" });
		} else if (route.kind === "run") {
			const answer = this.run(route.command);
			if (accepted(answer)) {
				respond(request, 200, { ok: true });
			} else {
				const reason = describe(answer);
				if (route.command.name === "playSound") {
					// Mostly the person's to fix: deafened, or a sound this call doesn't offer.
					log("warn", `the sound was refused: ${reason}`);
					respond(request, 422, { error: "refused", reason });
				} else {
					log("error", `${route.command.name} failed: ${reason}`);
					respond(request, 500, { error: "commandFailed" });
				}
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
			case "playSound":
				return yapfast.call("voice.soundboard_play", { sound: command.sound });
			default:
				return yapfast.call("voice.leave", {});
		}
	},

	/** Answers with the voice channels this account may join, under their server's name. */
	listRooms(answer) {
		const listed = yapfast.call("rooms.list", {});
		if (!Array.isArray(listed?.ok)) {
			log("warn", `the channels couldn't be read: ${describe(listed)}`);
			answer(500, { error: "commandFailed" });
			return;
		}
		const rooms = listed.ok.filter((room) => (room.kind === "voice" || room.kind === "stage") && room.server && !room.locked);
		// Yapfast lists 200 rooms at most, so the channel of the call may be missing.
		if (this.state.room && !rooms.some((room) => room.id === this.state.room)) {
			const current = yapfast.call("rooms.get", { room: this.state.room })?.ok;
			if (current?.server) {
				rooms.unshift(current);
			}
		}
		this.ask("servers.list", {}, (servers) => {
			const names = new Map(Array.isArray(servers?.ok) ? servers.ok.map((server) => [server.id, server.name]) : []);
			answer(200, {
				rooms: rooms.map((room) => ({ id: room.id, name: room.name, server: names.get(room.server) ?? room.server })),
			});
		});
	},

	/**
	 * Joins a voice channel. Yapfast only lets a plugin do it just after the person did something for
	 * it in Yapfast, and a key of a Stream Deck isn't that, so the person is asked there: a click on
	 * the toast, or the plugin's keybind, says yes.
	 */
	join(room, answer) {
		if (this.state.room === room) {
			answer(200, { ok: true });
			return;
		}
		this.ask("voice.join", { room }, (joined) => {
			if (accepted(joined)) {
				this.setPendingJoin(null);
				answer(200, { ok: true });
			} else if (joined?.denied) {
				const name = yapfast.call("rooms.get", { room })?.ok?.name;
				this.setPendingJoin({ room, sinceMs: this.nowMs() });
				yapfast.post("ui.toast", {
					title: "Stream Desk",
					text: name ? `Click here to join ${name}.` : "Click here to join the voice channel.",
					id: JOIN_TOAST + room,
					key: "join",
					timeout_ms: JOIN_WAIT_MS,
				});
				answer(202, { ok: true, waiting: true });
			} else {
				const reason = describe(joined);
				log("warn", `the channel couldn't be joined: ${reason}`);
				answer(422, { error: "refused", reason });
			}
		});
	},

	/** Joins the room the person has just said yes to. */
	confirmJoin(room) {
		this.setPendingJoin(null);
		this.ask("voice.join", { room }, (joined) => {
			if (!accepted(joined)) {
				log("warn", `the channel couldn't be joined: ${describe(joined)}`);
				yapfast.post("ui.toast", { title: "Stream Desk", text: "That voice channel can't be joined now." });
			}
		});
	},

	/** What the person did in Yapfast. Each of these counts for it as their consent. */
	handleInput(input) {
		if (input?.kind === "clicked" && input.from === "toast" && String(input.id).startsWith(JOIN_TOAST)) {
			this.confirmJoin(input.id.slice(JOIN_TOAST.length));
		} else if (input?.kind === "keybind" && input.action === JOIN_KEYBIND) {
			this.expireJoin();
			if (this.pendingJoin) {
				this.confirmJoin(this.pendingJoin.room);
			}
		}
	},

	expireJoin() {
		if (this.pendingJoin && this.nowMs() - this.pendingJoin.sinceMs >= JOIN_WAIT_MS) {
			this.setPendingJoin(null);
		}
	},

	setPendingJoin(next) {
		const hasChanged = this.pendingJoin?.room !== next?.room;
		this.pendingJoin = next;
		if (hasChanged) {
			this.announce();
		}
	},

	/** Keeps a new state and tells whoever is waiting, if it is new. */
	update(next) {
		if (!sameState(next, this.state)) {
			this.state = next;
			if (this.pendingJoin?.room === next.room) {
				this.pendingJoin = null;
			}
			this.announce();
		}
	},

	/** Tells whoever is waiting that something changed. */
	announce() {
		this.changes += 1;
		this.answerHeld(() => true);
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
		this.expireJoin();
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

	input(input) {
		plugin.handleInput(input);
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
			} else {
				const onAnswer = plugin.waiting.get(tag);
				plugin.waiting.delete(tag);
				onAnswer?.(answer);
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
