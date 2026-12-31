import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {HOLLOWMERE_EDGE,HOLLOWMERE_GROUND,hollowmereHeight,hollowmereLake,inHollowmere} from '../src/hollowmere-terrain.js';
import data from '../src/hollowmere-world-data.js';

test('Hollowmere keeps the saved mountain ring and its flat immediate boundary',()=>{
  assert.equal(data.heights.length,170);
  assert.ok(Math.max(...data.heights.flat())*HOLLOWMERE_GROUND>30);
  assert.equal(hollowmereHeight(0,0),HOLLOWMERE_GROUND);
  assert.equal(hollowmereHeight(-210,38),HOLLOWMERE_GROUND);
  assert.equal(hollowmereHeight(HOLLOWMERE_EDGE+1,0),HOLLOWMERE_GROUND);
  assert.equal(inHollowmere(HOLLOWMERE_EDGE+1,0),false);
  assert.equal(hollowmereHeight(hollowmereLake.x,hollowmereLake.z),0);
  assert.ok(data.paths.length>0);
});
test('native terrain kit files ship with the game',()=>{
  for(const name of ['Hill_Cliff_E','Hill_Cliff_B_Side','Hill_Cliff_C_OuterCorner',
    'Hill_Cliff_A_InnerCorner','Hill_Top_E_Center','Hill_Top_B_Side','Hill_Top_D_Side',
    'Hill_Top_C_OuterCorner','Hill_Top_A_InnerCorner','Hill_Top_E_Cap'])
    assert.ok(existsSync(new URL('../public/hollowmere-kit/'+name+'_Color1.glb',import.meta.url)),name);
});

test('saved village transforms and resident routes leave building footprints clear',async()=>{
  const {hollowmereHomes}=await import('../src/hollowmere-village.js');
  const {fitVillageRoutes}=await import('../src/village-npcs.js');
  assert.equal(hollowmereHomes.length,22);
  const routes=fitVillageRoutes();
  assert.equal(routes.length,15);
  for(const {at,to} of routes)for(let i=0;i<=10;i++) {
    const x=at[0]+(to[0]-at[0])*i/10,z=at[1]+(to[1]-at[1])*i/10;
    for(const h of hollowmereHomes)assert.ok(Math.hypot(x-h.x,z-h.z)>=h.radius+.9);
  }
});

test('new homes occupy clear, level ground away from paths and the lake',async()=>{
  const {hollowmereHomes}=await import('../src/hollowmere-village.js');
  const {hollowmereHeight,hollowmerePathCell,hollowmereLake}=await import('../src/hollowmere-terrain.js');
  const {touchesPathCell}=await import('../src/outer-terrain.js');
  for(const home of hollowmereHomes.filter(h=>h.key.startsWith('home'))){
    assert.equal(touchesPathCell(home.x,home.z,home.radius,hollowmerePathCell),false);
    assert.ok(Math.hypot((home.x-hollowmereLake.x)/hollowmereLake.rx,
      (home.z-hollowmereLake.z)/hollowmereLake.rz)>1.3);
    const y=hollowmereHeight(home.x,home.z);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      assert.equal(hollowmereHeight(home.x+Math.cos(a)*home.radius,home.z+Math.sin(a)*home.radius),y);
    }
    for(const other of hollowmereHomes)if(other!==home)
      assert.ok(Math.hypot(home.x-other.x,home.z-other.z)>home.radius+other.radius);
  }
});

test('residential entrances face a nearby road edge',async()=>{
  const {hollowmereHomes}=await import('../src/hollowmere-village.js');
  const {CELL}=await import('../src/outer-terrain.js');
  const n=data.heights.length;
  const roadCenters=data.paths.map(i=>[(i%n+.5-n/2)*CELL,(Math.floor(i/n)+.5-n/2)*CELL]);
  for(const home of hollowmereHomes.filter(h=>h.key.startsWith('home'))){
    let closest=Infinity,bestDot=-1;
    for(const [x,z] of roadCenters){
      const dx=Math.max(x-CELL/2,Math.min(home.x,x+CELL/2))-home.x;
      const dz=Math.max(z-CELL/2,Math.min(home.z,z+CELL/2))-home.z;
      const distance=Math.hypot(dx,dz);
      if(distance<closest-1e-5){closest=distance;bestDot=-1;}
      if(Math.abs(distance-closest)<1e-5 && distance>0)
        bestDot=Math.max(bestDot,(Math.sin(home.rotation)*dx+Math.cos(home.rotation)*dz)/distance);
    }
    assert.ok(closest>=home.radius && closest<=home.radius+1.3,home.key+' road distance '+closest);
    assert.ok(bestDot>.99,home.key+' entrance faces away from road');
  }
});
