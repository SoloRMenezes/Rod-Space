import { applyInstanceAction, newWorldState, readWorldState } from '../../vaelwyn-source/src/instance-state.js';

const PROJECT = 'rod-space-rooms-2026';
const ACTIONS = new Set(['enter','claim','release','resetArena','openEncounter','damage','takeKey','unlock','chest','descend']);
const CLASSES = new Set(['Mage','Cleric','Warrior','Paladin','Rogue','Ranger','Druid']);
let cachedKeys;

function decodeBase64Url(value) {
  const normalized = value.replaceAll('-', '+').replaceAll('_', '/');
  return Uint8Array.from(atob(normalized + '='.repeat((4 - normalized.length % 4) % 4)), c => c.charCodeAt(0));
}
function decodeJsonPart(value) { return JSON.parse(new TextDecoder().decode(decodeBase64Url(value))); }
export async function verifyFirebaseToken(token, fetcher = fetch, now = Date.now()) {
  try {
    const [head, body, signature] = token.split('.');
    const header = decodeJsonPart(head), claims = decodeJsonPart(body);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string') return null;
    if (claims.aud !== PROJECT || claims.iss !== `https://securetoken.google.com/${PROJECT}` || typeof claims.sub !== 'string'
      || !claims.sub || claims.exp * 1000 <= now || claims.iat * 1000 > now + 60_000) return null;
    if (!cachedKeys) cachedKeys = fetcher('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com').then(r => r.ok ? r.json() : Promise.reject(Error('key fetch failed'))).catch(error => { cachedKeys = null; throw error; });
    const keys = await cachedKeys, jwk = keys.keys.find(key => key.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decodeBase64Url(signature), new TextEncoder().encode(`${head}.${body}`));
    return ok ? { uid: claims.sub } : null;
  } catch { return null; }
}

export function validVaelwynAction(action) {
  if (!action || typeof action !== 'object' || Array.isArray(action) || !ACTIONS.has(action.type)) return false;
  const encoded = JSON.stringify(action);
  if (encoded.length > 2048) return false;
  for (const [key, value] of Object.entries(action)) {
    if (typeof value === 'number' && !Number.isFinite(value)) return false;
    if (typeof value === 'string' && value.length > 100) return false;
    if (key === 'amount' && (value <= 0 || value > 50)) return false;
  }
  return typeof action.entranceId === 'string' && action.entranceId.length <= 80;
}

function firestoreValue(value) {
  if ('stringValue' in value) return value.stringValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return value.doubleValue;
  if ('booleanValue' in value) return value.booleanValue;
  if ('mapValue' in value) return Object.fromEntries(Object.entries(value.mapValue.fields || {}).map(([k,v]) => [k, firestoreValue(v)]));
  if ('arrayValue' in value) return (value.arrayValue.values || []).map(firestoreValue);
  if ('timestampValue' in value) return new Date(value.timestampValue);
  return null;
}
function firestoreDocument(document) { return Object.fromEntries(Object.entries(document.fields || {}).map(([k,v]) => [k, firestoreValue(v)])); }
async function loadLegacyShard(code, token) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/vaelwynShards/${code}`;
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (response.status === 404) return null;
  if (!response.ok) throw Error('Could not read the existing shard.');
  return firestoreDocument(await response.json());
}

export class VaelwynRoomState {
  constructor(data) {
    this.owner = data.owner;
    this.members = [...data.members];
    this.revision = Number.isSafeInteger(data.revision) ? data.revision : 0;
    this.world = readWorldState(data.world);
    this.peers = new Map();
    this.actionTimes = new Map();
    this.damageTimes = new Map();
    this.processed = new Map(Object.entries(data.processed || {}));
  }
  join(uid) {
    if (!this.members.includes(uid)) {
      if (this.members.length >= 4) throw Error('This shard is full.');
      this.members.push(uid);
    }
    return this.members.length;
  }
  leave(uid) { if (uid !== this.owner) this.members = this.members.filter(member => member !== uid); this.peers.delete(uid); }
  presence(uid, payload) {
    if (!this.members.includes(uid) || !payload || typeof payload !== 'object') throw Error('Not a shard member.');
    const { name, x, y, z, yaw, cell, floor, generation, combat, appearance } = payload;
    if (typeof name !== 'string' || name.length > 80 || ![x,y,z,yaw].every(Number.isFinite)
      || Math.max(Math.abs(x),Math.abs(y),Math.abs(z)) > 10000 || typeof cell !== 'string' || cell.length > 80
      || !Number.isInteger(floor) || floor < 0 || floor > 100 || !Number.isInteger(generation) || generation < 0 || typeof combat !== 'boolean') throw Error('Invalid presence.');
    if (appearance !== undefined && JSON.stringify(appearance).length > 2048) throw Error('Invalid appearance.');
    this.peers.set(uid, { uid, name, x, y, z, yaw, cell, floor, generation, combat, appearance, seenAt: Date.now() });
  }
  act(uid, action, name, classId, requestId, now = Date.now()) {
    if (!this.members.includes(uid)) throw Error('You are no longer in this shard.');
    if (!validVaelwynAction(action)) throw Error('Invalid shard action.');
    if (typeof requestId !== 'string' || requestId.length > 120) throw Error('Invalid action request.');
    if (classId !== undefined && !CLASSES.has(classId)) throw Error('Invalid character class.');
    const operationId = `${uid}:${requestId}`;
    if (this.processed.has(operationId)) return structuredClone(this.processed.get(operationId));
    const last = this.actionTimes.get(uid) || 0;
    if (now - last < 40) throw Error('Actions are arriving too quickly.');
    if (action.type === 'damage' && now - (this.damageTimes.get(uid) || 0) < 150) throw Error('Attacks are arriving too quickly.');
    this.actionTimes.set(uid, now);
    if (action.type === 'damage') this.damageTimes.set(uid, now);
    const result = applyInstanceAction(this.world, action, { id: uid, name: String(name || 'Player').slice(0,80), classId }, now);
    this.revision++;
    this.processed.set(operationId, structuredClone(result));
    while (this.processed.size > 512) this.processed.delete(this.processed.keys().next().value);
    return result;
  }
  snapshot() { return { owner: this.owner, revision: this.revision, members: [...this.members], world: this.world, peers: [...this.peers.values()], processed: Object.fromEntries(this.processed) }; }
  static async create({ code, uid, name }) {
    return new VaelwynRoomState({ owner: uid, members: [uid], revision: 0, world: newWorldState(code) });
  }
  static async joinExisting({ code, uid, token }) {
    const data = await loadLegacyShard(code, token);
    if (!data) throw Error('Shard not found.');
    if (!Array.isArray(data.members) || !data.members.includes(uid) && data.members.length >= 4) throw Error('This shard is full.');
    return new VaelwynRoomState(data);
  }
}
