const enc=new TextEncoder();
const dec=new TextDecoder();
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const json64=obj=>b64(enc.encode(JSON.stringify(obj)));
const decode=s=>JSON.parse(dec.decode(un64(s)));
const now=()=>Math.floor(Date.now()/1000);
const hex=bytes=>[...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('');
export const emailHash=async email=>hex(await crypto.subtle.digest('SHA-256',enc.encode(email.trim().toLowerCase())));
const hmacKey=secret=>{
  if(!secret || secret.length<32)throw Error('session_not_configured');
  return crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
};
export async function signSession(identity,secret){
  const payload=json64({...identity,iat:now(),exp:now()+3600});
  const sig=await crypto.subtle.sign('HMAC',await hmacKey(secret),enc.encode(payload));
  return payload+'.'+b64(sig);
}
export async function verifySession(cookie,secret){
  try{
    if(!cookie || cookie.length>2048)return null;
    const [payload,sig,...rest]=cookie.split('.');
    if(rest.length || !payload || !sig)return null;
    if(!await crypto.subtle.verify('HMAC',await hmacKey(secret),un64(sig),enc.encode(payload)))return null;
    const data=decode(payload);
    if(!data.uid || !/^[a-f0-9]{64}$/.test(data.emailHash||'') || !Number.isInteger(data.exp) ||
      data.exp<=now() || data.exp>now()+3600 || data.iat>now()+60)return null;
    return data;
  }catch{return null;}
}
let jwks,expires=0;
async function keys(){
  if(jwks && Date.now()<expires)return jwks;
  const response=await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  if(!response.ok)throw Error('identity_unavailable');
  const data=await response.json();
  jwks=data.keys||[];expires=Date.now()+300000;return jwks;
}
export async function verifyFirebaseToken(token,project){
  try{
    if(!token || token.length>12000)return null;
    const parts=token.split('.');if(parts.length!==3)return null;
    const [header,payload,sig]=parts, h=decode(header), p=decode(payload);
    if(h.alg!=='RS256' || typeof h.kid!=='string' || p.aud!==project ||
      p.iss!=='https://securetoken.google.com/'+project || !p.sub || p.sub.length>128 ||
      !Number.isInteger(p.exp) || p.exp<=now() || !Number.isInteger(p.iat) || p.iat>now()+60 ||
      !Number.isInteger(p.auth_time) || p.auth_time>now()+60 ||
      p.email_verified!==true || typeof p.email!=='string')return null;
    const jwk=(await keys()).find(k=>k.kid===h.kid);
    if(!jwk){expires=0;return null;}
    const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,un64(sig),enc.encode(header+'.'+payload)))return null;
    return {uid:p.sub,emailHash:await emailHash(p.email)};
  }catch{return null;}
}
export async function allowed(identity,kv){
  if(!identity || !kv)return false;
  if(await kv.get('deny:'+identity.uid))return false;
  return !!(await kv.get('uid:'+identity.uid) || await kv.get('email:'+identity.emailHash));
}
export function readCookie(request){
  const cookies=request.headers.get('Cookie')||'';
  return cookies.split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-rodscreen='))?.slice('__Host-rodscreen='.length);
}
export function sessionCookie(value,age=3600){
  return '__Host-rodscreen='+value+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Lax';
}
