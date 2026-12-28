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
/** How long a channel is watched after the last state request that named it. */
const WATCH_MS = 60_000;
/** The most channels watched at once. */
const MAX_WATCHED = 100;
/** Where what is known of people is stored, as an instance may go at any moment. */
const PEOPLE_KEY = "people";
/** How many avatars are remembered. The ones seen longest ago go first. */
const MAX_AVATARS = 500;
/** Wait before searching again for the avatar of someone whose search found none. */
const SEARCH_AGAIN_MS = 30 * 60_000;
/** After this long without an answer, a search is given up. */
const SEARCH_WAIT_MS = 60_000;

/** The call as the keys need it. Of everyone else, only an id, a name, an avatar, whether they are muted, deafened or speaking, and whether this account has silenced them. */
function emptyState() {
	return { inCall: false, room: null, roomName: null, muted: false, deafened: false, serverMuted: false, speaking: false, ownId: null, people: [] };
}

/** Reads `voice.state`'s answer or a `voice_state` event's payload: `null` or a `null` room is no call. */
function stateFromVoiceView(view) {
	if (!view || typeof view.room !== "string") {
		return emptyState();
	}
	const people = Array.isArray(view.people) ? view.people.filter((person) => typeof person?.id === "string") : [];
	const own = people.find((person) => person.own === true);
	return {
		inCall: true,
		room: view.room,
		roomName: String(view.name ?? ""),
		muted: view.muted === true,
		deafened: view.deafened === true,
		serverMuted: own?.server_muted === true,
		speaking: own?.speaking === true,
		ownId: own?.id ?? null,
		people: people
			.filter((person) => person !== own)
			.map((person) => ({
				id: person.id,
				name: String(person.name ?? ""),
				// To whoever looks at their key, a server's mute is a mute like their own.
				muted: person.muted === true || person.server_muted === true,
				deafened: person.deafened === true,
				speaking: person.speaking === true,
				silenced: false,
				avatar: null,
			})),
	};
}

function sameState(a, b) {
	return (
		a.inCall === b.inCall &&
		a.room === b.room &&
		a.roomName === b.roomName &&
		a.muted === b.muted &&
		a.deafened === b.deafened &&
		a.serverMuted === b.serverMuted &&
		a.speaking === b.speaking &&
		a.ownId === b.ownId &&
		JSON.stringify(a.people) === JSON.stringify(b.people)
	);
}

/** Whether this is an address on the only server avatars come from. */
function isAvatarAddress(avatar) {
	return typeof avatar === "string" && avatar.startsWith("https://cdn.discordapp.com/");
}

/** The address of an avatar as a PNG the size of a key, which every Stream Deck program can draw. */
function pictureAddress(avatar) {
	return `${avatar.split("?")[0].replace(/\.(webp|gif|jpe?g)$/, ".png")}?size=128`;
}

