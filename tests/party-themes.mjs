
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
const base=process.env.PARTY_TEST_URL || 'http://127.0.0.1:47341';
const out=process.env.PARTY_TEST_OUTPUT || '/private/tmp/party-themes-qa';
await fs.mkdir(out,{recursive:true});
const profile=await fs.mkdtemp('/private/tmp/rr-browser-');
const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let socket;
try{
 let port;
 for(let i=0;i<60;i++){try{port=(await fs.readFile(profile+'/DevToolsActivePort','utf8')).split('\n')[0];break}catch{await wait(100)}}
 const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 socket=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j});
 let seq=0;const pending=new Map(),errors=[];
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
 socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p?.reject(Error(JSON.stringify(m.error)));else p?.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
 const js=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result?.value;};
 const assert=(ok,msg)=>{if(!ok)throw Error(msg);console.log('PASS',msg)};
 const click=async text=>{assert(await js(`(()=>{const e=[...document.querySelectorAll('button,div')].find(e=>e.textContent.trim()===${JSON.stringify(text)});if(!e)return false;e.click();return true})()`),'click '+text);await wait(180)};
 await call('Runtime.enable');await call('Page.enable');
 const games=[
 ['truth-or-dare',"startCat('fun'); revealTask('truth')",4,1],
 ['whos-more-likely',"startCategory('school')",6,2],
 ['would-you-rather',"startGame('social')",4,1],
 ['cards-against-boredom',"validateAndStart()",0,0],
 ['shit-spiral',"document.querySelector('#single-player').click()",0,0]
 ];
 for(const [name,start,safeCount,matureCount] of games.filter(g=>!process.env.PARTY_TEST_GAME || g[0]===process.env.PARTY_TEST_GAME)){
  for(const width of [1280,390]){
   await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<500});
   await call('Page.navigate',{url:base+'/'+name+'.html'});await wait(700);
   assert(await js("(()=>{const e=document.querySelector('#party-theme-toggle');if(!e)return false;const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()"),name+' theme switch is visible and clickable');
   assert(await js("(()=>{const e=document.querySelector('#party-return');return e && e.textContent==='R' && e.getBoundingClientRect().width>=44})()"),name+' has R return button');
   assert(await js("(()=>{const e=document.querySelector('.party-menu-art');return e && e.complete && e.naturalWidth>0})()"),name+' menu art loads');
   const screenshot=async suffix=>{const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});await fs.writeFile(out+'/'+name+'-'+width+'-'+suffix+'.png',Buffer.from(shot.data,'base64'));};
   for(const theme of ['light','dark']){
    await js(`window.PartyPreferences.setTheme('${theme}')`);await wait(200);
    assert(await js(`document.documentElement.dataset.partyTheme==='${theme}'`),name+' uses '+theme);
    assert(await js('document.documentElement.scrollWidth <= innerWidth'),name+' home '+width+' '+theme+' no overflow');
    const bg=await js('getComputedStyle(document.body).backgroundColor');
    const channels=bg.match(/\d+/g).slice(0,3).map(Number);
    assert(theme==='light'?channels.every(c=>c>180):channels.every(c=>c<100),name+' '+theme+' palette has correct luminance');
    await screenshot(theme+'-home');
   }
   await js("document.querySelector('#party-theme-toggle').click()");
   assert(await js("localStorage.getItem('rodspace.arcade.theme')==='light'"),name+' switch persists');
   await call('Page.reload');await wait(500);
   assert(await js("document.documentElement.dataset.partyTheme==='light'"),name+' theme survives reload');
   if(matureCount){
    assert(await js("[...document.querySelectorAll('[data-mature-deck]')].every(e=>getComputedStyle(e).display==='none')"),name+' mature decks hidden initially');
    assert(await js("!window.PartyPreferences.matureDecksVisible()"),name+' hidden state initially');
    assert(await js("(()=>{const e=document.querySelector('[data-mature-deck]');e.focus();return document.activeElement!==e})()"),name+' hidden decks cannot receive focus');
    await js(name==='truth-or-dare'?"startCat('sus')":name==='whos-more-likely'?"startCategory('freaky')":"startGame('18plus')");
    assert(await js("!document.querySelector('#rod-password-gate')"),name+' hidden decks cannot start directly');
    const point=await js("(()=>{const r=document.querySelector('[data-deck-unlock]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
    const tap=async()=>{await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});};
    for(let i=0;i<4;i++)await tap();
    assert(await js("!window.PartyPreferences.matureDecksVisible()"),name+' four taps do not reveal');
    await tap();
    assert(await js("window.PartyPreferences.matureDecksVisible()"),name+' fifth tap reveals');
    assert(await js(`[...document.querySelectorAll('[data-mature-deck]')].filter(e=>getComputedStyle(e).display!=='none').length===${matureCount}`),name+' all mature decks revealed');
    assert(await js("!document.querySelector('#rod-password-gate')"),name+' unlock has no confirmation');
    await js("document.querySelector('[data-mature-deck]').click()");await wait(100);
    assert(await js("!!document.querySelector('#rod-password-gate')"),name+' still requires existing password');
    if(name==='truth-or-dare' && width===1280){
     await js("window.PartyPreferences.setTheme('dark');document.querySelector('#rod-password-gate').getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=0})");
     const lights=()=>js("['::before','::after'].map(p=>{const s=getComputedStyle(document.querySelector('#rod-password-gate'),p);return [s.transform,s.opacity,s.animationName]})");
     const first=await lights();await screenshot('siren-left');
     await js("document.querySelector('#rod-password-gate').getAnimations({subtree:true}).forEach(a=>a.currentTime=2500)");
     const second=await lights();await screenshot('siren-right');
     assert(first.every((v,i)=>v[0]!==second[i][0] && v[1]!==second[i][1]),'siren lights move and alternate brightness');
     await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
     assert((await lights()).every(v=>v[2]==='none'),'siren motion respects reduced motion');
     await call('Emulation.setEmulatedMedia',{features:[]});
    }
    await js("[...document.querySelectorAll('#rod-password-gate button')].find(e=>e.textContent==='Cancel').click()");
    await call('Page.reload');await wait(500);
    assert(await js("!window.PartyPreferences.matureDecksVisible()"),name+' reload hides decks again');
   }
   if(name==='cards-against-boredom'){
    assert(await js("[...document.querySelectorAll('.pack-option')].filter(e=>e.textContent.includes('16+') && e.getBoundingClientRect().height>0).length===2"),'Cards Against Boredom packs remain visible');
   }
   if(name==='cards-against-boredom'){await js("setMode('multi')");await screenshot('multiplayer-menu');assert(await js('document.documentElement.scrollWidth <= innerWidth'),'multiplayer setup fits');await js("setMode('single')");}
   await js(start);await wait(250);
   if(name==='cards-against-boredom')assert(await js("document.querySelector('#scoreboard').getBoundingClientRect().top>document.querySelector('#party-return').getBoundingClientRect().bottom"),'return button does not cover scores');
   for(const theme of ['light','dark']){
    await js(`window.PartyPreferences.setTheme('${theme}')`);await wait(200);
    assert(await js('document.documentElement.scrollWidth <= innerWidth'),name+' round '+width+' '+theme+' no overflow');
    await screenshot(theme+'-round');
   }
   if(width===1280){
    const before=await js('location.href');
    await js("document.querySelector('#party-return').click()");
    assert(await js("document.querySelector('#party-return').getAttribute('aria-pressed')==='true'"),name+' first return click arms button');
    assert(await js('location.href')===before,name+' first return click keeps game open');
    await wait(3100);
    assert(await js("document.querySelector('#party-return').getAttribute('aria-pressed')==='false'"),name+' return confirmation expires');
    await js("document.querySelector('#party-return').click();document.querySelector('#party-return').focus()");
    await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r',unmodifiedText:'\r'});
    await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    await wait(700);
    const returnedPath=await js('location.pathname');
    assert(returnedPath===new URL(base+'/').pathname,name+' second activation returns to Rod Space: '+returnedPath);
   }
  }
 }
 await js("window.PartyPreferences.setTheme('system')");
 for(const value of ['light','dark']){
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value}]});await wait(150);
  assert(await js(`document.documentElement.dataset.partyTheme==='${value}'`),'System theme follows '+value);
 }
 assert(errors.length===0,'no runtime errors '+errors.join('; '));
 console.log('Artifacts:',out);
}finally{socket?.close();chrome.kill();await wait(250);await fs.rm(profile,{recursive:true,force:true}).catch(()=>{});}
