// Shared Backrooms introduction and survival interface.
(function(){
  const presets={
    0:['00','THE YELLOW ROOMS','The Surveyor slows when watched. Stay low to move quietly.','ENTER LEVEL 00','Explore unfamiliar rooms','Avoid the Surveyor','Find a marked exit'],
    1:['01','HABITABLE ZONE','The Hound follows noise. Crouch or use water to mask your steps.','DESCEND TO LEVEL 01','Explore service routes','Avoid the Hound','Find the way down'],
    2:['02','PIPE DREAMS','The Pipe Crawler rushes when you move. Crouch or stop to slow it.','ENTER THE TUNNELS','Navigate shifting pipes','Search for supplies','Find the service gate'],
    7:['07','THALASSOPHOBIA','The Drowned reacts to movement. Stop when it surfaces.','ENTER LEVEL 07','Explore the flooded rooms','Avoid the Drowned','Find the hatch']
  };
  function build(){
    const level=Number(location.pathname.match(/backrooms-level(\d+)\.html/)?.[1]||document.documentElement.dataset.brLevel||0);
    const d=presets[level],panel=document.getElementById('instructions');
    if(!d||!panel)return;
    const items=[d[4],d[5],d[6]].map((s,i)=>'<li><b>0'+(i+1)+'</b><span>'+s+'</span></li>').join('');
    panel.innerHTML=[
      '<div class="br-menu-ambient" aria-hidden="true"><div class="br-lines"></div></div>',
      '<main class="br-menu-frame">',
      '<header class="br-menu-top"><div class="br-brand"><span class="br-brand-mark">B<span>_</span></span><span>ROD SPACE<small>EXPERIMENTAL ARCHIVES</small></span></div>',
      '<span class="br-top-ref">ANOMALOUS LOCATION / SECTOR '+d[0]+'</span><span class="br-signal">● &nbsp; SIGNAL LOST</span></header>',
      '<div class="br-menu-main"><section class="br-menu-story">',
      '<div class="br-topline"><span>CLASSIFIED FIELD RECORD</span><span>ENTRY '+d[0]+' / 05</span></div>',
      '<div class="br-menu-title"><span>THE</span><h1>BACK<br><em>ROOMS</em></h1></div>',
      '<div class="br-level-marker"><span></span> LEVEL '+d[0]+' &nbsp; / &nbsp; '+d[1]+'</div>',
      '<p class="br-lead">'+d[2]+'</p>',
      '<div class="br-menu-action"><button id="start-btn" class="br-start" type="button"><span><small>READY TO DESCEND?</small><strong>'+d[3]+'</strong></span><span class="br-start-arrow">↗</span></button>',
      '<span class="br-entry-note">Every entry is different.<br>There is no reliable map.</span></div></section>',
      '<aside class="br-menu-panel"><div class="br-panel-header">FIELD GUIDE <span>01 / SURVIVAL</span></div>',
      '<div class="br-survey" aria-hidden="true"><div class="br-survey-cross"></div><div class="br-survey-pulse"></div>',
      '<div class="br-survey-text">LOCATION UNKNOWN <b>?</b></div></div>',
      '<div class="br-panel-label">YOUR OBJECTIVES <span>— '+d[1]+'</span></div>',
      '<ol class="br-tasks">'+items+'</ol>',
      '<div class="br-alert"><b>!</b><span>The environment is unstable.<br>Do not trust the silence.</span></div>',
      '<div class="br-controls-title">CONTROLS <span>QUICK REFERENCE</span></div>',
      '<div class="br-hotkeys"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> MOVE</span>',
      '<span><kbd>SHIFT</kbd> SPRINT</span><span><kbd>C</kbd> CROUCH</span>',
      '<span><kbd>F</kbd> LIGHT</span><span><kbd>E</kbd> INTERACT</span></div>',
      '<div class="br-control-note">If pointer lock is unavailable, click and drag to look. Adjust sensitivity below.</div>',
      '<details class="br-settings"><summary>SETTINGS</summary><div class="br-settings-grid">',
      '<label>Look sensitivity<select id="br-sensitivity"><option value="0.7">Low</option><option value="1">Normal</option><option value="1.4">High</option></select></label>',
      '<label><input id="br-mute-audio" type="checkbox"> Mute threat sounds</label>',
      '<label><input id="br-reduced-effects" type="checkbox"> Reduce visual effects</label>',
      '</div></details></aside></div>',
      '<footer class="br-menu-footer"><span>ROD SPACE / BACKROOMS SIMULATION</span>',
      '<span>PROCEDURAL ENVIRONMENT · RUN-BASED EXPLORATION</span><span>REV. 02</span></footer>',
      '</main>'
    ].join('');
    panel.classList.add('br-menu-enhanced');
    const prefs=window.BackroomsUpgrade?.settings||{lookSensitivity:1,muteAudio:false,reducedEffects:false};
    const sensitivity=document.getElementById('br-sensitivity');
    const mute=document.getElementById('br-mute-audio');
    const reduced=document.getElementById('br-reduced-effects');
    if(sensitivity)sensitivity.value=String(prefs.lookSensitivity);
    if(mute)mute.checked=!!prefs.muteAudio;
    if(reduced)reduced.checked=!!prefs.reducedEffects;
    const save=()=>window.BackroomsUpgrade?.setSettings({
      lookSensitivity:Number(sensitivity?.value)||1,
      muteAudio:!!mute?.checked,
      reducedEffects:!!reduced?.checked
    });
    sensitivity?.addEventListener('change',save);
    mute?.addEventListener('change',save);
    reduced?.addEventListener('change',save);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build,{once:true});
  else build();
})();
