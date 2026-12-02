import * as T from './vendor/three.js';

// Each canopy is fitted to the forward and aft edges of the baked window.
// The heights follow the sill front to back so nearby airframe panels stay opaque.
const canopies=[
 [-.101,.154,.059,.214,.210],
 [.005,.278,.058,.186,.176],
 [.107,.363,.061,.155,.104],
 [.097,.309,.041,.117,.090],
 [.079,.337,.050,.137,.096],
 [.044,.345,.049,.142,.077],
 [.174,.400,.049,.139,.081],
 [.015,.209,.047,.107,.079],
 [.033,.424,.060,.175,.094],
 [.185,.413,.041,.140,.060],
 [-.038,.226,.083,.086,.041],
 [.009,.342,.102,.107,.094],
 [.059,.439,.100,.184,.073],
 [.035,.349,.089,.286,.187],
 [-.029,.221,.042,.131,.079],
 [.109,.363,.094,.145,.075],
 [-.040,.299,.051,.157,.075],
 [-.085,.228,.076,.111,.084],
];

export function fitCanopy(scene,level){
 const [aft,nose,width,aftSill,noseSill]=canopies[Math.max(1,level)-1];
 const parts=[];
 scene.traverse(part=>{if(part.isMesh&&part.name!=='propeller')parts.push(part)});
 const span=nose-aft,shapes=[];
 for(const part of parts){
  const mesh=part.geometry,positions=mesh.getAttribute('position'),index=mesh.index;
  const count=index?.count??positions.count,body=[],glass=[];
  let height=0;
  for(let i=0;i<count;i+=3){
   const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
   const z=(positions.getZ(a)+positions.getZ(b)+positions.getZ(c))/3;
   const t=(z-aft)/span;
   let target=body;
   if(t>0&&t<1){
    const x=(positions.getX(a)+positions.getX(b)+positions.getX(c))/3;
    const y=(positions.getY(a)+positions.getY(b)+positions.getY(c))/3;
    const sill=T.MathUtils.lerp(aftSill,noseSill,t);
    if(y>sill&&Math.abs(x)<width*Math.pow(4*t*(1-t),.34)){
     height=Math.max(height,y-sill);target=glass;
    }
   }
   target.push(a,b,c);
  }
  if(!glass.length)continue;
  const geometry=new T.BufferGeometry();
  for(const [name,attribute] of Object.entries(mesh.attributes))geometry.setAttribute(name,attribute);
  geometry.setIndex(glass);mesh.setIndex(body);mesh.clearGroups();
  const material=new T.MeshStandardMaterial({color:0xa7cddd,roughness:1,metalness:.07,
   transparent:true,opacity:.52,depthWrite:false,side:T.DoubleSide});
  const panel=new T.Mesh(geometry,material);
  panel.name='cockpit-glass';panel.renderOrder=2;
  part.add(panel);
  // Project only the window triangles into the fuselage. A generic full-length
  // oval can stick through the sloping nose beyond the transparent polygons.
  const floor=[],center=(aft+nose)*.5;
  for(const i of glass){
   const z=positions.getZ(i),t=T.MathUtils.clamp((z-aft)/span,0,1);
   const sill=T.MathUtils.lerp(aftSill,noseSill,t);
   floor.push(positions.getX(i)*.90,Math.min(sill,positions.getY(i))-.012,center+(z-center)*.95);
  }
  const tub=new T.BufferGeometry();tub.setAttribute('position',new T.Float32BufferAttribute(floor,3));
  tub.computeVertexNormals();
  const lining=new T.Mesh(tub,new T.MeshStandardMaterial({color:0x687d87,roughness:1,side:T.DoubleSide}));
  lining.name='cockpit-interior';part.add(lining);
  shapes.push({part,height});
 }
 if(!shapes.length)return;
 const {part,height}=shapes.reduce((a,b)=>a.height>b.height?a:b);
 const sill=T.MathUtils.lerp(aftSill,noseSill,.37);
 const seat=new T.Mesh(new T.SphereGeometry(1,10,8),new T.MeshStandardMaterial({color:0x52636c,roughness:1}));
 seat.scale.set(width*.32,Math.min(.025,height*.34),span*.085);
 seat.position.set(0,sill-.003,aft+span*.37);seat.rotation.x=-.19;
 seat.name='cockpit-seat';part.add(seat);
}
