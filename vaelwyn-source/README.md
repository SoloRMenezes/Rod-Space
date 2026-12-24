# Vaelwyn Mini

A small browser RPG prototype inspired by The Roads of Vaelwyn.

## Play on Mac

Open `Play Vaelwyn Mini.command`. Keep its Terminal window open while playing.
Alternatively, run `npm install` followed by `npm run dev` and open the local address printed by Vite.

## Admin commands

Press `-` during gameplay to open the admin panel. Press `-` or Escape to close it. Flight uses WASD, Space to rise and Shift to descend at the configured speed. C remains a spell.

Commands include `/fly`, `/speed 22`, `/time day`, `/time 18.5`, `/freeze`, `/spawn goblin 3`, `/clear` and `/heal`. Clear removes only admin-spawned entities. Time accepts hours from 0 to 24 and the presets sunrise, day, sunset and night.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| Mouse drag | Look around |
| Ctrl | Toggle mouse lock in third person |
| Tap Shift | Dash in the movement direction, or forward when standing still |
| Hold Shift | Dash, then run |
| Hold Space | Jump repeatedly |
| Z | Pulse deals 25 damage and pushes nearby skellys |
| X | Heal 30 health |
| C | Blink up to 15 metres in the direction you are looking, including up and down |
| V | Barrier absorbs one hit for up to 8 seconds |
| B | Lantern lights the area for 25 seconds |
| Scroll / I / O | Zoom in and out, reaching first person at minimum zoom |
| F | Toggle first and third person |
| E | Open or close inventory |
| Left-click | Attack or cast the selected spell |
| Right-click | Interact with entrances, chests, NPCs and supply caches |
| Mobile tap | Attack or cast the selected spell |
| Mobile hold (0.4 seconds) | Interact; dragging looks around and pinching zooms |
| G | Open or close the grimoire and view spells, keys and mana costs |
| 1–9 | Select a hotbar slot |
| Q | Drop one item from the selected slot |
| Click / drag | Move items in the inventory |
| Shift-click | Equip or transfer an item |
| Escape | Pause or resume |

If mouse capture is unavailable, hold the left mouse button while moving to look.
Journey position and resources are saved in the browser's local storage.
Equipment and dropped items are saved too. Walk away from a dropped item and return to pick it up. Drag the character preview to rotate it. Crafting is reserved in the interface for a later update.

The pause menu includes Resume, Settings and Quit to Menu. Settings save locally and cover mouse sensitivity, field of view, shadows, inverted Y and language. Languages include English, European Portuguese, Japanese with kanji, and kana-only Japanese.

## Current scope

Hollowmere sits inside a snowy mountain ring. Four roads lead north, south, east and west through mountain passes. The ward reaches beyond the ridge. Skellys spawn at night in forest packs of 4–10 outside it, pursue nearby travellers and dissolve if they cross into it. Ward dissolves grant no XP or loot. The pulse pushes and briefly stuns nearby skellys. They avoid the ward, wait at its edge for up to a minute, then patrol again. Third-person Blink targets the terrain under the cursor, or the centre reticle when mouse lock is active.

A full day and night lasts 20 minutes of active play. Existing skellys can remain after dawn. First person automatically locks the mouse. If the browser blocks the request, click the lock prompt. Escape pauses and releases the mouse.

The two images in `references/later` are saved for future ideas and are not part of this design.

## Assets

KayKit models by Kay Lousberg, under CC0 1.0.

- [Medieval Hexagon Pack](https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0)
- [Adventurers](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0)
- [KayKit skeleton models](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0)
- [Forest Nature Pack](https://kaylousberg.itch.io/kaykit-forest) supplies the forest trees, rocks, bushes and grass.
- [Spooktober](https://kaylousberg.itch.io/kaykit-spooktober) supplies the rigid Jack and Witch heads used with the animated Mage body.

License files are included in `public/assets`.

## Character catalogue

The character studio separates persona appearance from class clothing. Choose character type, hair, facial hair, eyebrows, skin colour and hair colour in Character. Skelly faces also have bone and eye colours. Classes and their skins remain independently selectable. Animation choices can be saved for each gameplay state.

The preview animation selector uses the free KayKit Character Animations 1.1 medium-rig clips. The complete free medium and large GLB sets are stored in `public/assets/animations/kaykit`. Large-rig clips are retained for future large characters.

Legacy Dungeon head parts are used as rigid attachments to the current KayKit character rig. They inherit the class body's head movement. Legacy source licences are in the corresponding asset folders.

The character collection's Mystery Monthly Series 4, 5 and 6 are paid packs. Their characters are not included. Jack and Witch are adaptations of the already available Spooktober models.

Sources
- https://kaylousberg.itch.io/kaykit-character-animations
- https://kaylousberg.itch.io/kaykit-dungeon
- https://kaylousberg.itch.io/kaykit-spooktober

## Sky credits

The sky uses the [Godot Skies by Binbun](https://binbun3d.itch.io/godot-skies) CC0 source shader ported to Three.js. Original Godot resources and Godot-exported noise textures are bundled in `public/packs/godot-skies/`. The free source does not include the paid full presets.
