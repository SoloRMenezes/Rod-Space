// Metres, with north along negative Z. Shared by the simulation, scenery and chart.
export const HALF=9000;
// Time to leave playable airspace for a velocity, or distance for a unit direction.
export function airspaceExit(p,dx,dy,dz){
 const exit=(start,step,low,high)=>step>0?(high-start)/step:step<0?(low-start)/step:Infinity;
 return Math.max(0,Math.min(exit(p.x,dx,-HALF-32,HALF+32),exit(p.y,dy,-500,3232),exit(p.z,dz,-HALF-32,HALF+32)));
}
export const fields=[
 {id:'cape',name:'岬角海航站',code:'CP',x:-180,z:140,h:52,a:0,len:1180,kind:'coast'},
 {id:'port',name:'白港国际机场',code:'WH',x:-1150,z:-3650,h:38,a:.54,len:1800,kind:'port'},
 {id:'alpine',name:'雪脊山口机场',code:'SR',x:-5340,z:-5250,h:660,a:-.36,len:940,kind:'ridge'},
 {id:'farm',name:'金穗草地机场',code:'GV',x:-4150,z:1920,h:97,a:1.18,len:720,kind:'farm'},
 {id:'isle',name:'东屿机场',code:'EI',x:4520,z:-1520,h:62,a:.32,len:1050,kind:'isle'},
 {id:'lake',name:'青湖水库机场',code:'BL',x:-1790,z:6010,h:87,a:-.72,len:980,kind:'lake'}
];
export const sites=[
 {name:'白港码头',x:coast(-2810)-38,z:-2810},{name:'潮门大桥',x:100,z:-1680},
 {name:'潮汐灯塔',x:697,z:180},{name:'风车海崖',x:100,z:3500},
 {name:'青湖水库',x:-3450,z:5740},{name:'北岭主峰',x:-6720,z:-4000}
];
export function river(x){return -1730+Math.sin(x/1020)*310+Math.sin(x/450)*105}
export const roads=[
 [[-380,700],[-470,-550],[100,river(100)+770],[100,river(100)+700],[100,river(100)-510],[100,river(100)-580],[-40,-2700],[-620,-3100],[-1650,-3950]],
 [[-490,220],[-1320,370],[-2320,1240],[-3810,1360],[-4530,2100],[-4480,3230],[-2300,4520],[-1910,5500]],
 [[-1690,-4060],[-2710,-4320],[-3650,-4810],[-4460,-5430],[-5540,-5570]],
 [[-491,670],[-200,1740],[20,2680],[-200,3660],[-920,4680],[-1400,5620]],
 [[4140,-1780],[3880,-2070],[3900,-2620],[4350,-3070],[4790,-2870]]
];
const limit=n=>Math.max(0,Math.min(1,n));
function smooth(n){const t=limit(n);return t*t*(3-2*t)}
export function coast(z){return 640+290*Math.sin(z/1020)+205*Math.cos(z/530)+75*Math.sin(z/160)}

export const fieldById=id=>fields.find(f=>f.id===id)||fields[0];
export function fieldPoint(f,u,v){return [f.x+u*Math.cos(f.a)+v*Math.sin(f.a),f.z-u*Math.sin(f.a)+v*Math.cos(f.a)]}
for(const f of fields){f.cos=Math.cos(f.a);f.sin=Math.sin(f.a)}
const islands=[[4520,-2000,1550,2410,186],[3200,2460,1100,1550,208],[6000,5650,1440,900,136],[3180,-5640,1320,790,138],[6530,-4500,690,1170,119],[1910,0,480,510,82]];
function mound(x,z,cx,cz,w,d){const dx=(x-cx)/w,dz=(z-cz)/d;return Math.max(0,1-dx*dx-dz*dz)}
export function ground(x,z){
 const shore=coast(z)-x,land=smooth((shore+70)/300);
 const folds=27*Math.sin(x/540+z/750)+16*Math.cos(z/305-x/610)+9*Math.sin(z/149+x/255);
 let hills=65+folds+Math.max(0,-x/8000)*130;
 const ridge=mound(x,z,-6400,-3960,4100,3860);
 hills+=ridge*ridge*(900+265*Math.cos(x/690+z/520)+110*Math.cos(x/320-z/430));
 hills+=290*mound(x,z,-7200,5970,3000,3500)**2;
 let h=-32+land*(hills+32);
 if(x<coast(z)+200){
  const channel=Math.abs(z-river(x))/(125+65*smooth((x+3500)/4000));h+=(Math.min(h,-13)-h)*(1-smooth((channel-.78)/1.25))*smooth((x+8500)/1200);
  let lake=mound(x+95*Math.sin(z/290),z+125*Math.sin(x/510),-3490,5770,1710,970);h+=(Math.min(h,-20)-h)*smooth(lake*4.2)
 }
 if(x>1200){for(let [cx,cz,w,d,peak] of islands){let warpedX=x+Math.sin(z/403+cx)*w*.115+Math.sin(z/151)*w*.044,warpedZ=z+Math.sin(x/515+cz)*d*.13+Math.cos(x/225)*d*.055;let v=mound(warpedX,warpedZ,cx,cz,w,d);if(v>0)h=Math.max(h,-32+v*(peak+folds))}}
 for(const f of fields){let dx=x-f.x,dz=z-f.z;if(Math.abs(dx)>2100||Math.abs(dz)>2100)continue;
  let u=Math.abs(dx*f.cos-dz*f.sin),v=Math.abs(dx*f.sin+dz*f.cos);let edge=Math.max(u-320,v-f.len/2-55);
  h+=(f.h-h)*(1-smooth(edge/(f.kind==="ridge"?800:270)))
 }
 return h
}
export function inAirfield(x,z){return fields.some(f=>{const dx=x-f.x,dz=z-f.z;return Math.abs(dx*f.cos-dz*f.sin)<330&&Math.abs(dx*f.sin+dz*f.cos)<f.len/2+80})}
export function spawnAt(f){const [x,z]=fieldPoint(f,0,f.len*.5+140);return {x,z,y:Math.max(ground(x,z),f.h)+155,yaw:f.a}}
