import * as THREE from 'three';

const variants=new WeakMap();
export function retinueAppearance(root,role){
 const swatch=role==='mage'?[.125,.25,.5,.75]:[.875,1,.25,.5];
 root.traverse(o=>{
  if(!o.isMesh)return;
  const change=m=>{
   let byRole=variants.get(m);
   if(!byRole){byRole=new Map();variants.set(m,byRole);}
   if(byRole.has(role))return byRole.get(role);
   const copy=m.clone();
   if(m.name==='Glow'){
    copy.color?.set(0xffb64c);copy.emissive?.set(0xff9b28);
   }else if(m.map){
    const tint=new THREE.Color(role==='boss'?0x75404a:0x9c3548);
    const previous=m.onBeforeCompile;
    copy.onBeforeCompile=shader=>{
     previous.call(copy,shader);
     shader.uniforms.retinueTint={value:tint};
     shader.fragmentShader='uniform vec3 retinueTint;\n'+shader.fragmentShader;
     const [x0,x1,y0,y1]=swatch.map(n=>n.toFixed(3));
     shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      if(vMapUv.x >= ${x0} && vMapUv.x < ${x1} && vMapUv.y >= ${y0} && vMapUv.y < ${y1}){
       float shade=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722));
       diffuseColor.rgb=retinueTint*clamp(shade/0.16,0.42,1.65);
      }`);
    };
    copy.customProgramCacheKey=()=> 'retinue-cloth-'+role;
   }
   byRole.set(role,copy);return copy;
  };
  o.material=Array.isArray(o.material)?o.material.map(change):change(o.material);
 });
}
