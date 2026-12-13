<<<<<<< HEAD
importScripts('./offline-catalog.js?v=20261213T004547Z');
const SHELL = 'rod-shell-7acb59adb04c658f';
=======
importScripts('./offline-catalog.js?v=20261213T010244Z');
const SHELL = 'rod-shell-ff5b472ade159ded';
>>>>>>> origin/main
const PREFIX = 'rod-game-';
const BASE = new URL('./', self.location.href);
const absolute = p => new URL(p, BASE).href;
const META = absolute('__offline_metadata__');
const shellFiles = ['./','index.html','party.html','arcade.html','arcade.css','arcade-immersive.css','arcade-core.js','arcade-puzzles.js','arcade-action.js','arcade-party.js','arcade-init.js','rod-space-account.js','rod-space-playtime.js','site-theme.js','offline.js','offline-catalog.js','assets/vendor/tailwind.js','assets/vendor/lucide.js','assets/rod-space-shell.css','assets/rod-space-shell.js','assets/game-art/2048-game.jpg','assets/game-art/3d-drift-cover.jpg','assets/game-art/3d-drift-bayside-cover.webp','assets/game-art/backrooms-cover.jpg','assets/game-art/blackjack-cover.jpg','assets/game-art/bookshelf-board.jpg','assets/game-art/card-wars-episode.jpg','assets/game-art/cards-against-cover.jpg','assets/game-art/counter-cover.jpg','assets/game-art/cape-fighter-cover.jpg','assets/game-art/darts-cover.jpg','assets/game-art/dots-boxes-cover.jpg','assets/game-art/double-take-cover.jpg','assets/game-art/dungeons-and-dragons-cover.jpg','assets/game-art/fidget-roulette-screenshot.jpg','assets/game-art/force-pad-cover.jpg','assets/game-art/headsup-party.jpg','assets/game-art/hood-brawlers-cover.jpg','assets/game-art/impostor-cover.jpg','assets/game-art/ladders-board.jpg','assets/game-art/millionaire-cover.jpg','assets/game-art/minesweeper-game.jpg','assets/game-art/monster-duel-cover.jpg?v=20261204','assets/game-art/multiplayer-test-cover.jpg','assets/game-art/nextup-cover.jpg','assets/game-art/nicos-nextbots-cover.jpg','assets/game-art/orbit-boss-cover.jpg?v=20261204','assets/game-art/pac-man-3d-screenshot.jpg','assets/game-art/piano-cover.jpg','assets/game-art/planet-architect-cover.jpg','assets/game-art/pong-cover.jpg?v=20261204','assets/game-art/reaction-screenshot.jpg','assets/game-art/relic-rush-cover.jpg','assets/game-art/shit-spiral-cover.jpg','assets/game-art/sidequests-cover.jpg','assets/game-art/sling-champ-cover.jpg','assets/game-art/slot-machine-screenshot.jpg','assets/game-art/snake-arena.jpg','assets/game-art/solos-rng-cover.jpg','assets/game-art/theft-cover.jpg','assets/game-art/tic-tac-toe-cover.jpg','assets/game-art/tilt-maze-cover.jpg','assets/game-art/truth-or-dare-cover.jpg','assets/game-art/two-fingers-cover.jpg','assets/game-art/typing-game.jpg','assets/game-art/uno-table.jpg','assets/game-art/web-weavers-cover.jpg?v=20261204','assets/game-art/whos-more-likely-cover.jpg','assets/game-art/wordle-game.jpg','assets/game-art/would-you-rather-cover.jpg'];
self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(SHELL);
  await cache.addAll(shellFiles.map(absolute));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async()=>{
  for(const key of await caches.keys()) if(key.startsWith('rod-shell-')&&key!==SHELL) await caches.delete(key);
  await self.clients.claim();
})()));
async function installed(verify=true) {
  const list=[];
  for (const key of await caches.keys()) {
    if (!key.startsWith(PREFIX)) continue;
    const cache=await caches.open(key), response=await cache.match(META);
    if (!response) continue;
    const item=await response.json();
    // A partial or evicted cache must never be advertised as ready.
    if (!verify || (await Promise.all(item.files.map(f=>cache.match(absolute(f.path))))).every(Boolean)) list.push({...item,key});
  }
  return list;
}
let busy=false;
self.addEventListener('message', e => {
  const port=e.ports[0]; if(!port) return;
  e.waitUntil((async()=>{
    const {action,id}=e.data||{};
    try {
      if(action==='status') {
        port.postMessage({done:true,items:await installed(),storage:{persisted:await self.navigator.storage?.persisted?.().catch(()=>false)??false,estimate:await self.navigator.storage?.estimate?.().catch(()=>null)??null}});
        return;
      }
      if(busy) throw Error('Another download is in progress. Try again when it finishes.');
      busy=true;
      try {
        const current=await installed();
        if(action==='offload') {
          for(const key of await caches.keys()) if(key.startsWith(PREFIX+id+'-')) await caches.delete(key);
        } else if(action==='download') {
          const game=self.OFFLINE_CATALOG[id]; if(!game) throw Error('This game is not available offline yet.');
          const key=PREFIX+id+'-'+game.version;
          if(current.some(x=>x.key===key)) {port.postMessage({done:true,items:current});return;}
          await caches.delete(key);
          const cache=await caches.open(key);
          let loaded=0;
          try {
            for(const file of game.files) {
              const response=await fetch(absolute(file.path),{cache:'no-store'});
              if(!response.ok) throw Error('Could not download '+file.path);
              const bytes=await response.clone().arrayBuffer();
              const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
              if(hash!==(file.sha256||file.hash)) throw Error('The game has changed. Refresh Rod Space and try again.');
              await cache.put(absolute(file.path),response);
              loaded+=bytes.byteLength; port.postMessage({progress:Math.round(loaded/game.bytes*100)});
            }
            await cache.put(META,new Response(JSON.stringify({...game,id}),{headers:{'Content-Type':'application/json'}}));
          } catch(error) {await caches.delete(key);throw error;}
          // Retain the previous verified copy until the replacement has been
          // fully written and can itself be verified.
          const ready=await installed();
          if(!ready.some(x=>x.key===key)) throw Error('Download could not be verified. Your previous offline copy was kept.');
          for(const old of current.filter(x=>x.id===id&&x.key!==key)) await caches.delete(old.key);
        } else throw Error('Unknown download action.');
        port.postMessage({done:true,items:await installed()});
      } finally {busy=false;}
    } catch(error) {port.postMessage({error:error.name==='QuotaExceededError'?'Not enough device storage. Offload a game and try again.':error.message});}
  })());
});
async function withPlaytimeTracker(response, url, item) {
  if (!response.headers.get('content-type')?.includes('html')) return response;
  const html = await response.text();
  if (html.includes('rod-space-playtime.js')) return new Response(html, {status: response.status, headers: response.headers});
  const relative = url.pathname.slice(BASE.pathname.length);
  const game = relative === 'arcade.html' ? 'arcade' : relative === '' || relative === 'index.html' || relative === 'party.html' ? 'catalog' : item.id;
  if (!/^[a-zA-Z0-9_-]+$/.test(game || '')) return new Response(html, {status: response.status, headers: response.headers});
  const tag = '<script defer src="' + absolute('rod-space-playtime.js') + '" data-game="' + game + '"></script>';
  const updated = /<\/body\s*>/i.test(html) ? html.replace(/<\/body\s*>/i, tag + '$&') : html + tag;
  const headers = new Headers(response.headers);
  headers.delete('content-length'); headers.delete('content-encoding');
  return new Response(updated, {status: response.status, headers});
}
self.addEventListener('fetch', e => {
  const url=new URL(e.request.url);
  if(e.request.method!=='GET'||url.origin!==BASE.origin||!url.pathname.startsWith(BASE.pathname)) return;
  e.respondWith((async()=>{
    try {
      const fresh=await fetch(e.request,{cache:'no-store'});
      if(fresh.ok) return fresh;
    } catch(error) {
      // Fall through to the downloaded copy when the network is unavailable.
    }
    url.search='';url.hash='';
    for(const item of await installed(false)) {
      if(e.request.mode==='navigate') {
        const canonical=item.files.find(f=>f.path.endsWith('.html') && (absolute(f.path).replace(/(?:\/index)?\.html$/, '')===url.href.replace(/\/$/,'')));
        if(canonical) return Response.redirect(absolute(canonical.path),302);
      }
      const hit=await (await caches.open(item.key)).match(url.href);
      if(hit) {
        const range=e.request.headers?.get('range');
        if(range) {
          const bytes=await hit.arrayBuffer(), match=/^bytes=(\d*)-(\d*)$/.exec(range);
          if(match) {
            const start=match[1]?Number(match[1]):Math.max(0,bytes.byteLength-Number(match[2]));
            const end=match[1]&&match[2]?Math.min(Number(match[2]),bytes.byteLength-1):bytes.byteLength-1;
            if(start>end||start>=bytes.byteLength) return new Response(null,{status:416,headers:{'Content-Range':`bytes */${bytes.byteLength}`}});
            const headers=new Headers(hit.headers);headers.set('Content-Range',`bytes ${start}-${end}/${bytes.byteLength}`);headers.set('Content-Length',end-start+1);headers.set('Accept-Ranges','bytes');
            return new Response(bytes.slice(start,end+1),{status:206,headers});
          }
          return new Response(bytes,{headers:hit.headers});
        }
        return e.request.mode==='navigate' ? withPlaytimeTracker(hit, url, item) : hit;
      }
    }
    try {return await fetch(e.request);} catch(error) {
      const hit=await (await caches.open(SHELL)).match(url.href);
      if(hit) return hit;
      if(e.request.mode==='navigate') return new Response('<meta name="viewport" content="width=device-width"><body style="background:#0d1117;color:#eee;font:18px system-ui;padding:32px"><h1>This game is not downloaded</h1><p>Connect to the internet to download it first.</p><a style="color:#7abaff" href="'+BASE.href+'">Open offline games</a>',{headers:{'Content-Type':'text/html'},status:503});
      throw error;
    }
  })());
});
