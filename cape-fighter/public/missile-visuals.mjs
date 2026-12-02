import * as T from './vendor/three.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.mjs';
import {missileStyle} from './missile-styles.mjs';

const shell=new T.CylinderGeometry(.33,.40,4,9).rotateX(Math.PI/2);
const nose=new T.ConeGeometry(.34,1,9).rotateX(Math.PI/2);
const band=new T.CylinderGeometry(.405,.405,.28,9,1,true).rotateX(Math.PI/2);
const flame=new T.ConeGeometry(.32,2.4,8).rotateX(-Math.PI/2);
const hull=new T.CapsuleGeometry(.29,2.4,4,8).rotateX(Math.PI/2);
const hullPaint=new T.MeshLambertMaterial({color:0xbe7238});
const lamp=new T.SphereGeometry(.24,8,6);
const lampLight=new T.MeshBasicMaterial({color:0xffbd63,toneMapped:false});
const models=new WeakMap(),fins=new Map();
const skin=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const wings={
 cross:[.95,.72,.68], delta:[1.15,1.14,.28], wing:[1.49,.62,.48],
 canard:[.79,.92,.44], wide:[1.26,.78,.85], stub:[.60,.55,.44],
};

function finShape(kind){
 if(fins.has(kind))return fins.get(kind);
 const [span,chord,sweep]=wings[kind],face=new T.Shape();
 face.moveTo(.23,-chord);face.lineTo(span,-chord*sweep);
 face.lineTo(span,-chord*sweep+.13);face.lineTo(.23,.32);face.closePath();
 const mesh=new T.ShapeGeometry(face);
 mesh.rotateX(Math.PI/2);fins.set(kind,mesh);
 return mesh;
}

function paintPart(geometry,value){
 const tint=new T.Color(value),n=geometry.getAttribute('position').count,colors=new Float32Array(n*3);
 for(let i=0;i<n;i++)tint.toArray(colors,i*3);
 geometry.setAttribute('color',new T.BufferAttribute(colors,3));
 return geometry;
}
function missileModel(style){
 if(models.has(style))return models.get(style);
 const parts=[
  paintPart(shell.clone().scale(style.width,style.width,style.length),style.body),
  paintPart(nose.clone().scale(style.width,style.width,style.length).translate(0,0,2.49*style.length),style.body),
 ];
 for(const offset of [1.32,-1.24]){
  const stripe=band.clone().scale(style.width,style.width,1).translate(0,0,offset*style.length);
  parts.push(paintPart(stripe,style.mark))
 }
 for(let i=0;i<4;i++){
  const roll=i*Math.PI/2,kind=style.fin==='wing'&&i%2?'stub':style.fin;
  const wing=finShape(kind).clone().rotateZ(roll).translate(0,0,(kind==='wing'?-.24:-1.22)*style.length);
  parts.push(paintPart(wing,style.mark));
  if(style.fin==='canard'){
   const fore=finShape('stub').clone().scale(.60,.60,.60).rotateZ(roll).translate(0,0,1.31*style.length);
   parts.push(paintPart(fore,style.mark));
  }
 }
 const build={
  geometry:mergeGeometries(parts),
  exhaust:new T.MeshBasicMaterial({color:style.flame,toneMapped:false,transparent:true,opacity:.91,blending:T.AdditiveBlending,depthWrite:false}),
 };
 models.set(style,build);
 return build;
}

export function missileMesh(s){
 const style=missileStyle(s),model=missileModel(style),m=new T.Group();
 m.add(new T.Mesh(model.geometry,skin));
 const motor=new T.Mesh(flame,model.exhaust);
 motor.position.z=-2.03*style.length-1.10*style.plume;motor.scale.set(style.width,style.width,style.plume);
 m.add(motor);m.userData.motor=motor;
 if(s.flight==='surface'||s.stage){
  const rig=new T.Group();
  for(const side of [-1,1]){
   const pontoon=new T.Mesh(hull,hullPaint);pontoon.position.set(side*.78,-.06,-.18);rig.add(pontoon);
  }
  const marker=new T.Mesh(lamp,lampLight);marker.position.set(0,.35,.52);rig.add(marker);
  m.add(rig);m.userData.floats=rig;m.userData.marker=marker;
 }
 m.scale.setScalar(s.small?.53:s.flight==='surface'?.93:.75);
 return m;
}
