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
  const bg = url => url ? 'background-image:url('+JSON.stringify(url)+')' : "";
  const typeLabel = item => item.type==="series" ? "TV show" : "Movie";
  const unique = items => [...new Map(items.filter(x=>x && x.moviedb_id && ["movie","series"].includes(x.type)).map(x=>[key(x),x])).values()];
  const api = "https://v3-cinemeta.strem.io";
  async function getJSON(url) {
    const response = await fetch(url);
    if (!response.ok) throw Error("Catalog unavailable");
    return response.json();
  }
  // Fetch the public seed while the account service connects.
  const catalogSeed=getJSON("./catalog.json").catch(()=>[]);
  let artworkObserver=null;
  function loadArtwork(img) {
    if(img.hasAttribute("src") || !img.dataset.artSrc)return;
    img.onload=()=>{
      const reveal=()=>img.classList.add("ready");
      if(img.decode)img.decode().then(reveal,reveal);
      else reveal();
    };
    img.onerror=()=>img.classList.add("failed");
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
  async function loadCatalog() {
    try {
      const seed = await catalogSeed;
      state.catalog=unique([...seed,...state.catalog]);
      render();
    } catch {}
    const results=await Promise.allSettled(["movie","series"].map(type=>getJSON(api+"/catalog/"+type+"/top.json")));
    const fresh=results.flatMap(r=>r.status==="fulfilled" ? r.value.metas||[] : []);
    if(fresh.length) {
      state.catalog=unique([...state.catalog.slice(0,4),...fresh,...state.catalog]);
      if(state.page==="home" && !$("modal").open && $("main").scrollTop<120)render();
    }
    if(!state.catalog.length) $("main").innerHTML='<div class="inner-page"><h1>Catalog unavailable</h1><p class="status">Check your connection and reload.</p></div>';
  }
  function card(item) {
    const id=key(item), saved=state.bookmarks.has(id);
    return '<div class="card-wrap"><button class="card" data-detail="'+esc(id)+'"><span class="card-art">'+(art(item)?'<img class="card-image" data-art-src="'+esc(art(item))+'" alt="" decoding="async">':"")+'</span><span class="card-title">'+esc(title(item))+'</span><span class="card-meta">'+esc(typeLabel(item))+' · '+esc((item.year||"").slice(0,4))+(item.imdbRating?' · ★ '+esc(item.imdbRating):"")+'</span></button><button class="save-btn '+(saved?"saved":"")+'" data-save="'+esc(id)+'" aria-label="'+(saved?"Remove bookmark":"Bookmark")+'">'+icon("bookmark")+'</button></div>';
  }
  function row(name,items,index,tools="") {
    if(!items.length && !tools)return "";
    return '<section class="row"><div class="row-head"><h2>'+esc(name)+'</h2>'+tools+'<div class="row-controls"><button data-scroll="'+index+':-1" aria-label="Scroll left">'+icon("left")+'</button><button data-scroll="'+index+':1" aria-label="Scroll right">'+icon("right")+'</button></div></div><div class="rail" id="rail-'+index+'">'+items.map(card).join("")+'</div></section>';
  }
  function renderHome(heroOnly=false) {
    const all=state.catalog;
    if(!all.length)return '<div class="inner-page"><p class="status">Loading catalog…</p></div>';
    const featured=all.slice(0,3), item=featured[state.hero%featured.length];
    const logo=item.logo && /^https:\/\//.test(item.logo) ? '<img class="title-logo" src="'+esc(item.logo)+'" alt="'+esc(title(item))+'">' : "";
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
    const hero='<section class="hero"><div class="hero-bg" style="'+esc(bg(art(item)))+'"></div><div class="particle" aria-hidden="true"></div><div class="hero-content">'+(logo||'<h1>'+esc(title(item))+'</h1>')+
      '<div class="meta"><span class="rating">★ '+esc(item.imdbRating||"—")+'</span><span>•</span><span>'+esc((item.year||"").slice(0,4))+'</span><span>•</span><span>'+esc(typeLabel(item))+'</span></div>'+
      '<p class="hero-desc">'+esc(item.description||"")+'</p><div class="actions"><button class="primary" data-play="'+esc(key(item))+'">'+icon("play")+' Play Now</button><button class="secondary" data-detail="'+esc(key(item))+'">'+icon("info")+' More Info</button></div></div>'+
      '<div class="hero-next">'+featured.map((x,i)=>i===state.hero?"":'<button class="next-tile '+(i===state.hero?"active":"")+'" data-hero="'+i+'" style="'+esc(bg(art(x)))+'"><span>'+esc(title(x))+'</span></button>').join("")+'</div>'+
      '<div class="genres">'+genres.slice(0,7).map(g=>'<button class="chip" data-genre="'+esc(g)+'">'+esc(g)+'</button>').join("")+'<button class="chip" data-more-genres>+ More</button></div></section>';
    return heroOnly?hero:hero+
      '<div class="rows">'+(state.showRows?rows.map((r,i)=>row(r[0],r[1],i,r[2])).join(""):"")+'</div>';
  }
  function refreshHero() {
    const current=document.querySelector(".hero");
    if(!current)return;
    const template=document.createElement("template");
    template.innerHTML=renderHome(true);
    if(template.content.firstElementChild)current.replaceWith(template.content.firstElementChild);
  }
  function renderGrid() {
    let list=state.catalog;
    let heading={discover:"Discover",search:"Search",bookmarks:"Bookmarks",tv:"TV Shows"}[state.page];
    if(state.page==="bookmarks")list=list.filter(x=>state.bookmarks.has(key(x)));
    if(state.page==="tv")list=list.filter(x=>x.type==="series");
    if(state.page==="search" && state.query) list=unique([...state.searchResults,...list.filter(x=>(title(x)+" "+(x.genre||[]).join(" ")).toLowerCase().includes(state.query.toLowerCase()))]);
    if(state.page==="discover") {
      if(state.filter!=="All")list=list.filter(x=>x.type===(state.filter==="Movies"?"movie":"series"));
      if(state.genre!=="All")list=list.filter(x=>x.genre?.includes(state.genre));
    }
    const filters=state.page==="discover" ? '<div class="page-filters">'+["All","Movies","TV Shows"].map(f=>'<button class="chip '+(state.filter===f?"active":"")+'" data-filter="'+esc(f)+'">'+esc(f)+'</button>').join("")+'</div><div class="page-filters">'+["All",...genres].map(g=>'<button class="chip '+(state.genre===g?"active":"")+'" data-genre="'+esc(g)+'">'+esc(g)+'</button>').join("")+'</div>' : "";
    return '<section class="inner-page"><h1 class="page-title">'+heading+'</h1>'+
      (state.page==="search"?'<label class="search-label" for="query">Search movies and TV shows</label><input id="query" class="field" placeholder="Search movies and TV shows" value="'+esc(state.query)+'" autocomplete="off">':"")+filters+
      (state.page==="search" && state.searchStatus==="loading"?'<p class="status" role="status">Searching…</p>':state.page==="search" && state.searchStatus==="error"?'<p class="status" role="status">Online search unavailable. Check your connection and try again.</p>':state.page==="search" && state.searchStatus==="partial"?'<p class="status" role="status">Some online results could not be loaded. Try again to see more.</p>':"")+
      '<div class="grid-cards">'+list.map(card).join("")+'</div>'+(!list.length && !(state.page==="search" && ["loading","error","partial"].includes(state.searchStatus))?'<p class="empty">'+(state.page==="bookmarks"?"No bookmarks yet.":"No titles found.")+'</p>':"")+'</section>';
  }
  let searchTimer=0, searchRevision=0;
  async function searchCatalog(query, revision) {
    try {
      const results=await Promise.allSettled(["movie","series"].map(t=>getJSON(api+"/catalog/"+t+"/top/search="+encodeURIComponent(query)+".json")));
      const previews=results.flatMap(r=>r.status==="fulfilled" ? r.value.metas||[] : []).slice(0,20);
      const full=await Promise.allSettled(previews.map(x=>getJSON(api+"/meta/"+x.type+"/"+encodeURIComponent(x.imdb_id||x.id)+".json")));
      if(revision!==searchRevision || state.page!=="search")return;
      const failed=results.some(r=>r.status==="rejected") || full.some(r=>r.status==="rejected");
      const unavailable=results.every(r=>r.status==="rejected") || (previews.length>0 && full.every(r=>r.status==="rejected"));
      state.searchStatus=unavailable?"error":failed?"partial":"done";
      state.searchResults=unique(full.filter(r=>r.status==="fulfilled").map(r=>r.value.meta));
      state.catalog=unique([...state.catalog,...state.searchResults]);
      const input=$("query"), focused=document.activeElement, pos=input?.selectionStart;
      const detail=focused?.dataset?.detail, saved=focused?.dataset?.save;
      render();
      if(focused===input && pos!==undefined){$("query")?.focus();$("query")?.setSelectionRange(pos,pos);}
      else if(detail || saved){
        const selector=detail?"[data-detail]":"[data-save]";
        [...document.querySelectorAll(selector)].find(el=>detail?el.dataset.detail===detail:el.dataset.save===saved)?.focus();
      }
    } catch {
      if(revision!==searchRevision || state.page!=="search")return;
      state.searchStatus="error";
      render();
    }
  }
  function render() {
    if(!state.uid)return;
    $("main").innerHTML=state.page==="home"?renderHome():renderGrid();
    observeArtwork();
    document.querySelectorAll("[data-page]").forEach(b=>{
      const active=b.dataset.page===state.page;
      b.classList.toggle("active",active);
      if(active)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");
    });
    if(state.page==="search") {
      const input=$("query");
      input?.addEventListener("input",()=>{
        state.query=input.value;
        state.searchResults=[];clearTimeout(searchTimer);const revision=++searchRevision;
        state.searchStatus=state.query.trim().length>=2?"loading":"idle";
        if(state.searchStatus==="loading")searchTimer=setTimeout(()=>searchCatalog(state.query.trim(),revision),350);
        const pos=input.selectionStart;
        render();
        $("query")?.focus();
        $("query")?.setSelectionRange(pos,pos);
      });
    }
  }
  function navigate(page) {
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
    stopPlayback();
    $("modal").classList.remove("theater","detail-overlay");
    $("modal-body").innerHTML=html;
    const heading=$("modal-body").querySelector("h2");
    $("modal").setAttribute("aria-label",heading?.textContent || "RodScreen");
    if(!$("modal").open)$("modal").showModal();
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
  async function details(id,play=false) {
    const item=find(id);
    if(!item)return;
    state.detail=id;
    const logo=item.logo && /^https:\/\//.test(item.logo) ? '<img class="detail-logo" src="'+esc(item.logo)+'" alt="'+esc(title(item))+'">' : '<h2>'+esc(title(item))+'</h2>';
    openModal('<div class="detail-hero" style="'+esc(bg(art(item)))+'"><button class="modal-close" data-close aria-label="Close">×</button><div class="detail-hero-content">'+logo+
      '<div class="meta"><span class="rating">★ '+esc(item.imdbRating||"—")+'</span><span>•</span><span>'+esc((item.year||"").slice(0,4))+'</span><span>•</span><span>'+esc(typeLabel(item))+'</span></div>'+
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
    try {
      const data=await getJSON(api+"/meta/series/"+encodeURIComponent(item.imdb_id||item.id)+".json");
      if(state.detail!==id || !$("episodes"))return;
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
      if(state.detail!==id || !$("episodes"))return;
      $("episodes").innerHTML='<div class="episode-controls"><label>Season <select id="season">'+Array.from({length:30},(_,i)=>'<option>'+(i+1)+'</option>').join("")+'</select></label><label>Episode <select id="episode">'+Array.from({length:50},(_,i)=>'<option>'+(i+1)+'</option>').join("")+'</select></label></div><p class="status">Episode list unavailable. Select a season and episode.</p>';
      $("start-play").disabled=false;
      $("start-play").onclick=()=>player(item,Number($("season").value),Number($("episode").value));
      if(play)$("start-play").click();
    }
  }
  let activePlayback=null, playbackTimer=0, fullscreenNoticeTimer=0, helpRequested=false;
  function stopPlayback() {
    clearTimeout(playbackTimer);
    clearTimeout(fullscreenNoticeTimer);
    activePlayback=null;
    helpRequested=false;
  }
  function player(item,season=1,episode=1) {
    const id=key(item), saved=state.progress[id];
    const start=saved && (item.type==="movie" || (saved.season===season && saved.episode===episode)) ? Math.floor(saved.timestamp||0):0;
    const url="https://player.videasy.org/"+(item.type==="movie"?"movie/"+item.moviedb_id:"tv/"+item.moviedb_id+"/"+season+"/"+episode)+"?"+new URLSearchParams({progress:String(start),color:"AAB8FF",overlay:"true",nextEpisode:"true",episodeSelector:"true",autoplayNextEpisode:"true"});
    stopPlayback();
    state.detail=id;
    openModal('<div class="theater-stage" style="'+esc(bg(art(item)))+'"><iframe src="'+esc(url)+'" title="Videasy player" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>'+
      '<div class="theater-loading" role="status" style="'+esc(bg(art(item)))+'"><div class="loading-center"><span class="loading-spinner"></span><strong>Opening '+esc(title(item))+'</strong><span>Connecting to Videasy</span></div></div>'+
      '<div class="theater-top"><button class="theater-round" data-detail="'+esc(id)+'" aria-label="Back to details">'+icon("left")+'</button><div class="theater-name"><strong>'+esc(title(item))+'</strong><span>'+esc(item.type==="series"?"Season "+season+" · Episode "+episode:"Movie")+'</span></div>'+
      '<div class="theater-tools"><button class="theater-round" data-player-help aria-label="Player help" title="Player help">'+icon("info")+'</button><button class="theater-round" data-save="'+esc(id)+'" aria-label="Toggle bookmark" aria-pressed="'+state.bookmarks.has(id)+'">'+icon("bookmark")+'</button>'+
      '<button class="theater-round" data-fullscreen aria-label="Enter fullscreen" title="Enter fullscreen">⛶</button></div></div>'+
      '<div class="fullscreen-notice" role="status" hidden></div>'+
      '<div class="theater-hint" hidden><span>Video blank? Finish any verification in Videasy.</span><button data-retry-player>Reload</button><a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Open Videasy ↗</a><button data-dismiss-hint aria-label="Dismiss help">×</button></div></div>');
    $("modal").setAttribute("aria-label",title(item)+" player");
    const frame=document.querySelector(".theater-stage iframe");
    const cover=document.querySelector(".theater-loading");
    frame.addEventListener("load",()=>cover?.remove(),{once:true});
    activePlayback={item,season,episode};
    $("modal").classList.add("theater");
    playbackTimer=setTimeout(()=>{
      if(!activePlayback)return;
      cover?.remove();
      document.querySelector(".theater-hint")?.removeAttribute("hidden");
    },8000);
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
    try{const response=await getJSON(api+"/meta/"+item.type+"/"+encodeURIComponent(item.imdb_id||item.id)+".json");meta={...item,...response.meta};}catch{}
    if(state.detail!==id || $("detail-extra")!==extra || extra.hidden || !document.querySelector('[data-info-tab="'+index+'"]')?.classList.contains("selected"))return;
    if(index===1){
      const cast=Array.isArray(meta.cast)?meta.cast:[];
      extra.innerHTML=cast.length?'<div class="cast-list">'+cast.map(c=>'<span>'+esc(c)+'</span>').join("")+'</div>':'<p class="status">Cast information unavailable.</p>';
    }else{
      const fields=[["Type",typeLabel(item)],["Year",meta.year],["Runtime",meta.runtime],["Genres",(meta.genre||[]).join(", ")],["Director",Array.isArray(meta.director)?meta.director.join(", "):meta.director],["IMDb rating",meta.imdbRating]];
      extra.innerHTML='<dl class="title-facts">'+fields.filter(f=>f[1]).map(f=>'<div><dt>'+esc(f[0])+'</dt><dd>'+esc(f[1])+'</dd></div>').join("")+'</dl>';
    }
  }

  function persist() {
    if(!state.uid)return;
    const uid=state.uid;
    const payload={bookmarks:[...state.bookmarks],progress:state.progress,items:state.catalog.filter(x=>state.bookmarks.has(key(x))||state.progress[key(x)])};
    try{localStorage.setItem("rod-screen:"+state.uid,JSON.stringify(payload));}catch{}
    clearTimeout(persist.timer);
    persist.timer=setTimeout(async()=>{
      if(state.uid!==uid || !state.backend)return;
      const {db,dbSdk}=state.backend;
      try{await dbSdk.setDoc(dbSdk.doc(db,"cinemaUsers",uid),{value:JSON.stringify(payload).slice(0,180000),updatedAt:dbSdk.serverTimestamp()});}catch{}
    },500);
  }
  window.addEventListener("message",event=>{
    if(event.origin!=="https://player.videasy.org" || !state.uid || !state.detail || typeof event.data!=="string")return;
    if(event.source!==document.querySelector(".theater-stage iframe")?.contentWindow)return;
    try {
      const p=JSON.parse(event.data), item=find(state.detail);
      if(!item || String(p.id)!==String(item.moviedb_id) || !Number.isFinite(p.timestamp) || !Number.isFinite(p.progress))return;
      clearTimeout(playbackTimer);
      if(!helpRequested)document.querySelector(".theater-hint")?.setAttribute("hidden","");
      state.progress[key(item)]={timestamp:Math.max(0,p.timestamp),progress:Math.min(100,Math.max(0,p.progress)),season:Number(p.season)||1,episode:Number(p.episode)||1};
      persist();
    }catch{}
  });
  document.addEventListener("click",event=>{
    const b=event.target.closest("button,a.brand");
    if(!b)return;
    const d=b.dataset;
    if(b.matches("a.brand")){event.preventDefault();navigate("home");}
    else if(d.page)navigate(d.page);
    else if(d.infoTab!==undefined)infoTab(Number(d.infoTab));
    else if(d.retryPlayer!==undefined && activePlayback){const p=activePlayback;player(p.item,p.season,p.episode);}
    else if(d.playerHelp!==undefined){
      const hint=document.querySelector(".theater-hint");
      if(hint){helpRequested=hint.hidden;hint.hidden=!helpRequested;}
    }
    else if(d.dismissHint!==undefined){helpRequested=false;document.querySelector(".theater-hint")?.setAttribute("hidden","");}
    else if(d.fullscreen!==undefined)togglePlayerFullscreen();
    else if(d.close!==undefined)closeModal();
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
      persist();render();
      if($("modal").classList.contains("theater"))b.setAttribute("aria-pressed",String(state.bookmarks.has(d.save)));
      else if($("modal").open && state.detail)details(state.detail);
    }
    else if(b.id==="search-open")navigate("search");
    else if((b.id==="random" || b.id==="settings-random") && state.catalog.length)details(key(state.catalog[Math.floor(Math.random()*state.catalog.length)]));
    else if(b.id==="layout" || b.id==="settings-layout")openModal(modalHead("Home layout")+'<div class="modal-content"><label class="setting-row">Show catalog rows <input id="rows-toggle" type="checkbox" '+(state.showRows?"checked":"")+'></label></div>');
    else if(b.id==="notifications")openModal(modalHead("New releases")+'<div class="modal-content">'+state.catalog.filter(x=>Number((x.year||"").slice(0,4))>=new Date().getFullYear()).slice(0,8).map(x=>'<p><button class="secondary" data-detail="'+esc(key(x))+'">'+esc(title(x))+'</button></p>').join("")+'</div>');
    else if(b.id==="settings")openModal(modalHead("RodScreen settings")+'<div class="modal-content"><p>Your access is linked to your Rod Space account.</p><div class="actions"><button class="secondary mobile-setting" id="settings-random">Surprise me</button><button class="secondary mobile-setting" id="settings-layout">Home layout</button><button class="secondary" id="settings-signout">Sign out</button><a class="secondary" href="../">Rod Space</a></div></div>');
    else if(b.id==="settings-signout")state.backend.authSdk.signOut(state.backend.auth).then(closeModal);
  });
  document.addEventListener("change",event=>{
    if(event.target.id==="rows-toggle"){state.showRows=event.target.checked;try{localStorage.setItem("rod-screen:rows",String(state.showRows));}catch{}render();}
  });
  document.addEventListener("keydown",event=>{
    if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"&&state.uid){event.preventDefault();navigate("search");}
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
    state.uid=null;state.bookmarks=new Set();state.progress={};state.catalog=[];state.catalogLoaded=false;state.searchResults=[];
    $("app").hidden=true;$("gate").hidden=false;
    closeModal();
    if(!ready){$("gate-status").textContent="Connecting to Rod Space…";return;}
    if(!user){$("account").textContent="Rod Space account";$("account").onclick=openAccount;$("gate-status").textContent="Use the account you already use on Rod Space.";return;}
    try {
      const backend=state.backend;
      const {db,dbSdk}=backend;
      await dbSdk.getDocFromServer(dbSdk.doc(db,"cinemaAccess","gate"));
      const uid=user.uid;
      if(backend.auth.currentUser?.uid!==uid)return;
      state.uid=uid;
      let saved=null;
      try{saved=JSON.parse(localStorage.getItem("rod-screen:"+uid)||"null");}catch{}
      try{const cloud=await dbSdk.getDoc(dbSdk.doc(db,"cinemaUsers",uid));if(cloud.exists())saved=JSON.parse(cloud.data().value);}catch{}
      if(backend.auth.currentUser?.uid!==uid)return;
      state.catalog=unique([...state.catalog,...(Array.isArray(saved?.items)?saved.items:[])]);
      state.bookmarks=new Set(Array.isArray(saved?.bookmarks)?saved.bookmarks:[]);
      state.progress=saved?.progress && typeof saved.progress==="object"?saved.progress:{};
      try{state.showRows=localStorage.getItem("rod-screen:rows")!=="false";}catch{}
      $("gate").hidden=true;$("app").hidden=false;
      if(!state.catalogLoaded){state.catalogLoaded=true;loadCatalog();}else render();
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
  connect();
})();
