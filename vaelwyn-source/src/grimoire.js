import { t } from './locale.js';

const spells=[
  ['pulse','Pulse','Damages and pushes nearby skellys.'],
  ['heal','Heal','Restores 30 health.'],
  ['blink','Blink','Teleports up to 15 metres towards your aim.'],
  ['barrier','Barrier','Absorbs one hit for up to 8 seconds.'],
  ['lantern','Lantern','Lights the area for 25 seconds.']
];

export function createGrimoire(costs,keys,_cast,onOpen) {
  const dialog=document.createElement('dialog');
  dialog.id='grimoire';
  dialog.setAttribute('aria-labelledby','grimoire-title');
  dialog.innerHTML=`
    <div class="grimoire-page">
      <header><h2 id="grimoire-title"></h2><button type="button" class="grimoire-close"></button></header>
      <div class="grimoire-content"><div class="grimoire-spells"></div>
        <article class="grimoire-detail"><svg aria-hidden="true"><use></use></svg><h3></h3><p></p><small></small></article>
      </div>
    </div>`;
  document.body.append(dialog);
  const close=dialog.querySelector('.grimoire-close');
  const list=dialog.querySelector('.grimoire-spells');
  const detail=dialog.querySelector('.grimoire-detail');
  let selected=0;
  const buttons=spells.map(([id,label],i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.innerHTML=`<svg aria-hidden="true"><use href="#icon-${id}"/></svg><span></span><kbd></kbd>`;
    button.addEventListener('click',()=>select(i));
    list.append(button);
    return button;
  });
  function select(index) {
    selected=index;
    const [id,label,description]=spells[index];
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
    detail.querySelector('use').setAttribute('href','#icon-'+id);
    detail.querySelector('h3').textContent=t(label);
    detail.querySelector('p').textContent=t(description);
    detail.querySelector('small').textContent=t('Mana cost')+' · '+costs[id];
  }
  function render() {
    dialog.querySelector('h2').textContent=t('Grimoire');
    close.textContent=t('Close')+' · G';
    buttons.forEach((button,i)=>{
      const [id,label]=spells[i];
      button.querySelector('span').textContent=t(label);
      button.querySelector('kbd').textContent=Object.entries(keys).find(([,v])=>v===id)[0].replace('Key','');
    });
    select(selected);
  }
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close();});
  return {
    get open(){return dialog.open;},
    show(){if(dialog.open)return;onOpen();render();dialog.showModal();close.focus();},
    close(){if(dialog.open)dialog.close();}
  };
}
