// Fixed landmarks beyond the Hollowmere ward. IDs are persistent save keys.
export const frontierVillage={id:'brackenford',name:'Brackenford',x:800,z:-75,radius:225};
// The approach ends at the village square. Both roads continue east.
export const frontierRoad=[[85,-5],[108,-8],[135,-28],[160,-35],[185,-14],
 [216,9],[248,15],[275,4],[305,-24],[337,-37],[365,-28],[390,3],
 [420,15],[450,0],[477,-37],[510,-75],[553,-58],[600,-32],[665,-12],
 [730,-5],[770,-48],[800,-75]];
export const brackenfordBranches=[
 [[800,-75],[820,-105],[845,-140],[885,-170],[935,-195],[1000,-220],
  [1100,-250],[1230,-290],[1370,-350],[1510,-395],[1670,-445],
  [1820,-520],[1980,-575],[2150,-625],[2330,-680]],
 [[800,-75],[824,-50],[855,-27],[895,-12],[950,-5],[1030,-7],
  [1140,-25],[1260,-55],[1400,-35],[1550,15],[1710,65],
  [1870,85],[2030,50],[2190,-5],[2330,55]]
];
export const frontierSpurs=[
 [[275,4],[282,-16],[274,-39],[280,-65]],
 [[-300,0],[-325,18],[-354,44],[-355,72],[-335,92]],
 [[-18,350],[13,360],[43,380],[69,396],[90,387]],
 ...brackenfordBranches
];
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
 ['market',800,-113,5.2,3.2],['homeA',785,-105,5.6,3.1],
 ['homeB',825,-143,6,3.2],['homeA',810,-38,5.5,3.1],
 ['homeB',850,-73,6,3.2],['homeA',865,-96,5.5,3.1],
 ['church',867,-132,9,4.5],
 ['homeB',792,-145,6,3.2],['homeA',809,-170,5.5,3.1],
 ['homeB',842,-191,6,3.2],['homeA',875,-209,5.5,3.1],
 ['homeB',905,-222,6,3.2],['homeA',941,-235,5.5,3.1],
 ['homeA',890,-150,5.5,3.1],['homeB',916,-164,6,3.2],
 ['homeA',947,-171,5.5,3.1],['homeB',972,-185,6,3.2],
 ['homeB',837,-7,6,3.2],['homeA',868,13,5.5,3.1],
 ['homeB',906,19,6,3.2],['homeA',945,25,5.5,3.1],
 ['homeB',980,25,6,3.2],['homeA',895,-48,5.5,3.1],
 ['homeB',930,-52,6,3.2],['homeA',970,-47,5.5,3.1]
].map(([key,x,z,height,radius])=>({key,x,z,height,radius,rotation:streetFacing(x,z)}));
export const frontierNpcs=[
 {id:'bracken-warden',model:'Ranger',name:'Tamsin',role:'Warden',at:[790,-83],to:[790,-86],facing:1,
  lines:['Welcome to Brackenford. The eastern road forks here.','The lanterns mark the safe road through the bracken.']},
 {id:'bracken-merchant',model:'Hoarder',name:'Orin',role:'Trader',at:[808,-98],to:[810,-98],facing:0,
  lines:['I trade lockpicks for stone and timber.','The road brings goods from Hollowmere every morning.']},
 {id:'bracken-scribe',model:'Lorekeeper',name:'Vela',role:'Scribe',at:[839,-87],to:[839,-85],facing:2,
  lines:['The ruins beyond the ridge predate this village.','Three sealed halls lie along the old road.']}
];
// Cut a walkable corridor into the terraces, with gradual banks beside it.
const roadCells=new Map(),cellSize=32,bankReach=60;
for(const route of [frontierRoad,frontierSpurs[0],...brackenfordBranches])for(let i=1;i<route.length;i++){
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
 {id:'bracken-roadside',name:'Briarwatch Camp',x:143,z:-64,layout:'ring',patrols:5,loot:{id:'herb',count:8}},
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
