import assert from 'node:assert/strict';
import { kaykitSurfaceHeight as height } from '../kaykit-city.js';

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
console.log('PASS: road, curb ramp, sidewalk and junction heights.');
