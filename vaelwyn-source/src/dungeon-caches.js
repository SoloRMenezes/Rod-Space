// Add supplies independently of the layout RNG so existing rooms and keys stay put.
export function addDungeonCaches({rooms,chests,enemies,gates,traps,pickupKeys,entryKey},library,selectPreset,random) {
 const decorations=[];
 for(const [index,room] of rooms.entries()){
  if(!index||room.presetId||room.kind==='boss'||room.kind==='trap')continue;
  const roll=random(room.id);
  if(room.kind!=='treasure'&&roll()>.65)continue;
  const preset=selectPreset(library,room,index);
  const blocks=[];
  for(const p of preset?.props||[]){
   const m=library.catalog[p.model];
   if(!m||Math.abs(p.y||0)>.5||/^(layout_(stone|wood|water)|piece_floor_)/.test(p.model))continue;
   const a=p.angle||0,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
   blocks.push({x:room.x+p.x,z:room.z+p.z,rx:(c*m.w+s*m.d)/2,rz:(s*m.w+c*m.d)/2});
  }
  const clear=(x,z,r)=>!blocks.some(b=>Math.abs(x-b.x)<b.rx+r&&Math.abs(z-b.z)<b.rz+r)&&
   !chests.some(c=>Math.hypot(x-c.x,z-c.z)<r+1.05)&&
   !enemies.some(e=>Math.hypot(x-e.x,z-e.z)<r+.85)&&
   !gates.some(g=>Math.hypot(x-g.x,z-g.z)<r+2.5)&&
   !traps.some(t=>Math.hypot(x-t.x,z-t.z)<r+t.radius)&&
   ![...pickupKeys,...(entryKey?[entryKey]:[])].some(k=>Math.hypot(x-k.x,z-k.z)<r+1)&&
   Math.hypot(x-room.x,z-room.z)>r+1.25;
  const limit=(room.size||5)*2.6/2-1.3;
  const candidates=[];
  for(let dx=-limit;dx<=limit+.01;dx+=.65)for(let dz=-limit;dz<=limit+.01;dz+=.65)
   candidates.push({x:room.x+dx,z:room.z+dz,rank:roll()});
  candidates.sort((a,b)=>a.rank-b.rank);
  const spot=candidates.find(p=>clear(p.x,p.z,.8));
  if(!spot)continue;
  chests.push({id:room.id+'-supply',x:spot.x,z:spot.z,mimic:false,
   loot:{id:roll()<.5?'herb':'stone',count:5+Math.floor(roll()*5)}});
  const prop=candidates.find(p=>Math.hypot(p.x-spot.x,p.z-spot.z)>1.35&&
   Math.hypot(p.x-spot.x,p.z-spot.z)<2.6&&clear(p.x,p.z,.38));
  if(prop){
   decorations.push({model:['coinsMedium','potA_decorated','lootSackA'][Math.floor(roll()*3)],x:prop.x,z:prop.z});
   blocks.push({x:prop.x,z:prop.z,rx:.45,rz:.45});
  }
 }
 return decorations;
}
