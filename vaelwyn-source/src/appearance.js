import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { faces,skinColours,hairColours,outfitColours,boneColours,eyeColours,withAppearanceDefaults } from './character-options.js';

export const outfits = [
  {id:'Mage',label:'Mage'}, {id:'Rogue',label:'Rogue'},
  {id:'Rogue_Hooded',label:'Rogue Hooded'}, {id:'Knight',label:'Knight'},
  {id:'Barbarian',label:'Barbarian'}, {id:'Ranger',label:'Ranger'},
  {id:'Bone_Minion',label:'Bone Minion'}, {id:'Bone_Mage',label:'Bone Mage'},
  {id:'Bone_Rogue',label:'Bone Rogue'}, {id:'Bone_Warrior',label:'Bone Warrior'}
];

// Skins share the class animation set and equipment behaviour.
export const classes=[
  {id:'Mage',label:'Mage',skins:[
    {id:'Mage',label:'Mage',outfit:'Mage'},
    {id:'SkeletonMage',label:'Skelly Mage',outfit:'Bone_Mage',skeleton:true},
    {id:'Witch',label:'Witch',outfit:'Mage',legacyHead:'LegacyWitch'},
    {id:'Jack',label:'Jack',outfit:'Mage',legacyHead:'LegacyJack'},
  ]},
  {id:'Rogue',label:'Rogue',skins:[
    {id:'Rogue',label:'Rogue',outfit:'Rogue'},
    {id:'Hooded',label:'Hooded Rogue',outfit:'Rogue_Hooded'},
    {id:'SkeletonRogue',label:'Skelly Rogue',outfit:'Bone_Rogue',skeleton:true}
  ]},
  {id:'Knight',label:'Knight',skins:[
    {id:'Knight',label:'Knight',outfit:'Knight'},
    {id:'BoneWarrior',label:'Skelly Warrior',outfit:'Bone_Warrior',skeleton:true},
  ]},
  {id:'Barbarian',label:'Barbarian',skins:[
    {id:'Barbarian',label:'Barbarian',outfit:'Barbarian'},
    {id:'BoneMinion',label:'Skelly Minion',outfit:'Bone_Minion',skeleton:true}
  ]},
  {id:'Ranger',label:'Ranger',skins:[
    {id:'Ranger',label:'Ranger',outfit:'Ranger'}
  ]}
];
export function selectedSkin(appearance) {
  const legacy={SkellyWarrior:'Knight',SkellyMinion:'Barbarian'};
  const cls=classes.find(c=>c.id===(legacy[appearance.classId]||appearance.classId))||classes[0];
  return cls.skins.find(s=>s.id===appearance.skinId)||cls.skins[0];
}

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
    if(!groups.has(key))groups.set(key,{indices:[],minY:Infinity,maxY:-Infinity});
    const group=groups.get(key);
    for(let j=0;j<3;j++) {
      const v=vertex(i+j),y=position.getY(v);
      group.indices.push(v);group.minY=Math.min(group.minY,y);group.maxY=Math.max(group.maxY,y);
    }
  }
  const pieces=[...groups.values()];
  pieceCache.set(geometry,pieces);return pieces;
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
  const list=parts(face.file);
  // The face choice changes the nose and mouth. Eye shape follows the
  // character type independently of hair, brows and facial hair.
  const eyes=parts(choice.type==='female'?'mageHeadA.glb':'knightHeadA.glb');
  add(list[0],skin);add(eyes[1]);
  // The legacy heads provide separate KayKit brow, hair and beard meshes.
  if(choice.eyebrows==='bold')
    add(parts('barbarianHeadA.glb')[2],hair,p=>p.minY>.45);
  else if(choice.eyebrows==='angled')
    add(parts('knightHeadA.glb')[2],hair,p=>p.minY>.45 && p.maxY<.8);
  else if(choice.eyebrows!=='none')
    add(parts('mageHeadA.glb')[2],hair);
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
export function composeAppearance(assets, appearance) {
  const choice=withAppearanceDefaults(appearance),skin=selectedSkin(choice);
  const base=assets[skin.outfit]||assets.Mage;
  const boneBody=skin.outfit.startsWith('Bone_');
  const skellyFace=!!skin.skeleton || choice.type==='skelly' || boneBody;
  const nativeSkeleton=boneBody && skellyFace;
  const body=clone(base.scene);
  const hooded=skin.outfit==='Rogue_Hooded' && choice.showHat;
  const legacyHead=!skellyFace && skin.legacyHead;
  const replaceArms=skellyFace!==boneBody;
  const colour=(skinColours.find(x=>x.id===choice.skinColour)||skinColours[0]).colour;
  const cloth=(outfitColours.find(x=>x.id===choice.outfitColour)||outfitColours[0]).colour;
  body.traverse(o=>{
    if((isHead(o.name) && !hooded && !nativeSkeleton)||(replaceArms && /_(Arm|Leg)(Left|Right)$/.test(o.name)))o.visible=false;
    if(skin.outfit==='Rogue_Hooded' && /_Head$/.test(o.name))o.userData.includeInBounds=true;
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
    tintCloth(o,skin.outfit,cloth);
  });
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
    } else addFaceParts(socket,assets,skellyFace?{...choice,type:'skelly'}:choice,hooded);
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
  return {scene,animations:combinedClips(base.animations,replaceArms)};
}
