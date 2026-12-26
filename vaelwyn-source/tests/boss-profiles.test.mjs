import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'vite';
import {parseAdminCommand} from '../src/admin-commands.js';

function glb(path){
 const b=readFileSync(new URL('../public/'+path,import.meta.url));
 return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
}
function hips(gltf){
 return gltf.nodes.find(n=>n.name==='hips')?.translation?.[1];
}

test('each boss command selects a distinct model with matching rig proportions',async()=>{
 const server=await createServer({configFile:false,server:{middlewareMode:true},appType:'custom'});
 try{
  const {regions}=await server.ssrLoadModule('/src/encounters.js');
  const profiles=Object.values(regions).flatMap(r=>r.elites);
  const models={
   golem:['Skeleton_Golem','large'],ice:['FrostGolem','large'],
   demon:['Tiefling','medium'],dracula:['Vampire','medium'],
   goblinChief:['OrcBrute','large'],alpha:['Werewolf_Wolf','medium']
  };
  assert.equal(new Set(profiles.map(p=>p.model)).size,6);
  for(const id of ['golem','ice','demon','dracula','gulk','alpha']){
   const command=parseAdminCommand('/spawn '+id);
   const p=profiles.find(p=>p.id===command.entity);
   assert.ok(p,id);
   const [file,rig]=models[p.model];
   const model=glb('packs/kaykit-characters/'+file+'.glb');
   const reference=glb(rig==='large'?'assets/animations/kaykit/Rig_Large_General.glb':
    'packs/kaykit-adventurers/Animations/gltf/Rig_Medium/Rig_Medium_General.glb');
   assert.ok(Math.abs(hips(model)-hips(reference))<.001,id+' rig');
   assert.ok(p.height>0,id+' height');
  }
 }finally{await server.close();}
});
