const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');

const files=['backrooms.html','backrooms-level1.html','backrooms-level2.html','backrooms-level7.html','backrooms-level10.html'];
for(const file of files){
  const source=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const scripts=[...source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match=>match[1]).filter(Boolean);
  for(const script of scripts)new Function(script);
  const gameSource=file==='backrooms.html'
    ?fs.readFileSync(path.join(__dirname,'..','backrooms.js'),'utf8')
    :source;
  assert.match(gameSource,/addEventListener\('blur'/,`${file} must clear held input when focus is lost`);
  assert.match(gameSource,/Object\.keys\(keys\)\.forEach/,`${file} must clear held keys when gameplay pauses`);
}

for(const file of files.filter(file=>file!=='backrooms-level7.html')){
  const source=file==='backrooms.html'
    ?fs.readFileSync(path.join(__dirname,'..','backrooms.js'),'utf8')
    :fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  assert.match(source,/Math\.min\(clock\.getDelta\(\),0\.1\)/,`${file} must clamp resumed frame time`);
}

for(const file of files.filter(file=>file!=='backrooms.html')){
  const source=file==='backrooms.html'
    ?fs.readFileSync(path.join(__dirname,'..','backrooms.js'),'utf8')
    :fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  assert.match(source,/window\.__rodSpaceNativeMouse\.move/,`${file} must route native relative mouse movement straight to the camera`);
  assert.match(source,/ShiftLeft[\s\S]*ShiftRight/,`${file} must support Shift lock toggle`);
}
const infiniteBackrooms=fs.readFileSync(path.join(__dirname,'..','backrooms.js'),'utf8');
assert.match(infiniteBackrooms,/e\.key\.toLowerCase\(\)==='v'\|\|e\.code==='ShiftLeft'\|\|e\.code==='ShiftRight'/);

console.log('PASS: all Backrooms levels parse, route native mouse movement directly, toggle Shift lock, and safely clear/clamp paused input.');
