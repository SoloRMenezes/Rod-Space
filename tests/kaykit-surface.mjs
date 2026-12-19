import assert from 'node:assert/strict';
import { kaykitSurfaceHeight as height } from '../kaykit-city.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, `${a} != ${b}`);
near(height(0,32),0);        // Road centre
near(height(32,32),0.48);   // Sidewalk tile
near(height(0,0),0);        // Junction centre
near(height(15.8,15.8),0.48); // Junction corner
near(height(15.8,32),0.48);  // Curb
assert.ok(height(14.5,32)>0 && height(14.5,32)<0.48);
assert.ok(height(15.3,32)>height(14.5,32));
near(height(0,700),0);       // Outside the city
console.log('PASS: road, curb ramp, sidewalk and junction heights.');
