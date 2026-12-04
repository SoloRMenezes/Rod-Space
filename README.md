# Rod Space

Rod Space is a personal web playground for games, experiments, and interactive projects built with HTML, CSS, and JavaScript.

This repository hosts:
- Mini-games and party games
- Creative coding experiments
- UI/UX ideas and prototypes
- Random fun projects that don’t fit anywhere else

## Live Projects
Most projects are meant to be run directly in the browser.
Open the HTML files locally or via GitHub Pages.

## Tech Stack
- HTML
- CSS (including Tailwind where useful)
- JavaScript (vanilla)

No frameworks unless needed.

## Purpose
Rod Space is a sandbox:
- Experiment freely
- Break things
- Learn by building
- Ship fun ideas fast

## Contributing
Not actively looking for contributors right now, but suggestions and feedback are welcome via Discussions.

## License
MIT License# Rod-Space

## Arcade games (December 2026)
Launch games directly from the Rod Space home catalog or **Party Space**; the plain `arcade.html` route returns home. Single-player games: Fast Typing, 2048, Daily Wordle, Minesweeper, Snake Arena (computer-controlled bots), Turn-Based Combat. Local one-device games: Pong, Heads Up, UNO-style Cards, Snakes & Ladders. Cape Fighter is a browser flight game with public multiplayer.

Most games use plain HTML/CSS/JavaScript and store records and preferences locally in the browser (not a global leaderboard). Cape Fighter is bundled under `cape-fighter/` and uses one Cloudflare Worker with Durable Objects for multiplayer from both the website and Mac app. A server restart resets current matches. Wordle uses a deterministic five-letter word tied to the visitor's **local calendar date**; its day number counts down to December 31 (day 0), and the yearly sequence changes on January 1. Other local multiplayer games share one device.

### Run and test
```sh
python3 -m http.server 8000
# Open http://localhost:8000
node tests/arcade.cjs
node --test tests/*.cjs
```

### Mac app
The native macOS application serves a bundled copy of this directory from `Rod Space.app/Contents/Resources/rod-space/`. When publishing new web content, synchronise the updated files into that bundle too. macOS-specific input handling is provided by the existing launcher; adding these web games does not require a new native executable. Restart or reload the app to see new files.

### Site publication and offline mode
The website is published with GitHub Pages from the `main` branch and repository root. Push website changes to `main` to publish them at https://solormenezes.github.io/Rod-Space/. Firebase is used for multiplayer services, not website hosting. Run `python3 scripts/build-offline-catalog.py` after changes to downloadable game assets; it recalculates verified download hashes and updates the service-worker shell version. The arcade shell is pre-cached for offline use. The native app uses a separate bundled copy; synchronise changed files there and reload the app after publishing.

The site has Open Graph and description metadata, a robots.txt file, keyboard controls and accessible labels. Optional analytics would require a configured service and user-consent decisions; none is enabled.

### Full-screen game layouts
Each game uses a dedicated immersive visual theme, in-game menu and restart controls. Solo games appear on Rod Space. All games with a local multiplayer mode, including Pong, are listed under Party Space. The arcade landing page and sidebar have been removed. Catalog descriptions are limited to three words.
