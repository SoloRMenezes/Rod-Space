(function(){
  const T=window.THREE;
  if(!T)return;
  function makeCourt(canvas, game){
    const renderer=new T.WebGLRenderer({canvas,antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.outputEncoding=T.sRGBEncoding;
    const scene=new T.Scene();scene.background=new T.Color(0x9aafba);scene.fog=new T.Fog(0x9aafba,55,115);
    const camera=new T.PerspectiveCamera(43,1,.1,180);
    scene.add(new T.HemisphereLight(0xfff8ea,0x59726d,.75));
    const sun=new T.DirectionalLight(0xfff1d8,.95);sun.position.set(-12,23,-9);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-19,right:19,top:21,bottom:-21,near:1,far:65});sun.shadow.bias=-.0003;scene.add(sun);
    const material=c=>new T.MeshStandardMaterial({color:c,roughness:.82});
    function box(parent,w,h,d,x,y,z,c){const m=new T.Mesh(new T.BoxGeometry(w,h,d),typeof c==='object'?c:material(c));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
    function sphere(parent,r,x,y,z,c){const m=new T.Mesh(new T.SphereGeometry(r,16,12),material(c));m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m}
    const outer=material(0x35656a),inner=material(0x316b95);
    box(scene,220,.2,220,0,-.17,0,0x526c58);box(scene,17,.12,34,0,-.07,0,outer);box(scene,10.97,.035,23.77,0,.005,0,inner);
    const white=material(0xf4f3e8);
    function line(x,z,w,d){box(scene,w,.009,d,x,.028,z,white)}
    for(const x of [-5.485,-4.115,4.115,5.485])line(x,0,.055,23.77);
    for(const z of [-11.885,11.885])line(0,z,10.97,.055);
    for(const z of [-6.4,6.4])line(0,z,8.23,.055);line(0,0,.05,12.8);
    for(const z of [-11.72,11.72])line(0,z,.055,.32);
    const net=new T.Group();scene.add(net);
    for(const x of [-5.9,5.9])box(net,.12,1.15,.12,x,.575,0,0xf5f2e7);
    const netmat=material(0x263839);
    for(let i=0;i<=70;i++){let x=-5.85+i*11.7/70;box(net,.012,1.01,.012,x,.52,0,netmat)}
    for(let i=1;i<=9;i++)box(net,11.7,.012,.012,0,i*.108,0,netmat);
    box(net,11.75,.065,.045,0,1.06,0,white);
    for(const side of [-1,1]){
      box(scene,.18,2.4,34,side*9.3,1.2,0,0x284943);
      box(scene,17,.5,1.2,0,.25,side*18,0x4b6058);
      for(let row=0;row<4;row++){box(scene,18,.48,1.12,0,.48+row*.48,side*(19+row*1.1),row%2?0x47635e:0x3c514d)}
      for(const z of [-12,12]){box(scene,.13,7,.13,side*10,3.5,z,0x31443f);box(scene,1.0,.22,.46,side*10,6.95,z,0xf1f0df)}
    }
    function player(color){
      const root=new T.Group();scene.add(root);
      const shorts=0xf0f0e5,skin=0xc99165;
      box(root,.49,.35,.30,0,.88,0,shorts);box(root,.56,.58,.34,0,1.25,0,color);sphere(root,.17,0,1.77,0,skin);box(root,.36,.065,.35,0,1.91,0,shorts);
      const legs=[];for(const x of [-.14,.14]){let leg=new T.Group();leg.position.set(x,.85,0);root.add(leg);box(leg,.14,.59,.14,0,-.3,0,skin);box(leg,.19,.12,.31,0,-.69,-.04,shorts);legs.push(leg)}
      const arm=new T.Group();arm.position.set(.32,1.45,0);root.add(arm);box(arm,.13,.52,.13,.11,-.18,0,skin);
      const racket=new T.Group();racket.position.set(.19,-.46,0);arm.add(racket);
      box(racket,.08,.28,.08,0,-.1,0,0x202a2d);
      const hoop=new T.Mesh(new T.TorusGeometry(.23,.028,8,32),material(0xecebe0));hoop.scale.y=1.28;hoop.position.y=-.49;racket.add(hoop);
      for(let i=-3;i<=3;i++){box(racket,.009,.43,.009,i*.052,-.49,0,0xdedfd6);box(racket,.37,.009,.009,0,-.49+i*.066,0,0xdedfd6)}
      box(root,.12,.48,.12,-.36,1.2,0,skin);
      return{root,arm,legs};
    }
    const people={1:player(0x187e91),2:player(0xc15b3e)};
    const ballMachine=new T.Group();scene.add(ballMachine);ballMachine.position.set(0,0,13.2);
    box(ballMachine,.86,.72,.72,0,.62,0,0xe6bf3d);
    box(ballMachine,1.08,.12,.88,0,.22,0,0x263839);
    for(const x of [-.42,.42]){const wheel=new T.Mesh(new T.CylinderGeometry(.14,.14,.12,16),material(0x263839));wheel.rotation.z=Math.PI/2;wheel.position.set(x,.16,0);wheel.castShadow=true;ballMachine.add(wheel)}
    const launcher=new T.Mesh(new T.CylinderGeometry(.15,.23,.62,16),material(0x193d43));launcher.position.set(0,1.13,-.29);launcher.rotation.x=-Math.PI/2;launcher.castShadow=true;ballMachine.add(launcher);
    sphere(ballMachine,.13,0,1.17,-.55,0xd5ee45);
    const ball=sphere(scene,.105,0,1,0,0xd5ee45);
    let surface='',oldW=0,oldH=0;
    function draw(){
      const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
      if(w!==oldW||h!==oldH){oldW=w;oldH=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
      if(surface!==game.surfaceKey){surface=game.surfaceKey;const s=window.TENNIS_SURFACES[surface];outer.color.set(s.outer);inner.color.set(s.inner);scene.background.set(surface==='neon'?0x141f32:0x9aafba);scene.fog.color.copy(scene.background)}
      const ratio=w/h;const back=ratio<.85?35:28;
      camera.position.set(-game.camX*.4,ratio<.85?20:14,-back);
      camera.lookAt(0,0,ratio<.85?0:1.5);
      people[2].root.visible=game.mode!=="practice";ballMachine.visible=game.mode==="practice";
      for(const slot of [1,2]){const p=game.players[slot],m=people[slot];if(slot===2&&game.mode==="practice")continue;m.root.position.set(-p.x,0,p.y);m.root.rotation.y=slot===1?Math.PI:0;const swing=Math.sin(Math.PI*Math.max(0,p.swingAnim));m.arm.rotation.z=-.65-p.swingDir*swing*1.75;m.arm.rotation.x=swing*.8;m.legs.forEach((l,i)=>l.rotation.x=Math.sin(performance.now()*.012+i*Math.PI)*Math.min(.4,Math.abs(p.vx||0)*.05))}
      ball.position.set(-game.ball.x,Math.max(.105,game.ball.z),game.ball.y);
      renderer.render(scene,camera);
    }
    return draw;
  }
  window.installTennis3D=function(canvas,game){try{return makeCourt(canvas,game)}catch(e){console.warn('3D unavailable; using original renderer',e);return null}}
})();
