import {DefaultLoadingManager,ImageLoader,Cache} from 'three';

export function createLoadingScreen() {
  const screen=document.getElementById('asset-loading');
  const label=document.getElementById('asset-loading-count');
  const bar=document.getElementById('asset-loading-bar');
  const progress=document.getElementById('asset-loading-progress');
  const status=document.getElementById('asset-loading-status');
  const retry=document.getElementById('asset-loading-retry');
  const game=document.getElementById('game'),menu=document.getElementById('menu');
  let started=0,finished=0,pending=0,active=true,paint=0;
  const errors=[],waiters=[];
  const manager=DefaultLoadingManager;
  const start=manager.itemStart,end=manager.itemEnd,error=manager.itemError;
  const imageLoad=ImageLoader.prototype.load;
  Cache.enabled=true;
  function update(){
    if(paint)return;
    paint=requestAnimationFrame(()=>{
    paint=0;if(!active)return;
    label.textContent=finished+' / '+started;
    progress.setAttribute('aria-valuemax',String(Math.max(1,started)));
    progress.setAttribute('aria-valuenow',String(finished));
    bar.style.width=(started?finished/started*100:0)+'%';
    });
  }
  manager.itemStart=function(url){
    if(active){started++;pending++;update();}
    return start.call(this,url);
  };
  manager.itemEnd=function(url){
    if(active){finished++;pending--;update();if(!pending)for(const resolve of waiters.splice(0))resolve();}
    return end.call(this,url);
  };
  manager.itemError=function(url){
    if(active)errors.push(url);
    return error.call(this,url);
  };
  // ImageLoader normally reports completion before the browser decodes pixels.
  ImageLoader.prototype.load=function(url,onLoad,onProgress,onError){
    return imageLoad.call(this,url,image=>{
      if(!active||!image.decode){onLoad?.(image);return;}
      const token='decode:'+url;
      manager.itemStart(token);
      image.decode().then(()=>onLoad?.(image)).catch(e=>{
        manager.itemError(token);onError?.(e);
      }).finally(()=>manager.itemEnd(token));
    },onProgress,onError);
  };
  function detach(){
    active=false;if(paint)cancelAnimationFrame(paint);manager.itemStart=start;manager.itemEnd=end;manager.itemError=error;
    ImageLoader.prototype.load=imageLoad;
  }
  retry.addEventListener('click',()=>location.reload());
  return {
    async complete(){
      while(pending)await new Promise(resolve=>waiters.push(resolve));
      await document.fonts.ready;
      if(errors.length)throw Error('Asset loading failed: '+errors[0]);
      detach();
      menu.hidden=false;game.inert=false;screen.hidden=true;
    },
    fail(){
      detach();game.inert=true;menu.hidden=true;
      status.textContent='Could not load the valley.';retry.hidden=false;
    }
  };
}
