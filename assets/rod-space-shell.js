(() => {
  "use strict";
  const projects = PROJECTS_DATA;
  const byId = id => projects.find(project => project.id === id);
  const recentKey = "rod_space_recent_games";
  const main = document.querySelector("main");
  const hero = document.querySelector("#homeHero");
  const shelves = document.querySelector("#homeShelves");
  const filters = document.querySelector("#homeFilters");
  const projectList = document.querySelector("#projectsSection");
  if (!main || !hero || !shelves || !filters || !projectList) return;

  const createView = (id, label) => {
    const section = document.createElement("section");
    section.id = id;
    section.className = "rs-page-view";
    section.setAttribute("aria-label", label);
    section.hidden = true;
    main.append(section);
    return section;
  };
  const views = {
    about: createView("aboutView", "About Rod Space"),
    credits: createView("creditsView", "Credits"),
    settings: createView("settingsView", "Settings"),
    library: createView("libraryView", "Library"),
    game: createView("gameView", "Game details")
  };
  const readRecent = () => {
    try { return JSON.parse(localStorage.getItem(recentKey) || "[]").filter(id => byId(id)).slice(0, 8); }
    catch { return []; }
  };
  const saveRecent = id => {
    if (!byId(id)) return;
    try { localStorage.setItem(recentKey, JSON.stringify([id, ...readRecent().filter(item => item !== id)].slice(0, 8))); }
    catch {}
    renderShelves();
  };
  const gameUrl = project => project?.url || "#";
  const detailHref = id => `#game/${encodeURIComponent(id)}`;
  const gameBadge = project => `<span class="rs-game-badge">${project.pill || "Game"}</span>`;
  const gameLink = (project, label = "Play") => `<a class="rs-quiet-link" href="${gameUrl(project)}" data-launch-id="${project.id}">${label}<span aria-hidden="true">→</span></a>`;

  // Use the existing Cape Fighter artwork for the featured panel; the catalog cards stay untouched.
  hero.className = "rs-featured";
  hero.innerHTML = `
    <div class="rs-featured-copy">
      <span class="rs-eyebrow"><span></span> ROD SPACE ORIGINAL</span>
      <h2 id="rs-feature-title"></h2>
      <div id="rs-feature-badges" class="rs-badges"></div>
      <p id="rs-feature-description"></p>
      <div class="rs-feature-actions">
        <a id="rs-feature-play" class="rs-primary-link" href="#">▶ <span>Play</span></a>
        <a id="rs-feature-more" class="rs-secondary-link" href="#">ⓘ <span>More info</span></a>
      </div>
    </div>
    <div class="rs-feature-visual" aria-hidden="true"><span id="rs-feature-icon"></span></div>
    <div class="rs-feature-controls">
      <button type="button" id="rs-feature-prev" aria-label="Previous featured game">‹</button>
      <div id="rs-feature-dots" aria-label="Featured games"></div>
      <button type="button" id="rs-feature-next" aria-label="Next featured game">›</button>
    </div>`;
  const featured = ["cape-fighter", "orbit-boss", "pac-man-3d", "fidget-roulette"].map(byId).filter(Boolean);
  let featureIndex = Math.max(0, featured.findIndex(project => project.id === "cape-fighter"));
  function renderFeature() {
    const project = featured[featureIndex];
    if (!project) return;
    hero.dataset.game = project.id;
    hero.style.setProperty("--feature-art", "none");
    const featureIcon = document.getElementById("rs-feature-icon");
    featureIcon.innerHTML = project.id === "cape-fighter" ? `<svg class="rs-space-fighter" viewBox="0 0 600 340" role="img" aria-label="A spacecraft flying past a planet"><defs><radialGradient id="rs-planet" cx="35%" cy="30%"><stop stop-color="#b9ecff"/><stop offset=".28" stop-color="#2583d8"/><stop offset=".74" stop-color="#124887"/><stop offset="1" stop-color="#06172d"/></radialGradient><linearGradient id="rs-hull" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#f4fbff"/><stop offset=".4" stop-color="#87b5df"/><stop offset="1" stop-color="#254e87"/></linearGradient><linearGradient id="rs-flame"><stop stop-color="#fff5a8"/><stop offset=".35" stop-color="#ff9e38"/><stop offset="1" stop-color="#ff315e" stop-opacity="0"/></linearGradient><filter id="rs-glow"><feGaussianBlur stdDeviation="6" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g fill="#d9efff" opacity=".8"><circle cx="74" cy="57" r="2"/><circle cx="205" cy="37" r="1.7"/><circle cx="390" cy="54" r="2"/><circle cx="445" cy="271" r="1.7"/><circle cx="130" cy="283" r="1.5"/><circle cx="310" cy="300" r="1.2"/></g><circle cx="500" cy="174" r="154" fill="url(#rs-planet)"/><path d="M371 97Q452 53 572 94M365 224Q459 262 594 224" fill="none" stroke="#9bdbff" stroke-opacity=".35" stroke-width="8"/><path d="M397 85Q449 69 502 76M432 264Q500 279 561 258" fill="none" stroke="#d8f4ff" stroke-opacity=".22" stroke-width="12"/><g filter="url(#rs-glow)"><path d="M147 160L247 151L300 130L323 153L422 169L323 187L298 210L247 187L147 178Z" fill="url(#rs-hull)" stroke="#d5efff" stroke-width="2"/><path d="M245 154L285 105L321 154L294 161Z" fill="#78a9dc" stroke="#d5efff" stroke-width="2"/><path d="M245 184L285 231L321 184L294 177Z" fill="#4d7eb8" stroke="#a8d7ff" stroke-width="2"/><path d="M283 155Q303 135 324 155L309 166L283 165Z" fill="#37cfff" stroke="#d6f7ff" stroke-width="2"/><path d="M147 162L85 150L133 169L85 183L147 176Z" fill="url(#rs-flame)"/><path d="M401 169H520M389 184H464" stroke="#ff6147" stroke-width="3" stroke-linecap="round"/></g><circle cx="120" cy="169" r="5" fill="#fff2a1" filter="url(#rs-glow)"/></svg>` : project.icon;
    document.getElementById("rs-feature-title").textContent = project.name;
    const featureDescriptions = {
      "cape-fighter": "A fast-paced arcade shooter where you pilot your ship through waves of enemies, upgrade your gear and aim for the highest score. Team up online, take on the galaxy together and see how long you can survive."
    };
    document.getElementById("rs-feature-description").textContent = featureDescriptions[project.id] || project.description || "A Rod Space original. Jump in and play.";
    if (project.id !== "cape-fighter") featureIcon.textContent = project.icon;
    const featureBadges = project.id === "cape-fighter"
      ? ["Singleplayer", "Multiplayer", "Online"]
      : [project.pill || "Game"];
    document.getElementById("rs-feature-badges").innerHTML = featureBadges.map(label => `<span class="rs-game-badge">${label}</span>`).join("");
    const play = document.getElementById("rs-feature-play");
    play.href = gameUrl(project);
    play.dataset.launchId = project.id;
    document.getElementById("rs-feature-more").href = detailHref(project.id);
    document.getElementById("rs-feature-dots").innerHTML = featured.map((item, index) =>
      `<button type="button" aria-label="Show ${item.name}" aria-current="${index === featureIndex ? "true" : "false"}" data-feature-index="${index}"></button>`
    ).join("");
  }
  hero.addEventListener("click", event => {
    const button = event.target.closest("[data-feature-index]");
    if (button) { featureIndex = Number(button.dataset.featureIndex); renderFeature(); }
  });
  document.getElementById("rs-feature-prev").addEventListener("click", () => { featureIndex = (featureIndex + featured.length - 1) % featured.length; renderFeature(); });
  document.getElementById("rs-feature-next").addEventListener("click", () => { featureIndex = (featureIndex + 1) % featured.length; renderFeature(); });
  renderFeature();

  const categorySelect = document.getElementById("categoryFilter");
  const categoryLabel = categorySelect?.closest("label");
  if (categorySelect && categoryLabel) {
    const chipBar = document.createElement("div");
    chipBar.className = "rs-filter-chips";
    chipBar.setAttribute("role", "toolbar");
    chipBar.setAttribute("aria-label", "Filter games by type");
    const labels = { all: "All Games", favorites: "★ Starred", solo: "◉ Singleplayer", party: "♧ Party / Multiplayer", tool: "⚒ Tools", prototype: "⚗ Prototypes", downloads: "↓ Downloads" };
    [...categorySelect.options].forEach(option => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.category = option.value;
      button.textContent = labels[option.value] || option.textContent;
      button.addEventListener("click", () => { categorySelect.value = option.value; categorySelect.dispatchEvent(new Event("change", { bubbles: true })); });
      chipBar.append(button);
    });
    const accessibleSelect = document.createElement("label");
    accessibleSelect.className = "rs-visually-hidden";
    accessibleSelect.append("Filter games", categorySelect);
    categoryLabel.replaceWith(chipBar, accessibleSelect);
    const syncChips = () => chipBar.querySelectorAll("button").forEach(button => { const active = button.dataset.category === categorySelect.value; button.classList.toggle("is-current", active); button.setAttribute("aria-pressed", String(active)); });
    categorySelect.addEventListener("change", syncChips);
    syncChips();
  }
  document.getElementById("searchInput")?.setAttribute("placeholder", "Search games…");

  shelves.className = "rs-home-shelves";
  function shelf(title, icon, list, emptyText) {
    const items = list.map(project => `
      <a class="rs-shelf-game" href="${gameUrl(project)}" title="${project.name}" data-launch-id="${project.id}">
        <span class="rs-shelf-icon" aria-hidden="true">${project.icon}</span>
        <span class="rs-shelf-name">${project.name}</span>
      </a>`).join("");
    return `<section class="rs-shelf">
      <div class="rs-shelf-head"><h2><span aria-hidden="true">${icon}</span>${title}</h2><a href="#library/${title === "Last Played" ? "recent" : "pinned"}">View all <span aria-hidden="true">→</span></a></div>
      <div class="rs-shelf-games">${items || `<p class="rs-shelf-empty">${emptyText}</p>`}</div>
    </section>`;
  }
  function renderShelves() {
    const pins = (() => { try { return JSON.parse(localStorage.getItem("rod_space_pins") || "[]"); } catch { return []; } })();
    shelves.innerHTML = shelf("Last Played", "◷", readRecent().map(byId), "Games you open will show up here.")
      + shelf("Pinned", "☆", pins.map(byId).filter(Boolean), "Pin up to three games from their cards.");
  }
  renderShelves();

  hero.insertAdjacentElement("afterend", shelves);
  
  filters.id = "homeFilters";
  filters.insertAdjacentHTML("afterbegin", '<div class="rs-catalog-heading"><h2>All Games</h2><p>Find something to play.</p></div>');

  // Record launches from original cards and the new feature/shelf links.
  document.addEventListener("click", event => {
    if (event.target.closest("button")) return;
    const link = event.target.closest("[data-launch-id]");
    const card = event.target.closest("[data-project-id]");
    const id = link?.dataset.launchId || card?.dataset.projectId;
    if (id) saveRecent(id);
  }, true);
  window.addEventListener("storage", event => {
    if (event.key === "rod_space_pins") renderShelves();
  });

  function pageHeader(kicker, title, description) {
    return `<div class="rs-page-heading"><span class="rs-eyebrow"><span></span>${kicker}</span><h2>${title}</h2><p>${description}</p></div>`;
  }
  views.about.innerHTML = `
    ${pageHeader("THE SPACE", "About Rod Space", "A place to make games, try ideas and share what works.")}
    <div class="rs-about-layout">
      <div class="rs-about-art" role="img" aria-label="Earth from space"></div>
      <div class="rs-about-copy"><p>Rod Space is an independent collection by Rodrigo Azancot de Menezes. It brings browser games, useful tools and creative experiments together in one place.</p><p>Some projects begin as quick ideas; others grow through playtesting and repeated improvements. The aim is simple: make things that are fun to try, easy to share and interesting to build.</p>
        <div class="rs-stat-row"><div><strong>${projects.filter(project => project.type !== "tool").length}</strong><span>Games</span></div><div><strong>${projects.filter(project => project.type === "tool").length}</strong><span>Tools</span></div><div><strong>${projects.length}</strong><span>Projects</span></div></div></div>
    </div>
    <h3 class="rs-subheading">What you’ll find here</h3>
    <div class="rs-about-areas">
      <article><span>🎮</span><h3>Games</h3><p>Arcade, puzzle and party games made to play solo or with friends.</p></article>
      <article><span>⚗️</span><h3>Experiments</h3><p>Prototypes for testing a mechanic, a visual idea or a new way to play.</p></article>
      <article><span>🛠️</span><h3>Tools</h3><p>Small practical projects designed to make everyday tasks easier.</p></article>
      <article><span>☆</span><h3>Personal projects</h3><p>Creative work that does not fit neatly into a game or a tool.</p></article>
    </div>
    <section class="rs-about-process" aria-labelledby="rs-about-process-title"><h3 id="rs-about-process-title">From idea to something you can play</h3><div><article><span>01</span><strong>Make</strong><p>Start with a question, sketch or small playable idea.</p></article><article><span>02</span><strong>Playtest</strong><p>Try it out, notice what feels good and find what needs work.</p></article><article><span>03</span><strong>Improve</strong><p>Polish the parts that matter and share the next version.</p></article></div></section>`;
  views.credits.innerHTML = `
    ${pageHeader("ACKNOWLEDGEMENTS", "Credits", "People, resources and technologies that make Rod Space possible.")}
    <div class="rs-credit-panel"><h3>⌘ &nbsp; Development</h3><div class="rs-credit-row"><span class="rs-credit-icon">R</span><div><strong>Rodrigo Azancot de Menezes</strong><p>Creator · game design, development, art and ongoing maintenance</p></div><span class="rs-credit-tag">Creator</span></div><div class="rs-credit-row"><span class="rs-credit-icon">T</span><div><strong>Tim</strong><p>Created Cape Fighter</p></div><span class="rs-credit-tag">Game creator</span></div><div class="rs-credit-row"><span class="rs-credit-icon">N</span><div><strong>Nuno</strong><p>Early playtesting and feedback</p></div><span class="rs-credit-tag">Playtester</span></div><div class="rs-credit-row"><span class="rs-credit-icon">A</span><div><strong>Alex</strong><p>Early playtesting and feedback</p></div><span class="rs-credit-tag">Playtester</span></div><div class="rs-credit-row"><span class="rs-credit-icon">A</span><div><strong>Alonso</strong><p>Early playtesting and feedback</p></div><span class="rs-credit-tag">Playtester</span></div><div class="rs-credit-row"><span class="rs-credit-icon">◎</span><div><strong>ChatGPT</strong><p>Development support, ideas and problem solving</p></div><span class="rs-credit-tag">Assistant</span></div></div>
    <div class="rs-credit-panel"><h3>▱ &nbsp; Technologies</h3><div class="rs-tech-grid"><span>HTML</span><span>CSS</span><span>JavaScript</span><span>Firebase</span><span>GitHub</span><span>Cloudflare</span></div></div>
    <div class="rs-credit-panel"><h3>▧ &nbsp; Assets & resources</h3><p>Game assets, sound and fonts from original creations and credited sources. See individual project credits where applicable.</p></div>`;

  views.settings.innerHTML = `
    ${pageHeader("PREFERENCES", "Settings", "Adjust how Rod Space looks and works on this device.")}
    <div class="rs-settings-layout"><nav class="rs-settings-nav" aria-label="Settings sections"><a class="is-current" href="#settings">⚙️ <span>Appearance</span></a><a href="#settings" data-open-account>♙ <span>Account</span></a><a href="#library">▤ <span>Library</span></a></nav>
      <div class="rs-settings-content"><section class="rs-setting-card"><div class="rs-setting-title"><span>◐</span><div><h3>Appearance</h3><p>Choose your preferred colour theme.</p></div></div><div class="rs-theme-options" role="group" aria-label="Appearance">
        <button type="button" data-theme-choice="light">☼ <span>Light</span></button><button type="button" data-theme-choice="dark">☾ <span>Dark</span></button><button type="button" data-theme-choice="system">▣ <span>System</span></button></div></section>
        <section class="rs-setting-card"><div class="rs-setting-title"><span>♙</span><div><h3>Account</h3><p>Sign in to sync your game progress across devices.</p></div></div><div class="rs-account-setting-row"><span id="rsSettingsAccountStatus">Account: Sign in</span><button type="button" id="rsSettingsAccountAction">Manage account →</button></div></section>
        <section class="rs-setting-card"><div class="rs-setting-title"><span>▤</span><div><h3>Game library</h3><p>View pinned games, favourites and offline downloads.</p></div></div><a class="rs-secondary-link" href="#library">Open library →</a></section>
      </div></div>`;
  views.library.innerHTML = `${pageHeader("YOUR GAMES", "Library", "Your recent games, favourites and downloads in one place.")}<div class="rs-library-tabs" role="tablist"><button type="button" class="is-current" data-library-tab="favorites">Starred</button><button type="button" data-library-tab="pinned">Pinned</button><button type="button" data-library-tab="recent">Recent</button><button type="button" data-library-tab="downloads">Downloads</button></div><div id="rsLibraryItems" class="rs-library-items"></div>`;
  if (!window.__rodSpaceMacApp) {
    const downloadAllButton = document.createElement("button");
    downloadAllButton.type = "button";
    downloadAllButton.dataset.offlineAll = "rodspace";
    downloadAllButton.className = "rs-library-download";
    downloadAllButton.textContent = "↓ Download all games";
    downloadAllButton.hidden = true;
    views.library.querySelector(".rs-library-tabs")?.insertAdjacentElement("afterend", downloadAllButton);
  }
  function renderLibrary(tab = views.library.dataset.tab || "favorites") {
    views.library.dataset.tab = tab;
    const downloadAllButton = views.library.querySelector(".rs-library-download");
    if (downloadAllButton) downloadAllButton.hidden = tab !== "downloads";
    const items = document.getElementById("rsLibraryItems");
    if (!items) return;
    document.querySelectorAll("[data-library-tab]").forEach(button => button.classList.toggle("is-current", button.dataset.libraryTab === tab));
    let ids = [];
    try {
      ids = tab === "favorites" ? JSON.parse(localStorage.getItem("rod_space_favs") || "[]")
        : tab === "pinned" ? JSON.parse(localStorage.getItem("rod_space_pins") || "[]")
        : tab === "recent" ? readRecent()
        : [...(window.offlineDownloads?.keys() || [])];
    } catch {}
    const games = ids.map(byId).filter(Boolean);
    items.innerHTML = games.length ? games.map(project => `<article class="rs-library-row"><span class="rs-library-icon">${project.icon}</span><div><h3>${project.name}</h3><p>${project.description || project.pill}</p></div>${gameLink(project)}</article>`).join("")
      : `<div class="rs-empty-state"><span>${tab === "downloads" ? "↓" : tab === "pinned" ? "☆" : "☆"}</span><h3>${tab === "downloads" ? "No downloads yet" : tab === "pinned" ? "Nothing pinned yet" : tab === "recent" ? "No recently played games" : "No starred games yet"}</h3><p>${tab === "downloads" ? "Download supported games from their cards to play offline." : tab === "recent" ? "Games you launch will appear here." : "Use the star or pin button on a game card to save it here."}</p><a class="rs-secondary-link" href="#search">Browse games →</a></div>`;
  }
  document.querySelectorAll("[data-library-tab]").forEach(button => button.addEventListener("click", () => renderLibrary(button.dataset.libraryTab)));

  function renderGame(id) {
    const project = byId(id);
    if (!project) { location.hash = "#home"; return; }
    views.game.innerHTML = `<a class="rs-back-link" href="#home">← Back to games</a><div class="rs-game-detail"><div class="rs-game-detail-art"><span>${project.icon}</span></div><div><span class="rs-eyebrow"><span></span> ROD SPACE ${project.pill === "Tool" ? "TOOL" : "GAME"}</span><h2>${project.name}</h2><div class="rs-badges">${gameBadge(project)}</div><p>${project.description || "Explore this Rod Space project."}</p><div class="rs-feature-actions">${gameLink(project)}<button type="button" class="rs-secondary-link" id="rsDetailStar">☆ Star</button></div></div></div>`;
    document.getElementById("rsDetailStar").addEventListener("click", () => { const button = document.querySelector(`article button[onclick^="toggleFavorite('${project.id}'"]`); button?.click(); });
  }
  const routeTargets = { home: [hero, shelves, filters, projectList], search: [hero, shelves, filters, projectList] };
  function route() {
    const route = location.hash.replace(/^#/, "") || "home";
    document.getElementById("homeSettingsMenu")?.classList.add("hidden");
    document.getElementById("homeSettingsToggle")?.setAttribute("aria-expanded", "false");
    Object.values(views).forEach(view => { view.hidden = true; });
    const onHome = route === "home" || route === "search";
    routeTargets.home.forEach(element => { element.hidden = !onHome; });
    if (route === "search") { hero.hidden = true; shelves.hidden = true; }
    document.getElementById("offline-status").hidden = !onHome;
    document.querySelectorAll("[data-offline-all]:not(.rs-library-download)").forEach(button => { button.hidden = !onHome; });
    const name = route.split("/")[0];
    if (name === "about" || name === "credits" || name === "settings" || name === "library") {
      views[name].hidden = false;
      if (name === "library") renderLibrary(route.split("/")[1] || "favorites");
      if (name === "settings") syncAccountStatus();
    } else if (name === "game") {
      views.game.hidden = false;
      renderGame(decodeURIComponent(route.split("/")[1] || ""));
    } else if (route === "search") {
      requestAnimationFrame(() => { document.getElementById("searchInput").focus({ preventScroll: true }); filters.scrollIntoView({ block: "start", behavior: "smooth" }); });
    } else if (route !== "home") {
      location.hash = "#home";
    }
    const desktopRoute = name === "search" ? "home" : name;
    document.querySelectorAll("[data-rs-route]").forEach(link => link.classList.toggle("is-current", link.getAttribute("href") === `#${desktopRoute}`));
    document.querySelectorAll("[data-mobile-route]").forEach(link => link.classList.toggle("is-current", link.dataset.mobileRoute === name));
    document.body.dataset.rsView = name;
    const mobileTitles = { search: "All Games", library: "Library", settings: "Settings", about: "About", credits: "Credits", game: "Details" };
    const mobileTitle = document.getElementById("rs-mobile-title");
    if (mobileTitle) mobileTitle.textContent = mobileTitles[name] || "Rod Space";
    window.scrollTo({ top: 0, behavior: "auto" });
  }
  function syncAccountStatus() {
    const user = window.RodSpaceAccounts?.user;
    const status = document.getElementById("rsSettingsAccountStatus");
    if (status) status.textContent = user ? `Signed in as ${user.displayName || user.email || "Player"}` : "Account: Sign in";
  }

  const nav = document.createElement("nav");
  nav.className = "rs-desktop-nav";
  nav.setAttribute("aria-label", "Main navigation");
  nav.innerHTML = '<a href="#home" data-rs-route>Home</a><a href="#about" data-rs-route>About</a><a href="#credits" data-rs-route>Credits</a>';
  const headerInner = document.querySelector("header > div");
  const headerControls = document.querySelector("#homeSettingsToggle")?.closest(".relative")?.parentElement;
  headerInner?.insertBefore(nav, headerControls || null);
  const mobileContext = document.createElement("button");
  mobileContext.type = "button";
  mobileContext.className = "rs-mobile-context";
  mobileContext.innerHTML = '<i data-lucide="arrow-left" aria-hidden="true"></i><strong id="rs-mobile-title">Rod Space</strong>';
  mobileContext.addEventListener("click", () => { location.hash = "#home"; });
  headerInner?.insertBefore(mobileContext, nav);
  const accountButton = document.createElement("button");
  accountButton.className = "rs-icon-button";
  accountButton.id = "rs-account-button";
  accountButton.type = "button";
  accountButton.setAttribute("aria-label", "Account and settings");
  accountButton.innerHTML = '<i data-lucide="user-round" aria-hidden="true"></i>';
  accountButton.addEventListener("click", () => { location.hash = "#settings"; });
  const gamesButton = document.createElement("button");
  gamesButton.className = "rs-icon-button";
  gamesButton.id = "rs-games-button";
  gamesButton.type = "button";
  gamesButton.setAttribute("aria-label", "Browse games");
  gamesButton.innerHTML = '<i data-lucide="gamepad-2" aria-hidden="true"></i>';
  gamesButton.addEventListener("click", () => { location.hash = "#search"; });
  const controlRoot = document.querySelector("#homeSettingsToggle")?.parentElement?.parentElement;
  controlRoot?.insertBefore(gamesButton, controlRoot.firstChild);
  const topControls = document.querySelector("#homeSettingsToggle")?.parentElement;
  topControls?.parentElement?.insertBefore(accountButton, topControls.nextSibling);
  const settingsMenu = document.getElementById("homeSettingsMenu");
  settingsMenu?.insertAdjacentHTML("beforeend", '<a href="#settings" data-rs-route class="rs-menu-page-link">Preferences <span>→</span></a>');

  const mobile = document.createElement("nav");
  mobile.className = "rs-mobile-nav";
  mobile.setAttribute("aria-label", "Main navigation");
  mobile.innerHTML = '<a href="#home" data-mobile-route="home"><i data-lucide="house" aria-hidden="true"></i>Home</a><a href="#search" data-mobile-route="search"><i data-lucide="search" aria-hidden="true"></i>Search</a><a href="#library" data-mobile-route="library"><i data-lucide="library" aria-hidden="true"></i>Library</a><a href="#settings" data-mobile-route="settings"><i data-lucide="settings" aria-hidden="true"></i>Settings</a>';
  document.body.append(mobile);
  window.lucide?.createIcons?.();
  document.getElementById("rsSettingsAccountAction")?.addEventListener("click", () => document.getElementById("homeAccountAction")?.click());
  document.querySelector("[data-open-account]")?.addEventListener("click", event => { event.preventDefault(); document.getElementById("homeAccountAction")?.click(); });
  window.RodSpaceAccounts?.onChange?.(syncAccountStatus);
  const refreshOfflineCards = window.refreshOfflineCards;
  window.refreshOfflineCards = (...args) => { refreshOfflineCards?.(...args); renderLibrary("downloads"); };
  document.addEventListener("keydown", event => { if (event.key === "/" && !/input|textarea/i.test(document.activeElement?.tagName || "")) { location.hash = "#search"; } });
  window.addEventListener("hashchange", route);
  window.addEventListener("storage", event => { if (["rod_space_favs", "rod_space_pins"].includes(event.key)) { renderShelves(); renderLibrary(); } });
  window.addEventListener("rodspace-offline-updated", () => renderLibrary("downloads"));
  route();
})();
