# Small Magic study assets

- `young-wizard.glb` — exported from Ara 3D Gen as a rigged, animated GLB (idle, walk, run). Fictional build: teen, mixed heritage, long dark hair, purple and gold clergy robe. Ara 3D Gen describes its characters as CC0: https://ara3dgen.com/ and https://ara3dgen.com/docs/exporting/.
- `three-addons/` — Three.js r185 GLTFLoader, BufferGeometryUtils and SkeletonUtils, from https://github.com/mrdoob/three.js/tree/r185/examples/jsm. MIT license: https://github.com/mrdoob/three.js/blob/r185/LICENSE.
- `ara-forest-trail.glb` — Ara 3D Gen’s `forest-trail` set, generated from their open-source `src/venues/forest.ts` / MIT licensed 3d-gen repo. Edited for this duel: removed far perimeter woodland, hills, the sign junction and giant base plane; retained the woodland around the trail, brook, footbridge, clearing and undergrowth. Source: https://github.com/olatunde85/3d-gen/blob/main/src/venues/forest.ts and https://github.com/olatunde85/3d-gen/blob/main/LICENSE.

- `athletic-man.glb` — previous user-provided playable character model; retained as a fallback.
- `witch.glb` — Ara 3D Gen CLI 0.28.0 export of the user’s Witch character recipe. It uses Ara’s current long-hair and full-beard IDs, a white tint so the recipe’s purple-and-gold clergy robe colors remain visible, and Idle, Walk and Run animations. Exported at low detail for a smaller game download (15.9 MB). The original recipe in Downloads was not changed.

- `witch.glb` — exported from the user’s `witch.ara-character.json` with Ara 3D Gen CLI 0.28.0. Export includes Idle, Walk and Run animations. The saved recipe uses some IDs unsupported by this CLI version, so unsupported cosmetic keys were omitted in a temporary export copy; the original recipe was not changed.
