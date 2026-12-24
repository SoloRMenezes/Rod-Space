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
const names={tavern:'Hollowmere Tavern',market:'Hollowmere Market',church:'Hollowmere Chapel',mill:'Hollowmere Mill'};
const round=n=>Math.round(n*10000)/10000;
function houseEntrance(h,i){
 const d=doors[h.key],scale=h.height/d.height,c=Math.cos(h.rotation),s=Math.sin(h.rotation),base=hollowmereHeight(h.x,h.z);
 const coord=(x,z)=>{x=(x-d.center[0])*scale;z=(z-d.center[1])*scale;return {x:round(h.x+c*x+s*z),z:round(h.z-s*x+c*z)}};
 const entry={...coord(d.door[0],d.door[2]),y:round(base+d.door[1]*scale)};
 const outside=coord(...d.exit),exit={...outside,y:hollowmereHeight(outside.x,outside.z),yaw:h.rotation+Math.PI};
 return {id:'hollowmere-door-'+String(i+1).padStart(2,'0'),interiorId:'hollowmere-'+h.key+'-'+String(i+1).padStart(2,'0'),
  kind:'house',name:names[h.key]||'Hollowmere House '+String(i+1).padStart(2,'0'),
  entry,exit,reach:h.key==='market'?4.1:3.3,claimable:h.key.startsWith('home'),style:h.key,
  interiorSpawn:{x:0,y:0,z:2.5,yaw:0}};
}
function dungeon(id,name,type,x,z,yaw,difficulty,floors,cooldownMinutes){
 const y=hollowmereHeight(x,z);
 return {id,interiorId:id,kind:'dungeon',name,type,difficulty,floors,cooldownMinutes,reach:3.4,triggerRadius:1.25,
  entry:{x,y:y+1,z},exit:{x:x+Math.sin(yaw)*3,y,z:z+Math.cos(yaw)*3,yaw:yaw+Math.PI},
  yaw,interiorSpawn:{x:0,y:0,z:0,yaw:Math.PI}};
}
// Add new door/entrance records here. Fixed IDs are save/shard keys—never reuse
// them for a different property. Entry is the interactable target; exit is the
// safe outdoor return point; interiorSpawn is in the isolated cell's coordinates.
export const WORLD_ENTRANCES=[
 ...hollowmereHomes.flatMap((h,i)=>doors[h.key]?[houseEntrance(h,i)]:[]),
 dungeon('crypt-of-embers','Crypt of Embers','stairs',-6,-37,0,'easy',2,30),
 dungeon('mossdeep-cavern','Mossdeep Cavern','cave',-32,32,Math.PI/2,'normal',3,90),
 dungeon('veilgate-vault','Veilgate Vault','portal',39,32,Math.PI,'hard',4,240)
];
export const entranceById=id=>WORLD_ENTRANCES.find(e=>e.id===id||e.interiorId===id);
