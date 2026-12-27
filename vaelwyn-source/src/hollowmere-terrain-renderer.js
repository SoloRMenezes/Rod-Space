import {yieldToBrowser} from './boot-assets.js';
import * as THREE from 'three';
const ASSETS={
  topCenter:'Hill_Top_E_Center',topSide:'Hill_Top_B_Side',
  topOuter:'Hill_Top_C_OuterCorner',topInner:'Hill_Top_A_InnerCorner',
  cliffSide:'Hill_Cliff_B_Side',cliffOuter:'Hill_Cliff_C_OuterCorner',
  cliffInner:'Hill_Cliff_A_InnerCorner'
};

export const TERRAIN_CELL='Terrain_Cell';
const directions=[[0,-1],[1,0],[0,1],[-1,0]];
const key=(x,y,z)=>[x,y,z].map(n=>Math.round(n*1000)).join('|');

// Classify the exposed edges of each cell, including diagonal recesses.
export function terrainPlan(records, hasOverride) {
  const occupied=new Set(records.filter(r=>r.name===TERRAIN_CELL).map(r=>key(r.x,r.y,r.z)));
  const has=hasOverride??((x,y,z)=>occupied.has(key(x,y,z)));
  return records.flatMap((r,index)=>{
    if(r.name!==TERRAIN_CELL)return [];
    const {x,y,z}=r;
    const d=directions.map(([dx,dz])=>has(x+dx*3,y,z+dz*3));
    const missing=[0,1,2,3].filter(i=>!d[i]);
    const inner=[0,1,2,3].filter(i=>{
      const j=(i+1)%4;
      return d[i]&&d[j]&&!has(x+(directions[i][0]+directions[j][0])*3,y,z+(directions[i][1]+directions[j][1])*3);
    });
    let type='Center', rotation=0, walls=[];
    const outer=missing.length===2 &&
      ((missing[0]+1)%4===missing[1] || (missing[1]+1)%4===missing[0]);
    if(outer) {
      type='Outer';
      rotation=[0,1,2,3].find(n=>[(4-n)%4,(5-n)%4].every(i=>missing.includes(i)));
      walls=[{type,rotation}];
    } else if(missing.length===1) {
      type='Side'; rotation=(4-missing[0])%4;
      walls=[{type,rotation}];
    } else if(missing.length>1) {
      type='Square';
      walls=missing.map(i=>({type:'Side',rotation:(4-i)%4}));
    } else if(inner.length) {
      type='Inner';
      rotation=(4-(inner[0]+1))%4;
      walls=inner.map(i=>({type:'Inner',rotation:(4-(i+1))%4}));
    }
    return [{index,x,y,z,type,rotation,walls,surface:!has(x,y+2,z),missing}];
  });
}

// Terrain is built in two-unit layers, including when placed by clicking a sloped lip.
export function snapTerrain(record) {
  if(record.name!==TERRAIN_CELL)return record;
  return {...record,x:Math.round(record.x/3)*3,y:Math.round(record.y/2)*2,z:Math.round(record.z/3)*3};
}

// Bridge the inset upper faces of neighboring kit pieces. These strips contain
// only grass triangles and never add a cliff or a terrain record.
export function edgeGrass(plan) {
  const tops=new Map(plan.filter(p=>p.surface).map(p=>[key(p.x,p.y,p.z),p]));
  const strips=[];
  for(const p of tops.values())for(const [dx,dz] of [[1,0],[0,1]]) {
    const neighbor=tops.get(key(p.x+dx*3,p.y,p.z+dz*3));
    if(!neighbor || (p.type==='Center'&&neighbor.type==='Center'))continue;
    // Stop before exposed outer edges so the strip cannot form a grass tab.
    const tx=dz,tz=dx;
    const joins=sign=>tops.has(key(p.x+sign*tx*3,p.y,p.z+sign*tz*3)) &&
      tops.has(key(neighbor.x+sign*tx*3,p.y,neighbor.z+sign*tz*3));
    const low=joins(-1)?0:1.05, high=joins(1)?0:1.05;
    const length=3-low-high, offset=(low-high)/2;
    strips.push({index:p.index,x:p.x+dx*1.5+tx*offset,y:p.y+1.992+(dz ? .001 : 0),
      z:p.z+dz*1.5+tz*offset,scaleX:dx ? .16 : length/3,scaleZ:dz ? .16 : length/3});
  }
  return strips;
}

