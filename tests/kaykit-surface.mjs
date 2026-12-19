import assert from 'node:assert/strict';
import { kaykitSurfaceHeight as height, kaykitRoadAt as road, kaykitOpenTile as open } from '../kaykit-city.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, `${a} != ${b}`);
near(height(0,48),0);        // Road centre
near(height(48,48),0.72);   // Sidewalk tile
near(height(0,0),0);        // Junction centre
near(height(23.7,23.7),0.72); // Junction corner
near(height(23.7,48),0.72);  // Curb
assert.ok(height(21.75,48)>0 && height(21.75,48)<0.72);
assert.ok(height(22.95,48)>height(21.75,48));
near(height(0,1100),0);     // Outside the city
near(height(0,1050),0);     // Outer loop
// Every street exit joins a matching exit on the neighbouring tile.
const exits=[[0,-1,1,4],[1,0,2,8],[0,1,4,1],[-1,0,8,2]];
let corners=0, tees=0, tiles=0;
for(let x=-20;x<=20;x++) for(let z=-20;z<=20;z++) {
  const mask=road(x,z);
  if(!mask) continue;
  tiles++;
  for(const [dx,dz,bit,back] of exits) if(mask&bit) assert.ok(road(x+dx,z+dz)&back);
  if([3,6,9,12].includes(mask)) corners++;
  if([7,11,13,14].includes(mask)) tees++;
}
assert.ok(tiles>100 && corners>5 && tees>5);
assert.notEqual(road(-5,-5),road(5,5)); // Local routes vary between blocks.
assert.ok(open(-19,-5));
near(height(-19*48,-5*48),0); // Open outskirts stay at ground level.
console.log('PASS: road, curb ramp, sidewalk and junction heights.');
