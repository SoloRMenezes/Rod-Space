# Relic Rush Boss Lives Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every Relic Rush boss three full-health lives, cumulatively unlock three attacks, and increase boss damage by 35%.

**Architecture:** Keep `relic_rush.jsx` as the source of truth. Add small pure phase helpers near the roster, use them in the existing update/damage flow, render phase progress in the existing boss HUD, and rebuild `relic_rush.js` with the project Babel script.

**Tech Stack:** React JSX compiled by the checked-in Babel bundle; vanilla CSS; Node.js assertion tests.

**Spec:** `docs/superpowers/specs/2026-12-09-relic-rush-boss-lives.md`

## Global Constraints

- Every regular and frontier guardian boss has exactly three full health lives.
- The first, second, and third attacks unlock on lives one, two, and three respectively; unlocked attacks accumulate.
- Boss attacks receive a 1.35 multiplier for ranged, hazard, and contact damage before the existing late-game caps.
- Defeat rewards trigger only after the third life.
- Preserve unrelated existing checkout changes.

## Review Focus

- Exact life-to-attack progression, including resetting health and retaining unlocked attacks: test all three lives.
- Final defeat and rewards occur only after life three: test the phase-advance helper's exhausted state and inspect the call site.
- Expansion guardians receive three supported, distinct attacks: test their attack lists and brood support.
- Boss damage multiplier does not alter regular enemies: test the helper and inspect shared damage call sites.
- HUD reports current lives and phase changes: verify DOM IDs and generated bundle contain the accessible status.

---

### Task 1: Boss phase behavior

**Files:**
- Modify: `relic_rush.jsx`
- Create: `tests/relic-boss-lives.cjs`
- Modify: `relic_rush.js` via build script

**Interfaces:**
- Add `bossAttacksForLife(boss, lives)` returning the unlocked attack modes in order.
- Add `advanceBossLife(boss)` returning `true` when another life starts, resetting health and attack timers; return `false` on the final life.
- Add a boss-only damage multiplier of `1.35` in `enemyAttackDamage`.

- [x] Write failing tests for three distinct attacks across three lives, the health reset and timer reset, final-life exhaustion, guardian attack support, and 1.35 boss versus 1.0 normal damage scaling.
- [x] Run `node tests/relic-boss-lives.cjs` and confirm failures identify the missing behavior.
- [x] Implement attack assignment, phase advancement, guardian pattern reuse, stacked attacks, and boss-only damage scaling in `relic_rush.jsx`.
- [x] Rebuild with `node scripts/build-relic-rush.js`.
- [x] Run the new test plus `node tests/relic-milestones.cjs`.

### Task 2: Boss HUD and synchronized builds

**Files:**
- Modify: `relic_rush.jsx`, `relic_rush.css`, `relic_rush.html`, `index.html`
- Regenerate: `relic_rush.js`, `offline-catalog.js`, `sw.js`
- Copy to installed app: corresponding Relic Rush files and `index.html`

- [x] Show the active life out of three and three compact life segments in the existing boss status area; announce each newly unlocked attack when a life begins.
- [x] Rebuild `relic_rush.js` and run the focused and existing milestone tests.
- [x] Update the Relic Rush catalog `updatedAt` in website and installed app to the actual completion time in UTC.
- [x] Regenerate offline asset hashes, smoke-check the website and installed app copies, then publish the tested website changes while preserving pre-existing dirty changes.

### Task 3: Enemy roster and late-game pressure

- [x] Keep normal, shooter, and creeper archetypes available; unlock Bombardier, Disruptor, and Juggernaut by levels 26, 30, and 38; remove Elite, Bulwark, and Stalker from ordinary spawns.
- [x] Increase post-30 spawn frequency/cap and damage without changing the existing enemy health curve.
- [x] Make Phoenix Matrix a one-pick-per-run upgrade, including after its revive is consumed.
- [x] Add failing tests for the six-type roster, unlocks, difficulty ramp, and one-pick Phoenix behavior.

### Task 4: Boss round lock, minions, and elemental attacks

- [x] Retain the current enemy wave when a boss spawns; stop round advancement and regular spawns until the boss, retained enemies, and boss minions are cleared.
- [x] Have bosses summon killable seeker minions on later lives and add an elemental screen-sized arena wall attack.
- [x] Make telegraphed circles visibly explode and leave themed damaging ground; split red impacts into small blasts while preserving orange single impacts.
- [x] Add focused tests, rebuild the browser bundle, smoke-check the game, and update both website/app catalog timestamps and offline caches.

### Task 5: Menu cleanup and progress reset

- [x] Keep the arena preview and equipped world while removing duplicate menu copy, stats, and the second loadout control.
- [x] Reduce shop repetition and hide the expansion offer after purchase.
- [x] Replace native confirmation with an accessible reset dialog that reports unavailable saves and supports Escape/focus trapping.
- [x] Verify reset in isolated browser storage on website and installed app builds; test save reducer resets progress.
