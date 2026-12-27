import {frontierHomes,frontierDungeons} from './frontier-world.js';
import {TAVERN_SPAWN} from './hollowmere-tavern.js';
import {hollowmereHomes} from './hollowmere-village.js';
import {hollowmereHeight} from './hollowmere-terrain.js';

// Door coordinates measured in the original KayKit meshes, before normalizing
// them to the saved building height and applying the village plot's rotation.
const doors={
 homeA:{center:[0,-.0418258],height:.93,door:[0,.16,.35],exit:[0,.47]},
 homeB:{center:[-.001289,.010674],height:1.28,door:[.14,.36,.245],exit:[.14,.70]},
 tavern:{center:[-.00915,-.03615],height:1.3966,door:[-.14,.37,.315],exit:[-.14,.76]},
 market:{center:[-.00169,-.0572],height:.98164,door:[.14,.16,.015],exit:[.14,.73]},
 church:{center:[0,.0175],height:1.645,door:[0,.16,.56],exit:[0,.73]},
 mill:{center:[.004986,.029321],height:1.3792,door:[0,.16,.415],exit:[0,.54]}
};
doors.forge=doors.homeB;
const names={forge:'Hollowmere Smithy',tavern:'Hollowmere Tavern',market:'Hollowmere Market',church:'Hollowmere Chapel',mill:'Hollowmere Mill'};
const round=n=>Math.round(n*10000)/10000;
function houseEntrance(h,i,frontier=false){
 const d=doors[h.key],scale=h.height/d.height,c=Math.cos(h.rotation),s=Math.sin(h.rotation),base=hollowmereHeight(h.x,h.z);
 const coord=(x,z)=>{x=(x-d.center[0])*scale;z=(z-d.center[1])*scale;return {x:round(h.x+c*x+s*z),z:round(h.z-s*x+c*z)}};
 const entry={...coord(d.door[0],d.door[2]),y:round(base+d.door[1]*scale)};
 const outside=coord(...d.exit),exit={...outside,y:hollowmereHeight(outside.x,outside.z),yaw:h.rotation+Math.PI};
 return {id:(frontier?'brackenford':'hollowmere')+'-door-'+String(i+1).padStart(2,'0'),interiorId:(frontier?'brackenford':'hollowmere')+'-'+h.key+'-'+String(i+1).padStart(2,'0'),
  kind:'house',name:frontier?'Brackenford '+({market:'Market',church:'Chapel'}[h.key]||'House '+(i+1)):(names[h.key]||'Hollowmere House '+String(i+1).padStart(2,'0')),
  entry,exit,doorYaw:h.rotation,reach:frontier?Math.max(2,Math.hypot(exit.x-entry.x,exit.z-entry.z)+.2):(h.key==='market'?2.4:2),claimable:h.key.startsWith('home'),style:h.key,
  interiorSpawn:h.key==='tavern'?{...TAVERN_SPAWN}:{x:0,y:0,z:2.5,yaw:0}};
}
function dungeon(id,name,type,x,z,yaw,difficulty,floors,cooldownMinutes){
 const y=hollowmereHeight(x,z);
 return {id,interiorId:id,kind:'dungeon',public:true,name,type,difficulty,floors,cooldownMinutes,reach:3.4,triggerRadius:1.25,
  entry:{x,y:y+1,z},exit:{x:x+Math.sin(yaw)*3,y,z:z+Math.cos(yaw)*3,yaw:yaw+Math.PI},
  yaw,interiorSpawn:{x:0,y:0,z:0,yaw:Math.PI}};
}
// Add new door/entrance records here. Fixed IDs are save/shard keys—never reuse
// them for a different property. Entry is the interactable target; exit is the
// safe outdoor return point; interiorSpawn is in the isolated cell's coordinates.
export const WORLD_ENTRANCES=[
 ...hollowmereHomes.flatMap((h,i)=>doors[h.key]?[houseEntrance(h,i)]:[]),
 ...frontierHomes.map((h,i)=>houseEntrance(h,i,true)),
 ...frontierDungeons.map(d=>dungeon(d.id,d.name,d.type,d.x,d.z,d.yaw,d.difficulty,d.floors,d.cooldownMinutes)),
 dungeon('crypt-of-embers','Crypt of Embers','stairs',110,-560,Math.PI,'easy',2,30),
 dungeon('mossdeep-cavern','Mossdeep Cavern','cave',-560,-100,0,'normal',3,90),
 dungeon('veilgate-vault','Veilgate Vault','portal',560,100,0,'hard',4,240),
 dungeon('wraithroot-hollow','Wraithroot Hollow','stairs',-100,560,0,'normal',3,90)
];
export const entranceById=id=>WORLD_ENTRANCES.find(e=>e.id===id||e.interiorId===id);

// House doors can only be used from the exterior side of the door plane.
export function canUseEntrance(e,p) {
 const dx=p.x-e.entry.x,dz=p.z-e.entry.z;
 if(!isPublicEntrance(e))return false;
 if(Math.hypot(dx,dz)>e.reach||Math.abs(p.y-e.entry.y)>=3)return false;
 if(e.kind!=='house')return true;
 const forward=dx*Math.sin(e.doorYaw)+dz*Math.cos(e.doorYaw);
 const lateral=dx*Math.cos(e.doorYaw)-dz*Math.sin(e.doorYaw);
 return forward>=-.12&&Math.abs(lateral)<=.85;
}

// Dungeon IDs remain stable when their entrances move outside Hollowmere.
export const isPublicEntrance=e=>e.kind!=='dungeon'||e.public===true;
