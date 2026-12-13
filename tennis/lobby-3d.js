(() => {
  "use strict";
  const T=window.THREE, canvas=document.getElementById("yardWorld");
  if (!T || !canvas) return;
  let renderer;
  try { renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"low-power"}); }
  catch { return; }
  renderer.setClearColor(0,0);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.outputEncoding=T.sRGBEncoding;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(33,1,.1,95);
  scene.fog=new T.FogExp2(new T.Color(0xf6c9e6).convertSRGBToLinear(),.021);
  scene.add(new T.HemisphereLight(0xfff7f4,0xc0adf3,.94));
  const sun=new T.DirectionalLight(0xffe6c6,1.35);
  sun.position.set(-5.4,8.8,6);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.1,far:28});
  sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.018;sun.shadow.bias=-.00015;scene.add(sun);
  const c=n=>new T.Color(n).convertSRGBToLinear();
  const flat=n=>new T.MeshBasicMaterial({color:c(n)});
  const lit=n=>new T.MeshStandardMaterial({color:c(n),roughness:.88});
  const unitSphere=new T.SphereGeometry(1,28,20),unitBox=new T.BoxGeometry(1,1,1);
  function put(g,m,x,y,z,sx,sy,sz,parent=scene){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;}
  const oval=(m,x,y,z,rx,ry,rz)=>put(unitSphere,m,x,y,z,rx,ry,rz);
  const box=(m,x,y,z,w,h,d)=>put(unitBox,m,x,y,z,w,h,d);
  const paint=lit(0xffffff);
  paint.vertexColors=true;
  const pavement=new T.PlaneGeometry(66,66,2,48);
  pavement.rotateX(-Math.PI/2);
  const colors=[],back=c(0xba9ae4),foreground=c(0x7955b5);
  for(let i=0;i<pavement.attributes.position.count;i++){
    const z=pavement.attributes.position.getZ(i);
    const blend=T.MathUtils.clamp((z+7)/16,0,1);
    const color=back.clone().lerp(foreground,blend);
    colors.push(color.r,color.g,color.b);
  }
  pavement.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  const court=new T.Mesh(pavement,paint);court.receiveShadow=true;scene.add(court);
  const horizon=flat(0xd0a6f1),ridge=flat(0xbc94e7);
  for(const [x,z,r,h] of [[-19,-26,24,7],[12,-33,21,5],[28,-27,16,6]])oval(horizon,x,-.4,z,r,h,8);
  oval(ridge,-12,-1.7,-19,20,4.4,6);oval(ridge,14,-1.6,-21,20,4.9,6);
  const distant=flat(0xc0a1e8),distantLight=flat(0xe4c9f3),roof=flat(0xa788d6);
  function clubhouse(x,z){
    box(distant,x,1.6,z,7,3.2,2);
    box(roof,x,3.2,z,7.35,.20,2.2);
    box(distant,x,3.5,z+.12,2,2.2,2);
    const top=put(new T.ConeGeometry(1,1,4),roof,x,5.1,z+.12,1.65,1.17,1.65);top.rotation.y=Math.PI/4;
    oval(distantLight,x,4.1,z+1.15,.42,.42,.05);
    box(roof,x,4.23,z+1.21,.048,.25,.02);
    box(roof,x+.105,4.14,z+1.21,.22,.045,.02).rotation.z=.22;
    box(roof,x,6.05,z,.055,1,.055);box(distant,x+.27,6.36,z,.54,.27,.045);
    for(const i of [-2.7,-1.9,1.9,2.7])box(distantLight,x+i,2.01,z+1.02,.37,.69,.025);
  }
  clubhouse(10,-29);
  const cloud=flat(0xd8eaff);for(const [x,y,z,s] of [[-10,6,-21,1],[9,9,-29,1.5],[1,8.5,-35,1.2]]){
    oval(cloud,x,y,z,2*s,.45*s,.7*s);oval(cloud,x-.36*s,y+.38*s,z,1.03*s,.75*s,.65*s);oval(cloud,x+.65*s,y+.2*s,z,.77*s,.63*s,.61*s);
  }
  const leaves=flat(0x49afb8),frontLeaf=flat(0x379dab),trunk=flat(0x8c65ac);
  for(const [x,z,s] of [[-8.6,-5,1.15],[-4.8,-14,.85],[8.6,-7,1.4],[5.3,-17,.95],[-14,-18,1.8]]){
    box(trunk,x,.9*s,z,.17*s,1.8*s,.19*s);
    oval(leaves,x,2.05*s,z,1.14*s,1.26*s,.94*s);
    oval(frontLeaf,x-.66*s,1.77*s,z+.07,.81*s,.79*s,.8*s);oval(leaves,x+.62*s,1.86*s,z,.94*s,.88*s,.68*s);
  }
  const plum=lit(0x704498),trim=lit(0x925ac2),chalk=flat(0xffeafa);
  for(const x of [1.73,3.43])box(plum,x,.30,-4,.11,.6,.16);
  box(trim,2.6,.59,-4,2.22,.13,.6);box(trim,2.6,.98,-4.24,2.23,.32,.11);
  box(plum,-4.65,1.22,-7,.13,2.44,.15);box(plum,-4.65,2.83,-7,1.72,1.03,.12);box(flat(0xd3a8ee),-4.65,2.83,-6.92,1.53,.85,.07);
  const hoop=put(new T.TorusGeometry(.31,.035,8,36),plum,-4.65,2.5,-6.59,1,1,1);hoop.rotation.x=Math.PI/2;
  for(let i=0;i<10;i++){const a=i*Math.PI/5;box(chalk,-4.65+Math.cos(a)*.265,2.31,-6.59+Math.sin(a)*.265,.015,.33,.015);}
  function marking(pts,mat=chalk){scene.add(new T.Line(new T.BufferGeometry().setFromPoints(pts.map(([x,z])=>new T.Vector3(x,.021,z))),new T.LineBasicMaterial({color:mat.color})));}
  for(let i=0;i<5;i++){const z=.4+i*.48,x=3.0+i*.05;marking([[x,z],[x+.83,z],[x+.83,z+.46],[x,z+.46],[x,z]]);if(i%2)marking([[x+.41,z],[x+.41,z+.46]]);}
  const ring=new T.Group();scene.add(ring);
  const rim=put(new T.TorusGeometry(1,.018,6,104),chalk,0,.017,0,1.13,1.13,1,ring);rim.rotation.x=Math.PI/2;
  const player=window.createYardPlayer(T);scene.add(player.root);player.root.rotation.y=-.12;
  player.sabers.forEach(saber=>saber.visible=false);
  const shade=oval(new T.MeshBasicMaterial({color:0x493569,transparent:true,opacity:.20,depthWrite:false}),.05,.011,.1,.76,.011,.38);
  let frame=0, start=0, oldWidth=0, oldHeight=0;
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  function render(now=0){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const compact=w<650;
    const length=11.2, aspect=w/h;
    if(w!==oldWidth||h!==oldHeight){
      oldWidth=w;oldHeight=h;renderer.setSize(w,h,false);camera.aspect=aspect;camera.updateProjectionMatrix();
    }
    camera.position.set(0,1.47,length);camera.lookAt(0,compact?2.36:2.08,0);
    player.root.position.set(compact ? -.035 : 0,0,0);
    player.root.scale.setScalar(compact ? Math.min(1.06,aspect*2.05) : 1.24);
    shade.position.x=player.root.position.x;
    const groundWidth=2*Math.tan(33*Math.PI/360)*length*aspect;
    ring.position.set(-groundWidth*(compact?.29:.20),0,-.45);
    const phase=Math.min(1,Math.max(0,(now-start)/2100));
    const wave=reduce.matches?0:Math.sin(phase*Math.PI*2)*Math.sin(phase*Math.PI);
    player.head.rotation.y=wave*.11;player.upper.rotation.z=wave*.016;
    renderer.render(scene,camera);
    if(phase<1&&!reduce.matches&&!document.hidden)frame=requestAnimationFrame(render);
  }
  function redraw(){cancelAnimationFrame(frame);frame=requestAnimationFrame(render);}
  function greet(){start=performance.now();redraw();}
  new ResizeObserver(redraw).observe(canvas);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)cancelAnimationFrame(frame);else redraw()});
  window.addEventListener("yard-mode",greet);
  window.addEventListener("yard-game",event=>{
    const rhythm=event.detail==="beat-saber";
    player.racket.visible=!rhythm;
    player.sabers.forEach(saber=>saber.visible=rhythm);
    scene.fog.color.setHex(rhythm?0x233d67:0xf6c9e6).convertSRGBToLinear();
    renderer.setClearColor(rhythm?0x233d67:0, rhythm?.72:0);
    greet();
  });
  reduce.addEventListener("change",redraw);
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();cancelAnimationFrame(frame);canvas.hidden=true;});
  canvas.addEventListener("webglcontextrestored",()=>{canvas.hidden=false;redraw();});
  greet();
})();
