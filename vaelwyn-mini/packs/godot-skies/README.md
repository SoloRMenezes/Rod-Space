# Godot Skies by Binbun

Original free source downloaded from https://binbun3d.itch.io/godot-skies (CC0).
The untouched Godot shader and NoiseTexture2D resources are in `source/`.
The PNGs in `textures/` were exported from those resources using Godot 4.5.
No replacement noise was generated in JavaScript.

The Three.js port in `src/sky.js` follows the source shader. Its unassigned
samplers are bound to cloud resources 01 and 02, and night resources 04 and 03.
The free download does not include the separate paid full presets.
To reproduce the export, copy `source/` to a Godot project as `SourceCode/`,
copy `export.gd` into that project, then run
`Godot --headless --path <project> --script export.gd`.
