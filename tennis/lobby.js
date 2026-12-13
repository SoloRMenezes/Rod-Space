(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const key = 'rodspace.gameyard.v1';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch {}
  const state = { coins: 0, owned: ['stream', 'rio'], skin: 'stream', launches: 0, claims: [], game: 'tennis', mode: 'practice', ...saved };
  state.coins = Number.isFinite(state.coins) ? Math.max(0, Math.floor(state.coins)) : 0;
  state.owned = Array.isArray(state.owned) ? state.owned : ['stream', 'rio'];
  state.claims = Array.isArray(state.claims) ? state.claims : [];
  const initialMode = state.mode;
  const skins = [
    {id:'stream',name:'Stream',file:'motions.outfit.stream_porcelain_club.webp',cost:0},
    {id:'rio',name:'Rio',file:'motions.outfit.rio.webp',cost:0},
    {id:'denim',name:'Patchwork Denim',file:'motions.outfit.stream_patchwork_denim.webp',cost:150},
    {id:'night',name:'After Hours',file:'motions.outfit.stream_after_hours.webp',cost:200},
    {id:'retro',name:'Retro Track Club',file:'motions.outfit.rio_retro.webp',cost:150}
  ];
  let game = 'tennis', mode = 'practice', toastTimer;
  const panel = $('#yardPanel');
  function save() {
    try { localStorage.setItem(key, JSON.stringify(state)); } catch {}
    $('#coinBalance').textContent = state.coins;
  }
  function toast(text) {
    $('#yardToast').textContent = text; $('#yardToast').hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('#yardToast').hidden = true; }, 3200);
  }
  function show(title, html) {
    $('#panelTitle').textContent = title; $('#panelBody').innerHTML = html;
    if (!panel.open) panel.showModal();
  }
  function action(label, name, disabled=false) {
    return `<button type="button" class="panel-action" data-action="${name}" ${disabled?'disabled':''}>${label}</button>`;
  }
  function skinCards(store=false) {
    return `<div class="skin-grid">${skins.filter(s => store || state.owned.includes(s.id)).map(s => {
      const owned=state.owned.includes(s.id);
      return `<button class="skin-choice" data-skin="${s.id}" aria-pressed="${state.skin===s.id}" type="button"><img src="art/${s.file}" alt="${s.name}" width="512" height="640"><b>${s.name}</b><span>${owned?(state.skin===s.id?'In use':'Wear'):`${s.cost} coins`}</span></button>`;
    }).join('')}</div>`;
  }
  function equip() {
    const skin=skins.find(s=>s.id===state.skin)||skins[0];
    $('#playerOne').src='art/'+skin.file;
    $('#playerOne').alt='Player one, '+skin.name;
  }
  function chooseMode(next) {
    mode = next; state.mode = mode; save();
    $('.yard').dataset.mode = mode;
    const pair = mode === 'match';
    $('#playerTwo').hidden = !pair;
    $('#playersBadge').hidden = !pair;
    $('#joinSlot').hidden = pair || game !== 'tennis';
    $('#splitButton').setAttribute('aria-label', pair ? 'Switch back to single player' : 'Split screen: two players on this screen');
    $('#splitButton').innerHTML = pair ? '<span class="solo-label">Switch back to<br>single player</span>' : '<img class="mode-art" src="art/split-two-v1.webp" alt="" width="160" height="140"><img class="mode-word" src="art/word-split-screen-v2-w.webp" alt="Split screen" width="420" height="70">';
    for (const button of document.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
    $('#modeMenu').close();
    window.dispatchEvent(new CustomEvent('yard-mode',{detail:mode}));
  }
  function chooseGame(next) {
    game = next === 'beat-saber' ? 'beat-saber' : 'tennis'; state.game = game; save();
    const saber=game==='beat-saber';
    if(saber) chooseMode('practice');
    $('.yard').dataset.game=game;
    $('#gamePicker').classList.toggle('saber-option',saber);
    $('#gamePicker').classList.toggle('tennis-option',!saber);
    $('#gamePicker').setAttribute('aria-label','Change selected game. Current game: '+(saber?'Beat Saber':'Tennis'));
    $('#gameName').innerHTML=saber?'Beat Saber':'<img src="art/mode-tennis-v2-title-1.webp" alt="Tennis" width="400" height="100">';
    $('#gamePicker .game-emblem').hidden=saber;
    $('#joinSlot').hidden=saber||mode==='match';
    $('#splitButton').disabled=saber;
    $('#splitButton').title=saber?'Beat Saber supports one player':'';
    $('#gameMenu').close();
    window.dispatchEvent(new CustomEvent('yard-game',{detail:game}));
  }
  function openPanel(name) {
    if(name==='store') show('Store',`<p>Spend coins earned in Game Yard on character looks. Balance: <strong>${state.coins}</strong>. Saved on this device.</p>${skinCards(true)}`);
    if(name==='locker') show('Locker',`<p>Choose your character.</p>${skinCards()}`);
    if(name==='coins') {
      const today=new Date().toLocaleDateString('en-CA');
      show('Free coins',`<p>Collect 200 Game Yard coins once each day. Coins and cosmetics are saved on this device.</p><div class="panel-actions">${action(state.daily===today?'Collected today':'Collect 200 coins','daily',state.daily===today)}</div>`);
    }
    if(name==='missions') show('Missions',`<p>Game Yard progress on this device.</p>${[{id:'first',title:'Launch your first game',target:1,reward:50},{id:'three',title:'Launch three game sessions',target:3,reward:100}].map(m=>`<div class="mission-row"><span>${m.title}<br><small>${Math.min(state.launches,m.target)} / ${m.target} · ${m.reward} coins</small></span>${action(state.claims.includes(m.id)?'Claimed':'Claim','claim-'+m.id,state.launches<m.target||state.claims.includes(m.id))}</div>`).join('')}`);
    if(name==='friend') show('Invite',`<p>Send your friend the Game Yard page. This link opens the game; it does not create an online room.</p><div class="panel-actions">${action('Copy game link','copy')}${action('Share','share')}</div>`);
    if(name==='party') show('Party',`<p>${mode==='match'?'Two players are ready on this screen. Each player stands in one half of the camera view.':'Play Tennis with a second player on this screen. Both players share one camera.'}</p><div class="panel-actions">${action(mode==='match'?'Play solo':'Add second player','party')}${action('Choose game','games')}</div>`);
    if(name==='online') show('Online',`<p>Online camera matches are not connected in this build. You can play Tennis together on one screen.</p><div class="panel-actions">${action('Play on this screen','local')}</div>`);
    if(name==='settings') show('Menu',`<div class="panel-actions">${action('Choose game','games')}${action('Game mode','modes')}${action('Camera setup','camera')}<a class="panel-action" href="../index.html">Rod Space</a></div>`);
    if(name==='camera') show('Camera setup','<p>Prop up your screen and step back until your hands and shoulders fit in view. Face a light source. Your camera starts only after you select Play and Start camera.</p>');
  }
  $('#splitButton').addEventListener('click',()=>chooseMode(mode==='match'?'practice':'match'));
  $('#joinSlot').addEventListener('click',()=>chooseMode('match'));
  $('#gamePicker').addEventListener('click',()=>$('#gameMenu').showModal());
  for(const button of document.querySelectorAll('[data-pick-game]')) button.addEventListener('click',()=>chooseGame(button.dataset.pickGame));
  for(const button of document.querySelectorAll('[data-mode]')) button.addEventListener('click',()=>chooseMode(button.dataset.mode));
  for(const button of document.querySelectorAll('[data-panel]')) button.addEventListener('click',()=>openPanel(button.dataset.panel));
  for(const button of document.querySelectorAll('[data-guide]')) button.addEventListener('click',()=>openPanel(button.dataset.guide));
  for(const dialog of document.querySelectorAll('dialog')) {
    dialog.querySelector('.close')?.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
  }
  $('#panelBody').addEventListener('click',async event=>{
    const skinButton=event.target.closest('[data-skin]');
    if(skinButton){
      const skin=skins.find(s=>s.id===skinButton.dataset.skin);
      if(!state.owned.includes(skin.id)) {
        if(state.coins<skin.cost){toast('Not enough coins. Collect your daily reward or complete a mission.');return;}
        state.coins-=skin.cost;state.owned.push(skin.id);
      }
      state.skin=skin.id;save();equip();openPanel('locker');return;
    }
    const kind=event.target.closest('[data-action]')?.dataset.action;
    if(kind==='daily') {const today=new Date().toLocaleDateString('en-CA');if(state.daily!==today){state.daily=today;state.coins+=200;save();}openPanel('coins');}
    if(kind?.startsWith('claim-')) {const id=kind.slice(6),target=id==='first'?1:3;if(state.launches>=target&&!state.claims.includes(id)){state.claims.push(id);state.coins+=id==='first'?50:100;save();}openPanel('missions');}
    if(kind==='party'||kind==='local'){chooseGame('tennis');chooseMode(kind==='local'||mode!=='match'?'match':'practice');panel.close();}
    if(kind==='games'){panel.close();$('#gameMenu').showModal();}
    if(kind==='modes'){panel.close();$('#modeMenu').showModal();}
    if(kind==='camera')openPanel('camera');
    if(kind==='copy'||kind==='share') {
      const url=new URL('lobby.html',location.href);if(url.hostname==='127.0.0.1'||url.hostname==='localhost')url.href='https://solormenezes.github.io/Rod-Space/tennis/lobby.html';
      try {if(kind==='share'&&navigator.share)await navigator.share({title:'Game Yard',url:url.href});else{await navigator.clipboard.writeText(url.href);toast('Game Yard link copied.');}}catch(error){if(error.name!=='AbortError')toast('Could not share. Open Game Yard in your browser and copy its address.');}
    }
  });
  $('#playButton').addEventListener('click',()=>{state.launches++;save();location.assign(game==='tennis'?'camera.html?mode='+mode:'../beat-saber/play.html');});
  save();equip();chooseGame(state.game);chooseMode(game === 'tennis' && initialMode === 'match' ? 'match' : 'practice');
})();
