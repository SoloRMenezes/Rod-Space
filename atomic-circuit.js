import * as THREE from './assets/vendor/three.module.min.js';
import { GLTFLoader } from './assets/vendor/GLTFLoader-module.js';
import { createCircuitLayout, circuitScale, circuitExpansion } from './atomic-circuit-layout.js?v=20261220-wide';

const loader=new GLTFLoader();
const asset=name=>new URL('./assets/atomic-circuit/'+name+'.glb',import.meta.url).href;
const material=color=>new THREE.MeshStandardMaterial({color,roughness:.88});
const radius=720;
export async function makeAtomicCircuit(y) {
  const [straight,curve,tree]=await Promise.all(['straight','curve','tree'].map(n=>loader.loadAsync(asset(n))));
  const layout=createCircuitLayout(),group=new THREE.Group();
  group.name='Atomic Circuit';group.visible=false;
  const ground=new THREE.Mesh(new THREE.CircleGeometry(radius,128),material(0x68884b));
  ground.rotation.x=-Math.PI/2;ground.position.y=y-.055;group.add(ground);
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(4000,4000),material(0x29465a));
  sea.rotation.x=-Math.PI/2;sea.position.y=y-1;group.add(sea);
  const dummy=new THREE.Object3D();
  function batch(geometry,mat,transforms) {
    if(!transforms.length)return;
    const mesh=new THREE.InstancedMesh(geometry,mat,transforms.length);
    transforms.forEach((t,i)=>{
      dummy.position.set(t.x,t.y,t.z);
      dummy.rotation.set(0,t.yaw||0,0);
      dummy.scale.set(...(t.scale||[1,1,1]));
      dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    });
    mesh.computeBoundingSphere();group.add(mesh);
  }
  function raceSurface(mat) {
    if(!mat.map?.image)return mat;
    const source=mat.map.image,canvas=document.createElement('canvas');
    canvas.width=source.width;canvas.height=source.height;
    const ctx=canvas.getContext('2d');ctx.drawImage(source,0,0);
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),data=pixels.data;
    // Remove the street centre markings from the supplied road texture.
    for(let i=0;i<data.length;i+=4){
      if(data[i]>data[i+1]*1.08 && data[i+1]>data[i+2]*1.2){
        data[i]=62;data[i+1]=65;data[i+2]=68;
      }
    }
    ctx.putImageData(pixels,0,0);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    texture.flipY=false;texture.anisotropy=4;
    const result=mat.clone();result.map=texture;result.roughness=1;
    return result;
  }
  for(const [kind,model] of [['straight',straight],['curve',curve]]) {
    model.scene.updateMatrixWorld(true);
    const pieces=layout.pieces.filter(p=>p.kind===kind);
    model.scene.traverse(mesh=>{
      if(!mesh.isMesh)return;
      for(const mirror of [1,-1]){
        const subset=pieces.filter(p=>p.mirror===mirror);
        if(!subset.length)continue;
        let geometry=mesh.geometry;
        if(mirror<0){
          geometry=geometry.clone();geometry.scale(-1,1,1);
          // Reflection reverses triangle winding. Restore it for instancing.
          if(geometry.index){
            const indices=geometry.index.array;
            for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
          }
        }
        const inst=new THREE.InstancedMesh(geometry,raceSurface(mesh.material),subset.length);
        const placement=new THREE.Object3D(),m=new THREE.Matrix4();
        subset.forEach((p,i)=>{
          placement.position.set(p.x*circuitScale,y-.2*circuitScale,p.z*circuitScale);
          placement.rotation.y=p.yaw;placement.scale.setScalar(circuitScale);
          placement.updateMatrix();m.multiplyMatrices(placement.matrix,mesh.matrixWorld);inst.setMatrixAt(i,m);
        });
        inst.material.side=THREE.DoubleSide;
        inst.computeBoundingSphere();group.add(inst);
      }
    });
  }
  // Gravel runoff between the kerbs and the safety barriers.
  for(const side of [-1,1]){
    const positions=[],indices=[];
    layout.route.forEach((p,i)=>{
      for(const d of [13,20])positions.push(p.x+p.dz*side*d,y-.025,p.z-p.dx*side*d);
      const a=i*2,b=((i+1)%layout.route.length)*2;
      indices.push(a,b,a+1,a+1,b,b+1);
    });
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const gravel=material(0xa59575);gravel.side=THREE.DoubleSide;
    group.add(new THREE.Mesh(geometry,gravel));
  }
  const kerbs=[[],[]],walls=[[],[]],colliders=[{type:'boundary',radius}];
  const route=layout.route;
  // Sample the centreline at roughly 6 m intervals for kerbs and safety walls.
  let travelled=0,last=route[0],index=0;
  for(let i=1;i<=route.length;i++){
    const p=route[i%route.length];
    travelled+=Math.hypot(p.x-last.x,p.z-last.z);last=p;
    if(travelled<6)continue;
    travelled=0;
    const yaw=Math.atan2(p.dx,p.dz),nx=p.dz,nz=-p.dx;
    for(const side of [-1,1]){
      const x=p.x+nx*side*11.7,z=p.z+nz*side*11.7;
      kerbs[index%2].push({x,y:y+.025,z,yaw,scale:[1.2,.09,6.6]});
      walls[index%2].push({x:p.x+nx*side*21,y:y+.34,z:p.z+nz*side*21,yaw,scale:[.65,.8,6.6]});
    }
    index++;
  }
  // Longer collision segments keep the visual barriers solid.
  for(let i=0;i<route.length;i+=8){
    const a=route[i],b=route[(i+8)%route.length];
    for(const side of [-1,1])colliders.push({type:'segment',
      ax:a.x+a.dz*side*21,az:a.z-a.dx*side*21,
      bx:b.x+b.dz*side*21,bz:b.z-b.dx*side*21,radius:.4});
  }
  const box=new THREE.BoxGeometry(1,1,1);
  for(let i=0;i<2;i++){
    const mat=material(i?0xf1eee2:0xc63830);
    batch(box,mat,kerbs[i]);batch(box,mat,walls[i]);
  }
  // Starting grid and checkered line on the main straight.
  const white=[],dark=[];
  for(let row=0;row<8;row++)for(const side of [-1,1]){
    const x=-130-row*9,z=-480+side*4;
    white.push({x,y:y+.035,z:z-1.6,scale:[3,.045,.18]},
      {x,y:y+.035,z:z+1.6,scale:[3,.045,.18]});
  }
  for(let a=0;a<4;a++)for(let b=0;b<20;b++){
    ((a+b)%2?white:dark).push({x:-113+a*.55,y:y+.035,z:-489.5+b,scale:[.55,.045,1]});
  }
  batch(box,material(0xece9df),white);batch(box,material(0x25282b),dark);
  // Start gantry and its overhead timing board.
  const gantry=new THREE.Group(),metal=material(0x384651);
  function beam(x,yPos,z,w,h,d){
    const m=new THREE.Mesh(box,metal);m.position.set(x,yPos,z);m.scale.set(w,h,d);gantry.add(m);
  }
  for(const z of [-501,-459])beam(-101,y+4.5,z,.65,9,.65);
  beam(-101,y+9,-480,.9,1,43);
  const signCanvas=document.createElement('canvas');signCanvas.width=1024;signCanvas.height=128;
  const signCtx=signCanvas.getContext('2d');signCtx.fillStyle='#17232e';signCtx.fillRect(0,0,1024,128);
  signCtx.fillStyle='#4fd8ea';signCtx.font='bold 72px sans-serif';signCtx.textAlign='center';signCtx.textBaseline='middle';
  signCtx.fillText('ATOMIC CIRCUIT',512,64);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(34,4.25),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(signCanvas),side:THREE.DoubleSide}));
  sign.rotation.y=-Math.PI/2;sign.position.set(-101,y+8,-480);gantry.add(sign);group.add(gantry);
  // Grandstand along the start straight, with stepped seating and a roof.
  const concrete=[],seats=[[],[]],steel=[],roof=[];
  for(let section=0;section<5;section++){
    const x=-360+section*105,z=-533;
    for(let row=0;row<7;row++){
      concrete.push({x,y:y+.4+row*.65,z:z-row*1.3,scale:[88,.8+row*1.3,1.35]});
      for(let seat=0;seat<22;seat++){
        seats[(seat+section)%2].push({x:x-41+seat*3.9,y:y+.95+row*1.3,z:z-row*1.3,scale:[2.8,.22,.85]});
      }
    }
    for(const dx of [-41,0,41])steel.push({x:x+dx,y:y+5,z:z-9,scale:[.5,10,.5]});
    roof.push({x,y:y+10,z:z-5,scale:[92,.5,17]});
    colliders.push({type:'box',minX:x-44,maxX:x+44,minZ:z-9.5,maxZ:z+.8});
  }
  batch(box,material(0x9aa3a3),concrete);
  batch(box,material(0x2479a5),seats[0]);batch(box,material(0xe2b141),seats[1]);
  batch(box,material(0x414c55),steel);batch(box,material(0x556773),roof);
  // Place the supplied tree model outside the driving corridor.
  let seed=8123;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const trees=[];
  for(let n=0;n<320;n++){
    const x=(random()*2-1)*680,z=(random()*2-1)*680;
    if(Math.hypot(x,z)>690 || z< -510 && x> -440 && x<220)continue;
    if(route.some(p=>Math.hypot(p.x-x,p.z-z)<38))continue;
    const scale=1.1+random()*1.5;
    trees.push({x,y:y-.06,z,yaw:random()*Math.PI*2,scale:[scale,scale,scale]});
  }
  tree.scene.updateMatrixWorld(true);
  // Separate batches allow the renderer to cull distant forest sections.
  const chunks=new Map();
  for(const t of trees){
    const key=Math.floor(t.x/180)+','+Math.floor(t.z/180);
    if(!chunks.has(key))chunks.set(key,[]);
    chunks.get(key).push(t);
  }
  tree.scene.traverse(mesh=>{
    if(!mesh.isMesh)return;
    for(const trees of chunks.values()){
      const inst=new THREE.InstancedMesh(mesh.geometry,mesh.material,trees.length);
      const m=new THREE.Matrix4();
      trees.forEach((t,i)=>{
        dummy.position.set(t.x,t.y,t.z);dummy.rotation.set(0,t.yaw,0);dummy.scale.set(...t.scale);
        dummy.updateMatrix();m.multiplyMatrices(dummy.matrix,mesh.matrixWorld);inst.setMatrixAt(i,m);
      });
      inst.computeBoundingSphere();group.add(inst);
    }
  });
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
  const ctx=canvas.getContext('2d'),s=1024/(radius*2);
  ctx.fillStyle='#68884b';ctx.fillRect(0,0,1024,1024);
  ctx.beginPath();route.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](512+p.x*s,512+p.z*s));
  ctx.closePath();ctx.lineJoin='round';ctx.strokeStyle='#c9b9a2';ctx.lineWidth=44*s;ctx.stroke();
  ctx.strokeStyle='#41494d';ctx.lineWidth=24*s;ctx.stroke();
  // Expand the entire footprint in the horizontal plane. The car keeps its
  // original size, giving phone steering more room through each bend.
  const scalePoint=p=>({...p,x:p.x*circuitExpansion,z:p.z*circuitExpansion});
  group.scale.set(circuitExpansion,1,circuitExpansion);
  for(const c of colliders){
    if(c.type==='boundary')c.radius*=circuitExpansion;
    else if(c.type==='box'){
      for(const key of ['minX','maxX','minZ','maxZ'])c[key]*=circuitExpansion;
    } else if(c.type==='segment'){
      for(const key of ['ax','az','bx','bz'])c[key]*=circuitExpansion;
      c.radius*=circuitExpansion;
    }
  }
  return {group,colliders,spawn:scalePoint(layout.spawn),radius:radius*circuitExpansion,
    canvas,gates:layout.gates.map(scalePoint),gateHalfWidth:12*circuitExpansion};
}
