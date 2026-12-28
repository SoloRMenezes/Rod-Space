import test from 'node:test';
import assert from 'node:assert/strict';
import { VaelwynRoomState, validVaelwynAction, verifyFirebaseToken } from '../cloudflare/vaelwyn-room.mjs';

test('Vaelwyn action validation accepts bounded reducer actions and rejects invalid damage', async () => {
  assert.equal(validVaelwynAction({ type: 'enter', entranceId: 'crypt-of-embers' }), true);
  assert.equal(validVaelwynAction({ type: 'unknown', entranceId: 'crypt-of-embers' }), false);
  assert.equal(validVaelwynAction({ type: 'damage', entranceId: 'crypt-of-embers', amount: 51 }), false);
  assert.equal(validVaelwynAction({ type: 'damage', entranceId: 'crypt-of-embers', amount: NaN }), false);
  assert.equal(await verifyFirebaseToken('bad.token.value'), null);
});

test('Vaelwyn Worker verifies Firebase signature, audience, issuer, and expiry', async () => {
  const keys = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1,0,1]), hash: 'SHA-256' }, true, ['sign','verify']);
  const jwk = { ...await crypto.subtle.exportKey('jwk', keys.publicKey), kid: 'test-key' };
  const encode = value => btoa(JSON.stringify(value)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
  const now = Date.now(), header = encode({ alg: 'RS256', kid: 'test-key' });
  const payload = encode({ aud: 'rod-space-rooms-2026', iss: 'https://securetoken.google.com/rod-space-rooms-2026', sub: 'account-1', iat: Math.floor(now/1000), exp: Math.floor(now/1000)+3600 });
  const signed = `${header}.${payload}`;
  const signature = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keys.privateKey, new TextEncoder().encode(signed)));
  const token = `${signed}.${btoa(String.fromCharCode(...signature)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')}`;
  const identity = await verifyFirebaseToken(token, async () => new Response(JSON.stringify({ keys: [jwk] })), now);
  assert.deepEqual(identity, { uid: 'account-1' });
});

test('Vaelwyn room caps members and runs shared actions through the authoritative reducer', async () => {
  const room = await VaelwynRoomState.create({ code: 'A'.repeat(16), uid: 'owner', name: 'Owner' });
  assert.equal(room.join('friend'), 2);
  const action = { type: 'enter', entranceId: 'crypt-of-embers' };
  assert.equal(room.act('owner', action, 'Owner', 'Mage', 'action-1', 1000).generation, 1);
  assert.equal(room.act('owner', action, 'Owner', 'Mage', 'action-1', 1100).generation, 1);
  assert.equal(room.revision, 1);
  const restored = new VaelwynRoomState(room.snapshot());
  assert.equal(restored.act('owner', action, 'Owner', 'Mage', 'action-1', 1200).generation, 1);
  assert.equal(restored.revision, 1);
  room.join('third'); room.join('fourth');
  assert.throws(() => room.join('fifth'), /full/);
  assert.throws(() => room.act('outsider', { type: 'enter', entranceId: 'crypt-of-embers' }, 'X', 'Mage', 2000), /shard/);
});

test('Vaelwyn room rejects malformed presence and publishes validated peer state', async () => {
  const room = await VaelwynRoomState.create({ code: 'B'.repeat(16), uid: 'owner', name: 'Owner' });
  assert.throws(() => room.presence('owner', { name: 'Owner', x: Infinity }), /Invalid presence/);
  room.presence('owner', { name: 'Owner', x: 1, y: 0, z: 2, yaw: 0, cell: '', floor: 0, generation: 0, combat: false });
  assert.equal(room.snapshot().peers[0].uid, 'owner');
});
