import * as THREE from './assets/vendor/three.module.min.js';
import { GLTFLoader } from './assets/vendor/GLTFLoader-module.js';

// City Builder Bits uses a 2 × 2 unit tile. Scale the entire kit together.
export async function makeKaykitCity(y) {
  const loader = new GLTFLoader();
  const names = ['base','road_straight','road_straight_crossing','road_junction',
    ...[...'ABCDEFGH'].map(c => 'building_' + c), 'streetlight'];
  const models = new Map(await Promise.all(names.map(async name => {
    const model = await loader.loadAsync(new URL('./assets/tokyo-cities/kaykit/' + name + '.gltf', import.meta.url).href);
    model.scene.updateMatrixWorld(true);
    return [name, model.scene];
  })));
  const group = new THREE.Group();
  group.name = 'KAYKIT CITY'; group.visible = false;
  const cityScale = 2, radius = 330*cityScale, pitch = 16*cityScale, scale = 8*cityScale;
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
  const add = (name,x,z,rotation=0,height=0) => {
    // The kit asphalt sits 0.07 units above the tile origin. Align it with the driving surface.
    dummy.position.set(x,y+height-0.07*scale,z); dummy.rotation.set(0,rotation,0);
    dummy.scale.setScalar(scale); dummy.updateMatrix();
    placements.get(name).push(dummy.matrix.clone());
  };
  const mapScale = 2048/(radius*2);
  for (let ix=-20; ix<=20; ix++) for (let iz=-20; iz<=20; iz++) {
    const x=ix*pitch, z=iz*pitch;
    if (Math.hypot(x,z)>radius-12*cityScale) continue;
    const rx=ix%4===0, rz=iz%4===0;
    let name, rotation=0;
    if (rx && rz) name='road_junction';
    else if (rx || rz) {
      name=(Math.abs(ix*7+iz*3)%7===0)?'road_straight_crossing':'road_straight';
      rotation=rz?Math.PI/2:0;
    } else {
      const hash=Math.abs(ix*73+iz*137+ix*iz*19);
      name=hash%9===0?'base':'building_' + 'ABCDEFGH'[hash%8];
      // Face each building toward its nearest road tile.
      const dx=((ix%4+6)%4)-2, dz=((iz%4+6)%4)-2;
      if (Math.abs(dx)<Math.abs(dz) || (Math.abs(dx)===Math.abs(dz) && hash%2===0))
        rotation=dx<0?Math.PI/2:-Math.PI/2;
      else rotation=dz<0?0:Math.PI;
      if(name!=='base') colliders.push({type:'box',minX:x-6*cityScale,maxX:x+6*cityScale,minZ:z-6*cityScale,maxZ:z+6*cityScale});
      else if(hash%2===0) add('streetlight',x+5*cityScale,z+5*cityScale,rotation,.8*cityScale);
    }
    add(name,x,z,rotation);
    ctx.fillStyle=rx||rz?'#353d42':'#788875';
    ctx.fillRect((x-pitch/2+radius)*mapScale,(z-pitch/2+radius)*mapScale,pitch*mapScale,pitch*mapScale);
  }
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
  const bottles=Array.from({length:7},(_,i)=>({x:0,z:(-270+i*90)*cityScale,rotation:0,map:'kaykit'}));
  return {group,colliders,canvas,radius,bottles,spawn:{x:0,z:-280*cityScale,yaw:0}};
}
