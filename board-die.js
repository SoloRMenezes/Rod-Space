import * as THREE from './assets/vendor/three.module.min.js';

export function createBoardDie(board) {
  const renderer = new THREE.WebGLRenderer({alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.domElement.className='board-dice-canvas';
  renderer.domElement.setAttribute('aria-hidden','true');
  board.append(renderer.domElement);
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(32,1,0.1,100);
  camera.position.set(0,19,3);
  camera.lookAt(0,0,0);
  scene.add(new THREE.HemisphereLight(0xffffff,0x69717d,3));
  const light=new THREE.DirectionalLight(0xffffff,4);
  light.position.set(-5,12,6);
  scene.add(light);
  function face(value) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff9e9';ctx.fillRect(0,0,256,256);
    ctx.strokeStyle='#c9b99b';ctx.lineWidth=8;ctx.strokeRect(4,4,248,248);
    const patterns={
      1:[[1,1]],2:[[0,0],[2,2]],3:[[0,0],[1,1],[2,2]],
      4:[[0,0],[0,2],[2,0],[2,2]],5:[[0,0],[0,2],[1,1],[2,0],[2,2]],
      6:[[0,0],[0,1],[0,2],[2,0],[2,1],[2,2]]
    };
    ctx.fillStyle='#263647';
    for(const [x,y] of patterns[value]){ctx.beginPath();ctx.arc(57+x*71,57+y*71,18,0,Math.PI*2);ctx.fill();}
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({map,roughness:.36});
  }
  // BoxGeometry material order is +X, -X, +Y, -Y, +Z, -Z.
  const values=[2,5,1,6,3,4];
  const die=new THREE.Mesh(new THREE.BoxGeometry(.8,.8,.8),values.map(face));
  die.visible=false;scene.add(die);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1.25,1.25),new THREE.MeshBasicMaterial({color:0x17212b,transparent:true,opacity:.2}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.005;shadow.visible=false;scene.add(shadow);
  const corners=[];
  for(const x of [-.4,.4])for(const y of [-.4,.4])for(const z of [-.4,.4])corners.push(new THREE.Vector3(x,y,z));
  const velocity=new THREE.Vector3(),angular=new THREE.Vector3();
  const rotation=new THREE.Quaternion();
  const inverseInertia=6/(.8*.8);
  let frame=0,resolveRoll=null,lastTime=0,elapsed=0,quiet=0;
  function draw(){
    const size=board.clientWidth;
    renderer.setSize(size,size,false);
    shadow.position.x=die.position.x;shadow.position.z=die.position.z;
    shadow.material.opacity=.24/(1+Math.max(0,die.position.y-.4));
    renderer.render(scene,camera);
  }
  function impulse(offset,normal,restitution) {
    const contact=angular.clone().cross(offset).add(velocity);
    const speed=contact.dot(normal);
    if(speed>=0)return;
    const torque=offset.clone().cross(normal);
    const magnitude=-(1+restitution)*speed/(1+torque.lengthSq()*inverseInertia);
    velocity.addScaledVector(normal,magnitude);
    angular.addScaledVector(torque,magnitude*inverseInertia);
    velocity.x*=.94;velocity.z*=.94;
    angular.multiplyScalar(.96);
  }
  function step(dt) {
    velocity.y-=22*dt;
    die.position.addScaledVector(velocity,dt);
    const speed=angular.length();
    if(speed>0){rotation.setFromAxisAngle(angular.clone().divideScalar(speed),speed*dt);die.quaternion.premultiply(rotation).normalize();}
    for(const corner of corners){
      const offset=corner.clone().applyQuaternion(die.quaternion);
      const point=offset.clone().add(die.position);
      if(point.y<0){die.position.y-=point.y;impulse(offset,new THREE.Vector3(0,1,0),Math.abs(velocity.y)>2?.38:0);}
      for(const axis of ['x','z']){
        if(Math.abs(point[axis])>4.5){
          const normal=new THREE.Vector3();normal[axis]=-Math.sign(point[axis]);
          die.position[axis]=Math.sign(point[axis])*(4.5-Math.abs(offset[axis]));
          impulse(offset,normal,.55);
        }
      }
    }
    angular.multiplyScalar(Math.exp(-.3*dt));
    if(die.position.y<.72 && velocity.length()<.6 && angular.length()<1.2)quiet+=dt;else quiet=0;
  }
  function finish() {
    const normals=[new THREE.Vector3(1,0,0),new THREE.Vector3(-1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(0,-1,0),new THREE.Vector3(0,0,1),new THREE.Vector3(0,0,-1)];
    const dots=normals.map(normal=>normal.clone().applyQuaternion(die.quaternion).y);
    const index=dots.indexOf(Math.max(...dots));
    const top=normals[index].clone().applyQuaternion(die.quaternion);
    const align=new THREE.Quaternion().setFromUnitVectors(top,new THREE.Vector3(0,1,0));
    die.quaternion.premultiply(align);die.position.y=.4;
    velocity.set(0,0,0);angular.set(0,0,0);
    board.dataset.roll=String(values[index]);draw();
    const done=resolveRoll;resolveRoll=null;done?.(values[index]);
  }
  function animate(now){
    if(!board.isConnected){cancel();return;}
    const dt=Math.min((now-lastTime)/1000,.05);lastTime=now;elapsed+=dt;
    for(let i=0;i<6;i++)step(dt/6);
    draw();
    if(quiet>.28 || elapsed>4.5){finish();return;}
    frame=requestAnimationFrame(animate);
  }
  function cancel(){
    cancelAnimationFrame(frame);
    const done=resolveRoll;resolveRoll=null;done?.(null);
    die.visible=shadow.visible=false;draw();
  }
  return {
    roll(){
      cancel();
      die.visible=shadow.visible=true;
      die.position.set(-2+Math.random()*4,3.8,-2+Math.random()*2);
      die.quaternion.setFromEuler(new THREE.Euler(Math.random()*6,Math.random()*6,Math.random()*6));
      velocity.set((Math.random()-.5)*8,1,(Math.random()-.3)*7);
      angular.set(9+Math.random()*8,8+Math.random()*10,7+Math.random()*9);
      elapsed=quiet=0;lastTime=performance.now();
      return new Promise(resolve=>{resolveRoll=resolve;frame=requestAnimationFrame(animate);});
    },
    cancel
  };
}
