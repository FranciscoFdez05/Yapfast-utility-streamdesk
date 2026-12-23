// Says why channels are missing from the list, and asks for them again once Yapfast connects.

let wasConnected = false;

streamDeckClient.sendToPropertyInspector.subscribe(({ payload }) => {
	if (payload?.event === "getRooms") {
		const problem = document.getElementById("roomsProblem");
		problem.textContent = payload.problem;
		problem.style.display = payload.problem ? "block" : "none";
	} else if (payload?.event === "status") {
		if (payload.isConnected && !wasConnected) {
			document.querySelector("sdpi-select").refresh();
		}
		wasConnected = payload.isConnected;
	}
});
