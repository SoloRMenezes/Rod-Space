const enc=new TextEncoder();
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const cache=new Map();
const origin='https://vixsrc.to';
const upstreamHeaders={'User-Agent':'Mozilla/5.0',Referer:origin+'/',Origin:origin};
function validURL(raw){
  const u=new URL(raw);
  if(u.protocol!=='https:' || u.username || u.password || u.port ||
    !(u.hostname==='vixsrc.to' || u.hostname.endsWith('.vixsrc.to') || u.hostname.endsWith('.vix-content.net')))
    throw Error('unsafe_url');
  return u;
}
async function upstream(raw,signal){
  let u=validURL(raw);
  for(let i=0;i<4;i++){
    const r=await fetch(u,{headers:upstreamHeaders,signal,redirect:'manual'});
    if([301,302,303,307,308].includes(r.status)){
      await r.body?.cancel();
      if(!r.headers.get('location'))throw Error('redirect');
      u=validURL(new URL(r.headers.get('location'),u));continue;
    }
    if(!r.ok){await r.body?.cancel();throw Error('upstream_'+r.status);}
    return {response:r,url:u.href};
  }
  throw Error('redirect');
}
async function limited(r,max){
  if(Number(r.headers.get('content-length'))>max){await r.body?.cancel();throw Error('too_large');}
  const reader=r.body.getReader(), chunks=[];let size=0;
  while(true){
    const {value,done}=await reader.read();if(done)break;
    size+=value.length;if(size>max){await reader.cancel();throw Error('too_large');}chunks.push(value);
  }
  const out=new Uint8Array(size);let offset=0;
  for(const c of chunks){out.set(c,offset);offset+=c.length;}
  return out;
}
async function sigKey(secret){
  if(!secret || secret.length<32)throw Error('not_configured');
  return crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
async function proxyURL(raw,secret){
  const url=validURL(raw).href;
  const sig=b64(await crypto.subtle.sign('HMAC',await sigKey(secret),enc.encode(url)));
  return '/api/proxy?'+new URLSearchParams({url,sig});
}
export function context(q){
  const tmdbId=q.get('tmdbId'),mediaType=q.get('mediaType'),season=q.get('season')||'1',episode=q.get('episode')||'1';
  if(!/^[1-9]\d{0,8}$/.test(tmdbId||'') || !['movie','tv'].includes(mediaType) ||
    !/^[1-9]\d{0,2}$/.test(season) || !/^[1-9]\d{0,3}$/.test(episode))throw Error('invalid_context');
  return {tmdbId,mediaType,season,episode};
}
export async function resolve(q,secret){
  const provider=q.get('provider')||'vixsrc',c=context(q);
  if(provider==='4khdhub')throw Error('provider_dropped_no_tmdb_hls_api');
  if(provider!=='vixsrc')throw Error('unknown_provider');
  const key=[provider,c.mediaType,c.tmdbId,c.season,c.episode].join(':');
  const hit=cache.get(key);if(hit && hit.expires>Date.now())return hit.value;
  let last,stage='api';
  for(let i=0;i<2;i++){
    try{
      stage='api';
      const signal=AbortSignal.timeout(6000);
      const suffix=c.mediaType==='movie'?'movie/'+c.tmdbId:'tv/'+c.tmdbId+'/'+c.season+'/'+c.episode;
      const api=await upstream(origin+'/api/'+suffix,signal);
      const data=JSON.parse(new TextDecoder().decode(await limited(api.response,200000)));
      const embed=validURL(new URL(data.src,origin));
      if(embed.origin!==origin || !/^\/embed\/\d+$/.test(embed.pathname))throw Error('embed');
      stage='embed';
      const page=await upstream(embed,signal);
      const html=new TextDecoder().decode(await limited(page.response,2000000));
      const start=html.indexOf('window.masterPlaylist'),block=start<0?'':html.slice(start,start+1500);
      const token=block.match(/['"]token['"]\s*:\s*['"]([^'"]+)['"]/)?.[1];
      const expires=block.match(/['"]expires['"]\s*:\s*['"](\d+)['"]/)?.[1];
      const asn=block.match(/['"]asn['"]\s*:\s*['"]([^'"]*)['"]/)?.[1]||'';
      const playlist=block.match(/url\s*:\s*['"](https:\/\/vixsrc\.to\/playlist\/\d+)['"]/)?.[1];
      if(!token || !expires || !playlist)throw Error('playlist');
      const url=new URL(playlist);url.search=new URLSearchParams({token,expires,asn,cf:'1'});
      stage='manifest';
      const manifest=await upstream(url,signal);
      const text=new TextDecoder().decode(await limited(manifest.response,2000000));
      if(!text.trimStart().startsWith('#EXTM3U'))throw Error('manifest');
      const quality=[...text.matchAll(/RESOLUTION=\d+x(\d+)/g)].map(m=>Number(m[1]));
      const value={url:await proxyURL(manifest.url,secret),headers:{},quality:quality.length?Math.max(...quality)+'p':'Auto'};
      if(cache.size>=500)cache.delete(cache.keys().next().value);
      cache.set(key,{value,expires:Date.now()+600000});return value;
    }catch(e){last=e;}
  }
  const reason=/^(upstream_\d{3}|unsafe_url|redirect|embed|playlist|manifest|too_large)$/.test(last?.message||'')?last.message:'network';
  throw Error('resolve_failed:'+stage+':'+reason);
}
async function rewrite(text,base,secret){
  const lines=await Promise.all(text.split(/\r?\n/).map(async line=>{
    if(!line.trim())return line;
    if(line.startsWith('#')){
      const matches=[...line.matchAll(/URI="([^"]+)"/g)];
      for(const m of matches)line=line.replace(m[0],'URI="'+await proxyURL(new URL(m[1],base),secret)+'"');
      return line;
    }
    return proxyURL(new URL(line.trim(),base),secret);
  }));
  return lines.join('\n');
}
export async function proxy(q,secret){
  const raw=q.get('url')||'',sig=q.get('sig')||'';
  try{
    if(!sig || sig.length>100 || !await crypto.subtle.verify('HMAC',await sigKey(secret),un64(sig),enc.encode(raw)))
      return new Response('Forbidden',{status:403});
    const {response,url}=await upstream(raw,AbortSignal.timeout(6000));
    const type=response.headers.get('content-type')||'application/octet-stream';
    const bytes=await limited(response,12*1024*1024);
    if(type.toLowerCase().includes('mpegurl') || new TextDecoder().decode(bytes.slice(0,7))==='#EXTM3U'){
      return new Response(await rewrite(new TextDecoder().decode(bytes),url,secret),{headers:{'Content-Type':'application/vnd.apple.mpegurl','Cache-Control':'no-store'}});
    }
    return new Response(bytes,{headers:{'Content-Type':type,'Cache-Control':'private, max-age=60'}});
  }catch{return new Response('Upstream unavailable',{status:502});}
}
export async function iframeProbe(q){
  const origins={vidlink:'https://vidlink.pro',vidfast:'https://player.vidfast.vc','111movies':'https://111movies.com',videasy:'https://player.videasy.org'};
  const provider=q.get('provider'),base=origins[provider];
  if(!Object.hasOwn(origins,provider))return {available:false};
  const c=context(q),suffix=c.mediaType==='movie'?'movie/'+c.tmdbId:'tv/'+c.tmdbId+'/'+c.season+'/'+c.episode;
  try{
    const r=await fetch(base+'/'+suffix,{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(3500)});
    return {available:r.ok && !r.headers.get('x-frame-options')?.toLowerCase().includes('deny'),upstreamStatus:r.status};
  }catch{return {available:false};}
}
