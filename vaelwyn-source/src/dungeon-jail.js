// The jail uses local coordinates with its corridor running along the Z axis.
export const JAIL_PRESET = 'numbered-room-7';

export function chooseJailRoom(rooms, edges, bossRoom, rank) {
 const candidates = rooms.slice(1).filter(room => {
  if (room === bossRoom) return false;
  const neighbours = edges.filter(e => e.includes(room.id))
   .map(e => rooms.find(r => r.id === e.find(id => id !== room.id)));
  if (neighbours.length !== 2 || neighbours.some(r => !r || r === rooms[0])) return false;
  const [a,b] = neighbours;
  return a.gx+b.gx === 2*room.gx && a.gz+b.gz === 2*room.gz;
 });
 if (!candidates.length) return null;
 const room = candidates.reduce((a,b) => rank(a.id) < rank(b.id) ? a : b);
 room.presetId = JAIL_PRESET;
 room.presetAngle = edges.some(e => e.includes(room.id) &&
  rooms.find(r => r.id === e.find(id => id !== room.id))?.gx !== room.gx) ? Math.PI/2 : 0;
 room.kind = 'combat';
 return room;
}

export function jailWorldPose(room, point) {
 const a=room.presetAngle||0,c=Math.cos(a),s=Math.sin(a);
 return {x:room.x+c*point.x+s*point.z,z:room.z-s*point.x+c*point.z,
  angle:(point.angle||0)+a};
}

export function jailEnemies(room, cells, hpScale, onePerCell=false) {
 return cells.flatMap(cell => (onePerCell?(cell.spawns||[]).slice(0,1):(cell.spawns||[])).map((spawn,i) => {
  const pos=jailWorldPose(room,spawn);
  const inside=jailWorldPose(room,{x:cell.side*5.2,z:cell.z});
  const outside=jailWorldPose(room,{x:cell.side*2.6,z:cell.z});
  const side=jailWorldPose({x:0,z:0,presetAngle:room.presetAngle},{x:cell.side,z:0});
  return {id:room.id+'-jail-'+cell.id+'-'+i,model:'skeleton',...pos,
   hp:Math.round(75*hpScale),damage:Math.round(9*hpScale),height:1.75,speed:2.8,
   jailExit:{inside,outside,side}};
 }));
}

// Guide a prisoner through the doorway before pursuing someone in the corridor.
export function jailPursuitTarget(exit, position, player) {
 if (!exit) return player;
 const {inside,outside,side}=exit;
 const along=(p,o)=>(p.x-o.x)*side.x+(p.z-o.z)*side.z;
 if (along(position,outside)<=.5 || along(player,outside)>1.3) return player;
 const lateral=Math.abs((position.x-inside.x)*side.z-(position.z-inside.z)*side.x);
 return lateral>.55 && along(position,inside)>.25 ? inside : outside;
}

// A physical key rests inside one cell, away from its bed and prisoner.
export function jailKeyPosition(room,cells,rank) {
 const cell=cells.reduce((a,b)=>rank(a.id)<rank(b.id)?a:b);
 return jailWorldPose(room,{x:cell.side*6.6,z:cell.z+.95});
}
