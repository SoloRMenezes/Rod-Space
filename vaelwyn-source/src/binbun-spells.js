import * as THREE from 'three';

// Three.js port of Binbun's CC0 Flame FX core/particle shaders and
// Magic Projectiles javelin scene. Original source and license are in game-assets/binbun-spells.
const base=import.meta.env?.BASE_URL??'./';
export function createBinbunSpells(loadTexture=null){
  const loader=new THREE.TextureLoader();
  const load=loadTexture??(url=>loader.load(url));
  const noise=load(base+'game-assets/binbun-spells/fire-noise.png');
  const cells=load(base+'game-assets/binbun-spells/cell-noise.png');
  for(const t of [noise,cells]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.NoColorSpace;}
  const clock={value:0};
  const plane=new THREE.PlaneGeometry(1,1);
  const head=new THREE.SphereGeometry(1,12,10);
  const trail=new THREE.CylinderGeometry(.15,.05,2.6,12,1,true);
  const core=new THREE.SphereGeometry(1,10,8);
  const shared=new Set([plane,head,trail,core]);
  // Binbun's flame particles face the camera. Their positions occupy a 3D volume.
  const billboardVertex=`
    varying vec2 vUv;
    void main(){
      vUv=uv;
      vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);
      vec2 size=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
      mv.xy+=position.xy*size;
      gl_Position=projectionMatrix*mv;
    }`;
  const flameFragment=`
    uniform sampler2D noiseMap;
    uniform float time;
    uniform float fade;
    uniform float particle;
    varying vec2 vUv;
    void main(){
      float mask=max(1.-length(vUv*2.-1.),0.);
      float n=texture2D(noiseMap,vUv+vec2(0.,time)).r;
      float value=mix((mask*4.-(1.-n))/4., n*mask+pow(mask,4.),particle);
      value-=1.-fade;
      float alpha=smoothstep(.2,.279,value);
      vec3 color=mix(vec3(1.,.075,.008),vec3(1.,.73,.23),smoothstep(.2,.75,value));
      gl_FragColor=vec4(color*2.0,alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  function flameMaterial(particle){return new THREE.ShaderMaterial({
    uniforms:{noiseMap:{value:noise},time:clock,fade:{value:1},particle:{value:particle}},
    vertexShader:billboardVertex,fragmentShader:flameFragment,
    transparent:true,depthWrite:false,blending:THREE.NormalBlending
  });}
  const flameCore=flameMaterial(0),flameParticle=flameMaterial(1);
  // The javelin uses the original sphere, open cylinder and inner sphere arrangement.
  const projectileVertex=`
    varying vec2 vUv;
    void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  const projectileFragment=`
    uniform sampler2D cellMap;
    uniform float time;
    uniform vec3 primary;
    uniform vec3 secondary;
    uniform float patterned;
    varying vec2 vUv;
    void main(){
      float mask=texture2D(cellMap,vUv*vec2(2.,1.)+vec2(-.1,-2.)*time).r;
      float colorMask=pow(smoothstep(.25,.75,mask),3.);
      vec3 color=mix(secondary,primary,mix(1.,colorMask,patterned));
      float alpha=mix(1.,pow(mask,3.),patterned);
      gl_FragColor=vec4(color*2.,alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  function projectileMaterial(primary,secondary,patterned){return new THREE.ShaderMaterial({
    uniforms:{cellMap:{value:cells},time:clock,primary:{value:new THREE.Color(primary)},
      secondary:{value:new THREE.Color(secondary)},patterned:{value:patterned}},
    vertexShader:projectileVertex,fragmentShader:projectileFragment,
    transparent:!!patterned,depthWrite:!patterned,side:THREE.DoubleSide
  });}
  const iceHead=projectileMaterial(0xe4faff,0x68c9ff,0);
  const iceTrail=projectileMaterial(0xc8f7ff,0x4ca6f5,1);
  const fireHead=projectileMaterial(0xffedb5,0xff721d,0);
  const fireTrail=projectileMaterial(0xffe6a1,0xff671a,1);
  const materials=new Set([flameCore,flameParticle,iceHead,iceTrail,fireHead,fireTrail]);
  function javelin(fire=false){
    const group=new THREE.Group(),h=fire?fireHead:iceHead,tr=fire?fireTrail:iceTrail;
    const nose=new THREE.Mesh(head,h);nose.scale.set(.17,1.5,.17);nose.position.y=1.2;
    const tail=new THREE.Mesh(trail,tr);tail.position.y=0;
    const inner=new THREE.Mesh(core,h);inner.scale.set(.1,.6,.1);inner.position.y=.367;
    group.add(nose,tail,inner);return group;
  }
  function fireball(){
    const group=new THREE.Group(),body=javelin(true);
    body.scale.set(1.7,.3,1.7);group.add(body);
    const flames=new THREE.Group();group.add(flames);
    const center=new THREE.Mesh(plane,flameCore);center.scale.set(1.15,1.15,1);flames.add(center);
    for(let i=0;i<12;i++){
      const p=new THREE.Mesh(plane,flameParticle);p.userData.phase=i/12;flames.add(p);
    }
    group.userData.flames=flames;return group;
  }
  function animate(group,age){
    // Time is supplied once per frame by tick.
    const flames=group.userData.flames;if(!flames)return;
    for(let i=1;i<flames.children.length;i++){
      const p=flames.children[i],t=(age*1.8+p.userData.phase)%1;
      const a=i*2.39996,r=.34*(1-t);
      p.position.set(Math.cos(a)*r,t*.85,Math.sin(a)*r);
      const s=.45*(1-t)+.04;p.scale.set(s,s,1);
    }
  }
  function impact(fire){
    const g=new THREE.Group();
    if(fire){
      const f=fireball();f.scale.setScalar(1.6);g.add(f);
      g.userData.flames=f.userData.flames;
    }else{
      for(let i=0;i<9;i++){
        const shard=javelin();const a=i*2.39996;
        shard.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(Math.cos(a),.35+(i%3)*.3,Math.sin(a)).normalize());
        shard.scale.setScalar(.18+(i%3)*.045);shard.position.set(Math.cos(a)*.35,.1,Math.sin(a)*.35);g.add(shard);
      }
    }
    return g;
  }
  function release(group){
    group.removeFromParent();
    group.traverse(o=>{if(o.geometry&&!shared.has(o.geometry))o.geometry.dispose();
      if(o.material&&!materials.has(o.material))o.material.dispose();});
  }
  return {javelin,fireball,animate,impact,release,tick(dt){clock.value+=dt;},
    dispose(){for(const t of [noise,cells])t.dispose();for(const m of materials)m.dispose();for(const g of shared)g.dispose();}};
}