// The kit's cliff faces sit inside the cell boundary. Cover the exposed
// ledge at their foot with grass from the lower layer.
export function footGrass(plan, hasOverride) {
  const cells=new Set(plan.map(p=>key(p.x,p.y,p.z)));
  const tops=new Set(plan.filter(p=>p.surface).map(p=>key(p.x,p.y,p.z)));
  const strips=[];
  for(const p of plan) {
    if(!(hasOverride?hasOverride(p.x,p.y-2,p.z):cells.has(key(p.x,p.y-2,p.z))))continue;
    for(const [dx,dz] of directions) {
      if(!tops.has(key(p.x+dx*3,p.y-2,p.z+dz*3)))continue;
      const width=1.15;
      strips.push({index:p.index,x:p.x+dx*(1.5-width/2),z:p.z+dz*(1.5-width/2),
        y:p.y-.008+(dz ? .001 : 0),scaleX:dx ? width/3 : 1,scaleZ:dz ? width/3 : 1});
    }
    // A lower diagonal can meet the curved corner without a cardinal ledge.
    for(const dx of [-1,1])for(const dz of [-1,1]) {
      if(!tops.has(key(p.x+dx*3,p.y-2,p.z+dz*3)))continue;
      if(tops.has(key(p.x+dx*3,p.y-2,p.z)) ||
        tops.has(key(p.x,p.y-2,p.z+dz*3)))continue;
      const width=1.15, offset=1.5-width/2;
      strips.push({index:p.index,x:p.x+dx*offset,z:p.z+dz*offset,
        y:p.y-.008,scaleX:width/3,scaleZ:width/3});
    }
  }
  return strips;
}

// Small grass patches close the inside corner of three exposed top tiles.
// They have no associated terrain cell or cliff geometry.
export function cornerGrass(records) {
  const cells=new Set(), highest=new Map();
  const column=(x,z)=>key(x,0,z);
  records.forEach(r=>{
    if(r.name!==TERRAIN_CELL)return;
    cells.add(key(r.x,r.y,r.z));
    const c=column(r.x,r.z);
    highest.set(c,Math.max(highest.get(c)??-Infinity,r.y));
  });
  const surface=(x,y,z)=>cells.has(key(x,y,z))&&!cells.has(key(x,y+2,z));
  const patches=[], seen=new Set();
  records.forEach((r,index)=>{
    if(r.name!==TERRAIN_CELL || !surface(r.x,r.y,r.z))return;
    for(const dx of [-1,1])for(const dz of [-1,1]) {
      const x=r.x+dx*3,z=r.z+dz*3,y=r.y;
      // Both tiles bordering the empty quadrant must have exposed tops.
      if((highest.get(column(x,z))??-Infinity)>=y ||
        !surface(x,y,r.z) || !surface(r.x,y,z))continue;
      const id=key(r.x+dx*1.5,y,r.z+dz*1.5);
      if(seen.has(id))continue;
      seen.add(id);
      patches.push({index,x:r.x+dx*1.55,y:y+1.994,z:r.z+dz*1.55});
    }
  });
  return patches;
}

// Extend a shaped top into higher neighbours, tapering its edge down
// inside the next cliff. The exposed lip stays in its native position.
export function topTuckMask(p,has,rotation) {
  let mask=0;
  directions.forEach(([dx,dz],world)=>{
    if(has(p.x+dx*3,p.y+2,p.z+dz*3))
      mask|=1<<((world+rotation)%4);
  });
  return mask;
}

