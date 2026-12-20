import {makeAfro} from './afro-hair.js';
import {fitOffsets,glassesPlacement} from './equipment-fit.js';
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { faces,hairs,eyebrows,skinColours,orcColours,hairColours,outfitColours,boneColours,eyeColours,withAppearanceDefaults } from './character-options.js';

export const outfits = [
  {id:'Mage',label:'Mage'}, {id:'Rogue',label:'Rogue'},
  {id:'Rogue_Hooded',label:'Rogue Hooded'}, {id:'Knight',label:'Knight'},
  {id:'Barbarian',label:'Barbarian'}, {id:'Ranger',label:'Ranger'},
  {id:'Bone_Minion',label:'Bone Minion'}, {id:'Bone_Mage',label:'Bone Mage'},
  {id:'Bone_Rogue',label:'Bone Rogue'}, {id:'Bone_Warrior',label:'Bone Warrior'}
];

export { classes, selectedSkin } from './character-catalogue.js';
import { selectedSkin, raceModel, headgearCoversHair } from './character-catalogue.js';

const prefix='limbcopy_';
const clipCache=new WeakMap();
function combinedClips(animations,hasDonor) {
  if(!hasDonor)return animations;
  if(clipCache.has(animations))return clipCache.get(animations);
  const clips=animations.map(clip=>new THREE.AnimationClip(clip.name,clip.duration,[
    ...clip.tracks,
    ...clip.tracks.map(track=>{
      const copy=track.clone();copy.name=prefix+track.name;return copy;
    })
  ]));
  clipCache.set(animations,clips);return clips;
}
function isHead(name) {
  return /_(Head|Skull|Jaw|Eyes)$/.test(name);
}
const ancestryColours={avian:0x478cb1,orc:0x8cad40,plant:0x648f42,vampire:0xd9c4bf,
  werewolf:0x82715f,skeleton:0xe7d8b8,tiefling:0xd45349};
