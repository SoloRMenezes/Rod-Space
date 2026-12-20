import { t } from './locale.js';

export function createSaveSelector({getSlots,thumbnail,onPlay,onNew,onEdit,onDelete}) {
  const dialog=document.getElementById('save-selector'),grid=document.getElementById('save-grid');
  const form=document.getElementById('new-save-form'),name=document.getElementById('save-name');
  const status=document.getElementById('save-status');
  let generation=0,busy=false;
  function showGrid() {
    dialog.querySelector('h2').textContent=t('Choose a save');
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
      const tools=document.createElement('div');tools.className='save-tools';
      const edit=document.createElement('button');edit.type='button';edit.textContent=t('Customize character');
      edit.onclick=()=>{dialog.close();onEdit(slot.id);};
      const del=document.createElement('button');del.type='button';del.textContent=t('Delete');
      del.onclick=()=>{
        if(del.dataset.confirm!=='yes'){
          del.dataset.confirm='yes';del.textContent=t('Confirm delete');return;
        }
        onDelete(slot.id);showGrid();
      };
      tools.append(edit,del);card.append(play,tools);grid.append(card);
      jobs.push({slot,img});
    }
    const add=document.createElement('button');add.type='button';add.className='save-add';
    add.innerHTML='<span aria-hidden="true">+</span>';
    const label=document.createElement('strong');label.textContent=t('New save');add.append(label);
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
  document.getElementById('save-close').onclick=()=>{if(!busy)dialog.close();};
  document.getElementById('new-save-cancel').onclick=showGrid;
  form.onsubmit=e=>{
    e.preventDefault();const value=name.value.trim();if(!value)return;
    dialog.close();onNew(value);
  };
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  dialog.addEventListener('close',()=>{if(!dialog.open)generation++;});
  return {
    show(){if(dialog.open)return;dialog.showModal();showGrid();},
    get open(){return dialog.open;}
  };
}
