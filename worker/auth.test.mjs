import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.mjs';
import {emailHash,signSession,verifySession,sessionCookie} from './auth.mjs';
const enc=new TextEncoder();
const b64=x=>Buffer.from(x).toString('base64url');
const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,
  publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);jwk.kid='test';jwk.alg='RS256';
const originalFetch=globalThis.fetch;
globalThis.fetch=async url=>{
  if(String(url).includes('googleapis.com/service_accounts'))return Response.json({keys:[jwk]});
  throw Error('Unexpected upstream');
};
const email='approved@example.com',hash=await emailHash(email);
const entries=new Map([['email:'+hash,'1']]);
const kv={get:async k=>entries.get(k)||null};
const env={FIREBASE_PROJECT_ID:'test-project',SESSION_SECRET:'test-secret-with-more-than-thirty-two-characters',
  RODSCREEN_ACCESS:kv,ASSETS:{fetch:async()=>new Response('asset')}};
const origin='https://screen.example';
async function token(emailAddress=email,extra={}){
  const n=Math.floor(Date.now()/1000);
  const a=b64(JSON.stringify({alg:'RS256',kid:'test'}));
  const b=b64(JSON.stringify({aud:'test-project',iss:'https://securetoken.google.com/test-project',
    sub:'user123',email:emailAddress,email_verified:true,iat:n,exp:n+3600,auth_time:n,...extra}));
  const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,enc.encode(a+'.'+b));
  return a+'.'+b+'.'+b64(sig);
}
const call=(path,init={})=>worker.fetch(new Request(origin+path,init),env);
test('gate rejects anonymous API and cross-origin sign-in',async()=>{
  assert.equal((await call('/api/tmdb/popular/movie')).status,401);
  assert.equal((await call('/api/session',{method:'POST',headers:{Origin:'https://evil.example'}})).status,403);
  assert.equal((await call('/api/session',{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+await token('other@example.com')}})).status,403);
  assert.equal((await call('/api/session',{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+await token(email,{email_verified:false})}})).status,401);
});
test('signed secure session, tamper rejection and revocation',async()=>{
  const r=await call('/api/session',{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+await token()}});
  assert.equal(r.status,200);
  const cookie=r.headers.get('Set-Cookie');
  for(const flag of ['Secure','HttpOnly','SameSite=Lax','Path=/'])assert.ok(cookie.includes(flag));
  const value=cookie.split(';')[0];
  assert.equal((await call('/api/session',{headers:{Cookie:value}})).status,200);
  assert.equal((await call('/api/session',{headers:{Cookie:value+'x'}})).status,401);
  entries.set('deny:user123','1');
  assert.equal((await call('/api/session',{headers:{Cookie:value}})).status,401);
  entries.delete('deny:user123');
  const raw=await signSession({uid:'user123',emailHash:hash},env.SESSION_SECRET);
  assert.equal((await verifySession(raw,env.SESSION_SECRET)).uid,'user123');
  assert.equal(await verifySession(raw,'wrong-secret'),null);
  const logout=await call('/api/session',{method:'DELETE',headers:{Origin:origin,Cookie:value}});
  assert.ok(logout.headers.get('Set-Cookie').includes('Max-Age=0'));
});
test('UID allowlist and invalid routes',async()=>{
  entries.set('uid:member','1');
  const c=await signSession({uid:'member',emailHash:hash},env.SESSION_SECRET);
  const headers={Cookie:'__Host-rodscreen='+c};
  assert.equal((await call('/api/unknown',{headers})).status,404);
  assert.equal((await call('/api/resolve?provider=vixsrc&tmdbId=0&mediaType=movie',{headers})).status,400);
  assert.equal((await call('/api/proxy?url=https://evil.example&sig=bad',{headers})).status,403);
  entries.delete('uid:member');
});
