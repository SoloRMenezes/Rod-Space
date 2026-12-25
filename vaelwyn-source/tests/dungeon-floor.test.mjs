import test from 'node:test';
import assert from 'node:assert/strict';
import {rockFloorPlacement} from '../src/dungeon-floor.js';

test('rock tiles keep the floor surface aligned and rubble at natural scale',()=>{
 const rock={minY:-.1,size:{x:4,y:.63617388,z:4}};
 const plain={minY:-.1,size:{x:4,y:.15,z:4}};
 for(const base of [0,-5.2]){
  const p=rockFloorPlacement(base,2.6,rock,plain);
  const scale=p.height/rock.size.y;
  assert.ok(Math.abs(scale-.65)<1e-8);
  assert.ok(Math.abs(p.y+(.05-rock.minY)*scale-(base+.008))<1e-8);
  assert.ok(p.y+p.height>base+.3);
 }
});
