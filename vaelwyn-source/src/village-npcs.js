import { Sphere, Vector3 } from 'three';

// Short routes stay outside the village buildings and their entrances.
export const villagers=[
  {id:'smith',model:'Engineer',name:'Bram',role:'Blacksmith',at:[-13,1],to:[-13,3],facing:1.2,
    line:'Good steel takes patience. Keep your blade dry out there.'},
  {id:'farmer',model:'Farmer_A',name:'Oren',role:'Farmer',at:[5,-7],to:[5,-10],facing:1,
    line:'The harvest is coming along. Mind the seedlings by the road.'},
  {id:'gardener',model:'Farmer_B',name:'Mira',role:'Farmer',at:[11,13],to:[11,16],facing:-1,
    line:'I bring the fresh herbs to the market every morning.'},
  {id:'scribe',model:'Lorekeeper',name:'Edda',role:'Scribe',at:[-13,-15],to:[-13,-17],facing:2,
    line:'The old records mention a ward around this valley. It still holds.'},
  {id:'merchant',model:'Hoarder',name:'Perrin',role:'Merchant',at:[5,-3],to:[5,-3],facing:1.5,
    line:'Supplies are getting scarce beyond the ward. Travel prepared.'},
  {id:'innkeeper',model:'Cleric',name:'Sera',role:'Healer',at:[-4,9],to:[-4,11],facing:1.5,
    line:'Rest within the ward if you need to recover your strength.'},
  {id:'traveller',model:'Ranger',name:'Rowan',role:'Scout',at:[-2,19],to:[-2,22],facing:0,
    line:'I saw movement in the woods. The goblins have a camp out there.'}
];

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
