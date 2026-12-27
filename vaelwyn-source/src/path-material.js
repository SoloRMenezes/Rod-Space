// Splatmap channels: R dirt occupancy, G cardinal grass-edge bits,
// B diagonal grass-corner bits. Nearest sampling preserves the voxel layout;
// the fragment shader feathers the *actual* neighboring grass boundaries.
export function pathSplat(side,indexes,rows=side){
  const paths=new Set(indexes),pixels=new Uint8Array(side*rows*4);
  const has=(x,z)=>x>=0&&z>=0&&x<side&&z<rows&&paths.has(z*side+x);
  for(const i of paths){
    const x=i%side,z=Math.floor(i/side);
    if(!has(x,z))continue;
    const cardinal=[[0,-1],[1,0],[0,1],[-1,0]];
    const diagonal=[[1,-1],[1,1],[-1,1],[-1,-1]];
    let edges=0,corners=0;
    cardinal.forEach(([dx,dz],k)=>{if(!has(x+dx,z+dz))edges|=1<<k;});
    diagonal.forEach(([dx,dz],k)=>{
      if(!has(x+dx,z+dz)&&has(x+dx,z)&&has(x,z+dz))corners|=1<<k;
    });
    pixels.set([255,edges,corners,255],i*4);
  }
  return pixels;
}

// World-space gradient noise and jittered Voronoi, independent of voxel UVs.
// All expensive detail is evaluated only on the visible dirt mask.
export const pathShaderGLSL=/* glsl */`
  vec2 dirtHash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.xx+q.yz)*q.zy);
  }
  float dirtPerlin(vec2 p){
    vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.0-15.0)+10.0);
    float a=dot(dirtHash(i)*2.0-1.0,f);
    float b=dot(dirtHash(i+vec2(1,0))*2.0-1.0,f-vec2(1,0));
    float c=dot(dirtHash(i+vec2(0,1))*2.0-1.0,f-vec2(0,1));
    float d=dot(dirtHash(i+vec2(1,1))*2.0-1.0,f-vec2(1,1));
    return mix(mix(a,b,u.x),mix(c,d,u.x),u.y)*.5+.5;
  }
  vec2 dirtVoronoi(vec2 p){
    vec2 base=floor(p),f=fract(p);
    float nearest=10.0,seed=0.0;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 cell=vec2(float(x),float(y));
      vec2 rnd=dirtHash(base+cell);
      vec2 d=(cell+rnd-f)*vec2(1.0,1.35);
      float dd=dot(d,d);
      if(dd<nearest){nearest=dd;seed=rnd.x;}
    }
    return vec2(sqrt(nearest),seed);
  }
  float pathBit(float bits,float divisor){return mod(floor(bits/divisor),2.0);}
  float pathCoverage(vec4 splat,vec2 cellUV,vec2 world,float pixelSize){
    vec2 f=fract(cellUV);
    float e=floor(splat.g*255.0+.5),c=floor(splat.b*255.0+.5),d=2.0;
    if(pathBit(e,1.0)>.5)d=min(d,f.y);
    if(pathBit(e,2.0)>.5)d=min(d,1.0-f.x);
    if(pathBit(e,4.0)>.5)d=min(d,1.0-f.y);
    if(pathBit(e,8.0)>.5)d=min(d,f.x);
    if(pathBit(c,1.0)>.5)d=min(d,length(vec2(1.0-f.x,f.y)));
    if(pathBit(c,2.0)>.5)d=min(d,length(vec2(1.0-f.x,1.0-f.y)));
    if(pathBit(c,4.0)>.5)d=min(d,length(vec2(f.x,1.0-f.y)));
    if(pathBit(c,8.0)>.5)d=min(d,length(f));
    if(d>1.5)return splat.r;
    float width=.08+.21*dirtPerlin(world*3.8)+.06*dirtPerlin(world*12.0);
    float aa=clamp(pixelSize*.65,.035,.16);
    return splat.r*smoothstep(width-aa,width+aa,d);
  }
  vec4 pathDirt(vec2 p,float pixelSize){
    float broad=dirtPerlin(p*.72);
    float mid=dirtPerlin(p*3.0+vec2(7.4,2.8));
    float grain=dirtPerlin(p*15.0);
    float detail=1.0-smoothstep(.025,.16,pixelSize);
    float soil=clamp(.65*broad+.35*mid+(grain-.5)*.24*detail,0.0,1.0);
    vec3 dirt=mix(vec3(.32,.185,.07),vec3(.58,.39,.19),soil);
    vec2 peb=dirtVoronoi(p*5.2);
    float size=mix(.14,.29,peb.y);
    float aa=clamp(pixelSize*5.2,.018,.13);
    float stone=(1.0-smoothstep(size-aa,size+aa,peb.x))*step(.42,peb.y)*detail;
    vec3 rock=mix(vec3(.25,.22,.15),vec3(.67,.58,.41),peb.y);
    float ridge=(1.0-smoothstep(0.0,size+.025,peb.x))*stone;
    dirt=mix(dirt,rock,stone*.80);
    float bump=((mid-.5)*.008+(grain-.5)*.004+ridge*.020)*detail;
    return vec4(dirt,bump);
  }
`;

