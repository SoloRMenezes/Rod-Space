import * as T from './vendor/three.js';
import {ground} from './geography.mjs';
import {environmentAt,smoothstep} from './environment.mjs';
import {precipitation} from './precipitation.mjs';
import {stormLightning} from './lightning.mjs';
import {waterImpacts,swellGLSL,impactGLSL} from './water-impact.mjs';

function noiseTexture(){
 const size=256,data=new Uint8Array(size*size*4);
 const grids=[4,8,16,32,64,128].map(n=>{const v=new Float32Array(n*n);for(let i=0;i<v.length;i++){let seed=Math.imul(i+n*929,1597334677);seed=Math.imul(seed^(seed>>>16),2246822519);v[i]=(seed>>>0)/4294967296}return {v,n}});
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  let sum=0,amp=.515;for(const {v,n} of grids){let u=x*n/size,w=y*n/size,i=Math.floor(u),j=Math.floor(w);u-=i;w-=j;u=u*u*(3-2*u);w=w*w*(3-2*w);const at=(a,b)=>v[(b%n)*n+(a%n)];
   sum+=amp*((at(i,j)*(1-u)+at(i+1,j)*u)*(1-w)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*w);amp*=.5}
  const offset=(y*size+x)*4;data.fill(Math.round(sum*252),offset,offset+3);data[offset+3]=255
 }
 const tex=new T.DataTexture(data,size,size);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex
}
// A tile of isotropic 3D noise keeps cloud detail continuous when looking
// along the deck or crossing it. The CPU samples the same texels for local fog.
function cloudVolume(){
 const size=64, data=new Uint8Array(size**3);
 let seed=34173;
 const octaves=[4,8,16,32].map(n=>{
  const grid=new Float32Array(n**3);
  for(let i=0;i<grid.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;grid[i]=seed/4294967296}
  return {grid,n};
 });
 const lerp=(a,b,t)=>a+(b-a)*t;
 function sample(grid,n,x,y,z,smooth){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),mask=n-1;
  let u=x-i,v=y-j,w=z-k;
  if(smooth){u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w)}
  const at=(a,b,c)=>grid[((c&mask)*n+(b&mask))*n+(a&mask)];
  const layer=c=>lerp(lerp(at(i,j,c),at(i+1,j,c),u),lerp(at(i,j+1,c),at(i+1,j+1,c),u),v);
  return lerp(layer(k),layer(k+1),w);
 }
 for(let z=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  let value=0,weight=8/15;
  for(const {grid,n} of octaves){const f=n/size;value+=weight*sample(grid,n,(x+.5)*f,(y+.5)*f,(z+.5)*f,true);weight*=.5}
  data[(z*size+y)*size+x]=Math.round(255*value);
 }
 const texture=new T.Data3DTexture(data,size,size,size);texture.format=T.RedFormat;
 texture.wrapS=texture.wrapT=texture.wrapR=T.RepeatWrapping;
 texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;
 return {texture,at:(x,y,z)=>sample(data,size,x*size-.5,y*size-.5,z*size-.5,false)/255};
}
// Periodic wind spectrum. Its slopes form a mipmapped normal map, so
// sub-pixel wavelets average out over the flight horizon.
function windWaves(){
 const n=256,mask=n-1,cos=new Float32Array(n),modes=[],used=new Set(),data=new Uint8Array(n*n*4);
 for(let i=0;i<n;i++)cos[i]=Math.cos(i*Math.PI*2/n);
 let seed=5181;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 while(modes.length<47){
  const magnitude=2+32*rand()**1.4,angle=.30+(rand()-.5)*2.5;
  const x=Math.round(magnitude*Math.cos(angle)),z=Math.round(magnitude*Math.sin(angle)),key=x+','+z;
  if(used.has(key))continue;used.add(key);
  const amplitude=(.7+.5*rand())/(1+magnitude*.055),length=Math.hypot(x,z);
  modes.push({x,z,sx:x/length*amplitude,sz:z/length*amplitude,phase:Math.floor(rand()*n)})
 }
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){
  let sx=0,sz=0;
  for(const m of modes){const c=cos[(m.x*x+m.z*z+m.phase)&mask];sx+=m.sx*c;sz+=m.sz*c}
  const i=(z*n+x)*4;
  data[i]=Math.max(0,Math.min(255,Math.round(128+sx*15)));data[i+1]=Math.max(0,Math.min(255,Math.round(128+sz*15)));data[i+3]=255
 }
 const map=new T.DataTexture(data,n,n);map.wrapS=map.wrapT=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;return map
}
// Sea breeze opens a gap in the deck upriver; it stays in world coordinates.
const cloudOpening=`float coastalBreak(vec2 world){
 vec2 d=(world-vec2(-1610.,-2950.))/vec2(1500.,2070.);
 return 1.-smoothstep(.33,1.16,dot(d,d)+.075*sin(world.x*.002)*sin(world.y*.0028));
}`;
// Project the same drifting cloud cover onto sea, landscape and airframes.
const cloudShadowGLSL=cloudOpening+`
float capeSunTransmission(sampler2D weatherMap,vec3 p,vec3 sun,float clock,float cover){
 vec2 projected=p.xz+sun.xz*max(0.,1480.-p.y)/max(.14,sun.y);
 vec2 uv=(projected+clock*vec2(4.,.7))/8300.;
 float mass=texture2D(weatherMap,uv).r*.78+texture2D(weatherMap,uv*2.7+.23).r*.22;
 mass-=.29*(1.-cover)*coastalBreak(projected);
 float shadow=smoothstep(.35,.56,mass+cover*.16);
 return 1.-shadow*.72*(1.-smoothstep(1530.,2000.,p.y));
}`;
export const elevationGLSL=`
uniform sampler2D capeHeight;
float groundHeight(vec2 p){
 vec2 packedHeight=texture2D(capeHeight,p/20000.+.5).gb;
 return dot(packedHeight,vec2(65280.,255.))*(1664./65535.)-48.;
}`;
const coastalAirGLSL=`
vec3 coastalAirTint(vec3 base,vec3 viewRay,vec3 sun,vec3 sunColor,float directLight,float golden){
 float alignment=max(dot(viewRay,sun),0.);
 float veil=directLight*(1.-smoothstep(.03,.46,abs(viewRay.y)));
 vec3 cool=base*vec3(.71,.91,1.10);
 vec3 forward=base*vec3(1.02,.98,.90)+sunColor*(.13+.19*golden);
 return mix(base,mix(cool,forward,pow(alignment,4.)),veil);
}
float coastalExtinction(float metres,float cameraHeight,float targetHeight,float density,float clearLight){
 // Low-altitude maritime haze builds along the ray; the near coast stays legible.
 float lowAir=exp(-max(0.,cameraHeight+targetHeight)*.00052);
 float column=max(0.,metres-140.)*density;
 return 1.-exp(-column*column-column*lowAir*clearLight*.48);
}`;
const skyLighting=`
uniform vec3 sunDirection,flashDirection,solarTint;uniform float directSun;
uniform float daylight,goldenHour,cloudCover,haze,opticMode,opticGain,moonless,nightLight,stormStrength,flash;
${coastalAirGLSL}
float flashLight(vec3 direction){
 return flash*(.22+.78*pow(max(dot(direction,flashDirection),0.),6.));
}
vec3 atmosphereColor(vec3 d){
 float rise=smoothstep(-.04,.82,d.y),sunSide=max(dot(d,sunDirection),0.);
 vec3 night=mix(vec3(.028,.043,.073),vec3(.007,.012,.031),rise);
 vec3 day=mix(vec3(.65,.73,.75),vec3(.105,.29,.54),rise);
 vec3 color=mix(night,day,daylight);
 vec3 overcast=mix(vec3(.026,.036,.052),vec3(.35,.43,.50),daylight);
 color=mix(color,overcast,(.72*cloudCover+.22*haze)*(1.-.19*rise));
 float sunward=pow(sunSide,4.);
 vec3 warmHaze=mix(vec3(.34,.45,.58),vec3(1.04,.49,.19),sunward);
 vec3 dusk=mix(warmHaze,vec3(.13,.135,.27),smoothstep(.0,.63,rise));
 color=mix(color,dusk,goldenHour*(.68+.21*sunward));
 color=mix(color,color*vec3(.63,.67,.75),stormStrength*.67);
 return color*nightLight+vec3(.44,.55,.74)*flashLight(d)*.38;
}
vec3 thermalShade(float heat){return vec3(mix(.024+.81*heat,.83-.76*heat,step(3.5,opticMode)));}
vec3 visionColor(vec3 color){
 float luminance=dot(color,vec3(.2126,.7152,.0722));
 if(opticMode<.5)return color;
 if(opticMode<1.5){
  float signal=pow(clamp(luminance*(1.12+opticGain*.54)+.009+.008*moonless,0.,1.),.69);
  return mix(color,vec3(.24,1.,.52)*signal,.91);
 }
 if(opticMode<2.5)return vec3(.035+.34*pow(luminance,.75));
 return thermalShade(.055+.24*pow(luminance,.66));
}
vec3 highlightRollOff(vec3 color){
 float peak=max(color.r,max(color.g,color.b));
 if(peak<=.78)return color;
 float mapped=.78+.22*(1.-exp(-(peak-.78)*2.8));
 return color*(mapped/peak);
}
`;

