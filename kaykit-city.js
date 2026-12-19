import * as THREE from './assets/vendor/three.module.min.js';
import { GLTFLoader } from './assets/vendor/GLTFLoader-module.js';

const cityScale=3, gridRadius=330*cityScale, loopRadius=380*cityScale;
const radius=395*cityScale, pitch=16*cityScale, scale=8*cityScale;
const gridLimit=gridRadius-12*cityScale;
const avenuesX=[-16,-7,0,9,16], avenuesZ=[-16,-9,0,8,16];
const N=1,E=2,S=4,W=8, roads=new Map();
const key=(x,z)=>x+','+z;
const inside=(x,z)=>Math.hypot(x*pitch,z*pitch)<=gridLimit;
const direction=[[0,-1,N,S],[1,0,E,W],[0,1,S,N],[-1,0,W,E]];
function link(x,z,nx,nz,bit,back) {
  if(!inside(x,z)||!inside(nx,nz)) return;
  const a=key(x,z), b=key(nx,nz);
  roads.set(a,(roads.get(a)||0)|bit);
  roads.set(b,(roads.get(b)||0)|back);
}
function route(points) {
  for(let i=1;i<points.length;i++) {
    let [x,z]=points[i-1];const [tx,tz]=points[i];
    const dx=Math.sign(tx-x),dz=Math.sign(tz-z);
    if(dx&&dz) throw Error('Road segments must be orthogonal');
    const [, ,bit,back]=direction.find(([a,b])=>a===dx&&b===dz)||[];
    while(x!==tx||z!==tz) {link(x,z,x+dx,z+dz,bit,back);x+=dx;z+=dz;}
  }
}
// Main avenues reach the outer road. Local streets bend and join them at
// different positions in each block.
for(const x of avenuesX) route([[x,-20],[x,20]]);
for(const z of avenuesZ) route([[-20,z],[20,z]]);
for(let a=1;a<avenuesX.length;a++) for(let b=1;b<avenuesZ.length;b++) {
  const x0=avenuesX[a-1],x1=avenuesX[a],z0=avenuesZ[b-1],z1=avenuesZ[b];
  if(![[x0,z0],[x0,z1],[x1,z0],[x1,z1]].every(([x,z])=>inside(x,z))) continue;
  const hash=a*37+b*71+a*b*13;
  const xA=x0+2+hash%Math.max(1,x1-x0-3);
  const zA=z0+2+(hash*3)%Math.max(1,z1-z0-3);
  if(hash%3===0) {
    const xB=x1-2-(hash%2);
    route([[xA,z0],[xA,zA],[xB,zA],[xB,z1]]);
  } else if(hash%3===1) {
    route([[xA,z0],[xA,z1]]);
    route([[x0,zA],[xA,zA]]);
  } else {
    route([[x0,zA],[x1,zA]]);
    route([[xA,z0],[xA,zA]]);
  }
}
export const kaykitRoadAt=(ix,iz)=>roads.get(key(ix,iz))||0;
const openTiles=new Set();
for(let x=-20;x<=20;x++) for(let z=-20;z<=20;z++) {
  if(!inside(x,z)||kaykitRoadAt(x,z)||Math.hypot(x*pitch,z*pitch)<gridLimit*.7) continue;
  let distance=Infinity;
  for(let dx=-3;dx<=3;dx++) for(let dz=-3;dz<=3;dz++) {
    if(kaykitRoadAt(x+dx,z+dz)) distance=Math.min(distance,dx*dx+dz*dz);
  }
  const hash=Math.abs(x*73+z*137+x*z*19);
  if(distance>5 || (distance>2 && hash%4===0)) openTiles.add(key(x,z));
}
export const kaykitOpenTile=(ix,iz)=>openTiles.has(key(ix,iz));

