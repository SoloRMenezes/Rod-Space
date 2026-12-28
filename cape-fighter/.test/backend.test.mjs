import test from 'node:test';
import assert from 'node:assert/strict';

import {apiUrl} from '../public/backend.mjs';
import {originAllowed} from '../server/origins.mjs';

test('local development talks to its own game server', () => {
  assert.equal(apiUrl('/api/status', 'http://localhost:3000/'), 'http://localhost:3000/api/status');
});

test('Rod Space site and app use the shared Cloudflare Worker', () => {
  const expected = 'https://rod-space-cape-fighter.rodspace.workers.dev/api/status';
  assert.equal(apiUrl('/api/status', 'https://solormenezes.github.io/Rod-Space/'), expected);
  assert.equal(apiUrl('/api/status', 'http://127.0.0.1:47322/'), expected);
});

test('game WebSocket URL is derived from the same API host', () => {
  assert.equal(apiUrl('/api/airspace', 'https://solormenezes.github.io/Rod-Space/'), 'https://rod-space-cape-fighter.rodspace.workers.dev/api/airspace');
});

test('server accepts only known browser origins and originless health checks', () => {
  assert.equal(originAllowed(undefined), true);
  assert.equal(originAllowed('https://solormenezes.github.io'), true);
  assert.equal(originAllowed('http://127.0.0.1:47322'), true);
  assert.equal(originAllowed('http://localhost:3000'), true);
  assert.equal(originAllowed('https://attacker.example'), false);
});
