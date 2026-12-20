import * as THREE from 'three';

export const goblinCamp={x:-210,z:38,radius:28};
export const campCaches=[
  {id:'supplies',x:-217,z:34,loot:{id:'herb',count:6}},
  {id:'salvage',x:-201,z:40,loot:{id:'stone',count:10}},
  {id:'stash',x:-215,z:49,loot:{id:'scoutBoots',count:1}}
];

export function buildGoblinCamp(emit,collide,ground) {
  let seed=43719;
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const box=new THREE.BoxGeometry(1,1,1),post=new THREE.CylinderGeometry(.8,1,1,6);
  const point=new THREE.ConeGeometry(1,1,6),rock=new THREE.IcosahedronGeometry(1,0);
  const materials={};
  for(const [key,color] of Object.entries({
    bark:0x68472e,wood:0x88603b,light:0xa47a4d,dark:0x4f3726,
    hide:0x7d7346,patch:0x697443,rope:0xb39a67,stone:0x626963,red:0x963e2b,
    ember:0xc34e20,flame:0xffa335,tip:0xffdc69,smoke:0x655f57
  })) materials[key]=new THREE.MeshStandardMaterial({color,flatShading:true,roughness:1,
    ...(key==='flame'||key==='tip'||key==='ember'?{emissive:color,emissiveIntensity:.65}:{})});
  const obj=new THREE.Object3D();
  function shape(geo,mat,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0) {
    obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);obj.scale.set(sx,sy,sz);
    obj.updateMatrix();emit(geo,materials[mat],obj.matrix.clone());
  }
  function beam(mat,a,b,width) {
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),dir=end.clone().sub(start);
    obj.position.copy(start).addScaledVector(dir,.5);
    obj.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize());
    obj.scale.set(width,dir.length(),width);obj.updateMatrix();emit(post,materials[mat],obj.matrix.clone());
  }
  const {x:cx,z:cz}=goblinCamp;
  // Uneven stakes leave a broad entrance facing the approach road.
  const posts=[];
  for(let i=0;i<64;i++) {
    const a=i/64*Math.PI*2,rx=22+rand()*.65,rz=19+rand()*.65;
    const x=cx+Math.cos(a)*rx,z=cz+Math.sin(a)*rz;
    if(z<cz && Math.abs(x-cx)<3.8){posts.push(null);continue;}
    const y=ground(x,z)-.25,h=2.15+rand()*.85,lean=(rand()-.5)*.12;
    shape(post,'bark',x,y+h/2,z,.17,h,.17,0,0,lean);
    shape(point,'light',x-Math.sin(lean)*.08,y+h+.19,z,.15,.42,.15,0,0,lean);
    posts.push([x,y,z]);collide(x,z,.22);
  }
  for(let i=0;i<posts.length;i++) {
    const a=posts[i],b=posts[(i+1)%posts.length];if(!a||!b)continue;
    collide((a[0]+b[0])/2,(a[2]+b[2])/2,.52);
    for(const h of [.72,1.65])beam('wood',[a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]],.075);
  }
  function hut(x,z,w,d,roof,turn=0) {
    const y=ground(x,z),cos=Math.cos(turn),sin=Math.sin(turn);
    function local(geo,mat,lx,ly,lz,sx,sy,sz,rx=0,rz=0) {
      // Rotate the local structure around its centre.
      const base=new THREE.Matrix4().makeRotationY(turn);
      const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,0,rz));
      const m=new THREE.Matrix4().compose(new THREE.Vector3(lx,ly,lz),q,new THREE.Vector3(sx,sy,sz));
      base.multiply(m);base.setPosition(new THREE.Vector3(x,y,z).add(new THREE.Vector3().setFromMatrixPosition(base)));
      emit(geo,materials[mat],base);
    }
    const h=2.05;
    for(const side of [-1,1]) {
      for(let j=0;j<Math.ceil(d/.42);j++) {
        const zz=-d/2+(j+.5)*d/Math.ceil(d/.42);
        local(box,j%3===0?'light':'wood',side*w/2,h/2,zz,.19,h*(.92+rand()*.13),d/Math.ceil(d/.42)*.92);
      }
      for(let j=0;j<Math.ceil(w/.42);j++) {
        const xx=-w/2+(j+.5)*w/Math.ceil(w/.42);
        if(side<0 && Math.abs(xx)<.72)continue;
        local(box,j%3===1?'light':'wood',xx,h/2,side*d/2,w/Math.ceil(w/.42)*.93,h,.18);
      }
    }
    for(const xx of [-w/2,w/2])for(const zz of [-d/2,d/2])
      local(post,'dark',xx,h/2,zz,.16,h+.35,.16);
    const rise=1.15,slope=Math.atan2(rise,w/2),len=Math.hypot(w/2,rise)+.45;
    for(const side of [-1,1])for(let j=0;j<Math.ceil((d+.7)/.43);j++) {
      const n=Math.ceil((d+.7)/.43),zz=-(d+.7)/2+(j+.5)*(d+.7)/n;
      local(box,j%4===0?'light':'wood',side*w/4,h+rise/2,zz,len,.13,(d+.7)/n*.95,0,-side*slope);
    }
    local(box,roof,0,h+rise+.035,0,.7,.12,d*.65,0,.06);
    // Mismatched roof repairs and a crooked door frame.
    local(box,roof,w*.29,h+rise*.48+.11,-d*.17,len*.6,.08,d*.36,0,-slope);
    for(const xx of [-.78,.78])local(post,'dark',xx,h*.49,-d/2,.095,h,.095);
    local(box,'light',0,h-.06,-d/2,1.8,.17,.22,0,.04);
    collide(x,z,Math.min(w,d)*.53);
  }
  hut(cx-8,cz-5,4.2,4.7,'hide',.2);
  hut(cx+7,cz-6,4.5,4,'patch',-.3);
  hut(cx-6,cz+8,4,4.5,'patch',1.8);
  hut(cx+8,cz+8,3.8,4.3,'hide',-.7);
  // A crooked lookout platform and ladder.
  const tx=cx+15,tz=cz-11,ty=ground(tx,tz);
  for(const dx of [-1.4,1.4])for(const dz of [-1.4,1.4])
    beam('bark',[tx+dx*1.2,ty-.3,tz+dz*1.2],[tx+dx,ty+4.4,tz+dz],.16);
  for(let i=0;i<8;i++)shape(box,i%3?'wood':'light',tx-1.6+i*.46,ty+3.1,tz,.42,.17,3.7);
  for(const dz of [-1.5,1.5]) {
    beam('wood',[tx-1.5,ty+3.9,tz+dz],[tx+1.5,ty+3.9,tz+dz],.1);
    beam('dark',[tx-1.5,ty+.1,tz+dz],[tx+1.5,ty+3,tz+dz],.1);
  }
  for(const dx of [-.65,.65])beam('wood',[tx+dx,ty,tz+3],[tx+dx,ty+3.3,tz+1.7],.095);
  for(let i=1;i<8;i++) {
    const t=i/8;beam('light',[tx-.7,ty+3.3*t,tz+3-1.3*t],[tx+.7,ty+3.3*t,tz+3-1.3*t],.07);
  }
  collide(tx,tz,1.8);
  const fy=ground(cx,cz);
  for(let i=0;i<12;i++) {
    const a=i/12*Math.PI*2;
    shape(rock,'stone',cx+Math.cos(a)*1.25,fy+.18,cz+Math.sin(a)*1.25,.4,.32,.4,0,a);
  }
  for(let i=0;i<3;i++) {
    const a=i*Math.PI/3;
    beam('dark',[cx-Math.cos(a)*.9,fy+.23,cz-Math.sin(a)*.9],
      [cx+Math.cos(a)*.9,fy+.23,cz+Math.sin(a)*.9],.19);
  }
  shape(rock,'ember',cx,fy+.35,cz,.8,.25,.8);
  shape(point,'flame',cx,fy+1.05,cz,.55,1.35,.55);
  shape(point,'tip',cx+.08,fy+.86,cz-.15,.27,.85,.27);
  collide(cx,cz,1.35);
  // Scrap-cloth pennants hang from ropes across the camp entrance.
  const flag=new THREE.ConeGeometry(1,1,3);
  const a=[cx-4,ground(cx-4,cz-17)+3.6,cz-17],b=[cx+4,ground(cx+4,cz-17)+3.4,cz-17];
  for(const p of [a,b])beam('bark',[p[0],ground(p[0],p[2])-.2,p[2]],p,.14);
  let prev=a;
  for(let i=1;i<=16;i++) {
    const t=i/16,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-Math.sin(t*Math.PI)*.52,a[2]];
    beam('rope',prev,p,.035);
    if(i%2===0)shape(flag,i%4?'red':'patch',p[0],p[1]-.28,p[2],.22,.47,.12,Math.PI,0,0);
    prev=p;
  }
  // Firewood stacks and leaning barricades beside the huts.
  for(const [dx,dz] of [[-13,-8],[13,7]]) {
    const x=cx+dx,z=cz+dz,y=ground(x,z);
    for(let row=0;row<3;row++)for(let j=0;j<4-row;j++) {
      const zz=z+(j-(3-row)/2)*.34;
      beam('bark',[x-.8,y+.18+row*.28,zz],[x+.8,y+.18+row*.28,zz],.17);
    }
  }
  // Rough work tables, stacked crates and scattered scrap planks.
  for(const [dx,dz] of [[-13,1],[12,3],[-1,13]]) {
    const x=cx+dx,z=cz+dz,y=ground(x,z);
    for(const ox of [-.7,.7])for(const oz of [-.4,.4])
      shape(box,'dark',x+ox,y+.45,z+oz,.16,.9,.16);
    for(let i=0;i<4;i++)shape(box,'wood',x,y+.95,z-.55+i*.36,1.9,.13,.32,0,0,(rand()-.5)*.05);
    collide(x,z,.85);
  }
  for(let i=0;i<14;i++) {
    const x=cx+(rand()-.5)*33,z=cz+(rand()-.5)*28;
    if(Math.hypot(x-cx,z-cz)<3)continue;
    shape(box,i%2?'wood':'light',x,ground(x,z)+.08,z,1.1+rand()*1.1,.1,.23,0,rand()*6.28,0);
  }
}