/** The part of a message's id that Discord knows, or an empty string: Yapfast may write it as `d:<id>`. */
function bareMessageId(message) {
	return /^(?:d:)?(\d{1,20})$/.exec(String(message))?.[1] ?? "";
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

/** Whether this is a server's voice channel, and not a DM. */
function isServerRoom(room) {
	return /^discord:\d{1,20}:\d{1,20}$/.test(room);
}

/**
 * Recognises a request by its method and its path. Commands carry everything in the path: there
 * is no body to decode and nothing free-form for a caller to get wrong.
 */
function parseRoute(method, fullPath) {
	const [path, query = ""] = String(fullPath).split("?", 2);
	if (method === "GET" && path === "/v1/state") {
		return { kind: "readState", since: queryValue(query, "since") || null, rooms: queryValue(query, "rooms").split(",").filter(isServerRoom) };
	}
	if (method === "GET" && path === "/v1/rooms") {
		return { kind: "listRooms" };
	}
	if (method === "POST" && path === "/v1/call/join") {
		const room = queryValue(query, "room");
		// A server's channel only: joining a DM's call would ring the people in it.
		return isServerRoom(room) ? { kind: "join", room } : { kind: "invalid" };
	}
	if (method === "POST" && path === "/v1/sound/play") {
		const sound = queryValue(query, "sound");
		return /^\d{1,20}$/.test(sound) ? { kind: "run", command: { name: "playSound", sound } } : { kind: "invalid" };
	}
	if (method === "GET" && path === "/v1/person/avatar") {
		return { kind: "readAvatar", person: queryValue(query, "person") };
	}
	if (method === "POST" && path === "/v1/person/toggle") {
		const person = queryValue(query, "person");
		return person ? { kind: "run", command: { name: "togglePerson", person } } : { kind: "invalid" };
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
	/** How loud each person silenced from a key was before, by id, to give it back. */
	volumes: new Map(),
	/** Addresses of the avatars seen so far, by person. Yapfast only tells those of friends and of the open room; the rest are searched for. */
	avatars: new Map(),
	/** When the avatar of each person was last searched for. */
	searched: new Map(),
	/** The search under way: `{ sinceMs }`. */
	search: null,
	/** Channels the keys are about, with when each was last asked for. */
	watched: new Map(),
	/** Those of them with someone in. */
	occupied: [],
	/** The join waiting for the person: `{ room, sinceMs }`. */
	pendingJoin: null,
	lastRequestMs: 0,
	/** The person has been told why the endpoint isn't open. */
	hasWarned: false,

	revision() {
		return `${this.startedMs}-${this.changes}`;
	},

	body() {
		const { inCall, room, roomName, muted, deafened, serverMuted, speaking, people } = this.state;
		const pendingRoom = this.pendingJoin?.room ?? null;
		return { protocol: PROTOCOL_VERSION, revision: this.revision(), inCall, room, roomName, pendingRoom, muted, deafened, serverMuted, speaking, people, occupied: this.occupied };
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
		if (route.kind === "readState") {
			this.watch(route.rooms);
		}
		if (route.kind === "readState" && route.since === this.revision()) {
			this.held.push({ request, sinceMs: this.lastRequestMs });
		} else if (route.kind === "readState") {
			respond(request, 200, this.body());
		} else if (route.kind === "listRooms") {
			this.listRooms(this.answerLater(request));
		} else if (route.kind === "readAvatar") {
			this.readAvatar(route.person, this.answerLater(request));
		} else if (route.kind === "join") {
			this.join(route.room, this.answerLater(request));
		} else if (route.kind === "invalid") {
			respond(request, 422, { error: "refused", reason: "the room, the sound or the person isn't valid" });
		} else if (route.kind === "run" && !this.state.inCall) {
			respond(request, 409, { error: "notInCall" });
		} else if (route.kind === "run") {
			const answer = this.run(route.command);
			if (accepted(answer)) {
				respond(request, 200, { ok: true });
			} else {
				const reason = describe(answer);
				if (route.command.name === "playSound" || route.command.name === "togglePerson") {
					// Mostly the person's to fix: deafened, a sound this call doesn't offer, or someone muted in Yapfast's own menu.
					log("warn", `${route.command.name} was refused: ${reason}`);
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
			case "togglePerson":
				return this.togglePerson(command.person);
			default:
				return yapfast.call("voice.leave", {});
		}
	},

	/**
	 * Silences someone for this account alone, or lets them be heard again. Yapfast gives plugins a
	 * person's volume but not the mute of their menu, so silent is a volume of 0.
	 */
	togglePerson(person) {
		if (!this.state.people.some(({ id }) => id === person)) {
			return { error: { message: "that person isn't in the call" } };
		}
		const current = yapfast.call("voice.person_volume", { person });
		if (typeof current?.ok?.percent !== "number") {
			return { error: { message: `their volume couldn't be read: ${describe(current)}` } };
		}
		const { percent, muted } = current.ok;
		if (muted) {
			this.refreshPeople();
			return { error: { message: "that person is muted in Yapfast's own menu, which only the menu can undo" } };
		}
		const silenced = percent > 0;
		const answer = yapfast.call("voice.set_person_volume", { person, percent: silenced ? 0 : (this.volumes.get(person) ?? 100) });
		if (accepted(answer)) {
			if (silenced) {
				this.volumes.set(person, percent);
			} else {
				this.volumes.delete(person);
			}
			this.savePeople();
			// No event tells of a volume, so this one is noted here.
			this.update({ ...this.state, people: this.state.people.map((other) => (other.id === person ? { ...other, silenced } : other)) });
		}
		return answer;
	},

	/** Reads what was stored. Anything damaged is left out, as it can be learnt again. */
	loadPeople() {
		const stored = yapfast.call("storage.get", { key: PEOPLE_KEY })?.ok;
		this.volumes = new Map(Object.entries(stored?.volumes ?? {}).filter(([, percent]) => Number.isInteger(percent) && percent > 0 && percent <= 400));
		this.avatars = new Map(Object.entries(stored?.avatars ?? {}).filter(([, avatar]) => isAvatarAddress(avatar)));
	},

	savePeople() {
		const value = { volumes: Object.fromEntries(this.volumes), avatars: Object.fromEntries(this.avatars) };
		const answer = yapfast.call("storage.set", { key: PEOPLE_KEY, value });
		if (!accepted(answer)) {
			log("info", `what is known of people wasn't stored: ${describe(answer)}`);
		}
	},

	/** Answers with someone's avatar, which Yapfast fetches itself when it has no copy. */
	readAvatar(person, answer) {
		const avatar = this.state.people.find(({ id }) => id === person)?.avatar;
		if (!avatar) {
			answer(422, { error: "refused", reason: "that person's avatar isn't known" });
			return;
		}
		this.ask("media.get", { url: pictureAddress(avatar) }, (media) => {
			if (typeof media?.ok?.bytes_base64 === "string") {
				answer(200, { picture: media.ok.bytes_base64 });
			} else {
				answer(422, { error: "refused", reason: `the avatar couldn't be read: ${describe(media)}` });
			}
		});
	},

	/** Fills in who is silenced and their avatars, as Yapfast has it now. What it is too busy to say stays as it was. */
	withDetails(state) {
		let isAnswering = true;
		let hasNewAvatars = false;
		const people = state.people.map((person) => {
			const known = this.state.people.find(({ id }) => id === person.id)?.silenced ?? false;
			// One call that waits is enough: a full channel of them would hold the plugin for too long.
			const volume = isAnswering ? yapfast.call("voice.person_volume", { person: person.id })?.ok : undefined;
			isAnswering = typeof volume?.percent === "number";
			const avatar = isAnswering ? yapfast.call("people.get", { person: person.id })?.ok?.avatar : undefined;
			if (isAvatarAddress(avatar) && avatar !== this.avatars.get(person.id)) {
				this.rememberAvatar(person.id, avatar);
				hasNewAvatars = true;
			}
			return {
				...person,
				silenced: isAnswering ? volume.muted === true || volume.percent === 0 : known,
				avatar: this.avatars.get(person.id) ?? null,
			};
		});
		if (hasNewAvatars) {
			this.savePeople();
		}
		return { ...state, people };
	},

	/** Notices the volumes changed in Yapfast's window and the avatars it has learnt, which no event tells of. */
	refreshPeople() {
		this.update(this.withDetails(this.state));
	},

	/**
	 * Looks for one missing avatar in the last message that person wrote in the call's server, as
	 * Yapfast tells a message's author whole. One person at a time, and only with a client
	 * connected: the limit on searches is the account's. Nothing of the message is kept.
	 */
	searchAvatar() {
		const nowMs = this.nowMs();
		const { room, people } = this.state;
		const isBusy = this.search && nowMs - this.search.sinceMs < SEARCH_WAIT_MS;
		if (isBusy || this.endpoint !== "open" || nowMs - this.lastRequestMs >= SILENCE_MS || !isServerRoom(String(room))) {
			return;
		}
		const person = people.find(({ id, avatar }) => !avatar && nowMs - (this.searched.get(id) ?? -Infinity) >= SEARCH_AGAIN_MS)?.id;
		if (!person) {
			return;
		}
		const search = { sinceMs: nowMs };
		this.search = search;
		this.searched.set(person, nowMs);
		const finish = (problem) => {
			if (this.search === search) {
				this.search = null;
			}
			if (problem) {
				log("info", `an avatar wasn't found: ${problem}`);
			}
		};
		this.ask("messages.search", { place: room.split(":")[1], query: `from:${person}` }, (found) => {
			const hit = found?.ok?.hits?.find(({ author }) => author === person);
			const message = bareMessageId(hit?.message);
			if (!message) {
				finish(found?.ok ? "no message of theirs in this server" : describe(found));
				return;
			}
			// The page that starts just before the message, cut to one, is that message alone.
			const after = String(BigInt(message) - 1n);
			this.ask("messages.history", { room: hit.room, after, limit: 1 }, (page) => {
				const author = Array.isArray(page?.ok) ? page.ok[0]?.author : undefined;
				if (author?.id !== person || !isAvatarAddress(author.avatar)) {
					finish(page?.ok ? "their message doesn't tell it" : describe(page));
					return;
				}
				finish();
				this.rememberAvatar(person, author.avatar);
				this.savePeople();
				this.refreshPeople();
			});
		});
	},

	/** Keeps an avatar as the newest one, dropping the oldest when there are too many. */
	rememberAvatar(person, avatar) {
		this.avatars.delete(person);
		this.avatars.set(person, avatar);
		this.avatars = new Map([...this.avatars].slice(-MAX_AVATARS));
	},

	/** Notes the channels a client's keys are about. Several clients may each have their own. */
	watch(rooms) {
		const hasNew = rooms.some((room) => !this.watched.has(room));
		for (const room of rooms) {
			this.watched.delete(room);
			this.watched.set(room, this.lastRequestMs);
		}
		if (hasNew) {
			this.watched = new Map([...this.watched].slice(-MAX_WATCHED));
			this.refreshOccupied();
		}
	},

	/** Reads which of the watched channels have someone in. What Yapfast is too busy to say stays as it was. */
	refreshOccupied() {
		let isAnswering = true;
		const occupied = [...this.watched.keys()].sort().filter((room) => {
			const answer = isAnswering ? yapfast.call("rooms.get", { room }) : undefined;
			isAnswering = answer !== null && typeof answer === "object" && "ok" in answer;
			return isAnswering ? (answer.ok?.voice?.length ?? 0) > 0 : this.occupied.includes(room);
		});
		if (occupied.join() !== this.occupied.join()) {
			this.occupied = occupied;
			this.announce();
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

	/** Notes who has started or stopped speaking, by id, all at once: each change answers a request. */
	updateSpeaking(speaking) {
		const { ownId, people } = this.state;
		this.update({
			...this.state,
			speaking: speaking.get(ownId) ?? this.state.speaking,
			people: people.map((person) => ({ ...person, speaking: speaking.get(person.id) ?? person.speaking })),
		});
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
		this.refreshPeople();
		this.watched = new Map([...this.watched].filter(([, seenMs]) => nowMs - seenMs < WATCH_MS));
		this.refreshOccupied();
		this.answerHeld((held) => nowMs - held.sinceMs >= HOLD_MS);
		const isSilent = nowMs - this.lastRequestMs >= SILENCE_MS;
		if (this.endpoint === "closed" || (this.endpoint === "open" && isSilent)) {
			this.openEndpoint();
		}
		this.searchAvatar();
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
		plugin.loadPeople();
		// The timer keeps the instance alive and, should it be evicted anyway, starts a new one that opens the endpoint again.
		yapfast.call("timers.every", { interval_ms: TICK_MS, tag: TICK_TAG });
		const answer = yapfast.call("voice.state", {});
		if (answer?.pending) {
			plugin.stateTag = String(answer.pending.tag);
		} else if (answer && typeof answer === "object" && "ok" in answer) {
			plugin.state = plugin.withDetails(stateFromVoiceView(answer.ok));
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
					plugin.update(plugin.withDetails(stateFromVoiceView(answer.ok)));
				}
			} else {
				const onAnswer = plugin.waiting.get(tag);
				plugin.waiting.delete(tag);
				onAnswer?.(answer);
			}
		}
		// These tell of every channel of every server, and a burst comes together.
		if (events.some(({ kind, payload }) => (kind === "voice_join" || kind === "voice_leave") && plugin.watched.has(payload?.room))) {
			plugin.refreshOccupied();
		}
		const speaking = new Map();
		for (const event of events) {
			if (event.kind === "voice_state") {
				// It says who is speaking as well, later than the events before it.
				speaking.clear();
				plugin.update(plugin.withDetails(stateFromVoiceView(event.payload)));
				plugin.searchAvatar();
			} else if (event.kind === "speaking") {
				speaking.set(event.payload?.person, event.payload?.speaking === true);
			}
		}
		if (speaking.size > 0) {
			plugin.updateSpeaking(speaking);
		}
		if (timers.includes(TICK_TAG)) {
			plugin.tick();
		}
	},
});
