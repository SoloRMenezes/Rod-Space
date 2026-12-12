(() => {
  "use strict";
  const gameRegistry = Object.freeze([
    { id: "tennis", name: "Tennis", playType: "real-time", minPlayers: 1, maxPlayers: 2, route: "camera.html" },
  ]);
  const tennis = gameRegistry[0];
  const choices = document.querySelectorAll("[data-mode]");
  const join = document.querySelector("#joinSlot");
  const guide = document.querySelector("#guide");
  const guideAction = document.querySelector("#guideAction");
  let selectedMode = "practice";
  let guideName = "";
  const guides = {
    camera: ["Camera setup", "Prop up your Mac and step back until your hands and shoulders fit in view. Face a lamp or window. The camera starts when you choose Start camera after Play."],
    moves: ["How to swing", "Hold your playing hand near your chest to stand still. Reach left or right to move across the court. Swing quickly when the ball comes within reach."],
    sport: ["Tennis", "Practice returns against the ball machine, or play a local match to three games. Both players share one camera."],
  };
  function choose(mode) {
    selectedMode = mode;
    const pair = mode === "match";
    for (const choice of choices) choice.setAttribute("aria-pressed", String(choice.dataset.mode === mode));
    join.setAttribute("aria-label", pair ? "Remove player two" : "Add player two");
    join.querySelector("b").textContent = pair ? "✓" : "+";
    join.querySelector("span").textContent = pair ? "Player 2" : "Join";
    document.querySelector(".yard").dataset.mode = mode;
    window.dispatchEvent(new CustomEvent("yard-mode", { detail: mode }));
  }
  for (const choice of choices) choice.addEventListener("click", () => choose(choice.dataset.mode));
  join.addEventListener("click", () => choose(selectedMode === "practice" ? "match" : "practice"));
  for (const button of document.querySelectorAll("[data-guide]")) {
    button.addEventListener("click", () => {
      guideName = button.dataset.guide;
      const pair = selectedMode === "match";
      const [title, body] = guideName === "players"
        ? ["Local players", pair ? "Two players are in. Stand side by side, one in each half of the camera view." : "One player is in. Add a second player for a match on the same Mac."]
        : guides[guideName];
      document.querySelector("#guideTitle").textContent = title;
      document.querySelector("#guideBody").textContent = body;
      guideAction.textContent = guideName === "players" ? (pair ? "Play solo" : "Add player 2") : "Got it";
      guide.showModal();
    });
  }
  guideAction.addEventListener("click", () => {
    if (guideName === "players") choose(selectedMode === "practice" ? "match" : "practice");
    guide.close();
  });
  guide.querySelector(".close").addEventListener("click", () => guide.close());
  document.querySelector("#playButton").addEventListener("click", () => location.assign(tennis.route + "?mode=" + selectedMode));
})();