export function createCampEffects(parent,ground) {
  const {x,z}=goblinCamp,y=ground(x,z),group=new THREE.Group();
  parent.add(group);
  const geometry=new THREE.IcosahedronGeometry(1,1),puffs=[];
  for(let i=0;i<9;i++) {
    const material=new THREE.MeshBasicMaterial({color:0x827c70,transparent:true,depthWrite:false,opacity:0});
    const puff=new THREE.Mesh(geometry,material);group.add(puff);puffs.push(puff);
  }
  const fire=new THREE.PointLight(0xffa34f,0,12,2);
  fire.position.set(x,y+1.4,z);group.add(fire);
  return (time,focus)=>{
    group.visible=Math.hypot(focus.x-x,focus.z-z)<80;
    if(!group.visible)return;
    fire.intensity=16+3*Math.sin(time*8)+2*Math.sin(time*13);
    for(let i=0;i<puffs.length;i++) {
      const t=(time*.16+i/puffs.length)%1,p=puffs[i],r=.12+t*.65;
      p.position.set(x+t*1.7+Math.sin(time*1.7+i)*t*.25,y+1.7+t*5,z+t*.65);
      p.scale.set(r,r*.8,r);p.rotation.y=time*.2+i;
      p.material.opacity=Math.sin(t*Math.PI)*.13;
    }
  };
}
