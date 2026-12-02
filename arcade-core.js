(function(){
"use strict";
const catalog=[
["typing","Fast Typing","Type with precision","⌨","solo"],
["2048","2048","Merge matching numbers","🔢","solo"],
["wordle","Daily Wordle","Guess today's word","🟩","solo"],
["mines","Minesweeper","Clear hidden mines","💣","solo"],
 ["snake","Snake Arena","Outgrow rival snakes","🐍","party"],
 ["combat","Monster Duel","Choose battle mode","⚔","party"],
["pong","Pong","Classic green-court Pong","🏓","party"],
["headsup","Heads Up","Guess under pressure","🎭","party"],
["uno","UNO-style Cards","","🃏","party"],
["ladders","Snakes & Ladders","Race to victory","🎲","party"]
];
const handlers={};
function byId(id){return document.getElementById(id)}
function node(tag,attrs,text){const el=document.createElement(tag);Object.entries(attrs||{}).forEach(([k,v])=>{if(k==="class")el.className=v;else if(k==="html")el.innerHTML=v;else if(k==="text")el.textContent=v;else el.setAttribute(k,v)});if(text!==undefined)el.textContent=text;return el}
function button(label,func,cls){const b=node("button",cls?{class:cls}:null,label);b.type="button";b.addEventListener("click",func);return b}
function clear(el){el.replaceChildren()}
function store(key,value){try{localStorage.setItem("rodspace.arcade."+key,JSON.stringify(value));localStorage.setItem("rodspace.arcade.sync."+key,String(Date.now()))}catch{}window.RodSpaceAccounts?.saveProgress(key,value)}
function read(key,fallback){try{const val=localStorage.getItem("rodspace.arcade."+key);return val===null?fallback:JSON.parse(val)}catch{return fallback}}
function highScore(key,value){const prev=Number(read(key,0))||0;if(value>prev){store(key,value);window.RodSpaceAccounts?.recordHighScore(key,value)}return Math.max(prev,value)}
function register(id,callback){handlers[id]=callback}
function mount(){
const id=new URL(location.href).searchParams.get("game");
const returnHref=new URL(location.href).searchParams.get("from")==="party"?"party.html":"./";
const info=catalog.find(game=>game[0]===id);
if(!info){location.replace(new URL("./",location.href).href);return null}
window.Arcade.returnHref=returnHref;
const returnButton=byId("arcade-return"),destination=returnHref==="party.html"?"Party Space":"Rod Space";
let returnTimer=0;
const resetReturnButton=()=>{returnButton.setAttribute("aria-pressed","false");returnButton.setAttribute("aria-label",`Activate return button. Click again within 3 seconds to return to ${destination}.`);returnButton.title=`Click twice within 3 seconds to return to ${destination}`;};
returnButton.addEventListener("click",()=>{if(returnButton.getAttribute("aria-pressed")==="true"){window.clearTimeout(returnTimer);location.href=returnHref;return}returnButton.setAttribute("aria-pressed","true");returnButton.setAttribute("aria-label",`Click again within 3 seconds to return to ${destination}.`);returnButton.title=`Click again within 3 seconds to return to ${destination}`;returnTimer=window.setTimeout(resetReturnButton,3000)});
document.querySelectorAll('a[href="./"]').forEach(link=>{link.href=returnHref;link.setAttribute("aria-label",returnHref==="party.html"?"Back to Party Space":"Back to Rod Space")});

document.body.dataset.game=id;
byId("gameTitle").textContent=info[1];
byId("gameDescription").textContent=info[2];
document.title=info[1]+" — Rod Space";
window.RodSpaceAccounts?.setActiveGame(id);
const game=byId("game");clear(game);
try{if(handlers[id])handlers[id](game);else game.textContent="This game is not available."}catch(e){console.error(e);game.textContent="Could not start. Reload to retry."}
return info;
}
window.Arcade={catalog,register,mount,byId,node,button,clear,read,store,highScore};
})();
