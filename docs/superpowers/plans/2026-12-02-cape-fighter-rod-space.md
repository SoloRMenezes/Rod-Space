# Cape Fighter in Rod Space implementation plan

## Goal

Add the current Cape Fighter client to the Rod Space site and installed Mac app, with both connecting to one Render Free Node/WebSocket server.

## Steps

1. Copy the app's public client, Node server, package metadata and automated tests into `cape-fighter/` in Rod Space.
2. Add and test a shared backend URL resolver and server Origin checks for the site, app and local development.
3. Add a Cape Fighter card to the Rod Space catalog and a Render Blueprint for the Node/WebSocket service.
4. Run Cape Fighter tests and focused Rod Space checks; inspect the full diff and ensure no generated/private files were copied.
5. Publish the verified source to the Rod Space GitHub Pages branch, configure/deploy Render, and verify the status endpoint and shared WebSocket server.
6. Copy the verified Rod Space files into the installed Mac app resources and verify the app bundle signature and local game page.

## Acceptance checks

- Site and app load the game from their own static copy.
- Both clients use the same hosted `/api/status` and `/api/airspace` endpoints.
- Local development continues to use its own server.
- Allowed origins can read status and join WebSockets; other browser origins are rejected.
- Render health endpoint responds after deployment; static pages and app bundle contain the game.
