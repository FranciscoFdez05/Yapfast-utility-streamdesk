// Shared by every property inspector: its words and the line that says how the connection is.

const { i18n, streamDeckClient } = SDPIComponents;

i18n.locales = {
	en: {
		token: "Token",
		port: "Port",
		status: "Status",
		mode: "While held",
		modeTalk: "Microphone open (push to talk)",
		modeMute: "Microphone closed (push to mute)",
		speaking: "Speaking",
		speakingBorder: "Blue border on whoever speaks (all keys)",
		appPath: "Yapfast's path",
		appPathAuto: "Automatic",
		appPathNote: "Leave it empty unless Yapfast is in a folder of its own, as a portable copy is.",
		choose: "Choose...",
		channel: "Channel",
		link: "Or its link",
		joinNote:
			"Yapfast asks you to confirm: click its notice, or use the shortcut you give the plugin in Settings > Keybinds. If your channel isn't listed, paste its Discord link, which goes before the list.",
		sound: "Sound",
		newSound: "Sound ID",
		soundName: "Name",
		soundServer: "Server",
		addSound: "Add to the list",
		removeSound: "Take off the list",
		soundAdded: "Added and chosen. Press Listen to check it.",
		wrongSound: "That isn't a sound's ID. It is a long number.",
		listening: "Playing only for you. Length:",
		soundId: "ID or address",
		listen: "Listen",
		listenFailed: "That sound can't be played. Check its ID.",
		soundNote: "Listen plays it only for you; the key, for everyone in the call. To add a server's sound, choose it at the end of the list.",
		howToAdd: "Yapfast doesn't tell plugins which sounds a server has. Paste the sound's ID, or the address of its file. Once is enough for all keys.",
	},
	es: {
		token: "Token",
		port: "Puerto",
		status: "Estado",
		mode: "Al mantener",
		modeTalk: "Micrófono abierto (pulsar para hablar)",
		modeMute: "Micrófono cerrado (pulsar para silenciar)",
		speaking: "Al hablar",
		speakingBorder: "Borde azul en quien habla (todas las teclas)",
		appPath: "Ruta de Yapfast",
		appPathAuto: "Automática",
		appPathNote: "Déjala vacía, salvo que tengas Yapfast en otra carpeta, como una copia portable.",
		choose: "Elige...",
		channel: "Canal",
		link: "O su enlace",
		joinNote:
			"Yapfast te pide confirmarlo: pulsa su aviso o usa el atajo que le des al plugin en Settings > Keybinds. Si tu canal no sale en la lista, pega su enlace de Discord, que tiene prioridad.",
		sound: "Sonido",
		newSound: "ID del sonido",
		soundName: "Nombre",
		soundServer: "Servidor",
		addSound: "Añadir a la lista",
		removeSound: "Quitar de la lista",
		soundAdded: "Añadido y elegido. Pulsa Escuchar para comprobarlo.",
		wrongSound: "Eso no es el ID de un sonido. Es un número largo.",
		listening: "Suena solo para ti. Dura:",
		soundId: "ID o dirección",
		listen: "Escuchar",
		listenFailed: "No se puede reproducir ese sonido. Comprueba su ID.",
		soundNote: "Escuchar lo reproduce solo para ti; la tecla, para toda la llamada. Para añadir uno de un servidor, elígelo al final de la lista.",
		howToAdd: "Yapfast no dice a los plugins qué sonidos tiene un servidor. Pega el ID del sonido o la dirección de su archivo. Con una vez vale para todas las teclas.",
	},
};

streamDeckClient.sendToPropertyInspector.subscribe(({ payload }) => {
	if (payload?.event === "status") {
		const statusLine = document.getElementById("status");
		if (!statusLine) {
			return;
		}
		statusLine.textContent = payload.message;
		statusLine.style.color = payload.isConnected ? "#5fd38a" : "#f0b232";
	}
});

document.addEventListener("DOMContentLoaded", () => {
	for (const element of document.querySelectorAll("[data-text]")) {
		element.textContent = i18n.getMessage(element.dataset.text);
	}
	streamDeckClient.send("sendToPlugin", { event: "getStatus" });
});
