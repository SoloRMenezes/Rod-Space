import {frontierNpcs,frontierHomes} from './frontier-world.js';
import { Sphere, Vector3 } from 'three';
import {hollowmereHomes} from './hollowmere-village.js';

// Short routes stay outside the village buildings and their entrances.
export const villagers=[
  {id:'smith',model:'Engineer',name:'Bram',role:'Blacksmith',at:[-29,-4.5],to:[-27,-4.5],facing:1.2,
    lines:['Good steel takes patience. How goes your journey?',
      'The forge is warm today. A fine day to work the bellows.',
      'Keep your gear dry out there. Safe travels, friend.']},
  {id:'farmer',model:'Farmer_A',name:'Oren',role:'Farmer',at:[5,-7],to:[5,-10],facing:1,
    lines:['The harvest is coming along nicely. Welcome to Hollowmere!',
      'Mind the seedlings by the road. They are still finding their feet.',
      'A little rain tonight would make these fields very happy.']},
  {id:'gardener',model:'Farmer_B',name:'Mira',role:'Farmer',at:[11,13],to:[11,16],facing:-1,
    lines:['I bring fresh herbs to the market every morning. Lovely to meet you!',
      'The mint is growing wild again. It smells wonderful, though.',
      'Have you seen the flowers by the road? They opened this morning.']},
  {id:'scribe',model:'Lorekeeper',name:'Edda',role:'Scribe',at:[-13,-15],to:[-13,-17],facing:2,
    lines:['The old records say the ward has sheltered us for generations.',
      'I am copying a rather lovely tale about the northern stars.',
      'There is always another story to discover, is there not?']},
  {id:'merchant',model:'Hoarder',name:'Perrin',role:'Merchant',at:[5,-3],to:[5,-3],facing:1.5,
    lines:['Welcome! I am sorting the supplies for the next caravan.',
      'The road brought some fine stories along with the trade goods.',
      'Travel prepared beyond the ward, friend. And come back safely.']},
  {id:'innkeeper',model:'Cleric',name:'Sera',role:'Healer',at:[-4,9],to:[-4,11],facing:1.5,
    lines:['Take a breath, traveler. You are safe within the ward.',
      'I am drying herbs for a soothing cup of tea.',
      'Rest when you need to. Even the strongest adventurers do.']},
  {id:'traveller',model:'Ranger',name:'Rowan',role:'Scout',at:[-2,19],to:[-2,22],facing:0,
    lines:['Hello, traveler! The road into the village is clear today.',
      'I saw goblins near a camp in the woods. Take care out there.',
      'The view from the ridge is worth the climb, if you have time.']},
  {id:'potter',model:'Farmer_B',name:'Ada',role:'Potter',at:[-18,-7],to:[-17,-10],facing:1,
    lines:['The clay from the lakeshore fires beautifully.','I have a whole kiln of bowls to glaze.','A good handle takes more care than you might think.']},
  {id:'baker',model:'Farmer_A',name:'Tobin',role:'Baker',at:[-15,-16],to:[-14,-19],facing:2,
    lines:['The morning loaves are fresh from the oven.','I start kneading long before sunrise.','Nothing beats warm bread after a long walk.']},
  {id:'weaver',model:'Cleric',name:'Elin',role:'Weaver',at:[-8,-19],to:[-6,-20],facing:0,
    lines:['I am weaving a new cloak for the winter.','The blue thread comes out of the dye pot so bright.','I can mend a sleeve in no time, given the right thread.']},
  {id:'carpenter',model:'Engineer',name:'Hugh',role:'Carpenter',at:[-21,18],to:[-20,20],facing:1,
    lines:['These roof beams will last a good long while.','I am cutting timber for a new doorway.','Measure twice. Timber is too precious to waste.']},
  {id:'fisher',model:'Ranger',name:'Nessa',role:'Fisher',at:[9,17],to:[10,19],facing:0,
    lines:['The lake is quiet this morning.','I keep my nets mended for the next catch.','The fish bite best just before dawn.']},
  {id:'courier',model:'Hiker',name:'Finn',role:'Courier',at:[-12,25],to:[-10,27],facing:2,
    lines:['I have letters for the next village down the road.','The western trail is clear today.','A good pair of boots makes all the difference.']},
  {id:'herbalist',model:'Lorekeeper',name:'Iona',role:'Herbalist',at:[17,22],to:[19,23],facing:1,
    lines:['I dry the bitter herbs in the shade.','There are useful plants all along the woodland edge.','A little chamomile makes a soothing tea.']},
  {id:'trader',model:'Hoarder',name:'Darin',role:'Trader',at:[-24,18],to:[-26,19],facing:1,
    lines:['I am checking the last of the caravan goods.','The village could use more cloth this season.','I trade in stories as well as supplies.']},
];

