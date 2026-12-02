# Cape Fighter in Rod Space

## Intent

Add the playable Cape Fighter project to the Rod Space website and installed
Mac app. Website visitors and app users must enter the same multiplayer
airspaces and see the same next-match countdown.

## Goals

- Keep the game client in Rod Space's static site and bundled Mac app, preserving
  local solo practice and the app's local navigation.
- Run one authoritative Node/WebSocket server on Render Free for both clients.
- Show a friendly-match countdown in the game-mode chooser before a player joins.
- Restrict browser status requests and WebSocket upgrades to the Rod Space site,
  the Mac app's local origins, the local development server, and the hosted game.
- Add one discoverable Cape Fighter entry to each Rod Space launcher.

## Non-goals

- Change the friend's original live site or its Cloudflare account.
- Port the backend to Cloudflare Workers or Firebase.
- Add user accounts, saved rankings, or an offline multiplayer simulation.

## Approaches considered

1. **Render Free Node/WebSocket service — selected.** The current game already
   uses Node and `ws`, and its single process owns every mode's simulation and
   shared `RoundClock`. Rod Space's static website and local Mac app can keep
   their own client copies while connecting to this one backend. The free host
   may sleep after 15 minutes without inbound traffic and can take about a
   minute to wake; server restarts reset in-memory round timing and players.
2. **Cloudflare Worker with Durable Objects.** This would fit the previously
   discussed provider, but the current Node HTTP server and 20 Hz simulation
   would need a substantial runtime rewrite and different persistence/lifecycle
   handling.
3. **Keep the server on the Mac.** This avoids hosted compute changes, but
   friends cannot reliably connect when the Mac sleeps, changes networks, or is
   offline, so it does not meet the shared-service goal.

## Architecture

Copy the current game's `public/` client, server files, package metadata and
tests into a `cape-fighter/` folder in the Rod Space repository. The website and
Mac app load `cape-fighter/public/index.html` from their existing static roots.
Both clients resolve status and WebSocket requests to the same Render service;
the local `localhost:3000` development copy continues to use its own server.
The Node service serves the same static client at its root, reports a health
status at `/api/status`, and accepts WebSockets at `/api/airspace`.

The backend sends CORS headers only to the Rod Space website and the enumerated
local app/development origins. WebSocket handshakes with browser `Origin`
headers use the same allowlist. Requests with no `Origin` remain available for
health checks and command-line diagnostics.

## Constraints and risks

- The Rod Space site is static GitHub Pages; it cannot itself host the
  authoritative Node process.
- The Mac app is a local WebView serving a bundled copy. Its game link must stay
  relative to that local origin so the game opens inside the app.
- Render Free can cold-start and restart; current game state is intentionally
  in memory and will reset on a service restart. Do not promise persistent
  matches or uninterrupted always-on hosting.
- The Render service name must be confirmed before baking its HTTPS origin into
  the static client configuration.
- Exclude `node_modules`, test output, and transient build files when copying
  the game into Rod Space.

## Acceptance criteria

- A Cape Fighter catalog card opens the game inside the website and Mac app.
- Both clients' status and WebSocket URLs point to one Render origin.
- Solo practice works from each bundled/site copy; two separate clients join the
  same public server and observe shared players/mode state.
- Closed rounds show when the next friend match opens for joining; during the
  join window the chooser shows when the match begins.
- The Render health endpoint, the static website page, and the bundled Mac app
  are reachable after deployment/update.
