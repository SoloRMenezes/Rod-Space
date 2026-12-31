// Fixed landmarks beyond the Hollowmere ward. IDs are persistent save keys.
export const frontierVillage={id:'brackenford',name:'Brackenford',x:800,z:-75,radius:225};
// The approach ends at the village square. Both roads continue east.
export const frontierRoad=[[85,-5],[108,-8],[135,-28],[160,-35],[185,-14],
 [216,9],[248,15],[275,4],[305,-24],[337,-37],[365,-28],[390,3],
 [420,15],[450,0],[477,-37],[510,-75],[553,-58],[600,-32],[665,-12],
 [730,-5],[770,-48],[800,-75]];
export const brackenfordBranches=[
 [[800,-75],[820,-110],[850,-155],[895,-205],[950,-245],[1015,-275],
  [1100,-310],[1230,-345],[1370,-390],[1510,-435],[1670,-475],
  [1820,-530],[1980,-575],[2150,-625],[2330,-680]],
 [[800,-75],[825,-40],[855,5],[900,48],[955,78],[1025,105],
  [1140,115],[1260,100],[1400,65],[1550,45],[1710,65],
  [1870,85],[2030,50],[2190,-5],[2330,55]]
];
// Only public village roads are rendered. Camps and dungeon entrances are reached off-road.
export const frontierSpurs=[...brackenfordBranches];
// Face each frontage toward the nearest street.
function streetFacing(x,z){
 let distance=Infinity,angle=0;
 for(const route of [frontierRoad,...brackenfordBranches])for(let i=1;i<route.length;i++){
  const [ax,az]=route[i-1],[bx,bz]=route[i],dx=bx-ax,dz=bz-az;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
  const vx=ax+t*dx-x,vz=az+t*dz-z,d=vx*vx+vz*vz;
  if(d<distance){distance=d;angle=Math.atan2(vx,vz);}
 }
 return angle;
}
// The first seven plots retain their existing door IDs.
export const frontierHomes=[
 ["market",804,-116,5.2,3.2],
 ["homeA",791,-103,5.6,3.1],
 ["homeB",822,-145,6,3.2],
 ["homeA",808,-35,5.5,3.1],
 ["homeB",840,-58,6,3.2],
 ["homeA",846,-110,5.5,3.1],
 ["church",864,-137,9,4.5],
 ["homeB",833,-98,6,3.2],
 ["homeA",845,-40,5.5,3.1],
 ["homeB",851,-127,6,3.2],
 ["homeA",873,0,5.5,3.1],
 ["homeB",880,-165,6,3.2],
 ["homeA",895,22,5.5,3.1],
 ["homeA",902,-189,5.5,3.1],
 ["homeB",934,49,6,3.2],
 ["homeA",940,-219,5.5,3.1],
 ["homeB",825,-69,6,3.2],
 ["homeB",813,-131,6,3.2],
 ["homeA",854,-25,5.5,3.1],
 ["homeB",870,-153,6,3.2],
 ["homeA",884,11,5.5,3.1],
 ["homeB",891,-177,6,3.2],
 ["homeA",907,32,5.5,3.1],
 ["homeB",927,-209,6,3.2],
 ["homeA",948,56,5.5,3.1]
].map(([key,x,z,height,radius])=>({key,x,z,height,radius,rotation:streetFacing(x,z)}));
export const frontierNpcs=[
 {id:'bracken-warden',model:'Ranger',name:'Tamsin',role:'Warden',at:[790,-83],to:[790,-86],facing:1,
  lines:['Welcome to Brackenford. The eastern road forks here.','The lanterns mark the safe road through the bracken.']},
 {id:'bracken-merchant',model:'Hoarder',name:'Orin',role:'Trader',at:[803,-100],to:[804,-101],facing:0,
  lines:['I trade lockpicks for stone and timber.','The road brings goods from Hollowmere every morning.']},
 {id:'bracken-scribe',model:'Lorekeeper',name:'Vela',role:'Scribe',at:[839,-87],to:[839,-85],facing:2,
  lines:['The ruins beyond the ridge predate this village.','Three sealed halls lie along the old road.']}
];
// Cut a walkable corridor into the terraces, with gradual banks beside it.
const roadCells=new Map(),cellSize=32,bankReach=60;
for(const route of [frontierRoad,...brackenfordBranches])for(let i=1;i<route.length;i++){
 const a=route[i-1],b=route[i];
 for(let x=Math.floor((Math.min(a[0],b[0])-bankReach)/cellSize);x<=Math.floor((Math.max(a[0],b[0])+bankReach)/cellSize);x++)
 for(let z=Math.floor((Math.min(a[1],b[1])-bankReach)/cellSize);z<=Math.floor((Math.max(a[1],b[1])+bankReach)/cellSize);z++){
  const key=x+','+z;if(!roadCells.has(key))roadCells.set(key,[]);
  roadCells.get(key).push([a,b]);
 }
}
export function frontierBankLevel(x,z){
 if(x<20||x>2400||z< -750||z>220)return 4;
 let distance=Math.max(0,Math.hypot(x-frontierVillage.x,z-frontierVillage.z)-225);
 const segments=roadCells.get(Math.floor(x/cellSize)+','+Math.floor(z/cellSize));
 if(segments)for(const [a,b] of segments){
  const dx=b[0]-a[0],dz=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
  distance=Math.min(distance,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz));
 }
 return Math.min(4,1+Math.floor(Math.max(0,distance-10)/16));
}
export const frontierLowland=(x,z)=>frontierBankLevel(x,z)===1;
export const frontierCamps=[
 {id:'eastwood-hollow',name:'Eastwood Hollow',x:175,z:120,layout:'ring',patrols:7,loot:{id:'stone',count:14}},
 {id:'bracken-roadside',name:'Briarwatch Camp',x:230,z:-100,layout:'ring',patrols:5,loot:{id:'herb',count:8}},
 {id:'western-hollow',name:'Splitroot Camp',x:-310,z:53,layout:'fork',patrols:7,loot:{id:'stone',count:16}},
 {id:'northern-approach',name:'Ashen Lookout',x:50,z:-365,layout:'line',patrols:6,loot:{id:'lockpick',count:2}},
 {id:'southern-approach',name:'Rooksmoke Camp',x:-65,z:355,layout:'crescent',patrols:8,loot:{id:'scoutBoots',count:1}}
];
export const frontierDungeons=[
 {id:'cinderwatch-keep',name:'Cinderwatch Keep',type:'stairs',x:280,z:-68,yaw:Math.PI/2,difficulty:'hard',floors:4,cooldownMinutes:180},
 {id:'rootbound-catacombs',name:'Rootbound Catacombs',type:'cave',x:-335,z:95,yaw:0,difficulty:'normal',floors:4,cooldownMinutes:120},
 {id:'sunken-observatory',name:'Sunken Observatory',type:'portal',x:90,z:390,yaw:0,difficulty:'hard',floors:5,cooldownMinutes:240}
];
export const nearFrontierVillage=(x,z,r=0)=>Math.hypot(x-frontierVillage.x,z-frontierVillage.z)<frontierVillage.radius+r;
export const nearFrontierCamp=(x,z,r=0)=>frontierCamps.some(c=>Math.hypot(x-c.x,z-c.z)<23+r);
