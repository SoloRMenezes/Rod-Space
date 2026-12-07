import test from 'node:test';
import assert from 'node:assert/strict';
import {trees,obstacleHit} from '../public/map-solids.mjs';
import {sights} from '../public/weapons.mjs';
import {visualBank} from '../public/roll.mjs';
import {turnVelocity} from '../public/sim.mjs';
import {combatSystem} from '../public/combat.mjs';

test('a tree canopy blocks targeting, without blocking a clear high-altitude shot',()=>{
 const {x,y,z,s}=trees.find(t=>t.y<200);
 const p={id:'a',level:5,x,y:y+s*.85,z:z+45,yaw:0,pitch:0,speed:150};
 const v={id:'b',level:5,x,y:p.y,z:z-45,yaw:0,pitch:0,speed:150,deaths:0};
 const w={label:'test',kind:'guided',range:200,lockTime:1};
 assert.equal(obstacleHit(p,v)?.kind,'wood');
 sights(p,[v],[0,0,-1],w,1,1);
 assert.equal(p.target,null);assert.equal(p.lock,0);
 p.y=v.y=2500;
 sights(p,[v],[0,0,-1],w,1,1);
 assert.equal(p.target,'b');assert.equal(p.lock,1);
});
test('normal banking display eases smoothly, preserving yaw physics and special maneuvers',()=>{
 const p={level:17,bank:1.15};
 const heading=turnVelocity(p,1);
 let bank=0;
 for(let i=0;i<15;i++)bank=visualBank(bank,p.bank,1/60);
 assert.ok(bank>0&&bank<.35);
 for(let i=0;i<120;i++)bank=visualBank(bank,p.bank,1/60);
 assert.ok(Math.abs(bank-p.bank)<.01);
 assert.equal(turnVelocity(p,1),heading);
 assert.equal(visualBank(bank,-1.15,1/60,true),-1.15);
 assert.equal(combatSystem(17).duration,.85);
});
