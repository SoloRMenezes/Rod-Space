// Lower only the 3D framebuffer when sustained GPU pressure threatens pacing.
// The DOM HUD remains at native resolution.
export function createResolutionPolicy(){
 let scale=1,elapsed=0,frames=0,total=0,bad=0,good=0;
 function resetWindow(){elapsed=frames=total=0;}
 function sample(frameMs,gpuMs,active=true){
  if(!active||!Number.isFinite(frameMs)||frameMs<=0||frameMs>250){
   resetWindow();bad=good=0;return scale;
  }
  elapsed+=frameMs;total+=frameMs;frames++;
  if(elapsed<1000)return scale;
  const average=total/frames;
  const hasGpu=Number.isFinite(gpuMs)&&gpuMs>0;
  const overloaded=hasGpu?gpuMs>18&&average>17.5:average>22;
  const recovered=average<18.5&&(!hasGpu||gpuMs<13.5);
  bad=overloaded?bad+1:0;good=recovered?good+1:0;
  if(bad>=2){scale=Math.max(.65,Math.round((scale-.1)*100)/100);bad=good=0;}
  else if(good>=5){scale=Math.min(1,Math.round((scale+.05)*100)/100);bad=good=0;}
  resetWindow();return scale;
 }
 return {sample,get scale(){return scale;}};
}

export function createAdaptiveResolution(renderer,baseRatio){
 const policy=createResolutionPolicy(),gl=renderer.getContext();
 let timer,query=null,measuring=false,frames=0,gpuMs=null,gpuAge=Infinity,applied=1;
 renderer.domElement.addEventListener('webglcontextlost',()=>{
  query=null;measuring=false;gpuMs=null;gpuAge=Infinity;timer=undefined;
 });
 renderer.domElement.addEventListener('webglcontextrestored',()=>{
  query=null;measuring=false;gpuMs=null;gpuAge=Infinity;timer=undefined;frames=0;
 });
 function update(frameSeconds,active){
  if(gl.isContextLost())return;
  if(active&&timer&&query&&gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
   if(!gl.getParameter(timer.GPU_DISJOINT_EXT)){
    gpuMs=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;gpuAge=0;
   }else{gpuMs=null;gpuAge=Infinity;}
   gl.deleteQuery(query);query=null;
  }
  gpuAge+=frameSeconds*1000;
  const scale=policy.sample(frameSeconds*1000,gpuAge<2000?gpuMs:null,active);
  if(scale!==applied){
   applied=scale;renderer.setPixelRatio(baseRatio*scale);
  }
  if(!active&&query){gl.deleteQuery(query);query=null;gpuMs=null;gpuAge=Infinity;}
 }
 function begin(active){
  if(!active||gl.isContextLost())return;
  if(timer===undefined)timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')||null;
  if(timer&&!query&&++frames%20===0){
   query=gl.createQuery();if(query){gl.beginQuery(timer.TIME_ELAPSED_EXT,query);measuring=true;}
  }
 }
 function end(){if(measuring){if(!gl.isContextLost())gl.endQuery(timer.TIME_ELAPSED_EXT);measuring=false;}}
 return {update,begin,end};
}
