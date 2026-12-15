import { characters, skins } from './character-catalog.js';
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
  if(!state.castVersion){
    const legacy={stream:'stream_porcelain_club',denim:'stream_patchwork_denim',night:'stream_after_hours',retro:'rio_retro'};
    state.skin=legacy[state.skin]||state.skin;state.owned=state.owned.map(id=>legacy[id]||id);state.castVersion=1;
  }
  state.owned=[...new Set([...state.owned,...characters.map(c=>c.id)])];
  if(!skins.some(s=>s.id===state.skin))state.skin='stream_porcelain_club';
  const initialMode = state.mode;
  let game = 'tennis', mode = 'practice', toastTimer;
  const panel = $('#yardPanel'), stage=$('.cast');
  let previewSkin=state.skin, wardrobeName='locker';
  function restoreStage(){ $('.yard').append(stage);$('.yard').dataset.preview='false';window.dispatchEvent(new CustomEvent('yard-preview',{detail:state.skin})); }
  panel.addEventListener('close',restoreStage);
  function save() {
    try { localStorage.setItem(key, JSON.stringify(state)); } catch {}
    $('#coinBalance').textContent = state.coins;
  }
  function toast(text) {
    $('#yardToast').textContent = text; $('#yardToast').hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('#yardToast').hidden = true; }, 3200);
  }
  function show(title, html) {
    if(panel.contains(stage))restoreStage();
    panel.className='';
    $('#panelTitle').textContent = title; $('#panelBody').innerHTML = html;
    if (!panel.open) panel.showModal();
  }
  function action(label, name, disabled=false) {
    return `<button type="button" class="panel-action" data-action="${name}" ${disabled?'disabled':''}>${label}</button>`;
  }
  function wardrobe(name){
    wardrobeName=name;
    const skin=skins.find(s=>s.id===previewSkin)||skins[0],person=characters.find(c=>c.id===skin.character);
    const owned=state.owned.includes(skin.id),equipped=state.skin===skin.id;
    show(name==='store'?'Store':'Locker',`<section class="wardrobe-preview"><div class="preview-set" aria-hidden="true">${$('.yard-set').innerHTML}</div><div class="preview-stage"></div><div class="preview-plaque" style="--accent:${person.color}"><strong>${person.name}</strong><span>Motion <b>${person.motion}</b></span>${skin.name!=='Default'?`<small>${skin.name}</small>`:''}</div><div class="preview-actions">${action(equipped?'In use':owned?'Use':`Buy now · ${skin.cost}`,'wear',equipped||(!owned&&state.coins<skin.cost))}${!owned&&state.coins<skin.cost?`<p>Need ${skin.cost-state.coins} more coins.<br><button data-action="coins">Play games or collect your daily reward.</button></p>`:''}</div></section><section class="wardrobe-shelf"><h3><img src="art/word-characters-w.webp" alt="Characters"></h3><div class="character-row">${characters.map(c=>`<button class="character-choice" data-character="${c.id}" aria-label="Preview ${c.name}" aria-pressed="${c.id===person.id}" style="--accent:${c.color}"><img src="art/${c.icon}" alt="" width="240" height="180"><b>${c.name}</b>${(skins.find(s=>s.id===state.skin)?.character===c.id)?'<span class="in-use">In use</span>':''}</button>`).join('')}</div><h3>Skins for <span>${person.name}</span></h3><div class="skin-grid">${skins.filter(s=>s.character===person.id).map(s=>`<button class="skin-choice" data-skin="${s.id}" aria-label="Preview ${s.name}" aria-pressed="${previewSkin===s.id}"><img src="art/${s.file}" alt="" width="512" height="640" loading="lazy"><b>${s.name}</b>${state.skin===s.id?'<span class="in-use">In use</span>':!state.owned.includes(s.id)?`<span class="skin-price"><img src="art/coin-v2.webp" alt=""> ${s.cost}</span><span class="skin-lock" aria-label="Locked">▣</span>`:''}</button>`).join('')}</div><p class="device-note">${state.coins} coins · Saved on this device</p></section>`);
    panel.className='wardrobe';$('.yard').dataset.preview='true';$('.preview-stage').append(stage);
    window.dispatchEvent(new CustomEvent('yard-preview',{detail:previewSkin}));
  }
  function equip() {
    const skin=skins.find(s=>s.id===state.skin)||skins[0];
    $('.yard').dataset.skin=skin.id;
    $('.profile-card .portrait').src='art/'+characters.find(c=>c.id===skin.character).icon;
    window.dispatchEvent(new CustomEvent('yard-skin',{detail:skin.id}));
  }
  function chooseMode(next) {
    mode = next; state.mode = mode; save();
    $('.yard').dataset.mode = mode;
    const pair = mode === 'match';
    $('#playersBadge').hidden = !pair;
    $('#joinSlot').hidden = pair || game !== 'tennis';
    $('#splitButton').setAttribute('aria-label', pair ? 'Switch back to single player' : 'Split screen: two players on this screen');
    $('#splitButton').innerHTML = pair ? '<span class="solo-label">Switch back to<br>single player</span>' : '<img class="mode-art" src="art/split-two-v1.webp" alt="" width="160" height="140"><img class="mode-word" src="art/word-split-screen-v2-w.webp" alt="Split screen" width="420" height="70">';
    for (const button of document.querySelectorAll('button[data-mode]')) button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
    $('#gameSoloTab').setAttribute('aria-pressed',String(mode!=='match'));
    $('#gamePlayersTab').setAttribute('aria-pressed',String(mode==='match'));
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
    $('.tennis-emblem').hidden=saber;
    $('.saber-emblem').hidden=!saber;
    $('#joinSlot').hidden=saber||mode==='match';
    $('#splitButton').disabled=saber;
    $('#splitButton').title=saber?'Beat Saber supports one player':'';
    $('#gamePlayersTab').disabled=saber;
    $('#gameMenu').close();
    window.dispatchEvent(new CustomEvent('yard-game',{detail:game}));
  }
  function showGamePicker(){
    const dialog=$('#gameMenu');dialog.classList.add('game-picker');
    $('#gameSoloTab').setAttribute('aria-pressed',String(mode!=='match'));
    $('#gamePlayersTab').setAttribute('aria-pressed',String(mode==='match'));
    $('#gamePlayersTab').disabled=game==='beat-saber';
    for(const card of dialog.querySelectorAll('[data-pick-game]')){const selected=card.dataset.pickGame===game;card.classList.toggle('selected',selected);card.setAttribute('aria-pressed',String(selected));}
    dialog.showModal();
  }
  function showTwoPlayerGuide(){
    const dialog=$('#guide');dialog.classList.add('two-player-guide');
    $('#guideTitle').textContent='2 Players';
    $('#guideBody').innerHTML='Two of you, one camera. You both play on this device, standing side by side in front of the same camera.<br><br>You’ll need a friend right next to you, and room for both of you to move.';
    $('#guideAction').textContent='Got it';dialog.showModal();
  }
  function openPanel(name) {
    if(name==='profile') {
      const progress=state.launches%3;
      show('Profile',`<section class="profile-progress"><div class="profile-summary"><img src="art/${characters.find(c=>c.id===skins.find(s=>s.id===state.skin)?.character)?.icon||'stream-icon.webp'}" alt=""><div><h3>Solormenezes</h3><b>Level 1</b><span>${state.launches?`${Math.min(state.launches,7)}-day activity`:'New player'}</span></div></div><div class="mp-bar"><i style="width:${Math.round(progress/3*100)}%"></i><b>${progress}/3 games</b></div><p>${3-progress} game${3-progress===1?'':'s'} to your next level</p><h3>How to earn progress</h3>${[['Rail Runner','Every metre you run, and every jump and roll','About 18 MP'],['Boxing','Every punch you land, and more for a counter','About 17 MP'],['Moon Jump','Every hop','About 15 MP'],['Flappy Arms','Every pipe you flap past','About 9 MP'],['Tennis','Every ball you hit back','About 8 MP']].map(([g,d,v])=>`<div class="progress-row"><b>${g}</b><span>${d}</span><strong>${v}<small>a game</small></strong></div>`).join('')}</section>`);return;
    }
    if(name==='store'||name==='locker'){previewSkin=state.skin;wardrobe(name);}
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
  $('#splitButton').addEventListener('click',()=>{if(mode==='match')chooseMode('practice');else showTwoPlayerGuide();});
  $('#joinSlot').addEventListener('click',()=>chooseMode('match'));
  $('#gamePicker').addEventListener('click',showGamePicker);
  $('#gameSoloTab').addEventListener('click',()=>chooseMode('practice'));
  $('#gamePlayersTab').addEventListener('click',()=>mode==='match'?chooseMode('match'):showTwoPlayerGuide());
  for(const button of document.querySelectorAll('[data-pick-game]')) button.addEventListener('click',()=>chooseGame(button.dataset.pickGame));
  for(const button of document.querySelectorAll('button[data-mode]')) button.addEventListener('click',()=>chooseMode(button.dataset.mode));
  for(const button of document.querySelectorAll('[data-panel]')) button.addEventListener('click',()=>openPanel(button.dataset.panel));
  for(const button of document.querySelectorAll('[data-guide]')) button.addEventListener('click',()=>openPanel(button.dataset.guide));
  for(const dialog of document.querySelectorAll('dialog')) {
    dialog.querySelector('.close')?.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
  }
  $('#panelBody').addEventListener('click',async event=>{
    const characterButton=event.target.closest('button[data-character]');
    if(characterButton){const id=characterButton.dataset.character;previewSkin=skins.find(s=>s.id===state.skin)?.character===id?state.skin:id;wardrobe(wardrobeName);return;}
    const skinButton=event.target.closest('button[data-skin]');
    if(skinButton){previewSkin=skinButton.dataset.skin;wardrobe(wardrobeName);return;}
    const kind=event.target.closest('[data-action]')?.dataset.action;
    if(kind==='wear'){
      const skin=skins.find(s=>s.id===previewSkin);
      if(!state.owned.includes(skin.id)){if(state.coins<skin.cost)return;state.coins-=skin.cost;state.owned.push(skin.id);}
      state.skin=skin.id;save();equip();wardrobe(wardrobeName);return;
    }
    if(kind==='coins')openPanel('coins');
    if(kind==='daily') {const today=new Date().toLocaleDateString('en-CA');if(state.daily!==today){state.daily=today;state.coins+=200;save();}openPanel('coins');}
    if(kind?.startsWith('claim-')) {const id=kind.slice(6),target=id==='first'?1:3;if(state.launches>=target&&!state.claims.includes(id)){state.claims.push(id);state.coins+=id==='first'?50:100;save();}openPanel('missions');}
    if(kind==='party'||kind==='local'){chooseGame('tennis');panel.close();mode==='match'?chooseMode('practice'):showTwoPlayerGuide();}
    if(kind==='games'){panel.close();showGamePicker();}
    if(kind==='modes'){panel.close();$('#modeMenu').showModal();}
    if(kind==='camera')openPanel('camera');
    if(kind==='copy'||kind==='share') {
      const url=new URL('lobby.html',location.href);if(url.hostname==='127.0.0.1'||url.hostname==='localhost')url.href='https://SoloRMenezes.github.io/Rod-Space/tennis/lobby.html';
      try {if(kind==='share'&&navigator.share)await navigator.share({title:'Game Yard',url:url.href});else{await navigator.clipboard.writeText(url.href);toast('Game Yard link copied.');}}catch(error){if(error.name!=='AbortError')toast('Could not share. Open Game Yard in your browser and copy its address.');}
    }
  });
  $('#profileCard').addEventListener('click',()=>openPanel('profile'));
  $('#guideAction').addEventListener('click',()=>{const dialog=$('#guide');dialog.close();if(dialog.classList.contains('two-player-guide'))chooseMode('match');});
  $('#playButton').addEventListener('click',()=>{state.launches++;save();location.assign(game==='tennis'?'camera.html?mode='+mode:'../beat-saber/play.html');});
  save();equip();chooseGame(state.game);chooseMode(game === 'tennis' && initialMode === 'match' ? 'match' : 'practice');
})();
