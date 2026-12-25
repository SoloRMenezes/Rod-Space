// The saved village and the outer world share the same cell coordinates.
export function joinTerrainPaths(grid,innerPaths,outerPaths){
  const half=grid/2,inner=new Set(innerPaths),world=new Set();
  for(const key of outerPaths){
    const [x,z]=key.split(',').map(Number);
    if(x < -half||x >= half||z < -half||z >= half)world.add(key);
  }
  for(const index of inner){
    const x=index%grid-half,z=Math.floor(index/grid)-half;
    world.add(x+','+z);
  }
  // Connect each saved exit to the nearest continuation outside the village.
  const exits=[];
  for(let i=0;i<grid;i++)for(const [x,z] of [[i-half,-half],[i-half,half-1],[-half,i-half],[half-1,i-half]]){
    if(inner.has((z+half)*grid+x+half))exits.push([x,z]);
  }
  for(const [x,z] of exits){
    let best=null,dist=Infinity;
    for(let dz=-12;dz<=12;dz++)for(let dx=-12;dx<=12;dx++){
      const a=x+dx,b=z+dz;
      if(a>=-half&&a<half&&b>=-half&&b<half)continue;
      if(!outerPaths.has(a+','+b))continue;
      const d=dx*dx+dz*dz;
      if(d<dist){dist=d;best=[a,b];}
    }
    if(!best)continue;
    const startX=x===-half?x-1:x===half-1?x+1:x;
    const startZ=z===-half?z-1:z===half-1?z+1:z;
    const steps=Math.max(1,Math.abs(best[0]-startX),Math.abs(best[1]-startZ));
    for(let t=0;t<=steps;t++){
      const a=Math.round(startX+(best[0]-startX)*t/steps),b=Math.round(startZ+(best[1]-startZ)*t/steps);
      world.add(a+','+b);
    }
  }
  return world;
}
export function localPathIndexes(grid,world){
  const half=grid/2,indexes=[];
  for(let z=-half;z<half;z++)for(let x=-half;x<half;x++)
    if(world.has(x+','+z))indexes.push((z+half)*grid+x+half);
  return indexes;
}
