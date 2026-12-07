const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../rod-space-playtime.js"), "utf8");
const prefix = "rodspace.playtime.v1.";
const storage = new Map();
const get = key => JSON.parse(storage.get(prefix + key) || "null");
const set = (key, value) => storage.set(prefix + key, JSON.stringify(value));
function setup(game, options = {}) {
  let time = 0, focused = true, visible = "visible";
  const win = {}, doc = {}, intervals = [];
  class Element {
    constructor() { this.children = []; this.textContent = ""; this.dataset = {}; this.attributes = {}; }
    append(el) { this.children.push(el); }
    querySelector(selector) { return selector === ":scope > .rs-playtime" ? this.children.find(el => el.className === "rs-playtime") : null; }
    setAttribute(k,v) { this.attributes[k] = v; }
  }
  const art = new Element(), card = new Element();
  card.dataset.projectId = "pong";
  card.querySelector = s => s === ".rs-project-art" ? art : null;
  const document = {currentScript:{dataset:{game}},get visibilityState(){return visible;},hasFocus:()=>focused,
    addEventListener:(k,fn)=>doc[k]=fn,createElement:()=>new Element(),head:new Element(),body:new Element(),
    querySelectorAll:s=>s==="[data-project-id]"?[card]:[]};
  const context = vm.createContext({document,location:{search:options.search||""},navigator:{onLine:false},
    performance:{now:()=>time},crypto:{randomUUID:()=>"test-device"},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
    addEventListener:(k,fn)=>win[k]=fn, setInterval:(fn,delay)=>intervals.push({fn,delay}),
    requestAnimationFrame:fn=>fn(),MutationObserver:class {observe(){}},URLSearchParams,console});
  context.window=context;
  vm.runInContext(source,context);
  return {api:context.RodSpacePlaytime, art,
    tick(ms=5000){time+=ms;intervals.find(x=>x.delay===5000)?.fn();},
    hide(){visible="hidden";doc.visibilitychange();},
    show(){visible="visible";doc.visibilitychange();},
    blur(){focused=false;win.blur();},
    focus(){focused=true;win.focus();},
    close(ms=0){time+=ms;win.pagehide();}};
}
const first = setup("arcade",{search:"?game=pong"});
for(let i=0;i<12;i++) first.tick();
assert.equal(get("local.guest").pong,60000);
first.hide();
for(let i=0;i<12;i++) first.tick();
assert.equal(get("local.guest").pong,60000,"background time excluded");
first.show();
first.tick();
first.blur();
first.tick();
assert.equal(get("local.guest").pong,65000,"unfocused time excluded");
first.focus();
first.close(2500);
assert.equal(get("local.guest").pong,67500,"last partial interval retained");
const second=setup("arcade",{search:"?game=pong"});
second.tick();second.close();
assert.equal(get("local.guest").pong,72500,"time accumulates across sessions");
const home=setup("catalog");
assert.equal(home.art.children[0].textContent,"1m");
for(const [ms,label] of [[0,"0m"],[24*60000,"24m"],[59*60000,"59m"],[60*60000,"1h"],[90*60000,"1.5h"]])assert.equal(home.api.format(ms),label);
set("owner","user-a");set("local.user-a",{pong:60000});
set("remote.user-a",{"test-device":{pong:90000},"other-device":{pong:60000}});
const signedIn=setup("catalog");
assert.equal(signedIn.api.totals().pong,150000,"device totals add without double counting");
const more=setup("arcade",{search:"?game=pong"});more.tick();more.close();
assert.equal(get("local.user-a").pong,95000,"local counter continues from remote device baseline");
set("owner","user-b");assert.equal(setup("catalog").api.totals().pong,undefined,"accounts remain separate");
console.log("PASS: minutes, hours, zero, cumulative sessions, visibility, focus, offline persistence, per-device totals, account separation.");

