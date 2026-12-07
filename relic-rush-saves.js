(() => {
  "use strict";
  const clone = x => JSON.parse(JSON.stringify(x));
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const blank = () => ({crystals:0, upgrades:{luck:0,coinBoost:0,speed:0,damage:0,armor:0,regen:0,crit:0}, cosmetics:{unlockedSkins:["vanguard"],unlockedTrails:["none"],equippedSkin:"vanguard",equippedTrail:"none",defeatedGuardians:[]}, highScore:{lvl:1,kills:0}, expansionOwned:false});
  function normalize(value) {
    const d=blank(), v=value||{};
    const integer=(n,f=0)=>Number.isFinite(Number(n))?Math.max(f,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(Number(n)))):f;
    return {crystals:integer(v.crystals), upgrades:Object.fromEntries(Object.keys(d.upgrades).map(k=>[k,integer(v.upgrades?.[k])])), cosmetics:{...d.cosmetics,...(v.cosmetics||{})}, highScore:{lvl:integer(v.highScore?.lvl,1),kills:integer(v.highScore?.kills)}, expansionOwned:!!v.expansionOwned};
  }
  const canUseUnlimited = user => !!user && !user.isAnonymous && user.emailVerified === true && String(user.email || "").toLowerCase() === "rodrigoazancotmenezes@gmail.com";
  function apply(input, op, config, allowUnlimited = false) {
    const s=normalize(clone(input)), c=s.cosmetics;
    if(op.unlimited===true&&!allowUnlimited)return s;
    const free=allowUnlimited && op.unlimited===true;
    const validCost=cost=>Number.isSafeInteger(cost)&&cost>=0&&(free||s.crystals>=cost);
    const spend=cost=>{if(!free)s.crystals-=cost;};
    if(op.type==="earn") { if(Number.isSafeInteger(op.amount)&&op.amount>0) s.crystals+=op.amount; }
    else if(op.type==="upgrade") { const item=config.upgrades.find(x=>x.key===op.key), level=s.upgrades[op.key]||0; if(item&&level<item.limit){const cost=Math.floor(item.baseCost*Math.pow(1.6,level));if(cost===op.cost&&validCost(cost)){spend(cost);s.upgrades[op.key]=level+1;}} }
    else if(op.type==="buy"||op.type==="equip") {
      const item=config.items.find(x=>x.id===op.id&&x.type===op.kind);
      if(!item||item.expansion&&!s.expansionOwned)return s;
      const list=op.kind==="skin"?"unlockedSkins":"unlockedTrails", equipped=op.kind==="skin"?"equippedSkin":"equippedTrail";
      if(!c[list].includes(op.id)&&op.type==="buy"&&item.cost===op.cost&&validCost(item.cost)){spend(item.cost);c[list].push(op.id);}
      if(c[list].includes(op.id))c[equipped]=op.id;
    } else if(op.type==="expansion"&&!s.expansionOwned&&validCost(config.expansionCost)){spend(config.expansionCost);s.expansionOwned=true;}
    else if(op.type==="clear"&&config.items.some(x=>x.id===op.id&&x.expansion)){c.defeatedGuardians=[...new Set([...(c.defeatedGuardians||[]),op.id])];}
    else if(op.type==="score"){s.highScore={lvl:Math.max(s.highScore.lvl,Number(op.lvl)||1),kills:Math.max(s.highScore.kills,Number(op.kills)||0)};}
    else if(op.type==="reset") return blank();
    return normalize(s);
  }
  const parse = doc => {try{return doc.exists()?JSON.parse(doc.data().value):null;}catch{return null;}};
  function connect(config, notify) {
    const api=globalThis.RodSpaceAccounts;
    let active=null, generation=0, stop=()=>{}, disposed=false, retry=0, timer=0, busy=false;
    const prefix=uid=>"rodspace.relic.v1."+uid+".";
    const owner=localStorage.getItem("rodspace.library-owner");
    const isMac=globalThis.__rodSpaceMacApp||(location.hostname==="127.0.0.1"&&location.port==="47321");
    const legacy = normalize({crystals:read("ss_crystals",0), upgrades:read("ss_upgrades",{}), cosmetics:read("ss_cosmetics",{}), highScore:read("ss_high_score",{}), expansionOwned:localStorage.getItem("ss_expansion")==="1"});
    const receiptId=op=>op.opId||op.id;
    function queue(ctx){const p=prefix(ctx.uid)+"op.";return Object.keys(localStorage).filter(k=>k.startsWith(p)).map(k=>read(k,null)).filter(Boolean).sort((a,b)=>a.time-b.time||receiptId(a).localeCompare(receiptId(b)));}
    function emit(ctx) {
      if(active!==ctx||disposed)return;
      const applied=new Set(ctx.base.applied||[]);
      const pending=ctx.uid?queue(ctx).filter(op=>!applied.has(receiptId(op))):[];
      const unlimitedAllowed=ctx.uid===api?.user?.uid&&canUseUnlimited(api.user);
      notify({scope:ctx.scope,ready:ctx.ready,uid:ctx.uid,unlimitedAllowed,status:ctx.error?"Sync pending — retrying":!ctx.ready?"Connecting to account…":pending.length?"Saving progress…":ctx.uid?"Account save":"Guest session",data:pending.reduce((s,op)=>apply(s,op,config,unlimitedAllowed),ctx.base.data)});
    }
    function remember(ctx, remote){if(!remote||remote.rev<ctx.base.rev)return;ctx.base={rev:remote.rev||0,applied:remote.applied||[],data:normalize(remote.data)};try{localStorage.setItem(prefix(ctx.uid)+"base",JSON.stringify(ctx.base));}catch{}}
    function schedule(delay=250){clearTimeout(timer);timer=setTimeout(flush,delay);}
    async function flush(){
      const ctx=active;if(!ctx?.uid||!ctx.backend||!ctx.ready||busy||disposed)return;
      const ops=queue(ctx).slice(0,20);if(!ops.length)return;
      busy=true;const {db,dbSdk,auth}=ctx.backend;
      try{
        const result=await dbSdk.runTransaction(db,async tx=>{
          if(auth.currentUser?.uid!==ctx.uid)throw Error("Account changed");
          const ref=dbSdk.doc(db,"profiles",ctx.uid,"saves","relic-rush.v1");
          const snap=await tx.get(ref);
          const receipts=ops.map(op=>dbSdk.doc(db,"profiles",ctx.uid,"saves","relic-rush.op."+receiptId(op)));
          const seen=await Promise.all(receipts.map(ref=>tx.get(ref)));
          const previous=parse(snap)||{data:ctx.seed||blank(),rev:0,applied:[]};
          let data=normalize(previous.data), applied=[...(previous.applied||[])], changed=false;
          ops.forEach((op,i)=>{if(seen[i].exists())return;data=apply(data,op,config,canUseUnlimited(auth.currentUser));applied.push(receiptId(op));changed=true;tx.set(receipts[i],{value:"1",updatedAt:dbSdk.serverTimestamp()});});
          const next={data,rev:(previous.rev||0)+(changed?1:0),applied:applied.slice(-120)};
          if(changed||!snap.exists())tx.set(ref,{value:JSON.stringify(next),updatedAt:dbSdk.serverTimestamp()});
          return next;
        });
        remember(ctx,result);
        for(const op of ops)localStorage.removeItem(prefix(ctx.uid)+"op."+receiptId(op));
        ctx.error=false;retry=0;
      }catch(error){ctx.error=true;retry=Math.min(retry+1,6);console.warn("Relic Rush save pending",error?.code||error?.message);}
      finally{busy=false;emit(ctx);if(active?.uid&&queue(active).length)schedule(ctx.error?Math.min(30000,500*2**retry):100);}
    }
    async function switchTo(uid){
      if(disposed)return;
      if(active?.uid===uid){emit(active);return;}
      stop();stop=()=>{};clearTimeout(timer);const scope=++generation;
      const cached=uid?read(prefix(uid)+"base",null):null;
      const ctx={uid,scope,ready:!uid||!!cached,base:cached||{rev:0,data:blank(),applied:[]},error:false};
      active=ctx;emit(ctx);
      if(!uid)return;
      try{
        const backend=await api.gameSaveBackend();
        if(active!==ctx||disposed)return;
        ctx.backend=backend;const {db,dbSdk,auth}=backend;
        const ref=dbSdk.doc(db,"profiles",uid,"saves","relic-rush.v1");
        // Legacy local saves have no UID. Import only the Mac save whose existing library owner matches.
        ctx.seed=isMac&&owner===uid?legacy:null;
        if(ctx.seed&&!cached){
          try{
            const result=await dbSdk.runTransaction(db,async tx=>{
              if(auth.currentUser?.uid!==uid)throw Error("Account changed");
              const snap=await tx.get(ref), remote=parse(snap);
              if(remote)return remote;
              const initial={data:ctx.seed,rev:1,applied:[]};
              tx.set(ref,{value:JSON.stringify(initial),updatedAt:dbSdk.serverTimestamp()});return initial;
            });
            if(active!==ctx)return;remember(ctx,result);ctx.ready=true;emit(ctx);
          }catch(error){console.warn("Relic Rush initial sync pending",error?.code||error?.message);}
        }
        if(active!==ctx||disposed)return;
        stop=dbSdk.onSnapshot(ref,{includeMetadataChanges:true},snap=>{
          if(active!==ctx)return;
          const remote=parse(snap);
          if(remote)remember(ctx,remote);
          else if(!snap.metadata.fromCache&&!ctx.seed){ctx.base={data:blank(),rev:0,applied:[]};}
          else if(!remote&&ctx.seed&&!snap.metadata.fromCache&&!ctx.ready){ctx.base={data:ctx.seed,rev:0,applied:[]};}
          if(remote||!snap.metadata.fromCache||cached){ctx.ready=true;ctx.error=false;}
          emit(ctx);schedule();
        },error=>{ctx.error=true;emit(ctx);console.warn("Relic Rush sync",error?.code||error?.message);});
      }catch(error){ctx.error=true;emit(ctx);}
    }
    const unsubscribe=api?.onChange(state=>{if(state.authReady)switchTo(state.user&&!state.user.isAnonymous?state.user.uid:null);else if(state.ready)switchTo(null);});
    if(!api)switchTo(null);
    const onOnline=()=>schedule(0);
    const onStorage=e=>{if(active?.uid&&e.key?.startsWith(prefix(active.uid))){if(e.key.endsWith(".base")){const cached=read(e.key,null);if(cached&&cached.rev>=active.base.rev)active.base=cached;}emit(active);schedule();}};
    window.addEventListener("online",onOnline);window.addEventListener("focus",onOnline);window.addEventListener("storage",onStorage);
    return {dispatch(scope,op){const ctx=active;if(!ctx||ctx.scope!==scope||!ctx.ready)return false;
      if(op.unlimited===true&&!(ctx.uid&&ctx.uid===api?.user?.uid&&canUseUnlimited(api.user)))return false;
      if(!ctx.uid){ctx.base.data=apply(ctx.base.data,op,config);emit(ctx);return true;}
      const id=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
      const entry={...op,opId:id,time:Date.now()};
      try{localStorage.setItem(prefix(ctx.uid)+"op."+id,JSON.stringify(entry));}catch(error){ctx.error=true;emit(ctx);return false;}
      emit(ctx);schedule();return true;
    },dispose(){disposed=true;clearTimeout(timer);stop();unsubscribe?.();window.removeEventListener("online",onOnline);window.removeEventListener("focus",onOnline);window.removeEventListener("storage",onStorage);}};
  }
  const api={blank,apply,connect,canUseUnlimited};
  if(typeof module!=="undefined")module.exports=api;
  else globalThis.RelicRushSaves=api;
})();
