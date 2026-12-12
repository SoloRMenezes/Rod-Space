(() => {
  "use strict";

  const gameRegistry = Object.freeze([
    { id: "tennis", name: "Tennis", playType: "real-time", minPlayers: 1, maxPlayers: 2, route: "camera.html" },
  ]);
  const tennis = gameRegistry.find((game) => game.id === "tennis");
  const playButton = document.getElementById("playButton");
  let selectedMode = "practice";

  document.querySelectorAll("[data-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedMode = button.dataset.mode;
      document.querySelectorAll("[data-mode]").forEach((choice) => {
        const selected = choice === button;
        choice.classList.toggle("is-selected", selected);
        choice.setAttribute("aria-pressed", String(selected));
      });
    });
  });

  playButton.addEventListener("click", () => {
    const mode = selectedMode === "match" ? "match" : "practice";
    window.location.href = `${tennis.route}?mode=${mode}`;
  });
})();