// Both terrain grids share the same world-space material and blending.
export function bindPathMaterial(shader,mask,side,cellSize,positionName,bounds=null){
  const width=bounds?.width??side,rows=bounds?.rows??side,offsetX=bounds?.offsetX??side/2,offsetZ=bounds?.offsetZ??side/2;
  shader.uniforms.pathSplatmap={value:mask};
  if(bounds?.eastMask)shader.uniforms.eastPathSplatmap={value:bounds.eastMask};
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 ${positionName};
    uniform sampler2D pathSplatmap;
    ${bounds?.eastMask?"uniform sampler2D eastPathSplatmap;":""}
    ${pathShaderGLSL}`)
    .replace('#include <map_fragment>',`#include <map_fragment>
      vec2 dirtWorld=${positionName}.xz;
      float dirtPixel=max(length(dFdx(dirtWorld)),length(dFdy(dirtWorld)));
      float dirtHeight=0.0;
      if(diffuseColor.g>diffuseColor.r*1.12 && diffuseColor.g>diffuseColor.b*1.15){
        diffuseColor.rgb=binbunColor(${positionName});
        float snow=smoothstep(${52/2.1},${58/2.1},${positionName}.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.83,.91),snow);
        vec2 pathCell=dirtWorld/${cellSize.toFixed(9)}+vec2(${offsetX.toFixed(1)},${offsetZ.toFixed(1)});
        vec4 splat=${bounds?.eastMask
          ? `(pathCell.x>=${side.toFixed(1)} ? texture2D(eastPathSplatmap,(pathCell-vec2(${side.toFixed(1)},0.0))/${side.toFixed(1)}) : texture2D(pathSplatmap,pathCell/${side.toFixed(1)}))`
          : `texture2D(pathSplatmap,pathCell/vec2(${width.toFixed(1)},${rows.toFixed(1)}))`};
        if(splat.r>.5&&snow<.999){
          float coverage=pathCoverage(splat,pathCell,dirtWorld,dirtPixel)*(1.0-snow);
          if(coverage>.001){
            vec4 dirt=pathDirt(dirtWorld,dirtPixel);
            diffuseColor.rgb=mix(diffuseColor.rgb,dirt.rgb,coverage);
            dirtHeight=dirt.a*coverage;
          }
        }
      }`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      // Small screen-space height derivatives produce physically lit pebbles.
      vec3 dirtDx=dFdx(-vViewPosition),dirtDy=dFdy(-vViewPosition);
      vec3 dirtR1=cross(dirtDy,normal),dirtR2=cross(normal,dirtDx);
      float dirtDet=dot(dirtDx,dirtR1);
      vec3 dirtGrad=sign(dirtDet)*(dFdx(dirtHeight)*dirtR1+dFdy(dirtHeight)*dirtR2);
      if(abs(dirtDet)>.0000001)normal=normalize(abs(dirtDet)*normal-dirtGrad);
    `);
}