function tuckedTopParts(parts,mask) {
  return parts.map(part=>{
    const geometry=part.geometry.clone();
    geometry.applyMatrix4(part.matrix);
    const pos=geometry.getAttribute('position');
    const edge=n=>Math.max(0,Math.min(1,(n-1.10)/.40));
    for(let i=0;i<pos.count;i++) {
      const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i);
      const north=mask&1 ? edge(-z) : 0, east=mask&2 ? edge(x) : 0;
      const south=mask&4 ? edge(z) : 0, west=mask&8 ? edge(-x) : 0;
      pos.setXYZ(i,x+.85*(east-west),y-.005*Math.max(north,east,south,west),z+.85*(south-north));
    }
    pos.needsUpdate=true;
    geometry.computeBoundingBox();geometry.computeBoundingSphere();
    return {geometry,material:part.material,matrix:new THREE.Matrix4()};
  });
}

// E Center is a flat interior tile. Exposed tops use the kit's shaped pieces.
export function surfacePiece(type,rotation,missing=[]) {
  if(type==='Side') {
    // B faces north, D faces west in the source kit.
    return rotation%2
      ? {name:'Hill_Top_D_Side',rotation:(rotation+3)%4}
      : {name:'Hill_Top_B_Side',rotation};
  }
  if(type==='Outer' || type==='Inner') return {name:ASSETS['top'+type],rotation};
  if(type==='Square' && missing.length===4) return {name:'Hill_Top_E_Cap',rotation:0};
  if(type==='Square' && missing.length===3) {
    const turn=[0,1,2,3].find(n=>[(4-n)%4,(5-n)%4].every(i=>missing.includes(i)));
    return {name:'Hill_Top_C_OuterCorner',rotation:turn};
  }
  if(type==='Square' && missing.length) return surfacePiece('Side',(4-missing[0])%4);
  // Cover flat plateaus with a side tile whose lip overlaps its neighbor.
  return {name:'Hill_Top_B_Side',rotation:0,overlap:true};
}

// Narrow tips need a rounded cap and corner walls on every exposed side.
export function nativeTipWalls(missing){
  const outer=(a,b)=>[0,1,2,3].find(n=>[(4-n)%4,(5-n)%4].includes(a)&&[(4-n)%4,(5-n)%4].includes(b));
  if(missing.length===4)return [{type:'Outer',rotation:0},{type:'Outer',rotation:2}];
  if(missing.length===3){
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      if(!missing.includes(i)||!missing.includes(j))continue;
      const remaining=missing.find(d=>d!==i&&d!==j);
      return [{type:'Outer',rotation:outer(i,j)},{type:'Side',rotation:(4-remaining)%4}];
    }
  }
  return null;
}

