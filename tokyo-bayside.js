
import * as THREE from './assets/vendor/three.module.min.js';

export function createBaysideWorld(roadY) {
  const group = new THREE.Group();
  group.name = 'Bayside district';
  const radius = 754, roadWidth = 52, outerLoop = 700;
  const streets = [-600, -400, -200, 0, 200, 400, 600];
  const buildings = [], colliders = [{type:'boundary',radius}];
  const bottles = [];
  let seed = 4207;
  const random = () => {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const canvas = document.createElement('canvas');canvas.width=canvas.height=4096;
  const c=canvas.getContext('2d'), scale=4096/1520;
  c.fillStyle='#777b7d';c.fillRect(0,0,4096,4096);
  for(let i=0;i<60000;i++){c.fillStyle=i%2?'#ffffff08':'#00000009';c.fillRect(random()*4096,random()*4096,2,2)}
  c.translate(2048,2048);c.scale(scale,scale);
  c.lineCap='butt';c.strokeStyle='#242c35';c.lineWidth=roadWidth;
  for(const s of streets){
    const edge=Math.sqrt(outerLoop*outerLoop-s*s)+20;
    c.beginPath();c.moveTo(-edge,s);c.lineTo(edge,s);c.moveTo(s,-edge);c.lineTo(s,edge);c.stroke();
  }
  c.lineWidth=56;c.beginPath();c.arc(0,0,outerLoop,0,Math.PI*2);c.stroke();
  c.lineWidth=.25;c.strokeStyle='#e3cf83';
  for(const s of streets){
    const edge=Math.sqrt(outerLoop*outerLoop-s*s);
    for(let d=-edge;d<edge;d+=12){
      if(streets.some(x=>Math.abs(x-d)<31))continue;
      c.beginPath();c.moveTo(d,s-1);c.lineTo(d+6,s-1);c.moveTo(d,s+1);c.lineTo(d+6,s+1);c.moveTo(s-1,d);c.lineTo(s-1,d+6);c.moveTo(s+1,d);c.lineTo(s+1,d+6);c.stroke();
      c.strokeStyle='#b9c3cb';c.setLineDash([4,8]);
      for(const lane of [-14,14]){
        c.beginPath();c.moveTo(d,s+lane);c.lineTo(d+6,s+lane);c.moveTo(s+lane,d);c.lineTo(s+lane,d+6);c.stroke();
      }
      c.setLineDash([]);c.strokeStyle='#e3cf83';
    }
    for(let d=-600;d<=600;d+=200){
      if(Math.hypot(s,d)>640)continue;
      c.fillStyle='#c1c6c7';
      for(let j=-20;j<=20;j+=5){
        c.fillRect(d+j,s+29,2.4,6);c.fillRect(d+j,s-35,2.4,6);
        c.fillRect(d+29,s+j,6,2.4);c.fillRect(d-35,s+j,6,2.4);
      }
    }
  }
  c.strokeStyle='#e3cf83';c.lineWidth=.35;c.setLineDash([8,10]);c.beginPath();c.arc(0,0,outerLoop,0,Math.PI*2);c.stroke();c.setLineDash([]);
  const roadTexture=new THREE.CanvasTexture(canvas);roadTexture.colorSpace=THREE.SRGBColorSpace;
  roadTexture.anisotropy=4;
  const road=new THREE.Mesh(new THREE.CircleGeometry(760,160),new THREE.MeshStandardMaterial({map:roadTexture,roughness:.8,metalness:.08}));
  road.rotation.x=-Math.PI/2;road.position.y=roadY;group.add(road);
  const water=new THREE.Mesh(new THREE.PlaneGeometry(4500,4500),new THREE.MeshStandardMaterial({color:0x264b62,roughness:.38,metalness:.3}));
  water.rotation.x=-Math.PI/2;water.position.y=-1.3;group.add(water);
  const concrete=new THREE.MeshStandardMaterial({color:0xa3a5a2,roughness:.94});
  const roof=new THREE.MeshStandardMaterial({color:0x29363e,roughness:.72});
  const trim=new THREE.MeshStandardMaterial({color:0x8c9395,metalness:.55,roughness:.3});
  const light=new THREE.MeshBasicMaterial({color:0xffe6af});
  const red=new THREE.MeshBasicMaterial({color:0xe96645});
  const batches=new Map(), boxGeometry=new THREE.BoxGeometry(1,1,1), matrix=new THREE.Matrix4();
  function box(w,h,d,x,y,z,mat,angle=0){
    if(!batches.has(mat))batches.set(mat,[]);
    matrix.compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),angle),new THREE.Vector3(w,h,d));
    batches.get(mat).push(matrix.clone());
  }
  const facades=Array.from({length:6},(_,style)=>{
    const image=document.createElement('canvas');image.width=512;image.height=1024;
    const t=image.getContext('2d');
    t.fillStyle=['#354b5b','#6c6862','#334452','#75828a','#635950','#3b535a'][style];t.fillRect(0,0,512,1024);
    for(let row=0;row<32;row++){
      t.fillStyle='#1b2832';t.fillRect(0,row*32+29,512,3);
      for(let col=0;col<16;col++){
        t.fillStyle=random()>.36?(style%2?'#d7c498':'#98bcc9'):'#20313e';
        t.fillRect(col*32+4,row*32+4,23,23);
        t.fillStyle='#ffffff12';t.fillRect(col*32+5,row*32+5,21,3);
      }
    }
    const map=new THREE.CanvasTexture(image);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
    return new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0xc2b397,emissiveIntensity:.3,roughness:.42,metalness:.2});
  });
  let index=0;
  for(const x of [-500,-300,-100,100,300,500])for(const z of [-500,-300,-100,100,300,500]){
    if(Math.hypot(x,z)>550)continue;
    const w=112+random()*18,d=110+random()*22,h=38+random()*108,style=index++%6;
    box(146,.45,146,x,roadY+.225,z,concrete);
    box(w,10,d,x,roadY+5,z,facades[(style+1)%6]);
    box(w*.86,h,d*.85,x,roadY+10+h/2,z,facades[style]);
    box(w*.9,1.5,d*.89,x,roadY+10+h,z,trim);
    box(w*.64,2,d*.6,x,roadY+12+h,z,roof);
    box(13,5,9,x+12,roadY+h+15,z-8,roof);
    // Broad awnings and shopfronts anchor the tower at street level.
    box(w+5,.8,7,x,roadY+5.5,z+d/2+2,roof);
    for(let n=-2;n<=2;n++){
      box(14,3,.18,x+n*19,roadY+4,z+d/2+.1,light);
      box(14,3,.18,x+n*19,roadY+4,z-d/2-.1,light);
    }
    buildings.push({x,z,w,d,h});
    colliders.push({type:'box',minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
    const board=document.createElement('canvas');board.width=512;board.height=128;
    const b=board.getContext('2d');b.fillStyle='#1c2933';b.fillRect(0,0,512,128);
    b.fillStyle=style%2?'#f0c482':'#b6dce5';b.font='bold 54px sans-serif';b.textAlign='center';b.fillText(['BAYSIDE','湾岸 GARAGE','TOKYO PORT','湾岸 ホテル','DRIFT WORKS','海岸 MARKET'][style],256,83);
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(24,6),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(board)}));sign.position.set(x,roadY+13,z+d/2+.15);group.add(sign);
    for(const dx of [-78,78])for(const dz of [-62,62]){
      box(.3,12,.3,x+dx,6+roadY,z+dz,trim);
      box(4,.25,.6,x+dx+1.6,12+roadY,z+dz,light);
    }
  }
  // The waterfront loop has an uninterrupted 56-metre carriageway.
  for(let i=0;i<192;i++){
    const a=i/192*Math.PI*2,x=Math.cos(a)*748,z=Math.sin(a)*748;
    box(24,1.1,.55,x,roadY+1,z,concrete,-a-Math.PI/2);
    if(i%4===0){
      box(.35,16,.35,Math.cos(a)*737,roadY+8,Math.sin(a)*737,trim);
      box(5,.4,1.2,Math.cos(a)*737,roadY+16,Math.sin(a)*737,light,-a);
    }
  }
  // Harbour cranes stay outside the playable boundary.
  for(let i=0;i<7;i++){
    const x=-450+i*150,z=900;
    box(6,80,6,x,40,z,red);box(100,5,5,x+25,78,z,red);box(.6,45,.6,x+65,54,z,trim);
    box(70,13,35,x,6.5,z+40,roof);
  }
  for(const s of [-400,-200,0,200,400])for(let along=-580;along<=580;along+=80){
    if(Math.hypot(s,along)<660)bottles.push({x:s+10,z:along,rotation:0,map:'bayside'});
  }
  for(let i=0;i<40;i++){const a=i/40*Math.PI*2;bottles.push({x:Math.cos(a)*700,z:Math.sin(a)*700,rotation:a,map:'bayside'})}
  for(const [mat,matrices]of batches){
    const mesh=new THREE.InstancedMesh(boxGeometry,mat,matrices.length);matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);
  }
  return {group,radius,roadWidth,buildings,colliders,bottles,surfaceCanvas:canvas};
}
