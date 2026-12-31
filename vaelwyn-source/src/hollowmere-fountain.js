import * as THREE from 'three';

// A shallow stone basin with a raised bowl and four arcing water streams.
export function addVillageFountain(parent,x,y,z) {
  const root=new THREE.Group();
  root.position.set(x,y,z);
  parent.add(root);
  const stone=new THREE.MeshStandardMaterial({color:0x9c9b86,roughness:.9,flatShading:true});
  const trim=new THREE.MeshStandardMaterial({color:0xc2b79a,roughness:.85,flatShading:true});
  const water=new THREE.MeshStandardMaterial({color:0x49a7bb,roughness:.22,metalness:.08});
  function add(geometry,material,h=0){
    const object=new THREE.Mesh(geometry,material);
    object.position.y=h;object.castShadow=material!==water;object.receiveShadow=true;
    root.add(object);return object;
  }
  function profile(points,material){
    return add(new THREE.LatheGeometry(points.map(([r,h])=>new THREE.Vector2(r,h)),12),material);
  }
  add(new THREE.CylinderGeometry(2.05,2.18,.18,12),stone,.09);
  profile([[1.68,.17],[1.84,.22],[1.9,.52],[1.99,.56],[1.99,.68],[1.64,.68],[1.6,.48]],trim);
  add(new THREE.CylinderGeometry(1.63,1.63,.045,12),water,.51);
  profile([[.52,.51],[.52,.64],[.32,.72],[.22,1.32],[.56,1.43],[.82,1.63],[.84,1.72],[.65,1.72]],stone);
  add(new THREE.CylinderGeometry(.66,.66,.035,12),water,1.68);
  profile([[.2,1.7],[.15,1.91],[.24,2.02],[.13,2.12],[0,2.17]],trim);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,dx=Math.cos(a),dz=Math.sin(a);
    const curve=new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(dx*.13,2.06,dz*.13),
      new THREE.Vector3(dx*1.04,2.65,dz*1.04),
      new THREE.Vector3(dx*1.43,.55,dz*1.43));
    add(new THREE.TubeGeometry(curve,14,.024,5,false),water);
  }
  return root;
}
