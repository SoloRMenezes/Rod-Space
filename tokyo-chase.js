import {ROAD_PATHS} from './tokyo-district.js?v=20261227-district';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function makeRoadGraph(paths=ROAD_PATHS) {
  const nodes=[],cells=new Map(),cell=16;
  const key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
  function link(a,b){
    if(a===b||nodes[a].links.includes(b))return;
    nodes[a].links.push(b);nodes[b].links.push(a);
  }
  paths.forEach((road,ri)=>{
    const ids=[];
    for(const [x,z] of road.samples){
      const id=nodes.length;nodes.push({x,z,road:ri,links:[]});ids.push(id);
      const gx=Math.floor(x/cell),gz=Math.floor(z/cell);
      for(let i=gx-1;i<=gx+1;i++)for(let j=gz-1;j<=gz+1;j++)
        for(const other of cells.get(i+','+j)||[])
          if(nodes[other].road!==ri && distance(nodes[id],nodes[other])<12)link(id,other);
      const k=key(x,z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(id);
    }
    for(let i=1;i<ids.length;i++)link(ids[i-1],ids[i]);
  });
  return nodes;
}
export function nearestNode(nodes,p){
  let best=-1,score=Infinity;
  for(let i=0;i<nodes.length;i++){
    const d=(nodes[i].x-p.x)**2+(nodes[i].z-p.z)**2;
    if(d<score){score=d;best=i;}
  }
  return best;
}
export function findRoute(nodes,start,goal) {
  if(start<0||goal<0)return [];
  const cost=new Float64Array(nodes.length);cost.fill(Infinity);cost[start]=0;
  const parent=new Int32Array(nodes.length);parent.fill(-1);
  const heap=[];
  function push(item){
    heap.push(item);let i=heap.length-1;
    while(i){const p=(i-1)>>1;if(heap[p][0]<=item[0])break;heap[i]=heap[p];i=p;}heap[i]=item;
  }
  function pop(){
    const first=heap[0],last=heap.pop();if(heap.length){
      let i=0;
      while(i*2+1<heap.length){
        let c=i*2+1;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;
        if(heap[c][0]>=last[0])break;heap[i]=heap[c];i=c;
      }heap[i]=last;
    }return first;
  }
  push([distance(nodes[start],nodes[goal]),start]);
  const closed=new Uint8Array(nodes.length);
  while(heap.length){
    const [,id]=pop();if(closed[id])continue;closed[id]=1;
    if(id===goal){
      const path=[];for(let n=id;n!==-1;n=parent[n])path.push(nodes[n]);return path.reverse();
    }
    for(const next of nodes[id].links){
      const g=cost[id]+distance(nodes[id],nodes[next]);
      if(g>=cost[next])continue;
      cost[next]=g;parent[next]=id;
      push([g+distance(nodes[next],nodes[goal]),next]);
    }
  }
  return [];
}

// Steering and pursuit state are independent of Three.js and rendering.
export function createChase({canDrive,carOverlap,spawnCar,removeCar,moveCar,siren}) {
  const nodes=makeRoadGraph(),cars=[];
  let enabled=false,status='off',heat=0,bust=0,away=0,cooldown=0,elapsed=0,impact=0;
  function clear(){for(const c of cars)removeCar(c.view);cars.length=0;siren(0,0);}
  function setEnabled(on){
    clear();enabled=on;status=on?'pursuit':'off';heat=on?1:0;
    bust=away=elapsed=impact=0;cooldown=0;
  }
  function spawn(p){
    for(let role=0;role<3;role++){
      let best=null,score=Infinity;
      for(const n of nodes){
        const d=distance(n,p);
        if(d<75+role*15||d>155+role*20||!canDrive(n.x,n.z,p.yaw))continue;
        if(cars.some(c=>distance(c,n)<35))continue;
        const behind=(n.x-p.x)*Math.sin(p.yaw)+(n.z-p.z)*Math.cos(p.yaw);
        const value=Math.abs(d-(90+role*24))+Math.max(0,behind)*(role===2?-.15:.8);
        if(value<score){score=value;best=n;}
      }
      if(best)cars.push({x:best.x,z:best.z,yaw:p.yaw,speed:80,role,route:[],index:0,replan:0,
        stuck:0,reverse:0,view:spawnCar(role,best.x,best.z,p.yaw)});
    }
  }
  function update(dt,p){
    if(!enabled)return null;
    elapsed+=dt;impact=Math.max(0,impact-dt);cooldown=Math.max(0,cooldown-dt);
    if(status==='busted'){
      if(cooldown===0){status='escaped';cooldown=8;return 'restart';}
      return null;
    }
    if(status==='escaped'){
      if(cooldown===0&&(Math.abs(p.speed)>2.7||p.drifting||p.hit)){
        status='pursuit';heat=1;elapsed=0;spawn(p);return 'pursuit';
      }
      return null;
    }
    if(!cars.length)spawn(p);
    if(p.hit&&impact===0){heat=Math.min(5,heat+1);impact=1.5;}
    heat=clamp(heat+dt*((Math.abs(p.speed)>3.2 ? .12 : 0)+(p.drifting ? .22 : 0)),1,5);
    let nearest=Infinity,close=0;
    for(const c of cars){
      c.replan-=dt;
      if(c.replan<=0 || !c.route.length){
        const stopped=Math.abs(p.speed)<.65;
        const ahead=stopped?0:c.role===2?85:35,side=stopped?(c.role-1)*3:c.role===0?0:c.role===1?22:-16;
        const target={x:p.x+Math.sin(p.yaw)*ahead+Math.cos(p.yaw)*side,
          z:p.z+Math.cos(p.yaw)*ahead-Math.sin(p.yaw)*side};
        c.route=findRoute(nodes,nearestNode(nodes,c),nearestNode(nodes,target));
        c.index=0;c.replan=.8+c.role*.23;
      }
      while(c.index<c.route.length-1 && distance(c,c.route[c.index])<16)c.index++;
      const target=c.route[Math.min(c.index+2,c.route.length-1)]||p;
      const desired=Math.atan2(target.x-c.x,target.z-c.z);
      const turn=angleDelta(c.yaw,desired);
      c.yaw+=clamp(turn,-2.8*dt,2.8*dt);
      const cruise=clamp(Math.abs(p.speed)*120*.87+70+heat*8,90,430);
      const playerDistance=distance(c,p);
      const braking=Math.abs(p.speed)<.65 ? clamp((playerDistance-9)/20,0,1) : 1;
      const targetSpeed=cruise*(1-.64*Math.min(1,Math.abs(turn)/1.5))*braking;
      c.speed+=clamp(targetSpeed-c.speed,-200*dt,100*dt);
      if(c.reverse>0){c.reverse-=dt;c.yaw+=1.8*dt;c.speed=45;}
      const nx=c.x+Math.sin(c.yaw)*c.speed*dt,nz=c.z+Math.cos(c.yaw)*c.speed*dt;
      if(canDrive(nx,nz,c.yaw) && !cars.some(other=>other!==c&&Math.hypot(other.x-nx,other.z-nz)<5)){c.x=nx;c.z=nz;c.stuck=0;}
      else {c.stuck+=dt;c.yaw+=2.5*dt;c.replan=0;if(c.stuck>.6){c.reverse=.6;c.stuck=0;}}
      moveCar(c.view,c.x,c.z,c.yaw,elapsed,c.role);
      const d=distance(c,p);nearest=Math.min(nearest,d);if(d<15)close++;
    }
    if(close>=2&&Math.abs(p.speed)<.65)bust+=dt;else bust=Math.max(0,bust-dt*1.5);
    if(nearest>230&&elapsed>5)away+=dt;else away=0;
    siren(nearest,elapsed);
    if(bust>=3){clear();status='busted';heat=0;cooldown=4;return 'busted';}
    if(away>=12){clear();status='escaped';heat=0;cooldown=8;return 'escaped';}
    return null;
  }
  function collision(x,z,yaw){
    for(const c of cars){
      const shape={type:'circle',x:c.x,z:c.z,radius:2};
      if(carOverlap && carOverlap(shape,x,z,yaw))return shape;
    }
    return null;
  }
  return {setEnabled,update,collision,silence:()=>siren(0,0),get state(){return {enabled,status,heat,bust,away,cars:cars.length};}};
}
