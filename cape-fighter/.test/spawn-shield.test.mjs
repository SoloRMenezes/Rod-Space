import test from 'node:test';
import assert from 'node:assert/strict';
import {Arena, MATCH_SPAWN_DISTANCE, maxHP} from '../public/sim.mjs';
import {modeById} from '../public/modes.mjs';
import {swipeRoll} from '../public/roll.mjs';
import {prepareSnapshot,unpackSnapshot} from '../public/wire.mjs';

for (const mode of ['elim','ffa']) test(mode+' has separated spawns and mutual protection for players and bots',()=>{
 const arena=new Arena({mode:modeById(mode)});
 for(let i=0;i<24;i++)arena.add('p'+i,'Pilot '+i,i>1);
 const all=Object.values(arena.planes);
 for(let i=0;i<all.length;i++){
  assert.equal(all[i].safe,10);
  for(let j=0;j<i;j++)assert.ok(Math.hypot(all[i].x-all[j].x,all[i].z-all[j].z)>=MATCH_SPAWN_DISTANCE);
 }
 const [a,b]=all;
 const health=maxHP(b);
 b.safe=0;arena.strike(b,a,{},100);assert.equal(b.hp,health);
 b.safe=10;a.safe=0;arena.strike(b,a,{},100);assert.equal(b.hp,health);
 const packet=prepareSnapshot(arena.snapshot())(a.id);
 assert.equal(unpackSnapshot(packet).planes.find(p=>p.id===b.id).spawnShield,10);
 b.safe=0;arena.spawn(b,true);assert.equal(b.safe,10);
 for(const q of all)if(q!==b)assert.ok(Math.hypot(q.x-b.x,q.z-b.z)>=MATCH_SPAWN_DISTANCE);
});
test('a horizontal flick starts one roll; slow or vertical gestures do not',()=>{
 let state=null,dir=0;
 for(let i=0;i<5;i++){const r=swipeRoll(state,25,2,i*20);state=r.state;dir=r.direction}
 assert.equal(dir,-1);
 state=null;
 for(let i=0;i<5;i++){const r=swipeRoll(state,-25,2,i*20);state=r.state;dir=r.direction}
 assert.equal(dir,1);
 state=null;
 for(let i=0;i<8;i++){const r=swipeRoll(state,25,2,i*150);state=r.state;assert.equal(r.direction,0)}
 assert.equal(swipeRoll(null,10,160,0).direction,0);
});

test('local bot matches start without a network connection with all 24 planes protected',async()=>{
 const {connect}=await import('../public/net.mjs');
 for(const mode of ['elim','ffa']){
  let snapshot;
  const connection=await connect({name:'Test',base:'cape',mode,localBots:true,onReady(){},onState:s=>snapshot=s});
  try{
   assert.equal(snapshot.planes.length,24);
   assert.equal(snapshot.round.phase,'flying');
   assert.equal(snapshot.planes.filter(p=>p.spawnShield===10).length,24);
   assert.equal(snapshot.planes[0].level,mode==='elim'?2:1);
   assert.equal(snapshot.round.roundMs,mode==='ffa'?600000:1200000);
  }finally{connection.stop()}
 }
});
test('protected pilots cannot fire and protection expires after ten simulated seconds',()=>{
 const arena=new Arena({mode:modeById('ffa')});
 const p=arena.add('p','Pilot');
 p.x=0;p.z=0;p.y=2500;p.yaw=0;
 p.input={...p.input,fire:true};
 for(let i=0;i<199;i++)arena.step(.05);
 assert.ok(p.safe>0);assert.equal(p.fired,0);assert.equal(arena.shots.length,0);
 arena.step(.05);arena.step(.05);
 assert.ok(p.safe<=.00001);
 for(let i=0;i<20;i++)arena.step(.05);
 assert.ok(p.fired>0);
});
