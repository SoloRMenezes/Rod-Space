'use strict';
// Local RodScreen server. Run with node server.cjs.
const http = require('node:http');
const {handleTMDB}=require('./tmdb.cjs');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const dns = require('node:dns/promises');
const net = require('node:net');
const { Readable } = require('node:stream');

const root = path.join(__dirname, 'rodscreen');
const origin = 'https://vixsrc.to';
const secret = crypto.randomBytes(32);
const resolved = new Map(), segments = new Map();
const TTL = 600000, MAX_SEGMENT = 12 * 1024 * 1024, CACHE_LIMIT = 32 * 1024 * 1024;
let segmentBytes=0;
const headers = { 'User-Agent': 'Mozilla/5.0', Referer: origin + '/', Origin: origin };
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json', '.woff2':'font/woff2' };

function send(res, status, body, type='application/json') {
  res.writeHead(status, {'Content-Type':type, 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'});
  res.end(type === 'application/json' && !Buffer.isBuffer(body) && typeof body !== 'string' ? JSON.stringify(body) : body);
}
function fail(error, provider) { return Object.assign(new Error(error), {provider}); }
function context(q) {
  const tmdbId = q.get('tmdbId'), mediaType = q.get('mediaType');
  const season = q.get('season') || '1', episode = q.get('episode') || '1';
  if (!/^[1-9]\d{0,8}$/.test(tmdbId || '') || !['movie','tv'].includes(mediaType) ||
      !/^[1-9]\d{0,2}$/.test(season) || !/^[1-9]\d{0,3}$/.test(episode)) throw fail('invalid_context',q.get('provider'));
  return {tmdbId,mediaType,season,episode};
}
function signature(url) { return crypto.createHmac('sha256',secret).update(url).digest('hex'); }
function proxyURL(url) {
  return '/api/proxy?' + new URLSearchParams({url, sig:signature(url)});
}
function signed(q) {
  const url=q.get('url') || '', sig=q.get('sig') || '', expected=signature(url);
  return /^[a-f0-9]{64}$/.test(sig) && crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(expected));
}
function privateAddress(ip) {
  if (ip.includes(':')) return true; // Restrict upstream connections to public IPv4.
  const a=ip.split('.').map(Number);
  return a.length!==4 || a[0]===0 || a[0]===10 || a[0]===127 || a[0]>=224 ||
    (a[0]===169 && a[1]===254) || (a[0]===172 && a[1]>=16 && a[1]<=31) ||
    (a[0]===192 && a[1]===168) || (a[0]===100 && a[1]>=64 && a[1]<=127) ||
    (a[0]===198 && [18,19].includes(a[1]));
}
async function publicURL(raw) {
  const u=new URL(raw);
  if(u.protocol!=='https:' || u.username || u.password || u.port || net.isIP(u.hostname) ||
    u.hostname==='localhost' || u.hostname.endsWith('.local')) throw Error('unsafe_url');
  const addresses=await dns.lookup(u.hostname,{all:true,family:4});
  if(!addresses.length || addresses.some(a=>privateAddress(a.address)))throw Error('unsafe_url');
  return u;
}
async function upstream(raw, signal) {
  let u=await publicURL(raw);
  for(let n=0;n<4;n++){
    const r=await fetch(u,{headers,signal,redirect:'manual'});
    if([301,302,303,307,308].includes(r.status)){
      await r.body?.cancel();
      if(!r.headers.get('location'))throw Error('bad_redirect');
      u=await publicURL(new URL(r.headers.get('location'),u).href);
      continue;
    }
    if(!r.ok){await r.body?.cancel();throw Error('upstream_'+r.status);}
    return {response:r,url:u.href};
  }
  throw Error('too_many_redirects');
}
async function limited(response,max) {
  if(Number(response.headers.get('content-length'))>max){await response.body?.cancel();throw Error('response_too_large');}
  const chunks=[];let size=0;
  for await(const chunk of response.body) {
    size+=chunk.length;if(size>max)throw Error('response_too_large');
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}
async function retry(task) {
  let last;
  for(let i=0;i<2;i++){
    try{return await task(AbortSignal.timeout(6000));}catch(e){last=e;}
  }
  throw last;
}
async function resolve(ctx, provider) {
  if(provider==='4khdhub')throw fail('provider_dropped_no_tmdb_hls_api',provider);
  if(provider!=='vixsrc')throw fail('unknown_provider',provider);
  const key=[provider,ctx.mediaType,ctx.tmdbId,ctx.season,ctx.episode].join(':');
  const hit=resolved.get(key);
  if(hit && hit.expires>Date.now())return hit.value;
  try {
    const value=await retry(async signal=>{
      const suffix=ctx.mediaType==='movie'?'movie/'+ctx.tmdbId:'tv/'+ctx.tmdbId+'/'+ctx.season+'/'+ctx.episode;
      const api=await upstream(origin+'/api/'+suffix,signal);
      const data=JSON.parse((await limited(api.response,200000)).toString());
      if(typeof data.src!=='string')throw Error('missing_embed');
      const embed=new URL(data.src,origin);
      if(embed.origin!==origin || !/^\/embed\/\d+$/.test(embed.pathname))throw Error('invalid_embed');
      const page=await upstream(embed.href,signal);
      const html=(await limited(page.response,2000000)).toString();
      const start=html.indexOf('window.masterPlaylist');
      const block=start<0?'':html.slice(start,start+1500);
      if(!block)throw Error('missing_playlist');
      const token=block.match(/['"]token['"]\s*:\s*['"]([^'"]+)['"]/)?.[1];
      const expires=block.match(/['"]expires['"]\s*:\s*['"](\d+)['"]/)?.[1];
      const asn=block.match(/['"]asn['"]\s*:\s*['"]([^'"]*)['"]/)?.[1] || '';
      const playlist=block.match(/url\s*:\s*['"](https:\/\/vixsrc\.to\/playlist\/\d+)['"]/)?.[1];
      if(!token || !expires || !playlist)throw Error('invalid_playlist');
      const url=new URL(playlist);
      url.search=new URLSearchParams({token,expires,asn,cf:'1'}).toString();
      // Validate the playlist only. Media segments are fetched on demand.
      const manifest=await upstream(url.href,signal);
      const text=(await limited(manifest.response,2000000)).toString();
      if(!text.trimStart().startsWith('#EXTM3U'))throw Error('invalid_manifest');
      const quality=[...text.matchAll(/RESOLUTION=\d+x(\d+)/g)].map(m=>Number(m[1]));
      return {url:proxyURL(manifest.url),headers:{},quality:quality.length?Math.max(...quality)+'p':'Auto'};
    });
    if(resolved.size>=500)resolved.delete(resolved.keys().next().value);
    resolved.set(key,{value,expires:Date.now()+TTL});return value;
  }catch(e){if(process.env.RODSCREEN_DEBUG)console.error('resolve',provider,e.message,e.cause?.code || '');throw fail('resolve_failed',provider);}
}
function rewrite(text,base) {
  const convert=s=>proxyURL(new URL(s,base).href);
  return text.split(/\r?\n/).map(line=>{
    if(!line.trim())return line;
    if(line.startsWith('#'))return line.replace(/URI="([^"]+)"/g,(_,uri)=>'URI="'+convert(uri)+'"');
    return convert(line.trim());
  }).join('\n');
}
async function proxy(q,res) {
  if(!signed(q))return send(res,403,{error:'invalid_signature'});
  const url=q.get('url'),cached=segments.get(url);
  if(cached && cached.expires>Date.now()){
    res.writeHead(200,{'Content-Type':cached.type,'Cache-Control':'no-store'});return res.end(cached.body);
  }
  const {response,url:finalURL}=await retry(signal=>upstream(url,signal));
  const type=response.headers.get('content-type') || 'application/octet-stream';
  const body=await limited(response,MAX_SEGMENT);
  const playlist=/mpegurl/i.test(type) || body.subarray(0,7).toString()==='#EXTM3U';
  if(playlist)return send(res,200,rewrite(body.toString(),finalURL),'application/vnd.apple.mpegurl');
  const previous=segments.get(url);
  if(previous){segmentBytes-=previous.body.length;segments.delete(url);}
  while(segments.size && (segments.size>=64 || segmentBytes+body.length>CACHE_LIMIT)){
    const oldest=segments.keys().next().value;
    segmentBytes-=segments.get(oldest).body.length;segments.delete(oldest);
  }
  segments.set(url,{body,type,expires:Date.now()+60000});segmentBytes+=body.length;
  res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});res.end(body);
}
function createServer() {
  return http.createServer(async(req,res)=>{
    try{
      const u=new URL(req.url,'http://127.0.0.1');
      if(req.method!=='GET')return send(res,405,{error:'method_not_allowed'});
      if(u.pathname==='/api/iframe-probe'){
        const provider=u.searchParams.get('provider');
        const origins={vidlink:'https://vidlink.pro',vidfast:'https://player.vidfast.vc',
          '111movies':'https://111movies.com',videasy:'https://player.videasy.org'};
        if(!Object.hasOwn(origins,provider))return send(res,400,{error:'unknown_provider'});
        let ctx;try{ctx=context(u.searchParams);}catch{return send(res,400,{error:'invalid_context'});}
        const suffix=ctx.mediaType==='movie'?'movie/'+ctx.tmdbId:'tv/'+ctx.tmdbId+'/'+ctx.season+'/'+ctx.episode;
        try{
          const target=await publicURL(origins[provider]+'/'+suffix);
          const response=await fetch(target,{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(3500)});
          const available=response.ok && !response.headers.get('x-frame-options')?.toLowerCase().includes('deny');
          return send(res,200,{available,upstreamStatus:response.status});
        }catch{return send(res,200,{available:false});}
      }
      if(u.pathname.startsWith('/api/tmdb/')){
        try{const result=await handleTMDB(u);return send(res,result.status,result.body);}
        catch(e){return send(res,e.message==='tmdb_not_configured'?503:502,{error:'tmdb_unavailable'});}
      }
      if(u.pathname==='/api/resolve'){
        const provider=u.searchParams.get('provider') || 'vixsrc';
        try{return send(res,200,await resolve(context(u.searchParams),provider));}
        catch(e){return send(res,e.message==='invalid_context'?400:e.message==='provider_dropped_no_tmdb_hls_api'?410:502,{error:e.message,provider});}
      }
      if(u.pathname==='/api/proxy')return await proxy(u.searchParams,res);
      if(u.pathname==='/'){res.writeHead(302,{Location:'/rodscreen/'});return res.end();}
      if(!u.pathname.startsWith('/rodscreen/'))return send(res,404,{error:'not_found'});
      const relative=decodeURIComponent(u.pathname.slice('/rodscreen/'.length)) || 'index.html';
      const file=path.resolve(root,relative);
      if(!file.startsWith(root+path.sep))return send(res,403,{error:'forbidden'});
      const body=await fs.readFile(file);
      send(res,200,body,mime[path.extname(file)] || 'application/octet-stream');
    }catch(e){if(!res.headersSent)send(res,e.code==='ENOENT'?404:502,{error:'request_failed'});else res.end();}
  });
}
if(require.main===module)createServer().listen(Number(process.env.PORT)||4922,'127.0.0.1',
  ()=>console.log('RodScreen http://127.0.0.1:'+(Number(process.env.PORT)||4922)+'/rodscreen/'));
module.exports={createServer};
