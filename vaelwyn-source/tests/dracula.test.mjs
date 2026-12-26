import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'vite';
import {parseAdminCommand} from '../src/admin-commands.js';

test('Dracula commands use the human-sized vampire profile',async()=>{
 const server=await createServer({configFile:false,server:{middlewareMode:true},appType:'custom'});
 try{
 const {regions}=await server.ssrLoadModule('/src/encounters.js');
 const command=parseAdminCommand('/spawn dracula 2');
 const profile=regions.humanoids.elites.find(e=>e.id===command.entity);
 assert.equal(command.count,2);
 assert.equal(profile.model,'dracula');
 assert.ok(profile.height>=1.8&&profile.height<=2.1);
 assert.equal(profile.tint,undefined);
 const glb=readFileSync(new URL('../public/packs/kaykit-characters/Vampire.glb',import.meta.url));
 const json=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString());
 const meshes=json.meshes.map(m=>m.name);
 for(const part of ['Vampire_Head','Vampire_Body','Vampire_WingLeft','Vampire_WingRight'])
  assert.ok(meshes.includes(part),part);
 }finally{await server.close();}
});
