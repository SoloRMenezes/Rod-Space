// RoV-style exploration squares. The finite Mini map uses smaller cells.
export function createMapExploration({extent,grid=96,storage,key='vaelwyn-mini-map-explored-v1',previousExtent=null}){
  const cells=new Set(),cell=extent*2/grid;
  const valid=(x,z)=>x>=0&&z>=0&&x<grid&&z<grid;
  try{
    const saved=JSON.parse(storage?.getItem(key)||'[]');
    if(Array.isArray(saved))for(const n of saved)if(Number.isInteger(n)&&n>=0&&n<grid*grid)cells.add(n);
  }catch{}
  // Preserve explored areas when the world map grows.
  if(previousExtent && !storage?.getItem(key)){
    try{
      const old=JSON.parse(storage?.getItem('vaelwyn-mini-map-explored-v1')||'[]');
      for(const n of old)if(Number.isInteger(n)&&n>=0&&n<96*96){
        const x=(n%96+.5)*previousExtent*2/96-previousExtent;
        const z=(Math.floor(n/96)+.5)*previousExtent*2/96-previousExtent;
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