// Reuse the flat triangles of the kit's B Side for broad plateaus.
// Its hanging lip belongs on exposed edges only.
export function flatTopParts(parts) {
  return parts.flatMap(part=>{
    const source=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();
    source.applyMatrix4(part.matrix);
    const p=source.getAttribute('position'), uv=source.getAttribute('uv');
    const positions=[], normals=[], uvs=[];
    // The lip uses a darker atlas row even on its horizontal triangles.
    // Sample the flat grass row from the same kit material for plateau faces.
    let grassV=-Infinity, minU=Infinity, maxU=-Infinity;
    for(let i=0;i<p.count;i++) if(Math.abs(p.getY(i))<.0001) {
      const u=uv.getX(i),v=uv.getY(i);
      if(v>grassV+.00001){grassV=v;minU=maxU=u;}
      else if(Math.abs(v-grassV)<.00001){minU=Math.min(minU,u);maxU=Math.max(maxU,u);}
    }
    const grassU=(minU+maxU)/2;
    for(let i=0;i<p.count;i+=3) {
      if([0,1,2].some(j=>Math.abs(p.getY(i+j))>.0001))continue;
      const ax=p.getX(i),az=p.getZ(i),bx=p.getX(i+1),bz=p.getZ(i+1),cx=p.getX(i+2),cz=p.getZ(i+2);
      if((bz-az)*(cx-ax)-(bx-ax)*(cz-az)<=1e-8)continue;
      for(let j=0;j<3;j++) {
        const k=i+j;
        positions.push(p.getX(k),0,(p.getZ(k)-.25)*1.2);
        normals.push(0,1,0);
        uvs.push(grassU,grassV);
      }
    }
    source.dispose();
    if(!positions.length)return [];
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    return [{geometry,material:part.material,matrix:new THREE.Matrix4()}];
  });
}
// Extend only the open bottom edges of the kit's cliff faces. This follows
// their curved outline. A short extension avoids overlapping the next
// cliff layer and producing visible depth interference.
export function cliffWithSkirt(parts) {
  return parts.flatMap(part=>{
    const source=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();
    source.applyMatrix4(part.matrix);
    const pos=source.getAttribute('position'),uv=source.getAttribute('uv');
    const edges=new Map();
    const id=v=>v.map(n=>Math.round(n*10000)).join(',');
    const vertex=i=>[pos.getX(i),pos.getY(i),pos.getZ(i)];
    for(let i=0;i<pos.count;i+=3)for(let j=0;j<3;j++){
      const a=i+j,b=i+(j+1)%3,va=vertex(a),vb=vertex(b);
      if(va[1]>-.299 || vb[1]>-.299)continue;
      const key=[id(va),id(vb)].sort().join('|');
      if(edges.has(key))edges.get(key).count++;
      else edges.set(key,{a:va,b:vb,au:[uv.getX(a),uv.getY(a)],bu:[uv.getX(b),uv.getY(b)],count:1});
    }
    const xyz=[],tex=[];
    for(const {a,b,au,bu,count} of edges.values()){
      if(count!==1)continue;
      const down=v=>[v[0]*.995,v[1]-.24,v[2]*.995];
      for(const [v,t] of [[b,bu],[a,au],[down(a),au],[b,bu],[down(a),au],[down(b),bu]]) {
        xyz.push(...v);tex.push(...t);
      }
    }
    source.dispose();
    if(!xyz.length)return [part];
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
    geometry.computeVertexNormals();
    return [part,{geometry,material:part.material,matrix:new THREE.Matrix4()}];
  });
}
const skirtedPromises=new Map();
let plateauPromise;
const tuckedTopPromises=new Map();
// Batch the kit meshes by spatial chunk.
export async function renderAutoTerrain(records,loadModel,{paintSurface,surfaceStyle,omitBuried=false,hasCell,allowCorner,nativeJoins=false}={}) {
  await yieldToBrowser();
  const plan=terrainPlan(records,hasCell), batches=new Map();
  let lastYield=performance.now(),processed=0;
  await yieldToBrowser();
  lastYield=performance.now();
  function add(name,index,x,y,z,rotation,sx=1,sy=1,sz=1,style=null) {
    const id=[name,style,Math.floor(x/128),Math.floor(z/128)].join('|');
    if(!batches.has(id))batches.set(id,{name,style,entries:[]});
    const matrix=new THREE.Matrix4().makeScale(sx,sy,sz)
      .multiply(new THREE.Matrix4().makeRotationY(rotation*Math.PI/2));
    matrix.setPosition(x,y,z);
    batches.get(id).entries.push({index,matrix});
  }
  function grass(name,index,x,y,z,rotation,sx=1,sy=1,sz=1) {
    const style=paintSurface ? (surfaceStyle?.({x,z,level:Math.max(1,Math.round(y/2))}) || 'grass') : null;
    add(name,index,x,y,z,rotation,sx,sy,sz,style);
  }
  const occupied=omitBuried ? new Set(plan.map(p=>key(p.x,p.y,p.z))) : null;
  for(const p of plan) {
    if(++processed%256===0 && performance.now()-lastYield>12){await yieldToBrowser();lastYield=performance.now();}
    const {x,y,z,index,type,rotation,missing,surface,walls}=p;
    // Fully enclosed cells cannot be seen from any side.
    if(omitBuried && type==='Center' && !surface && (hasCell?hasCell(x,y-2,z):occupied.has(key(x,y-2,z))))continue;
    // Inset the core at exposed native walls so the cliff surface stays visible.
    const inset=nativeJoins?1.25:.65;
    const left=missing.includes(3)?inset:0, right=missing.includes(1)?inset:0;
    const back=missing.includes(0)?inset:0, front=missing.includes(2)?inset:0;
    const innerInset=nativeJoins&&walls.some(w=>w.type==='Inner') ? 1.25 : 0;
    const coreHeight=1.98;
    // A native center top spans the whole cell. Its four neighbours cover
    // the sides, so the 64-triangle cliff core underneath is never visible.
    // Keep cores at exposed edges and corners to close the cliff seams.
    if(!(nativeJoins&&type==='Center'&&surface)) {
      add('Hill_Cliff_E',index,x+(left-right)/2,y+.3*coreHeight/2,z+(back-front)/2,0,
        (3-left-right-2*innerInset)/1.9,coreHeight/2,(3-back-front-2*innerInset)/1.9);
    }
    if(surface) {
      const top=nativeJoins&&type==='Square' ? {name:'Hill_Top_E_Cap',rotation:0,cap:true} : surfacePiece(type,rotation,missing);
      const asset=top.overlap && nativeJoins ? 'Hill_Top_E_Center' : top.name;
      const mask=nativeJoins && hasCell ? topTuckMask(p,hasCell,top.rotation) : 0;
      if(mask) {
        const style=paintSurface ? (surfaceStyle?.({x,z,level:Math.max(1,Math.round((y+2)/2))})||'grass') : null;
        add('tuck:'+asset+':'+mask,index,x,y+2,z,top.rotation,top.cap?1.22:1,1,top.cap?1.22:1,style);
      } else if(top.overlap && nativeJoins) grass(asset,index,x,y+2,z,0);
      else if(top.overlap) grass('plateau',index,x,y+2,z,0,1.004,1,1.004);
      else if(top.cap) grass(top.name,index,x,y+2,z,0,1.22,1,1.22);
      else grass(top.name,index,x,y+2,z,top.rotation);
    }
    for(const wall of (nativeJoins ? nativeTipWalls(missing)??walls : walls)) {
      const name=ASSETS['cliff'+wall.type];
      add(nativeJoins?'skirted:'+name:name,index,x,y+.25,z,wall.rotation,1,1.005,1);
    }
  }
  // Reuse only the flat upper faces of the kit's grass mesh.
  if(!nativeJoins) for(const p of edgeGrass(plan)) grass('plateau',p.index,p.x,p.y,p.z,0,p.scaleX,1,p.scaleZ);
  if(!nativeJoins) for(const p of footGrass(plan,hasCell)) grass('plateau',p.index,p.x,p.y,p.z,0,p.scaleX,1,p.scaleZ);
  if(!nativeJoins) for(const p of cornerGrass(records)) if(!allowCorner||allowCorner(p)) grass('plateau',p.index,p.x,p.y,p.z,0,.4,1,.4);
  const meshes=[];
  await Promise.all([...batches.values()].map(async ({name,style,entries})=>{
    let parts;
    if(name.startsWith('skirted:')) {
      const asset=name.slice('skirted:'.length);
      if(!skirtedPromises.has(asset))skirtedPromises.set(asset,loadModel(asset).then(m=>cliffWithSkirt(m.parts)));
      parts=await skirtedPromises.get(asset);
    } else if(name.startsWith('tuck:')) {
      const [,asset,mask]=name.split(':');
      if(!tuckedTopPromises.has(name))tuckedTopPromises.set(name,loadModel(asset).then(m=>tuckedTopParts(m.parts,Number(mask))));
      parts=await tuckedTopPromises.get(name);
    } else if(name==='plateau') {
      parts=await (plateauPromise??=loadModel('Hill_Top_B_Side').then(m=>flatTopParts(m.parts)));
    } else parts=(await loadModel(name)).parts;
    if(performance.now()-lastYield>12){await yieldToBrowser();lastYield=performance.now();}
    for(const part of parts) {
      const material=paintSurface && style ? paintSurface(part.material,style==='grass'?undefined:style) : part.material;
      const mesh=new THREE.InstancedMesh(part.geometry,material,entries.length);
      entries.forEach(({matrix},i)=>mesh.setMatrixAt(i,matrix.clone().multiply(part.matrix)));
      mesh.userData.recordIndices=entries.map(e=>e.index);
      mesh.instanceMatrix.needsUpdate=true;
      mesh.computeBoundingSphere();
      meshes.push(mesh);
    }
  }));
  return meshes;
}

