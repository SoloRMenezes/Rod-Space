(() => {
  "use strict";
  if (window.RodSpacePlaytime) return;
  const source = document.currentScript;
  const mode = source?.dataset.game || "";
  const game = mode === "arcade" ? new URLSearchParams(location.search).get("game") || "" : mode;
  const isGame = !!game && game !== "catalog";
  const prefix = "rodspace.playtime.v1.";
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(prefix + key)) ?? fallback; } catch { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(prefix + key, JSON.stringify(value)); } catch {} };
  const valid = value => value && typeof value === "object" && !Array.isArray(value);
  const clean = value => Object.fromEntries(Object.entries(valid(value) ? value : {}).filter(([key, n]) => /^[a-zA-Z0-9_-]{1,80}$/.test(key) && Number.isFinite(n) && n >= 0));
  const merge = (a, b) => { const out = clean(a); for (const [k,v] of Object.entries(clean(b))) out[k] = Math.max(out[k] || 0, v); return out; };
  const newId = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
  let device = read("device", "");
  if (!device) { device = newId(); write("device", device); }
  let owner = read("owner", "") || "";
  let uid = "";
  let cloud = null, busy = false, unsubscribe = null;
  let started = 0;
  let active = false;
  const key = account => "local." + (account || "guest");
  const remoteKey = account => "remote." + account;
  const totals = () => {
    const own = clean(read(key(owner), {}));
    const peers = owner ? read(remoteKey(owner), {}) : {};
    const all = merge(own, peers?.[device]);
    for (const [id, data] of Object.entries(valid(peers) ? peers : {})) {
      if (id === device) continue;
      for (const [g,n] of Object.entries(clean(data))) all[g] = (all[g] || 0) + n;
    }
    return all;
  };
  const format = ms => {
    const minutes = Math.floor(Math.max(0, ms || 0) / 60000);
    return minutes < 60 ? minutes + "m" : (Math.floor(minutes / 6) / 10) + "h";
  };
  const refresh = () => {
    if (isGame) return;
    const time = totals();
    const add = (host, id) => {
      if (!host || !id) return;
      let label = host.querySelector(":scope > .rs-playtime");
      if (!label) { label = document.createElement(host.classList?.contains("rs-feature-visual") ? "output" : "span"); label.className = "rs-playtime"; host.append(label); }
      const value = format(time[id]);
      if (label.textContent !== value) { label.textContent = value; label.setAttribute("aria-label", value + " played"); label.title = "Playtime: " + value; }
    };
    document.querySelectorAll("[data-project-id]").forEach(card => {
      const row = card.querySelector(".rs-project-title-row");
      const id = card.dataset.projectId;
      if (!row || !id) return add(card.querySelector(".rs-project-art") || card, id);
      let label = row.querySelector(":scope > .rs-playtime");
      if (!label) { label = document.createElement("span"); label.className = "rs-playtime"; }
      const value = format(time[id]);
      if (label.textContent !== value) { label.textContent = value; label.setAttribute("aria-label", value + " played"); label.title = "Playtime: " + value; }
      const download = row.querySelector(":scope > .rs-download-controls");
      row.insertBefore(label, download || null);
    });
    document.querySelectorAll(".rs-shelf-game[data-launch-id]").forEach(card => add(card.querySelector(".rs-shelf-art-wrap") || card, card.dataset.launchId));
    document.querySelectorAll(".rs-featured[data-game]").forEach(card => add(card.querySelector(".rs-feature-visual"), card.dataset.game));
    document.querySelectorAll(".rs-library-row,.rs-game-detail").forEach(card => add(card.querySelector(".rs-library-icon,.rs-game-detail-art"), card.querySelector("[data-launch-id]")?.dataset.launchId));
    document.querySelectorAll("[data-rod-game]").forEach(card => add(card, card.dataset.rodGame));
  };
  const flush = () => {
    if (!active || !isGame) return;
    const now = performance.now(), elapsed = Math.min(10000, Math.max(0, now - started));
    started = now;
    if (elapsed < 1) return;
    const own = merge(read(key(owner), {}), owner ? read(remoteKey(owner), {})?.[device] : {});
    own[game] = (own[game] || 0) + Math.round(elapsed);
    write(key(owner), own);
  };
  const updateActivity = () => {
    const next = isGame && document.visibilityState === "visible" && document.hasFocus();
    if (active && !next) flush();
    if (!active && next) started = performance.now();
    active = next;
  };
  const save = async () => {
    if (!cloud || !uid || busy || navigator.onLine === false) return;
    const account = uid, local = clean(read(key(account), {}));
    if (!Object.keys(local).length) return;
    const peers = read(remoteKey(account), {});
    if (Object.entries(local).every(([g,n]) => n <= (peers?.[device]?.[g] || 0))) return;
    busy = true;
    try {
      const {db,sdk} = cloud;
      const ref = sdk.doc(db, "profiles", account, "saves", "playtime-v1." + device);
      const synced = await sdk.runTransaction(db, async tx => {
        const snap = await tx.get(ref);
        let remote = {};
        try { if (snap.exists()) remote = JSON.parse(snap.data().value); } catch {}
        const value = merge(remote, local);
        tx.set(ref, {value: JSON.stringify(value), updatedAt: sdk.serverTimestamp()});
        return value;
      });
      const latest = read(remoteKey(account), {});
      write(remoteKey(account), {...latest, [device]: merge(latest?.[device], synced)});
      refresh();
    } catch (error) { console.debug("Playtime sync will retry.", error?.code || error); }
    finally { busy = false; }
  };
  const changeAccount = user => {
    const next = user && !user.isAnonymous ? user.uid : "";
    flush();
    if (owner !== next && next && !owner) {
      const guest = clean(read(key(""), {}));
      const local = merge(read(key(next), {}), read(remoteKey(next), {})?.[device]);
      for (const [g,n] of Object.entries(guest)) local[g] = (local[g] || 0) + n;
      write(key(next), local); write(key(""), {});
    }
    owner = uid = next;
    write("owner", owner);
    unsubscribe?.(); unsubscribe = null;
    if (next && cloud) {
      const {db,sdk} = cloud;
      const ref = sdk.collection(db, "profiles", next, "saves");
      const query = sdk.query(ref, sdk.orderBy(sdk.documentId()), sdk.startAt("playtime-v1."), sdk.endAt("playtime-v1.\uf8ff"));
      unsubscribe = sdk.onSnapshot(query, snap => {
        if (uid !== next) return;
        const peers = read(remoteKey(next), {});
        for (const doc of snap.docs) {
          const id = doc.id.slice("playtime-v1.".length);
          try { peers[id] = merge(peers[id], JSON.parse(doc.data().value)); } catch {}
        }
        write(remoteKey(next), peers); refresh(); void save();
      }, () => {});
      void save();
    }
    refresh();
  };
  const connect = async () => {
    if (cloud || navigator.onLine === false) return;
    try {
      const [appSdk, authSdk, sdk] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js"),
        import("https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js")
      ]);
      if (cloud) return;
      const app = appSdk.getApps().find(a => a.name === "[DEFAULT]") || appSdk.initializeApp({
        apiKey: "AIzaSyChsDKOZclM1DpQFaR8YQyS38y4uqK9Blc",
        authDomain: "rod-space-rooms-2026.firebaseapp.com",
        projectId: "rod-space-rooms-2026",
        storageBucket: "rod-space-rooms-2026.firebasestorage.app",
        messagingSenderId: "483176602236",
        appId: "1:483176602236:web:e815f4cd8c6befe69c47f9"
      });
      const auth = authSdk.getAuth(app);
      await auth.authStateReady?.();
      if (cloud) return;
      cloud = {db:sdk.getFirestore(app), sdk};
      authSdk.onAuthStateChanged(auth, changeAccount);
    } catch (error) { console.debug("Playtime is stored locally.", error?.code || error); }
  };
  window.RodSpacePlaytime = {format, totals, refresh};
  if (!isGame) {
    const style = document.createElement("style");
    style.textContent = ".rs-shelf-art-wrap,.rs-library-icon,.rs-game-detail-art,[data-rod-game]{position:relative}.rs-playtime{position:absolute;right:6px;bottom:6px;z-index:3;pointer-events:none;white-space:nowrap;padding:2px 5px;border-radius:4px;background:rgba(8,12,20,.78);color:#e5e7eb;font:500 10px/1.3 system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:0;text-shadow:none}.rs-project-title-row>.rs-playtime{position:static;flex:none;padding:2px 5px;border:1px solid #334155;border-radius:999px;background:#0d1117;color:#cbd5e1}.rs-library-icon .rs-playtime{font-size:9px;right:2px;bottom:2px}.rs-feature-visual>.rs-playtime{display:block;width:auto;height:auto;right:12px;bottom:12px;font:500 10px/1.3 system-ui,sans-serif;filter:none;animation:none;transform:none}";
    document.head.append(style);
    let queued = false;
    const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; refresh(); }); } };
    new MutationObserver(schedule).observe(document.body, {subtree:true, childList:true, attributes:true, attributeFilter:["data-game"]});
    window.addEventListener("storage", event => { if (event.key?.startsWith(prefix)) { owner = read("owner", "") || ""; schedule(); } });
    refresh();
  } else {
    document.addEventListener("visibilitychange", updateActivity);
    window.addEventListener("focus", updateActivity);
    window.addEventListener("blur", () => { flush(); active = false; void save(); });
    window.addEventListener("pagehide", () => { flush(); active = false; void save(); });
    window.addEventListener("pageshow", updateActivity);
    updateActivity();
    setInterval(() => { updateActivity(); flush(); }, 5000);
  }
  window.addEventListener("online", () => { void connect(); void save(); });
  setInterval(() => { if (!cloud) void connect(); else void save(); }, 30000);
  void connect();
})();