export function atmosphere(scene,solarTint){
 const noise=noiseTexture(),volume=cloudVolume(),u={
  solarTint:{value:solarTint},directSun:{value:0},cloudMap:{value:volume.texture},localMist:{value:0},
  noiseMap:{value:noise},time:{value:0},worldTime:{value:0},sunDirection:{value:new T.Vector3()},
  daylight:{value:1},goldenHour:{value:0},cloudCover:{value:0},haze:{value:0},opticMode:{value:0},opticGain:{value:0},moonless:{value:0},nightLight:{value:1},
  windStrength:{value:0},rainStrength:{value:0},stormStrength:{value:0},seaEnergy:{value:0},seaClock:{value:0},
  fogTint:{value:new T.Color()},fogDensity:{value:0},flash:{value:0},flashDirection:{value:new T.Vector3()},surfaceLight:{value:1},
  diving:{value:new T.Vector4()},underwater:{value:0},
 };
 const raining=precipitation(scene),lightning=stormLightning(scene,u.flashDirection.value);
 const sky=new T.Mesh(new T.SphereGeometry(20000,32,16),new T.ShaderMaterial({
  uniforms:u,side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D noiseMap;uniform highp sampler3D cloudMap;uniform float worldTime,underwater,localMist;uniform vec3 fogTint;varying vec3 ray;
  ${cloudOpening}
  ${skyLighting}
  float cloud(vec3 p){
   float height=(p.y-(1080.-360.*stormStrength))/(970.+500.*stormStrength);
   vec2 uv=(p.xz+vec2(worldTime*4.,worldTime*.7))/8300.;
   float mass=textureLod(noiseMap,uv,0.).r-.29*(1.-cloudCover)*coastalBreak(p.xz);
   vec3 coord=(p+vec3(worldTime*4.,0.,worldTime*.7))/vec3(2800.,1850.,2800.);
   float billow=textureLod(cloudMap,coord,0.).r;
   float coverage=mass*.54+billow*.46+cloudCover*.17;
   height+=(mass-.49)*.31;
   float envelope=smoothstep(0.,.20,height)*(1.-smoothstep(.59,1.,height));
   return smoothstep(.45,.69,coverage+.18*(envelope-1.))*envelope;

  }
  void main(){vec3 d=normalize(ray),sun=sunDirection;float glow=max(dot(d,sun),0.);
   vec3 air=atmosphereColor(d),c=air;
   float sunlight=smoothstep(-.035,.10,sun.y)*(1.-.83*cloudCover);
   c+=vec3(.29,.20,.092)*sunlight*pow(glow,13.)+vec3(.15,.11,.068)*sunlight*pow(glow,280.);
   float glare=pow(glow,36.)*.51+pow(glow,245.)*.75+pow(glow,1750.)*.83;
   c+=vec3(1.,.51,.21)*goldenHour*glare;
   float disc=smoothstep(.999953,.999979,glow)*sunlight;
   c=mix(c,vec3(1.85,1.54,1.15),disc);
   float darkness=(1.-daylight)*(1.-smoothstep(.18,.81,cloudCover))*smoothstep(.0,.20,d.y);
   if(darkness>.002){
    vec2 grid=d.xz/(1.+d.y)*210.,cell=floor(grid);
    float star=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
    c+=vec3(.48,.56,.74)*smoothstep(.983,1.,star)*(1.-smoothstep(.03,.23,length(fract(grid)-.5)))*darkness*nightLight;
    float moon=max(dot(d,-sun),0.);
    c+=vec3(.38,.46,.61)*darkness*(1.-moonless)*(.6*smoothstep(.999920,.999962,moon)+.085*pow(moon,54.));
   }
   // High broken cloud streaks have a world position, so they slide past the lower deck on a fast crossing.
   if(abs(d.y)>.025){
    float t=(3280.-cameraPosition.y)/d.y;
    if(t>0.&&t<16500.){
     vec2 loc=cameraPosition.xz+d.xz*t+worldTime*vec2(7.,1.4);
     vec2 uv=mat2(.91,.42,-.42,.91)*loc/vec2(4100.,1450.);
     float mass=texture2D(noiseMap,uv).r;
     float strands=texture2D(noiseMap,uv*vec2(1.7,3.8)+mass*.16).r;
     float density=smoothstep(.48,.69,.65*mass+.35*strands+.055*cloudCover);
     float fade=smoothstep(100.,520.,t)*(1.-smoothstep(8000.,16500.,t))*smoothstep(.025,.12,abs(d.y));
     vec3 ice=mix(vec3(.029,.044,.070)*nightLight,vec3(.84,.88,.92)*mix(vec3(1.),vec3(1.,.79,.67),goldenHour),daylight);
     c=mix(c,ice,density*fade*(.35+.19*cloudCover));
    }
   }
   float dy=abs(d.y)<.002?(d.y<0.?-.002:.002):d.y;
   float n=(1080.-360.*stormStrength-cameraPosition.y)/dy,f=(2050.+140.*stormStrength-cameraPosition.y)/dy;
   float start=max(0.,min(n,f)),end=min(17000.,max(n,f));
   if(end>start){
    const int samples=20;
    float span=end-start;
    float jitter=.34*(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5);
    vec3 sum=vec3(0.);float trans=1.;
    for(int i=0;i<samples;i++){
     float lo=float(i)/float(samples),hi=float(i+1)/float(samples);
     // A short first interval resolves nearby clouds without view-dependent jitter.
     lo=lo*(.20+.80*lo);hi=hi*(.20+.80*hi);
     float stepSize=(hi-lo)*span,t=start+mix(lo,hi,.5+jitter)*span;
     vec3 p=cameraPosition+d*t;
     float den=cloud(p);if(den>.015){float shade=cloud(p+sun*185.);
      float underside=1.-smoothstep(1130.-360.*stormStrength,1840.,p.y);
      vec3 ink=mix(vec3(1.,.955,.86),vec3(.24,.31,.40),min(.96,shade*.78+underside*.21+.16*cloudCover));
      ink=mix(vec3(.022,.032,.051)*nightLight,ink,daylight*(1.-.27*cloudCover));
      ink=mix(ink,ink*vec3(.53,.55,.66),stormStrength);
      vec3 cloudEdge=vec3(.93,.61,.41)*(1.-shade*.88);
      ink=mix(ink,ink*.68+cloudEdge*.43,goldenHour*(.65+.35*glow));
      ink+=vec3(.65,.39,.21)*goldenHour*pow(glow,12.)*(1.-shade);
      ink+=vec3(.71,.80,1.)*flashLight(d)*(.2+.33*den);
      ink=mix(ink,air,smoothstep(2300.,15000.,t)*.78);
      float alpha=(1.-exp(-den*stepSize*.0023))*(1.-smoothstep(10500.,17800.,distance(p,cameraPosition)));
      sum+=trans*alpha*ink;trans*=1.-alpha;if(trans<.025)break;}
    }c=c*trans+sum;
   }
   float horizon=(1.-smoothstep(.0,.18,d.y))*mix(.80,1.,max(cloudCover,clamp(haze,0.,1.)));
   vec3 tint=fogTint;
   if(opticMode<.5)tint=coastalAirTint(tint,d,sunDirection,solarTint,directSun,goldenHour);
   c=mix(visionColor(c),tint,1.-(1.-horizon*(1.-.45*sunlight*pow(glow,95.)))*(1.-.49*localMist));
   if(underwater>.5)c=mix(c*vec3(.26,.65,.73),vec3(.021,.116,.14),.65);
   gl_FragColor=vec4(highlightRollOff(c),1.);
   #include <colorspace_fragment>
  }`
 }));sky.renderOrder=6;sky.frustumCulled=false;scene.add(sky);
 // Reuse the shoreline map's free channels for a 16-bit terrain height field.
 const n=384,depth=new Uint8Array(n*n*4);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const h=ground((i+.5)/n*20000-10000,(j+.5)/n*20000-10000),k=(i+j*n)*4;
  const packed=Math.round(65535*Math.max(0,Math.min(1,(h+48)/1664)));
  depth[k]=Math.round(255*Math.max(0,Math.min(1,-h/32)));
  depth[k+1]=packed>>8;depth[k+2]=packed&255;depth[k+3]=255;
 }
 const depths=new T.DataTexture(depth,n,n);depths.minFilter=depths.magFilter=T.LinearFilter;depths.needsUpdate=true;
 // A dense patch under the aircraft blends continuously into a coarse horizon grid.
 const seaGrid=new T.PlaneGeometry(2,2,144,144).rotateX(-Math.PI/2),coordinates=seaGrid.attributes.position;
 function spread(t){return t*135+t*t*t*5200+t**7*17800}
 for(let i=0;i<coordinates.count;i++)coordinates.setXYZ(i,spread(coordinates.getX(i)),0,spread(coordinates.getZ(i)));
 const impacts=waterImpacts(scene,u.time,u);
 const water=new T.Mesh(seaGrid,new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  uniforms:{...u,...impacts.uniforms,depths:{value:depths},windMap:{value:windWaves()}},
  vertexShader:`varying vec3 wp;
   ${swellGLSL}
   ${impactGLSL}
   void main(){wp=(modelMatrix*vec4(position,1.)).xyz;float farSea=1.-smoothstep(1300.,3700.,distance(wp.xz,cameraPosition.xz));
    wp.y=farSea*seaHeight(wp.xz)+impactField(wp.xz).x;
    gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
   }`,
  fragmentShader:`uniform float worldTime,windStrength,rainStrength,fogDensity,underwater;uniform vec3 fogTint;uniform vec4 diving;
   uniform sampler2D depths,noiseMap,windMap;varying vec3 wp;
   ${cloudShadowGLSL}
   ${skyLighting}
   ${swellGLSL}
   ${impactGLSL}
   float sunGlint(vec3 normal,vec3 eye,vec3 sun,float width){
    vec3 halfVector=normalize(eye+sun);
    float nv=max(.028,dot(normal,eye)),nl=max(0.,dot(normal,sun)),nh=max(0.,dot(normal,halfVector));
    float a2=width*width,shape=nh*nh*(a2-1.)+1.;
    float lobe=a2/(3.14159*shape*shape);
    float visibility=.5/max(.024,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
    float reflectance=.024+.976*pow(1.-clamp(dot(eye,halfVector),0.,1.),5.);
    return min(12.,lobe*visibility*reflectance*nl);
   }
   void main(){vec2 p=wp.xz;vec3 eye=normalize(cameraPosition-wp),sun=sunDirection;float dist=distance(cameraPosition,wp);
    float time=worldTime;
    float deep=texture2D(depths,p/20000.+.5).r;
    float nearView=1.-smoothstep(160.,2000.,dist),close=1.-smoothstep(60.,560.,dist);
    float swell=texture2D(noiseMap,p*.00064+time*vec2(-.00045,.00029)).r;
    vec2 flow=vec2(texture2D(noiseMap,p*.0029+vec2(-time*.0032,0.)).r,texture2D(noiseMap,p.yx*.0042+vec2(0.,time*.0025)).r)-.5;
    mat2 crossing=mat2(.81,.59,-.59,.81),shortSet=mat2(.88,-.48,.48,.88);
    vec2 longWave=texture2D(windMap,p*.0014+flow*.057-time*vec2(.0015,.0007)).rg*2.-1.;
    vec2 mediumWave=(texture2D(windMap,crossing*p*.0103-longWave*.031-time*vec2(.006,-.001)).rg*2.-1.)*crossing;
    vec2 capillary=(texture2D(windMap,shortSet*p*.036+mediumWave*.045-time*vec2(.012,.009)).rg*2.-1.)*shortSet;
    float wind=(.56+.65*smoothstep(.25,.75,swell))*(.64+.83*windStrength);
    vec4 field=impactField(p);
    vec2 slope=seaSlope(p)*(.15+.42*nearView)+wind*(longWave*.20+mediumWave*(.07+.15*nearView)+capillary*.13*close)+field.yz;
    vec3 norm=normalize(vec3(-slope.x,1.,-slope.y)),ray=reflect(-eye,norm);
    float fres=.026+.974*pow(1.-max(.01,dot(norm,eye)),5.);
    vec3 sky=atmosphereColor(ray);
    vec2 cloudLookup=(p+ray.xz*(1490./max(.14,ray.y))+vec2(worldTime*4.,worldTime*.7))/8300.;
    float reflectedCloud=smoothstep(.44,.63,texture2D(noiseMap,cloudLookup).r-.35*(1.-cloudCover)*coastalBreak(cloudLookup*8300.)+cloudCover*.23-.08);
    sky=mix(sky,mix(vec3(.021,.032,.048),vec3(.91,.91,.85),daylight)*(1.-.28*cloudCover),reflectedCloud*.65*smoothstep(.005,.29,ray.y));
    float sunSide=max(dot(ray,sun),0.);
    sky+=vec3(.34,.23,.12)*pow(sunSide,15.)*smoothstep(-.03,.21,sun.y)*(1.-cloudCover*.71);
    vec3 ocean=mix(vec3(.075,.32,.27),vec3(.012,.103,.141),smoothstep(.02,.82,deep));
    float caustic=1.-smoothstep(.01,.14,abs(mediumWave.x+capillary.y));
    ocean+=vec3(.06,.12,.075)*(1.-deep)*caustic*close;
    float shoal=(1.-smoothstep(.10,.74,deep))*smoothstep(0.,.12,deep);
    ocean=mix(ocean,vec3(.055,.37,.31),shoal*(.45+.22*swell));
    ocean*=.18+.82*daylight;
    float transmission=capeSunTransmission(noiseMap,wp,sun,worldTime,cloudCover);
    float sunThroughCloud=transmission*directSun;
    // Resolved wave slopes break the path into facets. At distance integrate the unresolved wavelets.
    float footprint=clamp(length(fwidth(p))*.065,0.,1.);
    float width=.038+.043*windStrength+.048*footprint+.025*stormStrength;
    float glint=sunGlint(norm,eye,sun,width);
    float broad=sunGlint(normalize(vec3(-longWave.x*wind*.14,1.,-longWave.y*wind*.14)),eye,sun,.115+.075*windStrength);
    float facet=smoothstep(-.40,.42,mediumWave.x+.52*capillary.y);
    float glitter=mix(glint*(.70+.57*facet),broad,.10+.59*footprint);
    vec3 bright=mix(solarTint,vec3(1.,.95,.83),smoothstep(.65,4.,glitter)*.48);
    vec3 waterBody=ocean*mix(.68,1.,transmission);
    float skyWeight=.045+.77*fres;
    vec3 color=mix(waterBody,sky,skyWeight)+bright*glitter*4.4*sunThroughCloud;
    color+=vec3(.34,.44,.68)*flashLight(ray)*(.26+fres*.43);
    if(rainStrength>.05&&dist<440.){
     vec2 cell=floor(p*.79);
     float drop=texture2D(noiseMap,cell*.041).r;
     float age=fract(worldTime*1.75+drop*7.);
     float ring=length(fract(p*.79+vec2(drop*.13,-drop*.19))-.5);
     float ripple=(1.-smoothstep(.012,.042,abs(ring-age*.47)))*(1.-age);
     color+=vec3(.17,.22,.24)*ripple*rainStrength*(1.-smoothstep(90.,440.,dist));
    }
    float surfZone=smoothstep(.004,.045,deep)*(1.-smoothstep(.16,.42,deep));
    float surfPatch=texture2D(noiseMap,p*.007+flow*.035+vec2(time*.0009,0.)).r;
    float crest=.5+.5*cos(deep*59.+time*1.6+flow.x*11.+surfPatch*5.);
    float shore=surfZone*smoothstep(.52,.90,crest)*smoothstep(.29,.64,surfPatch+flow.y*.42);
    shore+=.39*(1.-smoothstep(.005,.09,deep));
    float caps=smoothstep(.51,.94,swell)*smoothstep(.42,.88+stormStrength,seaHeight(p))*(.08+.20*windStrength+.23*stormStrength)*nearView;
    // Short, wind-aligned breaking crests remain attached to the water as the camera passes.
    float breakers=smoothstep(.18,.59,longWave.x+.33*mediumWave.y)*smoothstep(.47,.65,swell+.19*flow.x);
    float resolved=1.-smoothstep(.8,4.,length(fwidth(p)));
    caps+=breakers*(.21+.46*windStrength)*nearView*resolved;
    float foamCells=texture2D(noiseMap,p*.067+flow*.08+vec2(time*.004,-time*.006)).r;
    float foam=clamp((shore+caps+field.a)*(smoothstep(.32,.64,foamCells)*.76+.24),0.,.98);
    color=mix(color,mix(vec3(.05,.084,.11),vec3(.80,.92,.87),daylight),foam);
    float fogAmount=coastalExtinction(dist,cameraPosition.y,wp.y,fogDensity,opticMode<.5?directSun:0.);
    float waveShade=clamp(.21+.32*fres+.35*foam,0.,1.);
    color=opticMode>2.5?thermalShade(.16+.17*waveShade+.13*(1.-deep)):
     visionColor(color*nightLight+vec3(.05,.07,.09)*flash);
    vec3 tint=fogTint;
    if(opticMode<.5)tint=coastalAirTint(tint,-eye,sun,solarTint,directSun,goldenHour);
    color=mix(color,tint,fogAmount);
    float opacity=min(1.,mix(.43,.98,deep)+fres*.17+foam*.35);
    opacity*=1.-smoothstep(13500.,19500.,dist);
    if(underwater>.5){
     vec3 ripples=mix(vec3(.012,.115,.145),vec3(.16,.42,.49),clamp(.24+swell*.52+glint*.018,0.,1.));
     color=mix(ripples,fogTint,1.-exp(-dist*.012));opacity=.86;
    }else if(diving.w>.01){
     float through=(1.-smoothstep(8.,29.,length(p-diving.xz)))*diving.w;
     opacity=mix(opacity,.54,through);
    }
    gl_FragColor=vec4(highlightRollOff(color),opacity);
    #include <colorspace_fragment>
   }`
 }));water.renderOrder=7;water.frustumCulled=false;scene.add(water);
 const dayFog=new T.Color(),nightFog=new T.Color().setRGB(.027,.046,.079),sunsetFog=new T.Color().setRGB(.66,.38,.28);
 const visionFog=new T.Color();
 function update(position,clock,seconds,weather=environmentAt(seconds),optic=null,diveView=null){
  sky.position.copy(position);water.position.set(Math.round(position.x/8)*8,0,Math.round(position.z/8)*8);
  const {sun,daylight,goldenHour,clouds,fog,rain,wind,storm,moonless=0,nightLight=1}=weather;
  const opticCode=optic?.type==='lowlight'?1:optic?.type==='infrared'?2:optic?.type==='thermal'?(optic.palette==='black'?4:3):0;
  const enhancement=1-(optic?.tolerance??0)*.39, groundMist=fog*(1-smoothstep(200,1370,position.y));
  const lightningPower=lightning(position,weather.lightning);
  const stormBase=1080-360*storm, stormDepth=970+500*storm;
  u.time.value=clock;u.worldTime.value=seconds;impacts.update(clock);
  u.seaClock.value=seconds;
  u.underwater.value=diveView&&position.y<-.3?1:0;
  if(diveView)u.diving.value.set(diveView.x,diveView.y,diveView.z,smoothstep(.35,-2.5,diveView.y));
  else u.diving.value.w=0;
  u.sunDirection.value.set(sun.x,sun.y,sun.z);
  u.directSun.value=weather.direct;u.daylight.value=daylight;u.goldenHour.value=goldenHour;u.cloudCover.value=clouds;u.haze.value=groundMist;
  u.opticMode.value=opticCode;u.opticGain.value=optic?.gain??0;u.moonless.value=moonless;u.windStrength.value=wind;u.stormStrength.value=storm;
  u.nightLight.value=nightLight;
  u.surfaceLight.value=opticCode===1||opticCode>=3?1:Math.min(1,nightLight+lightningPower);
  u.seaEnergy.value=.09*wind+storm*(.77+.30*wind);u.rainStrength.value=rain;u.flash.value=lightningPower;
  dayFog.setRGB(.58-.30*clouds,.70-.33*clouds,.76-.31*clouds);
  const tint=u.fogTint.value.copy(nightFog).lerp(dayFog,daylight).lerp(sunsetFog,goldenHour*.31).multiplyScalar(nightLight);
  const luminance=tint.r*.2126+tint.g*.7152+tint.b*.0722;
  tint.multiplyScalar(1-.32*storm).add(visionFog.setRGB(.12,.15,.21).multiplyScalar(lightningPower));
  if(opticCode===1){
   const green=Math.min(1,luminance*(1.12+u.opticGain.value*.54)+.009+.008*moonless)**.69;
   tint.lerp(visionFog.setRGB(.24*green,green,.52*green),.91);
  }else if(opticCode>1){
   const heat=.055+.24*luminance**.66;
   const value=opticCode===4?.83-.76*heat:opticCode===3?.024+.81*heat:.035+.34*luminance**.75;
   tint.setRGB(value,value,value);
  }
  if(u.underwater.value)tint.setRGB(.026,.135,.16).multiplyScalar(.48+.52*daylight);
  scene.background.copy(tint);scene.fog.color.copy(tint);
  raining(position,seconds,weather,optic);
  let mist=0;
  if(position.y>stormBase&&position.y<stormBase+stormDepth){const uvx=(position.x+seconds*4)/8300,uvz=(position.z+seconds*.7)/8300;
   const grid=noise.image.data;
   function sample(x,z){
    const u=x*256-.5,v=z*256-.5,i=Math.floor(u),j=Math.floor(v),fx=u-i,fz=v-j;
    const at=(a,b)=>grid[((b&255)*256+(a&255))*4]/255;
    return (at(i,j)*(1-fx)+at(i+1,j)*fx)*(1-fz)+(at(i,j+1)*(1-fx)+at(i+1,j+1)*fx)*fz;
   }
   const d=((position.x+1610)/1500)**2+((position.z+2950)/2070)**2+.075*Math.sin(position.x*.002)*Math.sin(position.z*.0028);
   const mass=sample(uvx,uvz)-.29*(1-clouds)*(1-smoothstep(.33,1.16,d));
   const billow=volume.at(uvx*8300/2800,position.y/1850,uvz*8300/2800);
   const h=(position.y-stormBase)/stormDepth+(mass-.49)*.31,envelope=smoothstep(0,.20,h)*(1-smoothstep(.59,1,h));
   mist=smoothstep(.45,.69,mass*.54+billow*.46+clouds*.17+.18*(envelope-1))*envelope;
  }
  u.localMist.value=mist;
  const density=.000079+enhancement*(goldenHour*.000059+clouds*.000036+rain*.00019+groundMist*.00084+mist*.00029+storm*.00015);
  scene.fog.density=u.underwater.value?Math.max(.009,density):density;
  u.fogDensity.value=scene.fog.density;
  return lightningPower;
 }
 function lightTerrain(material,groundDetail=false){
  material.customProgramCacheKey=()=>groundDetail?'cape-ground-detail':'cape-cloud-shadow';
  material.onBeforeCompile=shader=>{
   shader.uniforms.capeCloudNoise=u.noiseMap;shader.uniforms.capeTime=u.worldTime;
   shader.uniforms.capeSun=u.sunDirection;shader.uniforms.capeCloudCover=u.cloudCover;
   shader.uniforms.capeOptic=u.opticMode;shader.uniforms.capeGolden=u.goldenHour;
   shader.uniforms.capeHeight={value:depths};shader.uniforms.capeAirTint=u.fogTint;
   shader.uniforms.capeDirect=u.directSun;shader.uniforms.capeSolarTint=u.solarTint;shader.uniforms.capeAirDensity=u.fogDensity;
   const vary='varying vec3 capeSurface;\n';
   shader.vertexShader='uniform vec3 capeSun;\n'+vary+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    vec4 point=vec4(transformed,1.);
    #ifdef USE_INSTANCING
    point=instanceMatrix*point;
    #endif
    point=modelMatrix*point;capeSurface=point.xyz;`);
   if(groundDetail)shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 land=capeSurface.xz;
    float brush=texture2D(capeCloudNoise,land*.00067).r;
    float fissure=texture2D(capeCloudNoise,(land+vec2(capeSurface.y*1.7,0.))*.0037).r;
    vec3 surface=normalize(cross(dFdx(capeSurface),dFdy(capeSurface)));
    float slope=1.-abs(surface.y);
    float stone=smoothstep(.055,.32,slope+.16*(brush-.5))*smoothstep(12.,120.,capeSurface.y);
    float layers=sin(capeSurface.y*.054+11.*fissure+brush*6.);
    float gullies=texture2D(capeCloudNoise,vec2(land.x+land.y*.45,land.y-land.x*.31)*vec2(.0046,.0015)).r;
    diffuseColor.rgb*=mix(vec3(.73,.80,.69),vec3(1.20,1.14,1.01),smoothstep(.23,.77,brush));
    float grassDetail=texture2D(capeCloudNoise,land*.012+brush*.036).r;
    float nearby=(1.-smoothstep(600.,2500.,distance(capeSurface,cameraPosition)))*smoothstep(1.,11.,capeSurface.y);
    vec3 flecks=mix(vec3(.80,.86,.72),vec3(1.18,1.11,1.035),smoothstep(.24,.76,grassDetail));
    diffuseColor.rgb*=mix(vec3(1.),flecks,nearby*(1.-stone));
    vec3 rock=mix(vec3(.17,.18,.16),vec3(.53,.48,.41),clamp(fissure+.11*layers+.30*(gullies-.5),0.,1.));
    diffuseColor.rgb=mix(diffuseColor.rgb,rock,stone*.86);
    float beach=(1.-smoothstep(.5,8.,capeSurface.y))*smoothstep(-2.,.4,capeSurface.y)*(1.-stone);
    vec3 gravel=mix(vec3(.24,.21,.15),vec3(.47,.40,.26),.65*brush+.35*grassDetail);
    diffuseColor.rgb=mix(diffuseColor.rgb,gravel,beach*.70);`);
   const terrainShadow=groundDetail?`
    float ridgeShadow=0.;
    if(capeSun.y>.005&&capeSun.y<.72){
     vec2 sunward=normalize(capeSun.xz);
     float incline=capeSun.y/max(.1,length(capeSun.xz));
     for(int i=0;i<5;i++){
      float reach=72.*pow(2.33,float(i));
      float rise=groundHeight(capeSurface.xz+sunward*reach)-capeSurface.y-reach*incline;
      ridgeShadow=max(ridgeShadow,smoothstep(5.+reach*.003,17.+reach*.012,rise));
     }
    }`:'float ridgeShadow=0.;';
   shader.fragmentShader='uniform sampler2D capeCloudNoise;uniform float capeTime,capeCloudCover,capeOptic,capeGolden,capeDirect,capeAirDensity;uniform vec3 capeSun,capeAirTint,capeSolarTint;\n'+coastalAirGLSL+cloudShadowGLSL+elevationGLSL+'\n'+vary+shader.fragmentShader.replace('#include <opaque_fragment>',`float cloudShade=1.-capeSunTransmission(capeCloudNoise,capeSurface,capeSun,capeTime,capeCloudCover);
    ${terrainShadow}
    float shadow=max(ridgeShadow*.94,cloudShade);
    outgoingLight-=reflectedLight.directDiffuse*shadow;
    if(capeOptic>2.5){
     float warmth=dot(diffuseColor.rgb,vec3(.29,.57,.14));
     float relief=texture2D(capeCloudNoise,capeSurface.xz*.001).r;
     float heat=clamp(.26+.27*warmth+.19*relief${groundDetail?'-.07*smoothstep(120.,950.,capeSurface.y)':''},.21,.68);
     outgoingLight=vec3(mix(.024+.81*heat,.83-.76*heat,step(3.5,capeOptic)));
    }
    #ifdef USE_FOG
     vec3 toSurface=capeSurface-cameraPosition;
     float metres=length(toSurface);
     vec3 air=capeAirTint;
     if(capeOptic<.5)air=coastalAirTint(air,toSurface/max(metres,1.),capeSun,capeSolarTint,capeDirect,capeGolden);
     float veil=coastalExtinction(metres,cameraPosition.y,capeSurface.y,capeAirDensity,capeOptic<.5?capeDirect:0.);
     outgoingLight=mix(outgoingLight,air,veil);
    #endif
    #include <opaque_fragment>`).replace('#include <fog_fragment>','')
  }
 }
 function lightAircraft(material,glass){
  material.customProgramCacheKey=()=>glass?'cape-aircraft-glass':'cape-aircraft-skin';
  material.onBeforeCompile=shader=>{
   for(const name of ['sunDirection','solarTint','directSun','flashDirection','daylight','goldenHour','cloudCover','haze','opticMode','opticGain','moonless','nightLight','stormStrength','flash','worldTime','noiseMap']){
    shader.uniforms[name]=u[name];
   }
   const varying='varying vec3 shellWorld;\n';
   shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    shellWorld=(modelMatrix*vec4(transformed,1.)).xyz;`);
   shader.fragmentShader=varying+'uniform sampler2D noiseMap;uniform float worldTime;\n'+cloudShadowGLSL+skyLighting+shader.fragmentShader
    .replace('#include <lights_fragment_maps>',`
     vec3 shellNormal=inverseTransformDirection(normal,viewMatrix);
     vec3 eyeRay=normalize(cameraPosition-shellWorld);
     vec3 reflected=reflect(-eyeRay,shellNormal);
     float sunlit=capeSunTransmission(noiseMap,shellWorld,sunDirection,worldTime,cloudCover);
     vec3 air=atmosphereColor(reflected);
     vec3 groundBounce=mix(vec3(.012,.017,.025),vec3(.105,.115,.092),daylight)*nightLight;
     vec3 reflectedSky=mix(groundBounce,air,smoothstep(-.48,.10,reflected.y));
     float lobe=pow(max(0.,dot(reflected,sunDirection)),${glass?'155.':'10.'});
     reflectedSky+=solarTint*lobe*sunlit*directSun*${glass?'4.8':'.85'};
     radiance+=reflectedSky*1.16;
     iblIrradiance+=mix(groundBounce,atmosphereColor(shellNormal),smoothstep(-.25,.78,shellNormal.y))*.58;
     reflectedLight.directDiffuse*=sunlit;reflectedLight.directSpecular*=sunlit;
    `)
    .replace('#include <opaque_fragment>',glass?`
     float rim=pow(1.-clamp(dot(normal,geometryViewDir),0.,1.),2.2);
     diffuseColor.a=.22+.58*rim;
     outgoingLight=mix(outgoingLight,reflectedSky,.30+.50*rim);
     #include <opaque_fragment>`:`
     float grazing=pow(1.-clamp(dot(shellNormal,eyeRay),0.,1.),3.);
     float sunEdge=smoothstep(-.04,.42,dot(shellNormal,sunDirection));
     outgoingLight+=solarTint*(.11*grazing*sunEdge*directSun*sunlit);
     #include <opaque_fragment>`);
  }
 }
 return {update,lightTerrain,lightAircraft,elevation:depths,observeWater:impacts.observe,skimWater:impacts.skim,resetWater:impacts.reset}
}
