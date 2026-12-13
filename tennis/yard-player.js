/* A jointed tennis player. All coordinates are in the player's local court space. */
window.createYardPlayer = function createYardPlayer(T) {
  const group = (parent, x=0, y=0, z=0) => {
    const node=new T.Group(); node.position.set(x,y,z); parent.add(node); return node;
  };
  const root=new T.Group();
  const lower=group(root);lower.scale.x=.86;
  const cloth=color=>new T.MeshStandardMaterial({color:new T.Color(color).convertSRGBToLinear(),roughness:.8});
  const skin=new T.MeshPhysicalMaterial({color:new T.Color(0xe09464).convertSRGBToLinear(),roughness:.72,clearcoat:.08});
  const innerEar=cloth(0xc37a55), hair=cloth(0x34203e), curl=cloth(0x754184), curlLine=cloth(0x9456a4);
  const teal=cloth(0x155fc4), jade=cloth(0x347fe0), rib=cloth(0x174a98), gold=cloth(0xffc64a);
  const plum=cloth(0x172b52), seam=cloth(0x29416d), sole=cloth(0xffe6bc), white=cloth(0xfff6df), ink=cloth(0x2a2335);
  const eyeWhite=cloth(0xfff8eb), iris=cloth(0x65523b), glint=new T.MeshBasicMaterial({color:0xffffff});
  const unitSphere=new T.SphereGeometry(1,32,24);
  function part(parent,geo,material,x,y,z) {
    const obj=new T.Mesh(geo,material);obj.position.set(x,y,z);obj.castShadow=true;obj.receiveShadow=true;parent.add(obj);return obj;
  }
  function oval(parent,mat,x,y,z,rx,ry,rz) {
    const o=part(parent,unitSphere,mat,x,y,z);o.scale.set(rx,ry,rz);return o;
  }
  function spun(parent,mat,x,y,z,profile,depth=1) {
    const geo=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),36);
    const o=part(parent,geo,mat,x,y,z);o.scale.z=depth;return o;
  }
  function cord(parent,mat,points,r) {
    const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
    return part(parent,new T.TubeGeometry(curve,Math.max(8,points.length*3),r,7,false),mat,0,0,0);
  }
  const upper=group(root);
  for(const s of [-1,1]){
    const leg=group(lower,s*.215,.15,0);leg.rotation.z=s*.07;
    spun(leg,plum,0,0,0,[[.13,0],[.21,.04],[.245,.09],[.22,.14],[.265,.22],[.215,.32],[.225,.49],[.26,.68],[.24,.89],[.17,1.04],[0,1.07]],.96);
    cord(leg,seam,[[s*.21,.19,.04],[s*.21,.47,.03],[s*.25,.73,.02],[s*.21,.92,.01]],.012);
    const foot=group(lower,s*.26,0,.03);foot.rotation.y=s*.14;
    oval(foot,sole,0,.11,.09,.225,.11,.37);
    oval(foot,teal,0,.19,.095,.21,.16,.35);
    oval(foot,jade,0,.225,.21,.188,.105,.215);
    for(let i=0;i<3;i++) cord(foot,white,[[-.13,.295+i*.019,.30-i*.057],[0,.32+i*.019,.31-i*.057],[.13,.29+i*.019,.29-i*.057]],.015);
    oval(foot,gold,s*.217,.19,.07,.017,.024,.115);
  }
  oval(lower,plum,0,1.06,0,.408,.29,.298);
  upper.scale.x=.82;
  spun(upper,teal,0,1.03,0,[[0,0],[.35,.015],[.41,.06],[.435,.18],[.405,.32],[.397,.49],[.45,.66],[.405,.79],[.27,.9],[.145,.94],[0,.94]],.73);
  spun(upper,rib,0,1.04,0,[[.355,0],[.405,.02],[.408,.085],[.39,.1]],.74);
  spun(upper,gold,0,1.44,0,[[.405,0],[.408,.075],[.414,.127]],.75);
  oval(upper,jade,0,1.89,-.065,.315,.18,.285);
  oval(upper,skin,0,2,.014,.18,.22,.16);
  for(const s of [-1,1]){
    const arm=group(upper,s*.405,1.81,0);arm.rotation.z=s*.23;arm.rotation.x=-.1;
    spun(arm,white,0,-.7,0,[[.105,0],[.146,.035],[.15,.11],[.182,.23],[.153,.34],[.181,.46],[.183,.61],[.143,.72],[0,.79]]);
    spun(arm,jade,0,-.37,0,[[.16,0],[.17,.08],[.18,.13]]);
    spun(arm,white,0,-.71,0,[[.099,0],[.142,.02],[.145,.09],[.14,.11]]);
    oval(arm,skin,0,-.78,.018,.121,.155,.112);
    oval(arm,skin,-s*.079,-.765,.093,.057,.086,.055);
    cord(upper,sole,[[s*.12,1.96,.16],[s*.11,1.84,.337],[s*.13,1.69,.384]],.015);
    oval(upper,gold,s*.13,1.685,.384,.019,.032,.018);
  }
  cord(upper,rib,[[-.19,1.30,.30],[-.12,1.355,.326],[.12,1.355,.326],[.19,1.30,.30]],.014);
  const head=group(upper,0,2.49,.015);
  const face=group(head,0,0,.025);
  spun(face,skin,0,0,0,[[0,-.49],[.17,-.48],[.31,-.42],[.43,-.29],[.48,-.10],[.49,.08],[.46,.24],[.38,.37],[.22,.46],[0,.49]],.82);
  for(const s of [-1,1]){
    oval(face,skin,s*.48,-.05,-.005,.112,.14,.08);
    oval(face,innerEar,s*.512,-.053,.06,.053,.084,.02);
    const eye=group(face,s*.184,.026,.394);eye.rotation.y=s*.28;eye.rotation.z=s*.04;
    oval(eye,eyeWhite,0,0,0,.111,.145,.034);
    oval(eye,iris,-.012,-.008,.027,.069,.102,.024);
    oval(eye,ink,-.016,-.006,.049,.04,.074,.012);
    oval(eye,glint,.008,.047,.061,.02,.024,.007);
    cord(head,hair,[[s*.098,.21,.398],[s*.18,.235,.377],[s*.26,.207,.341]],.026);
  }
  oval(face,skin,0,-.10,.425,.058,.075,.066);
  cord(face,cloth(0x9e5146),[[-.13,-.226,.387],[-.052,-.254,.408],[.04,-.251,.408],[.13,-.211,.401]],.016);
  oval(head,hair,0,.25,-.072,.52,.34,.45);
  // Fibonacci spacing gives the curls a rounded, irregular silhouette.
  const curlCount=58, goldenAngle=Math.PI*(3-Math.sqrt(5));
  for(let i=0;i<curlCount;i++){
    const up=.12+.86*(i+.5)/curlCount;
    const ring=Math.sqrt(1-up*up), angle=i*goldenAngle;
    const x=.49*ring*Math.cos(angle), y=.25+.33*up;
    const z=-.072+.435*ring*Math.sin(angle);
    const size=.092+((i*7)%5)*.006;
    const mat=i%4===0?curl:hair;
    const clump=oval(head,mat,x,y,z,size,size*.94,size*.9);
    clump.rotation.z=.18*Math.sin(angle);
    const normal=new T.Vector3(x/(.49*.49),(y-.25)/(.33*.33),(z+.072)/(.435*.435)).normalize();
    if(normal.z>.16){
      const groove=group(head,x,y,z);
      groove.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal);
      const points=[];
      for(let j=0;j<10;j++){
        const t=j/9*Math.PI*3.1, r=.006+.036*j/9;
        points.push(new T.Vector3(Math.cos(t)*r,Math.sin(t)*r,.075));
      }
      part(groove,new T.TubeGeometry(new T.CatmullRomCurve3(points),18,.006,5,false),curlLine,0,0,0);
    }
  }
  for(const s of [-1,1]){
    const cup=oval(upper,cloth(0x7895b4),s*.30,1.91,.24,.115,.135,.11);
    cup.rotation.z=s*.22;
    const pad=oval(upper,cloth(0xa9bfd6),s*.30,1.91,.315,.077,.095,.035);
    pad.rotation.z=s*.22;
  }

  const racket=group(upper,.66,1.03,.13);racket.rotation.z=-.52;racket.rotation.y=-.12;
  spun(racket,ink,0,-.12,0,[[.044,0],[.055,.035],[.05,.37],[.039,.40]]);
  for(let i=0;i<5;i++)spun(racket,sole,0,-.09+i*.055,0,[[.053,0],[.053,.013]]);
  for(const s of [-1,1])cord(racket,gold,[[0,.24,0],[s*.055,.39,0],[s*.19,.52,0]],.024);
  const rim=part(racket,new T.TorusGeometry(.292,.032,12,56),gold,0,.81,0);rim.scale.y=1.35;
  for(let i=-3;i<=3;i++){
    const u=i*.075, len=Math.sqrt(.285**2-u**2);
    cord(racket,white,[[u,.81-len*1.35,0],[u,.81+len*1.35,0]],.006);
    cord(racket,white,[[-len,.81+u*1.35,.007],[len,.81+u*1.35,.007]],.006);
  }
  const sabers=[];
  for(const [side,color] of [[-1,0x55eaff],[1,0xff579d]]){
    const saber=group(upper,side*.66,1.04,.48);saber.rotation.z=side*.43;
    const hilt=part(saber,new T.CylinderGeometry(.036,.05,.22,10),ink,0,-.08,0);
    const bladeMaterial=new T.MeshBasicMaterial({color:new T.Color(color).convertSRGBToLinear(),toneMapped:false});
    part(saber,new T.CylinderGeometry(.028,.06,.82,10),bladeMaterial,0,.39,0);
    const pommel=part(saber,new T.SphereGeometry(.067,12,8),gold,0,-.205,0);
    sabers.push(saber);
  }
  return {root,head,upper,racket,sabers};
};
