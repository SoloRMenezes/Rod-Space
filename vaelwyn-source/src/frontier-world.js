// Fixed landmarks beyond the Hollowmere ward. IDs are persistent save keys.
export const frontierVillage={id:'brackenford',name:'Brackenford',x:800,z:-75,radius:29};
// The road crosses the original wilderness and the second square.
export const frontierRoad=[[85,-5],[108,-8],[135,-28],[160,-35],[185,-14],
 [216,9],[248,15],[275,4],[305,-24],[337,-37],[365,-28],[390,3],
 [420,15],[450,0],[477,-37],[510,-75],[553,-58],[600,-32],[665,-12],
 [730,-5],[770,-48],[800,-75],[830,-75],[880,-30],[960,30],[1050,85],
 [1150,40],[1250,-80],[1370,-150],[1480,-100],[1600,25],[1720,100],
 [1840,65],[1950,-50],[2080,-125],[2200,-85],[2330,-20]];
export const frontierSpurs=[
 [[275,4],[282,-16],[274,-39],[280,-65]],
 [[-300,0],[-325,18],[-354,44],[-355,72],[-335,92]],
 [[-18,350],[13,360],[43,380],[69,396],[90,387]]
];
export const frontierHomes=[
 {key:'market',x:800,z:-84,height:5.2,radius:3.2,rotation:0},
 {key:'homeA',x:787,z:-81,height:5.6,radius:3.1,rotation:Math.PI/2},
 {key:'homeB',x:786,z:-70,height:6,radius:3.2,rotation:Math.PI/2},
 {key:'homeA',x:795,z:-66,height:5.5,radius:3.1,rotation:Math.PI},
 {key:'homeB',x:806,z:-66,height:6,radius:3.2,rotation:Math.PI},
 {key:'homeA',x:814,z:-74,height:5.5,radius:3.1,rotation:-Math.PI/2},
 {key:'church',x:814,z:-86,height:9,radius:4.5,rotation:-Math.PI/2}
];
export const frontierNpcs=[
 {id:'bracken-warden',model:'Ranger',name:'Tamsin',role:'Warden',at:[794,-75],to:[794,-78],facing:1,
  lines:['Welcome to Brackenford, at the end of the eastern road.','The lanterns mark the safe road through the bracken.']},
 {id:'bracken-merchant',model:'Hoarder',name:'Orin',role:'Trader',at:[800,-79],to:[802,-79],facing:0,
  lines:['I trade lockpicks for stone and timber.','The road brings goods from Hollowmere every morning.']},
 {id:'bracken-scribe',model:'Lorekeeper',name:'Vela',role:'Scribe',at:[809,-80],to:[809,-78],facing:2,
  lines:['The ruins beyond the ridge predate this village.','Three sealed halls lie along the old road.']}
];
// Cut a walkable corridor into the terraces, with gradual banks beside it.
const roadCells=new Map(),cellSize=32,bankReach=60;
for(const route of [frontierRoad,frontierSpurs[0]])for(let i=1;i<route.length;i++){
 const a=route[i-1],b=route[i];
 for(let x=Math.floor((Math.min(a[0],b[0])-bankReach)/cellSize);x<=Math.floor((Math.max(a[0],b[0])+bankReach)/cellSize);x++)
 for(let z=Math.floor((Math.min(a[1],b[1])-bankReach)/cellSize);z<=Math.floor((Math.max(a[1],b[1])+bankReach)/cellSize);z++){
  const key=x+','+z;if(!roadCells.has(key))roadCells.set(key,[]);
  roadCells.get(key).push([a,b]);
 }
}
export function frontierBankLevel(x,z){
 if(x<20||x>2400||z< -250||z>220)return 4;
 let distance=Math.max(0,Math.hypot(x-frontierVillage.x,z-frontierVillage.z)-36);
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
