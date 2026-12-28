# Rod Space maintenance instructions

- Whenever a game is edited, update its `updatedAt` in the game catalog on both the website and Mac app to the actual completion time in UTC (ISO 8601). Ensure it is the newest update so far and appears first in Recently Launched/Newest sorting.
- When a change is finished and tested, publish it to both the installed Mac app and the GitHub Pages website without asking for separate publishing approval. Respect platform-exclusive games and preserve platform-specific functionality.
- Verify both published builds and report any failed or pending deployment. Do not claim completion until verified.

## Model and asset storage

Before adding a model or asset, check for an existing GitHub copy and record its source, licence and attribution. Store game-ready redistributable assets under assets/ and source files under asset-sources/. Preserve licence files and credits. Do not publish standalone assets where the licence only permits incorporation into a game.

For Mac loading, update the verified path mapping and pinned commit in scripts/rod-model-loader.js, then copy it to the app resources as rod-model-loader.js. Keep the local model fallback for offline play and verify online and offline loading. GitHub Pages already serves the website's committed assets. Update the mapping whenever a model changes.
