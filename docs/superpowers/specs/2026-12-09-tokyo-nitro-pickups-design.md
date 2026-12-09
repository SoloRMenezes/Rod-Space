# Tokyo Drifter Nitro Pickups

## Intent

Make the nitro pickup read as a designed 3D canister instead of a low-sided primitive, and stop pickups from bunching together across Tokyo, Bayside, and Training.

## Goals

- Keep the existing cyan and white pickup palette and arcade readability.
- Build the bottle procedurally with the project's existing Three.js primitives and shared geometry/materials; add no external model or texture dependency.
- Use a rounded, tapered pressure-canister body with a distinct neck, collar/cap, and a visible N₂O label detail.
- Guarantee at least 140 world units between pickup centers within the same map, including authored Bayside placements and the dense Training grid/ring.
- Preserve pickup behavior, refill value, trigger radius, map selection, and offline packaging.

## Non-goals

- Change nitro balance or the pickup interaction.
- Add imported assets, new dependencies, or a new visual style.

## Approaches

- **Richer procedural canister (selected):** reuse Three.js geometry to add a defined body profile and a few reusable details, then apply one same-map spacing filter to every placement source. This improves the silhouette without adding downloadable assets.
- **Light detail only:** keep the cylinder body and add rings/labels. This is cheaper but leaves the blocky bottle silhouette shown in the screenshots.

The selected approach follows the user's choice of a richer procedural bottle and a 140-unit minimum.

## Implementation calls

- Shared geometries/materials keep the added detail lightweight.
- Stable filtering preserves authored positions where possible and rejects positions too close to an already accepted pickup on that map.
- If this reduces a map's pickup count, spacing takes priority over keeping every existing position.

## Approval

Approved by the user for implementation.
