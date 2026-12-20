import {fitAxes,fitStep,fitLimit,fitValue,fitOffsets} from './equipment-fit.js';
import { races,raceModel,isKnownClass,normalizeClass } from './character-catalogue.js';
import { ensureCharacterSkin } from './character-library.js';
import { characterIcon } from './character-icons.js';
import { animationSlots, animationChoices, gameplayClip } from './animation-options.js';
import * as THREE from 'three';
import { t } from './locale.js';

import { classes, selectedSkin } from './appearance.js';
import { faceForType,faces,hairs,facialHairs,eyebrows,skinColours,orcColours,hairColours,outfitColours,boneColours,eyeColours,bodyTypes,withAppearanceDefaults } from './character-options.js';

const storageKey='vaelwyn-mini-character-v3';
function migrateOutfit(outfit) {
  for(const cls of classes) {
    const skin=cls.skins.find(s=>s.outfit===outfit && !s.cosmetic);
    if(skin)return {classId:cls.id,skinId:skin.id};
  }
  return {classId:'Mage',skinId:'Mage'};
}
export function loadAppearance() {
  const fallback={type:'male',face:'rogue',classId:'Mage',skinId:'Mage'};
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey));
    if(saved?.classId==='SkellyWarrior' || saved?.skinId==='BoneBarbarian') {
      saved.classId='Warrior';saved.skinId='Warrior';
    }
    if(saved?.classId==='SkellyMinion' || saved?.skinId==='BoneRanger') {
      saved.classId='Warrior';saved.skinId='Warrior';
    }
    if(saved && isKnownClass(saved.classId)) {
      const normalized=withAppearanceDefaults(saved);
      return normalized;
    }
    const previous=JSON.parse(localStorage.getItem('vaelwyn-mini-character-v2'));
    if(previous)return withAppearanceDefaults({...previous,...migrateOutfit(previous.outfit)});
    const old=JSON.parse(localStorage.getItem('vaelwyn-mini-character-v1'));
    if(old) {
      return withAppearanceDefaults({...migrateOutfit(old.model)});
    }
  } catch {}
  return withAppearanceDefaults(fallback);
}

