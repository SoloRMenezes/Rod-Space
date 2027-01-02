// Browser embeds are used for playback. The HLS mount remains available for a future integration.
const TTL=600000;
function validContext(c){
  const tmdbId=Number(c.tmdbId),season=Number(c.season||1),episode=Number(c.episode||1);
  if(!Number.isSafeInteger(tmdbId)||tmdbId<1||!['movie','tv'].includes(c.mediaType)||
    !Number.isSafeInteger(season)||season<1||!Number.isSafeInteger(episode)||episode<1)
    throw new TypeError('Invalid TMDB context');
  return {tmdbId,mediaType:c.mediaType,season,episode};
}
function embed(id,priority,origin,params={}){
  return {id,priority,kind:'iframe',origin,build(ctx){
    const c=validContext(ctx);
    const path=c.mediaType==='movie'?'movie/'+c.tmdbId:'tv/'+c.tmdbId+'/'+c.season+'/'+c.episode;
    const url=new URL('/'+path,origin);
    for(const [key,value] of Object.entries(params))url.searchParams.set(key,value);
    return {src:url.href};
  }};
}
export const providers=[
  embed('vidlink',1,'https://vidlink.pro',{primaryColor:'B20710',autoplay:'true'}),
  embed('vidfast',2,'https://player.vidfast.vc',{autoPlay:'true'}),
  embed('111movies',3,'https://111movies.net'),
  embed('vixsrc',4,'https://vixsrc.to'),
  embed('videasy',5,'https://player.videasy.net')
];
export function rememberProvider(id){
  if(!providers.some(p=>p.id===id))return;
  try{localStorage.setItem('lastGoodProvider',JSON.stringify({id,at:Date.now()}));}catch{}
}
export function orderedProviders(){
  let sticky;
  try{sticky=JSON.parse(localStorage.getItem('lastGoodProvider'));}catch{}
  const first=sticky && Date.now()>=sticky.at && Date.now()-sticky.at<TTL
    ? providers.find(p=>p.id===sticky.id):null;
  return first?[first,...providers.filter(p=>p!==first)]:[...providers];
}
export function clearProviderCache(){}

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
