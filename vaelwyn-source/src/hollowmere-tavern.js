// The village tavern has its own floor plan. Coordinates are in interior metres.
export const TAVERN_SPAWN={x:-1.3,y:0,z:4.15,yaw:0};
export const TAVERN_EXIT={x:-1.3,y:1.1,z:4.65};
export const TAVERN_BOUNDS={x:7.8,z:5.2};

export function tavernLayout(){
 const assets=[],wood=[],lights=[],handles=[];
 const asset=(name,x,y,z,w,h,d,angle=0,solid=false)=>assets.push({name,x,y,z,w,h,d,angle,solid});
 const box=(tone,x,y,z,w,h,d,solid=false)=>wood.push({tone,x,y,z,w,h,d,solid});
 // Native KayKit plank tiles, laid edge to edge.
 for(let i=0;i<6;i++)for(let j=0;j<4;j++)
  asset('layout_wood',-6.5+i*2.6,-.2,-3.9+j*2.6,2.6,.2,2.6);
 for(let i=0;i<6;i++){
  const x=-6.5+i*2.6;
  asset(i===0||i===5?'layout_window':'layout_wall',x,0,-5.2,2.6,3.4,.65);
  asset(i===2?'layout_door':'layout_wall',x,0,5.2,2.6,3.4,.65,Math.PI);
 }
 for(let i=0;i<4;i++){
  const z=-3.9+i*2.6;
  asset(i===2?'layout_window':'layout_wall',-7.8,0,z,2.6,3.4,.65,Math.PI/2);
  asset(i===1?'layout_window':'layout_wall',7.8,0,z,2.6,3.4,.65,-Math.PI/2);
 }
 asset('door',-1.3,0,5.2,1.65,2.75,.25,Math.PI);
 for(const x of [-7.8,7.8])for(const z of [-5.2,5.2])
  asset('layout_pillar',x,0,z,.65,3.4,.65);
 // The L-shaped serving counter has framed panels, a foot rail and thick tops.
 function counter(x,z,length,alongX){
  const n=Math.round(length/1.3),step=length/n;
  for(let i=0;i<n;i++){
   const off=-length/2+step*(i+.5),cx=x+(alongX?off:0),cz=z+(alongX?0:off);
   const dim=(l,d)=>alongX?[l,d]:[d,l];
   let [w,d]=dim(step-.012,.77);box('body',cx,.43,cz,w,.78,d,true);
   [w,d]=dim(step-.15,.05);
   for(const side of [-1,1])
    box('panel',cx+(alongX?0:side*.395),.43,cz+(alongX?side*.395:0),w,.53,d);
   [w,d]=dim(step-.012,.98);box(i%3===0?'topLight':'top',cx,.85,cz,w,.16,d);
  }
  let [w,d]=alongX?[length,.88]:[.88,length];box('trim',x,.105,z,w,.16,d);
 }
 counter(-.65,.8,6.5,true);
 counter(2.98,-1.85,4.35,false);
 for(const x of [-3.4,-1.65,.1,1.85])asset('layout_stool',x,0,2.18,.55,.55,.55,0,true);
 // Back-bar cabinetry and the timber canopy.
 box('trim',0,.1,-4.52,9.1,.2,.85);
 for(let i=0;i<7;i++){
  const x=-3.9+i*1.3;
  box('body',x,.48,-4.55,1.28,.72,.78,true);
  box('panel',x,.48,-4.14,1.1,.46,.05);
  box('trim',x,.72,-4.10,1.18,.055,.07);
  // Two metal drawer pulls.
  for(const dx of [-.23,.23])handles.push({x:x+dx,y:.49,z:-4.055});
  box('top',x,.88,-4.52,1.3,.14,.95);
 }
 for(const x of [-4.5,-1.5,1.5,4.5]){
  box('trim',x,1.98,-4.74,.19,2.13,.3);
  box('top',x,2.94,-4.56,.32,.2,.68);
 }
 // Two side cupboards leave the central stone backsplash visible.
 for(const x of [-3,3])for(const y of [1.48,2.25]){
  box('top',x,y,-4.57,2.85,.15,.83);
  box('trim',x,y-.095,-4.15,2.85,.10,.10);
 }
 for(const x of [-4.35,-1.65,1.65,4.35])
  box('panel',x,2.16,-4.48,.13,1.55,.65);
 for(let i=0;i<7;i++){
  const x=-3.9+i*1.3;
  box('top',x,3.12,-4.4,1.29,.25,1.18);
  box('trim',x,2.96,-3.84,1.3,.13,.12);
  box('panel',x,3.015,-3.81,1.22,.19,.09);
 }
 // Short canopy return over the right-hand bar.
 box('trim',4.38,1.97,-3.22,.19,2.1,.22);
 for(const z of [-3.45,-2.55]){
  box('top',3.65,3.12,z,1.55,.25,.89);
  box('trim',4.4,2.96,z,.12,.13,.9);
 }
 // Shutters flank the back bar and a small wall shelf sits on the west wall.
 for(const x of [-6.15,6.15]){
  box('trim',x,1.9,-4.82,1.75,1.62,.12);
  for(let i=0;i<4;i++)box('panel',x-.63+i*.42,1.9,-4.72,.39,1.38,.1);
  for(const y of [1.32,2.48])box('top',x,y,-4.64,1.82,.12,.13);
 }
 asset('kit_shelf_large',-7.35,1.32,-.6,1.3,.292,.325,Math.PI/2);
 asset('kit_bottle_B_green',-7.22,1.62,-.85,.359,.576,.359);
 asset('kit_bottle_A_brown',-7.22,1.62,-.35,.239,.576,.239);
 asset('kit_key',-.8,.965,-4.32,.62,.28,.12,.4);
 const props=[
  ['kit_bottle_A_brown',-4.02,1.56,-4.45],['kit_bottle_B_green',-3.52,1.56,-4.45],
  ['kit_bottle_C_green',-2.85,1.56,-4.45],['kit_bottle_A_labeled_green',-2.24,2.33,-4.45],
  ['kit_bottle_C_brown',-3.2,2.33,-4.45],['kit_bottle_B_green',-3.85,2.33,-4.45],
  ['kit_plate_stack',2.2,1.56,-4.45],['kit_bottle_B_green',3.05,1.56,-4.45],
  ['kit_bottle_C_green',3.7,1.56,-4.45],['kit_bottle_A_brown',2.25,2.33,-4.45],
  ['kit_bottle_C_brown',2.85,2.33,-4.45],['kit_bottle_B_green',3.6,2.33,-4.45],
  ['kit_plate_stack',-.2,.955,-4.45],['kit_plate_food_A',.8,.955,-4.45],
  ['kit_bottle_A_labeled_green',-2.6,.935,.8],['kit_bottle_B_green',-.05,.935,.8],
  ['kit_plate_food_A',2.98,.935,-1.8],['kit_plate_food_B',-1.6,.935,.8],
  ['kit_barrel_large_decorated',-5.65,0,-3.55],['kit_barrel_small_stack',-6.75,0,-1.5],
  ['kit_table_small_decorated_A',6.25,0,3.65],['kit_table_small_decorated_B',-6.3,0,3.7],
  ['layout_stool',5.32,0,3.65],['layout_stool',6.25,0,4.57],['layout_stool',-5.3,0,3.7],
  ['kit_candle_lit',-3.9,.955,-4.48],['kit_candle_lit',6.25,1.06,3.65]
 ];
 for(const [name,x,y,z] of props){
  const solid=y===0&&!['layout_stool'].includes(name);
  asset(name,x,y,z,undefined,undefined,undefined,0,solid);
 }
 lights.push([-3,2.65,-3.7],[3.5,2.65,-3.7],[-6.7,2.5,1.7],[6.7,2.5,1.7]);
 return {assets,wood,lights,handles};
}
