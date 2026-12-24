import * as THREE from 'three';
import { t } from './locale.js';
import { gearCatalog } from './gear-catalog.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const items={
  hood:{name:'Woven Hood',slot:'head',armor:1},
  robe:{name:'Mage Robe',slot:'chest',armor:3},
  wraps:{name:'Travel Wraps',slot:'legs',armor:2},
  boots:{name:'Trail Boots',slot:'feet',armor:1},
  book:{name:'Focus Book',slot:'offhand',regen:2},
  scoutBoots:{name:'Swift Boots',slot:'feet',armor:2,speed:.08},
  timber:{name:'Timber',stack:64},
  stone:{name:'Stone',stack:64},
  herb:{name:'Healing Herb',stack:64}
};
const gearSlots=['head','chest','legs','feet','offhand'];
const labels={head:'Head',chest:'Chest',legs:'Legs',feet:'Feet',offhand:'Off hand'};
const icons={};

function icon(id) {
  if(icons[id])return icons[id];
  const c=document.createElement('canvas');c.width=c.height=20;
  const g=c.getContext('2d');
  const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
  const shape=(color,points)=>{g.fillStyle=color;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};
  const dark='#342d38',edge='#493955',mid='#70578f',lit='#a18ac3',gold='#e2b96a';
  if(id==='hood') {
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
    hot:[{id:'timber',count:12},{id:'stone',count:8},{id:'herb',count:4},{id:'scoutBoots',count:1},...Array(5).fill(null)],
    bag:Array(27).fill(null),selected:-1
  };
}
function validStack(s) {
  return s && items[s.id] && Number.isInteger(s.count) && s.count>0 && s.count<=(items[s.id].stack||1);
}
export class Inventory {
  constructor({onChange,onDrop}) {
    this.onChange=onChange;this.onDrop=onDrop;this.state=starter();
    this.open=false;this.cursor=null;this.preview=null;this.dragSlot=null;
    this.panel=document.getElementById('inventory');
    this.heldSelect=document.getElementById('held-model');
    this.heldPicker=document.getElementById('held-picker');
    document.getElementById('choose-held').addEventListener('click',()=>this.heldPicker.showModal());
    for(const entry of gearCatalog) {
      const option=document.createElement('option');option.value=entry.id;option.textContent=entry.label;
      this.heldSelect.append(option);
    }
    this.heldSelect.addEventListener('change',()=>{
      this.state.heldModel=gearCatalog.some(e=>e.id===this.heldSelect.value)?this.heldSelect.value:'';
      this.changed();
    });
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
    return type==='gear'?this.state.gear[id]:this.state[type]?.[Number(id)];
  }
  set(key,value) {
    const [type,id]=key.split(':');
    if(type==='gear')this.state.gear[id]=value;
    else this.state[type][Number(id)]=value;
  }
  accepts(key,stack) {
    if(!stack)return true;
    const [type,id]=key.split(':');
    return type!=='gear'||items[stack.id].slot===id;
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
      if(!key.startsWith('gear:') && slot && !this.get('gear:'+slot))this.move(key,'gear:'+slot);
      else {
        const type=key.startsWith('hot:')?'bag':'hot';
        const free=this.state[type].findIndex(x=>!x);
        const fallback=this.state.bag.findIndex(x=>!x);
        if(free>=0)this.move(key,type+':'+free);
        else if(key.startsWith('gear:') && fallback>=0)this.move(key,'bag:'+fallback);
      }
      this.cursor=null;this.changed();return;
    }
    if(this.cursor) {
      if(this.cursor!==key)this.move(this.cursor,key);
      this.cursor=null;this.changed();
    } else if(this.get(key)) {this.cursor=key;this.render();}
  }
  select(index) {
    if(index< -1||index>=9)return;
    this.state.selected=index;this.changed();
  }
  drop() {
    const key=this.open && this.cursor?this.cursor:'hot:'+this.state.selected;
    const stack=this.get(key);if(!stack)return;
    this.onDrop({id:stack.id,count:1});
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
        this.set(key,{id:stack.id,count:n});remaining-=n;
      }
    }
    if(remaining!==stack.count)this.changed();
    return remaining===0;
  }
  stats() {
    const total={armor:0,regen:0,speed:0};
    for(const s of Object.values(this.state.gear))if(s) {
      const d=items[s.id];total.armor+=d.armor||0;total.regen+=d.regen||0;total.speed+=d.speed||0;
    }
    return total;
  }
  changed() {this.render();this.onChange?.();}
  restore(data) {
    if(!data || !Array.isArray(data.hot)||data.hot.length!==9||!Array.isArray(data.bag)||data.bag.length!==27)return;
    this.state.heldModel=gearCatalog.some(e=>e.id===data.heldModel)?data.heldModel:'';
    const clean=s=>validStack(s)?{id:s.id,count:s.count}:null;
    this.state.hot=data.hot.map(clean);this.state.bag=data.bag.map(clean);
    for(const slot of gearSlots) {
      const s=clean(data.gear?.[slot]);this.state.gear[slot]=s && items[s.id].slot===slot?s:null;
    }
    this.state.selected=Number.isInteger(data.selected)&&data.selected>=-1&&data.selected<9?data.selected:-1;
    this.render();
  }
  reset() {this.state=starter();this.cursor=null;this.changed();}
  slotElement(key,gear=false,hud=false) {
    const s=this.get(key),button=document.createElement('button');
    button.type='button';button.className='item-slot';
    if(!hud)button.dataset.slot=key;
    if(this.cursor===key)button.classList.add('picked');
    if(key==='hot:'+this.state.selected)button.classList.add('selected');
    if(s) {
      const img=document.createElement('img');img.src=icon(s.id);img.alt='';img.draggable=false;button.append(img);
      const d=items[s.id];button.title=t(d.name)+(d.armor?' · '+t('Armor')+' '+d.armor:'')+(d.regen?' · '+t('Energy')+' +'+d.regen+'/s':'')+(d.speed?' · '+t('Speed')+' +'+Math.round(d.speed*100)+'%':'');
      if(s.count>1){const count=document.createElement('small');count.textContent=s.count;button.append(count);}
      if(!hud)button.draggable=true;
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
    if(key.startsWith('hot:')) {
      const n=document.createElement('span');n.className='slot-number';const index=Number(key.split(':')[1]);n.textContent=index<8?index+2:'';button.append(n);
    }
    return button;
  }
  render() {
    this.heldSelect.value=this.state.heldModel||'';
    const fill=(id,keys,gear=false,hud=false)=>{
      const parent=document.getElementById(id);
      parent.replaceChildren(...keys.map(k=>this.slotElement(k,gear,hud)));
    };
    fill('armor-slots',gearSlots.slice(0,4).map(s=>'gear:'+s),true);
    fill('offhand-slot',['gear:offhand'],true);
    fill('backpack',this.state.bag.map((_,i)=>'bag:'+i));
    fill('inventory-hotbar',this.state.hot.map((_,i)=>'hot:'+i));
    fill('hotbar',this.state.hot.slice(0,8).map((_,i)=>'hot:'+i),false,true);
    const combat=document.createElement('button');
    combat.type='button';combat.className='item-slot combat-slot'+(this.state.selected===-1?' selected':'');
    combat.title=t('Combat');combat.setAttribute('aria-label',t('Combat'));
    combat.innerHTML='<svg class="slot-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12V8a2 2 0 0 1 4 0v3-6a2 2 0 0 1 4 0v6-5a2 2 0 0 1 4 0v6-3a2 2 0 0 1 4 0v5c0 5-3 8-8 8h-2c-3 0-5-2-7-5l-2-4c-1-3 2-4 4-2l3 3"/></svg><span class="slot-number">1</span>';
    document.getElementById('hotbar').prepend(combat);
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
  hide() {if(this.heldPicker.open)this.heldPicker.close();this.open=false;this.cursor=null;this.panel.hidden=true;}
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
