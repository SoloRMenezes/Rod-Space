// RoV-style exploration squares. The finite Mini map uses smaller cells.
export function createMapExploration({extent,grid=96,storage,key='vaelwyn-mini-map-explored-v1',previousExtent=null,previousGrid=96,previousKey='vaelwyn-mini-map-explored-v1'}){
  const cells=new Set(),cell=extent*2/grid;
  const valid=(x,z)=>x>=0&&z>=0&&x<grid&&z<grid;
  try{
    const saved=JSON.parse(storage?.getItem(key)||'[]');
    if(Array.isArray(saved))for(const n of saved)if(Number.isInteger(n)&&n>=0&&n<grid*grid)cells.add(n);
  }catch{}
  // Preserve explored areas when the world map grows.
  if(previousExtent && !storage?.getItem(key)){
    try{
      let old=JSON.parse(storage?.getItem(previousKey)||'[]'),oldExtent=previousExtent,oldGrid=previousGrid;
      if(!old.length&&previousKey!=='vaelwyn-mini-map-explored-v1'){
        old=JSON.parse(storage?.getItem('vaelwyn-mini-map-explored-v1')||'[]');oldExtent=775;oldGrid=96;
      }
      for(const n of old)if(Number.isInteger(n)&&n>=0&&n<oldGrid*oldGrid){
        const x=(n%oldGrid+.5)*oldExtent*2/oldGrid-oldExtent;
        const z=(Math.floor(n/oldGrid)+.5)*oldExtent*2/oldGrid-oldExtent;
        const a=Math.floor((x+extent)/cell),b=Math.floor((z+extent)/cell);
        if(valid(a,b))cells.add(b*grid+a);
      }
      if(cells.size)storage?.setItem(key,JSON.stringify([...cells]));
    }catch{}
  }
  const coords=(x,z)=>[Math.floor((x+extent)/cell),Math.floor((z+extent)/cell)];
  function known(x,z){const [a,b]=coords(x,z);return valid(a,b)&&cells.has(b*grid+a);}
  function touch(x,z,radius=2){
    const [a,b]=coords(x,z);let changed=false;
    for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){
      const i=a+dx,j=b+dz,k=j*grid+i;
      if(valid(i,j)&&!cells.has(k)){cells.add(k);changed=true;}
    }
    if(changed)try{storage?.setItem(key,JSON.stringify([...cells]));}catch{}
    return changed;
  }
  return {known,touch,cells,grid,extent,cell};
}
