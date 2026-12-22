import { DefaultLoadingManager } from 'three';

export function createLoadingScreen() {
  const screen=document.getElementById('asset-loading');
  const label=document.getElementById('asset-loading-count');
  const bar=document.getElementById('asset-loading-bar');
  const progress=document.getElementById('asset-loading-progress');
  const status=document.getElementById('asset-loading-status');
  const retry=document.getElementById('asset-loading-retry');
  let started=0,finished=0,active=true;
  const manager=DefaultLoadingManager;
  const start=manager.itemStart, end=manager.itemEnd;
  function update() {
    label.textContent=finished+' / '+started;
    progress.setAttribute('aria-valuemax',String(Math.max(1,started)));
    progress.setAttribute('aria-valuenow',String(finished));
    bar.style.width=(started?finished/started*100:0)+'%';
  }
  manager.itemStart=function(url) {
    if(active){started++;update();}
    return start.call(this,url);
  };
  manager.itemEnd=function(url) {
    if(active){finished++;update();}
    return end.call(this,url);
  };
  function detach() {
    active=false;
    manager.itemStart=start;
    manager.itemEnd=end;
  }
  retry.addEventListener('click',()=>location.reload());
  return {
    complete() {
      detach();
      screen.hidden=true;
    },
    fail() {
      detach();
      status.textContent='Could not load the valley.';
      retry.hidden=false;
    }
  };
}
