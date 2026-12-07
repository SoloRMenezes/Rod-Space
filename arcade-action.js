(function(){
"use strict";
const {register,node,button,highScore}=window.Arcade;
function canvas(root,w,h,cls){const c=node("canvas",{class:"game-canvas"+(cls?" "+cls:""),width:String(w),height:String(h),"aria-label":"Game playfield"});root.append(c);return c}
register("pong",function(root){
const menu=node("section",{class:"pong-mode-menu"}),lobby=node("section",{class:"pong-online-lobby"}),bar=node("div",{class:"toolbar pong-toolbar"}),msg=node("p",{class:"pong-sr-only",role:"status","aria-live":"polite"}),nameInput=node("input",{type:"text",maxlength:"18",placeholder:"Your Rod Space username or choose one","aria-label":"Your player name"}),roomList=node("div",{class:"pong-rooms"}),roomStatus=node("p",{class:"message",role:"status"}),homeBtn=button("Main menu",showModes,"secondary"),c=canvas(root,960,640,"pong-court"),ctx=c.getContext("2d");
const W=c.width,H=c.height,paddleH=92,paddleW=14;
let p1=H/2,p2=H/2,remoteY=H/2,frames=0,rallySpeed=4.5,ball={x:W/2,y:H/2,vx:4,vy:2,speed:4.5},a=0,b=0,active=false,request=0,last=0,keys={},pointer=null,mode="cpu",netRole="",roomHost=null,roomClient=null,roomWatch=null,rooms=[];
nameInput.value=window.RodSpaceAccounts?.user?window.RodSpaceAccounts.username:"";window.RodSpaceAccounts?.bindNameInput(nameInput);
menu.append(node("h2",{},"Choose how to play"),node("p",{},"Play alone, share one keyboard, or challenge someone online."),button("Singleplayer",()=>start("cpu")),button("LAN",()=>start("two"),"secondary"),button("Multiplayer",openLobby,"secondary"));
lobby.append(node("h2",{},"Multiplayer"),node("p",{},"Use your Rod Space account name, or choose a name before hosting or joining."),nameInput,button("Host room",hostRoom),button("Find rooms",findRooms,"secondary"),roomList,roomStatus,button("Back",showModes,"secondary"));
bar.append(msg,homeBtn);root.append(menu,lobby,bar,c);lobby.hidden=true;bar.hidden=true;c.hidden=true;
function showModes(){active=false;roomWatch?.();roomWatch=null;roomClient?.client.close?.();roomClient?.stop?.();roomClient=null;roomHost?.stop?.();roomHost=null;mode="cpu";netRole="";menu.hidden=false;lobby.hidden=true;bar.hidden=true;c.hidden=true;roomStatus.textContent="";roomList.replaceChildren()}
function start(nextMode){mode=nextMode;if(nextMode!=="online")netRole="local";menu.hidden=true;lobby.hidden=true;bar.hidden=false;c.hidden=false;a=0;b=0;frames=0;rallySpeed=4.5;serve(Math.random()<.5?-1:1);active=true;last=0;updateScores()}
function updateScores(){msg.textContent="Player 1: "+a+" · "+(mode==="cpu"?"Computer: ":"Player 2: ")+b+" · First to 7"}
function serve(dir){const speed=rallySpeed,angle=(Math.random()*.7-.35);ball={x:W/2,y:H/2,vx:dir*speed*Math.cos(angle),vy:speed*Math.sin(angle),speed};p1=H/2;p2=H/2;remoteY=H/2}
function returnFromPaddle(paddleY,direction){const offset=Math.max(-1,Math.min(1,(ball.y-paddleY)/(paddleH/2)));rallySpeed=Math.min(13,rallySpeed*1.055);ball.speed=rallySpeed;const angle=offset*.72;ball.vx=direction*ball.speed*Math.cos(angle);ball.vy=ball.speed*Math.sin(angle)}
function paddleImpactY(fromX,fromY,toX,toY,plane,direction){const crossed=direction<0?fromX>=plane&&toX<=plane:fromX<=plane&&toX>=plane;if(!crossed)return null;const progress=(plane-fromX)/(toX-fromX);return fromY+(toY-fromY)*progress}
function tick(dt){if(!active)return;const speed=6.4*dt;if(keys.KeyW)p1-=speed;if(keys.KeyS)p1+=speed;if(mode==="two"){if(keys.ArrowUp)p2-=speed;if(keys.ArrowDown)p2+=speed}else if(mode==="cpu"){p2+=Math.max(-3.8*dt,Math.min(3.8*dt,ball.y-p2))}else if(netRole==="host")p2=remoteY;else if(netRole==="guest"){if(keys.ArrowUp)remoteY-=speed;if(keys.ArrowDown)remoteY+=speed;if(pointer!==null)remoteY=pointer;remoteY=Math.max(paddleH/2,Math.min(H-paddleH/2,remoteY));roomClient?.client.send("pong-paddle",{y:remoteY});draw();return}if(pointer!==null&&mode!=="online")p1=pointer;p1=Math.max(paddleH/2,Math.min(H-paddleH/2,p1));p2=Math.max(paddleH/2,Math.min(H-paddleH/2,p2));const fromX=ball.x,fromY=ball.y;ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;if(ball.y<11){ball.y=11;ball.vy=Math.abs(ball.vy)}if(ball.y>H-11){ball.y=H-11;ball.vy=-Math.abs(ball.vy)}if(ball.vx<0){const impactY=paddleImpactY(fromX,fromY,ball.x,ball.y,49,-1);if(impactY!==null&&Math.abs(impactY-p1)<paddleH/2+10){ball.x=49;ball.y=impactY;returnFromPaddle(p1,1)}}else if(ball.vx>0){const impactY=paddleImpactY(fromX,fromY,ball.x,ball.y,W-49,1);if(impactY!==null&&Math.abs(impactY-p2)<paddleH/2+10){ball.x=W-49;ball.y=impactY;returnFromPaddle(p2,-1)}}if(ball.x<0||ball.x>W){if(ball.x<0)b++;else a++;updateScores();if(Math.max(a,b)>=7){active=false;msg.textContent=(a>b?"Player 1":mode==="cpu"?"Computer":"Player 2")+" wins! Final score "+a+" to "+b+".";if((a>b&&netRole!=="guest")||(b>a&&netRole==="guest"))window.RodSpaceAccounts?.recordWin("pong");if(mode==="online"&&netRole==="host")roomHost?.lan.broadcast("pong-state",{p1,p2,ball,a,b,active,msg:msg.textContent});return}serve(ball.x<0?1:-1)}if(mode==="online"&&netRole==="host"&&++frames%3===0)roomHost?.lan.broadcast("pong-state",{p1,p2,ball,a,b,active,msg:msg.textContent});}
function draw(){ctx.fillStyle="#06150a";ctx.fillRect(0,0,W,H);ctx.strokeStyle="#267b31";ctx.lineWidth=4;ctx.strokeRect(2,2,W-4,H-4);ctx.fillStyle="#17481f";ctx.font="700 112px monospace";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(a),W*.25,H*.5);ctx.fillText(String(b),W*.75,H*.5);ctx.fillStyle="#32943e";for(let y=20;y<H-20;y+=34)ctx.fillRect(W/2-2,y,4,17);ctx.fillStyle="#42cf4b";ctx.fillRect(24,p1-paddleH/2,paddleW,paddleH);ctx.fillRect(W-24-paddleW,p2-paddleH/2,paddleW,paddleH);ctx.beginPath();ctx.arc(ball.x,ball.y,10,0,Math.PI*2);ctx.fill()}
function loop(t){const dt=Math.min(2.5,(t-(last||t))/16.67);last=t;if(!document.hidden)tick(dt);draw();request=requestAnimationFrame(loop)}
document.addEventListener("keydown",e=>{if(["KeyW","KeyS","ArrowUp","ArrowDown"].includes(e.code)){e.preventDefault();keys[e.code]=true}});document.addEventListener("keyup",e=>{keys[e.code]=false});c.addEventListener("pointermove",e=>{if(e.pointerType==="mouse"&&e.buttons===0&&mode==="two")return;const rect=c.getBoundingClientRect();pointer=(e.clientY-rect.top)*H/rect.height});c.addEventListener("pointerdown",e=>{const rect=c.getBoundingClientRect();pointer=(e.clientY-rect.top)*H/rect.height;c.setPointerCapture(e.pointerId)});c.addEventListener("pointerup",()=>{pointer=null});
async function loadRooms(){if(globalThis.PartyRooms)return globalThis.PartyRooms;if(!globalThis.PartyLan)await new Promise((resolve,reject)=>{const script=document.createElement("script");script.src="party-lan.js";script.onload=resolve;script.onerror=()=>reject(Error("Could not load multiplayer support."));document.head.append(script)});return new Promise((resolve,reject)=>{const done=()=>resolve(globalThis.PartyRooms);addEventListener("partyroomsready",done,{once:true});const script=document.createElement("script");script.type="module";script.src="party-rooms.js";script.onerror=()=>reject(Error("Online rooms need an internet connection."));document.head.append(script)})}
function openLobby(){menu.hidden=true;lobby.hidden=false;bar.hidden=true;c.hidden=true;roomStatus.textContent="Enter a username or sign in, then host or find a room."}
function identity(){const name=nameInput.value.trim();if(!name){roomStatus.textContent="Enter a username, or sign in to use your Rod Space account name.";nameInput.focus();return""}return name}
async function hostRoom(){const name=identity();if(!name)return;roomStatus.textContent="Opening room…";try{const api=await loadRooms();roomHost=await api.createHost({game:"pong",name,onStatus:text=>roomStatus.textContent=text,onConnectionRequest:async()=>!netRole,onConnected:peer=>{netRole="host";mode="online";roomStatus.textContent="Player connected. First to 7 wins.";start("online")}});roomHost.lan.on("message",event=>{const packet=event.data||{};if(packet.type==="pong-paddle")remoteY=Number(packet.payload?.y)||H/2});roomStatus.textContent="Room open. Waiting for a player…"}catch(error){roomStatus.textContent="Could not host: "+error.message}}
async function findRooms(){const name=identity();if(!name)return;roomStatus.textContent="Looking for rooms…";try{const api=await loadRooms();roomWatch?.();roomWatch=await api.watch("pong",list=>{rooms=list;roomList.replaceChildren(...(list.filter(room=>(room.players||1)<2).map(room=>button("Join "+room.name,()=>joinRoom(room)))));if(!roomList.children.length)roomList.append(node("p",{},"No open rooms. Ask someone to host first."))},error=>roomStatus.textContent=error.message)}catch(error){roomStatus.textContent="Could not search: "+error.message}}
async function joinRoom(room){const name=identity();if(!name)return;roomStatus.textContent="Joining room…";try{const api=await loadRooms();roomClient=await api.join(room,{name,onStatus:text=>roomStatus.textContent=text});netRole="guest";mode="online";roomClient.client.on("message",event=>{const packet=event.data||{};if(packet.type==="pong-state"&&packet.payload){({p1,p2,ball,a,b,active}=packet.payload);updateScores();msg.textContent=packet.payload.msg||"Player 2 · arrows to move"}});start("online");netRole="guest";msg.textContent="Player 2 · use ↑ and ↓ to move."}catch(error){roomStatus.textContent="Could not join: "+error.message}}
request=requestAnimationFrame(loop);
});
register("snake",function(root){
let portrait=(window.innerWidth||1200)<640&&(window.innerHeight||800)>(window.innerWidth||1200),W=Math.max(1,window.innerWidth),H=Math.max(1,window.innerHeight),WORLD=8000,colors=["#00f5ff","#ff3cac","#ffee00","#bf5af2","#ff6b35","#62a0ff","#f6f7fb","#a3ff12","#ff4d6d"],bar=node("div",{class:"toolbar snake-toolbar"}),scoreEl=node("span",{class:"stat"}),bestEl=node("span",{class:"stat"}),status=node("p",{class:"snake-sr-only",role:"status","aria-live":"polite"}),startBtn=button("Restart",()=>{if(mode!=="online")restart();else if(netRole==="host")restart(true);else roomClient?.client.send("snake-restart",{})}),modeMenu=node("section",{class:"snake-mode-menu"}),lobby=node("section",{class:"snake-online-lobby"}),nameInput=node("input",{type:"text",maxlength:"18",placeholder:"Your Rod Space username or choose one","aria-label":"Your player name"}),roomList=node("div",{class:"snake-rooms"}),roomStatus=node("p",{class:"message",role:"status"});
let playerColour="#00f5ff";
try{
  const saved=localStorage.getItem("snake.playerColour");
  if(/^#[0-9a-f]{6}$/i.test(saved||""))playerColour=saved;
}catch{}
const colourPicker=node("fieldset",{class:"snake-colour-picker"});
colourPicker.append(node("legend",{},"Your snake"));
const swatches=node("div",{class:"snake-swatches"});
const colourNames=["Cyan","Pink","Gold","Purple","Orange","Blue","White","Lime","Red"];
const colourButtons=[];
for(const [index,colour] of colors.entries()){
  const swatch=button("",()=>selectColour(colour),"snake-swatch");
  swatch.style.setProperty("--swatch",colour);
  swatch.setAttribute("aria-label",colourNames[index]);
  swatch.dataset.colour=colour;
  colourButtons.push(swatch);swatches.append(swatch);
}
const customColour=node("input",{type:"color",value:playerColour,"aria-label":"Custom snake colour"});
customColour.addEventListener("input",()=>selectColour(customColour.value));
swatches.append(customColour);colourPicker.append(swatches);
function selectColour(colour){
  if(!/^#[0-9a-f]{6}$/i.test(colour))return;
  playerColour=colour.toLowerCase();customColour.value=playerColour;
  colourButtons.forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.colour===playerColour)));
  try{localStorage.setItem("snake.playerColour",playerColour);}catch{}
  const player=snakes.find(s=>s.humanId===localId)||snakes[0];
  if(player)player.colour=playerColour;
  if(mode==="online"&&netRole==="guest")roomClient?.client.send("snake-steer",{angle:targetAngle,boost:boostHeld,colour:playerColour});
  draw();
}
nameInput.value=window.RodSpaceAccounts?.user?window.RodSpaceAccounts.username:"";window.RodSpaceAccounts?.bindNameInput(nameInput);modeMenu.append(node("p",{class:"snake-eyebrow"},"ROD SPACE · ARENA"),node("h2",{},"Snake Arena"),node("p",{class:"snake-intro"},"Eat. Grow. Cut them off."),colourPicker,button("Play solo",startPlay),button("Play with a friend",openLobby,"secondary"),node("p",{class:"snake-controls"},"Mouse / WASD to steer · hold Space to boost and shed orbs"));lobby.append(node("h2",{},"Play a friend"),node("p",{},"Host a room on one device, then join it from the other."),nameInput,button("Host room",hostRoom),button("Find rooms",findRooms,"secondary"),roomList,roomStatus,button("Back",showMenu,"secondary"));
bar.append(scoreEl,bestEl,startBtn,button("Menu",showMenu,"secondary"));root.append(modeMenu,lobby,bar);lobby.hidden=true;bar.hidden=true;const board=node("div",{class:"snake-board-wrap","data-world-width":String(WORLD),"data-world-height":String(WORLD)}),c=canvas(board,W,H,"snake-court"),ctx=c.getContext("2d"),gameOver=node("div",{class:"snake-game-over",role:"status","aria-live":"polite",hidden:""}),joystick=node("div",{class:"snake-joystick","aria-hidden":"true"}),joystickKnob=node("span",{class:"snake-joystick-knob"});joystick.append(joystickKnob);board.append(gameOver,joystick);root.append(board,status);
let boostHeld=false;
let snakes=[],food=[],running=false,points=0,timer=0,targetAngle=0,stickPointer=null,stickOrigin=null,spawnProtection=0,camera={x:WORLD/2,y:WORLD/2,zoom:.9},lastFrame=0,mode="solo",netRole="",localId="host",roomHost=null,roomClient=null,roomWatch=null,networkFrame=0;
const arenaResize=new ResizeObserver(()=>{
  const rect=c.getBoundingClientRect();
  if(rect.width<1||rect.height<1)return;
  W=Math.round(rect.width);H=Math.round(rect.height);
  c.width=W;c.height=H;
  draw();
});
arenaResize.observe(board);
const random=(min,max)=>min+Math.random()*(max-min),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),angleDelta=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
function makeSnake(x,y,angle,index,length){const radius=snakeRadius(length),body=[];for(let d=0;d<length;d+=9)body.push({x:x-Math.cos(angle)*d,y:y-Math.sin(angle)*d});return{x,y,angle,targetAngle:angle,index,length,radius,body,alive:true,speed:index===0?190:random(145,180),score:0,humanId:index===0?"host":null}}
function snakeRadius(length){return Math.min(21,8+Math.sqrt(Math.max(0,length-260))*.32)}
function randomFood(){return{x:random(120,WORLD-120),y:random(120,WORLD-120),value:random(45,85),size:random(4,7),color:colors[Math.floor(Math.random()*colors.length)]}}
function addFood(count=1){for(let i=0;i<count;i++)food.push(randomFood())}
function spawnClear(candidate,others){
  const margin=48;
  for(const point of candidate.body){
    if(point.x<100||point.y<100||point.x>WORLD-100||point.y>WORLD-100)return false;
    for(const other of others){
      if(!other.alive||other.index===candidate.index)continue;
      const gap=candidate.radius+other.radius+margin;
      for(let j=0;j<other.body.length;j+=2){
        if(distance(point,other.body[j])<gap)return false;
      }
    }
  }
  return true;
}
function safeSnake(index,length,others,anchor){
  for(let attempt=0;attempt<180;attempt++){
    const angle=random(-Math.PI,Math.PI),orbit=random(800,2100);
    const x=attempt<100&&anchor?anchor.x+Math.cos(angle)*orbit:random(200,WORLD-200);
    const y=attempt<100&&anchor?anchor.y+Math.sin(angle)*orbit:random(200,WORLD-200);
    const candidate=makeSnake(x,y,random(-Math.PI,Math.PI),index,length);
    if(spawnClear(candidate,others))return candidate;
  }
  return null;
}
function spawnSnakes(){
  snakes=[makeSnake(WORLD/2,WORLD/2,random(-Math.PI,Math.PI),0,330)];
  snakes[0].colour=playerColour;
  for(let i=0;i<24;i++){
    const length=[260,340,450,580,720,880,1080,1300][i%8];
    const candidate=safeSnake(snakes.length,length,snakes,i<8?snakes[0]:null);
    if(candidate)snakes.push(candidate);
  }
}
function steerBot(s,dt){
  s.thinkIn=(s.thinkIn||0)-dt;
  if(s.thinkIn>0)return;
  s.thinkIn=.1;dt=.1;
  const nearby=snakes.filter(other=>other.alive&&other!==s);
  const larger=nearby.filter(other=>other.length>s.length*1.1);
  let desired=nearestFood(s);
  let prey=nearby.find(other=>other.index===s.preyIndex&&other.length<s.length*.7&&distance(s,other)<900);
  if(!prey)prey=nearby.filter(other=>other.length<s.length*.7&&distance(s,other)<650)
    .sort((a,b)=>distance(s,a)-distance(s,b))[0];
  const threatened=larger.some(other=>other.body.some((point,index)=>index%4===0&&distance(s,point)<300));
  if(prey&&!threatened){
    if(s.preyIndex!==prey.index){
      s.preyIndex=prey.index;s.orbitRadius=Math.max(85,s.length/(Math.PI*2)*.82);
      s.orbitSide=Math.random()<.5?-1:1;
    }
    const minRadius=prey.radius+s.radius*2+32;
    s.orbitRadius=Math.max(minRadius,s.orbitRadius-dt*3);
    const dx=s.x-prey.x,dy=s.y-prey.y,d=Math.max(1,Math.hypot(dx,dy));
    const radial=Math.max(-1,Math.min(1,(s.orbitRadius-d)/Math.max(35,s.orbitRadius*.5)));
    desired={x:s.x+(-dy/d*s.orbitSide+dx/d*radial)*200,
      y:s.y+(dx/d*s.orbitSide+dy/d*radial)*200};
  }else{
    s.preyIndex=null;
  }
  const goal=desired?Math.atan2(desired.y-s.y,desired.x-s.x):s.angle;
  const obstacles=[];
  for(const other of nearby){
    for(let j=0;j<other.body.length;j+=3){
      const point=other.body[j];
      if(distance(s,point)<650)obstacles.push({point,gap:s.radius+other.radius+18,weight:other.length>s.length?2.2:1});
    }
  }
  let bestAngle=s.angle,bestScore=-Infinity;
  for(let i=-6;i<=6;i++){
    const angle=s.angle+i*Math.PI/12;
    let score=Math.cos(angleDelta(angle,goal))*3-Math.abs(i)*.035;
    for(const t of [.22,.5,.9,1.5]){
      const blend=Math.min(1,t*3),heading=s.angle+angleDelta(s.angle,angle)*blend;
      const point={x:s.x+Math.cos(heading)*s.speed*t,y:s.y+Math.sin(heading)*s.speed*t};
      const edge=Math.min(point.x,point.y,WORLD-point.x,WORLD-point.y);
      if(edge<220)score-=Math.pow((220-edge)/60,2);
      for(const obstacle of obstacles){
        const clearance=distance(point,obstacle.point)-obstacle.gap;
        if(clearance<140)score-=obstacle.weight*Math.pow((140-clearance)/85,2)/(1+t);
      }
    }
    if(score>bestScore){bestScore=score;bestAngle=angle;}
  }
  s.targetAngle=bestAngle;
  s.boostCooldown=Math.max(0,(s.boostCooldown||0)-dt);
  s.boostTime=Math.max(0,(s.boostTime||0)-dt);
  const escape=threatened&&Math.abs(angleDelta(s.angle,bestAngle))<.8;
  const chase=prey&&!threatened&&distance(s,prey)>Math.max(180,(s.orbitRadius||100)*1.3);
  const clearPath=bestScore>-8&&Math.abs(angleDelta(s.angle,bestAngle))<.8;
  if(s.boostCooldown===0&&s.length>280&&clearPath&&(escape||chase)){
    s.boostTime=escape?.8:1.1;
    s.boostCooldown=3+Math.random()*2;
  }
  s.boostRequested=s.boostTime>0&&s.length>220&&clearPath;

}

function restart(online=false){boostHeld=false;clearInterval(timer);mode=online?"online":"solo";localId=netRole==="guest"?"guest":"host";snakes=[];food=[];points=0;targetAngle=0;stickPointer=null;spawnProtection=6;camera={x:WORLD/2,y:WORLD/2,zoom:.72};spawnSnakes();targetAngle=snakes[0].angle;steeringKeys.clear();if(mode==="online"&&netRole==="host")addGuestSnake();addFood(420);gameOver.hidden=true;running=true;lastFrame=0;status.textContent=mode==="online"?"Online match. Steer with the mouse, arrow keys or WASD.":"Steer with the mouse, arrow keys or WASD. Touch and drag to steer on a phone.";renderStats();draw();timer=setInterval(step,16)}
function renderStats(best=highScore("snake.best",points)){scoreEl.textContent="Score "+points;bestEl.textContent="Best "+best}
function setDirection(dx,dy){if(!dx&&!dy)return;targetAngle=Math.atan2(dy,dx);if(mode==="online"&&netRole==="guest")roomClient?.client.send("snake-steer",{angle:targetAngle,boost:boostHeld,colour:playerColour})}
function nearestFood(s){let best=null,bestDistance=Infinity;for(const orb of food){const d=distance(s,orb);if(d<bestDistance){best=orb;bestDistance=d}}return best}

function botSpeed(s,target){return target&&distance(s,target)<s.radius+target.size+110?Math.max(72,s.speed*.58):s.speed}
function collidesWithSnake(head,ignoreIndex){for(let i=0;i<snakes.length;i++){const other=snakes[i];if(!other.alive||i===ignoreIndex)continue;const gap=other.radius+snakes[ignoreIndex].radius*.8;for(let j=2;j<other.body.length;j+=2){const p=other.body[j];if(Math.abs(head.x-p.x)<gap&&Math.abs(head.y-p.y)<gap&&distance(head,p)<gap)return true}}return false}
function collectFood(s){for(let i=food.length-1;i>=0;i--){const orb=food[i];if(distance(s,orb)<s.radius+orb.size+2){s.length+=orb.value;s.radius=snakeRadius(s.length);food.splice(i,1);if(s.humanId) s.score+=10;if(s.humanId===localId)points+=10;addFood()}}}
function killSnake(s,respawnAt=0){
  if(!s.alive)return;
  s.alive=false;
  s.respawnAt=respawnAt;
  const total=Math.max(0,Number(s.length)||0);
  const count=Math.min(200,Math.ceil(total/55));
  const body=s.body?.length?s.body:[s];
  const distances=[0];
  for(let i=1;i<body.length;i++)distances.push(distances[i-1]+distance(body[i-1],body[i]));
  const trailLength=distances[distances.length-1];
  let segment=1,remaining=total;
  for(let i=0;i<count;i++){
    const along=trailLength*(i+.5)/count;
    while(segment<distances.length-1&&distances[segment]<along)segment++;
    const end=body[Math.min(segment,body.length-1)],start=body[Math.max(0,segment-1)];
    const segmentLength=distance(start,end);
    const t=segmentLength?Math.min(1,(along-distances[Math.max(0,segment-1)])/segmentLength):0;
    const value=i===count-1?remaining:total/count;
    remaining-=value;
    food.push({
      x:Math.max(40,Math.min(WORLD-40,start.x+(end.x-start.x)*t+random(-s.radius,s.radius))),
      y:Math.max(40,Math.min(WORLD-40,start.y+(end.y-start.y)*t+random(-s.radius,s.radius))),
      value,size:Math.min(11,4+Math.sqrt(value)*.3),color:s.colour||colors[s.index%colors.length]
    });
  }
}
function endGame(){running=false;clearInterval(timer);if(snakes[0]?.alive)killSnake(snakes[0]);const winner=snakes.find(s=>s.humanId&&s.alive)?.humanId||"",best=highScore("snake.best",points),result=mode==="solo"?"Run over":winner?(winner===localId?"You win!":"You lose."):"Draw";status.textContent=result+" Final score: "+points+".";gameOver.replaceChildren(node("strong",{},result),node("span",{},"Final score: "+points),node("small",{class:"snake-restart-hint"},"Click anywhere or press any key to restart"));gameOver.hidden=false;if(winner===localId)window.RodSpaceAccounts?.recordWin("snake");renderStats(best);draw();if(mode==="online"&&netRole==="host")broadcastState()}
function setBoost(active){
  boostHeld=active;
  if(mode==="online"&&netRole==="guest")roomClient?.client.send("snake-steer",{angle:targetAngle,boost:active,colour:playerColour});
}
function updateBoost(s,dt){
  const minimumLength=160;
  s.boosting=!!s.boostRequested&&s.length>minimumLength;
  if(!s.boosting){s.boostDropTime=0;return 1;}
  s.boostDropTime=(s.boostDropTime||0)+dt;
  while(s.boostDropTime>=.15&&s.length>minimumLength){
    s.boostDropTime-=.15;
    const value=Math.min(6,s.length-minimumLength);
    const tail=s.body[s.body.length-1]||s;
    s.length-=value;
    s.radius=snakeRadius(s.length);
    food.push({x:tail.x,y:tail.y,value,size:4.5,color:s.colour||colors[s.index%colors.length]});
  }
  s.boosting=s.length>minimumLength;
  return s.boosting?1.7:1;
}
function step(){if(!running||mode==="online"&&netRole==="guest")return;const now=performance.now(),dt=lastFrame?Math.min(.04,(now-lastFrame)/1000):.016;lastFrame=now;spawnProtection=Math.max(0,spawnProtection-dt);for(let i=0;i<snakes.length;i++){const s=snakes[i];if(!s.alive)continue;let target=null;if(s.humanId){if(s.humanId==="host"){s.targetAngle=targetAngle;s.boostRequested=boostHeld}}else{target=nearestFood(s);steerBot(s,dt)}const boost=updateBoost(s,dt),speed=(s.humanId?s.speed:botSpeed(s,target))*boost,turnRate=Math.min(s.humanId?5.8:5.6,speed/(s.radius*2)),turn=Math.max(-turnRate*dt,Math.min(turnRate*dt,angleDelta(s.angle,s.targetAngle)));s.angle+=turn;const dx=Math.cos(s.angle)*speed*dt,dy=Math.sin(s.angle)*speed*dt;s.x+=dx;s.y+=dy;if(s.x<60||s.y<60||s.x>WORLD-60||s.y>WORLD-60){if(s.humanId){killSnake(s);endGame();return}else killSnake(s,now+1400);continue}s.body.unshift({x:s.x,y:s.y});let trailLength=0;for(let j=1;j<s.body.length;j++){trailLength+=distance(s.body[j-1],s.body[j]);if(trailLength>=s.length){s.body.length=j+1;break}}collectFood(s)}
for(let i=0;i<snakes.length;i++){const a=snakes[i];if(!a.alive)continue;for(let j=i+1;j<snakes.length;j++){const b=snakes[j];if(!b.alive)continue;if(distance(a,b)<a.radius+b.radius){killSnake(a,now+1400);killSnake(b,now+1400);if(a.humanId||b.humanId){endGame();return}}}}
for(let i=0;i<snakes.length;i++){const s=snakes[i];if(!s.alive)continue;if(s.humanId&&spawnProtection===0&&collidesWithSnake(s,s.index)){killSnake(s);endGame();return}if(i>0&&collidesWithSnake(s,s.index))killSnake(s,now+1400)}
for(let i=1;i<snakes.length;i++){
  const bot=snakes[i];
  if(bot.humanId||bot.alive||now<(bot.respawnAt||0))continue;
  const replacement=safeSnake(i,random(300,1200),snakes,snakes[0]);
  if(replacement)snakes[i]=replacement;
  else bot.respawnAt=now+1000;
}
const player=snakes.find(x=>x.humanId===localId)||snakes[0],desiredZoom=Math.max(.42,.72-Math.max(0,player.length-330)/7500);camera.x+=(player.x-camera.x)*Math.min(1,dt*8);camera.y+=(player.y-camera.y)*Math.min(1,dt*8);camera.zoom+=(desiredZoom-camera.zoom)*Math.min(1,dt*2.2);points=player.score||0;renderStats();draw();if(mode==="online"&&netRole==="host"&&++networkFrame%6===0)broadcastState()}
function networkState(){return{snakes,food,camera,finished:!running,winner:snakes.find(s=>s.humanId&&s.alive)?.humanId||"",scores:Object.fromEntries(snakes.filter(s=>s.humanId).map(s=>[s.humanId,s.score||0]))}}
function broadcastState(){roomHost?.lan.broadcast("snake-state",networkState())}
function addGuestSnake(){
  const guest=safeSnake(snakes.length,330,snakes,snakes[0]);
  if(!guest)return false;
  guest.humanId="guest";guest.score=0;snakes.push(guest);return true;
}
function drawSnake(s){if(!s.alive||s.body.length<2)return;ctx.strokeStyle=s.colour||colors[s.index%colors.length];ctx.lineWidth=s.radius*2;ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();ctx.moveTo(s.body[s.body.length-1].x,s.body[s.body.length-1].y);for(let i=s.body.length-2;i>=0;i--)ctx.lineTo(s.body[i].x,s.body[i].y);ctx.stroke();ctx.fillStyle=s.colour||colors[s.index%colors.length];ctx.beginPath();ctx.arc(s.x,s.y,s.radius,0,Math.PI*2);ctx.fill();const px=-Math.sin(s.angle),py=Math.cos(s.angle),fx=Math.cos(s.angle),fy=Math.sin(s.angle);ctx.fillStyle="#02040a";for(const side of [-1,1]){ctx.beginPath();ctx.arc(s.x+fx*s.radius*.32+px*s.radius*.42*side,s.y+fy*s.radius*.32+py*s.radius*.42*side,Math.max(2,s.radius*.16),0,Math.PI*2);ctx.fill()}}
const orbGlows=new Map();
function orbGlow(colour){
  if(orbGlows.has(colour))return orbGlows.get(colour);
  const sprite=document.createElement("canvas");sprite.width=sprite.height=64;
  const brush=sprite.getContext("2d"),gradient=brush.createRadialGradient(32,32,1,32,32,32);
  gradient.addColorStop(0,colour+"bb");
  gradient.addColorStop(.25,colour+"66");
  gradient.addColorStop(1,colour+"00");
  brush.fillStyle=gradient;brush.fillRect(0,0,64,64);
  orbGlows.set(colour,sprite);return sprite;
}
function draw(){ctx.fillStyle="#04060e";ctx.fillRect(0,0,W,H);ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();ctx.translate(W/2-camera.x*camera.zoom,H/2-camera.y*camera.zoom);ctx.scale(camera.zoom,camera.zoom);const left=camera.x-W/(camera.zoom*2),right=camera.x+W/(camera.zoom*2),top=camera.y-H/(camera.zoom*2),bottom=camera.y+H/(camera.zoom*2);ctx.strokeStyle="#101b38";ctx.lineWidth=1/camera.zoom;const grid=120;for(let x=Math.max(0,Math.floor(left/grid)*grid);x<Math.min(WORLD,right);x+=grid){ctx.beginPath();ctx.moveTo(x,Math.max(0,top));ctx.lineTo(x,Math.min(WORLD,bottom));ctx.stroke()}for(let y=Math.max(0,Math.floor(top/grid)*grid);y<Math.min(WORLD,bottom);y+=grid){ctx.beginPath();ctx.moveTo(Math.max(0,left),y);ctx.lineTo(Math.min(WORLD,right),y);ctx.stroke()}ctx.strokeStyle="#19f9d8";ctx.lineWidth=24;ctx.strokeRect(0,0,WORLD,WORLD);for(const orb of food){if(orb.x<left-20||orb.x>right+20||orb.y<top-20||orb.y>bottom+20)continue;const glowSize=orb.size*4;ctx.drawImage(orbGlow(orb.color),orb.x-glowSize,orb.y-glowSize,glowSize*2,glowSize*2);ctx.fillStyle=orb.color;ctx.beginPath();ctx.arc(orb.x,orb.y,orb.size,0,Math.PI*2);ctx.fill()}snakes.forEach(drawSnake);ctx.restore()}
const steeringKeys=new Set();
const steeringMap={ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1],ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]};
function keyboardDirection(){
  let x=0,y=0;
  for(const key of steeringKeys){x+=steeringMap[key][0];y+=steeringMap[key][1];}
  setDirection(x,y);
}
function restartFinishedRun(){
  if(!root.isConnected||gameOver.hidden||!modeMenu.hidden||!lobby.hidden)return false;
  startBtn.click();
  return true;
}
root.addEventListener("click",event=>{
  if(event.target.closest?.("button,input,select,a"))return;
  restartFinishedRun();
});
document.addEventListener("keydown",event=>{
  if(!event.repeat&&restartFinishedRun()){event.preventDefault();return;}
  if(!running||!root.isConnected||event.target.closest?.("input,textarea,select"))return;
  if(event.code==="Space"){event.preventDefault();setBoost(true);return;}
  if(steeringMap[event.code]){event.preventDefault();steeringKeys.add(event.code);keyboardDirection();}
});
document.addEventListener("keyup",event=>{
  if(event.code==="Space"){setBoost(false);return;}
  if(!steeringMap[event.code])return;
  steeringKeys.delete(event.code);if(running)keyboardDirection();
});
window.addEventListener("blur",()=>{setBoost(false);steeringKeys.clear();releaseJoystick();});
function aimPointer(x,y){
  const player=snakes.find(s=>s.humanId===localId)||snakes[0];
  if(!player)return;
  const dx=x-(W/2+(player.x-camera.x)*camera.zoom);
  const dy=y-(H/2+(player.y-camera.y)*camera.zoom);
  if(Math.hypot(dx,dy)>14)setDirection(dx,dy);
}
function showMenu(){setBoost(false);root.dataset.screen="menu";running=false;clearInterval(timer);roomWatch?.();roomWatch=null;roomClient?.client.close?.();roomClient?.stop?.();roomClient=null;roomHost?.stop?.();roomHost=null;netRole="";modeMenu.hidden=false;lobby.hidden=true;bar.hidden=true;board.hidden=false;food=[];spawnSnakes();addFood(90);camera={x:WORLD/2,y:WORLD/2,zoom:.8};draw();roomStatus.textContent=""}
function startPlay(){root.dataset.screen="play";modeMenu.hidden=true;lobby.hidden=true;bar.hidden=false;board.hidden=false;restart()}
async function loadRooms(){if(globalThis.PartyRooms)return globalThis.PartyRooms;if(!globalThis.PartyLan)await new Promise((resolve,reject)=>{const script=document.createElement("script");script.src="party-lan.js";script.onload=resolve;script.onerror=()=>reject(Error("Could not load multiplayer support."));document.head.append(script)});return new Promise((resolve,reject)=>{const done=()=>resolve(globalThis.PartyRooms);addEventListener("partyroomsready",done,{once:true});const script=document.createElement("script");script.type="module";script.src="party-rooms.js";script.onerror=()=>reject(Error("Online rooms need an internet connection."));document.head.append(script)})}
function openLobby(){root.dataset.screen="lobby";modeMenu.hidden=true;lobby.hidden=false;bar.hidden=true;board.hidden=true;roomStatus.textContent="Enter a username, then host or find a room."}
function playerName(){const name=nameInput.value.trim();if(!name)roomStatus.textContent="Enter a username, or sign in to use your Rod Space account name.";return name}
async function hostRoom(){const name=playerName();if(!name)return;roomStatus.textContent="Creating room…";try{const api=await loadRooms();roomHost=await api.createHost({game:"snake",name,onStatus:text=>roomStatus.textContent=text,onConnectionRequest:async()=>netRole!=="host",onConnected:()=>{if(netRole==="host")return;netRole="host";localId="host";root.dataset.screen="play";modeMenu.hidden=true;lobby.hidden=true;bar.hidden=false;board.hidden=false;restart(true);roomStatus.textContent="Friend connected. Outgrow the other snake!";roomHost.lan.on("message",event=>{const packet=event.data||{};if(packet.type==="snake-steer"&&Number.isFinite(packet.payload?.angle)){const guest=snakes.find(s=>s.humanId==="guest");if(guest){guest.targetAngle=packet.payload.angle;guest.boostRequested=packet.payload.boost===true;if(/^#[0-9a-f]{6}$/i.test(packet.payload.colour||""))guest.colour=packet.payload.colour;}}if(packet.type==="snake-ready"&&/^#[0-9a-f]{6}$/i.test(packet.payload?.colour||"")){const guest=snakes.find(s=>s.humanId==="guest");if(guest)guest.colour=packet.payload.colour;}if(packet.type==="snake-restart")restart(true)})}});roomStatus.textContent="Room open. Waiting for a player…"}catch(error){roomStatus.textContent="Could not host: "+error.message}}
async function findRooms(){const name=playerName();if(!name)return;roomStatus.textContent="Looking for rooms…";try{const api=await loadRooms();roomWatch?.();roomWatch=await api.watch("snake",list=>{roomList.replaceChildren();const open=list.filter(room=>(room.players||1)<2);if(!open.length){roomList.append(node("p",{},"No open rooms. Ask someone to host first."));return}open.forEach(room=>roomList.append(button("Join "+room.name,()=>joinRoom(room))))},error=>roomStatus.textContent=error.message)}catch(error){roomStatus.textContent="Could not search: "+error.message}}
async function joinRoom(room){const name=playerName();if(!name)return;roomStatus.textContent="Joining room…";try{const api=await loadRooms();roomClient=await api.join(room,{name,onStatus:text=>roomStatus.textContent=text});root.dataset.screen="play";netRole="guest";localId="guest";mode="online";roomWatch?.();modeMenu.hidden=true;lobby.hidden=true;bar.hidden=false;board.hidden=false;running=true;gameOver.hidden=true;status.textContent="Online match. Steer with the mouse, arrow keys or WASD.";clearInterval(timer);timer=setInterval(()=>{if(mode==="online"&&netRole==="guest")draw()},100);roomClient.client.on("message",event=>{const packet=event.data||{};if(packet.type==="snake-state"&&packet.payload){snakes=packet.payload.snakes||[];food=packet.payload.food||[];camera=packet.payload.camera||camera;points=Number(packet.payload.scores?.guest)||0;renderStats();if(packet.payload.finished){running=false;gameOver.replaceChildren(node("strong",{},packet.payload.winner==="guest"?"You win!":packet.payload.winner?"You lose.":"Draw"),node("span",{},"Match complete."),node("small",{class:"snake-restart-hint"},"Click anywhere or press any key to restart"));gameOver.hidden=false;if(packet.payload.winner==="guest")window.RodSpaceAccounts?.recordWin("snake")}draw()}});roomClient.client.send("snake-ready",{colour:playerColour});roomStatus.textContent="Connected. Waiting for the host to start."}catch(error){roomStatus.textContent="Could not join: "+error.message}}
function pointJoystick(e){const rect=board.getBoundingClientRect();joystick.style.left=(e.clientX-rect.left)+"px";joystick.style.top=(e.clientY-rect.top)+"px";joystick.style.setProperty("--stick-x","0px");joystick.style.setProperty("--stick-y","0px");joystick.classList.toggle("active",true);stickOrigin={x:e.clientX,y:e.clientY}}
function moveJoystick(e){if(stickPointer!==e.pointerId||!stickOrigin)return;const dx=e.clientX-stickOrigin.x,dy=e.clientY-stickOrigin.y,radius=38,scale=Math.min(1,radius/Math.max(1,Math.hypot(dx,dy))),x=dx*scale,y=dy*scale;joystick.style.setProperty("--stick-x",x+"px");joystick.style.setProperty("--stick-y",y+"px");if(Math.max(Math.abs(dx),Math.abs(dy))>5)setDirection(dx,dy)}
function releaseJoystick(){stickPointer=null;stickOrigin=null;joystick.classList.toggle("active",false);joystick.style.left="";joystick.style.top="";joystick.style.setProperty("--stick-x","0px");joystick.style.setProperty("--stick-y","0px")}
c.addEventListener("pointerdown",e=>{if(!running)return;if(e.pointerType==="touch"){e.preventDefault?.();stickPointer=e.pointerId;pointJoystick(e);try{c.setPointerCapture(e.pointerId)}catch{}}else if(e.pointerType==="mouse"){const rect=c.getBoundingClientRect(),x=(e.clientX-rect.left)*W/rect.width,y=(e.clientY-rect.top)*H/rect.height;aimPointer(x,y)}});
c.addEventListener("pointermove",e=>{if(e.pointerType==="touch"){moveJoystick(e);return}if(!running||e.pointerType!=="mouse"||e.buttons>1)return;const rect=c.getBoundingClientRect(),x=(e.clientX-rect.left)*W/rect.width,y=(e.clientY-rect.top)*H/rect.height;aimPointer(x,y)});c.addEventListener("pointerup",e=>{if(stickPointer===e.pointerId)releaseJoystick()});c.addEventListener("pointercancel",e=>{if(stickPointer===e.pointerId)releaseJoystick()});
status.textContent="Choose singleplayer or multiplayer.";renderStats();showMenu();colourButtons.forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.colour===playerColour)));
});
})();
