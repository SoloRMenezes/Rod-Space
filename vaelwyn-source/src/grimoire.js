import { t } from './locale.js';
import { spellIllustration } from './spell-illustrations.js';

import {spells,spellCooldowns} from './spell-catalog.js';
import {spellSlotKeys} from './spell-loadout.js';

export function createGrimoire(costs,getLoadout,onEquip,onOpen) {
  const dialog=document.createElement('dialog');
  dialog.id='grimoire';
  dialog.setAttribute('aria-labelledby','grimoire-title');
  dialog.innerHTML=`
    <div class="grimoire-book">
      <section class="book-leaf book-index">
        <header><span class="book-caption">Hollowmere · I</span><h2 id="grimoire-title"></h2></header>
        <div class="grimoire-spells" aria-label="Spells"></div>
        <div class="book-ornament" aria-hidden="true">❦</div>
      </section>
      <section class="book-leaf book-study">
        <button type="button" class="grimoire-close"></button>
        <article class="grimoire-detail">
          <small class="spell-school"></small><h3></h3>
          <div class="spell-art"></div><p></p><div class="spell-facts"></div><div class="spell-equip"><span>Equip to slot</span><div class="spell-slots"></div></div>
        </article>
      </section>
    </div>`;
  document.body.append(dialog);
  const close=dialog.querySelector('.grimoire-close');
  const list=dialog.querySelector('.grimoire-spells');
  const detail=dialog.querySelector('.grimoire-detail');
  let selected=0;
  const buttons=spells.map(([id],i)=>{
    const button=document.createElement('button');
    button.type='button';button.dataset.spell=id;
    button.innerHTML=`<span class="spell-medallion"><svg aria-hidden="true"><use href="#icon-${id}"/></svg></span><span class="spell-name"></span><kbd></kbd>`;
    button.addEventListener('click',()=>select(i));
    button.addEventListener('keydown',e=>{
      const delta={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key];
      if(!delta)return;
      e.preventDefault();const next=(i+delta+spells.length)%spells.length;
      select(next);buttons[next].focus();
    });
    list.append(button);return button;
  });
  function keyFor(id) {
    const index=getLoadout().indexOf(id);
    return index<0?'':spellSlotKeys[index];
  }
  const slots=spellSlotKeys.map((key,i)=>{
    const button=document.createElement('button');button.type='button';
    button.addEventListener('click',()=>onEquip(spells[selected][0],i));
    detail.querySelector('.spell-slots').append(button);return button;
  });
  function select(index) {
    selected=index;
    const [id,label,description,school]=spells[index];
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
    detail.querySelector('.spell-school').textContent=t(school)+' · '+String(index+1).padStart(2,'0');
    detail.querySelector('h3').textContent=t(label);
    detail.querySelector('.spell-art').innerHTML=spellIllustration(id);
    detail.querySelector('p').textContent=t(description);
    detail.querySelector('.spell-facts').textContent=t('Mana cost')+' · '+costs[id]+'  /  '+spellCooldowns[id]+'s'+(keyFor(id)?'  /  '+keyFor(id):'');
    slots.forEach((button,i)=>{
      const equipped=getLoadout()[i],label=spells.find(s=>s[0]===equipped)[1];
      button.textContent=spellSlotKeys[i]+' · '+t(label);
      button.setAttribute('aria-pressed',String(equipped===id));
    });
  }
  function render() {
    dialog.querySelector('h2').textContent=t('Grimoire');
    close.textContent=t('Close')+' · G';
    buttons.forEach((button,i)=>{
      const [id,label]=spells[i];
      button.querySelector('.spell-name').textContent=t(label);
      button.querySelector('kbd').textContent=keyFor(id);
    });
    select(selected);
  }
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close();});
  return {
    get open(){return dialog.open;},
    show(){if(dialog.open)return;onOpen();render();dialog.showModal();buttons[selected].focus();},
    close(){if(dialog.open)dialog.close();}
  };
}
