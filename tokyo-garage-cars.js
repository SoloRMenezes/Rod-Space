import * as THREE from './assets/vendor/three.module.min.js';

// Original low-poly garage vehicles. +Z is the front of each vehicle.
export function makeGarageCar(id, main, accent) {
  const shape = {
    shuto: {width: .94, length: 1, height: .88, cabin: -.18, wing: true},
    express: {width: 1, length: 1.08, height: .82, cabin: -.34, wing: false},
    kei: {width: .88, length: .84, height: 1.12, cabin: -.08, wing: false}
  }[id] || {width: 1, length: 1, height: 1, cabin: 0, wing: true};
  const car = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({color: main, roughness: .34, metalness: .28});
  const trim = new THREE.MeshStandardMaterial({color: accent, roughness: .4, metalness: .22});
  body.name = 'garage-main'; trim.name = 'garage-accent';
  const glass = new THREE.MeshStandardMaterial({color: 0x172b39, roughness: .18, metalness: .42, side: THREE.DoubleSide});
  const rubber = new THREE.MeshStandardMaterial({color: 0x15181c, roughness: .9});
  const alloy = new THREE.MeshStandardMaterial({color: 0xa5b3bb, metalness: .7, roughness: .29});
  const lamp = new THREE.MeshStandardMaterial({color: 0xd8f5ff, emissive: 0x456470});
  const red = new THREE.MeshStandardMaterial({color: 0xc52c24, emissive: 0x390400});
  function mesh(geo, mat, x=0, y=0, z=0, parent=car) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x,y,z); parent.add(m); return m;
  }
  function box(w,h,d,x,y,z,mat,parent=car) {
    return mesh(new THREE.BoxGeometry(w,h,d),mat,x,y,z,parent);
  }
  function loft(rings, mat) {
    const points = [], indices = [];
    rings.forEach(([z,w,low,high]) => {
      const bevel = Math.min(.13,(high-low)*.3);
      points.push(-w*.86,low,z, w*.86,low,z, w,low+bevel,z,
        w,high-bevel,z, w*.84,high,z, -w*.84,high,z, -w,high-bevel,z, -w,low+bevel,z);
    });
    for(let r=0;r<rings.length-1;r++) for(let i=0;i<8;i++){
      const a=r*8+i,b=r*8+(i+1)%8,c=b+8,d=a+8;
      indices.push(a,b,d,b,c,d);
    }
    for(let i=1;i<7;i++){indices.push(0,i+1,i);const n=(rings.length-1)*8;indices.push(n,n+i,n+i+1);}
    const geo=new THREE.BufferGeometry();
    geo.setIndex(indices);geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geo.computeVertexNormals();
    return mesh(geo,mat);
  }
  loft([[-2,.84,.29,.69],[-1.64,.98,.25,.84],[-.7,1,.25,.88],[.72,.99,.25,.83],[1.65,.91,.27,.68],[2,.78,.32,.6]],body);
  loft([[-1.32,.68,.78,.86],[-.73,.69,.8,1.33],[.22,.68,.8,1.36],[.9,.76,.76,.86]],glass);
  box(1.17,.055,.9,0,1.35,-.24,body);
  box(1.63,.14,.12,0,.39,1.97,trim);
  box(1.67,.13,.12,0,.39,-1.98,trim);
  box(.74,.13,.045,0,.54,2.025,rubber);
  for(const s of [-1,1]){
    box(.41,.14,.055,s*.55,.6,1.97,lamp);
    box(.5,.13,.055,s*.55,.62,-2.015,red);
    box(.07,.12,2.65,s*.99,.38,0,trim);
    box(.055,.43,.09,s*.69,1.08,-.28,body);
    box(.24,.12,.28,s*.84,.98,.59,trim);
    box(.04,.04,.22,s*1.005,.78,-.46,alloy);
  }
  if(shape.wing){
    for(const s of [-1,1]) box(.07,.26,.12,s*.6,.91,-1.72,trim);
    box(1.95,.075,.32,0,1.06,-1.72,trim);
    for(const s of [-1,1]) box(.055,.19,.34,s*.96,1.1,-1.72,trim);
  }
  for(const x of [-.96,.96]) for(const z of [-1.28,1.28]){
    const wheel=new THREE.Group(); wheel.position.set(x,.39,z);car.add(wheel);
    const tire=mesh(new THREE.CylinderGeometry(.39,.39,.29,14),rubber,0,0,0,wheel);tire.rotation.z=Math.PI/2;
    const hub=mesh(new THREE.CylinderGeometry(.24,.24,.30,10),alloy,0,0,0,wheel);hub.rotation.z=Math.PI/2;
    const cap=mesh(new THREE.CylinderGeometry(.1,.1,.315,8),trim,0,0,0,wheel);cap.rotation.z=Math.PI/2;
  }
  car.scale.set(shape.width,shape.height,shape.length);
  return car;
}