export function kaykitSurfaceHeight(x,z) {
  if(Math.hypot(x,z)>radius) return 0;
  const ix=Math.round(x/pitch), iz=Math.round(z/pitch);
  if(Math.hypot(ix*pitch,iz*pitch)>gridLimit) return 0;
  if(kaykitOpenTile(ix,iz)) return 0;
  const mask=kaykitRoadAt(ix,iz), curbHeight=0.03*scale;
  if(!mask) return curbHeight;
  const lx=(x-ix*pitch)/(pitch/2), lz=(z-iz*pitch)/(pitch/2);
  let edge=Math.max(Math.abs(lx),Math.abs(lz));
  if(mask&N) edge=Math.min(edge,Math.max(Math.abs(lx),lz));
  if(mask&S) edge=Math.min(edge,Math.max(Math.abs(lx),-lz));
  if(mask&E) edge=Math.min(edge,Math.max(Math.abs(lz),-lx));
  if(mask&W) edge=Math.min(edge,Math.max(Math.abs(lz),lx));
  const t=Math.max(0,Math.min(1,(edge-.84)/(.98-.84)));
  return curbHeight*t*t*(3-2*t);
}

// Clip the kit's junction and paving into tiles with the required exits.
// The original texture coordinates and curb geometry are retained.
function makeJunctionTile(junction,base,mask) {
  const positions=[],normals=[],uvs=[], cuts=[-1,-.84,.84,1];
  const clip=(poly,axis,limit,sign)=>{
    const result=[];
    for(let i=0;i<poly.length;i++) {
      const a=poly[i],b=poly[(i+1)%poly.length];
      const da=(a.p[axis]-limit)*sign,db=(b.p[axis]-limit)*sign;
      if(da>=-1e-8) result.push(a);
      if((da<0)!==(db<0)) {
        const t=da/(da-db);
        result.push({p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t),u:a.u.clone().lerp(b.u,t)});
      }
    }
    return result;
  };
  for(let ix=0;ix<3;ix++) for(let iz=0;iz<3;iz++) {
    const exit=ix===1&&iz===0?N:ix===2&&iz===1?E:ix===1&&iz===2?S:ix===0&&iz===1?W:0;
    const source=exit && !(mask&exit) ? base : junction;
    source.traverse(mesh=>{
      if(!mesh.isMesh) return;
      const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,index=g.index;
      const normalMatrix=new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
      const vertex=i=>({
        p:new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld),
        n:new THREE.Vector3().fromBufferAttribute(n,i).applyMatrix3(normalMatrix).normalize(),
        u:new THREE.Vector2().fromBufferAttribute(u,i)
      });
      for(let i=0;i<(index?index.count:p.count);i+=3) {
        let poly=[0,1,2].map(j=>vertex(index?index.getX(i+j):i+j));
        poly=clip(poly,'x',cuts[ix],1);
        poly=clip(poly,'x',cuts[ix+1],-1);
        poly=clip(poly,'z',cuts[iz],1);
        poly=clip(poly,'z',cuts[iz+1],-1);
        for(let j=1;j+1<poly.length;j++) for(const v of [poly[0],poly[j],poly[j+1]]) {
          positions.push(...v.p.toArray());normals.push(...v.n.normalize().toArray());uvs.push(...v.u.toArray());
        }
      }
    });
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  let material;
  junction.traverse(mesh=>{if(mesh.isMesh) material=mesh.material;});
  const tile=new THREE.Mesh(geometry,material);
  tile.updateMatrixWorld(true);
  return tile;
}

