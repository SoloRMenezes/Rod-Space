import {stationsPerShell,hiveMesh} from './hive-shell.mjs';
import * as T from './vendor/three.js';
import {hiveFormation,strikeWingPose} from './signatures.mjs?v=20261207-shield';
import {energyStyle,loadouts} from './weapons.mjs?v=20261207-shield';

export function combatVisuals(scene){
 const active=new Map(),cylinder=new T.CylinderGeometry(1,1,1,8),bubble=new T.SphereGeometry(1,18,12);

 const axis=new T.Vector3(0,1,0),direction=new T.Vector3(),side=new T.Vector3();
 function material(color,opacity,wireframe=false){
  const m=new T.MeshBasicMaterial({color,opacity,wireframe,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
  m.userData.alpha=opacity;return m;
 }
 function segment(root,from,to,width,mat){
  const length=direction.subVectors(to,from).length();if(length<.01)return;
  const mesh=new T.Mesh(cylinder,mat);mesh.scale.set(width,length,width);
  mesh.position.copy(from).lerp(to,.5);mesh.quaternion.setFromUnitVectors(axis,direction.normalize());root.add(mesh);
 }
 function trace(event,root,style,materials){
  const spark=material(style.core,.92),glow=material(style.color,.48);
  materials.push(spark,glow);
  const path=event.points.map(p=>new T.Vector3(...p));
  if(event.kind.startsWith('hive-')){
   const [start,end]=path;
      const head=new T.Mesh(engine,spark);root.add(head);
   if(event.kind==='hive-hit'||event.kind==='hive-shot'){for(let i=1;i<=2;i++){const tracer=new T.Mesh(engine,spark);tracer.scale.set(.32,.32,2.7);root.add(tracer)}}
   if(event.kind==='hive-shot'||event.kind==='hive-hit'){
    const flash=new T.Mesh(engine,glow);flash.position.copy(start);flash.scale.setScalar(2.4);root.add(flash);
    root.userData.volley={flash,tracers:root.children.slice(0,3)};
   }
   root.userData.run={head,start,end};
   head.scale.set(.4,.4,2.4);head.lookAt(end.clone().sub(start));
  }else if(event.kind==='ray'){
   for(let i=1;i<path.length;i++){
    const k=event.power==null?1:.8+2.7*event.power;
    segment(root,path[i-1],path[i],.52*k,spark);segment(root,path[i-1],path[i],1.45*k,glow);
   }
  }else if(event.kind==='chain'){
   for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];let previous=a;
    side.subVectors(b,a).cross(axis).normalize();
    for(let n=1;n<=8;n++){
     const next=a.clone().lerp(b,n/8).addScaledVector(side,n===8?0:Math.sin(n*4+i)*7.5);
     if(n===3||n===6){const tip=next.clone().lerp(b,.035).addScaledVector(side,(n===3?1:-1)*6);segment(root,next,tip,.30,spark)}
     segment(root,previous,next,.55,spark);segment(root,previous,next,1.92,glow);previous=next;
    }
   }
  }else{
   const [a,b]=path;
   segment(root,a,b,event.kind==='shear'?2.5:.62,spark);
   segment(root,a,b,event.kind==='shear'?8:2.8,glow);
   if(event.kind==='shear'){
    side.subVectors(b,a).cross(axis).normalize().multiplyScalar(event.radius*.84);
    for(const sign of [-1,1])segment(root,a,b.clone().addScaledVector(side,sign),2.3,glow);
   }
  }
 }
 // A swept pressure front with feathered ends. The central corridor stays clear.
 const crescent=new T.BufferGeometry(),vertices=[],uv=[],indices=[];
 for(let i=0;i<=56;i++){
  const t=i/56,a=(t-.5)*Math.PI*1.52;
  for(const band of [0,1]){
   const radius=1-(.11+.045*Math.sin(a*4.6+.7))*band;
   vertices.push(Math.sin(a)*radius, (.09*Math.cos(a)-.035)*radius+.10*band,-Math.cos(a)*radius);
   uv.push(t,band);
  }
  if(i<56){const j=i*2;indices.push(j,j+1,j+2,j+1,j+3,j+2)}
 }
 crescent.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 crescent.setAttribute('uv',new T.Float32BufferAttribute(uv,2));crescent.setIndex(indices);
 function pressureMaterial(crimson=false){
  return new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{strength:{value:1},crimson:{value:crimson?1:0}},vertexShader:'varying vec2 arc;void main(){arc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 arc;uniform float strength,crimson;void main(){
    float tip=sin(arc.x*3.14159),line=exp(-pow((arc.y-.23)*6.,2.));
    float mist=sin(arc.y*3.14159)*(.78+.14*sin(arc.x*31.+4.*arc.y)+.08*cos(arc.x*55.-arc.y));
    float lobes=smoothstep(.04,.66,abs(sin((arc.x-.49)*5.5)));
    float torn=smoothstep(-.35,.54,sin(arc.x*26.+arc.y*2.)+.5*cos(arc.x*59.-arc.y*5.));
    vec3 neutral=mix(vec3(.37,.45,.52),vec3(.72,.67,.61),line);
    vec3 red=mix(vec3(.66,.009,.014),vec3(1.,.10,.038),line);
    gl_FragColor=vec4(mix(neutral,red,crimson),strength*tip*lobes*(.32+.68*torn)*(line*.23+mist*.37)*(1.+crimson*.72));
    #include <colorspace_fragment>
   }`});
 }
 // The wider sloping face keeps the red leading edge visible when viewed from behind.
 const ramArc=crescent.clone(),arcPosition=ramArc.attributes.position;
 for(let i=1;i<arcPosition.count;i+=2){
  arcPosition.setY(i,arcPosition.getY(i)+.17);
  arcPosition.setZ(i,arcPosition.getZ(i)+.13);
 }
 ramArc.computeVertexNormals();ramArc.computeBoundingSphere();
 function ramMaterial(){
  return new T.ShaderMaterial({transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
   uniforms:{strength:{value:1}},vertexShader:'varying vec2 arc;void main(){arc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`
    varying vec2 arc;uniform float strength;
    void main(){
     float side=abs(arc.x-.5)*2.;
     float tips=smoothstep(.02,.18,side)*(1.-smoothstep(.75,1.,side));
     float edge=exp(-pow((arc.y-.24)*6.,2.));
     float veil=sin(arc.y*3.14159)*(.75+.17*sin(arc.x*31.+4.*arc.y));
     float tears=smoothstep(-.55,.55,sin(arc.x*43.+strength*4.)+.58*sin(arc.x*97.-arc.y*7.));
     veil*=tears;vec3 tint=mix(vec3(.72,.74,.77),vec3(1.,.055,.028),edge);
     gl_FragColor=vec4(tint,clamp(strength*tips*(.96*edge+.50*veil),0.,.98));
     #include <colorspace_fragment>
    }`});
 }
 const shieldPatch=new T.SphereGeometry(1,48,32);
 // The dual of an icosphere gives hexagonal cells with twelve pentagonal poles.
 const tess=new T.IcosahedronGeometry(1,3),pos=tess.attributes.position,edges=new Map(),lines=[];
 for(let i=0;i<pos.count;i+=3){
  const verts=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(pos,i+j));
  const keys=verts.map(v=>v.toArray().map(x=>Math.round(x*1e5)).join(','));
  const mid=verts[0].clone().add(verts[1]).add(verts[2]).normalize();
  for(let j=0;j<3;j++){
   const key=[keys[j],keys[(j+1)%3]].sort().join('/');
   if(edges.has(key))lines.push(edges.get(key),mid);else edges.set(key,mid);
  }
 }
 tess.dispose();const cells=new T.BufferGeometry().setFromPoints(lines);
 const hitShard=new T.OctahedronGeometry(1);
 function impactSparks(event,root,materials){
  if(event.points.length<2)return;
  const hot=material(0xffe6bb,.98),inverse=root.quaternion.clone().invert();materials.push(hot);
  for(const point of event.points.slice(1)){
   const center=new T.Vector3(...point).sub(root.position).applyQuaternion(inverse);
   for(let i=0;i<6;i++){
    const a=event.id+i*2.4,rise=(i-2.5)*.24;
    const dir=new T.Vector3(Math.cos(a),rise,Math.sin(a)).normalize();
    const spark=new T.Mesh(hitShard,hot);spark.userData.contact={center,dir};
    spark.quaternion.setFromUnitVectors(axis,dir);root.add(spark)
   }
  }
 }
 function build(event){
  const style=energyStyle[event.style]??energyStyle.pulse,root=new T.Group(),materials=[];
  if(event.kind==='ram-cut'||event.kind==='ram-wave'){
   root.position.set(...event.points[0]);root.rotation.set(event.pitch,event.yaw,event.bank,'YXZ');
   const pressure=ramMaterial();materials.push(pressure);
   const wave=new T.Mesh(ramArc,pressure);root.add(wave);
   const air=new T.MeshPhysicalMaterial({color:0xffffff,transmission:1,roughness:.04,ior:1.04,thickness:.65,transparent:true,opacity:.35,depthWrite:false,side:T.FrontSide});
   const refracted=new T.Mesh(ramArc,air);refracted.position.z=.09;wave.add(refracted);materials.push(air);
   impactSparks(event,root,materials);

  }else if(event.points.length>1)trace(event,root,style,materials);
  else{
   root.position.set(...event.points[0]);
   if(event.kind==='phase-beacon'){
    const glow=material(0x279fff,.66),white=material(0xa6ecff,.94);materials.push(glow,white);
    sphere(root,white,0,0,0,12,12,12);
    segment(root,new T.Vector3(0,-95,0),new T.Vector3(0,160,0),3,glow);
    for(let i=0;i<24;i++){
     const a=i*Math.PI/12,b=a+Math.PI/14;
     segment(root,new T.Vector3(55*Math.cos(a),0,55*Math.sin(a)),new T.Vector3(55*Math.cos(b),0,55*Math.sin(b)),1.8,glow);
    }
   }else if(event.kind==='shield'){
    const skin=new T.ShaderMaterial({transparent:true,side:T.FrontSide,blending:T.AdditiveBlending,depthWrite:false,uniforms:{fade:{value:1}},
     vertexShader:'varying float rim;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)));gl_Position=projectionMatrix*mv;}',
     fragmentShader:'varying float rim;uniform float fade;void main(){gl_FragColor=vec4(.40,.79,1.,(.16+.48*rim)*fade);}'});
    materials.push(skin);root.rotation.set(event.pitch||0,event.yaw||0,0,'YXZ');const shell=new T.Mesh(shieldPatch,skin);shell.scale.setScalar(event.radius);root.add(shell);
    const grid=new T.LineBasicMaterial({color:0x61baff,transparent:true,opacity:.9,depthWrite:false,blending:T.AdditiveBlending});
    grid.userData.alpha=.9;materials.push(grid);shell.add(new T.LineSegments(cells,grid));
   }else{
    const vapor=pressureMaterial();materials.push(vapor);
    const front=new T.Mesh(crescent,vapor);front.rotation.y=event.id*2.4;front.scale.setScalar(event.radius);root.add(front);
    const spray=material(style.core,.82);materials.push(spray);
    for(let i=0;i<7;i++){
     const a=i*2.39996+event.id,h=Math.sin(a*2.7)*.46,dir=new T.Vector3(Math.cos(a),h,Math.sin(a));
     segment(root,dir.clone().multiplyScalar(event.radius*.18),dir.multiplyScalar(event.radius*(.55+.24*Math.cos(a*3))),Math.max(.16,event.radius*.0045),spray);
    }
   }
  }
  root.traverse(o=>{if(o.isMesh)o.renderOrder=8.2});
  scene.add(root);return {root,materials};
 }
 function remove(id,entry){entry.root.removeFromParent();for(const m of entry.materials)m.dispose();active.delete(id);}
 const devices=new Map();
 const wing=new T.BufferGeometry();
 wing.setAttribute('position',new T.Float32BufferAttribute([
  0,.3,-3,-3.4,0,1.9,0,.7,1, 0,.3,-3,0,.7,1,3.4,0,1.9,
  -3.4,0,1.9,0,.2,2.4,0,.7,1, 0,.7,1,0,.2,2.4,3.4,0,1.9],3));
 wing.computeVertexNormals();
 const metal=new T.MeshStandardMaterial({color:0xbacaca,roughness:.72,side:T.DoubleSide});
 const amber=new T.MeshStandardMaterial({color:0xd08b37,roughness:1});
 const lamp=material(0xffe6a3,.9),ion=material(0x67ffce,.78);
 const slip=pressureMaterial(true),ramWake=ramMaterial();
 const engine=new T.SphereGeometry(1,8,6);
 const local=new T.Vector3(),vapor=material(0xd9eff9,.32);
 const exhaust=material(0x80e5ff,.85);
 function sphere(root,mat,x,y,z,sx,sy,sz){
  const mesh=new T.Mesh(engine,mat);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);root.add(mesh);return mesh;
 }
 const newChargeStrip=new T.TorusGeometry(1,.035,5,16,1.26);
 const orbLight=material(0xac93ff,.86),orbHot=material(0xffffff,.98),lanceLight=material(0x9bdfff,.94);
 const electricBand=new T.BufferGeometry(),filament=[];
 for(let i=0;i<42;i++){
  const a=i/42*Math.PI*.85,r=1+.14*Math.sin(i*2.7);
  filament.push(new T.Vector3(r*Math.cos(a),r*Math.sin(a),.15*Math.sin(i*2.2)));
 }
 electricBand.setFromPoints(filament);
 const arcInk=new T.LineBasicMaterial({color:0xc2adff,transparent:true,opacity:.94,depthWrite:false});
 // A closed, bevelled plate. The upper ridge catches the same light as the carrier.
 function strikePlate(outline,height){
  const vertices=[],cx=outline.reduce((n,p)=>n+p[0],0)/outline.length,cz=outline.reduce((n,p)=>n+p[1],0)/outline.length;
  for(let i=0;i<outline.length;i++){
   const [x,z]=outline[i],[u,v]=outline[(i+1)%outline.length];
   vertices.push(cx,height,cz,x,0,z,u,0,v,cx,-height*.45,cz,u,0,v,x,0,z);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();return geo;
 }
 const blade= strikePlate([[0,-7],[1.3,-.6],[7,4.8],[3.6,4.3],[.6,2.4],[0,3.8]],.64);
 const delta= strikePlate([[0,-4],[2.5,-2.5],[8.6,2.4],[7,4.1],[2,2.6],[0,3.5]],.83);
 const spine=strikePlate([[0,-7],[1.35,-1],[1.05,3.7],[0,5],[-1.05,3.7],[-1.35,-1]],1.0);
 const graphite=new T.MeshStandardMaterial({color:0x344351,metalness:.48,roughness:.48,side:T.DoubleSide});
 const fin=strikePlate([[0,-2],[.6,.6],[2.4,2.2],[0,1.8]],.17);
 function strikeAirframe(slot){
  const body=new T.Group(),keel=new T.Mesh(spine,graphite);body.add(keel);
  for(const side of [-1,1]){
   const planform=new T.Mesh(slot?delta:blade,metal);planform.scale.x=side;body.add(planform);
   const tail=new T.Mesh(fin,graphite);tail.position.set(side*1.7,.45,1.4);tail.scale.x=side;
   tail.rotation.z=side*1.04;body.add(tail);
   sphere(body,graphite,side*(slot?2.6:1.55),.15,.85,.58,.54,slot?3.5:4.7);
   sphere(body,exhaust,side*(slot?2.6:1.55),.15,slot?4.1:5.2,.37,.31,1.25);
  }
  return body;
 }
 function restoreCarrierWing(g){
  if(!g)return;
  g.visible=true;g.scale.setScalar(1);
  if(g.userData.dockedX!==undefined)g.position.x=g.userData.dockedX;
 }
 const hiddenWing=new Map();
 function wingSilhouette(body,slot){
  if(!hiddenWing.has(slot)){
   const tint=new T.MeshBasicMaterial({color:0x8ce3ff,transparent:true,opacity:.32,depthFunc:T.GreaterDepth,depthWrite:false,side:T.FrontSide,toneMapped:false});
   hiddenWing.set(slot,tint);
  }
  const ghost=body.clone();ghost.traverse(m=>{if(m.isMesh){m.material=hiddenWing.get(slot);m.renderOrder=10}});
  body.add(ghost);
 }
 function buildDevice(d,viewerId){
  const root=new T.Group();
  if(d.kind==='wingpair'){
   const hull=strikeAirframe(d.slot);if(d.owner===viewerId)wingSilhouette(hull,d.slot);root.add(hull);
  }else if(d.kind==='orb'){
   sphere(root,orbHot,0,0,0,2.1,2.1,2.1);sphere(root,orbLight,0,0,0,2.45,2.15,2.6);
   for(let i=0;i<3;i++){const arc=new T.Line(electricBand,arcInk);arc.scale.setScalar(6+i);arc.rotation.set(i*.89,i*.8,0);arc.renderOrder=8.3;root.add(arc)}
  }else if(d.kind==='ram'){
   const wake=new T.Mesh(ramArc,ramWake);wake.rotation.y=Math.PI;root.add(wake);
  }else if(d.kind==='lance'){
   for(let i=0;i<4;i++){const halo=new T.Mesh(newChargeStrip,lanceLight);halo.rotation.z=i*Math.PI*.5;halo.position.z=.2;root.add(halo)}
   const light=new T.PointLight(0xb3ddff,0,13);root.userData.chargeLight=light;
   sphere(root,lanceLight,0,0,-1.7,.3,.3,.9);if(!scene.children.some(o=>o.userData.chargeLight?.parent===o))root.add(light);

  }
  root.traverse(o=>{if(o.isMesh&&o.material.transparent)o.renderOrder=8.2});
  scene.add(root);return root;
 }
 // Share the meshes across all launches. Only four simulation flights travel over the wire per wave.
 const droneParts=[[wing,metal,0,0,0,.49,.49,.49],[engine,amber,0,.2,0,.48,.29,.88],
  [engine,lamp,0,.12,1.2,.19,.16,.59]];
 const wakeShape=new T.ConeGeometry(1,1,7,1,true).rotateX(Math.PI/2);
 const attackWake=material(0xffc28d,.42);
 droneParts.push([wakeShape,attackWake,0,.12,1.2,.001,.001,.001]);
 const instancePose=new T.Object3D(),partPose=new T.Object3D(),matrix=new T.Matrix4(),center=new T.Vector3();
 let batches=[],capacity=0;
 function reserveDrones(count){
  if(count<=capacity)return;
  for(const mesh of batches){mesh.removeFromParent();mesh.dispose()}
  capacity=2**Math.ceil(Math.log2(Math.max(32,count)));
  batches=droneParts.map(([geometry,mat])=>{
   const mesh=new T.InstancedMesh(geometry,mat,capacity);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.frustumCulled=false;scene.add(mesh);return mesh;
  });
 }
 const bits=[];
 const nets=new Map(),linkInk=new T.LineBasicMaterial({color:0x55caff,transparent:true,opacity:.24,depthWrite:false,blending:T.NormalBlending});
 const film=new T.MeshBasicMaterial({color:0x398bd1,transparent:true,opacity:.014,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending});
 function newNet(size){
  const {edges:pairs,faces:panels}=hiveMesh(size);
  while(bits.length<size)bits.push(1n<<BigInt(bits.length));
  const pos=new T.BufferAttribute(new Float32Array(size*3),3).setUsage(T.DynamicDrawUsage);
  function surface(indices,primitive,mat){
   const geo=new T.BufferGeometry();geo.setAttribute('position',pos);
   geo.setIndex(new T.BufferAttribute(new (size>65535?Uint32Array:Uint16Array)(indices),1).setUsage(T.DynamicDrawUsage));
   const obj=new primitive(geo,mat);obj.frustumCulled=false;obj.renderOrder=8;scene.add(obj);return obj;
  }
  return {size,pairs,panels,pos,mask:0n,previous:-1n,links:surface(pairs.length*2,T.LineSegments,linkInk),faces:surface(panels.length*3,T.Mesh,film)};
 }
 function finishNets(){
  for(const [key,net] of nets){
   if(!net.mask){for(const obj of [net.links,net.faces]){obj.removeFromParent();obj.geometry.dispose()}nets.delete(key);continue}
   net.pos.needsUpdate=true;
   if(net.previous!==net.mask){
    for(const [obj,groups] of [[net.links,net.pairs],[net.faces,net.panels]]){
     const idx=obj.geometry.index;let count=0;
     for(const group of groups)if(group.every(n=>net.mask&bits[n]))for(const n of group)idx.array[count++]=n;
     idx.needsUpdate=true;obj.geometry.setDrawRange(0,count);
    }
    net.previous=net.mask;
   }
   net.mask=0n;
  }
 }
 function drawFlight(d,root,age,first,owner,now){
  const escort=d.mode==='escort'||d.mode==='spool',dt=Math.max(0,now-(root.userData.tick??now));
  const flown=root.userData.mode==='attack'||root.userData.mode==='return';
  center.set(d.x,d.y,d.z);
  if(!flown||escort||!dt)root.position.copy(center);
  else root.position.lerp(center,1-Math.exp(-dt*24));
  root.rotation.set(d.pitch,d.yaw,0,'YXZ');
  root.userData.tick=now;root.userData.mode=d.mode;
  for(let i=0;i<d.units;i++){
   const away=i===d.units-1&&!escort;
   if(owner&&!away){
    const station=d.stations?.[i]??i*4+d.slot;
    const [x,y,z]=hiveFormation(d.slot,age,d.id,i,station,now);
    instancePose.position.set(x,y,-z).applyQuaternion(owner.quaternion).add(owner.position);
    if(age>1.45){
     const key=d.owner,size=d.extent??stationsPerShell,n=station,v=instancePose.position;
     let net=nets.get(key);
     if(!net||net.size!==size){
      if(net)for(const obj of [net.links,net.faces]){obj.removeFromParent();obj.geometry.dispose()}
      net=newNet(size);nets.set(key,net);
     }
     net.pos.setXYZ(n,v.x,v.y,v.z);net.mask|=bits[n];
    }
    instancePose.quaternion.copy(owner.quaternion);
    instancePose.rotateY(.24*Math.sin(age*.71+i+d.slot));instancePose.rotateZ(.20*Math.cos(age+i));
   }else{
    instancePose.position.copy(root.position);instancePose.quaternion.copy(root.quaternion);
   }
   const boost=away?5:i===d.units-1&&d.mode==='spool'?2.8:1;
   instancePose.scale.setScalar(.81);instancePose.updateMatrix();
   for(const [j,part] of droneParts.entries()){
    partPose.position.set(part[2],part[3],part[4]+(j===2?(boost-1)*.52:0));
    partPose.scale.set(part[5],part[6],part[7]*(j===2?boost:1));
    if(j===3&&away){partPose.position.z+=11;partPose.scale.set(.72,.72,22)}
    partPose.updateMatrix();matrix.multiplyMatrices(instancePose.matrix,partPose.matrix);
    batches[j].setMatrixAt(first+i,matrix);
   }
  }
 }
 function renderDevices(items,now,models,viewerId){
  const keep=new Set();let instances=0;
  reserveDrones(items.reduce((sum,d)=>sum+(d.units??0),0));
  for(const d of items){
   if(d.kind!=='wingpair'&&now>=d.until)continue;
   keep.add(d.id);
   let root=devices.get(d.id);if(!root){root=buildDevice(d,viewerId);devices.set(d.id,root)}
   const owner=models?.get(d.owner),age=Math.max(0,now-d.start);
   if(d.kind==='hive'){
    if(owner?.visible!==false){drawFlight(d,root,age,instances,owner,now);instances+=d.units}
    continue;
   }
   if(d.kind==='wingpair'){
    const pose=strikeWingPose(d.slot,age),g=age<1.8?owner?.userData.strikeWings?.[d.slot]:undefined;
    if(root.userData.source!==g){
     restoreCarrierWing(root.userData.source);if(root.userData.socket)root.userData.socket.visible=false;
     root.userData.panel?.removeFromParent();root.userData.panel=null;root.userData.source=g;
     if(g){
      const panel=g.clone();panel.visible=true;panel.position.set(0,0,0);
      const cap=panel.getObjectByName('detached-wing-cap');if(cap)cap.visible=true;
      root.add(panel);root.userData.panel=panel;
     }
    }
    const spread=pose.open;
    root.children[0].visible=spread>.01;
    root.children[0].scale.setScalar(spread*1.75);
    if(g){
     g.userData.dockedX??=g.position.x;
     const regen=T.MathUtils.smoothstep(age,.35,1.7);
     root.userData.socket=owner.userData.sockets?.[d.slot];
     if(root.userData.socket)root.userData.socket.visible=regen<.88;
     g.visible=regen>.002;g.scale.set(Math.max(.001,regen),.55+.45*regen,.76+.24*regen);
     g.position.x=g.userData.dockedX*(.60+.40*regen);
     root.userData.panel.scale.set(1+.36*spread,1,1+.28*spread);
    }
    if(owner&&age<=1){
     const dock=g?.position??local.set(pose.side*4,0,2);
     root.position.set((g?.userData.dockedX??dock.x)+(pose.x-4*pose.side),dock.y+pose.y,dock.z-(pose.z+2)).applyQuaternion(owner.quaternion).add(owner.position);
     root.quaternion.copy(owner.quaternion);root.rotateZ(pose.side*.26*spread);
    }else{
     const delta=Math.max(0,now-(root.userData.frameTime??now));
     center.set(d.x,d.y,d.z);
     if(!root.userData.frameTime)root.position.copy(center);else root.position.lerp(center,1-Math.exp(-delta*22));
     root.rotation.set(d.pitch,d.yaw,d.bank,'YXZ');
    }
    root.userData.frameTime=now;
    continue;
   }
   root.position.set(d.x,d.y,d.z);
   if(d.kind==='ram'){
    if(owner){root.position.copy(owner.position);root.quaternion.copy(owner.quaternion)}
    const onset=Math.min(1,age/.09);
    root.scale.set(8+5*onset,4+3*onset,5+7*onset);
   }else if(d.kind==='orb'){
    root.rotation.set(age*4.2,age*3.1,age*5.7);root.scale.setScalar(1+.12*Math.sin(age*33));for(let i=2;i<5;i++)root.children[i].visible=Math.sin(age*(31+i*3)+i)>.05;
   }else if(d.kind==='lance'){
    const f=Math.min(1,age/loadouts[16][1].charge);
    if(owner){root.quaternion.copy(owner.quaternion);root.position.set(0,1.35,.65).applyQuaternion(owner.quaternion).add(owner.position)}
    for(let i=0;i<4;i++){const ring=root.children[i];ring.visible=f+.06>i*.25;ring.scale.setScalar(.68+.48*f)}
    root.userData.chargeLight.intensity=f*f*9;root.children[4].scale.set(.18+f*.42,.18+f*.42,.50+f*1.25);
   }
  }
  finishNets();
  for(const mesh of batches){mesh.count=instances;mesh.instanceMatrix.needsUpdate=true}
  for(const [id,root] of devices)if(!keep.has(id)){restoreCarrierWing(root.userData.source);if(root.userData.source&&root.userData.socket)root.userData.socket.visible=false;root.removeFromParent();devices.delete(id)}
 }
 const skillFx=new Map(),wakePool=[],wakeInk=material(0xcf9e9c,.18);
 let wakeSlot=0;
 function leaveWake(owner,now){
  for(const side of [-1,1]){
   const i=wakeSlot++%64;
   let m=wakePool[i];if(!m){m=new T.Mesh(bubble,wakeInk);scene.add(m);wakePool[i]=m}
   m.position.set(side*4.6,.1,2).applyQuaternion(owner.quaternion).add(owner.position);
   m.quaternion.copy(owner.quaternion);m.userData.born=now;m.visible=true;
  }
 }
 function renderManeuvers(planes,models,now){
  const keep=new Set();
  for(const m of wakePool){const age=now-m.userData.born;m.visible=age>=0&&age<.42;const k=Math.max(0,1-age/.42);m.scale.set(.33*k,.16*k,4*k)}
  for(const p of planes){
   const owner=models?.get(p.id),remaining=p.skillUntil-now;
   if(p.dead||!owner?.visible||!(remaining>0||p.level===12&&p.chargeArmed)||![12,15,17].includes(p.level))continue;
   keep.add(p.id);
   let root=skillFx.get(p.id);
   if(root?.userData.level!==p.level){
    root?.removeFromParent();root=new T.Group();root.userData.level=p.level;scene.add(root);skillFx.set(p.id,root);
    for(const side of [-1,1]){
     if(p.level===17){
      const arc=new T.Mesh(crescent,slip);arc.position.set(side*3,.1,1);arc.rotation.y=side*.85;arc.scale.set(6,2.5,4);root.add(arc);
     }else if(p.level===12){
      const path=[[.35,1,-5],[1.2,1.05,-2.4],[.88,1.1,-2],[2.5,.75,.3],[3.1,.64,.15],[5.3,.32,2.4],[4.4,.42,2.3],[6.4,.24,3.8]];
      for(let i=1;i<path.length;i++){
       const v=j=>new T.Vector3(side*path[j][0],path[j][1],path[j][2]);
       segment(root,v(i-1),v(i),.10,orbLight);
      }
     }
     else sphere(root,exhaust,side*1.25,0,9,.56,.52,6);
    }
   }
   root.position.copy(owner.position);root.quaternion.copy(owner.quaternion);
   if(p.level===12){
    root.children.forEach((bolt,i)=>{const pulse=Math.sin(now*(remaining>0?32:17)-i*.81);bolt.visible=pulse>-.62;bolt.scale.x=bolt.scale.z=.09+.07*(1+pulse)});
    continue;
   }
   if(p.level===17){if(now-(root.userData.lastWake??-1)>.038){leaveWake(owner,now);root.userData.lastWake=now}const sweep=Math.max(.02,Math.sin(Math.PI*Math.min(1,remaining/.56)));root.scale.set(1+.5*sweep,sweep,sweep);continue}
   root.scale.z=p.level===10?.7+.3*Math.sin(remaining*8):remaining>.95||remaining<.65?1.4:.35;
  }
  for(const [id,root] of skillFx)if(!keep.has(id)){root.removeFromParent();skillFx.delete(id)}
 }
 // The simulation samples hits at the weapon cadence. Keep the two visible
 // beams in airframe coordinates so the muzzle follows every rendered pose.
 const streams=new Map(),streamCore=material(energyStyle.pulse.core,.9),streamGlow=material(energyStyle.pulse.color,.35);
 const inverse=new T.Quaternion(),angles=new T.Euler(),origin=new T.Vector3();
 function updateStreams(events,now,models,planes){
  for(const e of events){
   if(e.kind!=='fork-stream'||e.until<=now)continue;
   const key=e.owner+'/'+e.lane;
   let s=streams.get(key);
   if(s&&e.id<=s.id)continue;
   if(!s){
    const root=new T.Group();scene.add(root);
    for(let i=0;i<2;i++)for(const mat of [streamCore,streamGlow]){
     const m=new T.Mesh(cylinder,mat);m.renderOrder=8.2;root.add(m);
    }
    s={root,owner:e.owner,points:[],last:now};streams.set(key,s);
   }
   origin.fromArray(e.origin);
   inverse.setFromEuler(angles.set(...e.rotation,'YXZ')).invert();
   s.goal=e.points.map(p=>new T.Vector3(...p).sub(origin).applyQuaternion(inverse));
   // A shield or terrain hit may truncate the path before convergence.
   while(s.goal.length<3)s.goal.push(s.goal.at(-1).clone());
   if(!s.points.length)s.points=s.goal.map(p=>p.clone());
   s.id=e.id;s.until=e.until;
  }
  for(const [key,s] of streams){
   const model=models?.get(s.owner),p=planes.find(v=>v.id===s.owner);
   if(!model||!p||p.dead||p.level!==12||now>=Math.min(s.until,p.skillUntil)){
    s.root.removeFromParent();streams.delete(key);continue;
   }
   s.root.position.copy(model.position);s.root.quaternion.copy(model.quaternion);
   const blend=-Math.expm1(-20*Math.max(0,now-s.last));s.last=now;
   for(let i=0;i<3;i++)s.points[i].lerp(s.goal[i],blend);
   for(let i=0;i<2;i++){
    const a=s.points[i],b=s.points[i+1],length=direction.subVectors(b,a).length();
    if(length>.001)direction.multiplyScalar(1/length);
    for(let layer=0;layer<2;layer++){
     const mesh=s.root.children[2*i+layer];mesh.visible=length>.001;if(!mesh.visible)continue;
     mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(axis,direction);
     const width=layer?1.45:.52;mesh.scale.set(width,length,width);
    }
   }
  }
 }
 const waterShells=new Map();
 function waterShellFrame(planes,models,now){
  const keep=new Set();
  for(const p of planes){
   const owner=models?.get(p.id);if(p.dead||p.level!==13||!p.rainDrive||!owner)continue;
   keep.add(p.id);let shell=waterShells.get(p.id);
   if(!shell){
    const skin=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:{value:0},formed:{value:1}},
     vertexShader:'varying vec3 n,v,local;void main(){local=position;vec4 mv=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-mv.xyz;gl_Position=projectionMatrix*mv;}',
     fragmentShader:'varying vec3 n,v,local;uniform float clock,formed;void main(){float rim=pow(1.-abs(dot(normalize(n),normalize(v))),2.);float wave=.5+.5*sin(local.y*23.+local.x*4.-clock*4.);float edge=smoothstep(.86,1.,wave);float mask=1.-smoothstep(formed*2.15-.12,formed*2.15,local.y+1.);gl_FragColor=vec4(.30,.81,.94,mask*(.028+rim*(.29+.27*edge)));}'});
    shell=new T.Mesh(bubble,skin);shell.scale.set(9,4.2,12);shell.renderOrder=8;scene.add(shell);waterShells.set(p.id,shell);
   }
   shell.position.copy(owner.position);shell.quaternion.copy(owner.quaternion);
   const formed=Math.max(0,Math.min(1,1-((p.waterReady??0)-now)/.5));
   shell.material.uniforms.formed.value=formed;shell.material.uniforms.clock.value=now;
  }
  for(const [id,shell] of waterShells)if(!keep.has(id)){shell.removeFromParent();shell.material.dispose();waterShells.delete(id)}
 }
 function frame(events=[],now,items=[],models,planes=[],viewerId){
  waterShellFrame(planes,models,now);updateStreams(events,now,models,planes);renderDevices(items,now,models,viewerId);renderManeuvers(planes,models,now);
  const keep=new Set();
  for(const event of events){
   if(event.kind==='fork-stream'||event.kind==='missile-impact'||event.kind==='water-ignition'||event.kind==='round-impact'||event.kind==='wreck-impact')continue;
   const ratio=Math.max(0,(now-event.t)/event.duration);if(ratio>=1)continue;
   let entry=active.get(event.id);if(!entry){entry=build(event);active.set(event.id,entry);}
   keep.add(event.id);
   if(event.kind==='ram-cut'||event.kind==='ram-wave'){
    const front=entry.root.children[0],travel=ratio*(.6+.4*ratio);
    if(event.kind==='ram-cut'){front.position.z=-event.radius*travel;front.scale.set(8+110*travel,13+95*travel,7+38*travel)}
    else front.scale.setScalar(8+event.radius*travel);
    front.material.uniforms.strength.value=1-T.MathUtils.smoothstep(ratio,.46,1);
    front.children[0].material.opacity=.35*front.material.uniforms.strength.value;
    for(let i=1;i<entry.root.children.length;i++){
     const shard=entry.root.children[i],{center,dir}=shard.userData.contact;
     shard.position.copy(center).addScaledVector(dir,2+26*ratio);
     shard.scale.set(1.35,4+7*ratio,1.35);shard.material.opacity=(1-ratio)**.75;
    }
    continue;
   }
   for(const m of entry.materials){
    if(m.isShaderMaterial)(m.uniforms.fade??m.uniforms.strength).value=1-ratio;
    else m.opacity=m.userData.alpha*(1-ratio)**.82;
   }
   if(entry.root.userData.run){
    const {head,start,end}=entry.root.userData.run;
    if(entry.root.userData.volley){
     const {flash,tracers}=entry.root.userData.volley;
     flash.scale.setScalar(2.7*(1-Math.min(1,ratio*4))+.1);flash.visible=ratio<.25;
     for(let i=0;i<tracers.length;i++){
      const bolt=tracers[i],t=(ratio-i*.12)/.74;
      bolt.visible=t>=0&&t<=1;bolt.position.copy(start).lerp(end,Math.max(0,Math.min(1,t)));
      bolt.quaternion.copy(head.quaternion);bolt.scale.set(.85,.85,Math.min(17,2+start.distanceTo(end)*.10));
     }
     continue;
    }
    const travel=Math.min(1,ratio*3.8);
    head.position.copy(start).lerp(end,travel);
    for(let i=1;i<entry.root.children.length;i++){const tracer=entry.root.children[i],t=ratio*3.8-i*.32;tracer.visible=t>=0&&t<1;tracer.position.copy(start).lerp(end,Math.max(0,Math.min(1,t)));tracer.quaternion.copy(head.quaternion)}
    head.scale.set(.6,.6,Math.min(9,1+start.distanceTo(end)*.10)).multiplyScalar(1-.7*ratio);
    if(ratio>.28&&(event.kind==='hive-hit'||event.kind==='hive-guard'))head.scale.setScalar(1+3*(1-ratio)**3);
   }
   if(event.kind==='shield'&&models?.get(event.owner))entry.root.position.copy(models.get(event.owner).position);
   if(event.kind==='phase-beacon'){
    entry.root.scale.setScalar(1.25-.65*ratio);entry.root.rotation.y=ratio*2;
    for(const m of entry.materials)m.opacity=m.userData.alpha*(.70+.3*Math.cos(ratio*16));
    continue;
   }
   if(event.points.length===1){
    entry.root.scale.setScalar(event.kind==='shield'?.92+ratio*.25:.19+Math.min(1,ratio*3.2)*.87);
    if(event.kind==='well')entry.root.rotation.y=ratio*6;
   }
  }
  for(const [id,entry] of active)if(!keep.has(id))remove(id,entry);
 }
 return {frame,devicePosition:id=>devices.get(id)?.position,reset(){waterShellFrame([],null,0);updateStreams([],0,null,[]);renderDevices([],0);renderManeuvers([],null,0);for(const [id,entry] of active)remove(id,entry);}};
}
