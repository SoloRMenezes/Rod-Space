import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// A rounded, tightly curled silhouette in the same low-poly style as the heads.
// Coordinates are local to the character's face socket.
export function makeAfro(colour) {
  const pieces=[];
  function add(geometry,x,y,z,sx,sy,sz,shade,rotation=0) {
    geometry.rotateY(rotation);
    geometry.scale(sx,sy,sz);
    geometry.translate(x,y,z);
    const count=geometry.attributes.position.count;
    const colours=new Float32Array(count*3);
    colours.fill(shade);
    geometry.setAttribute('color',new THREE.BufferAttribute(colours,3));
    pieces.push(geometry);
  }
  add(new THREE.IcosahedronGeometry(1,2),0,.73,-.13,.62,.40,.48,.87);
  const golden=Math.PI*(3-Math.sqrt(5));
  for(let i=0;i<110;i++) {
    const y=1-2*(i+.5)/110, r=Math.sqrt(1-y*y), a=i*golden;
    const x=Math.cos(a)*r, z=Math.sin(a)*r;
    const py=.73+y*.40, pz=-.13+z*.48;
    // Leave the forehead and face clear.
    if(py<.48 || (pz>.12 && py<.70))continue;
    const variation=(Math.sin(i*17.13)+1)/2;
    const size=.105+variation*.033;
    add(new THREE.IcosahedronGeometry(1,1),x*.60,py,pz,size,size*(.85+variation*.25),size,.87+variation*.13,a);
  }
  // Follow the forehead with a continuous row of curls, including the temples.
  for(let i=0;i<15;i++) {
    const angle=(i/14-.5)*Math.PI*.94;
    const x=Math.sin(angle)*.58;
    const z=-.10+Math.cos(angle)*.49;
    const variation=(Math.sin(i*12.7)+1)/2;
    const y=.65+Math.cos(angle)*.025+variation*.018;
    const size=.105+variation*.018;
    add(new THREE.IcosahedronGeometry(1,1),x,y,z,size,size*.94,size,.88+variation*.12,angle);
  }
  const geometry=mergeGeometries(pieces);
  for(const piece of pieces)piece.dispose();
  geometry.userData.ownedAppearance=true;
  const material=new THREE.MeshStandardMaterial({color:colour,vertexColors:true,roughness:1,flatShading:true});
  material.userData.ownedAppearance=true;
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Afro';
  return mesh;
}
