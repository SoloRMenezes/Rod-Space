import * as T from './vendor/three.js';

// Recoil and blast impulses only offset the rendered camera after its base pose is set.
export class CameraImpact {
 constructor(){this.axis=new T.Vector3();this.reset()}
 reset(){this.recoil=0;this.shock=0;this.age=0;this.side=1}
 fire(gun){this.recoil=Math.min(1,this.recoil+(gun?.48:.85))}
 strike(amount,side){if(amount<=0)return;this.shock=Math.min(1,this.shock+amount);this.side=side;this.age=0}
 apply(camera,dt,strength,seated){
  this.age+=dt;
  const kick=this.recoil,shock=this.shock,scale=strength*(seated?.6:1);
  this.recoil*=Math.exp(-dt*21);this.shock*=Math.exp(-dt*10);
  if(this.recoil<.001)this.recoil=0;if(this.shock<.001)this.shock=0;
  if(scale===0||kick+shock===0)return;
  const wave=shock*Math.sin(this.age*43+.55),rock=shock*Math.sin(this.age*33+.9)*this.side;
  this.axis.set(seated?rock*.10:0,kick*.045+wave*.12,kick*.29+shock*.21).multiplyScalar(scale);
  camera.position.add(this.axis.applyQuaternion(camera.quaternion));
  camera.rotateX((-kick*.0048+wave*.013)*scale);if(seated)camera.rotateZ(rock*.010*scale)
 }
}

export function muzzleLight(energy=false){
 const c=document.createElement('canvas');c.width=c.height=96;
 const ctx=c.getContext('2d'),light=ctx.createRadialGradient(48,48,0,48,48,47);
 light.addColorStop(0,'#fffffb');light.addColorStop(.13,energy?'#ffffff':'#fff5be');light.addColorStop(.28,energy?'#ffffffd9':'rgba(255,187,72,.85)');light.addColorStop(.6,energy?'#ffffff36':'rgba(255,116,25,.21)');light.addColorStop(1,'#ffffff00');
 ctx.fillStyle=light;ctx.fillRect(0,0,96,96);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 return new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
}
