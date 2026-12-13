/* Account-scoped Orbit Boss progression with queued, transactional saves. */
(() => {
  "use strict";
  const clone = value => JSON.parse(JSON.stringify(value));
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const int = (value, min = 0, max = 1e9) => Number.isFinite(Number(value)) ? Math.max(min, Math.min(max, Math.floor(Number(value)))) : min;

  function normalize(value, config) {
    const raw = value || {}, upgrades = {};
    for (const item of config.upgrades) upgrades[item.id] = int(raw.upgrades?.[item.id], 0, item.cap);
    const owned = config.ships.filter(ship => ship.cost === 0 || raw.owned?.includes(ship.id)).map(ship => ship.id);
    const ownedPaints = config.paints.map((_, index) => index).filter(index => index === 0 || raw.ownedPaints?.includes(index));
    const bestLevels = {};
    for (let id = 1; id <= config.bossCount; id++) bestLevels[id] = int(raw.bestLevels?.[id], 0, 10000);
    return {
      salvage: int(raw.salvage), owned, ship: owned.includes(raw.ship) ? raw.ship : "scout",
      upgrades, paint: ownedPaints.includes(raw.paint) ? int(raw.paint, 0, config.paints.length - 1) : 0,
      ownedPaints, bestLevels
    };
  }

  function apply(input, op, config) {
    const state = normalize(clone(input), config);
    if (op.type === "earn") state.salvage = int(state.salvage + int(op.amount), 0, 1e9);
    else if (op.type === "clear") state.bestLevels[op.bossId] = Math.max(state.bestLevels[op.bossId] || 0, int(op.level, 0, 10000));
    else if (op.type === "ship") {
      const ship = config.ships.find(item => item.id === op.id);
      if (ship && (state.owned.includes(ship.id) || (ship.cost === op.cost && state.salvage >= ship.cost))) {
        if (!state.owned.includes(ship.id)) { state.salvage -= ship.cost; state.owned.push(ship.id); }
        state.ship = ship.id;
      }
    } else if (op.type === "paint") {
      const index = int(op.id, 0, config.paints.length - 1), cost = config.paints[index]?.[2];
      if (cost !== undefined && (state.ownedPaints.includes(index) || (cost === op.cost && state.salvage >= cost))) {
        if (!state.ownedPaints.includes(index)) { state.salvage -= cost; state.ownedPaints.push(index); }
        state.paint = index;
      }
    } else if (op.type === "upgrade") {
      const item = config.upgrades.find(entry => entry.id === op.id), level = state.upgrades[op.id] || 0;
      const available = op.id === "escort"
        ? state.upgrades.hull >= level + 1 && state.upgrades.fire >= level + 1
        : op.id !== "hull" || level === 0 || state.upgrades.turn >= level;
      const cost = item && Math.round(item.cost * Math.pow(1.65, level));
      if (item && level < item.cap && available && cost === op.cost && state.salvage >= cost) {
        state.salvage -= cost;
        state.upgrades[op.id] = level + 1;
      }
    }
    return normalize(state, config);
  }

  const parse = snapshot => { try { return snapshot.exists() ? JSON.parse(snapshot.data().value) : null; } catch { return null; } };

  function connect(config, getSeed, notify) {
    const accounts = globalThis.RodSpaceAccounts;
    let active = null, generation = 0, stop = () => {}, unsubscribe = null, timer = 0, retry = 0, busy = false, disposed = false;
    const prefix = uid => `rodspace.orbitBoss.v1.${uid}.`;
    const queue = ctx => Object.keys(localStorage).filter(key => key.startsWith(prefix(ctx.uid) + "op.")).map(key => read(key, null)).filter(Boolean).sort((a, b) => a.time - b.time || a.opId.localeCompare(b.opId));
    function emit(ctx) {
      if (ctx !== active || disposed) return;
      const applied = new Set(ctx.base.applied || []);
      const pending = ctx.uid ? queue(ctx).filter(op => !applied.has(op.opId)) : [];
      let data = normalize(ctx.base.data, config);
      pending.forEach(op => { data = apply(data, op, config); });
      notify({ scope: ctx.scope, ready: ctx.ready, uid: ctx.uid, status: ctx.error ? "Sync pending" : !ctx.ready ? "Connecting…" : pending.length ? "Saving…" : ctx.uid ? "Account save" : "Guest save", data });
    }
    function remember(ctx, remote) {
      if (!remote || remote.rev < ctx.base.rev) return;
      ctx.base = { rev: remote.rev || 0, applied: remote.applied || [], data: normalize(remote.data, config) };
      try { localStorage.setItem(prefix(ctx.uid) + "base", JSON.stringify(ctx.base)); } catch {}
    }
    function schedule(delay = 250) { clearTimeout(timer); timer = setTimeout(flush, delay); }
    async function flush() {
      const ctx = active;
      if (!ctx?.uid || !ctx.backend || !ctx.ready || busy || disposed) return;
      const ops = queue(ctx).filter(op => !(ctx.base.applied || []).includes(op.opId)).slice(0, 20);
      if (!ops.length) return;
      busy = true;
      const { db, dbSdk, auth } = ctx.backend;
      try {
        const result = await dbSdk.runTransaction(db, async transaction => {
          if (auth.currentUser?.uid !== ctx.uid) throw Error("Account changed");
          const saveRef = dbSdk.doc(db, "profiles", ctx.uid, "saves", "orbit-boss.v1");
          const snapshot = await transaction.get(saveRef);
          const receipts = ops.map(op => dbSdk.doc(db, "profiles", ctx.uid, "saves", "orbit-boss.op." + op.opId));
          const seen = await Promise.all(receipts.map(ref => transaction.get(ref)));
          const previous = parse(snapshot) || { data: ctx.seed, rev: 0, applied: [] };
          let data = normalize(previous.data, config), applied = [...(previous.applied || [])], changed = false;
          ops.forEach((op, index) => {
            if (seen[index].exists()) return;
            data = apply(data, op, config); applied.push(op.opId); changed = true;
            transaction.set(receipts[index], { value: "1", updatedAt: dbSdk.serverTimestamp() });
          });
          const next = { data, rev: (previous.rev || 0) + (changed ? 1 : 0), applied: applied.slice(-120) };
          if (changed || !snapshot.exists()) transaction.set(saveRef, { value: JSON.stringify(next), updatedAt: dbSdk.serverTimestamp() });
          return next;
        });
        remember(ctx, result);
        for (const op of ops) localStorage.removeItem(prefix(ctx.uid) + "op." + op.opId);
        ctx.error = false; retry = 0;
      } catch (error) {
        ctx.error = true; retry = Math.min(retry + 1, 6);
        console.warn("Orbit Boss account save pending", error?.code || error?.message);
      } finally {
        busy = false; emit(ctx);
        if (active?.uid && queue(active).length) schedule(ctx.error ? Math.min(30000, 500 * 2 ** retry) : 100);
      }
    }
    async function switchTo(uid) {
      if (disposed || active?.uid === uid && active.ready) { if (active) emit(active); return; }
      stop(); stop = () => {}; clearTimeout(timer);
      const scope = ++generation, cached = uid ? read(prefix(uid) + "base", null) : null;
      const seedData = uid ? null : normalize(getSeed(), config);
      const owner = uid ? localStorage.getItem("rodspace.library-owner") : null;
      const accountSeed = uid && (!owner || owner === uid) ? normalize(getSeed(), config) : normalize({}, config);
      const ctx = { uid, scope, ready: !uid || !!cached, base: cached || { rev: 0, data: seedData || accountSeed, applied: [] }, seed: accountSeed, error: false };
      active = ctx; emit(ctx);
      if (!uid) return;
      try {
        const backend = await accounts.gameSaveBackend();
        if (active !== ctx || disposed) return;
        ctx.backend = backend;
        const { db, dbSdk, auth } = backend, ref = dbSdk.doc(db, "profiles", uid, "saves", "orbit-boss.v1");
        const snapshot = await dbSdk.getDoc(ref);
        if (active !== ctx || disposed || auth.currentUser?.uid !== uid) return;
        const remote = parse(snapshot);
        if (remote) remember(ctx, remote);
        else {
          const initial = { data: ctx.seed, rev: 1, applied: [] };
          await dbSdk.runTransaction(db, async transaction => {
            if (auth.currentUser?.uid !== uid) throw Error("Account changed");
            const latest = await transaction.get(ref);
            if (!latest.exists()) transaction.set(ref, { value: JSON.stringify(initial), updatedAt: dbSdk.serverTimestamp() });
            return latest.exists() ? parse(latest) : initial;
          }).then(value => remember(ctx, value));
        }
        if (active !== ctx || disposed) return;
        ctx.ready = true; emit(ctx);
        stop = dbSdk.onSnapshot(ref, snapshotNow => {
          if (active !== ctx || auth.currentUser?.uid !== uid) return;
          const next = parse(snapshotNow);
          if (next) remember(ctx, next);
          else if (!snapshotNow.metadata.fromCache) ctx.base = { rev: 0, data: ctx.seed, applied: [] };
          ctx.ready = true; ctx.error = false; emit(ctx); schedule(0);
        }, error => { ctx.error = true; emit(ctx); console.warn("Orbit Boss account sync", error?.code || error?.message); });
        schedule(0);
      } catch (error) {
        ctx.error = true;
        if (!cached) { ctx.base = { rev: 0, data: normalize({}, config), applied: [] }; }
        ctx.ready = true; emit(ctx); console.warn("Orbit Boss account save unavailable", error?.code || error?.message);
      }
    }
    unsubscribe = accounts?.onChange(state => {
      if (state.authReady) switchTo(state.user && !state.user.isAnonymous ? state.user.uid : null);
      else if (state.ready) switchTo(null);
    });
    if (!accounts) switchTo(null);
    const onOnline = () => schedule(0), onFocus = () => schedule(0);
    window.addEventListener("online", onOnline); window.addEventListener("focus", onFocus);
    return {
      dispatch(scope, op) {
        const ctx = active;
        if (!ctx || ctx.scope !== scope || !ctx.ready) return false;
        if (!ctx.uid) { ctx.base.data = apply(ctx.base.data, op, config); emit(ctx); return true; }
        const opId = globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
        const entry = { ...op, opId, time: Date.now() };
        try { localStorage.setItem(prefix(ctx.uid) + "op." + opId, JSON.stringify(entry)); }
        catch (error) { ctx.error = true; emit(ctx); return false; }
        emit(ctx); schedule(); return true;
      },
      dispose() { disposed = true; clearTimeout(timer); stop(); unsubscribe?.(); window.removeEventListener("online", onOnline); window.removeEventListener("focus", onFocus); }
    };
  }

  globalThis.OrbitBossSaves = { connect };
})();
