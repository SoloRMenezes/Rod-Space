// Fixed landmarks beyond the Hollowmere ward. IDs are persistent save keys.
export const frontierVillage={id:'brackenford',name:'Brackenford',x:205,z:-43,radius:29};
export const frontierRoad=[[85,-5],[108,-8],[126,-22],[140,-38],[159,-40],[175,-29],[188,-32],[205,-43],[225,-45],[245,-32],[268,-36]];
export const frontierSpurs=[
 [[245,-32],[260,-43],[271,-56],[280,-65]],
 [[-300,0],[-325,18],[-354,44],[-355,72],[-335,92]],
 [[-18,350],[13,360],[43,380],[69,396],[90,387]]
];
export const frontierHomes=[
 {key:'market',x:205,z:-52,height:5.2,radius:3.2,rotation:0},
 {key:'homeA',x:192,z:-49,height:5.6,radius:3.1,rotation:Math.PI/2},
 {key:'homeB',x:191,z:-38,height:6,radius:3.2,rotation:Math.PI/2},
 {key:'homeA',x:200,z:-34,height:5.5,radius:3.1,rotation:Math.PI},
 {key:'homeB',x:211,z:-34,height:6,radius:3.2,rotation:Math.PI},
 {key:'homeA',x:219,z:-42,height:5.5,radius:3.1,rotation:-Math.PI/2},
 {key:'church',x:219,z:-54,height:9,radius:4.5,rotation:-Math.PI/2}
];
export const frontierNpcs=[
 {id:'bracken-warden',model:'Ranger',name:'Tamsin',role:'Warden',at:[199,-43],to:[199,-46],facing:1,
  lines:['Welcome to Brackenford. The eastern trail leads to Cinderwatch.','The lanterns mark the safe road through the bracken.']},
 {id:'bracken-merchant',model:'Hoarder',name:'Orin',role:'Trader',at:[205,-47],to:[207,-47],facing:0,
  lines:['I trade lockpicks for stone and timber.','The road brings goods from Hollowmere every morning.']},
 {id:'bracken-scribe',model:'Lorekeeper',name:'Vela',role:'Scribe',at:[214,-48],to:[214,-46],facing:2,
  lines:['The ruins beyond the ridge predate this village.','Three sealed halls lie along the old road.']}
];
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
