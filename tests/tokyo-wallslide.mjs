import assert from 'node:assert/strict';
import {resolveWallImpact,boxWallNormal,slideWallMotion} from '../tokyo-driving.js';

const eastWall={type:'box',minX:0,maxX:8,minZ:-100,maxZ:100};
const northWall={type:'box',minX:-100,maxX:0,minZ:12,maxZ:20};
const footprint={min:{x:-1,z:-2},max:{x:1,z:2}};
function overlaps(b,x,z,yaw) {
  const c=Math.cos(yaw),s=Math.sin(yaw),dx=(b.minX+b.maxX)/2-x,dz=(b.minZ+b.maxZ)/2-z;
  const bw=(b.maxX-b.minX)/2,bh=(b.maxZ-b.minZ)/2;
  return Math.abs(dx)<bw+Math.abs(c)+2*Math.abs(s)&&
    Math.abs(dz)<bh+Math.abs(s)+2*Math.abs(c)&&
    Math.abs(c*dx-s*dz)<1+Math.abs(c)*bw+Math.abs(s)*bh&&
    Math.abs(s*dx+c*dz)<2+Math.abs(s)*bw+Math.abs(c)*bh;
}
const find=(walls)=>(x,z,yaw)=>walls.find(w=>overlaps(w,x,z,yaw))||null;
const normal=(w,x,z,dx,dz,yaw)=>boxWallNormal(w,x,z,dx,dz,yaw,footprint);
for(const degrees of [1,5,15,25]) {
  const angle=degrees*Math.PI/180;
  for(const speed of [250,750,1500,10000]){
    const v=speed/230;
    const r=resolveWallImpact(v*Math.sin(angle),v*Math.cos(angle),-1,0);
    assert.equal(r.crash,false, degrees+' degrees at '+speed+' km/h');
    assert.ok(Math.abs(r.vx)<1e-8);
    assert.ok(r.vz/v>.88,'most tangential speed retained');
    const extent=Math.cos(angle)+2*Math.sin(angle);
    const m=slideWallMotion(-extent-.001,0,v*Math.sin(angle),v*Math.cos(angle),2,angle,find([eastWall]),normal);
    assert.equal(m.hit,true);
    assert.equal(m.crash,false);
    assert.equal(overlaps(eastWall,m.x,m.z,angle),false);
    assert.ok(m.z>0 && m.vz/v>.88);
  }
}
assert.equal(resolveWallImpact(200/230,0,-1,0).crash,true);
assert.equal(resolveWallImpact(750/230,0,-1,0).crash,true);
assert.equal(resolveWallImpact(150/230,0,-1,0).crash,false);
assert.equal(resolveWallImpact(0,-750/230,0,1).crash,true);
assert.equal(resolveWallImpact(-750/230,0,-1,0).crash,false,'moving away');
const direct=slideWallMotion(-2.01,0,750/230,0,2,Math.PI/2,find([eastWall]),normal);
assert.equal(direct.crash,true);
const angle=10*Math.PI/180,v=750/230,extent=Math.cos(angle)+2*Math.sin(angle);
const corner=slideWallMotion(-extent-.001,8,v*Math.sin(angle),v*Math.cos(angle),2,angle,find([eastWall,northWall]),normal);
assert.equal(corner.crash,true,'a second perpendicular wall still causes a real crash');
const free=slideWallMotion(-20,0,0,3,2,0,find([eastWall]),normal);
assert.equal(free.hit,false);assert.equal(free.z,6);assert.equal(free.vz,3);
console.log('PASS: shallow impacts slide at 250–10,000 km/h; head-on and second-wall impacts remain dangerous.');