// City Builder Bits uses a 2 × 2 unit tile. Scale the entire kit together.
export async function makeKaykitCity(y) {
  const loader = new GLTFLoader();
  const names = ['base','road_straight','road_straight_crossing','road_junction',
    ...[...'ABCDEFGH'].map(c => 'building_' + c + '_withoutBase'), 'streetlight'];
  const models = new Map(await Promise.all(names.map(async name => {
    const model = await loader.loadAsync(new URL('./assets/tokyo-cities/kaykit/' + name + '.gltf', import.meta.url).href);
    model.scene.updateMatrixWorld(true);
    return [name, model.scene];
  })));
  for(let mask=1;mask<15;mask++) {
    if(mask===(N|S)||mask===(E|W)) continue;
    const name='junction_'+mask;
    models.set(name,makeJunctionTile(models.get('road_junction'),models.get('base'),mask));
    names.push(name);
  }
  const group = new THREE.Group();
  group.name = 'KAYKIT CITY'; group.visible = false;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2048;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#638264'; ctx.fillRect(0,0,2048,2048);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(radius,128),
    new THREE.MeshStandardMaterial({map:texture,roughness:.95}));
  ground.rotation.x = -Math.PI/2; ground.position.y = y-.04; group.add(ground);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(3000,3000),
    new THREE.MeshStandardMaterial({color:0x263e50,roughness:1}));
  sea.rotation.x = -Math.PI/2; sea.position.y = y-.8; group.add(sea);
  const placements = new Map(names.map(n => [n,[]]));
  const colliders = [{type:'boundary',radius}];
  const dummy = new THREE.Object3D();
  const buildingBounds = new Map([...models].filter(([name])=>name.startsWith('building_'))
    .map(([name,model])=>[name,new THREE.Box3().setFromObject(model)]));
  const add = (name,x,z,rotation=0,height=0) => {
    // The kit asphalt sits 0.07 units above the tile origin. Align it with the driving surface.
    dummy.position.set(x,y+height-0.07*scale,z); dummy.rotation.set(0,rotation,0);
    dummy.scale.setScalar(scale); dummy.updateMatrix();
    placements.get(name).push(dummy.matrix.clone());
    return dummy.matrix;
  };
  const mapScale = 2048/(radius*2);
  for (let ix=-20; ix<=20; ix++) for (let iz=-20; iz<=20; iz++) {
    const x=ix*pitch, z=iz*pitch;
    if (Math.hypot(x,z)>gridLimit) continue;
    if (kaykitOpenTile(ix,iz)) continue;
    const mask=kaykitRoadAt(ix,iz);
    let name, rotation=0;
    if (mask===(N|E|S|W)) name='road_junction';
    else if (mask===(N|S) || mask===(E|W) || mask===N || mask===S || mask===E || mask===W) {
      name=(Math.abs(ix*7+iz*3)%7===0)?'road_straight_crossing':'road_straight';
      rotation=(mask&(E|W))?Math.PI/2:0;
    } else if(mask) {
      name='junction_'+mask;
    } else {
      const hash=Math.abs(ix*73+iz*137+ix*iz*19);
      name=hash%9===0?'base':'building_' + 'ABCDEFGH'[hash%8] + '_withoutBase';
      // Face each building toward its nearest road tile.
      let closest=null, distance=Infinity;
      for(let dx=-3;dx<=3;dx++) for(let dz=-3;dz<=3;dz++) {
        if(kaykitRoadAt(ix+dx,iz+dz) && dx*dx+dz*dz<distance) {
          closest=[dx,dz];distance=dx*dx+dz*dz;
        }
      }
      if(closest) {
        const [dx,dz]=closest;
        rotation=Math.abs(dx)>Math.abs(dz)?(dx<0?Math.PI/2:-Math.PI/2):(dz<0?0:Math.PI);
      }
      // Separate the paving from the building so benches baked into the base are absent.
      if(name!=='base') add('base',x,z,rotation);
      else if(hash%2===0) add('streetlight',x+5*cityScale,z+5*cityScale,rotation,.8*cityScale);
    }
    const transform=add(name,x,z,rotation);
    if(buildingBounds.has(name)) {
      const bounds=buildingBounds.get(name).clone().applyMatrix4(transform);
      colliders.push({type:'box',minX:bounds.min.x,maxX:bounds.max.x,minZ:bounds.min.z,maxZ:bounds.max.z});
    }
    ctx.fillStyle=mask?'#353d42':'#788875';
    ctx.fillRect((x-pitch/2+radius)*mapScale,(z-pitch/2+radius)*mapScale,pitch*mapScale,pitch*mapScale);
  }
  // Connect the ends of the street grid to a continuous outer road.
  const roadWidth=pitch*.84;
  const asphalt=new THREE.MeshStandardMaterial({color:0x353d42,roughness:.94});
  const loop=new THREE.Mesh(new THREE.RingGeometry(loopRadius-roadWidth/2,loopRadius+roadWidth/2,256),asphalt);
  loop.rotation.x=-Math.PI/2; loop.position.y=y+.012; group.add(loop);
  const connectors=[];
  const apronGeometry=new THREE.CircleGeometry(roadWidth*.8,32);
  for(const horizontal of [false,true]) for(const i of horizontal?avenuesZ:avenuesX) {
    const fixed=i*pitch;
    if(Math.abs(fixed)>=gridLimit) continue;
    const last=Math.min(20,Math.floor(Math.sqrt(gridLimit**2-fixed**2)/pitch));
    const start=last*pitch+pitch/2-.05;
    const end=Math.sqrt(loopRadius**2-fixed**2);
    if(end<=start) continue;
    for(const sign of [-1,1]) {
      const length=end-start, along=sign*(start+end)/2;
      const road=new THREE.Mesh(new THREE.PlaneGeometry(roadWidth,length+.1),asphalt);
      road.rotation.x=-Math.PI/2;
      if(horizontal) road.rotation.z=Math.PI/2;
      road.position.set(horizontal?along:fixed,y+.01,horizontal?fixed:along);
      group.add(road);
      // A broad paved junction gives room to turn onto the outer loop.
      const apron=new THREE.Mesh(apronGeometry,asphalt);
      apron.rotation.x=-Math.PI/2;
      apron.position.set(horizontal?sign*end:fixed,y+.025,horizontal?fixed:sign*end);
      group.add(apron);
      connectors.push({fixed,sign,horizontal,start,end});
    }
  }
  const markings=[];
  const mark=(x,z,yaw)=>markings.push({x,z,yaw});
  for(let a=0;a<Math.PI*2;a+=9/loopRadius) {
    mark(Math.cos(a)*loopRadius,Math.sin(a)*loopRadius,-a);
  }
  for(const {fixed,sign,horizontal,start,end} of connectors) {
    for(let d=start+3;d<end-3;d+=9) {
      mark(horizontal?sign*d:fixed,horizontal?fixed:sign*d,horizontal?Math.PI/2:0);
    }
  }
  const dashes=new THREE.InstancedMesh(new THREE.BoxGeometry(.32,.015,4),new THREE.MeshBasicMaterial({color:0xd9c58a}),markings.length);
  const dash=new THREE.Object3D();
  markings.forEach(({x,z,yaw},i)=>{
    dash.position.set(x,y+.035,z);dash.rotation.y=yaw;dash.updateMatrix();dashes.setMatrixAt(i,dash.matrix);
  });
  dashes.computeBoundingSphere();group.add(dashes);
  // Include the loop in the map shown by the HUD.
  ctx.save();ctx.translate(1024,1024);ctx.strokeStyle='#353d42';
  ctx.lineWidth=roadWidth*mapScale;ctx.beginPath();
  ctx.arc(0,0,loopRadius*mapScale,0,Math.PI*2);ctx.stroke();
  for(const {fixed,sign,horizontal,start,end} of connectors) {
    ctx.beginPath();
    ctx.moveTo((horizontal?sign*start:fixed)*mapScale,(horizontal?fixed:sign*start)*mapScale);
    ctx.lineTo((horizontal?sign*end:fixed)*mapScale,(horizontal?fixed:sign*end)*mapScale);
    ctx.stroke();
  }
  ctx.restore();
  texture.needsUpdate=true;
  const matrix = new THREE.Matrix4();
  for (const [name, transforms] of placements) {
    if (!transforms.length) continue;
    models.get(name).traverse(mesh => {
      if (!mesh.isMesh) return;
      const batch = new THREE.InstancedMesh(mesh.geometry,mesh.material,transforms.length);
      transforms.forEach((transform,i) => batch.setMatrixAt(i,matrix.multiplyMatrices(transform,mesh.matrixWorld)));
      batch.computeBoundingSphere(); group.add(batch);
    });
  }
  const heightAt=(x,z)=>kaykitSurfaceHeight(x,z);
  const bottles=Array.from({length:7},(_,i)=>({x:0,z:(-270+i*90)*cityScale,rotation:0,map:'kaykit'}));
  return {group,colliders,canvas,radius,bottles,heightAt,spawn:{x:0,z:-280*cityScale,yaw:0}};
}
