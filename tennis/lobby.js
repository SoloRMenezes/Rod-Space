(() => {
  "use strict";
  const gameRegistry = Object.freeze([
    { id: "tennis", name: "Tennis", playType: "real-time", minPlayers: 1, maxPlayers: 2, route: "camera.html" },
    { id: "beat-saber", name: "Beat Saber", playType: "real-time", minPlayers: 1, maxPlayers: 1, route: "../beat-saber/play.html" },
  ]);
  let selectedGame = gameRegistry[0];
  const choices = document.querySelectorAll("[data-mode]");
  const modeMenu = document.querySelector("#modeMenu");
  document.querySelector("#splitButton").addEventListener("click", () => modeMenu.showModal());
  modeMenu.querySelector(".close").addEventListener("click", () => modeMenu.close());
  const join = document.querySelector("#joinSlot");
  const picker = document.querySelector("#gamePicker");
  const gameMenu = document.querySelector("#gameMenu");
  const guide = document.querySelector("#guide");
  const guideAction = document.querySelector("#guideAction");
  let selectedMode = "practice";
  let guideName = "";
  const guides = {
    camera: ["Camera setup", "Prop up your Mac and step back until your hands and shoulders fit in view. Face a lamp or window. The camera starts when you choose Start camera after Play."],
    moves: ["How to swing", "Hold your playing hand near your chest to stand still. Reach left or right to move across the court. Swing quickly when the ball comes within reach."],
    coins: ["Coins", "Your balance is shown here. Earn more from games and missions."],
    settings: ["Game Yard menu", "Choose a game or return to Rod Space."],
    sport: ["Tennis", "Practice returns against the ball machine, or play a local match to three games. Both players share one camera."],
  };
  function chooseGame(game) {
    selectedGame = game;
    const saber = game.id === "beat-saber";
    picker.classList.toggle("saber-option", saber);
    picker.classList.toggle("tennis-option", !saber);
    picker.querySelector("use").setAttribute("href", saber ? "#saber" : "#racket");
    document.querySelector("#gameName").textContent = game.name;
    document.querySelector("#gamePlayers").textContent = saber ? "Rhythm game · 1 player" : "Camera game · up to 2 players";
    picker.setAttribute("aria-label", `Change selected game. Current game: ${game.name}`);
    document.querySelector("#joinSlot").hidden = saber;
    document.querySelector(".yard").dataset.game = game.id;
    document.querySelector("#yardWorld").setAttribute("aria-label", saber ? "A player ready for a camera controlled rhythm game" : "A tennis player on the Game Yard practice court");
    document.querySelector("#playButton span").textContent = saber ? "Start" : "Play";
    guides.moves = saber
      ? ["How to slice", "Each hand controls its own saber. Swipe up, down, left, or right to slice a matching arrow block when it reaches you. Cyan is your left hand; pink is your right."]
      : ["How to swing", "Hold your playing hand near your chest to stand still. Reach left or right to move across the court. Swing quickly when the ball comes within reach."];
    window.dispatchEvent(new CustomEvent("yard-game", { detail: game.id }));
  }
  picker.addEventListener("click", () => gameMenu.showModal());
  for (const button of gameMenu.querySelectorAll("[data-pick-game]")) button.addEventListener("click", () => {
    chooseGame(gameRegistry.find(game => game.id === button.dataset.pickGame));
    gameMenu.close();
  });
  gameMenu.querySelector(".close").addEventListener("click", () => gameMenu.close());
  function choose(mode) {
    selectedMode = mode;
    const pair = mode === "match";
    for (const choice of choices) choice.setAttribute("aria-pressed", String(choice.dataset.mode === mode));
    join.setAttribute("aria-label", pair ? "Remove player two" : "Add player two");
    join.querySelector("b").textContent = pair ? "✓" : "+";
    join.querySelector("span").textContent = pair ? "Player 2" : "Join";
    document.querySelector(".yard").dataset.mode = mode;
    modeMenu.close();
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
  document.querySelector("#playButton").addEventListener("click", () => location.assign(selectedGame.route + (selectedGame.id === "tennis" ? "?mode=" + selectedMode : "")));
})();
