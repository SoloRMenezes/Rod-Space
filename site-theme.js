(function () {
  "use strict";
  const key = "rodspace.arcade.theme";
  const media = window.matchMedia("(prefers-color-scheme: light)");
  let stored = "dark";
  try { stored = localStorage.getItem(key) || "dark"; } catch {}
  const controlsStyle = document.createElement("style");
  controlsStyle.textContent = `
    .rs-theme-row{display:flex;align-items:center;justify-content:space-between;gap:24px;width:100%;min-height:48px;padding:10px 12px;border:0;border-radius:8px;background:transparent;color:#e2e8f0;font:600 14px system-ui;text-align:left;cursor:pointer}
    .rs-theme-row:hover{background:#33415599}.rs-theme-row:focus-visible{outline:2px solid #60a5fa;outline-offset:-2px}
    .rs-theme-pill{position:relative;display:inline-block;flex-shrink:0;width:64px;height:32px;border:1px solid #697586;border-radius:999px;background:#bcc3cd;transition:background .18s}
    .rs-theme-pill svg{position:absolute;top:7px;width:16px;height:16px}.rs-theme-moon{left:8px;color:#fff}.rs-theme-sun{right:7px;color:#374151}
    .rs-theme-thumb{position:absolute;top:3px;left:3px;width:24px;height:24px;background:#fff;border-radius:50%;box-shadow:0 1px 3px #0003;transition:transform .18s}
    .rs-theme-row[aria-checked="true"] .rs-theme-pill{background:#0d1117}.rs-theme-row[aria-checked="true"] .rs-theme-thumb{transform:translateX(32px)}
    .rs-home-account{margin-bottom:5px}.rs-home-account>span{font-weight:650}
    html.rod-light #homeSettingsMenu,html.rod-light #homeSettingsToggle{color:#1e293b!important;border-color:#cbd5e1!important}
    html.rod-light #homeSettingsMenu a,html.rod-light .rs-theme-row,html.rod-light .rs-home-account{color:#1e293b!important}
    html.rod-light .rs-theme-row:hover,html.rod-light .rs-home-account:hover{background:#e2e8f0}
    html.rod-light #rs-settings-account-summary{color:#475569}
    @media(prefers-reduced-motion:reduce){.rs-theme-thumb,.rs-theme-pill{transition:none}}
  `;
  document.head.append(controlsStyle);
  const legacyToggle = document.getElementById("homeThemeToggle");
  const themeButtons = [...document.querySelectorAll("[data-theme-choice]")];
  const settingsToggle = document.getElementById("homeSettingsToggle");
  const settingsMenu = document.getElementById("homeSettingsMenu");
  function resolvedTheme(theme) { return theme === "system" ? (media.matches ? "light" : "dark") : theme; }
  function setTheme(theme, persist = true) {
    if (!["light", "dark", "system"].includes(theme)) theme = "dark";
    document.documentElement.classList.toggle("rod-light", resolvedTheme(theme) === "light");
    legacyToggle?.setAttribute("aria-checked", String(resolvedTheme(theme) !== "light"));
    legacyToggle?.setAttribute("title", resolvedTheme(theme) === "light" ? "Switch to dark theme" : "Switch to light theme");
    themeButtons.forEach(button => button.classList.toggle("is-current", button.dataset.themeChoice === theme));
    if (persist) { try { localStorage.setItem(key, theme); } catch {} }
    stored = theme;
  }
  window.RodSpaceTheme = { getTheme: () => stored, setTheme };
  setTheme(stored);
  legacyToggle?.addEventListener("click", () => setTheme(resolvedTheme(stored) === "light" ? "dark" : "light"));
  themeButtons.forEach(button => button.addEventListener("click", () => setTheme(button.dataset.themeChoice)));
  media.addEventListener?.("change", () => { if (stored === "system") setTheme("system", false); });
  function closeSettings() {
    if (!settingsMenu || !settingsToggle) return;
    settingsMenu.classList.add("hidden");
    settingsToggle.setAttribute("aria-expanded", "false");
  }
  settingsToggle?.addEventListener("click", () => {
    const open = settingsToggle.getAttribute("aria-expanded") !== "true";
    settingsToggle.setAttribute("aria-expanded", String(open));
    settingsMenu?.classList.toggle("hidden", !open);
  });
  document.addEventListener("click", event => {
    if (!settingsMenu?.contains(event.target) && !settingsToggle?.contains(event.target)) closeSettings();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && settingsToggle?.getAttribute("aria-expanded") === "true") { closeSettings(); settingsToggle.focus(); }
  });
})();