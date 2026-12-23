// Keeps the list of sounds, and plays the chosen one on this computer only, from Discord's public files.

document.addEventListener("DOMContentLoaded", () => {
	const byId = (id) => document.getElementById(id);
	const player = new Audio();
	const say = (key, detail = "") => (byId("soundNote").textContent = i18n.getMessage(key) + detail);
	player.addEventListener("error", () => say("listenFailed"));
	player.addEventListener("loadedmetadata", () => say("listening", ` ${player.duration.toFixed(1)} s`));

	// "add" is the last choice of the list: it opens the form for a server's sound.
	const showForm = () => {
		const isAdding = byId("sound").value === "add";
		if (byId("form").hidden === isAdding) {
			byId("form").hidden = !isAdding;
			byId("chosen").hidden = isAdding;
			say(isAdding ? "howToAdd" : "soundNote");
		}
	};
	byId("sound").addEventListener("valuechange", showForm);

	byId("listen").addEventListener("click", async () => {
		const { settings } = await streamDeckClient.getSettings();
		const typed = String((settings.sound === "custom" ? settings.soundId : settings.sound) ?? "").trim();
		const id = /(?:^|\/soundboard-sounds\/)(\d{1,20})$/.exec(typed)?.[1];
		if (!id) {
			say("listenFailed");
			return;
		}
		player.src = `https://cdn.discordapp.com/soundboard-sounds/${id}`;
		// A failure is told by the player's own event.
		player.play().catch(() => {});
	});

	byId("add").addEventListener("click", () => {
		const [id, name, server] = ["newId", "newName", "newServer"].map((field) => String(byId(field).value ?? ""));
		streamDeckClient.send("sendToPlugin", { event: "addSound", id, name, server });
	});

	byId("remove").addEventListener("click", () => streamDeckClient.send("sendToPlugin", { event: "removeSound", id: byId("sound").value }));

	streamDeckClient.sendToPropertyInspector.subscribe(({ payload }) => {
		if (payload?.event !== "soundsChanged") {
			return;
		}
		if (payload.added === "") {
			say("wrongSound");
			return;
		}
		if (payload.added) {
			// Setting it saves it, as choosing it from the list would.
			byId("sound").value = payload.added;
			// The server stays, as the next sound is often from the same one.
			byId("newId").value = byId("newName").value = "";
			showForm();
			say("soundAdded");
		}
		byId("sound").refresh();
	});
});
