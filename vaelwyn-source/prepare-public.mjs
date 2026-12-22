import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const here=fileURLToPath(new URL('.',import.meta.url));
const runtime=join(here,'../vaelwyn-mini');
const stage=join(here,'.build-public');
await rm(stage,{recursive:true,force:true});
await mkdir(join(stage,'assets'),{recursive:true});
for(const entry of await readdir(join(runtime,'assets'),{withFileTypes:true})) {
  if(entry.isDirectory())await cp(join(runtime,'assets',entry.name),join(stage,'assets',entry.name),{recursive:true});
}
for(const dir of ['packs','effects','game-assets','hollowmere-kit'])await cp(join(runtime,dir),join(stage,dir),{recursive:true});
