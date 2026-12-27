import * as THREE from 'three';
import { t } from './locale.js';
import {treasuryGear} from './treasury-gear.js';
import { dungeonWeapons, weaponThumbnail } from './dungeon-weapons.js';
import { gearCatalog } from './gear-catalog.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import {mobileDevice} from './device-quality.js';

const items={
  hood:{name:'Woven Hood',slot:'head',armor:1},
  robe:{name:'Mage Robe',slot:'chest',armor:3},
  wraps:{name:'Travel Wraps',slot:'legs',armor:2},
  boots:{name:'Trail Boots',slot:'feet',armor:1},
  book:{name:'Focus Book',slot:'offhand',regen:2},
  vitalRelic:{name:'Vital Relic',slot:'relic',health:8},
  wardRelic:{name:'Ward Relic',slot:'relic',armor:2},
  windRelic:{name:'Wind Relic',slot:'relic',speed:.04},
  focusRelic:{name:'Focus Relic',slot:'relic',regen:1},
  scoutBoots:{name:'Swift Boots',slot:'feet',armor:2,speed:.08},
  goldCoin:{name:'Gold Coins',stack:64},
  timber:{name:'Timber',stack:64},
  stone:{name:'Stone',stack:64},
  herb:{name:'Healing Herb',stack:64},
  lockpick:{name:'Lockpick',stack:32},
  bronzeKey:{name:'Bronze Key'},silverKey:{name:'Silver Key'},goldKey:{name:'Gold Key'}
};
for(const [id,w] of Object.entries(dungeonWeapons))items[id]={...w,slot:'combat'};
for(const [id,item] of Object.entries(treasuryGear))if(!item.damage)items[id]=item;
const gearSlots=['head','chest','legs','feet','offhand'];
const labels={head:'Head',chest:'Chest',legs:'Legs',feet:'Feet',offhand:'Off hand'};
const icons={};