export function createCustomizer({makeActor,onApply}) {
  const card=document.getElementById('character-card'),dialog=document.getElementById('customizer');
  const menuHost=document.getElementById('menu-character-preview'),host=document.getElementById('customizer-preview');
  let appearance=withAppearanceDefaults(loadAppearance()),draft={...appearance},assets,renderer,scene,camera,actor,angle=0;
  let dragging=false,lastX=0,previewClip='Idle',previewFinished=null,buildRequest=0,session=null;
  const animationSelect=document.getElementById('preview-animation');
  function playPreview() {
    if(!actor)return;
    if(previewFinished)actor.animation.removeEventListener('finished',previewFinished);
    previewFinished=null;
    const clip=actor.clips[previewClip]||actor.clips.Idle;
    actor.animation.stopAllAction();
    if(!clip)return;
    const action=actor.animation.clipAction(clip).reset();
    if(/^Death_[AB]$/.test(clip.name)) {
      action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;
      const mixer=actor.animation;
      previewFinished=event=>{
        if(event.action!==action)return;
        const pose=actor.clips[clip.name+'_Pose'];
        if(pose) {
          action.stop();
          mixer.clipAction(pose).reset().setLoop(THREE.LoopOnce,1).play().clampWhenFinished=true;
        }
        mixer.removeEventListener('finished',previewFinished);
        previewFinished=null;
      };
      mixer.addEventListener('finished',previewFinished);
    } else {
      action.setLoop(THREE.LoopRepeat,Infinity);action.clampWhenFinished=false;
    }
    action.play();
  }
  function fillAnimations() {
    if(animationSelect.options.length || !actor)return;
    const groups=new Map();
    function group(name) {
      if(/^(Walking|Running|Jump|Dodge|Crawling|Crouching|Sneaking)/.test(name))return 'Movement';
      if(/^(Melee|Ranged)/.test(name))return 'Combat';
      if(/^(Chop|Dig|Fishing|Hammer|Holding|Lockpick|Pickaxe|Saw|Work)/.test(name))return 'Tools';
      if(/^(Skeletons|EXPERIMENTAL)/.test(name))return 'Skelly';
      if(/^(Sit|Lie|Push|Cheering|Waving)/.test(name))return 'Simulation';
      return 'General';
    }
    for(const name of Object.keys(actor.clips)) {
      if(name==='Idle'||name==='Spellcast_Raise')continue;
      const category=group(name);
      if(!groups.has(category)) {
        const opt=document.createElement('optgroup');opt.label=category;
        groups.set(category,opt);animationSelect.append(opt);
      }
      const opt=document.createElement('option');opt.value=name;opt.textContent=name.replaceAll('_',' ');
      groups.get(category).append(opt);
    }
    previewClip='Idle_A';animationSelect.value=previewClip;
  }
  animationSelect.addEventListener('change',()=>{previewClip=animationSelect.value;playPreview();});
  function releaseActor(old) {
    old.animation.stopAllAction();
    old.animation.uncacheRoot(old.animation.getRoot());
    const owned=new Set(),geometries=new Set();
    old.root.traverse(object=>{
      if(!object.isMesh)return;
      if(object.geometry.userData.ownedAppearance)geometries.add(object.geometry);
      for(const material of Array.isArray(object.material)?object.material:[object.material])
        if(material?.userData.ownedAppearance)owned.add(material);
    });
    owned.forEach(material=>material.dispose());geometries.forEach(geometry=>geometry.dispose());
  }
  async function rebuild(choice) {
    if(!assets || !scene)return;
    const request=++buildRequest,status=byId('skin-load-status'),apply=byId('customizer-apply');
    status.hidden=true;apply.disabled=false;
    try {
      if(selectedSkin(choice).native && !assets.nativeSkins?.[selectedSkin(choice).native]) {
        status.textContent='Loading character…';status.hidden=false;apply.disabled=true;
      }
      const ancestryModel=raceModel(choice);
      if(ancestryModel && !assets.raceModels?.[ancestryModel]) {
        status.textContent='Loading race…';status.hidden=false;apply.disabled=true;
      }
      if(choice.accessory!=='none' && choice.accessory && !assets.accessories?.[choice.accessory]) {
        status.textContent='Loading accessories…';status.hidden=false;apply.disabled=true;
      }
      await ensureCharacterSkin(assets,choice);
      if(request!==buildRequest)return;
      if(actor){scene.remove(actor.root);releaseActor(actor);}
      actor=makeActor(choice);
      scene.add(actor.root);
      fillAnimations();playPreview();
      status.hidden=true;apply.disabled=false;
    } catch(error) {
      if(request!==buildRequest)return;
      console.error(error);status.textContent='Character could not load. Select another skin.';
      status.hidden=false;apply.disabled=true;
    }
  }
  function mount(target) {
    target.append(renderer.domElement);
  }
  const byId=id=>document.getElementById(id);
  let category='person',skinByClass=new Map(),thumbnailFrame=0,thumbnailRenderer,thumbnailCamera;
  const thumbnails=new Map(), classCards=new Map();
  function thumbnailKey(choice) {
    return [choice.type,choice.race,choice.raceVariant,choice.orcColour,choice.classId,choice.skinId,choice.face,choice.hair,choice.facialHair,choice.eyebrows,choice.skinColour,choice.hairColour,choice.outfitColour,choice.showHat,choice.accessory,JSON.stringify(choice.glassesOffset),JSON.stringify(choice.hatOffset),choice.boneColour,choice.eyeColour].join(':');
  }
  function thumbnail(choice,portrait=false) {
    const key=(portrait?'portrait:':'')+thumbnailKey(choice);
    if(thumbnails.has(key))return thumbnails.get(key);
    if(!scene)return null;
    if(!thumbnailRenderer) {
      thumbnailRenderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
      thumbnailRenderer.setSize(256,256,false);
      thumbnailRenderer.outputColorSpace=THREE.SRGBColorSpace;
      thumbnailCamera=camera.clone();
      thumbnailCamera.left=-1.25;thumbnailCamera.right=1.25;
      thumbnailCamera.top=1.25;thumbnailCamera.bottom=-1.25;
      thumbnailCamera.updateProjectionMatrix();
    }
    thumbnailRenderer.setSize(256,portrait?320:256,false);
    const half=portrait?1.03:1.25,aspect=portrait?256/320:1;
    thumbnailCamera.left=-half*aspect;thumbnailCamera.right=half*aspect;
    thumbnailCamera.top=half;thumbnailCamera.bottom=-half;thumbnailCamera.updateProjectionMatrix();
    const stage=new THREE.Scene();
    scene.children.filter(o=>o.isLight).forEach(o=>stage.add(o.clone()));
    const preview=makeActor(choice);
    stage.add(preview.root);
    if(preview.clips.Idle){preview.animation.clipAction(preview.clips.Idle).play();preview.animation.update(0);}
    thumbnailRenderer.render(stage,thumbnailCamera);
    const url=thumbnailRenderer.domElement.toDataURL();
    releaseActor(preview);
    thumbnails.set(key,url);
    return url;
  }
  function selectClass(cls) {
    draft.classId=cls.id;
    const skin=cls.skins.find(s=>s.id===skinByClass.get(cls.id))||cls.skins[0];
    draft.skinId=skin.id;
  }
  function refresh() {rebuild(draft);renderChoices();}
  function makeCard(label,select) {
    const button=document.createElement('button');
    button.type='button';button.className='skin-choice';
    button.setAttribute('aria-label',label);
    const img=document.createElement('img');img.alt='';img.hidden=true;
    const text=document.createElement('span');text.textContent=label;
    button.append(img,text);
    button.addEventListener('click',()=>{select();refresh();});
    return {button,img,text};
  }
  const optionGroups=[
    ['type','Body type',bodyTypes],
    ['race','Race',races],
    ['raceVariant','Skeleton appearance',races.find(r=>r.id==='skeleton').variants],
    ['orcColour','Orc skin colour',orcColours],
    ['accessory','Glasses',[{id:'none',label:'None'},{id:'glasses',label:'Classic frames'},{id:'sunglasses',label:'Sunglasses'},{id:'loreGlasses',label:'Round frames'},{id:'witchGlasses',label:'Witch frames'}]],
    ['face','Face',faces],
    ['hair','Hair',hairs],['facialHair','Facial hair',facialHairs],['eyebrows','Eyebrows',eyebrows],
    ['skinColour','Skin colour',skinColours],['hairColour','Hair colour',hairColours],
    ['boneColour','Bone colour',boneColours],['eyeColour','Eye glow',eyeColours]
  ];
  const optionControls=new Map(),fitPanels=new Map();
  const hatToggle=byId('hat-toggle');
  hatToggle.addEventListener('click',()=>changeOption('showHat',!draft.showHat));
  const outfitButtons=new Map();
  const outfitPanel=byId('outfit-colours');
  const outfitTitle=document.createElement('div');outfitTitle.className='outfit-colour-title';
  const outfitValue=document.createElement('strong');
  outfitTitle.append(document.createTextNode(t('Outfit colour')),outfitValue);
  const outfitSwatches=document.createElement('div');outfitSwatches.className='appearance-swatches';
  outfitPanel.append(outfitTitle,outfitSwatches);
  for(const value of outfitColours) {
    const button=document.createElement('button');button.type='button';
    if(value.colour===null)button.classList.add('original-swatch');
    else button.style.setProperty('--swatch','#'+value.colour.toString(16).padStart(6,'0'));
    button.title=t(value.label);button.setAttribute('aria-label',t('Outfit colour')+' '+t(value.label));
    button.addEventListener('click',()=>changeOption('outfitColour',value.id));
    outfitSwatches.append(button);outfitButtons.set(value.id,button);
  }
  const catalogues=['person','class','animations'];
  const animationSelects=new Map();
  function previewAnimation(name) {
    if(!actor?.clips[name])return;
    previewClip=name;animationSelect.value=name;playPreview();
  }
  function renderAnimationCatalogue() {
    const container=byId('animation-catalogue');
    if(!container)return;
    for(const slot of animationSlots) {
      let select=animationSelects.get(slot.id);
      if(!select) {
        const row=document.createElement('div');row.className='animation-slot';
        const label=document.createElement('label');label.textContent=t(slot.label);
        select=document.createElement('select');select.id='animation-slot-'+slot.id;
        label.htmlFor=select.id;
        for(const name of slot.clips) {
          const option=document.createElement('option');option.value=name;
          option.textContent=name.replaceAll('_',' ');select.append(option);
        }
        select.addEventListener('change',()=>{
          draft.animations={...animationChoices(draft.animations),[slot.id]:select.value};
          previewAnimation(slot.id==='melee'?gameplayClip(slot.state,draft.animations):select.value);
        });
        const preview=document.createElement('button');preview.type='button';preview.textContent='Preview';
        preview.setAttribute('aria-label','Preview '+t(slot.label));
        preview.addEventListener('click',()=>previewAnimation(slot.id==='melee'?gameplayClip(slot.state,draft.animations):select.value));
        row.append(label,select,preview);container.append(row);
        animationSelects.set(slot.id,select);
      }
      for(const option of select.options) {
        const clip=slot.id==='melee'?gameplayClip(slot.state,{...draft.animations,melee:option.value}):option.value;
        option.disabled=!actor?.clips[clip];
      }
      select.value=animationChoices(draft.animations)[slot.id];
    }
  }
  function syncOptions() {
    const skin=selectedSkin(draft);
    const fixed=!!skin.native || draft.race!=='human';
    const nativeHat=['Witch','Druid','Paladin','Necromancer','Ninja','Marksman','MagicalGirl'].includes(skin.native);
    const editableHat=skin.outfit==='Rogue'||skin.outfit==='Mage'||skin.outfit==='Knight'||skin.outfit==='Barbarian';
    hatToggle.disabled=!(nativeHat||editableHat);
    const note=byId('preset-note');
    note.hidden=draft.race==='human';
    note.textContent=t('Race models retain their original facial features.');
    outfitPanel.hidden=fixed;
    hatToggle.setAttribute('aria-pressed',String(draft.showHat));
    hatToggle.title=hatToggle.disabled?t('No headgear'):t('Hat');
    for(const [id,button] of outfitButtons)button.setAttribute('aria-pressed',String(draft.outfitColour===id));
    outfitValue.textContent=t((outfitColours.find(v=>v.id===draft.outfitColour)||outfitColours[0]).label);
    for(const [key,panel] of fitPanels) {
      panel.row.hidden=key==='glassesOffset'?draft.accessory==='none':(!draft.showHat||hatToggle.disabled);
      const offsets=fitOffsets(draft[key]);
      for(const [axis,input] of panel.inputs)input.value=offsets[axis].toFixed(2);
    }
    for(const [key,control] of optionControls) {
      const boneOption=key==='boneColour'||key==='eyeColour';
      const editableHuman=draft.race==='human';
      const editableBones=draft.race==='skeleton';
      control.row.hidden=key==='raceVariant'?draft.race!=='skeleton':
        key==='orcColour'?draft.race!=='orc':
        key==='race'||key==='type'||key==='accessory'?false:boneOption?!editableBones:!editableHuman;
      if(key==='type')for(const button of control.buttons.values())button.disabled=!editableHuman;
      if(control.select)control.select.value=draft[key];
      for(const [id,button] of control.buttons)button.setAttribute('aria-pressed',String(draft[key]===id && (key!=='type'||editableHuman)));
      if(control.value)control.value.textContent=t(control.values.find(v=>v.id===draft[key])?.label||control.values[0].label);
    }
  }
  function changeOption(key,value) {
    draft[key]=value;
    if(key==='type')draft.face=faceForType(value);
    if(key==='raceVariant' && draft.race!=='skeleton')draft.raceVariant='minion';

    syncOptions();refresh();
  }
  for(const [key,label,values] of optionGroups) {
    const row=document.createElement('div');row.className='appearance-field';
    const title=document.createElement('span');title.className='appearance-label';title.textContent=t(label);row.append(title);
    const buttons=new Map(),control={row,buttons,values};
    if(key==='type') {
      const group=document.createElement('div');group.className='appearance-types';row.append(group);
      for(const value of values) {
        const button=document.createElement('button');button.type='button';
        const icon=characterIcon(value.id);
        button.append(icon,document.createTextNode(t(value.label)));
        button.addEventListener('click',()=>changeOption(key,value.id));
        group.append(button);buttons.set(value.id,button);
      }
    } else if(key==='race'||key==='raceVariant'||key==='accessory') {
      const select=document.createElement('select');select.id=key+'-select';
      select.setAttribute('aria-label',t(label));
      for(const value of values) {
        const option=document.createElement('option');option.value=value.id;option.textContent=t(value.label);select.append(option);
      }
      select.addEventListener('change',()=>changeOption(key,select.value));
      row.append(select);control.select=select;
    } else if(values[0].colour!==undefined) {
      const group=document.createElement('div');group.className='appearance-swatches';row.append(group);
      for(const value of values) {
        const button=document.createElement('button');button.type='button';
        button.style.setProperty('--swatch','#'+value.colour.toString(16).padStart(6,'0'));
        button.title=t(value.label);button.setAttribute('aria-label',t(label)+' '+t(value.label));
        button.addEventListener('click',()=>changeOption(key,value.id));
        group.append(button);buttons.set(value.id,button);
      }
    } else {
      row.classList.add('appearance-feature');
      const group=document.createElement('div');group.className='appearance-stepper';row.append(group);
      function step(direction) {
        const index=Math.max(0,values.findIndex(v=>v.id===draft[key]));
        changeOption(key,values[(index+direction+values.length)%values.length].id);
      }
      const prev=document.createElement('button'),next=document.createElement('button');
      prev.type=next.type='button';prev.textContent='‹';next.textContent='›';
      prev.setAttribute('aria-label','Previous '+t(label));next.setAttribute('aria-label','Next '+t(label));
      prev.addEventListener('click',()=>step(-1));next.addEventListener('click',()=>step(1));
      control.value=document.createElement('strong');control.value.setAttribute('aria-live','polite');
      group.append(prev,control.value,next);
    }
    byId('persona-options').append(row);optionControls.set(key,control);
  }
  function changeFit(key,axis,value) {
    const offsets=fitOffsets(draft[key]);
    if(axis)offsets[axis]=fitValue(value);
    draft[key]=axis?offsets:fitOffsets();
    syncOptions();
    rebuild(draft);
  }
  function makeFitPanel(key,label) {
    const row=document.createElement('div');row.className='equipment-fit';
    const title=document.createElement('div');title.className='equipment-fit-title';
    const name=document.createElement('span');name.textContent=t(label);
    const reset=document.createElement('button');reset.type='button';reset.textContent=t('Reset');
    reset.addEventListener('click',()=>changeFit(key));title.append(name,reset);row.append(title);
    const controls=document.createElement('div');controls.className='equipment-fit-axes';row.append(controls);
    const inputs=new Map();
    for(const axis of fitAxes) {
      const field=document.createElement('div');field.className='equipment-fit-axis';
      const labelEl=document.createElement('span');labelEl.textContent=axis.toUpperCase();
      const minus=document.createElement('button'),plus=document.createElement('button'),input=document.createElement('input');
      minus.type=plus.type='button';minus.textContent='−';plus.textContent='+';
      minus.setAttribute('aria-label',t(label)+' '+axis.toUpperCase()+' −');
      plus.setAttribute('aria-label',t(label)+' '+axis.toUpperCase()+' +');
      input.type='number';input.min=-fitLimit;input.max=fitLimit;input.step=fitStep;
      input.setAttribute('aria-label',t(label)+' '+axis.toUpperCase());
      minus.addEventListener('click',()=>changeFit(key,axis,fitOffsets(draft[key])[axis]-fitStep));
      plus.addEventListener('click',()=>changeFit(key,axis,fitOffsets(draft[key])[axis]+fitStep));
      input.addEventListener('change',()=>changeFit(key,axis,input.value));
      field.append(labelEl,minus,input,plus);controls.append(field);inputs.set(axis,input);
    }
    fitPanels.set(key,{row,inputs});
    return row;
  }
  const accessoryRow=optionControls.get('accessory').row;
  const glassesFit=makeFitPanel('glassesOffset','Glasses position');
  const hatFit=makeFitPanel('hatOffset','Hat position');
  accessoryRow.after(glassesFit,hatFit);
  syncOptions();
  function buildCards() {
    if(classCards.size)return;
    function chooseSkin(cls,skin) {
      skinByClass.set(cls.id,skin.id);selectClass(cls);
      syncOptions();
    }
    let section;
    for(const cls of classes) {
      const group=cls.main?'Main classes':'Other classes';
      if(group!==section) {
        section=group;
        const heading=document.createElement('h4');heading.className='class-group-title';heading.textContent=t(group);
        byId('class-catalogue').append(heading);
      }
      const wrap=document.createElement('div');wrap.className='class-card';
      const current=()=>cls.skins.find(s=>s.id===skinByClass.get(cls.id))||cls.skins.find(s=>s.race===draft.race)||cls.skins[0];
      const card=makeCard(t(cls.label),()=>chooseSkin(cls,current()));
      card.button.classList.add('class-thumbnail');card.text.remove();
      const family=document.createElement('span');family.className='class-family';
      family.textContent=t(cls.label);
      const nav=document.createElement('div');nav.className='class-skin-nav';
      const label=document.createElement('span');label.className='class-name';
      function step(direction) {
        const index=cls.skins.indexOf(current());
        chooseSkin(cls,cls.skins[(index+direction+cls.skins.length)%cls.skins.length]);
        refresh();
      }
      const prev=document.createElement('button'),next=document.createElement('button');
      prev.type=next.type='button';prev.textContent='‹';next.textContent='›';
      prev.setAttribute('aria-label','Previous skin for '+t(cls.label));
      next.setAttribute('aria-label','Next skin for '+t(cls.label));
      prev.addEventListener('click',()=>step(-1));next.addEventListener('click',()=>step(1));
      if(cls.skins.length===1){prev.hidden=true;next.hidden=true;}
      nav.append(prev,label,next);
      wrap.dataset.classId=cls.id;
      card.button.title=t(cls.role);
      card.button.append(family);
      wrap.append(card.button,nav);
      byId('class-catalogue').append(wrap);
      classCards.set(cls.id,{...card,wrap,cls,label});
    }
  }
  function renderChoices() {
    buildCards();syncOptions();
    const sidebar=document.querySelector('#customizer .catalogue-sidebar');
    if(sidebar.dataset.activeType!==category) {
      sidebar.dataset.activeType=category;sidebar.scrollTop=0;
    }
    byId('catalogue-name').textContent=t(({person:'Character',class:'Classes',animations:'Animations'})[category]);
    if(category==='animations')renderAnimationCatalogue();
    sidebar.querySelectorAll('.catalogue-group').forEach(group=>{group.hidden=group.dataset.type!==category;});
    const activeClass=classes.find(c=>c.id===draft.classId);
    byId('class-role').textContent=t(activeClass?.role||'');
    byId('skin-name').textContent=t((races.find(x=>x.id===draft.race)||races[0]).label)+' · '+
      t(classes.find(c=>c.id===draft.classId)?.label||draft.classId);
    const jobs=[];
    function updateImage(img,choice) {
      const key=thumbnailKey(choice);
      img.dataset.wanted=key;
      const cached=thumbnails.get(key);
      if(cached) {if(img.src!==cached)img.src=cached;img.hidden=false;}
      else jobs.push({img,choice,key});
    }
    for(const card of classCards.values()) {
      const {cls}=card;
      const skin=cls.skins.find(s=>s.id===skinByClass.get(cls.id))||cls.skins.find(s=>s.race===draft.race)||cls.skins[0];
      card.label.textContent=t(skin.label);
      const nav=card.wrap.querySelector('.class-skin-nav');
      nav.hidden=cls.skins.length<2;
      const selected=draft.classId===cls.id;
      card.wrap.dataset.selected=String(selected);
      card.button.setAttribute('aria-pressed',String(selected));
      if(category==='class')updateImage(card.img,{
        ...draft,classId:cls.id,skinId:skin.id
      });
    }
    cancelAnimationFrame(thumbnailFrame);
    let cursor=0;
    async function drawNext() {
      if(cursor>=jobs.length || !dialog.open)return;
      const {img,choice,key}=jobs[cursor++];
      try {await ensureCharacterSkin(assets,choice);} catch(error) {
        console.warn('Character thumbnail unavailable',error);
        thumbnailFrame=requestAnimationFrame(drawNext);return;
      }
      if(!dialog.open || img.dataset.wanted!==key)return;
      const url=thumbnail(choice);
      if(url && img.dataset.wanted===key) {img.src=url;img.hidden=false;}
      thumbnailFrame=requestAnimationFrame(drawNext);
    }
    thumbnailFrame=requestAnimationFrame(drawNext);
  }
  for(const id of ['catalogue-prev','catalogue-next']) {
    byId(id).addEventListener('click',()=>{
      category=catalogues[(catalogues.indexOf(category)+(id==='catalogue-next'?1:catalogues.length-1))%catalogues.length];
      renderChoices();
    });
  }
  function openFor(initial,callbacks=null) {
    if(!assets || dialog.open)return;
    session=callbacks;
    const nameField=document.getElementById('edit-save-name-field');
    const nameInput=document.getElementById('edit-save-name');
    nameField.hidden=typeof callbacks?.name!=='string';
    nameInput.value=callbacks?.name??'';
    nameInput.setCustomValidity('');
    draft={...initial,animations:animationChoices(initial.animations)};syncOptions();angle=0;
    skinByClass=new Map([[draft.classId,draft.skinId]]);
    category='person';rebuild(draft);renderChoices();mount(host);dialog.showModal();
  }
  function close(apply=false) {
    if(!dialog.open)return;
    const nameInput=document.getElementById('edit-save-name');
    const editedName=nameInput.value.trim();
    if(apply && typeof session?.name==='string' && !editedName) {
      nameInput.setCustomValidity('Enter a save name.');
      nameInput.reportValidity();return;
    }
    const callbacks=session;session=null;
    if(apply && !callbacks) {
      appearance={...draft};onApply(appearance);
    }
    const result={...draft};
    cancelAnimationFrame(thumbnailFrame);++buildRequest;dialog.close();angle=0;previewClip='Idle_A';animationSelect.value=previewClip;rebuild(appearance);mount(menuHost);
    if(callbacks) {
      if(apply)callbacks.onApply?.(result,editedName);
      else callbacks.onCancel?.();
    }
  }
  document.getElementById('edit-save-name').addEventListener('input',e=>e.target.setCustomValidity(''));
  card.addEventListener('click',()=>openFor(appearance));
  document.getElementById('customizer-cancel').addEventListener('click',()=>close());
  document.getElementById('customizer-apply').addEventListener('click',()=>close(true));
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  host.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;host.setPointerCapture(e.pointerId);});
  host.addEventListener('pointermove',e=>{if(dragging){angle+=(e.clientX-lastX)*.015;lastX=e.clientX;}});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])host.addEventListener(name,()=>{dragging=false;});
  return {
    get appearance(){return {...appearance};},
    openFor,
    setAppearance(value) {
      appearance=withAppearanceDefaults(value);rebuild(appearance);
    },
    async thumbnail(value) {
      if(!assets)return null;
      await ensureCharacterSkin(assets,value);
      return thumbnail(value,true);
    },
    init(loaded) {
      assets=loaded;
      renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
      renderer.outputColorSpace=THREE.SRGBColorSpace;
      renderer.domElement.setAttribute('aria-hidden','true');
      scene=new THREE.Scene();camera=new THREE.OrthographicCamera(-1.3,1.3,1.3,-1.3,.1,30);
      camera.position.set(0,1.05,5);camera.lookAt(0,.92,0);
      scene.add(new THREE.HemisphereLight(0xffefd7,0xa9c7db,2.1));
      const light=new THREE.DirectionalLight(0xffe6bc,2.5);light.position.set(3,5,4);scene.add(light);
      rebuild(appearance);mount(menuHost);
    },
    render(dt,menuVisible) {
      if(!renderer || (!menuVisible && !dialog.open))return;
      const target=dialog.open?host:menuHost,w=target.clientWidth,h=target.clientHeight;
      if(!w || !h)return;
      const ratio=renderer.getPixelRatio();
      if(renderer.domElement.width!==Math.floor(w*ratio) || renderer.domElement.height!==Math.floor(h*ratio)) {
        renderer.setSize(w,h,false);
        const aspect=w/h,half=Math.max(1.25,1.18/aspect);
        camera.left=-half*aspect;camera.right=half*aspect;
        camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
      }
      actor.root.rotation.y=dialog.open?angle:Math.sin(performance.now()*.0007)*.32;
      actor.animation.update(dt);renderer.render(scene,camera);
    }
  };
}
