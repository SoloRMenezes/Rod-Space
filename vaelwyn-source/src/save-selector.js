import { t } from './locale.js';

export function createSaveSelector({getSlots,thumbnail,onPlay,onNew,onEdit,onDelete}) {
  const dialog=document.getElementById('save-selector'),grid=document.getElementById('save-grid');
  const form=document.getElementById('new-save-form'),name=document.getElementById('save-name');
  const status=document.getElementById('save-status');
  const confirmation=document.getElementById('delete-save-dialog');
  let generation=0,busy=false,pendingDelete=null;
  function showGrid() {
    form.querySelector('label').textContent=t('Save name');
    document.getElementById('new-save-cancel').textContent=t('Back');
    form.querySelector('[type=submit]').textContent=t('Customize character');
    form.hidden=true;grid.hidden=false;status.textContent='';render();
  }
  function render() {
    const current=++generation;grid.replaceChildren();
    const jobs=[];
    for(const slot of getSlots()) {
      const card=document.createElement('article');card.className='save-card';
      const play=document.createElement('button');play.type='button';play.className='save-play';
      play.setAttribute('aria-label',t('Play')+' '+slot.name);
      const img=document.createElement('img');img.alt='';img.hidden=true;
      const title=document.createElement('strong');title.textContent=slot.name;
      const cls=document.createElement('small');cls.textContent=t(slot.appearance.classId);
      play.append(img,title,cls);
      play.onclick=()=>run(()=>onPlay(slot.id));
      const edit=document.createElement('button');edit.type='button';edit.className='save-edit';
      edit.setAttribute('aria-label',t('Edit save')+' '+slot.name);
      edit.title=t('Edit save');
      edit.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16 11-11 4 4L8 20H4z M13 7l4 4"/></svg>';
      edit.onclick=()=>{dialog.close();onEdit(slot.id);};
      const del=document.createElement('button');del.type='button';del.className='save-delete';del.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
      del.setAttribute('aria-label',t('Delete')+' '+slot.name);del.title=t('Delete');
      del.onclick=()=>{
        pendingDelete=slot.id;
        document.getElementById('delete-save-message').textContent=slot.name;
        confirmation.showModal();
        document.getElementById('delete-save-cancel').focus();
      };
      card.append(play,edit,del);grid.append(card);
      jobs.push({slot,img});
    }
    const add=document.createElement('button');add.type='button';add.className='save-add';
    add.innerHTML='<span aria-hidden="true">+</span>';
    add.setAttribute('aria-label',t('New save'));add.title=t('New save');
    add.onclick=()=>{grid.hidden=true;form.hidden=false;status.textContent='';name.value='';name.focus();};
    grid.append(add);
    (async()=>{
      for(const {slot,img} of jobs) {
        if(current!==generation || !dialog.open)return;
        try {
          const url=await thumbnail(slot.appearance);
          if(current!==generation || !dialog.open)return;
          if(url){img.src=url;img.hidden=false;}
        } catch {img.alt=slot.appearance.classId;}
        await new Promise(resolve=>requestAnimationFrame(resolve));
      }
    })();
  }
  async function run(action) {
    if(busy)return;
    busy=true;status.textContent=t('Loading character…');
    try {await action();dialog.close();}
    catch(error){console.error(error);status.textContent=t('Could not load this save.');}
    finally {busy=false;}
  }
  document.getElementById('delete-save-cancel').onclick=()=>confirmation.close();
  document.getElementById('delete-save-confirm').onclick=()=>{
    if(pendingDelete!==null)onDelete(pendingDelete);
    confirmation.close();pendingDelete=null;showGrid();
  };
  confirmation.addEventListener('close',()=>{pendingDelete=null;});
  document.getElementById('save-close').onclick=()=>{if(!busy)dialog.close();};
  document.getElementById('new-save-cancel').onclick=showGrid;
  form.onsubmit=e=>{
    e.preventDefault();const value=name.value.trim();if(!value)return;
    dialog.close();onNew(value);
  };
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  dialog.addEventListener('close',()=>{if(!dialog.open)generation++;});
  return {
    show(){if(dialog.open)return;dialog.showModal();dialog.focus({preventScroll:true});showGrid();},
    get open(){return dialog.open;}
  };
}
