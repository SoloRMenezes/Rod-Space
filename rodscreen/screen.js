import { OPEN_ACCESS } from "./config.js";
import { createRouter } from "./router.js";
if('serviceWorker' in navigator && (location.protocol==='https:' || ['localhost','127.0.0.1'].includes(location.hostname))){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}),{once:true});
}
(function screenApp() {
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const paths = {
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    home:'<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
    compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6z"/>',
    bookmark:'<path d="M6 3h12v18l-6-4-6 4z"/>',
    tv:'<rect x="3" y="6" width="18" height="14" rx="3"/><path d="m8 2 4 4 4-4"/>',
    dice:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.1M16 8h.1M12 12h.1M8 16h.1M16 16h.1" stroke-width="3"/>',
    grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 20a3 3 0 0 0 6 0"/>',
    menu:'<path d="M3 7h18M3 12h18M3 17h18"/>',
    play:'<path d="m8 5 12 7-12 7z" fill="currentColor" stroke="none"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9h.01"/>',
    left:'<path d="m15 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',
    close:'<path d="m5 5 14 14M19 5 5 19"/>'
  };
  const icon = name => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||"")+'</svg>';
  document.querySelectorAll("[data-icon]").forEach(el => {el.innerHTML=icon(el.dataset.icon);});
  const genres = ["Action","Adventure","Animation","Comedy","Crime","Documentary","Drama","Fantasy","Horror","Mystery","Romance","Science Fiction","Thriller"];
  const state = {page:"home", catalog:[], hero:0, bookmarks:new Set(), progress:{}, uid:null, filter:"All", genre:"All", query:"", showRows:true, decade:"Every decade", homeFilter:"For You", searchResults:[], searchStatus:"idle", auth:null, backend:null, detail:null};
  const key = item => item.type+":"+item.moviedb_id;
  const title = item => item.name || "Untitled";
  const art = item => /^https:\/\//.test(item.background||"") ? item.background : (/^https:\/\//.test(item.poster||"") ? item.poster : "");
  function backdropURL(item){
    const raw=art(item);if(!raw)return "";
    // These WebP files are cached outputs of the same 1280px, q74 resizer.
    const cached=[
      ['fAccm71iLrz8MTZ5ite2hgWV7I4','dune'],
      ['8sNiAPPYU14PUepFNeSNGUTiHW','interstellar'],
      ['24Ov8wnusgnzXwjV1eDm0Lzo5da','dune2'],
      ['bFrAd2tAgmuS81EOSrNobqZ0eks','matrix']
    ].find(([key])=>raw.includes(key));
    if(cached)return new URL('./artwork/'+cached[1]+'.webp',import.meta.url).href;
    if(!navigator.onLine)return "";
    try{
      const url=new URL(raw);
      if(url.hostname==='wsrv.nl'){
        url.searchParams.set('w','1280');url.searchParams.set('output','webp');url.searchParams.set('q','74');return url.href;
      }
      return 'https://wsrv.nl/?'+new URLSearchParams({url:raw,w:'1280',output:'webp',q:'74'});
    }catch{return '';}
  }
  function preloadBackdrop(item){
    const href=backdropURL(item);if(!href)return;
    let link=document.querySelector('link[data-detail-preload]');
    if(!link){link=document.createElement('link');link.rel='preload';link.as='image';link.dataset.detailPreload='';document.head.append(link);}
    link.fetchPriority='high';link.href=href;
  }
  const posterArt = item => /^https:\/\//.test(item.poster||"") ? item.poster : "";
  const bg = url => url ? 'background-image:url('+JSON.stringify(url)+')' : "";
  const typeLabel = item => item.type==="series" ? "Series" : "Movie";
  const unique = items => {
    const found=new Map();
    for(const item of items)if(item && item.moviedb_id && ["movie","series"].includes(item.type) && !found.has(key(item)))found.set(key(item),item);
    return [...found.values()];
  };
  const api = "https://v3-cinemeta.strem.io";
  // The Worker and local server expose the same API. The Worker always requires sign-in.
  const workerMode=location.hostname.endsWith(".workers.dev");
  const openAccess=OPEN_ACCESS && !workerMode;
  const localTMDB=workerMode || (["localhost","127.0.0.1"].includes(location.hostname) && location.protocol==="http:");
  const tmdbType = type => type==="series"?"tv":"movie";
  const tmdbURL = (action,type,id="") => "/api/tmdb/"+action+"/"+tmdbType(type)+(id?"/"+id:"");
  const titleRequests=new Map();
  function titleInfo(item) {
    const id=key(item),hit=titleRequests.get(id);
    if(hit && Date.now()-hit.at<600000)return hit.promise;
    const promise=(localTMDB?getJSON(tmdbURL("detail",item.type,item.moviedb_id)):
      getJSON(api+"/meta/"+item.type+"/"+encodeURIComponent(item.imdb_id||item.id)+".json").then(r=>r.meta))
      .catch(error=>{titleRequests.delete(id);throw error;});
    titleRequests.set(id,{promise,at:Date.now()});return promise;
  }
  async function getJSON(url) {
    const response = await fetch(url);
    if (!response.ok) throw Error("Catalog unavailable");
    return response.json();
  }
  // Fetch the public seed while the account service connects.
  const catalogSeed=getJSON("./catalog-initial.json").catch(()=>[]);
  const afterPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if("requestIdleCallback" in window)requestIdleCallback(resolve,{timeout:1500});
    else setTimeout(resolve,0);
  })));
  let artworkObserver=null;
  function loadArtwork(img) {
    if(img.hasAttribute("src") || !img.dataset.artSrc)return;
    if(!navigator.onLine && /^https?:/.test(img.dataset.artSrc)){
      img.classList.add("failed");img.removeAttribute("data-art-src");return;
    }
    img.onload=()=>{
      const reveal=()=>img.classList.add("ready");
      if(img.decode)img.decode().then(reveal,reveal);
      else reveal();
    };
    img.onerror=()=>{img.classList.add("failed");img.removeAttribute("src");img.removeAttribute("data-art-src");};
    queueCardMetadata(img);
    img.src=img.dataset.artSrc;
  }
  function observeArtwork() {
    artworkObserver?.disconnect();
    const images=document.querySelectorAll("img[data-art-src]:not([src])");
    if(!("IntersectionObserver" in window)){images.forEach(loadArtwork);return;}
    if(!artworkObserver)artworkObserver=new IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){
        artworkObserver.unobserve(entry.target);loadArtwork(entry.target);
      }
    },{rootMargin:"300px 240px"});
    images.forEach(img=>artworkObserver.observe(img));
  }
  // Font CSS is deliberately loaded after the first paint.
  afterPaint().then(()=>{
    const link=document.createElement("link");
    link.rel="stylesheet";link.href=new URL("./fonts.css",import.meta.url).href;
    document.head.append(link);
  });
  async function loadCatalog() {
    try {
      const seed = await catalogSeed;
      state.catalog=unique([...seed,...state.catalog]);
      render();
    } catch {}
    await afterPaint();
    const [full,...results]=await Promise.allSettled([getJSON("./catalog.json"),
      ...(navigator.onLine?["movie","series"]:[]).map(type=>getJSON(localTMDB
      ? tmdbURL("popular",type) : api+"/catalog/"+type+"/top.json"))]);
    if(full.status==="fulfilled")state.catalog=unique([...state.catalog.slice(0,4),...full.value,...state.catalog]);
    const fresh=results.flatMap(r=>r.status==="fulfilled" ? (r.value.results||r.value.metas||[]) : []);
    if(fresh.length) {
      state.catalog=unique([...state.catalog.slice(0,4),...fresh,...state.catalog]);
      if(localTMDB)for(const item of state.catalog.slice(0,3).filter(x=>!Number.isFinite(x.voteCount))){
        titleInfo(item).then(info=>{
          if(!info)return;
          for(const field of ["voteCount","imdbRating","ratingSource","certification","releaseDate","releaseStatus","poster","background"])
            if(info[field]!==undefined)item[field]=info[field];
          if(state.page==="home" && state.catalog[state.hero%3]===item){
            const meta=document.querySelector(".hero-meta");if(meta)meta.textContent=heroMeta(item);
          }
        }).catch(()=>{});
      }
      if(state.page==="home" && !$("modal").open && !$("main").contains(document.activeElement) && $("main").scrollTop<120)refreshHomeRows();
    }
    if(!state.catalog.length) $("main").innerHTML='<div class="inner-page"><h1>Catalog unavailable</h1><p class="status">Check your connection and reload.</p></div>';
  }
  const rowNames=["Christmas","Sure Bets","Continue Watching","Trending Movies","Popular TV Shows","Action","Science Fiction"];
  const rowSlug=name=>name.toLowerCase().replace(/ /g,"-");
  function releaseYear(item) {
    const year=String(item.year||"").slice(0,4);
    return year && ((item.releaseDate && item.releaseDate>new Date().toISOString().slice(0,10)) ||
      Number(year)>new Date().getFullYear() || ["Rumored","In Production","Planned","Post Production"].includes(item.releaseStatus))?year:"";
  }
  function cardMeta(item){
    const future=releaseYear(item);
    if(future)return typeLabel(item)+" · Releasing in "+future;
    return [typeLabel(item),item.certification,String(item.year||"").slice(0,4),item.imdbRating].filter(Boolean).join(" · ");
  }
  const metadataCache=new Map(), metadataPending=[];
  let metadataActive=0;
  function queueCardMetadata(img){
    const wrap=img.closest("[data-card-key]");
    if(!localTMDB || !wrap)return;
    const id=wrap.dataset.cardKey,item=find(id);
    if(!item || metadataCache.has(id))return;
    metadataCache.set(id,true);metadataPending.push({id,item});
    if("requestIdleCallback" in window)requestIdleCallback(pumpMetadata,{timeout:2500});
    else setTimeout(pumpMetadata,0);
  }
  function pumpMetadata(){
    while(metadataActive<2 && metadataPending.length){
      const {id,item}=metadataPending.shift();metadataActive++;
      titleInfo(item).then(info=>{
        if(!info)return;
        for(const field of ["certification","releaseDate","releaseStatus","voteCount","poster","background"])
          if(info[field]!==undefined)item[field]=info[field];
        document.querySelectorAll("[data-card-key]").forEach(w=>{
          if(w.dataset.cardKey===id){
            const meta=w.querySelector(".card-meta");if(meta)meta.textContent=cardMeta(item);
            w.classList.toggle("unreleased",!!releaseYear(item));
            const image=w.querySelector(".card-image");
            if(image && info.poster && image.dataset.artSrc!==info.poster){
              image.classList.remove("failed","ready");image.dataset.artSrc=info.poster;
              image.removeAttribute("src");loadArtwork(image);
            }
          }
        });
      }).catch(()=>metadataCache.delete(id)).finally(()=>{metadataActive--;pumpMetadata();});
    }
  }
  function heroMeta(item){
    const rating=item.imdbRating ? item.imdbRating+(Number.isFinite(item.voteCount)?" ("+item.voteCount.toLocaleString("en-US")+")":"") : "";
    return [rating,String(item.year||"").slice(0,4)].filter(Boolean).map(esc).join(" • ");
  }
  function card(item) {
    const id=key(item),saved=state.bookmarks.has(id);
    const version=JSON.stringify([title(item),cardMeta(item),posterArt(item),saved]);
    return '<div class="card-wrap'+(releaseYear(item)?' unreleased':'')+'" data-card-key="'+esc(id)+'" data-card-version="'+esc(version)+'"><button class="card" aria-label="'+esc(title(item)+", "+cardMeta(item))+'" data-detail="'+esc(id)+'"><span class="card-art"><span class="poster-placeholder" aria-hidden="true">'+icon("play")+'<span>Poster unavailable</span>'+'</span>'+(posterArt(item)?'<img class="card-image" data-art-src="'+esc(posterArt(item))+'" alt="" loading="lazy" decoding="async" fetchpriority="low">':"")+'</span><span class="card-title">'+esc(title(item))+'</span><span class="card-meta">'+esc(cardMeta(item))+'</span></button><button class="save-btn '+(saved?"saved":"")+'" data-save="'+esc(id)+'" aria-label="'+(saved?"Remove bookmark":"Bookmark")+'">'+icon("bookmark")+'</button></div>';
  }
  function row(name,items,index,tools="") {
    const slug=rowSlug(name);
    return '<section class="row" aria-label="'+esc(name)+'"><div class="row-head"><h2>'+esc(name)+'</h2>'+tools+
      '<div class="row-controls"><button data-scroll="'+index+':-1" aria-label="Scroll left">'+icon("left")+'</button><button data-scroll="'+index+':1" aria-label="Scroll right">'+icon("right")+'</button></div></div>'+
      (items.length?'':'<p class="row-empty">No titles in this row yet.</p>')+
      '<div class="rail" id="rail-'+index+'">'+items.slice(0,12).map(card).join("")+
      '<button class="view-more" data-row="'+slug+'"><span>'+icon("right")+'</span>View more</button></div></section>';
  }
  function renderHome(heroOnly=false) {
    const all=state.catalog;
    if(!all.length)return '<div class="inner-page"><p class="status">Loading catalog…</p></div>';
    const featured=all.slice(0,3), item=featured[state.hero%featured.length];
    const logo=navigator.onLine && item.logo && /^https:\/\//.test(item.logo) ? '<img class="title-logo" src="'+esc(item.logo)+'" fetchpriority="low" decoding="async" alt="'+esc(title(item))+'">' : "";
    const continueItems=all.filter(x=>state.progress[key(x)] && state.progress[key(x)].progress<95);
    const holiday=all.filter(x=>/christmas|grinch|home alone|klaus|holiday|polar express|jingle|santa|nutcracker/i.test(title(x))).filter(x=>{
      if(state.decade==="Every decade")return true;
      const year=Number((x.year||"").slice(0,4)), decade=parseInt(state.decade,10);
      return state.decade==="Before 1950"?year<1950:year>=decade&&year<decade+10;
    });
    const bets=all.filter(x=>Number(x.imdbRating)>=8).filter(x=>state.homeFilter==="Movies"?x.type==="movie":state.homeFilter==="TV Shows"?x.type==="series":true);
    const decadeTools='<div class="filters">'+["Every decade","2020s","2010s","2000s","1990s","1980s","1970s","1960s","1950s","Before 1950"].map(d=>'<button class="chip '+(state.decade===d?"active":"")+'" data-decade="'+esc(d)+'">'+esc(d)+'</button>').join("")+'</div>';
    const betTools='<div class="filters">'+["For You","Movies","TV Shows"].map(f=>'<button class="chip '+(state.homeFilter===f?"active":"")+'" data-home-filter="'+esc(f)+'">'+esc(f)+'</button>').join("")+'</div>';
    const rows=[
      ["Christmas",holiday,decadeTools],
      ["Sure Bets",bets,betTools],
      ["Continue Watching",continueItems],
      ["Trending Movies",all.filter(x=>x.type==="movie")],
      ["Popular TV Shows",all.filter(x=>x.type==="series")],
      ["Action",all.filter(x=>x.genre?.includes("Action"))],
      ["Science Fiction",all.filter(x=>x.genre?.includes("Science Fiction"))]
    ];
    const hero='<section class="hero"><div class="hero-bg"><img class="hero-image" src="'+esc(backdropURL(item))+'" alt="" fetchpriority="high" decoding="async"></div><div class="particle" aria-hidden="true"></div><div class="hero-content">'+(logo||'<h1>'+esc(title(item))+'</h1>')+
      '<div class="meta hero-meta">'+heroMeta(item)+'</div>'+
      '<p class="hero-desc">'+esc(item.description||"")+'</p><div class="actions"><button class="primary" data-play="'+esc(key(item))+'">'+icon("play")+' Play Now</button><button class="secondary" data-detail="'+esc(key(item))+'">'+icon("info")+' More Info</button></div></div>'+
      '<div class="hero-next">'+featured.map((x,i)=>i===state.hero?"":'<button class="next-tile '+(i===state.hero?"active":"")+'" data-hero="'+i+'"><img class="next-image" data-art-src="'+esc(art(x))+'" alt="" loading="lazy" decoding="async" fetchpriority="low"><span>'+esc(title(x))+'</span></button>').join("")+'</div>'+
      '</section>';
    return heroOnly?hero:hero+
      '<div class="rows"><section class="row genre-row"><div class="row-head"><h2>Genres</h2><div class="genres">'+genres.slice(0,7).map(g=>'<button class="chip" data-genre="'+esc(g)+'">'+esc(g)+'</button>').join("")+'<button class="chip" data-more-genres>+ More</button></div></div></section>'+(state.showRows?rows.map((r,i)=>row(r[0],r[1],i,r[2])).join(""):"")+'</div>';
  }
  function refreshHomeRows(){
    const current=document.querySelector("#main .rows");if(!current)return;
    const template=document.createElement("template");template.innerHTML=renderHome();
    const next=template.content.querySelector(".rows");if(!next)return;
    const oldRows=[...current.querySelectorAll(".row")];
    [...next.querySelectorAll(".row")].forEach((row,i)=>{
      const rail=oldRows[i]?.querySelector(".rail"),fresh=row.querySelector(".rail");
      if(!rail||!fresh)return;
      const cards=new Map([...rail.querySelectorAll("[data-card-key]")].map(c=>[c.dataset.cardKey,c]));
      const more=rail.querySelector(".view-more");
      const desired=[...fresh.querySelectorAll("[data-card-key]")].map(c=>{
        const old=cards.get(c.dataset.cardKey);if(!old)return c;
        if(old.dataset.cardVersion!==c.dataset.cardVersion){
          old.dataset.cardVersion=c.dataset.cardVersion;
          for(const selector of [".card-title",".card-meta"]){
            const target=old.querySelector(selector),source=c.querySelector(selector);
            if(target&&source)target.textContent=source.textContent;
          }
          old.querySelector(".card")?.setAttribute("aria-label",c.querySelector(".card").getAttribute("aria-label"));
        }
        return old;
      });
      if(more)desired.push(more);
      desired.forEach((node,index)=>{if(rail.children[index]!==node)rail.insertBefore(node,rail.children[index]||null);});
      const keep=new Set(desired);for(const node of [...rail.children])if(!keep.has(node))node.remove();
    });
    observeArtwork();
  }
  function refreshHero() {
    const current=document.querySelector(".hero");
    if(!current)return;
    const template=document.createElement("template");
    template.innerHTML=renderHome(true);
    if(template.content.firstElementChild){current.replaceWith(template.content.firstElementChild);observeArtwork();}
  }
  function renderGrid() {
    let list=state.catalog;
    let heading={discover:"Discover",search:"Search",bookmarks:"Bookmarks",tv:"TV Shows"}[state.page];
    if(state.page==="bookmarks")list=list.filter(x=>state.bookmarks.has(key(x)));
    if(state.page==="tv")list=list.filter(x=>x.type==="series");
    if(state.page==="search" && !state.query.trim())list=[];
    if(state.page==="search" && state.query.trim()) list=unique([...state.searchResults,...list.filter(x=>(title(x)+" "+(x.genre||[]).join(" ")).toLowerCase().includes(state.query.toLowerCase()))]);
    if(state.page==="discover") {
      if(state.row){
        const name=rowNames.find(n=>rowSlug(n)===state.row);
        if(name==="Christmas")list=list.filter(x=>/christmas|grinch|home alone|klaus|holiday|polar express|jingle|santa|nutcracker/i.test(title(x)));
        else if(name==="Sure Bets")list=list.filter(x=>Number(x.imdbRating)>=8);
        else if(name==="Continue Watching")list=list.filter(x=>state.progress[key(x)] && state.progress[key(x)].progress<95);
        else if(name==="Trending Movies")list=list.filter(x=>x.type==="movie");
        else if(name==="Popular TV Shows")list=list.filter(x=>x.type==="series");
        else if(name)list=list.filter(x=>x.genre?.includes(name));
        if(!list.length){list=state.catalog;heading="Discover";}
        else if(name)heading=name;
      }
      if(state.filter!=="All")list=list.filter(x=>x.type===(state.filter==="Movies"?"movie":"series"));
      if(state.genre!=="All")list=list.filter(x=>x.genre?.includes(state.genre));
    }
    const filters=state.page==="discover" ? '<div class="page-filters">'+["All","Movies","TV Shows"].map(f=>'<button class="chip '+(state.filter===f?"active":"")+'" data-filter="'+esc(f)+'">'+esc(f)+'</button>').join("")+'</div><div class="page-filters">'+["All",...genres].map(g=>'<button class="chip '+(state.genre===g?"active":"")+'" data-genre="'+esc(g)+'">'+esc(g)+'</button>').join("")+'</div>' : "";
    const status=state.page==="search" && state.searchStatus==="loading"?'<p class="status" role="status">Searching…</p>':state.page==="search" && state.searchStatus==="error"?'<p class="status" role="status">Online search unavailable. Check your connection and try again.</p>':state.page==="search" && state.searchStatus==="partial"?'<p class="status" role="status">Some online results could not be loaded. Try again to see more.</p>':"";
    const empty=!list.length && !(state.page==="search" && ["loading","error","partial"].includes(state.searchStatus))?'<p class="empty">'+(state.page==="bookmarks"?"No bookmarks yet.":state.page==="search" && !state.query.trim()?"Start typing to search movies and TV shows.":"No titles found.")+'</p>':"";
    return '<section class="inner-page"><h1 class="page-title">'+heading+'</h1>'+
      filters+
      '<div class="search-feedback">'+status+empty+'</div><div class="grid-cards">'+list.map(card).join("")+'</div></section>';
  }
  function refreshSearch() {
    if(state.page!=="search" || !$("query"))return;
    const template=document.createElement("template");
    template.innerHTML=renderGrid();
    const grid=$("main").querySelector(".grid-cards"), fresh=template.content.querySelector(".grid-cards");
    const existing=new Map([...grid.children].map(card=>[card.dataset.cardKey,card]));
    const desired=[...fresh.children].map(card=>{
      const old=existing.get(card.dataset.cardKey);
      return old && old.dataset.cardVersion===card.dataset.cardVersion?old:card;
    });
    const focused=document.activeElement, focusedKey=focused?.closest?.("[data-card-key]")?.dataset.cardKey;
    const focusSave=focused?.hasAttribute?.("data-save");
    desired.forEach((card,index)=>{if(grid.children[index]!==card)grid.insertBefore(card,grid.children[index]||null);});
    while(grid.children.length>desired.length)grid.lastElementChild.remove();
    $("main").querySelector(".search-feedback").innerHTML=template.content.querySelector(".search-feedback").innerHTML;
    if(focusedKey && document.activeElement!==focused){
      const card=[...grid.children].find(el=>el.dataset.cardKey===focusedKey);
      card?.querySelector(focusSave?"[data-save]":"[data-detail]")?.focus();
    }
    observeArtwork();
  }
  let searchTimer=0, searchRevision=0;
  async function searchCatalog(query, revision) {
    const current=()=>revision===searchRevision && state.page==="search";
    const update=()=>{
      if(!current())return;
      refreshSearch();
    };
    try {
      if(localTMDB) {
        const results=await Promise.allSettled(["movie","series"].map(t=>getJSON(tmdbURL("search",t)+"?"+new URLSearchParams({query}))));
        if(!current())return;
        const found=results.flatMap(r=>r.status==="fulfilled"?r.value.results||[]:[]);
        state.catalog=unique([...state.catalog,...found]);
        state.searchResults=unique(found);
        state.searchStatus=found.length?"ready":results.every(r=>r.status==="rejected")?"error":"empty";
        update();return;
      }
      const results=await Promise.allSettled(["movie","series"].map(t=>getJSON(api+"/catalog/"+t+"/top/search="+encodeURIComponent(query)+".json")));
      if(!current())return;
      const previews=results.flatMap(r=>r.status==="fulfilled" ? r.value.metas||[] : []).slice(0,20);
      let failures=results.filter(r=>r.status==="rejected").length, completed=0, successes=0;
      await Promise.all(previews.map(async preview=>{
        try{
          const response=await getJSON(api+"/meta/"+preview.type+"/"+encodeURIComponent(preview.imdb_id||preview.id)+".json");
          if(!current())return;
          const item=response.meta;
          if(item?.moviedb_id){
            const index=state.catalog.findIndex(x=>key(x)===key(item));
            if(index<0)state.catalog.push(item);
            else state.catalog[index]={...state.catalog[index],...item};
            state.searchResults=unique([...state.searchResults,index<0?item:state.catalog[index]]);
            successes++;
          }else failures++;
        }catch{failures++;}
        if(!current())return;
        completed++;
        if(completed===previews.length){
          state.searchStatus=failures?(successes || results.some(r=>r.status==="fulfilled") && !previews.length?"partial":"error"):"done";
        }
        update();
      }));
      if(!current())return;
      if(!previews.length){state.searchStatus=failures?(results.every(r=>r.status==="rejected")?"error":"partial"):"done";update();}
    }catch{
      if(!current())return;
      state.searchStatus="error";update();
    }
  }
  function render() {
    if(!state.uid || state.page==="detail" || state.page==="watch")return;
    $("main").innerHTML=(state.page==="home"?renderHome():renderGrid())+
      '<footer class="site-footer"><button data-page="discover">View All Movie Lists</button><strong>RodScreen</strong><p>Discover movies and TV shows.</p><small>RodScreen provides title information. Availability depends on your selected provider.</small>'+
      (openAccess?'<div class="test-mode-footer"><span>TEST MODE — OPEN</span></div>':"")+'</footer>';
    observeArtwork();
    document.querySelectorAll("[data-page]").forEach(b=>{
      const active=b.dataset.page===state.page;
      b.classList.toggle("active",active);
      if(active)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");
    });
    if(document.activeElement!==$("query"))$("query").value=state.page==="search"?state.query:"";
  }
  const routeType=item=>item.type==="series"?"tv":"movie";
  let router, routeRevision=0;
  function navigate(page) { router.go({page}); }
  function details(id,play=false) {
    const item=find(id);if(!item)return;
    const saved=state.progress[id];
    if(play){player(item,item.type==="series"?Number(saved?.season)||1:1,item.type==="series"?Number(saved?.episode)||1:1);return;}
    const current=router.current();
    const from=history.state?.from;
    if(current?.page==="watch" && current.id===Number(item.moviedb_id) && from?.startsWith("#/detail/"+item.moviedb_id+"?")){
      history.back();return;
    }
    router.go({page:"detail",id:Number(item.moviedb_id),type:routeType(item)},{replace:current?.page==="watch"});
  }
  function player(item,season=1,episode=1) {
    if(!Number.isInteger(season)||season<1||season>999||!Number.isInteger(episode)||episode<1||episode>9999)return;
    router.go({page:"watch",id:Number(item.moviedb_id),type:routeType(item),season,episode});
  }
  async function applyRoute(route,revision) {
    if(!state.uid)return;
    routeRevision=revision;
    if(["home","discover","search","bookmarks","tv"].includes(route.page)){
      state.row=route.page==="discover"?route.row||null:null;
      if(state.row){state.filter="All";state.genre="All";}
      if(route.page==="search" && route.query!==undefined)state.query=route.query;
      renderPage(route.page);return;
    }
    // Keep the underlying page usable while a deep-linked title is fetched.
    if(!$( "main" ).childElementCount){
      state.page=route.page;
    }
    closeModal();
    openModal('<div class="modal-content" role="status">Loading title…</div>');
    $("modal").classList.add(route.page==="watch"?"theater":"detail-overlay");
    let item=route.type?find((route.type==="tv"?"series":"movie")+":"+route.id):
      state.catalog.find(x=>Number(x.moviedb_id)===route.id);
    if(!item && localTMDB){
      const types=route.type?[route.type]:["movie","tv"];
      for(const type of types){
        try{
          const data=await getJSON("/api/tmdb/detail/"+type+"/"+route.id);
          item=data;break;
        }catch{}
      }
    }
    if(revision!==routeRevision || !state.uid)return;
    if(!item && route.page==="watch"){
      const unavailable={moviedb_id:route.id,type:route.type==="tv"?"series":"movie",name:"Title unavailable",invalid:true};
      renderPlayer(unavailable,route.season,route.episode);return;
    }
    if(!item){
      openModal('<div class="modal-content"><h2>Title unavailable</h2><p>This title could not be loaded.</p><button class="secondary" data-route-home>Go home</button></div>');
      return;
    }
    state.catalog=unique([...state.catalog,item]);
    if(route.page==="detail")renderDetails(key(item));
    else renderPlayer(item,route.season,route.episode);
  }
  function leaveRoute() {
    const route=router.current();
    if(route?.page==="detail" || route?.page==="watch"){
      if(history.state?.rodScreen && history.state?.from){history.back();return;}
      if(route.page==="watch"){
        router.go({page:"detail",id:route.id,type:route.type},{replace:true});return;
      }
      router.go({page:"home"},{replace:true});return;
    }
    closeModal();
  }
  router=createRouter(applyRoute);
  function renderPage(page) {
    state.page=page;
    clearTimeout(searchTimer);
    const revision=++searchRevision;
    if(page==="search" && state.query.trim().length>=2){
      state.searchStatus="loading";
      searchTimer=setTimeout(()=>searchCatalog(state.query.trim(),revision),350);
    }
    if(page!=="discover")state.genre="All";
    closeModal();
    render();
    $("main").scrollTo({top:0,behavior:"instant"});
    if(page==="search")$("query")?.focus();
  }
  function openModal(html) {
    const modal=$("modal"),wasOpen=modal.open;
    stopPlayback();
    $("modal").classList.remove("theater","detail-overlay");
    $("modal-body").innerHTML=html;
    const heading=$("modal-body").querySelector("h2");
    $("modal").setAttribute("aria-label",heading?.textContent || "RodScreen");
    if(!modal.open)modal.showModal();
    else if(wasOpen && !modal.contains(document.activeElement))
      (modal.querySelector("button:not([disabled]),a[href],input:not([disabled])")||modal).focus();
  }
  function closeModal() {
    stopPlayback();
    $("modal").classList.remove("theater","detail-overlay");
    if($("modal").open)$("modal").close();
    $("modal-body").replaceChildren();
    state.detail=null;
  }
  function modalHead(name) {
    return '<div class="modal-head"><h2>'+esc(name)+'</h2><button class="modal-close" data-close aria-label="Close">×</button></div>';
  }
  function find(id) { return state.catalog.find(x=>key(x)===id); }
  async function renderDetails(id,play=false) {
    const item=find(id);
    if(!item)return;
    state.detail=id;
    const logo=navigator.onLine && item.logo && /^https:\/\//.test(item.logo) ? '<img class="detail-logo" src="'+esc(item.logo)+'" alt="'+esc(title(item))+'">' : '<h2>'+esc(title(item))+'</h2>';
    preloadBackdrop(item);
    openModal('<div class="detail-hero"><img class="detail-backdrop" src="'+esc(backdropURL(item))+'" alt="" fetchpriority="high" decoding="async"><button class="modal-close" data-close aria-label="Close">×</button><div class="detail-hero-content">'+logo+
      '<div class="meta"><span class="rating">'+esc(item.imdbRating||"—")+'</span><span>•</span><span>'+esc((item.year||"").slice(0,4))+'</span><span>•</span><span>'+esc(typeLabel(item))+'</span></div>'+
      '<div class="detail-genres">'+(item.genre||[]).slice(0,4).map(g=>'<span>'+esc(g)+'</span>').join("")+'</div><p>'+esc(item.description||"")+'</p><div id="detail-actions" class="actions"></div></div></div>'+
      '<div class="detail-lower"><nav class="detail-tabs" aria-label="Title information">'+["Overview","Cast","More like this","Details"].map((t,i)=>'<button data-info-tab="'+i+'" class="'+(i===0?"selected":"")+'" aria-pressed="'+(i===0)+'">'+t+'</button>').join("")+'</nav>'+
      '<div id="episodes"></div><div id="detail-extra" hidden></div></div>');
    $("modal").classList.add("detail-overlay");
    $("modal").setAttribute("aria-label",title(item)+" details");
    if(item.type==="movie")$("episodes").innerHTML='<p class="status">'+esc(item.description||"No synopsis available.")+'</p>';
    const actions=$("detail-actions");
    actions.innerHTML='<button class="primary" id="start-play">'+icon("play")+' Play</button><button class="secondary" data-save="'+esc(id)+'">'+icon("bookmark")+(state.bookmarks.has(id)?" Bookmarked":" Bookmark")+'</button>';
    if(item.type==="movie") {
      $("start-play").onclick=()=>player(item);
      if(play)player(item);
      return;
    }
    $("start-play").disabled=true;
    $("episodes").innerHTML='<p class="status">Loading episodes…</p>';
    const episodePanel=$("episodes");
    try {
      let data;
      if(localTMDB) {
        const info=await titleInfo(item);
        const seasons=await Promise.all((info.seasons||[]).map(n=>getJSON(tmdbURL("season","series",item.moviedb_id)+"/"+n)));
        data={meta:{videos:seasons.flatMap(s=>s.videos||[])}};
      } else data=await getJSON(api+"/meta/series/"+encodeURIComponent(item.imdb_id||item.id)+".json");
      if(state.detail!==id || $("episodes")!==episodePanel)return;
      const videos=(data.meta?.videos||[]).filter(v=>Number(v.season)>0 && Number(v.episode)>0);
      if(!videos.length)throw Error("No episodes");
      const seasons=[...new Set(videos.map(v=>Number(v.season)))].sort((a,b)=>a-b);
      $("episodes").innerHTML='<div class="episode-controls"><label>Season <select id="season">'+seasons.map(s=>'<option value="'+s+'">'+s+'</option>').join("")+'</select></label><label>Episode <select id="episode"></select></label></div>';
      const update=()=>{
        $("episode").innerHTML=videos.filter(v=>Number(v.season)===Number($("season").value)).sort((a,b)=>a.episode-b.episode).map(v=>'<option value="'+Number(v.episode)+'">'+Number(v.episode)+' · '+esc(v.title||v.name||"Episode")+'</option>').join("");
      };
      const saved=state.progress[id];
      if(saved && seasons.includes(Number(saved.season)))$("season").value=String(saved.season);
      update();
      if(saved && [...$("episode").options].some(o=>o.value===String(saved.episode)))$("episode").value=String(saved.episode);
      $("season").onchange=update;
      $("start-play").disabled=false;
      $("start-play").onclick=()=>player(item,Number($("season").value),Number($("episode").value));
      if(play)$("start-play").click();
    } catch {
      if(state.detail!==id || $("episodes")!==episodePanel)return;
      $("episodes").innerHTML='<div class="episode-controls"><label>Season <input id="season" type="number" min="1" max="999" value="1"></label><label>Episode <input id="episode" type="number" min="1" max="9999" value="1"></label></div><p class="status">Episode list unavailable. Enter a season and episode.</p>';
      $("start-play").disabled=false;
      $("start-play").onclick=()=>player(item,Number($("season").value),Number($("episode").value));
      if(play)$("start-play").click();
    }
  }
  let activePlayback=null, playbackTimer=0, fullscreenNoticeTimer=0, helpRequested=false, disposePlayer=null;
  function stopPlayback() {
    clearTimeout(playbackTimer);
    clearTimeout(fullscreenNoticeTimer);
    disposePlayer?.();disposePlayer=null;
    activePlayback=null;
    helpRequested=false;
  }
  function renderPlayer(item,season=1,episode=1) {
    if(!/^\d+$/.test(String(item.moviedb_id)) || !Number.isInteger(season) || season<1 || season>999 || !Number.isInteger(episode) || episode<1 || episode>9999){
      $( "episodes" )?.insertAdjacentHTML("beforeend",'<p class="status" role="alert">Enter a valid season and episode number.</p>');
      return;
    }
    const id=key(item), saved=state.progress[id];
    const start=saved && (item.type==="movie" || (saved.season===season && saved.episode===episode)) ? Math.floor(saved.timestamp||0):0;
    openModal('<div class="theater-stage" data-media><video controls playsinline hidden></video>'+
      '<div class="player-status" data-player-status role="status">Finding a server…</div>'+
      '<div class="theater-top"><button class="theater-round" data-detail="'+esc(id)+'" aria-label="Back to details">'+icon("left")+'</button><div class="theater-name"><strong>'+esc(title(item))+'</strong><span>'+esc(item.type==="series"?"Season "+season+" · Episode "+episode:"Movie")+'</span></div>'+
      '<div class="theater-tools"><button class="theater-server" data-server-toggle>Server ▾</button><button class="theater-round" data-save="'+esc(id)+'" aria-label="Toggle bookmark" aria-pressed="'+state.bookmarks.has(id)+'">'+icon("bookmark")+'</button>'+
      '<button class="theater-round" data-fullscreen aria-label="Enter fullscreen" title="Enter fullscreen">⛶</button></div></div>'+
      '<div class="server-menu" data-server-menu hidden><strong>Server</strong><div data-server-list></div></div></div>');
    state.detail=id;activePlayback={item,season,episode};
    $( "modal" ).classList.add("theater");
    $( "modal" ).setAttribute("aria-label",title(item)+" player");
    const stage=document.querySelector(".theater-stage");
    const session=activePlayback;
    import("./player.js?v=5").then(({attachPlayer})=>{
      if(activePlayback!==session || !stage.isConnected)return;
      disposePlayer=attachPlayer(stage,{tmdbId:Number(item.moviedb_id),mediaType:item.type==="series"?"tv":"movie",season,episode,invalid:!!item.invalid},{
        start,onProgress:progress=>{
          if(activePlayback!==session || !state.uid)return;
          state.progress[id]={...progress,season,episode};persist();
        }
      });
    }).catch(()=>{
      if(activePlayback===session)stage.querySelector("[data-player-status]").textContent="Player could not load. Return to details and retry.";
    });
  }
  function fullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement;
  }
  function fullscreenNotice() {
    const notice=document.querySelector(".fullscreen-notice");
    if(!notice)return;
    notice.textContent="Fullscreen is unavailable in this browser. Try opening RodScreen in Chrome or Safari.";
    notice.hidden=false;
    clearTimeout(fullscreenNoticeTimer);
    fullscreenNoticeTimer=setTimeout(()=>{notice.hidden=true;},6000);
  }
  function togglePlayerFullscreen() {
    const stage=document.querySelector(".theater-stage");
    if(!stage)return;
    try {
      if(fullscreenElement()){
        const exit=document.exitFullscreen || document.webkitExitFullscreen;
        if(!exit){fullscreenNotice();return;}
        const result=exit.call(document);
        result?.catch(fullscreenNotice);
      }else{
        const enter=stage.requestFullscreen || stage.webkitRequestFullscreen;
        if(!enter){fullscreenNotice();return;}
        const result=enter.call(stage);
        result?.catch(fullscreenNotice);
      }
    }catch{fullscreenNotice();}
  }
  function syncFullscreenButton() {
    const button=document.querySelector("[data-fullscreen]");
    if(!button)return;
    const label=fullscreenElement()?"Exit fullscreen":"Enter fullscreen";
    button.setAttribute("aria-label",label);button.title=label;
  }
  document.addEventListener("fullscreenchange",syncFullscreenButton);
  document.addEventListener("webkitfullscreenchange",syncFullscreenButton);
  async function infoTab(index) {
    const id=state.detail, item=find(id), extra=$("detail-extra");
    if(!item || !extra)return;
    document.querySelectorAll("[data-info-tab]").forEach(b=>{
      const selected=Number(b.dataset.infoTab)===index;
      b.classList.toggle("selected",selected);
      b.setAttribute("aria-pressed",String(selected));
    });
    $("episodes").hidden=index!==0;
    extra.hidden=index===0;
    if(index===0)return;
    if(index===2){
      const matches=state.catalog.filter(x=>key(x)!==id && x.type===item.type && (x.genre||[]).some(g=>(item.genre||[]).includes(g))).slice(0,12);
      extra.innerHTML=matches.length?'<div class="grid-cards">'+matches.map(card).join("")+'</div>':'<p class="status">No similar titles available.</p>';
      observeArtwork();
      return;
    }
    extra.innerHTML='<p class="status">Loading title information…</p>';
    let meta=item;
    try{meta={...item,...await titleInfo(item)};}catch{}
    if(state.detail!==id || $("detail-extra")!==extra || extra.hidden || !document.querySelector('[data-info-tab="'+index+'"]')?.classList.contains("selected"))return;
    if(index===1){
      const cast=Array.isArray(meta.cast)?meta.cast:[];
      extra.innerHTML=cast.length?'<div class="cast-list">'+cast.map(c=>'<span>'+esc(c)+'</span>').join("")+'</div>':'<p class="status">Cast information unavailable.</p>';
    }else{
      const fields=[["Type",typeLabel(item)],["Year",meta.year],["Runtime",meta.runtime],["Genres",(meta.genre||[]).join(", ")],["Director",Array.isArray(meta.director)?meta.director.join(", "):meta.director],[meta.ratingSource?meta.ratingSource+" rating":"IMDb rating",meta.imdbRating]];
      extra.innerHTML='<dl class="title-facts">'+fields.filter(f=>f[1]).map(f=>'<div><dt>'+esc(f[0])+'</dt><dd>'+esc(f[1])+'</dd></div>').join("")+'</dl>';
    }
  }

  let syncRunning=false, pendingSave=null, cloudReady=false, syncConflict=false, conflictRemote=null, conflictValue, cloudValue;

  function showSyncStatus(message) {
    $("sync-message").textContent=message;
    $("sync-status").hidden=!message;
    $("sync-retry").textContent=syncConflict?"Review":"Retry sync";
  }
  async function syncSave() {
    if(syncRunning || !state.backend || !state.uid || syncConflict)return;
    const uid=state.uid, {db,dbSdk}=state.backend;
    if(!pendingSave){
      if(!cloudReady)onAccount({user:state.backend.auth.currentUser,ready:true});
      return;
    }
    const pending=pendingSave;
    if(new TextEncoder().encode(pending.value).length>180000){
      showSyncStatus(pending.localSaved?"Saved on this device. Your library is too large to sync.":"Changes could not be saved on this device and exceed the cloud limit.");
      return;
    }
    syncRunning=true;
    try{
      const ref=dbSdk.doc(db,"cinemaUsers",uid), expected=cloudValue;
      await dbSdk.runTransaction(db,async transaction=>{
        const cloud=await transaction.get(ref);
        if(state.uid!==uid)throw Error("Account changed");
        const remoteValue=cloud.exists()?cloud.data().value:null;
        if(remoteValue!==expected && remoteValue!==pending.value && !(expected===undefined && remoteValue===null)){
          const conflict=Error("Cloud save changed");
          conflict.cloudValue=remoteValue;
          throw conflict;
        }
        transaction.set(ref,{value:pending.value,updatedAt:dbSdk.serverTimestamp()});
      });
      cloudReady=true;
      if(state.uid===uid)cloudValue=pending.value;
      if(state.uid===uid && pendingSave===pending){
        pendingSave=null;
        try{localStorage.setItem("rod-screen:"+uid,pending.value);}catch{}
        showSyncStatus("");
      }
    }catch(error){
      if(state.uid===uid){
        cloudReady=false;
        if(Object.prototype.hasOwnProperty.call(error,"cloudValue")){
          try{
            conflictValue=error.cloudValue;
            conflictRemote=conflictValue===null?{bookmarks:[],progress:{},items:[]}:JSON.parse(conflictValue);
            syncConflict=true;
            showSyncStatus("Cloud and device saves differ. Choose which to keep.");
          }catch{showSyncStatus("Cloud save could not be read. Your device save is unchanged.");}
        }else showSyncStatus(pending.localSaved?"Saved on this device. Cloud sync failed; try again.":"Changes could not be saved or synced. Keep this page open and retry.");
      }
      return;
    }finally{
      syncRunning=false;
      if(pendingSave && pendingSave!==pending)setTimeout(syncSave,0);
    }
  }
  function persist() {
    if(!state.uid)return;
    const uid=state.uid;
    const payload={bookmarks:[...state.bookmarks],progress:state.progress,items:state.catalog.filter(x=>state.bookmarks.has(key(x))||state.progress[key(x)]),savedAt:Date.now()};
    const value=JSON.stringify(payload);
    if(openAccess){
      try{localStorage.setItem("rod-screen:"+uid,value);showSyncStatus("");}
      catch{showSyncStatus("This device could not save your changes.");}
      return;
    }
    pendingSave={value,localSaved:false};
    try{
      localStorage.setItem("rod-screen:"+uid,JSON.stringify({...payload,syncPending:true}));
      pendingSave.localSaved=true;
    }catch{showSyncStatus("This device could not save your changes. Cloud sync will be attempted.");}
    clearTimeout(persist.timer);
    persist.timer=setTimeout(syncSave,500);
  }
  window.addEventListener("online",()=>syncSave());
  $("sync-retry").addEventListener("click",()=>{
    if(!syncConflict){syncSave();return;}
    openModal(modalHead("Choose a save")+'<div class="modal-content"><p>Your device and cloud have different saved bookmarks and watch progress. Choose the version to keep.</p><div class="actions"><button id="sync-use-local" class="secondary">Keep device save</button><button id="sync-use-cloud" class="secondary">Use cloud save</button></div></div>');
  });

  $("query").addEventListener("input",()=>{
    const query=$("query").value.slice(0,200);
    state.query=query;
    if(state.page!=="search"){
      router.go({page:"search",query});
      return;
    }
    state.searchResults=[];clearTimeout(searchTimer);const revision=++searchRevision;
    router.updateSearch(query);
    state.searchStatus=query.trim().length>=2?"loading":"idle";
    if(state.searchStatus==="loading")searchTimer=setTimeout(()=>searchCatalog(query.trim(),revision),350);
    refreshSearch();
  });
  document.addEventListener("keydown",e=>{if(e.key==="Tab")document.documentElement.classList.add("keyboard-nav");},true);
  document.addEventListener("pointerdown",()=>document.documentElement.classList.remove("keyboard-nav"),true);
  $("main").addEventListener("scroll",()=>$("app").classList.toggle("scrolled",$("main").scrollTop>8),{passive:true});
  document.addEventListener("click",event=>{
    const b=event.target.closest("button,a.brand");
    if(!b)return;
    const d=b.dataset;
    if(b.matches("a.brand")){event.preventDefault();navigate("home");}
    else if(d.row)router.go({page:"discover",row:d.row});
    else if(d.page)navigate(d.page);
    else if(d.infoTab!==undefined)infoTab(Number(d.infoTab));
    else if(d.retryPlayer!==undefined && activePlayback){const p=activePlayback;player(p.item,p.season,p.episode);}
    else if(d.playerHelp!==undefined){
      const hint=document.querySelector(".theater-hint");
      if(hint){helpRequested=hint.hidden;hint.hidden=!helpRequested;}
    }
    else if(d.dismissHint!==undefined){helpRequested=false;document.querySelector(".theater-hint")?.setAttribute("hidden","");}
    else if(d.fullscreen!==undefined)togglePlayerFullscreen();
    else if(d.close!==undefined)leaveRoute();
    else if(d.routeHome!==undefined)router.go({page:"home"},{replace:true});
    else if(d.detail)details(d.detail);
    else if(d.play)details(d.play,true);
    else if(d.hero!==undefined){
      const focused=document.activeElement===b;
      state.hero=Number(d.hero);refreshHero();
      if(focused)document.querySelector(".hero [data-play]")?.focus();
    }
    else if(d.genre){state.genre=d.genre;navigate("discover");state.genre=d.genre;render();}
    else if(d.moreGenres!==undefined)openModal(modalHead("Browse by genre")+'<div class="modal-content page-filters" style="flex-wrap:wrap">'+genres.map(g=>'<button class="chip" data-genre="'+esc(g)+'">'+esc(g)+'</button>').join("")+'</div>');
    else if(d.decade){state.decade=d.decade;render();}
    else if(d.homeFilter){state.homeFilter=d.homeFilter;render();}
    else if(d.filter){state.filter=d.filter;render();}
    else if(d.scroll){const [i,dir]=d.scroll.split(":").map(Number),rail=$("rail-"+i);rail?.scrollBy({left:dir*rail.clientWidth*.8,behavior:"smooth"});}
    else if(d.save){
      state.bookmarks.has(d.save)?state.bookmarks.delete(d.save):state.bookmarks.add(d.save);
      persist();
      const saved=state.bookmarks.has(d.save);
      document.querySelectorAll("[data-save]").forEach(button=>{
        if(button.dataset.save!==d.save)return;
        if(button.classList.contains("save-btn")){
          button.classList.toggle("saved",saved);
          button.setAttribute("aria-label",saved?"Remove bookmark":"Bookmark");
        }else if(button.hasAttribute("aria-pressed"))button.setAttribute("aria-pressed",String(saved));
        else button.innerHTML=icon("bookmark")+(saved?" Bookmarked":" Bookmark");
      });
      if(state.page==="bookmarks")render();
    }
    else if((b.id==="random" || b.id==="settings-random") && state.catalog.length)details(key(state.catalog[Math.floor(Math.random()*state.catalog.length)]));
    else if(b.id==="layout" || b.id==="settings-layout")openModal(modalHead("Home layout")+'<div class="modal-content"><label class="setting-row">Show catalog rows <input id="rows-toggle" type="checkbox" '+(state.showRows?"checked":"")+'></label></div>');
    else if(b.id==="notifications")openModal(modalHead("New releases")+'<div class="modal-content">'+state.catalog.filter(x=>Number((x.year||"").slice(0,4))>=new Date().getFullYear()).slice(0,8).map(x=>'<p><button class="secondary" data-detail="'+esc(key(x))+'">'+esc(title(x))+'</button></p>').join("")+'</div>');
    else if(b.id==="settings")openModal(modalHead("RodScreen settings")+'<div class="modal-content"><p>Your access is linked to your Rod Space account.</p><div class="actions"><button class="secondary mobile-setting" id="settings-random">Surprise me</button><button class="secondary mobile-setting" id="settings-layout">Home layout</button><button class="secondary" id="settings-signout">Sign out</button><a class="secondary" href="../">Rod Space</a></div></div>');
    else if(b.id==="sync-use-local"){
      cloudValue=conflictValue;syncConflict=false;conflictRemote=null;conflictValue=undefined;cloudReady=true;
      closeModal();syncSave();
    }
    else if(b.id==="sync-use-cloud" && conflictRemote){
      const remote=conflictRemote, uid=state.uid;
      cloudValue=conflictValue;cloudReady=true;
      clearTimeout(persist.timer);pendingSave=null;syncConflict=false;conflictRemote=null;conflictValue=undefined;
      state.catalog=unique([...(Array.isArray(remote.items)?remote.items:[]),...state.catalog]);
      state.bookmarks=new Set(Array.isArray(remote.bookmarks)?remote.bookmarks:[]);
      state.progress=remote.progress && typeof remote.progress==="object"?remote.progress:{};
      try{localStorage.setItem("rod-screen:"+uid,JSON.stringify(remote));}catch{}
      closeModal();showSyncStatus("");render();
    }
    else if(b.id==="settings-signout"){
      if(workerMode)awaitSessionLogout();
      else if(state.backend)state.backend.authSdk.signOut(state.backend.auth).then(closeModal);
      else closeModal();
    }
  });
  document.addEventListener("change",event=>{
    if(event.target.id==="rows-toggle"){state.showRows=event.target.checked;try{localStorage.setItem("rod-screen:rows",String(state.showRows));}catch{}render();}
  });
  document.addEventListener("error",event=>{
    const img=event.target;
    if(img instanceof HTMLImageElement && img.matches(".card-image")){
      img.classList.add("failed");img.removeAttribute("src");img.removeAttribute("data-art-src");return;
    }
    if(!(img instanceof HTMLImageElement) || !img.matches(".title-logo,.detail-logo"))return;
    const heading=document.createElement(img.matches(".title-logo")?"h1":"h2");
    heading.textContent=img.alt;img.replaceWith(heading);
  },true);
  async function awaitSessionLogout(){
    try{await fetch("/api/session",{method:"DELETE"});}catch{}
    if(state.backend)await state.backend.authSdk.signOut(state.backend.auth);
    closeModal();
  }
  document.addEventListener("keydown",event=>{
    const modal=$("modal");
    if(event.key==="Tab" && modal.open){
      const focusable=[...modal.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),video[controls],iframe,[tabindex]:not([tabindex="-1"])')]
        .filter(el=>el.getClientRects().length && !el.closest("[hidden]"));
      if(!focusable.length){event.preventDefault();modal.focus();return;}
      const first=focusable[0],last=focusable[focusable.length-1];
      if(event.shiftKey && (document.activeElement===first || !modal.contains(document.activeElement))){event.preventDefault();last.focus();}
      else if(!event.shiftKey && (document.activeElement===last || !modal.contains(document.activeElement))){event.preventDefault();first.focus();}
    }
    if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"&&state.uid){event.preventDefault();navigate("search");$("query").focus();}
  });
  $("modal").addEventListener("cancel",event=>{
    const route=router.current();
    if(route && ["detail","watch"].includes(route.page)){event.preventDefault();leaveRoute();}
  });
  $("modal").addEventListener("close",()=>{if($("modal").open)return;stopPlayback();$("modal").classList.remove("theater","detail-overlay");$("modal-body").replaceChildren();state.detail=null;});
  $("signin").onclick=async()=>{
    try {
      if(!state.backend)throw Error();
      const {auth,authSdk}=state.backend;
      await authSdk.signInWithPopup(auth,new authSdk.GoogleAuthProvider());
    }catch{$("gate-status").textContent="Sign-in could not finish. Use your existing Rod Space account or try again.";}
  };
  function openAccount(){ location.href="../#rodscreen-signin"; }
  $("account").onclick=openAccount;
  async function onAccount({user,ready}) {
    clearTimeout(persist.timer);pendingSave=null;cloudReady=false;syncConflict=false;conflictRemote=null;conflictValue=undefined;cloudValue=undefined;
    state.uid=null;state.bookmarks=new Set();state.progress={};state.catalog=[];state.catalogLoaded=false;state.searchResults=[];
    showSyncStatus("");
    $("app").hidden=true;$("gate").hidden=false;
    closeModal();
    if(!ready){$("gate-status").textContent="Connecting to Rod Space…";return;}
    if(!user){
      $("account").textContent=workerMode?"Use another Google account":"Rod Space account";
      $("account").onclick=workerMode?()=>$("signin").click():openAccount;
      $("gate-status").textContent=workerMode?"Sign in with an approved account to continue.":"Use the account you already use on Rod Space.";
      return;
    }
    try {
      const backend=state.backend;
      const {db,dbSdk}=backend;
      if(workerMode){
        const token=await user.getIdToken();
        const response=await fetch("/api/session",{method:"POST",headers:{Authorization:"Bearer "+token}});
        if(!response.ok)throw {code:response.status===403?"permission-denied":"worker-unavailable"};
      }
      await dbSdk.getDocFromServer(dbSdk.doc(db,"cinemaAccess","gate"));
      const uid=user.uid;
      if(backend.auth.currentUser?.uid!==uid)return;
      state.uid=uid;
      let saved=null, cloudFailed=false;
      try{saved=JSON.parse(localStorage.getItem("rod-screen:"+uid)||"null");}catch{}
      try{
        const cloud=await dbSdk.getDocFromServer(dbSdk.doc(db,"cinemaUsers",uid));
        if(backend.auth.currentUser?.uid!==uid)return;
        if(cloud.exists()){
          const remote=JSON.parse(cloud.data().value);
          cloudValue=cloud.data().value;
          if(saved?.syncPending){
            const {syncPending,...local}=saved;
            if(JSON.stringify(remote)!==JSON.stringify(local)){syncConflict=true;conflictRemote=remote;conflictValue=cloudValue;}
          }else saved=remote;
        }else cloudValue=null;
        cloudReady=true;
      }catch{cloudFailed=true;}
      if(backend.auth.currentUser?.uid!==uid)return;
      if(saved?.syncPending){
        const {syncPending,...payload}=saved;
        pendingSave={value:JSON.stringify(payload),localSaved:true};
      }
      state.catalog=unique([...state.catalog,...(Array.isArray(saved?.items)?saved.items:[])]);
      state.bookmarks=new Set(Array.isArray(saved?.bookmarks)?saved.bookmarks:[]);
      state.progress=saved?.progress && typeof saved.progress==="object"?saved.progress:{};
      try{state.showRows=localStorage.getItem("rod-screen:rows")!=="false";}catch{}
      $("gate").hidden=true;$("app").hidden=false;
      if(cloudFailed)showSyncStatus("Cloud saves are unavailable. Showing data saved on this device.");
      else if(syncConflict)showSyncStatus("Cloud and device saves differ. Choose which to keep.");
      else if(pendingSave)syncSave();
      if(!state.catalogLoaded){state.catalogLoaded=true;loadCatalog();}else render();
      router.start();
    }catch(error) {
      if(error?.code==="permission-denied"){
        $("gate-status").textContent="This Rod Space account does not have RodScreen access.";
        $("account").textContent="Switch account";$("account").onclick=()=>state.backend?.authSdk.signOut(state.backend.auth);
      }else{
        $("gate-status").textContent="Could not check access. Check your connection and try again.";
        $("account").textContent="Retry";$("account").onclick=()=>onAccount({user,ready:true});
      }
    }
  }
  setInterval(()=>{
    const hero=document.querySelector(".hero");
    if(state.uid && state.page==="home" && !$("modal").open && document.visibilityState==="visible" &&
      hero && !hero.contains(document.activeElement) && hero.getBoundingClientRect().bottom>0 && !matchMedia("(prefers-reduced-motion: reduce)").matches && state.catalog.length>=3){
      state.hero=(state.hero+1)%3;refreshHero();
    }
  },15000);
  async function connect(){
    try {
      const [appSdk,authSdk,dbSdk]=await Promise.all([
        import("https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js"),
        import("https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js")
      ]);
      const app=appSdk.getApps().length?appSdk.getApp():appSdk.initializeApp({
        apiKey:"AIzaSyChsDKOZclM1DpQFaR8YQyS38y4uqK9Blc",
        authDomain:"rod-space-rooms-2026.firebaseapp.com",
        projectId:"rod-space-rooms-2026",
        storageBucket:"rod-space-rooms-2026.firebasestorage.app",
        messagingSenderId:"483176602236",
        appId:"1:483176602236:web:e815f4cd8c6befe69c47f9"
      });
      const auth=authSdk.getAuth(app), db=dbSdk.getFirestore(app);
      state.backend={auth,db,authSdk,dbSdk};
      await auth.authStateReady();
      authSdk.onAuthStateChanged(auth,user=>onAccount({user:user&&!user.isAnonymous?user:null,ready:true}));
    } catch { $("gate-status").textContent="Account service unavailable. Please reload."; }
  }
  function bootOpenAccess() {
    state.uid="open-test";
    let saved=null;
    try{saved=JSON.parse(localStorage.getItem("rod-screen:open-test")||"null");}catch{}
    state.catalog=unique(Array.isArray(saved?.items)?saved.items:[]);
    state.bookmarks=new Set(Array.isArray(saved?.bookmarks)?saved.bookmarks:[]);
    state.progress=saved?.progress && typeof saved.progress==="object"?saved.progress:{};
    try{state.showRows=localStorage.getItem("rod-screen:rows")!=="false";}catch{}
    $("gate").hidden=true;
    $("app").hidden=false;
    state.catalogLoaded=true;
    loadCatalog();
    router.start();
  }
  if(openAccess)bootOpenAccess();
  else {$("gate").hidden=false;if(navigator.onLine)connect();else $("gate-status").textContent="Offline. Connect to verify your account.";}
})();
