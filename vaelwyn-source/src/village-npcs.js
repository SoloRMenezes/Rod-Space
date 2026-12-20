import { Sphere, Vector3 } from 'three';

// Short routes stay outside the village buildings and their entrances.
export const villagers=[
  {id:'smith',model:'Engineer',name:'Bram',role:'Blacksmith',at:[-13,1],to:[-13,3],facing:1.2,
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
      'The view from the ridge is worth the climb, if you have time.']}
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

export async function createVillageNpcs({scene,loadModel,makeCharacter,ground}) {
  const models=[...new Set(villagers.map(v=>v.model))];
  const loaded=await Promise.all(models.map(async model=>[model,await loadModel(model)]));
  const assets=Object.fromEntries(loaded);
  return villagers.map(def=>{
    const actor=makeCharacter(assets[def.model],1.8);
    const root=actor.root;
    root.position.set(def.at[0],ground(...def.at),def.at[1]);root.rotation.y=def.facing;
    scene.add(root);
    return {def,root,actor};
  });
}
