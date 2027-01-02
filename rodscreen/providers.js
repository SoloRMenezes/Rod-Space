// Stream resolution must be supplied by a trusted server. Static hosting cannot
// set Referer or bypass CORS. No stream URL is inferred from a title.
const validContext = c => {
  const id = Number(c.tmdbId), season = Number(c.season), episode = Number(c.episode);
  if (!Number.isSafeInteger(id) || id < 1 || !['movie','tv'].includes(c.mediaType))
    throw new TypeError('Invalid TMDB context');
  if (c.mediaType === 'tv' && (!Number.isSafeInteger(season) || season < 1 ||
      !Number.isSafeInteger(episode) || episode < 1)) throw new TypeError('Invalid episode');
  return { tmdbId:id, mediaType:c.mediaType, season, episode };
};
const path = c => c.mediaType === 'movie' ? 'movie/' + c.tmdbId :
  'tv/' + c.tmdbId + '/' + c.season + '/' + c.episode;
const key = c => [c.tmdbId,c.mediaType,c.season || 1,c.episode || 1].join(':');
const cache = new Map();
const TTL = 600000;
let resolveHls, checkIframe;
export function configureProviders(options) {
  cache.clear();
  resolveHls = options.resolveHls;
  checkIframe = options.checkIframe;
}
export function clearProviderCache(ctx, id) {
  cache.delete(key(validContext(ctx)) + ':' + id);
}
function deadline(task, ms, parent) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (parent?.aborted) abort();
  parent?.addEventListener('abort',abort,{once:true});
  let timer;
  return new Promise((resolve,reject) => {
    const fail = () => reject(new Error('Probe cancelled or timed out'));
    controller.signal.addEventListener('abort',fail,{once:true});
    if (controller.signal.aborted) { fail(); return; }
    timer = setTimeout(abort,ms);
    Promise.resolve().then(() => task(controller.signal)).then(resolve,reject);
  }).finally(() => { clearTimeout(timer); parent?.removeEventListener('abort',abort); });
}
function hlsProvider(id, priority) {
  return { id, kind:'hls', priority,
    build(ctx) {
      const entry = cache.get(key(validContext(ctx)) + ':' + id);
      if (!entry || entry.expires < Date.now()) throw new Error('Stream must be resolved first');
      return entry.value;
    },
    probe(ctx, signal) {
      const c = validContext(ctx), k = key(c) + ':' + id, hit = cache.get(k);
      if (hit && hit.expires > Date.now()) return Promise.resolve(hit.value);
      return deadline(async s => {
        if (!resolveHls) throw new Error('HLS resolver unavailable');
        const result = await resolveHls(id,c,s);
        if (s.aborted || !result?.url || !/^\/api\/proxy\?/.test(result.url))
          throw new Error('Invalid HLS response');
        cache.set(k,{value:result,expires:Date.now()+TTL});
        return result;
      },4000,signal);
    }
  };
}
function iframeProvider(id, priority, origin) {
  return { id, kind:'iframe', priority, origin,
    build(ctx) { return {src:origin + '/' + path(validContext(ctx))}; },
    probe(ctx, signal) {
      return deadline(async s => {
        const src = this.build(ctx).src;
        if (!checkIframe || !await checkIframe(id,src,s,validContext(ctx)))
          throw new Error('Iframe availability unverified');
        return {src};
      },4000,signal);
    }
  };
}
// Embedded playback requires browser verification. The current sandbox permits
// scripts, same-origin storage and presentation; other permissions remain denied.
// HEAD probes alone cannot establish that an embedded video actually plays.
export const providers = [
  hlsProvider('vixsrc',1),
  hlsProvider('4khdhub',2),
  iframeProvider('vidlink',3,'https://vidlink.pro'),
  iframeProvider('vidfast',4,'https://player.vidfast.vc'),
  iframeProvider('111movies',5,'https://111movies.com'),
  iframeProvider('videasy',6,'https://player.videasy.org')
];
export function rememberProvider(id) {
  try { localStorage.setItem('lastGoodProvider',JSON.stringify({id,at:Date.now()})); } catch {}
}
export function orderedProviders() {
  let sticky;
  try { sticky=JSON.parse(localStorage.getItem('lastGoodProvider')); } catch {}
  const first = sticky && Date.now()-sticky.at >= 0 && Date.now()-sticky.at < TTL ?
    providers.find(p => p.id === sticky.id) : null;
  return first ? [first,...providers.filter(p=>p!==first)] : [...providers];
}
// Probe in groups of three. Wait for higher priority candidates in each group.
export async function selectProvider(ctx, excluded = new Set(), signal) {
  const candidates = orderedProviders().filter(p=>!excluded.has(p.id));
  for (let i=0;i<candidates.length;i+=3) {
    if (signal?.aborted) throw new Error('Selection cancelled');
    const group=candidates.slice(i,i+3);
    const results=await Promise.allSettled(group.map(p=>p.probe(ctx,signal)));
    if (signal?.aborted) throw new Error('Selection cancelled');
    const winner=results.findIndex(r=>r.status==='fulfilled');
    if (winner!==-1) return group[winner];
  }
  throw new Error('No verified provider available');
}
export function nativeHls(video){
  const ua=globalThis.navigator?.userAgent || '';
  const apple=/iPad|iPhone|iPod/.test(ua) || (/Safari/.test(ua) && !/Chrome|Chromium|Android|Edg/.test(ua)) ||
    (/Mac/.test(ua) && globalThis.navigator?.maxTouchPoints>1);
  return apple && !!video.canPlayType('application/vnd.apple.mpegurl');
}
// The caller owns the persistent video and the returned disposer.
export function mountHls(video, provider, ctx, onFailure, Hls = globalThis.Hls) {
  const source=provider.build(ctx);
  if (source.headers && Object.keys(source.headers).length)
    throw new Error('Headers must be handled by the resolver proxy');
  let hls, disposed=false, recovered=false;
  const fail=()=>{
    if(disposed)return;
    if(hls && !recovered){
      recovered=true;
      try{hls.recoverMediaError();hls.startLoad();return;}catch{}
    }
    clearProviderCache(ctx,provider.id);
    onFailure();
  };
  if(nativeHls(video)){
    video.addEventListener('error',fail);
    video.src=source.url;
  }else{
    if(!Hls?.isSupported())throw new Error('HLS unsupported');
    hls=new Hls({lowLatencyMode:false,maxBufferLength:30,backBufferLength:30,
      manifestLoadingTimeOut:6000,fragLoadingMaxRetry:4});
    hls.on(Hls.Events.ERROR,(_,data)=>{
      if(data.fatal || data.details===Hls.ErrorDetails.LEVEL_ERROR)fail();
    });
    hls.attachMedia(video);
    hls.loadSource(source.url);
  }
  return ()=>{
    disposed=true;
    video.removeEventListener('error',fail);
    hls?.destroy();
    video.pause();
    video.removeAttribute('src');
    video.load();
  };
}
