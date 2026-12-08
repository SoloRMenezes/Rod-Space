(function(root){
  'use strict';
  const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const len=a=>Math.hypot(a[0],a[1],a[2]);
  const scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
  function captureMomentum(velocity,radial,maxSpeed=72){
    const speed=len(velocity)||0;
    const radialLength=len(radial)||1;
    const normal=scale(radial,1/radialLength);
    let tangent=sub(velocity,scale(normal,dot(velocity,normal)));
    let tangentLength=len(tangent);
    if(tangentLength<1e-5){
      const axis=Math.abs(normal[1])<0.9?[0,1,0]:[1,0,0];
      tangent=[axis[1]*normal[2]-axis[2]*normal[1],axis[2]*normal[0]-axis[0]*normal[2],axis[0]*normal[1]-axis[1]*normal[0]];
      tangentLength=len(tangent)||1;
    }
    return scale(tangent,Math.min(speed,maxSpeed)/tangentLength);
  }
  function step(input,dt,config={}){
    const anchor=input.anchor;
    const length=Math.max(1,input.length),maxSpeed=config.maxSpeed??72;
    const gravity=config.gravity??-24;
    const count=Math.max(1,Math.ceil(Math.max(0,dt)/(1/240)));
    const h=dt/count;
    let p=input.position.slice(),v=input.velocity.slice(),taut=false;
    for(let i=0;i<count;i++){
      let offset=sub(p,anchor),radius=len(offset);
      let radial=scale(offset,1/(radius||1));
      v=add(v,[0,gravity,0],h);
      const tangent=sub(v,scale(radial,dot(v,radial)));
      const tangentSpeed=len(tangent);
      if(tangentSpeed>1e-5&&input.pump){
        v=add(v,scale(tangent,1/tangentSpeed),(config.pumpAcceleration??7)*input.pump*h);
      }
      if(input.steer&&len(input.steer)>1e-5){
        const steer=sub(input.steer,scale(radial,dot(input.steer,radial)));
        const steerSpeed=len(steer);
        if(steerSpeed>1e-5)v=add(v,scale(steer,1/steerSpeed),(config.steerAcceleration??4.8)*h);
      }
      const speed=len(v);
      if(speed>maxSpeed)v=scale(v,maxSpeed/speed);
      p=add(p,v,h);
      offset=sub(p,anchor);radius=len(offset);
      if(radius>length){
        taut=true;
        radial=scale(offset,1/radius);
        p=add(anchor,radial,length);
        const outward=dot(v,radial);
        if(outward>0)v=sub(v,scale(radial,outward));
      }
    }
    const age=input.age+dt;
    let phase=input.phase;
    const oldVy=input.velocity[1];
    if(phase==='entry'&&age>=0.18)phase='descent';
    else if(phase==='descent'&&oldVy<0&&v[1]>=0)phase='ascent';
    else if(phase==='ascent'&&v[1]<-0.4)phase='descent';
    return {position:p,velocity:v,phase,age,taut,speed:len(v)};
  }
  root.WebWeaversSwing=Object.freeze({step,captureMomentum});
})(typeof window!=='undefined'?window:globalThis);
