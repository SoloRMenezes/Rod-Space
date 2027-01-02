import {providers,configureProviders,orderedProviders,rememberProvider,clearProviderCache,mountHls,nativeHls} from './providers.js';

const json=async(url,signal)=>{
  const response=await fetch(url,{signal});
  if(!response.ok)throw Error('Provider unavailable');
  return response.json();
};
const query=(id,c)=>new URLSearchParams({provider:id,tmdbId:c.tmdbId,mediaType:c.mediaType,
  season:c.season,episode:c.episode});
configureProviders({
  resolveHls:(id,c,signal)=>json('/api/resolve?'+query(id,c),signal),
  checkIframe:async(id,src,signal,ctx)=>(await json('/api/iframe-probe?'+query(id,ctx),signal)).available
});
let hlsLoad;
function loadHls(){
  if(globalThis.Hls || nativeHls(document.createElement('video')))return Promise.resolve();
  if(!hlsLoad)hlsLoad=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=new URL('./vendor/hls.min.js',import.meta.url).href;
    script.onload=resolve;
    script.onerror=()=>{hlsLoad=null;script.remove();reject(Error('HLS library unavailable'));};
    document.head.append(script);
  });
  return hlsLoad;
}
export function attachPlayer(stage,ctx,{start=0,onProgress=()=>{},onStatus=()=>{}}={}){
  const video=stage.querySelector('video');
  const menu=stage.querySelector('[data-server-menu]');
  const list=stage.querySelector('[data-server-list]');
  const status=stage.querySelector('[data-player-status]');
  let disposed=false, generation=0, controller, release=()=>{}, timer, selected, lastWrite=0, resume=start;
  const failed=new Set(), listeners=[];
  const listen=(el,type,fn)=>{el.addEventListener(type,fn);listeners.push(()=>el.removeEventListener(type,fn));};
  const say=text=>{status.textContent=text;status.hidden=!text;onStatus(text);};
  function renderMenu(){
    list.replaceChildren();
    for(const p of providers){
      const b=document.createElement('button');
      b.type='button';b.dataset.provider=p.id;
      let quality=p.kind==='hls'?'HLS':'Embed · Auto';
      if(p.kind==='hls')try{quality=p.build(ctx).quality || 'HLS';}catch{}
      b.textContent=(selected===p.id?'✓ ':'')+p.id+' · '+quality+(failed.has(p.id)?' · Failed':'');
      b.setAttribute('aria-pressed',String(selected===p.id));
      list.append(b);
    }
    const retry=document.createElement('button');
    retry.type='button';retry.dataset.retry='true';retry.textContent='Retry all';list.append(retry);
  }
  function cleanMedia(){
    clearTimeout(timer);
    controller?.abort();
    release();release=()=>{};
    stage.querySelector('iframe')?.remove();
  }
  function fail(id,g){
    if(disposed || g!==generation)return;
    failed.add(id);clearProviderCache(ctx,id);
    if(video.currentTime>0 && Number.isFinite(video.currentTime))resume=video.currentTime;
    select(null);
  }
  function noProviders(){
    selected=null;renderMenu();say('No server could start. Choose a server or retry.');
    menu.hidden=false;
  }
  async function select(manual){
    const g=++generation;
    if(Number.isFinite(video.currentTime) && video.currentTime>0)resume=video.currentTime;
    cleanMedia();
    controller=new AbortController();
    const signal=controller.signal;
    let provider;
    if(manual){
      provider=providers.find(p=>p.id===manual);
      failed.delete(manual);
      if(!provider)return noProviders();
      selected=manual;renderMenu();say('Connecting to '+manual+'…');
      try{await provider.probe(ctx,signal);}catch{
        // Embed servers may reject HEAD while allowing a browser navigation.
        if(provider.kind==='hls'){if(g===generation&&!disposed)fail(manual,g);return;}
      }
    }else{
      say('Finding an available server…');
      const candidates=orderedProviders().filter(p=>!failed.has(p.id));
      for(let i=0;i<candidates.length;i+=3){
        const group=candidates.slice(i,i+3);
        const results=await Promise.allSettled(group.map(p=>p.probe(ctx,signal)));
        if(signal.aborted||disposed||g!==generation)return;
        const index=results.findIndex(r=>r.status==='fulfilled');
        if(index!==-1){provider=group[index];break;}
        group.forEach(p=>failed.add(p.id));
      }
      if(!provider){noProviders();return;}
    }
    if(disposed||g!==generation||signal.aborted)return;
    selected=provider.id;renderMenu();say('Connecting to '+selected+'…');
    if(provider.kind==='hls'){
      try{
        await loadHls();
        if(disposed||g!==generation)return;
        video.hidden=false;
        release=mountHls(video,provider,ctx,()=>fail(provider.id,g));
        timer=setTimeout(()=>fail(provider.id,g),12000);
        const onMetadata=()=>{if(resume>0 && Number.isFinite(video.duration))video.currentTime=Math.min(resume,Math.max(0,video.duration-1));};
        const onPlaying=()=>{
          if(g!==generation)return;
          clearTimeout(timer);say('');rememberProvider(provider.id);
        };
        const onWaiting=()=>{
          if(g===generation && video.currentTime>0){
            clearTimeout(timer);timer=setTimeout(()=>fail(provider.id,g),8000);
            say('Buffering…');
          }
        };
        video.addEventListener('loadedmetadata',onMetadata,{once:true});
        video.addEventListener('playing',onPlaying);
        video.addEventListener('waiting',onWaiting);
        const disposeMedia=release;
        release=()=>{video.removeEventListener('loadedmetadata',onMetadata);video.removeEventListener('playing',onPlaying);video.removeEventListener('waiting',onWaiting);disposeMedia();};
        video.play().catch(error=>{
          if(g!==generation)return;
          if(error.name==='NotAllowedError'){clearTimeout(timer);say('Press play to start.');}
          else if(error.name!=='AbortError')fail(provider.id,g);
        });
      }catch{if(g===generation&&!disposed)fail(provider.id,g);}
    }else{
      video.hidden=true;
      const frame=document.createElement('iframe');
      const src=new URL(provider.build(ctx).src);
      if(provider.id==='videasy'){
        for(const [k,v] of Object.entries({progress:Math.floor(resume),color:'AAB8FF',overlay:true,nextEpisode:true,episodeSelector:true,autoplayNextEpisode:true}))src.searchParams.set(k,v);
      }
      frame.title=provider.id+' player';
      frame.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';
      frame.allowFullscreen=true;frame.referrerPolicy='origin';
      frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');
      // A cross-origin load event also fires for browser error pages.
      frame.addEventListener('load',()=>{if(g===generation)say('Waiting for '+provider.id+' playback confirmation…');},{once:true});
      frame.addEventListener('error',()=>fail(provider.id,g),{once:true});
      frame.src=src.href;stage.append(frame);
      timer=setTimeout(()=>fail(provider.id,g),15000);
    }
  }
  listen(stage.querySelector('[data-server-toggle]'),'click',()=>{menu.hidden=!menu.hidden;});
  listen(list,'click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    menu.hidden=true;
    if(button.dataset.retry){failed.clear();select(null);}
    else if(button.dataset.provider)select(button.dataset.provider);
  });
  listen(video,'timeupdate',()=>{
    if(!video.paused && Date.now()-lastWrite>5000 && Number.isFinite(video.duration) && video.duration>0){
      lastWrite=Date.now();resume=video.currentTime;
      onProgress({timestamp:video.currentTime,progress:100*video.currentTime/video.duration});
    }
  });
  listen(window,'message',e=>{
    const provider=providers.find(p=>p.id===selected && p.origin===e.origin);
    if(!provider || e.source!==stage.querySelector('iframe')?.contentWindow)return;
    let data=e.data;
    try{if(typeof data==='string')data=JSON.parse(data);}catch{return;}
    if(!data || typeof data!=='object')return;
    const validProgress=String(data.id)===String(ctx.tmdbId) &&
      Number.isFinite(data.timestamp) && data.timestamp>=0 &&
      Number.isFinite(data.progress) && data.progress>=0 && data.progress<=100;
    if(data.event==='playing' || validProgress){
      clearTimeout(timer);say('');rememberProvider(provider.id);
    }
  });
  renderMenu();select(null);
  return ()=>{disposed=true;generation++;cleanMedia();listeners.forEach(f=>f());};
}
