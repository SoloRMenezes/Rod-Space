# Cape Fighter — 海岬空战 (rebuild)

A rebuild of the browser air-combat game at `cape-fighter.ziyu091021.workers.dev`:
hangar lobby, 18-tier aircraft handbook, and a shared multiplayer airspace.

## Requirements

Node.js 18 or newer. Nothing else.

## Run it

```sh
npm install
npm start
```

Then open <http://localhost:3000>.

The server both serves the game files and runs the airspace simulation, so
single-player practice and the shared multiplayer room work in the same process.

Rod Space's website and Mac app keep local copies of the game client and connect
to the same Render service for multiplayer. The free service can sleep after
15 minutes with no incoming traffic; the first connection after that can take
about a minute to wake it. A server restart resets current matches and their
round clock.

## Modes

Press **Join** and pick a mode. The whole screen dims and six cards appear.

| Mode | Field | Scoring |
| --- | --- | --- |
| Eliminations | 24 aircraft, free-for-all | Most kills; your tier rises as you score |
| 1v1 duel | 1 vs 1 | Two seats total; a bot holds the other side |
| 2v2 duo | 2 vs 2 | Team score, no friendly fire |
| 10v10 teams | 10 vs 10 | Team score, bots fill empty seats |
| 20v20 battle | 20 vs 20 | Team score, bots fill empty seats |
| FFA | 24 aircraft | Everyone on tier 1, kills only |

Practice and Open flight still run entirely in the browser. Every other mode
needs the bundled server, which also runs all six airspaces itself.

### Rounds

A round is 20 minutes, then everybody returns to tier 1. A 1-minute window
opens at that point and anyone can join; after it closes the airspace is locked
to the pilots already flying until the next round ends. All six modes share one
clock, so they reset together.

For a quicker local test, start with a shortened cycle:

```sh
CAPE_ROUND_MINUTES=2 CAPE_JOIN_SECONDS=60 npm start
```

### Kill credit

If you damage another aircraft — player or bot — you keep the claim for one
minute. If it crashes, collides, explodes or its pilot leaves the game inside
that window, you get the kill and the score. The most recent attacker is the one
credited, and a teammate never steals a kill from you.

## Layout

```
server/server.mjs   static files + WebSocket airspace
public/             the game (index.html, ui.css, modules, vendor three.js)
public/models/      aircraft models, silhouettes, handbook images
```

## Controls

| Action | Mouse / trackpad | Keyboard |
| --- | --- | --- |
| Turn left / right | steer the on-screen stick | `A` / `D` |
| Pitch up / down | steer the on-screen stick | `W` / `S` |
| Speed up / down | — | `E` / `Q` |
| Roll a full circle | — | `Z` / `X` |
| Fire | left click | `Space` |

Arrow keys mirror `A`/`D` and `W`/`S`. Switch between mouse and trackpad
steering under Flight Settings in the manual. Hold `Q` or `E` to change speed;
release to hold the current setting.

Turning is proportional: a light touch banks gently and turns wide, pushing
further banks up to about 66° and turns tighter. The aircraft's tilt always
matches how hard it is turning. `Z`/`X` rolls one clean revolution and returns
to the bank you started from; light aircraft roll faster than heavy ones.

## Notes on the rebuild

- The key mapping lives in `public/controls.mjs` and the roll maneuver in
  `public/roll.mjs`, both covered by `node --test .test/*.test.mjs` (no browser
  needed).
- The 18 aircraft models were recompressed from 79 MB to 12 MB by resizing
  their embedded textures to 1024px. Geometry is untouched.
- Text assets are served brotli/gzip compressed; the 3D engine transfers as
  ~148 KB instead of 670 KB.
- `public/models/player-18-flat/` was dropped (a 135 MB alternate tier-18
  mesh); tier 18 loads its standard model instead.
- Languages: 简体中文, English and Português (Brasil). A prompt asks on the first
  visit and the choice is remembered per browser; it can be changed any time via
  the selector in the top-left of the aircraft handbook.
- Both translations are keyed by the original Chinese source string
  (`public/language.mjs`, `public/language-pt.mjs`), so either can be updated
  without touching the markup.
- Game rules live in plain modules with no DOM dependency
  (`public/modes.mjs`, `public/rounds.mjs`, `public/sim.mjs`) because the server
  imports them directly. There is one simulation, not a client one and a server
  one.
- A test suite runs without a browser: `npm test`. It writes a report to
  `test-results/junit.xml`.

## Assets

Aircraft models, handbook renders and cover art are the original site's
assets, mirrored here for the rebuild.
