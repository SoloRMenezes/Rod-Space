# Tokyo Drifter Nitro Pickups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Tokyo Drifter's blocky nitro pickups with a more readable procedural canister and guarantee 140 world units between pickups on each map.

**Architecture:** Keep the existing Three.js pickup flow and pickup trigger/ring. Build a reusable low-poly canister from shared geometry and materials, then pass Tokyo, Bayside, and Training positions through one deterministic same-map spacing filter before meshes are created.

**Tech Stack:** Existing Three.js module in `3d_drift_racer.js`; existing offline catalog generation scripts for the website and installed Mac app.

**Spec:** `docs/superpowers/specs/2026-12-09-tokyo-nitro-pickups-design.md`

## Global Constraints

- Preserve the current cyan/white arcade style.
- Keep pickup behavior, refill value, trigger radius, map selection, and offline packaging.
- Keep at least 140 world units between pickup centers within the same map.
- Add no external model, texture, or dependency.

## Review Focus

- **Training's 56-unit grid and outer ring:** the final accepted positions must be at least 140 units apart; inspect the shared filter and resulting counts.
- **Bayside's authored rows and perimeter pickups:** use the same filter as generated Tokyo positions; verify no map skips filtering.
- **Pickup visibility and readability:** inspect the procedural body profile, cap, collar, label, and existing ground ring together.
- **Boost interaction:** preserve collectible ids/type, collision radius, and refill logic.
- **Offline refresh:** regenerated website and app manifests must include the updated game source and all local map modules with matching hashes.

---

### Task 1: Improve pickup geometry and spacing

**Files:**
- Modify: `3d_drift_racer.js` (`createNitroBottle`, city/training/Bayside position merge)

**Interfaces:**
- Consumes: `bayside.bottles`, existing `collectMats`, and current pickup construction.
- Produces: a shared-map-filtered pickup list and the existing `createNitroBottle()` group; no public API changes.

- [x] Replace the 12-sided straight cylinder stack with a shared rounded/tapered canister profile and a few reusable cap, collar, and N₂O label details; retain cyan/white materials and current pickup scale.
- [x] Add a deterministic same-map spacing filter with an exact 140-unit minimum and apply it once to all Tokyo, Training, and Bayside position sources before collectible creation.
- [x] Keep existing collectible ids, map tags, visibility, ring geometry, pickup radius, and refill behavior unchanged.
- [x] Run module syntax validation and manually inspect the spacing path and generated per-map counts for a non-empty result.
- [x] Commit Task 1 as `Improve Tokyo Drifter nitro pickups`.

### Task 2: Package the update for both platforms

**Files:**
- Copy: `3d_drift_racer.js` into `/Applications/Rod Space/Rod Space.app/Contents/Resources/rod-space/`
- Modify/build: website and app `offline-catalog.js` and `sw.js`
- Verify: website and app Tokyo Drifter manifest entries

**Interfaces:**
- Consumes: Task 1's updated game source.
- Produces: matching game files on the website and Mac app, each with a valid offline manifest.

- [ ] Rebuild each platform's offline catalog from its own catalog and local files.
- [ ] Confirm the Tokyo Drifter entry includes all map modules and every recorded size/SHA-256 matches its packaged file.
- [ ] Run JavaScript syntax and whitespace checks, commit/push the website update, and verify the live game source and map module return successfully.

