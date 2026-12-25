import * as THREE from 'three';

let halo,flameGeometry,flameMaterial;
function prepare(){
 if(halo)return;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,63);
 g.addColorStop(0,'rgba(255,235,175,1)');
 g.addColorStop(.15,'rgba(255,177,70,.7)');
 g.addColorStop(.4,'rgba(255,100,25,.22)');
 g.addColorStop(.75,'rgba(255,70,10,.035)');
 g.addColorStop(1,'rgba(255,65,10,0)');
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 halo=new THREE.CanvasTexture(canvas);halo.colorSpace=THREE.SRGBColorSpace;
 flameGeometry=new THREE.LatheGeometry([
  new THREE.Vector2(.015,0),new THREE.Vector2(.085,.045),new THREE.Vector2(.105,.13),
  new THREE.Vector2(.072,.23),new THREE.Vector2(.038,.32),new THREE.Vector2(0,.42)
 ],10);
 const pos=flameGeometry.attributes.position;
 for(let i=0;i<pos.count;i++)pos.setX(i,pos.getX(i)+Math.pow(pos.getY(i)/.42,2)*.055);
 flameGeometry.computeVertexNormals();
 flameMaterial=new THREE.ShaderMaterial({
  toneMapped:false,
  vertexShader:`
   varying vec3 vNormal; varying vec3 vView;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.0);
    vNormal=normalMatrix*normal;vView=-p.xyz;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec3 vNormal; varying vec3 vView;
   void main(){
    float core=pow(max(dot(normalize(vNormal),normalize(vView)),0.0),0.7);
    vec3 color=mix(vec3(1.0,0.22,0.025),vec3(1.0,0.92,0.57),core);
    gl_FragColor=vec4(color,1.0);
    #include <colorspace_fragment>
   }`
 });
}
export function createTorchLighting(parent,lights){
 prepare();
 const torches=[],pool=[];
 const haloMaterial=new THREE.SpriteMaterial({map:halo,transparent:true,opacity:.48,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
 function flame(x,y,z,nx=0,nz=0){
  const root=new THREE.Group();root.position.set(x,y,z);parent.add(root);
  const fire=new THREE.Mesh(flameGeometry,flameMaterial);root.add(fire);
  const glow=new THREE.Sprite(haloMaterial);glow.position.y=.17;glow.scale.set(1.7,1.7,1);root.add(glow);
  torches.push({root,phase:(x*3+z*7)%20,position:new THREE.Vector3(x+nx*.3,y+.18,z+nz*.3)});
 }
 for(let i=0;i<4;i++){const light=new THREE.PointLight(0xffa354,0,9,2);lights.add(light);pool.push(light);}
 const ranked=[];
 function update(position,time){
  ranked.length=0;
  for(const torch of torches){
   const distance=torch.position.distanceToSquared(position);
   if(distance<225)ranked.push({torch,distance});
  }
  ranked.sort((a,b)=>a.distance-b.distance);
  for(let i=0;i<pool.length;i++){
   const l=pool[i],entry=ranked[i],t=entry?.torch;
   if(!t){l.intensity=0;continue;}
   const flicker=.94+.04*Math.sin(time*8+t.phase)+.02*Math.sin(time*17+t.phase*2);
   const fade=1-THREE.MathUtils.smoothstep(Math.sqrt(entry.distance),12,15);
   l.position.copy(t.position);l.intensity=9*flicker*fade;
   t.root.scale.y=.94+.07*Math.sin(time*9+t.phase);
  }
 }
 return {flame,update};
}