function skinTint(choice) {
  if(choice.race==='orc')return (orcColours.find(c=>c.id===choice.orcColour)||orcColours[0]).colour;
  return ancestryColours[choice.race]??(skinColours.find(x=>x.id===choice.skinColour)||skinColours[0]).colour;
}
function tintOrc(mesh,colour) {
  const change=m=>{
    if(!m.map)return m;
    const copy=m.clone(),tint=new THREE.Color(colour);
    copy.roughness=1;copy.metalness=0;copy.userData.ownedAppearance=true;
    copy.onBeforeCompile=shader=>{
      shader.uniforms.orcTint={value:tint};
      shader.fragmentShader='uniform vec3 orcTint;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float greenMask = smoothstep(0.0, 0.06, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
        float shade = dot(diffuseColor.rgb, vec3(0.2126,0.7152,0.0722));
        diffuseColor.rgb = mix(diffuseColor.rgb, orcTint * clamp(shade / 0.25, 0.4, 1.6), greenMask);
      `);
    };
    copy.customProgramCacheKey=()=> 'kaykit-orc-tint';
    return copy;
  };
  mesh.material=Array.isArray(mesh.material)?mesh.material.map(change):change(mesh.material);
}
function colourMaterial(mesh,colour) {
  const change=m=>{
    const copy=m.clone();copy.color.setHex(colour);
    copy.roughness=1;copy.metalness=0;
    copy.userData.ownedAppearance=true;return copy;
  };
  mesh.material=Array.isArray(mesh.material)?mesh.material.map(change):change(mesh.material);
}
function tintSkin(mesh,colour) {
  const change=m=>{
    if(!m.map)return m;
    const copy=m.clone(),tint=new THREE.Color(colour);
    copy.roughness=1;copy.metalness=0;
    copy.userData.ownedAppearance=true;
    copy.onBeforeCompile=shader=>{
      shader.uniforms.characterSkin={value:tint};
      shader.fragmentShader='uniform vec3 characterSkin;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        bool skinSwatch = (vMapUv.x < 0.125 && vMapUv.y < 0.25)
          || (vMapUv.x > 0.875 && vMapUv.y > 0.5 && vMapUv.y < 0.75);
        if (skinSwatch) {
          float lightness = dot(diffuseColor.rgb, vec3(0.2126,0.7152,0.0722));
          diffuseColor.rgb = characterSkin * clamp(lightness / 0.56, 0.45, 1.4);
        }
      `);
    };
    copy.customProgramCacheKey=()=> 'kaykit-character-skin';
    return copy;
  };
  mesh.material=Array.isArray(mesh.material)?mesh.material.map(change):change(mesh.material);
}
// KayKit's atlas assigns separate UV swatches to cloth, skin and metal.
// Recolour the main cloth swatch while retaining its painted shading.
const clothSwatches={
  Rogue:[0,.25,.25,.5],Rogue_Hooded:[0,.25,.25,.5],
  Mage:[0,.25,.25,.5],Knight:[0,.125,.25,.5],Ranger:[0,.125,.25,.5],
  Barbarian:[.25,.375,.5,.75],
  Bone_Rogue:[.875,1,.25,.5],Bone_Mage:[.125,.25,.5,.75],
  Bone_Warrior:[.875,1,.25,.5],Bone_Minion:[.875,1,.25,.5]
};
function tintCloth(mesh,outfit,colour) {
  const bounds=clothSwatches[outfit];
  if(colour==null || !bounds)return;
  const change=m=>{
    if(!m.map)return m;
    const copy=m.clone(),previous=m.onBeforeCompile,tint=new THREE.Color(colour);
    copy.userData.ownedAppearance=true;
    copy.onBeforeCompile=shader=>{
      previous.call(copy,shader);
      shader.uniforms.outfitTint={value:tint};
      shader.fragmentShader='uniform vec3 outfitTint;\n'+shader.fragmentShader;
      const [x0,x1,y0,y1]=bounds.map(n=>n.toFixed(3));
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        if (vMapUv.x >= ${x0} && vMapUv.x < ${x1} && vMapUv.y >= ${y0} && vMapUv.y < ${y1}) {
          float shade = dot(diffuseColor.rgb, vec3(0.2126,0.7152,0.0722));
          diffuseColor.rgb = outfitTint * clamp(shade / 0.16, 0.42, 1.65);
        }
      `);
    };
    copy.customProgramCacheKey=()=> 'kaykit-cloth-'+outfit+'-'+(m.userData.ownedAppearance?'skin':'base');
    return copy;
  };
  mesh.material=Array.isArray(mesh.material)?mesh.material.map(change):change(mesh.material);
}
// Legacy heads are rigid meshes in head-bone coordinates.
// Split disconnected pieces of a KayKit mesh so hair and facial hair can be
// equipped independently. Keep the original vertex attributes and materials.
const pieceCache=new WeakMap();
function meshPieces(mesh) {
  const geometry=mesh.geometry;
  if(pieceCache.has(geometry))return pieceCache.get(geometry);
  const position=geometry.attributes.position,index=geometry.index;
  const parent=new Map(),keys=[];
  for(let i=0;i<position.count;i++) {
    const key=[position.getX(i),position.getY(i),position.getZ(i)].map(v=>Math.round(v*10000)).join(',');
    keys.push(key);parent.set(key,key);
  }
  function root(key) {
    while(parent.get(key)!==key) {parent.set(key,parent.get(parent.get(key)));key=parent.get(key);}
    return key;
  }
  const count=index?index.count:position.count;
  const vertex=i=>index?index.getX(i):i;
  for(let i=0;i<count;i+=3) {
    const first=root(keys[vertex(i)]);
    for(let j=1;j<3;j++)parent.set(root(keys[vertex(i+j)]),first);
  }
  const groups=new Map();
  for(let i=0;i<count;i+=3) {
    const key=root(keys[vertex(i)]);
    if(!groups.has(key))groups.set(key,{indices:[],minY:Infinity,maxY:-Infinity,minX:Infinity,maxX:-Infinity});
    const group=groups.get(key);
    for(let j=0;j<3;j++) {
      const v=vertex(i+j),y=position.getY(v);
      group.indices.push(v);group.minY=Math.min(group.minY,y);group.maxY=Math.max(group.maxY,y);
      const x=position.getX(v);group.minX=Math.min(group.minX,x);group.maxX=Math.max(group.maxX,x);
    }
  }
  const pieces=[...groups.values()];
  pieceCache.set(geometry,pieces);return pieces;
}
// Bake the donor head into head-bone coordinates. Disconnected components
// let us reuse hair and brows without importing the donor's outfit.
const donorParts=new WeakMap();
function getDonorParts(asset) {
  if(!asset)return null;
  if(donorParts.has(asset))return donorParts.get(asset);
  const scene=asset.scene,head=scene.getObjectByName('head');
  scene.updateMatrixWorld(true);
  let mesh;
  scene.traverse(o=>{
    if(o.isMesh && /_Head(?:_\d+)?$/.test(o.name) &&
      (!mesh || o.geometry.attributes.position.count>mesh.geometry.attributes.position.count))mesh=o;
  });
  if(!head || !mesh)return null;
  const geometry=mesh.geometry.clone(),position=geometry.attributes.position;
  const inverse=head.matrixWorld.clone().invert(),point=new THREE.Vector3();
  for(let i=0;i<position.count;i++) {
    mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);
    position.setXYZ(i,point.x,point.y,point.z);
  }
  geometry.deleteAttribute('skinIndex');geometry.deleteAttribute('skinWeight');
  geometry.computeVertexNormals();
  const baked=new THREE.Mesh(geometry,mesh.material);
  const pieces=meshPieces(baked);
  const main=pieces.reduce((a,b)=>a.indices.length>b.indices.length?a:b);
  const bounds=piece=>{
    const box=new THREE.Box3();
    for(const i of piece.indices)box.expandByPoint(point.fromBufferAttribute(position,i));
    return box;
  };
  const parts={baked,pieces,main,bounds};
  donorParts.set(asset,parts);return parts;
}
function donorPart(socket,assets,source,kind,colour) {
  const parts=getDonorParts(assets.partModels?.[source]||assets.nativeSkins?.[source]);
  if(!parts)return false;
  const {baked,pieces,main,bounds}=parts;
  const candidates=pieces.filter(piece=>{
    if(kind==='face')return piece===main;
    if(piece===main)return false;
    const b=bounds(piece);
    if(kind==='bows')return b.min.y>.67 && b.max.z<.1;
    if(kind==='brows')return b.min.y>.37 && b.max.y<.72 && b.min.z>.22 && b.max.y>.48;
    return (b.max.y>.78 || (b.min.z<-.2 && b.max.y>.55)) && b.max.y-b.min.y>.13;
  });
  if(!candidates.length)return false;
  const geometry=baked.geometry.clone();
  geometry.setIndex(candidates.flatMap(piece=>piece.indices));
  geometry.userData.ownedAppearance=true;
  const part=new THREE.Mesh(geometry,baked.material);
  part.position.y=.11;
  if(kind==='face')tintSkin(part,colour);
  else if(kind!=='bows') colourMaterial(part,colour);
  socket.add(part);return true;
}
function addFaceParts(socket,assets,choice,hooded=false) {

  function parts(file) {
    const list=[];
    const scene=assets.legacyHeads?.[file]?.scene;
    scene?.updateMatrixWorld(true);
    scene?.traverse(o=>{if(o.isMesh)list.push(o);});
    return list;
  }
  function add(mesh,colour,filter) {
    if(!mesh)return;
    const copy=mesh.clone(false);
    mesh.matrixWorld.decompose(copy.position,copy.quaternion,copy.scale);
    if(filter) {
      const indices=meshPieces(mesh).filter(filter).flatMap(piece=>piece.indices);
      if(!indices.length)return;
      copy.geometry=mesh.geometry.clone();copy.geometry.setIndex(indices);
      copy.geometry.userData.ownedAppearance=true;
    }
    if(colour!==undefined)colourMaterial(copy,colour);
    socket.add(copy);
  }
  if(choice.type==='skelly') {
    const bone=(boneColours.find(x=>x.id===choice.boneColour)||boneColours[0]).colour;
    const glow=(eyeColours.find(x=>x.id===choice.eyeColour)||eyeColours[0]).colour;
    const list=parts('skull.glb');add(list[0],bone);add(list[1]);
    for(const x of [-.21,.21]) {
      const eye=new THREE.Mesh(new THREE.SphereGeometry(.095,10,8),
        new THREE.MeshStandardMaterial({color:glow,emissive:glow,emissiveIntensity:2}));
      eye.material.userData.ownedAppearance=true;
      eye.position.set(x,.47,.46);socket.add(eye);
    }
    return;
  }
  const skin=(skinColours.find(x=>x.id===choice.skinColour)||skinColours[0]).colour;
  const hair=(hairColours.find(x=>x.id===choice.hairColour)||hairColours[0]).colour;
  // Helmet heads have an open scalp. Use the complete unhelmeted head meshes
  // so bald characters remain closed from every angle.
  const face=faces.find(f=>f.id===choice.face)||faces[0];
  const list=parts(face.file||faces[0].file);
  // The face choice changes the nose and mouth. Eye shape follows the
  // character type independently of hair, brows and facial hair.
  const eyes=parts(choice.type==='female'?'mageHeadA.glb':'knightHeadA.glb');
  if(!face.source || !donorPart(socket,assets,face.source,'face',skin))add(list[0],skin);
  add(eyes[1]);
  // The legacy heads provide separate KayKit brow, hair and beard meshes.
  const browSource=eyebrows.find(v=>v.id===choice.eyebrows)?.source;
  const hairSource=hairs.find(v=>v.id===choice.hair)?.source;
  if(browSource)donorPart(socket,assets,browSource,'brows',hair);
  else if(choice.eyebrows==='bold')
    add(parts('barbarianHeadA.glb')[2],hair,p=>p.minY>.45);
  else if(choice.eyebrows==='angled')
    add(parts('knightHeadA.glb')[2],hair,p=>p.minY>.45 && p.maxY<.8);
  else if(choice.eyebrows!=='none')
    add(parts('mageHeadA.glb')[2],hair);
  if(!hooded && choice.hair==='afro')socket.add(makeAfro(hair));
  if(!hooded && hairSource)donorPart(socket,assets,hairSource,'hair',hair);
  if(!hooded && choice.hair==='short')add(parts('knightHeadA.glb')[2],hair,p=>p.maxY>.8);
  if(!hooded && choice.hair==='swept')add(parts('rogueHeadA.glb')[2],hair);
  if(!hooded && choice.hair==='long')add(parts('mageHeadA.glb')[3],hair);
  if(choice.facialHair==='beard') {
    add(parts('barbarianHeadA.glb')[2],hair,p=>p.minY<-.02 && p.maxY<.45);
  } else if(choice.facialHair==='goatee') {
    const before=socket.children.length;
    add(parts('barbarianHeadA.glb')[2],hair,p=>p.minY<-.02 && p.maxY<.45);
    const goatee=socket.children[before];
    if(goatee){goatee.scale.x*=.45;goatee.scale.y*=.7;goatee.position.z+=.035;}
  } else if(choice.facialHair==='moustache') {
    const before=socket.children.length;
    add(parts('mageHeadA.glb')[2],hair);
    const moustache=socket.children[before];
    if(moustache) {
      moustache.scale.x*=.8;moustache.position.y-=.27;moustache.position.z+=.04;
    }
  }
}
// Bake the accessory's rest pose into head-local coordinates. The source
// glasses are skinned, while the driver's sunglasses are rigid.
const accessoryCache=new WeakMap();
function attachAccessory(head,assets,kind,offset) {
  const source=assets.accessories?.[kind];
  if(!head || !source)return;
  let accessory=accessoryCache.get(source);
  if(!accessory) {
    source.scene.updateMatrixWorld(true);
    const node=source.scene.getObjectByName(kind==='glasses'?'Protagonist_A_Glasses':kind==='loreGlasses'?'Lorekeeper_Glasses':kind==='witchGlasses'?'Witch_Glasses':'Driver_Sunglasses');
    const sourceHead=source.scene.getObjectByName('head');
    if(!node || !sourceHead)return;
    const point=new THREE.Vector3(),inverse=sourceHead.matrixWorld.clone().invert();
    accessory=new THREE.Group();
    const material=m=>{
      if(kind==='sunglasses' || !/glass/i.test(m.name))return m;
      const lens=m.clone();lens.transparent=true;lens.opacity=.22;lens.depthWrite=false;return lens;
    };
    node.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const geometry=mesh.geometry.clone(),position=geometry.attributes.position;
      for(let i=0;i<position.count;i++) {
        mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);
        position.setXYZ(i,point.x,point.y,point.z);
      }
      geometry.deleteAttribute('skinIndex');geometry.deleteAttribute('skinWeight');
      geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
      accessory.add(new THREE.Mesh(geometry,Array.isArray(mesh.material)?mesh.material.map(material):material(mesh.material)));
    });
    accessoryCache.set(source,accessory);
  }
  const copy=accessory.clone(true),fit=fitOffsets(offset);
  copy.name='fitted-glasses';
  const placement=glassesPlacement(kind);
  copy.position.set(fit.x,fit.y+placement.y,fit.z+placement.z);
  copy.scale.x=placement.width;
  head.add(copy);
}
// Keep class equipment on the body while transferring the ancestry's head
// to the same KayKit skeleton. Class selection never changes ancestry.
function finishAppearance(scene,assets,saved) {
  const sealedHelmet=selectedSkin(saved).native==='Paladin' && saved.showHat;
  const ancestryModel=raceModel(saved);
  if(ancestryModel) {
    const source=assets.raceModels?.[ancestryModel]?.scene;
    let targetMesh;
    const heads=[];
    scene.traverse(o=>{if(o.isSkinnedMesh && !targetMesh)targetMesh=o;});
    source?.traverse(o=>{if(o.isSkinnedMesh && /_(Head|Skull|Jaw|Eyes)$/.test(o.name))heads.push(o);});
    if(targetMesh && heads.length) {
      const socket=scene.getObjectByName('custom-face');
      if(socket)socket.visible=false;
      scene.traverse(o=>{
        if(o.isMesh && /_(Head|Skull|Jaw|Eyes|Antlers)$/.test(o.name) &&
          !(saved.classId==='Rogue' && saved.showHat && o.name==='RogueHooded_Head'))o.visible=false;
      });
      if(saved.race==='skeleton' || saved.race==='werewolf') {
        const limbs=[];
        source?.traverse(o=>{if(o.isSkinnedMesh && /_(ArmLeft|ArmRight|LegLeft|LegRight)$/.test(o.name))limbs.push(o);});
        if(limbs.length===4) {
          scene.traverse(o=>{if(o.isMesh && /_(ArmLeft|ArmRight|LegLeft|LegRight)$/.test(o.name))o.visible=false;});
          for(const limb of limbs) {
            const bones=limb.skeleton.bones.map(b=>scene.getObjectByName(b.name));
            if(!bones.every(Boolean))continue;
            const copy=limb.clone(false);
            copy.bind(new THREE.Skeleton(bones,limb.skeleton.boneInverses.map(m=>m.clone())),limb.bindMatrix);
            if(saved.race==='skeleton')colourMaterial(copy,(boneColours.find(c=>c.id===saved.boneColour)||boneColours[0]).colour);
            scene.add(copy);
          }
        }
      }
      for(const sourceHead of sealedHelmet?[]:heads) {
        const bones=sourceHead.skeleton.bones.map(b=>scene.getObjectByName(b.name));
        if(!bones.every(Boolean))continue;
        const head=sourceHead.clone(false);
        head.bind(new THREE.Skeleton(bones,sourceHead.skeleton.boneInverses.map(m=>m.clone())),sourceHead.bindMatrix);
        if(saved.race==='orc')tintOrc(head,skinTint(saved));
        if(saved.race==='skeleton') {
          if(/_(Head|Skull|Jaw)$/.test(head.name))colourMaterial(head,(boneColours.find(c=>c.id===saved.boneColour)||boneColours[0]).colour);
          if(/_Eyes$/.test(head.name)) {
            const glow=(eyeColours.find(c=>c.id===saved.eyeColour)||eyeColours[0]).colour;
            const change=m=>{const copy=m.clone();copy.color.setHex(glow);copy.emissive.setHex(glow);
              copy.emissiveIntensity=1.5;copy.userData.ownedAppearance=true;return copy;};
            head.material=Array.isArray(head.material)?head.material.map(change):change(head.material);
          }
        }
        scene.add(head);
      }
    }
  }
  if(!sealedHelmet)attachAccessory(scene.getObjectByName('head'),assets,saved.accessory,saved.glassesOffset);
  return scene;
}
// Translate only headgear vertices in head-local coordinates. Moving a
// skinned mesh node alone has no effect on its bound vertices.
function fitHeadgear(scene,saved) {
  if(!saved.showHat)return;
  const fit=fitOffsets(saved.hatOffset);
  if(!fit.x && !fit.y && !fit.z)return;
  const head=scene.getObjectByName('head');
  if(!head)return;
  scene.updateMatrixWorld(true);
  scene.traverse(mesh=>{
    if(!mesh.isMesh || !mesh.visible)return;
    const isGear=/_(Hat|Helmet|HelmetVisor|BearHat|Hood|Crown|Headband|Antlers|Head_GhillieSuit)(?:_\d+)?$/.test(mesh.name);
    const hood=saved.classId==='Rogue' && /^RogueHooded_(Head|Mask)$/.test(mesh.name);
    if(!isGear && !hood)return;
    const inverse=(mesh.isSkinnedMesh?mesh.bindMatrix:mesh.matrixWorld).clone().invert();
    const transform=inverse.multiply(head.matrixWorld);
    const origin=new THREE.Vector3().applyMatrix4(transform);
    const delta=new THREE.Vector3(fit.x,fit.y,fit.z).applyMatrix4(transform).sub(origin);
    mesh.geometry=mesh.geometry.clone();
    mesh.geometry.userData.ownedAppearance=true;
    mesh.geometry.translate(delta.x,delta.y,delta.z);
    mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();
    if(mesh.isSkinnedMesh){mesh.boundingBox=null;mesh.boundingSphere=null;}
  });
}
function finishEquipment(scene,assets,saved) {
  finishAppearance(scene,assets,saved);
  fitHeadgear(scene,saved);
  return scene;
}
function attachPaladinHelmet(scene,assets) {
  const source=assets.partModels?.Paladin_with_Helmet?.scene;
  const helmets=[];
  source?.traverse(o=>{if(o.isSkinnedMesh && /_Helmet(?:_\d+)?$/.test(o.name))helmets.push(o);});
  for(const helmet of helmets) {
    const bones=helmet.skeleton.bones.map(b=>scene.getObjectByName(b.name));
    if(!bones.every(Boolean))continue;
    const copy=helmet.clone(false);
    copy.bind(new THREE.Skeleton(bones,helmet.skeleton.boneInverses.map(m=>m.clone())),helmet.bindMatrix);
    scene.add(copy);
  }
}
function humanClassFace(scene,assets,saved,model) {
  const headBone=scene.getObjectByName('head');
  if(!headBone)return;
  const colour=skinTint(saved);
  scene.traverse(o=>{
    if(!o.isMesh)return;
    if(/_Head$/.test(o.name)) {
      // The hood, face and antlers share the Druid head mesh. Keep the
      // hood's olive swatch and antler islands while replacing the face.
      if(model==='Druid' && saved.showHat) {
        const geometry=o.geometry.clone(),uv=geometry.attributes.uv,index=geometry.index,hood=[];
        const vertex=i=>index?index.getX(i):i;
        for(let i=0;i<(index?index.count:uv.count);i+=3) {
          const ids=[vertex(i),vertex(i+1),vertex(i+2)];
          const x=ids.reduce((sum,v)=>sum+uv.getX(v),0)/3;
          const y=ids.reduce((sum,v)=>sum+uv.getY(v),0)/3;
          if(x<.125 && y>.25 && y<.5)hood.push(...ids);
        }
        if(hood.length) {
          const copy=o.clone(false);copy.geometry=geometry;geometry.setIndex(hood);
          geometry.userData.ownedAppearance=true;copy.name='Druid_Hood';o.parent.add(copy);
        } else geometry.dispose();
        const indices=meshPieces(o).filter(p=>p.maxY>2.3 && (p.minX<-.6 || p.maxX>.6)).flatMap(p=>p.indices);
        if(indices.length) {
          const antlers=o.clone(false);antlers.geometry=o.geometry.clone();antlers.geometry.setIndex(indices);
          antlers.geometry.userData.ownedAppearance=true;antlers.name='Druid_Antlers';o.parent.add(antlers);
        }
      }
      o.visible=false;
    }
    if(/_(Glasses|Goggles)$/.test(o.name))o.visible=false;
    if(model==='Marksman' && (/_FaceNet$/.test(o.name) || /_NightvisionGoggles$/.test(o.name) ||
      (!saved.showHat && /_Head_GhillieSuit$/.test(o.name))))o.visible=false;
    if(!saved.showHat && /_(Hat|Helmet|Hood|Crown|Headband)(?:_\d+)?$/.test(o.name))o.visible=false;
    if(/_(ArmLeft|ArmRight|LegLeft|LegRight)$/.test(o.name) || (model==='Caveman' && /_Body$/.test(o.name)))tintSkin(o,colour);
  });
  const socket=new THREE.Group();socket.name='custom-face';socket.position.y=-.11;
  headBone.add(socket);addFaceParts(socket,assets,saved,headgearCoversHair(saved));
  if(model==='MagicalGirl' && saved.showHat)donorPart(socket,assets,'MagicalGirl','bows');
}
export function composeAppearance(assets, appearance) {
  const saved=withAppearanceDefaults(appearance),skin=selectedSkin(saved);
  if(skin.native) {
    const asset=assets.nativeSkins?.[skin.native];
    if(!asset)throw new Error('Character skin is not loaded: '+skin.native);
    const scene=clone(asset.scene);
    humanClassFace(scene,assets,saved,skin.native);
    if(skin.native==='Paladin' && saved.showHat) {
      const face=scene.getObjectByName('custom-face');
      if(face)face.visible=false;
      attachPaladinHelmet(scene,assets);
    }
    return {scene:finishEquipment(scene,assets,saved),animations:asset.animations};
  }
  // Skeleton is a race. The face compositor still uses its skull path internally.
  const choice={...saved,type:skin.race==='skeleton'?'skelly':saved.type};
  const outfit=skin.outfit==='Rogue' && saved.showHat?'Rogue_Hooded':skin.outfit;
  const base=assets[outfit]||assets.Mage;
  const boneBody=skin.outfit.startsWith('Bone_');
  const skellyFace=!!skin.skeleton || choice.type==='skelly' || boneBody;
  const nativeSkeleton=boneBody && skellyFace;
  const body=clone(base.scene);
  const hooded=outfit==='Rogue_Hooded' && choice.showHat;
  const legacyHead=!skellyFace && skin.legacyHead;
  const replaceArms=skellyFace!==boneBody;
  const colour=skinTint(choice);
  const cloth=(outfitColours.find(x=>x.id===choice.outfitColour)||outfitColours[0]).colour;
  body.traverse(o=>{
    if((isHead(o.name) && !hooded && !nativeSkeleton)||(replaceArms && /_(Arm|Leg)(Left|Right)$/.test(o.name)))o.visible=false;
    if(hooded && /_Head$/.test(o.name))o.userData.includeInBounds=true;
    if(legacyHead && /_Hat$/.test(o.name)) {
      o.visible=false;o.userData.cosmeticHidden=true;
    }
    if(!o.isMesh)return;
    if(!choice.showHat && /_(Hat|Helmet|HelmetVisor|BearHat|Hood)$/.test(o.name)) {
      o.visible=false;o.userData.cosmeticHidden=true;o.userData.includeInBounds=true;
    }
    if(hooded && /_Head$/.test(o.name)) {
      // The hood and the original face share one skinned mesh. Keep only
      // the hood island so the selected character supplies the face.
      const uv=o.geometry.attributes.uv;
      const indices=meshPieces(o).filter(piece=>{
        const i=piece.indices[0],x=uv.getX(i),y=uv.getY(i);
        return x>.14 && x<.22 && y>.28 && y<.44;
      }).flatMap(piece=>piece.indices);
      if(indices.length) {
        o.geometry=o.geometry.clone();o.geometry.setIndex(indices);
        o.geometry.userData.ownedAppearance=true;
      } else o.visible=false;
    }
    if(nativeSkeleton && /_(Head|Skull|Jaw|ArmLeft|ArmRight|LegLeft|LegRight)$/.test(o.name)) {
      const bone=(boneColours.find(x=>x.id===choice.boneColour)||boneColours[0]).colour;
      colourMaterial(o,bone);
    }
    if(nativeSkeleton && /_Eyes$/.test(o.name)) {
      const glow=(eyeColours.find(x=>x.id===choice.eyeColour)||eyeColours[0]).colour;
      const change=m=>{
        const copy=m.clone();copy.color.setHex(glow);copy.emissive.setHex(glow);
        copy.emissiveIntensity=1.5;copy.userData.ownedAppearance=true;return copy;
      };
      o.material=Array.isArray(o.material)?o.material.map(change):change(o.material);
    }
    if(!boneBody && !skellyFace && /_(Arm(Left|Right)|Leg(Left|Right)|Body)$/.test(o.name))tintSkin(o,colour);
    tintCloth(o,outfit,cloth);
  });
  if(saved.classId==='Warrior' && skin.id==='Warrior') {
    // The frontline warrior wears plate over the barbarian's sturdy limbs.
    const armour=[];
    assets.Knight.scene.traverse(o=>{
      if(o.isSkinnedMesh && /Knight_(Body|Cape)$/.test(o.name))armour.push(o);
    });
    if(armour.length===2) {
      body.traverse(o=>{if(/Barbarian_Body$/.test(o.name))o.visible=false;});
      for(const source of armour) {
        const bones=source.skeleton.bones.map(b=>body.getObjectByName(b.name));
        if(!bones.every(Boolean))continue;
        const copy=source.clone(false);
        copy.bind(new THREE.Skeleton(bones,source.skeleton.boneInverses.map(m=>m.clone())),source.bindMatrix);
        copy.name=source.name.replace('Knight_','Warrior_');
        tintCloth(copy,'Knight',cloth);
        body.add(copy);
      }
    }
  }
  const scene=new THREE.Group();scene.add(body);
  const headBone=body.getObjectByName('head');
  if(headBone && !nativeSkeleton) {
    const socket=new THREE.Group();socket.name='custom-face';
    socket.position.y=-.11;
    if(hooded) {
      socket.scale.set(.80,.88,.80);
      socket.position.y=.01;
      socket.position.z=-.035;
    }
    headBone.add(socket);
    if(legacyHead) {
      // Spooktober heads are rigid meshes. Attach them to the animated head bone.
      const source=assets[legacyHead].scene;
      source.updateMatrixWorld(true);
      source.traverse(o=>{
        if(!/character_(jack|witch)(Head|Hat)$/.test(o.name))return;
        if(/Hat$/.test(o.name) && /character_(jack|witch)Head$/.test(o.parent?.name||''))return;
        const part=o.clone(true);
        if(!choice.showHat)part.traverse(child=>{
          if(/Hat$/.test(child.name)){child.visible=false;child.userData.includeInBounds=true;}
        });
        o.matrixWorld.decompose(part.position,part.quaternion,part.scale);
        part.position.y-=.703711;
        socket.add(part);
      });
    } else addFaceParts(socket,assets,skellyFace?{...choice,type:'skelly'}:choice,hooded||headgearCoversHair(saved));
  }
  if(replaceArms) {
    const donor=clone((skellyFace?assets.Bone_Minion:assets.Ranger).scene);
    donor.traverse(o=>{
      if(o.isMesh) {
        o.visible=/_(Arm|Leg)(Left|Right)$/.test(o.name);
        if(o.visible&&!skellyFace)tintSkin(o,colour);
      }
      if(o.name)o.name=prefix+o.name;
    });
    scene.add(donor);
  }
  return {scene:finishEquipment(scene,assets,saved),animations:combinedClips(base.animations,replaceArms)};
}
