import test from 'node:test';
import assert from 'node:assert/strict';
import { MultiplayerRooms } from '../cloudflare/worker.mjs';

test('multiplayer room scaffold rejects non WebSocket requests', async () => {
  const room = new MultiplayerRooms({});
  const response = await room.fetch(new Request('https://worker.test/api/multiplayer?game=nicos-nextbots&room=test'));
  assert.equal(response.status, 426);
});

test('multiplayer room scaffold accepts only supported game and room identifiers', async () => {
  const room = new MultiplayerRooms({});
  const response = await room.fetch(new Request('https://worker.test/api/multiplayer?game=unknown&room=test', {
    headers: { Upgrade: 'websocket', Origin: 'https://solormenezes.github.io' },
  }));
  assert.equal(response.status, 400);
});

test('multiplayer room scaffold rejects unapproved browser origins', async () => {
  const room = new MultiplayerRooms({});
  const response = await room.fetch(new Request('https://worker.test/api/multiplayer?game=nicos-nextbots&room=test', {
    headers: { Upgrade: 'websocket', Origin: 'https://example.com' },
  }));
  assert.equal(response.status, 403);
});
