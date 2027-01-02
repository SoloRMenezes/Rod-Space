const CACHE='rodscreen-shell-20270102-4';
const base=new URL('./',self.registration.scope);
const files=['./','index.html','config.js','screen.js','router.js','player.js','providers.js',
 'screen.css','theater.css','tokens.css','fonts.css','vendor/lato/lato-400-latin.woff2',
 'vendor/lato/lato-400-latin-ext.woff2','vendor/lato/lato-700-latin.woff2','vendor/lato/lato-700-latin-ext.woff2',
 'catalog-initial.json','catalog.json','artwork/dune.webp','artwork/interstellar.webp','artwork/dune2.webp','artwork/matrix.webp'];
const url=p=>new URL(p,base).href;
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 await Promise.all(files.filter(x=>x!=='index.html').map(async p=>{
  const r=await fetch(url(p),{cache:'reload'});if(!r.ok)throw Error('Shell unavailable: '+p);await c.put(url(p),r);
 }));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('rodscreen-shell-')&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==base.origin||!u.href.startsWith(base.href))return;
 const path=u.pathname.slice(base.pathname.length);
 // Never cache account, API, or third-party responses.
 if(path.startsWith('api/'))return;
 const canonical=url(path||'./');
 const shell=path===''||path==='index.html';
 const known=files.some(p=>url(p)===canonical);
 if(!shell&&!known)return;
 e.respondWith((async()=>{
  const c=await caches.open(CACHE);
  if(path==='catalog.json'||path==='catalog-initial.json'){
   try{const response=await fetch(req);if(response.ok)await c.put(canonical,response.clone());return response;}
   catch{return await c.match(canonical)||Response.error();}
  }
  const key=shell?url('./'):canonical;
  return await c.match(key)||fetch(req);
 })());
});
