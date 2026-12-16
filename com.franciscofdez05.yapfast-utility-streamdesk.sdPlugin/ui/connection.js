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
	},
	es: {
		token: "Token",
		port: "Puerto",
		status: "Estado",
		mode: "Al mantener",
		modeTalk: "Micrófono abierto (pulsar para hablar)",
		modeMute: "Micrófono cerrado (pulsar para silenciar)",
	},
};

streamDeckClient.sendToPropertyInspector.subscribe(({ payload }) => {
	if (payload?.event === "status") {
		const statusLine = document.getElementById("status");
		statusLine.textContent = payload.message;
		statusLine.style.color = payload.isConnected ? "#5fd38a" : "#f0b232";
	}
});

document.addEventListener("DOMContentLoaded", () => streamDeckClient.send("sendToPlugin", { event: "getStatus" }));
