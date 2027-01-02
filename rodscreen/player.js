import {providers,orderedProviders,rememberProvider} from './providers.js?v=3';

const EVENT_PROVIDERS=new Set(['vidlink','vidfast']);
export function attachPlayer(stage,ctx,{start=0,onProgress=()=>{},onStatus=()=>{}}={}){
  const video=stage.querySelector('video'),menu=stage.querySelector('[data-server-menu]');
  const list=stage.querySelector('[data-server-list]'),status=stage.querySelector('[data-player-status]');
  const toggle=stage.querySelector('[data-server-toggle]');
  const frames=new Map(),failed=new Set(),timers=new Set();
  let selected=null,winner=null,assumed=null,disposed=false,generation=0,resume=start,lastWrite=0;
  video.hidden=true;
  const say=text=>{status.textContent=text;status.hidden=!text;onStatus(text);};
  function later(fn,ms){const id=setTimeout(()=>{timers.delete(id);fn();},ms);timers.add(id);return id;}
  function stopTimers(){for(const id of timers)clearTimeout(id);timers.clear();}
  function clear(){stopTimers();for(const f of frames.values())f.remove();frames.clear();}
  function renderMenu(){
    list.replaceChildren();
    for(const p of providers){
      const b=document.createElement('button');b.type='button';b.dataset.provider=p.id;
      b.textContent=(selected===p.id?'✓ ':'')+p.id+' · Embed'+(failed.has(p.id)?' · Failed':'');
      b.setAttribute('aria-pressed',String(selected===p.id));list.append(b);
    }
    const retry=document.createElement('button');retry.type='button';retry.dataset.retry='true';retry.textContent='Retry all';list.append(retry);
  }
  function show(id){
    if(!frames.has(id))return;
    selected=id;
    for(const [key,f] of frames){
      const active=key===id;f.classList.toggle('candidate',!active);
      f.tabIndex=active?0:-1;f.setAttribute('aria-hidden',String(!active));
    }
    renderMenu();
  }
  function win(id,g,assumed=false){
    if(disposed||g!==generation||winner||!frames.has(id)||ctx.invalid)return;
    winner=id;stopTimers();
    for(const [key,f] of [...frames])if(key!==id){f.remove();frames.delete(key);}
    show(id);say('');rememberProvider(id);
    stage.dataset.readySignal=assumed?'assumed':'media';
  }
  function noServers(){
    winner=null;selected=null;clear();
    for(const p of providers)failed.add(p.id);
    renderMenu();say('No server confirmed playback. Choose a server or retry.');menu.hidden=false;
  }
  function mount(p,g){
    if(disposed||g!==generation||winner)return;
    const frame=document.createElement('iframe'),url=new URL(p.build(ctx).src);
    if(resume>0){
      if(p.id==='vixsrc')url.searchParams.set('startAt',String(Math.floor(resume)));
      if(p.id==='videasy')url.searchParams.set('progress',String(Math.floor(resume)));
    }
    frame.title=p.id+' player';frame.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';
    frame.allowFullscreen=true;frame.referrerPolicy='origin';
    // Loading an iframe is not evidence that video has started.
    frame.addEventListener('error',()=>{
      if(disposed||g!==generation||winner)return;
      failed.add(p.id);frame.remove();frames.delete(p.id);renderMenu();
    },{once:true});
    frames.set(p.id,frame);frame.src=url.href;stage.append(frame);
    if(!selected)show(p.id);else{
      frame.classList.add('candidate');frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');
    }
    if(!EVENT_PROVIDERS.has(p.id)&&!ctx.invalid)
      later(()=>{
        if(g!==generation||winner||assumed||!frames.has(p.id))return;
        assumed=p.id;show(p.id);stage.dataset.readySignal='assumed';say('');
        // Keep earlier loads alive until a real media event or the hard cap.
      },12000);
  }
  function race(){
    generation++;const g=generation;
    clear();selected=null;winner=null;assumed=null;failed.clear();menu.hidden=true;
    delete stage.dataset.readySignal;renderMenu();say('Connecting to servers…');
    const order=orderedProviders();
    order.forEach((p,i)=>{if(i===0)mount(p,g);else later(()=>mount(p,g),i*3000);});
    later(()=>{
      if(g!==generation||winner)return;
      if(assumed&&frames.has(assumed))win(assumed,g,true);
      else noServers();
    },25000);
  }
  function selectManual(id){
    const p=providers.find(p=>p.id===id);if(!p)return;
    generation++;clear();selected=null;winner=null;assumed=null;failed.delete(id);menu.hidden=true;
    delete stage.dataset.readySignal;mount(p,generation);show(id);
    say('Connecting to '+id+'…');
    later(()=>{if(!winner){say('Press play in the '+id+' player if needed.');}},25000);
    // A manual selection stays visible even when the embed has no events.
    rememberProvider(id);
  }
  function onMessage(e){
    const entry=[...frames].find(([,f])=>f.contentWindow===e.source);
    if(!entry||ctx.invalid)return;
    const [id]=entry,p=providers.find(x=>x.id===id);
    if(!p||e.origin!==p.origin)return;
    let payload=e.data;
    try{if(typeof payload==='string')payload=JSON.parse(payload);}catch{return;}
    if(!payload||typeof payload!=='object')return;
    const data=payload.data&&typeof payload.data==='object'?payload.data:payload;
    const value=data.tmdbId??data.mtmdbId??data.id;
    if(value!==undefined&&String(value)!==String(ctx.tmdbId))return;
    const event=String(data.event??payload.event??'').toLowerCase();
    const media=payload.type==='MEDIA_DATA'||payload.type==='PLAYER_EVENT'&&
      ['play','playing','timeupdate','firstframe'].includes(event)||
      ['play','playing','timeupdate','firstframe'].includes(event);
    if(!ctx.invalid&&EVENT_PROVIDERS.has(id)&&media)win(id,generation);
    const time=Number(data.currentTime??data.timestamp),duration=Number(data.duration);
    if(id===selected&&Number.isFinite(time)&&time>=0&&time<=604800&&
      Number.isFinite(duration)&&duration>0&&time<=duration&&Date.now()-lastWrite>5000){
      lastWrite=Date.now();resume=time;onProgress({timestamp:time,progress:100*time/duration});
    }
  }
  function onClick(e){
    const b=e.target.closest('button');if(!b)return;
    menu.hidden=true;
    if(b.dataset.retry)race();else if(b.dataset.provider)selectManual(b.dataset.provider);
  }
  const onToggle=()=>{menu.hidden=!menu.hidden;};
  toggle.addEventListener('click',onToggle);list.addEventListener('click',onClick);
  window.addEventListener('message',onMessage);race();
  return ()=>{disposed=true;generation++;clear();toggle.removeEventListener('click',onToggle);
    list.removeEventListener('click',onClick);window.removeEventListener('message',onMessage);};
}
