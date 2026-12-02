import * as T from './vendor/three.js';

// A fixed pool of short surface ribbons makes a trail behind fast aircraft
// without increasing the cost of shading the entire ocean.
export function wakeBands(scene,time,field,surfaceGLSL){
 const capacity=216,life=2.65;
 const source=new T.PlaneGeometry(2,2,2,12);
 const geometry=new T.InstancedBufferGeometry().copy(source);
 geometry.instanceCount=0;
 const marks=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
 const heading=new T.InstancedBufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('mark',marks);geometry.setAttribute('heading',heading);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time,...field},
  vertexShader:`uniform float time;attribute vec4 mark;attribute vec2 heading;
   varying vec2 coordinate;varying vec2 worldXZ;varying float fade,force;
   ${surfaceGLSL}
   void main(){
    float age=time-mark.z;force=mark.w;
    if(force<=0.||age<0.||age>${life}){gl_Position=vec4(2.,2.,2.,1.);return;}
    coordinate=position.xy;
    vec2 side=vec2(heading.y,-heading.x);
    worldXZ=mark.xy+heading*(5.+position.x*7.)+side*position.y*(14.+age*4.6);
    float sideDistance=abs(position.y);
    float crest=(sideDistance-.54)/.16,ridge=exp(-crest*crest);
    float y=seaHeight(worldXZ)+impactField(worldXZ).x+.33+ridge*force*.27;
    fade=(1.-smoothstep(.42,${life},age))*force;
    gl_Position=projectionMatrix*viewMatrix*vec4(worldXZ.x,y,worldXZ.y,1.);
   }`,
  fragmentShader:`uniform float time,surfaceLight;varying vec2 coordinate,worldXZ;varying float fade,force;
   float grain(vec2 p){return .5+.29*sin(p.x+sin(p.y*1.3))*sin(p.y)+.21*cos(p.y*2.3+p.x*.67);}
   void main(){
    float across=abs(coordinate.y),longitudinal=1.-smoothstep(.36,1.,abs(coordinate.x));
    float breakup=grain(worldXZ*.61+vec2(time*1.6,-time*.56));
    float fine=grain(worldXZ*1.8);
    float edge=across-(breakup-.5)*.19;
    float inner=(edge-.53)/.105,outer=(edge-.75)/.059;
    float primary=exp(-inner*inner),secondary=exp(-outer*outer)*.58;
    float lather=(primary+secondary)*smoothstep(.12,.73,breakup*.79+fine*.21);
    float wash=(1.-smoothstep(.19,.78,edge))*(.13+.22*breakup);
    float alpha=clamp(fade*longitudinal*(lather*1.65+wash)*1.58,0.,.86);
    if(alpha<.012)discard;
    vec3 tint=mix(vec3(.32,.59,.65),vec3(.88,.98,.96),clamp(lather*1.7,0.,1.));
    gl_FragColor=vec4(tint,alpha*surfaceLight);
    #include <colorspace_fragment>
   }`});
 const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=7.35;mesh.visible=false;scene.add(mesh);
 let cursor=0,end=0,dirty=false;
 return {
  add(e,force,clock){
   const i=cursor++%capacity;marks.setXYZW(i,e.x,e.z,clock,force);heading.setXY(i,e.dx,e.dz);
   geometry.instanceCount=Math.min(capacity,cursor);end=clock+life;dirty=true
  },
  update(clock){
   mesh.visible=clock<end;
   if(dirty){marks.needsUpdate=true;heading.needsUpdate=true;dirty=false}
  },
  reset(){cursor=0;end=0;geometry.instanceCount=0;mesh.visible=false}
 }
}
