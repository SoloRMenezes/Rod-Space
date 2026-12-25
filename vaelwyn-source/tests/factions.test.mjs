import test from 'node:test';
import assert from 'node:assert/strict';
import {createFactionUnit,hostileTo,stepFactionCombat} from '../src/factions.js';
test('factions fight enemies and protect settlements',()=>{
 assert.equal(hostileTo('hunters','demons'),true);assert.equal(hostileTo('hunters','humans'),false);
 const a=createFactionUnit('a','demon',{x:3,z:0}),b=createFactionUnit('b','human',{x:0,z:0});
 const events=stepFactionCombat([a,b],[{x:0,z:0,radius:2,blocks:['demons'],disintegrate:true}],1);
 assert.equal(a.health,0);assert.ok(events.some(e=>e.type==='disintegrate'));assert.equal(b.health,100);
});
test('goblins are weak and hostile factions can damage each other',()=>{
 const g=createFactionUnit('g','goblin',{x:0,z:0}),h=createFactionUnit('h','human',{x:1,z:0});
 const hits=stepFactionCombat([g,h],[],.1);
 assert.ok(hits.some(e=>e.type==='hit'));assert.ok(g.hp>=40&&g.hp<=80);assert.ok(g.health<g.hp);
});