export function nextVillagerLine(npc) {
  const lines=npc.def.lines;
  const index=npc.dialogueIndex||0;
  npc.dialogueIndex=(index+1)%lines.length;
  return lines[index];
}

const raySphere=new Sphere(new Vector3(),.65),intersection=new Vector3();
export function targetVillager(actors,position,ray,ground) {
  let nearest=null,best=Infinity;
  for(const npc of actors) {
    const p=npc.root.position;
    if(Math.hypot(position.x-p.x,position.z-p.z)>3.2)continue;
    raySphere.center.set(p.x,ground(p.x,p.z)+.95,p.z);
    if(!ray.intersectSphere(raySphere,intersection))continue;
    const distance=ray.origin.distanceToSquared(intersection);
    if(distance<best){best=distance;nearest=npc;}
  }
  return nearest;
}

// Triangle wave with a pause at each end. Each resident starts at a different phase.
export function routePosition(def,time,phase=0) {
  const dx=def.to[0]-def.at[0],dz=def.to[1]-def.at[1];
  const distance=Math.hypot(dx,dz);
  if(!distance)return {x:def.at[0],z:def.at[1],moving:false,angle:def.facing};
  const walk=distance/1.05,period=2*walk+6,t=(time+phase)%period;
  let u=0,moving=false,angle=Math.atan2(dx,dz);
  if(t<walk){u=t/walk;moving=true;}
  else if(t<walk+3){u=1;}
  else if(t<2*walk+3){u=1-(t-walk-3)/walk;moving=true;angle+=Math.PI;}
  else {angle=def.facing;}
  return {x:def.at[0]+dx*u,z:def.at[1]+dz*u,moving,angle};
}

// Keep each resident's short route clear of the saved building footprints.
export function fitVillageRoutes(definitions=villagers,homes=hollowmereHomes) {
  const occupied=[];
  const distanceToSegment=(x,z,a,b)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],length=dx*dx+dz*dz;
    const t=length?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/length)):0;
    return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
  };
  return definitions.map(def=>{
    const dx=def.to[0]-def.at[0],dz=def.to[1]-def.at[1];
    for(let r=0;r<=30;r+=1)for(let i=0;i<16;i++) {
      const angle=i*Math.PI/8,x=def.at[0]+Math.cos(angle)*r,z=def.at[1]+Math.sin(angle)*r;
      const at=[x,z],to=[x+dx,z+dz];
      if(homes.some(h=>distanceToSegment(h.x,h.z,at,to)<h.radius+.9))continue;
      if(occupied.some(p=>distanceToSegment(p[0],p[1],at,to)<1.8))continue;
      const samples=Array.from({length:Math.max(1,Math.ceil(Math.hypot(dx,dz)*2))+1},(_,j)=>{
        const u=j/Math.max(1,Math.ceil(Math.hypot(dx,dz)*2));
        return [x+dx*u,z+dz*u];
      });
      if(samples.some(p=>occupied.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<1.8)))continue;
      occupied.push(...samples);
      return {...def,at,to};
    }
    return def;
  });
}
export async function createVillageNpcs({scene,loadModel,makeCharacter,makeCustomCharacter,ground}) {
  const all=[...fitVillageRoutes(villagers),...fitVillageRoutes(frontierNpcs,frontierHomes)];
  const models=[...new Set(all.map(v=>v.model))];
  const loaded=await Promise.all(models.map(async model=>[model,await loadModel(model)]));
  const assets=Object.fromEntries(loaded);
  return Promise.all(all.map(async def=>{
    const actor=def.appearance&&makeCustomCharacter?await makeCustomCharacter(def.appearance):makeCharacter(assets[def.model],1.8);
    const root=actor.root;
    root.position.set(def.at[0],ground(...def.at),def.at[1]);root.rotation.y=def.facing;
    scene.add(root);
    return {def,root,actor};
  }));
}