function icon(id) {
  if(!mobileDevice && (treasuryGear[id]||dungeonWeapons[id]))return icons[id]||'';
  if(icons[id])return icons[id];
  const c=document.createElement('canvas');c.width=c.height=20;
  const g=c.getContext('2d');
  const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
  const shape=(color,points)=>{g.fillStyle=color;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};
  const dark='#342d38',edge='#493955',mid='#70578f',lit='#a18ac3',gold='#e2b96a';
  if(mobileDevice && (treasuryGear[id]||dungeonWeapons[id])) {
    const gear=treasuryGear[id]||dungeonWeapons[id];
    const kind=gear.kind||gear.model?.split('_')[0]||'sword';
    if(kind==='bow'){
      shape('#a7784e',[[3,18],[6,16],[13,9],[15,3],[17,2],[16,10],[9,17]]);
      shape('#d5c6a2',[[3,18],[16,3],[5,18]]);
    }else if(['hammer','axe','halberd','mace'].includes(kind)){
      shape('#80543a',[[2,17],[12,7],[15,9],[5,19]]);
      shape('#82949d',[[9,5],[14,2],[19,7],[16,12],[12,10]]);
      rect('#b3c1c5',12,4,4,2);
    }else{
      shape('#80543a',[[2,17],[7,12],[10,14],[5,19]]);
      shape('#82949d',[[6,12],[16,2],[19,1],[18,6],[9,15]]);
      shape('#c4d2d3',[[8,12],[17,3],[12,10]]);
      shape('#e2b96a',[[4,11],[11,15],[10,17],[3,13]]);
    }
  } else if(id==='hood') {
    shape(dark,[[3,13],[6,9],[9,2],[13,3],[15,9],[17,12],[19,14],[16,16],[3,16],[1,14]]);
    shape(mid,[[5,12],[9,4],[12,4],[14,10],[16,13]]);rect(lit,9,5,3,5);rect(gold,6,11,9,2);
    rect(edge,3,14,14,2);
  } else if(id==='robe') {
    shape(dark,[[6,3],[9,5],[11,5],[14,3],[18,8],[16,12],[14,11],[17,18],[3,18],[6,11],[3,12],[1,8]]);
    shape(mid,[[6,5],[9,7],[11,7],[14,5],[16,9],[13,10],[15,16],[5,16],[7,10],[4,9]]);
    rect(lit,8,7,2,8);rect(gold,6,12,8,2);
  } else if(id==='wraps') {
    rect(dark,4,3,12,5);rect(dark,4,7,5,11);rect(dark,11,7,5,11);
    rect(mid,5,5,10,3);rect(mid,5,8,3,8);rect(mid,12,8,3,8);
    rect(lit,5,10,3,2);rect(lit,12,13,3,2);rect(gold,5,5,10,2);
  } else if(id==='boots'||id==='scoutBoots') {
    const leather=id==='boots'?'#956542':'#527e64';
    shape(dark,[[3,4],[12,4],[12,12],[17,13],[18,17],[3,17]]);
    shape(leather,[[5,6],[10,6],[10,13],[16,14],[16,16],[5,16]]);
    rect(gold,4,5,8,2);rect('#bc9267',5,9,5,2);
  } else if(['vitalRelic','wardRelic','windRelic','focusRelic'].includes(id)) {
    shape(dark,[[10,1],[18,8],[15,15],[10,19],[4,15],[2,8]]);
    shape(({vitalRelic:'#599877',wardRelic:'#798ea9',windRelic:'#a6bd6b',focusRelic:'#a18ac3'})[id],[[10,3],[16,8],[10,16],[5,8]]);shape('#a8e8ad',[[10,3],[12,8],[7,8]]);
  } else if(id==='book') {
    shape(dark,[[3,4],[13,2],[17,5],[17,16],[6,19],[3,16]]);
    shape('#d5c6a2',[[6,14],[16,12],[16,15],[6,17]]);
    shape(mid,[[4,4],[13,3],[16,5],[16,12],[6,15],[4,13]]);
    rect(gold,6,5,2,8);shape(lit,[[10,7],[13,8],[11,11],[9,9]]);
  } else if(id==='timber') {
    shape(dark,[[2,9],[12,2],[18,5],[18,12],[8,18],[2,15]]);
    shape('#80543a',[[4,9],[13,4],[16,6],[7,12]]);
    shape('#a7784e',[[7,12],[16,7],[16,11],[8,16]]);
    rect('#d5a467',3,10,4,5);rect('#80543a',4,11,2,3);
  } else if(id==='stone') {
    shape(dark,[[2,12],[5,5],[11,2],[17,7],[19,14],[13,18],[5,17]]);
    shape('#75858a',[[4,11],[7,6],[11,4],[15,7],[12,12],[7,15]]);
    shape('#a2afb0',[[7,6],[11,4],[14,7],[10,9]]);
    shape('#59676b',[[12,12],[15,8],[17,13],[13,16],[8,15]]);
  } else if(id==='goldCoin'){
    shape('#80551e',[[4,6],[9,3],[15,5],[18,10],[16,16],[10,19],[4,16],[2,11]]);
    shape('#e6ad3e',[[5,6],[10,4],[15,7],[16,12],[12,16],[6,15],[4,10]]);rect('#ffe18a',8,6,3,8);
  } else if(['bronzeKey','silverKey','goldKey'].includes(id)) {
    const metal={bronzeKey:'#b87646',silverKey:'#a8bdc9',goldKey:'#edbd4f'}[id];
    shape(dark,[[2,6],[6,2],[11,3],[13,7],[12,10],[19,15],[17,19],[13,16],[11,18],[8,14],[9,11],[4,12],[1,9]]);
    shape(metal,[[3,6],[6,4],[10,4],[11,7],[10,10],[16,14],[18,16],[16,17],[13,14],[11,15],[10,13],[11,10],[6,10],[3,9]]);
    rect(dark,5,6,4,3);
  } else if(id==='lockpick') {
    shape('#82949d',[[6,13],[14,3],[18,3],[18,5],[15,5],[9,15]]);
    shape('#a46a42',[[2,15],[6,11],[11,14],[7,19],[3,19]]);
    rect('#e2b96a',6,12,4,2);
  } else if(id==='herb') {
    shape('#36543a',[[8,18],[10,8],[12,3],[13,4],[11,12],[10,18]]);
    shape('#578e50',[[9,13],[4,12],[2,7],[7,8],[10,11]]);
    shape('#8dbb69',[[10,9],[10,5],[14,2],[17,3],[15,8]]);
    shape('#76a65c',[[10,14],[13,10],[18,9],[16,14],[11,16]]);
  }
  return icons[id]=c.toDataURL();
}
export const itemInfo=id=>items[id];
export function itemIcon(id) { return icon(id); }
function starter() {
  return {
    heldModel:'',gear:{head:{id:'hood',count:1},chest:{id:'robe',count:1},legs:{id:'wraps',count:1},
      feet:{id:'boots',count:1},offhand:{id:'book',count:1}},
    hot:Array(5).fill(null),relics:Array(4).fill(null),
    bag:[...Array(18).fill(null),{id:'timber',count:12},{id:'stone',count:8},{id:'herb',count:4},...Array(6).fill(null)],selected:0
  };
}
function validStack(s) {
  return s && items[s.id] && (!s.id.endsWith('Key')||typeof s.keyId==='string'&&s.keyId.length>0&&s.keyId.length<300) && Number.isInteger(s.count) && s.count>0 && s.count<=(items[s.id].stack||1);
}
export class Inventory {
  constructor({onChange,onDrop}) {
    this.onChange=onChange;this.onDrop=onDrop;this.state=starter();this.cachedStats=null;
    this.open=false;this.cursor=null;this.preview=null;this.dragSlot=null;
    this.panel=document.getElementById('inventory');
    this.panel.addEventListener('click',e=>{
      const el=e.target.closest('[data-slot]');
      if(el)this.clickSlot(el.dataset.slot,e.shiftKey);
    });
    this.panel.addEventListener('dragstart',e=>{
      const el=e.target.closest('[data-slot]');
      if(!el || !this.get(el.dataset.slot)){e.preventDefault();return;}
      this.dragSlot=el.dataset.slot;e.dataTransfer.setData('text/plain',this.dragSlot);
      e.dataTransfer.effectAllowed='move';
    });
    this.panel.addEventListener('dragover',e=>{if(e.target.closest('[data-slot]'))e.preventDefault();});
    this.panel.addEventListener('drop',e=>{
      const el=e.target.closest('[data-slot]');if(!el)return;
      e.preventDefault();if(this.dragSlot)this.move(this.dragSlot,el.dataset.slot);
      this.dragSlot=null;this.cursor=null;this.changed();
    });
    this.panel.addEventListener('dragend',()=>{this.dragSlot=null;});
    this.render();
  }
  get(key) {
    const [type,id]=key.split(':');
    return type==='gear'?this.state.gear[id]:type==='combat'?this.state.combat:this.state[type]?.[Number(id)];
  }
  set(key,value) {
    const [type,id]=key.split(':');
    if(type==='gear'){this.state.gear[id]=value;this.cachedStats=null;}
    else if(type==='combat')this.state.combat=value;
    else {this.state[type][Number(id)]=value;if(type==='relics')this.cachedStats=null;}
  }
  accepts(key,stack) {
    if(!stack)return true;
    const [type,id]=key.split(':');
    return type==='relics'?items[stack.id].slot==='relic':type==='combat'?!!dungeonWeapons[stack.id]:type!=='gear'||items[stack.id].slot===id;
  }
  move(from,to) {
    if(from===to)return false;
    const a=this.get(from),b=this.get(to);
    if(!a || !this.accepts(to,a) || !this.accepts(from,b))return false;
    if(b && a.id===b.id && items[a.id].stack) {
      const amount=Math.min(a.count,items[a.id].stack-b.count);
      b.count+=amount;a.count-=amount;if(!a.count)this.set(from,null);
    } else {this.set(from,b);this.set(to,a);}
    return true;
  }
  clickSlot(key,quick) {
    if(quick) {
      const s=this.get(key);if(!s)return;
      const slot=items[s.id].slot;
      if(key.startsWith('hot:')||key.startsWith('relics:')||key.startsWith('gear:')){
        const free=this.state.bag.findIndex(x=>!x);
        if(free>=0)this.move(key,'bag:'+free);
      }else if(slot==='relic'){
        const free=this.state.relics.findIndex(x=>!x);
        if(free>=0)this.move(key,'relics:'+free);
      }else {
        const free=this.state.hot.findIndex(x=>!x);
        if(free>=0)this.move(key,'hot:'+free);
      }
      this.cursor=null;this.changed();return;
    }
    if(this.cursor) {
      if(this.cursor!==key)this.move(this.cursor,key);
      this.cursor=null;this.changed();
    } else if(this.get(key)) {this.cursor=key;this.render();}
  }
  select(index) {
    if(index<0||index>=5)return;
    this.state.selected=index;this.changed();
  }
  drop() {
    const key=this.open && this.cursor?this.cursor:'hot:'+this.state.selected;
    const stack=this.get(key);if(!stack)return;
    this.onDrop({...stack,count:1});
    if(--stack.count===0)this.set(key,null);
    this.cursor=null;this.changed();
  }
  canAdd(stack) {
    if(!validStack(stack))return false;
    const max=items[stack.id].stack||1;
    const slots=[...this.state.hot,...this.state.bag];
    return slots.reduce((n,s)=>n+(!s?max:s.id===stack.id?max-s.count:0),0)>=stack.count;
  }
  add(stack) {
    if(!validStack(stack))return false;
    let remaining=stack.count;
    const keys=[...this.state.hot.keys()].map(i=>'hot:'+i).concat([...this.state.bag.keys()].map(i=>'bag:'+i));
    for(const key of keys) {
      const s=this.get(key);
      if(s?.id===stack.id && items[s.id].stack) {
        const n=Math.min(remaining,items[s.id].stack-s.count);s.count+=n;remaining-=n;
      }
    }
    for(const key of keys) {
      if(!remaining)break;
      if(!this.get(key)) {
        const n=Math.min(remaining,items[stack.id].stack||1);
        this.set(key,{...stack,count:n});remaining-=n;
      }
    }
    if(remaining!==stack.count)this.changed();
    return remaining===0;
  }
  findItem(id,keyId) {
    for(const s of [...this.state.hot,...this.state.bag])
      if(s?.id===id&&(keyId===undefined||s.keyId===keyId))return s;
    return null;
  }
  remove(id,count=1,keyId) {
    const slots=[...this.state.hot,...this.state.bag];
    const matches=s=>s?.id===id&&(keyId===undefined||s.keyId===keyId);
    if(slots.filter(matches).reduce((n,s)=>n+s.count,0)<count)return false;
    for(const list of [this.state.hot,this.state.bag])for(let i=0;i<list.length&&count;i++){
      const s=list[i];if(!matches(s))continue;
      const n=Math.min(count,s.count);s.count-=n;count-=n;if(!s.count)list[i]=null;
    }
    this.changed();return true;
  }
  exchange(cost,reward) {
    if(!validStack(reward)||cost.some(c=>!validStack(c)))return false;
    const slots=[...this.state.hot,...this.state.bag].map(s=>s?{...s}:null);
    for(const c of cost){
      let left=c.count;
      for(let i=0;i<slots.length&&left;i++)if(slots[i]?.id===c.id&&!slots[i].keyId){
        const n=Math.min(left,slots[i].count);slots[i].count-=n;left-=n;
        if(!slots[i].count)slots[i]=null;
      }
      if(left)return false;
    }
    let left=reward.count;const max=items[reward.id].stack||1;
    for(const s of slots)if(s?.id===reward.id&&max>1){
      const n=Math.min(left,max-s.count);s.count+=n;left-=n;
    }
    for(let i=0;i<slots.length&&left;i++)if(!slots[i]){
      const n=Math.min(left,max);slots[i]={...reward,count:n};left-=n;
    }
    if(left)return false;
    const n=this.state.hot.length;
    this.state.hot=slots.slice(0,n);this.state.bag=slots.slice(n);
    this.changed();return true;
  }
  tradeLockpick() {
    if((this.state.hot.concat(this.state.bag).filter(s=>s?.id==='stone').reduce((n,s)=>n+s.count,0)<4)||
       (this.state.hot.concat(this.state.bag).filter(s=>s?.id==='timber').reduce((n,s)=>n+s.count,0)<3))return false;
    const simulated=this.state.hot.concat(this.state.bag).map(s=>s?{...s}:null);
    for(const [id,count] of [['stone',4],['timber',3]]){
      let left=count;
      for(let i=0;i<simulated.length&&left;i++)if(simulated[i]?.id===id){
        const n=Math.min(left,simulated[i].count);simulated[i].count-=n;left-=n;
        if(!simulated[i].count)simulated[i]=null;
      }
    }
    if(!simulated.some(s=>!s||s.id==='lockpick'&&s.count<32))return false;
    this.remove('stone',4);this.remove('timber',3);
    return this.add({id:'lockpick',count:1});
  }
  stats() {
    if(this.cachedStats)return this.cachedStats;
    const total={armor:0,regen:0,speed:0,health:0};
    for(const s of [...Object.values(this.state.gear),...(this.state.relics||[])])if(s) {
      const d=items[s.id];total.armor+=d.armor||0;total.regen+=d.regen||0;total.speed+=d.speed||0;total.health+=d.health||0;
    }
    return this.cachedStats=Object.freeze({armor:Math.min(8,total.armor),regen:Math.min(4,total.regen),speed:Math.min(.12,total.speed),health:Math.min(12,total.health)});
  }
  changed() {this.render();this.onChange?.();}
  restore(data) {
    if(!data || !Array.isArray(data.hot)||!Array.isArray(data.bag))return;
    this.cachedStats=null;
    this.state.heldModel=gearCatalog.some(e=>e.id===data.heldModel)?data.heldModel:'';
    const clean=s=>validStack(s)?{...s}:null;
    const legacy=data.hot.length>5||Object.hasOwn(data,'combat');
    const oldHot=data.hot.map(clean),combat=clean(data.combat)||clean(data.gear?.mainhand);
    const ordered=legacy?[combat,...oldHot]:oldHot;
    this.state.hot=Array.from({length:5},(_,i)=>ordered[i]||null);
    this.state.bag=data.bag.map(clean);
    while(this.state.bag.length<27)this.state.bag.push(null);
    const stash=s=>{if(!s)return;const free=this.state.bag.findIndex(v=>!v);if(free>=0)this.state.bag[free]=s;else this.state.bag.push(s);};
    for(const s of ordered.slice(5))stash(s);
    this.state.relics=Array.from({length:4},(_,i)=>{const s=clean(data.relics?.[i]);return s&&items[s.id].slot==='relic'?s:null;});
    for(const slot of gearSlots) {
      const s=clean(data.gear?.[slot]);
      if(s&&items[s.id].slot==='relic'){
        const free=this.state.relics.findIndex(v=>!v);
        if(free>=0)this.state.relics[free]=s;else stash(s);
      }else this.state.gear[slot]=s&&items[s.id].slot===slot?s:null;
    }
    const selected=legacy?(data.selected===-1?0:(data.selected??-1)+1):data.selected;
    this.state.selected=Number.isInteger(selected)&&selected>=0&&selected<5?selected:0;
    this.render();
  }
  reset() {this.state=starter();this.cachedStats=null;this.cursor=null;this.changed();}
  slotElement(key,gear=false,hud=false) {
    const s=this.get(key),button=document.createElement('button');
    button.type='button';button.className='item-slot';
    if(!hud)button.dataset.slot=key;
    if(this.cursor===key)button.classList.add('picked');
    if(hud&&s&&key==='hot:'+this.state.selected)button.classList.add('selected');
    if(s) {
      const img=document.createElement('img');
      if(!mobileDevice && (dungeonWeapons[s.id]||treasuryGear[s.id])){
        img.className='weapon-preview';
        if(icons[s.id])img.src=icons[s.id];
        else {img.hidden=true;weaponThumbnail(s.id).then(url=>{icons[s.id]=url;img.src=url;img.hidden=false;}).catch(e=>console.warn('Weapon preview failed',e));}
      }else img.src=icon(s.id);
      img.alt='';img.draggable=false;button.append(img);
      const d=items[s.id];button.title=t(d.name)+(d.damage?' · '+t('Damage')+' '+d.damage:'')+(d.armor?' · '+t('Armor')+' '+d.armor:'')+(d.regen?' · '+t('Energy')+' +'+d.regen+'/s':'')+(d.speed?' · '+t('Speed')+' +'+Math.round(d.speed*100)+'%':'');
      if(s.count>1){const count=document.createElement('small');count.textContent=s.count;button.append(count);}
      if(!hud)button.draggable=true;
    } else if(key==='combat:0'){
      button.title=t('Unarmed combat');
      button.innerHTML='<svg class="slot-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 19 5-5m-4-3 7 7m-3-7L19 3l2 2-8 9"/></svg>';
    } else button.title=t(gear?labels[key.split(':')[1]]:'Empty slot');
    if(gear) {
      const slot=key.split(':')[1];
      button.setAttribute('aria-label',t(labels[slot])+(s?' · '+t(items[s.id].name):''));
      if(!s) {
        const paths={
          head:'M4 15c0-7 3-11 8-11s8 4 8 11l-3 5H7z',
          chest:'m8 4 4 3 4-3 6 5-4 5-2-2v9H8v-9l-2 2-4-5z',
          legs:'M6 3h12l-1 18h-5l-1-11-1 11H5z',
          feet:'M5 4h8v10l6 2 2 4H4z',
          offhand:'M12 3 21 6v6c0 5-4 8-9 10-5-2-9-5-9-10V6z'
        };
        button.innerHTML='<svg class="slot-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[slot]+'"/></svg>';
      }
    }
    if(key.startsWith('relics:')&&!s){
      button.title=t('Relic slot');button.setAttribute('aria-label',button.title);
      button.innerHTML='<span class="relic-placeholder" aria-hidden="true">◇</span>';
    }
    if(key==='combat:0'){const n=document.createElement('span');n.className='slot-number';n.textContent='1';button.append(n);}
    if(key.startsWith('hot:')) {
      const n=document.createElement('span');n.className='slot-number';const index=Number(key.split(':')[1]);n.textContent=index<5?index+1:'';button.append(n);
    }
    return button;
  }
  render() {
    const fill=(id,keys,gear=false,hud=false)=>{
      const parent=document.getElementById(id);
      parent.replaceChildren(...keys.map(k=>this.slotElement(k,gear,hud)));
    };
    fill('armor-slots',gearSlots.slice(0,4).map(s=>'gear:'+s),true);
    fill('offhand-slot',['gear:offhand'],true);
    fill('backpack',this.state.bag.map((_,i)=>'bag:'+i));
    fill('inventory-hotbar',this.state.hot.map((_,i)=>'hot:'+i));
    fill('relic-slots',this.state.relics.map((_,i)=>'relics:'+i));
    fill('hotbar',this.state.hot.map((_,i)=>'hot:'+i),false,true);
    const s=this.stats();
    const stats=document.getElementById('gear-stats');
    const entries=[
      ['Armor',s.armor,'M12 3 21 6v6c0 5-4 8-9 10-5-2-9-5-9-10V6z'],
      ['Energy',s.regen,'m13 2-9 12h7l-1 8 10-13h-7z'],
      ['Speed',Math.round(s.speed*100)+'%','m3 7 6 5-6 5m8-10 6 5-6 5m7-10 5 5-5 5']
    ];
    stats.replaceChildren(...entries.map(([label,value,path])=>{
      const badge=document.createElement('span');
      badge.title=t(label)+' '+value;badge.setAttribute('aria-label',badge.title);
      badge.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
      badge.append(document.createTextNode(String(value)));return badge;
    }));
  }
  show(asset) {
    this.open=true;this.cursor=null;this.panel.hidden=false;this.render();
    if(!this.preview && asset) {
      const host=document.getElementById('skin-preview');
      const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(32,1,.1,30);
      const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;
      host.append(renderer.domElement);
      scene.add(new THREE.HemisphereLight(0xffefd7,0xa9c7db,2.1));
      const light=new THREE.DirectionalLight(0xffe6bc,2.5);light.position.set(3,5,4);scene.add(light);
      const model=clone(asset.root);scene.add(model);
      const animation=new THREE.AnimationMixer(model);
      if(asset.clips.Idle)animation.clipAction(asset.clips.Idle).play();
      camera.position.set(0,1.15,3.8);camera.lookAt(0,.95,0);
      this.preview={scene,camera,renderer,model,animation,angle:0};
      let dragging=false,lastX=0;
      host.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;host.setPointerCapture(e.pointerId);});
      host.addEventListener('pointermove',e=>{if(dragging){this.preview.angle+=(e.clientX-lastX)*.015;lastX=e.clientX;}});
      host.addEventListener('pointerup',()=>{dragging=false;});
      host.addEventListener('pointercancel',()=>{dragging=false;});
    }
  }
  replacePreview(asset) {
    if(!this.preview || !asset)return;
    const {scene,model,animation}=this.preview;
    animation.stopAllAction();scene.remove(model);
    const next=clone(asset.root),mixer=new THREE.AnimationMixer(next);
    if(asset.clips.Idle)mixer.clipAction(asset.clips.Idle).play();
    scene.add(next);this.preview.model=next;this.preview.animation=mixer;
  }
  hide() {this.open=false;this.cursor=null;this.panel.hidden=true;}
  renderPreview(dt) {
    if(!this.open||!this.preview)return;
    const {renderer,camera,scene,model,animation}=this.preview;
    const host=document.getElementById('skin-preview'),w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    if(renderer.domElement.width!==Math.floor(w*renderer.getPixelRatio()) || renderer.domElement.height!==Math.floor(h*renderer.getPixelRatio())) {
      renderer.setSize(w,h,false);camera.aspect=w/h;
      camera.position.z=3.8*Math.max(1,.7/camera.aspect);camera.updateProjectionMatrix();
    }
    model.rotation.y=this.preview.angle;animation.update(dt);renderer.render(scene,camera);
  }
}
