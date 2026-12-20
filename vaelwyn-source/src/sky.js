import * as THREE from 'three';

// Adapted from Binbun's Godot Skies (CC0).
// https://binbun3d.itch.io/godot-skies
function noiseTexture(seed,stars=false) {
  const size=256,data=new Uint8Array(size*size*4);
  function hash(x,y,n) {
    let v=Math.imul(x+seed,374761393)^Math.imul(y+17,668265263)^Math.imul(n,1274126177);
    v=Math.imul(v^(v>>>13),1274126177);
    return ((v^(v>>>16))>>>0)/4294967295;
  }
  function noise(x,y,n) {
    const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
    const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
    const h=(a,b)=>hash((a+n)%n,(b+n)%n,n);
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(h(ix,iy),h(ix+1,iy),u),
      THREE.MathUtils.lerp(h(ix,iy+1),h(ix+1,iy+1),u),v);
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    let value;
    if(stars)value=hash(x,y,size)>.992 ? .5+hash(y,x,size)*.5 : 0;
    else {
      value=0;let weight=0;
      for(let n=4,a=1;n<=64;n*=2,a*=.5) {
        value+=noise(x/size*n,y/size*n,n)*a;weight+=a;
      }
      value=THREE.MathUtils.clamp((value/weight-.5)*1.8+.5,0,1);
    }
    const i=(y*size+x)*4,c=Math.round(value*255);
    data[i]=data[i+1]=data[i+2]=c;data[i+3]=255;
  }
  const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipMapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

export function createSky() {
  const uniforms={
    top:{value:new THREE.Color()},horizon:{value:new THREE.Color()},
    sunDir:{value:new THREE.Vector3()},altitude:{value:1},time:{value:0},
    cloudA:{value:noiseTexture(41)},cloudB:{value:noiseTexture(137)},stars:{value:noiseTexture(91,true)}
  };
  return new THREE.Mesh(new THREE.SphereGeometry(420,32,20),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,uniforms,
    vertexShader:`
      varying vec3 v;
      void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
    `,
    fragmentShader:`
      uniform vec3 top,horizon,sunDir;
      uniform float altitude,time;
      uniform sampler2D cloudA,cloudB,stars;
      varying vec3 v;
      void main(){
        vec3 ray=normalize(v);
        vec3 col=mix(horizon,top,smoothstep(-0.02,0.65,ray.y));
        float daylight=smoothstep(-0.16,0.22,altitude);
        float night=1.0-smoothstep(-0.25,0.02,altitude);
        float above=smoothstep(0.015,0.22,ray.y);
        vec2 plane=ray.xz/max(ray.y,0.025);
        vec2 wind=vec2(0.0018,0.0007)*time;
        vec2 uv=plane*0.20+wind;
        float h1=pow(clamp((texture2D(cloudA,uv).r-0.42)/0.58,0.0,1.0),1.25);
        float h2=pow(clamp((texture2D(cloudB,uv+vec2(0.31,0.17)-wind*0.5).r-0.38)/0.62,0.0,1.0),1.25);
        h1=texture2D(cloudA,uv+ray.xz*h1*0.08).r;
        float clouds=clamp((h1-0.42)/0.58,0.0,1.0)*mix(0.5,1.0,h2);
        clouds=pow(clouds,0.8)*above;
        float sunset=(1.0-smoothstep(0.05,0.55,abs(altitude)))*daylight;
        vec3 cloudColour=mix(vec3(0.22,0.28,0.40),vec3(0.92,0.94,0.92),daylight);
        cloudColour=mix(cloudColour,vec3(1.0,0.63,0.36),sunset*0.65);
        col=mix(col,cloudColour,clouds*0.85);
        vec2 starUv=vec2(atan(ray.z,ray.x)/6.2831853+0.5,asin(clamp(ray.y,-1.0,1.0))/3.1415927+0.5);
        float star=texture2D(stars,starUv*vec2(4.0,2.0)).r;
        col+=vec3(0.75,0.84,1.0)*star*night*above*(1.0-clouds);
        float d=distance(ray,sunDir);
        float sunDisc=1.0-smoothstep(0.026,0.031,d);
        float sunGlow=exp(-d*12.0)*0.45;
        col+=vec3(1.0,0.74,0.38)*(sunDisc*2.0+sunGlow)*smoothstep(-0.08,0.04,sunDir.y)*(1.0-clouds);
        float md=distance(ray,-sunDir);
        float moonDisc=1.0-smoothstep(0.022,0.026,md);
        col+=vec3(0.65,0.76,1.0)*(moonDisc*1.5+exp(-md*18.0)*0.22)*night*(1.0-clouds);
        gl_FragColor=vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
}
