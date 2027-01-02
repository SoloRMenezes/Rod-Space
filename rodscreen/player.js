import {providers,orderedProviders,rememberProvider} from './providers.js?v=2';

export function attachPlayer(stage,ctx,{start=0,onProgress=()=>{},onStatus=()=>{}}={}){
  const video=stage.querySelector('video');
  const menu=stage.querySelector('[data-server-menu]');
  const list=stage.querySelector('[data-server-list]');
  const status=stage.querySelector('[data-player-status]');
  const toggle=stage.querySelector('[data-server-toggle]');
  const frames=new Map(),failed=new Set();
  let selected=null,disposed=false,timer=0,settle=0,generation=0,resume=start,lastWrite=0,manual=false;
  video.hidden=true;
  const say=text=>{status.textContent=text;status.hidden=!text;onStatus(text);};
  function renderMenu(){
    list.replaceChildren();
    for(const p of providers){
      const b=document.createElement('button');
      b.type='button';b.dataset.provider=p.id;
      b.textContent=(selected===p.id?'✓ ':'')+p.id+' · Embed'+(failed.has(p.id)?' · Failed':'');
      b.setAttribute('aria-pressed',String(selected===p.id));list.append(b);
    }
    const retry=document.createElement('button');
    retry.type='button';retry.dataset.retry='true';retry.textContent='Retry all';list.append(retry);
  }
  function clear(){
    clearTimeout(timer);clearTimeout(settle);
    for(const frame of frames.values())frame.remove();
    frames.clear();
  }
  function show(id,alreadyPlaying=false){
    if(!frames.has(id))return;
    selected=id;
    for(const [key,frame] of frames){
      const active=key===id;
      if(active && frame.dataset.activated!=='true'){
        frame.dataset.activated='true';
        frame.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';
        if(!alreadyPlaying)frame.src=frame.src;
      }
      frame.classList.toggle('candidate',!active);
      frame.tabIndex=active?0:-1;
      frame.setAttribute('aria-hidden',String(!active));
    }
    renderMenu();
  }
  function win(id,g){
    if(disposed||g!==generation||!frames.has(id))return;
    clearTimeout(timer);clearTimeout(settle);
    for(const [key,frame] of [...frames])if(key!==id){frame.remove();frames.delete(key);}
    show(id,true);say('');rememberProvider(id);
  }
  function noServers(){
    selected=null;clear();renderMenu();
    say('No server confirmed playback. Choose a server or retry.');menu.hidden=false;
  }
  function mount(p,g){
    const frame=document.createElement('iframe');
    const url=new URL(p.build(ctx).src);
    if(resume>0){
      if(p.id==='vixsrc')url.searchParams.set('startAt',String(Math.floor(resume)));
      if(p.id==='videasy')url.searchParams.set('progress',String(Math.floor(resume)));
    }
    frame.title=p.id+' player';
    frame.dataset.activated=String(p.id===selected);
    frame.allow=p.id===selected?'autoplay; fullscreen; encrypted-media; picture-in-picture':"autoplay 'none'; fullscreen; encrypted-media; picture-in-picture";
    frame.allowFullscreen=true;frame.referrerPolicy='origin';
    // Some providers explicitly reject sandboxed frames.
    frame.addEventListener('load',()=>{
      if(disposed||g!==generation||!frames.has(p.id))return;
      frame.dataset.loaded='true';
      if(!settle)settle=setTimeout(()=>{
        settle=0;
        if(g!==generation)return;
        const loaded=[...frames].find(([,f])=>f.dataset.loaded==='true');
        if(loaded && !frames.get(selected)?.dataset.loaded)show(loaded[0]);
      },500);
    });
    frame.addEventListener('error',()=>{
      if(g!==generation)return;
      failed.add(p.id);frame.remove();frames.delete(p.id);
      if(selected===p.id){const next=frames.keys().next().value;if(next)show(next);}
    });
    frames.set(p.id,frame);frame.src=url.href;stage.append(frame);
  }
  function selectManual(id){
    if(!providers.some(p=>p.id===id))return;
    generation++;clear();manual=true;failed.delete(id);
    const p=providers.find(p=>p.id===id);
    selected=id;mount(p,generation);show(id);
    say('Press play in the '+id+' player if needed.');
    // Manual selections remain available even when a provider sends no events.
  }
  function race(candidates,index=0,g=++generation){
    if(disposed||g!==generation)return;
    clear();manual=false;
    if(index>=candidates.length){noServers();return;}
    const group=candidates.slice(index,index+3);
    selected=group[0].id;
    for(const p of group)mount(p,g);
    show(selected);say('Connecting to '+selected+'…');
    timer=setTimeout(()=>{
      if(disposed||g!==generation)return;
      for(const p of group)failed.add(p.id);
      race(candidates,index+group.length,g);
    },6000);
  }
  function onMessage(e){
    const entry=[...frames].find(([,f])=>f.contentWindow===e.source);
    if(!entry)return;
    const [id]=entry,p=providers.find(x=>x.id===id);
    if(!p||e.origin!==p.origin)return;
    let payload=e.data;
    try{if(typeof payload==='string')payload=JSON.parse(payload);}catch{return;}
    if(!payload||typeof payload!=='object')return;
    const data=payload.type==='PLAYER_EVENT' ? (payload.data||payload.event) : payload;
    if(!data||typeof data!=='object')return;
    const event=data.event;
    const idValue=data.tmdbId??data.mtmdbId??data.id;
    if(idValue!==undefined && String(idValue)!==String(ctx.tmdbId))return;
    if(event==='play'||event==='playing'||event==='timeupdate')win(id,generation);
    const time=Number(data.currentTime??data.timestamp),duration=Number(data.duration);
    if(id===selected && Number.isFinite(time)&&time>=0&&time<=604800&&
      Number.isFinite(duration)&&duration>0&&time<=duration&&Date.now()-lastWrite>5000){
      lastWrite=Date.now();resume=time;
      onProgress({timestamp:time,progress:100*time/duration});
    }
  }
  function onClick(e){
    const b=e.target.closest('button');
    if(!b)return;
    menu.hidden=true;
    if(b.dataset.retry){failed.clear();race(orderedProviders());}
    else if(b.dataset.provider)selectManual(b.dataset.provider);
  }
  const onToggle=()=>{menu.hidden=!menu.hidden;};
  toggle.addEventListener('click',onToggle);
  list.addEventListener('click',onClick);
  window.addEventListener('message',onMessage);
  renderMenu();race(orderedProviders());
  return ()=>{
    disposed=true;generation++;clear();
    toggle.removeEventListener('click',onToggle);
    list.removeEventListener('click',onClick);
    window.removeEventListener('message',onMessage);
  };
}
