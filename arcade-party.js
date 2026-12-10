(function(){
"use strict";
const {register,node,button,read,store,highScore}=window.Arcade;
function shuffle(items){for(let i=items.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[items[i],items[j]]=[items[j],items[i]]}return items}
register("headsup",function(root){
const sets={
Animals:["Elephant","Giraffe","Dolphin","Penguin","Cheetah","Octopus","Koala","Kangaroo","Hedgehog","Eagle","Sloth","Crocodile","Peacock","Zebra","Shark","Panda","Lobster","Ostrich","Bat","Camel"],
Movies:["Star Wars","The Lion King","Titanic","Finding Nemo","Frozen","Shrek","Toy Story","Jurassic Park","Harry Potter","Spider-Man","The Avengers","Avatar","The Matrix","Inside Out","Aladdin","Moana","Jaws","Barbie","The Incredibles","Up"],
Everyday:["Backpack","Toothbrush","Headphones","Umbrella","Microwave","Sandwich","Bicycle","Pillow","Notebook","Mirror","Suitcase","Doorbell","Telescope","Calendar","Keyboard","Washing machine","Remote control","Refrigerator","Flashlight","Elevator"]
};
let words=[],score=0,skips=0,seconds=60,duration=60,timer=0,running=false,round=0,baseTilt=null,tiltLocked=false;
const setup=node("section",{class:"headsup-setup"}),category=node("select",{"aria-label":"Choose a category"}),length=node("select",{"aria-label":"Round length"}),startButton=button("Start round",start),instructions=node("p",{class:"headsup-instructions"},"Hold the phone facing your team. Tilt down for correct; tilt up to pass. Allow motion access when asked."),bar=node("div",{class:"toolbar headsup-toolbar"}),time=node("span",{class:"stat"}),points=node("span",{class:"stat"}),card=node("div",{class:"prompt",role:"status"}),actions=node("div",{class:"choice-row headsup-actions"}),msg=node("p",{class:"message",role:"status"});
Object.keys(sets).forEach(k=>category.append(node("option",{value:k},k)));[30,45,60,90].forEach(n=>length.append(node("option",{value:String(n)},n+" seconds")));length.value="60";const categoryField=node("label",{class:"headsup-field"},"Word category"),lengthField=node("label",{class:"headsup-field"},"Round length");categoryField.append(category);lengthField.append(length);setup.append(node("h2",{},"Round setup"),categoryField,lengthField,instructions,startButton);bar.append(time,points);root.append(setup,bar,card,actions,msg);bar.hidden=true;card.hidden=true;actions.hidden=true;msg.hidden=true;
function refresh(){time.textContent="Time "+seconds+"s";points.textContent="Correct "+score;if(running)card.textContent=words[round%words.length]}
function next(got){if(!running)return;if(got)score++;else skips++;round++;refresh()}
function finish(){clearInterval(timer);running=false;const record=highScore("headsup.best",score);card.textContent="Round over";msg.textContent=""+score+" correct · "+skips+" passed · Best "+record;actions.hidden=false;actions.replaceChildren(button("Set up next round",showSetup))}
function showSetup(){clearInterval(timer);running=false;setup.hidden=false;bar.hidden=true;card.hidden=true;actions.hidden=true;msg.hidden=true}
function handleTilt(event){if(!running||typeof event.beta!=="number")return;if(baseTilt===null){baseTilt=event.beta;return}const delta=event.beta-baseTilt;if(tiltLocked){if(Math.abs(delta)<10)tiltLocked=false;return}if(delta>25){next(true);tiltLocked=true}else if(delta< -25){next(false);tiltLocked=true}}
function handleKey(event){if(!running)return;if(event.key==="ArrowDown"||event.key===" "){event.preventDefault?.();next(true)}else if(event.key==="ArrowUp"){event.preventDefault?.();next(false)}}
async function start(){clearInterval(timer);try{const sensor=window.DeviceOrientationEvent;if(sensor&&typeof sensor.requestPermission==="function"){const permission=await sensor.requestPermission();if(permission!=="granted"){instructions.textContent="Motion access is needed for phone tilt. Allow it in your browser settings, then start again.";return}}}catch{instructions.textContent="Motion access was denied. Allow it in your browser settings, then start again.";return}duration=Number(length.value)||60;words=shuffle([...sets[category.value||"Animals"]]);score=0;skips=0;seconds=duration;round=0;running=true;baseTilt=null;tiltLocked=false;setup.hidden=true;bar.hidden=false;card.hidden=false;actions.hidden=true;msg.hidden=true;refresh();timer=setInterval(()=>{seconds--;refresh();if(seconds<=0)finish()},1000)}
setup.addEventListener("submit",event=>{event.preventDefault?.();start()});
window.addEventListener?.("deviceorientation",handleTilt);window.addEventListener?.("keydown",handleKey);refresh();
});
register("ladders",function(root){
const ladders={3:22,8:30,36:56,51:68,71:91},snakes={45:25,62:18,87:24,95:75,98:79};
const players=[{name:"Player 1",colour:"#2476d2",token:"🔵"},{name:"Player 2",colour:"#d83b39",token:"🔴"},{name:"Player 3",colour:"#e4a52e",token:"🟡"},{name:"Player 4",colour:"#42a66b",token:"🟢"}];
const setup=node("section",{class:"ladders-setup"}),setupTitle=node("h2",{},"Gather around the board"),setupHint=node("p",{},"Choose your players, then race to square 100."),setupCount=node("select",{"aria-label":"Number of players"}),startBtn=button("Start game",startGame),
bar=node("div",{class:"ladders-toolbar"}),count=node("select",{"aria-label":"Number of players"}),newGame=button("New game",startGame,"secondary"),turnInfo=node("span",{class:"ladders-turn"}),menuBtn=button("Main menu",showSetup,"secondary"),
board=node("div",{class:"ladders-board"}),cells=node("div",{class:"ladders-cells",role:"grid","aria-label":"Snakes and ladders board","aria-rowcount":"10","aria-colcount":"10"}),art=(()=>{const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("class","ladders-art");svg.setAttribute("viewBox","0 0 1000 1000");svg.setAttribute("aria-hidden","true");return svg})(),tokenLayer=node("div",{class:"ladders-token-layer","aria-hidden":"true"}),status=node("p",{class:"sr-only",role:"status","aria-live":"polite"});
for(const select of [setupCount,count])for(let n=2;n<=4;n++)select.append(node("option",{value:String(n)},n+" players"));
setup.append(node("span",{class:"ladders-kicker"},"SNAKES & LADDERS"),setupTitle,setupHint,setupCount,startBtn);
bar.append(count,newGame,turnInfo,menuBtn);board.append(cells,art,tokenLayer);root.append(setup,bar,board,status);
let dicePhysics=null;
const diceReady=import("./board-die.js").then(module=>{dicePhysics=module.createBoardDie(board);return dicePhysics;});
diceReady.catch(()=>{});
board.tabIndex=0;board.setAttribute("aria-label","Snakes and ladders. Click or press Space to roll.");
board.addEventListener("keydown",event=>{if(event.key===" "||event.key==="Enter"){event.preventDefault();roll();}});
let pos=[1,1],turn=0,over=false,locked=false,generation=0,tokens=[];
function animationDelay(ms){return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches?0:ms}
function showSetup(){dicePhysics?.cancel();generation++;locked=false;setup.hidden=false;bar.hidden=true;board.hidden=true;status.textContent="Choose two to four players to start a match."}
function startGame(){dicePhysics?.cancel();generation++;const amount=Math.min(4,Math.max(2,Number(setup.hidden?count.value:setupCount.value)||2));pos=Array(amount).fill(1);setupCount.value=String(amount);count.value=String(amount);turn=0;over=false;locked=false;setup.hidden=true;bar.hidden=false;board.hidden=false;status.textContent="";render()}
function squarePoint(square){const row=Math.floor((square-1)/10),step=(square-1)%10,col=row%2===0?step:9-step;return{x:(col+.5)*100,y:(9-row+.5)*100}}
function renderArtwork(){art.replaceChildren()}
function drawBoard(){cells.replaceChildren();for(let row=9;row>=0;row--)for(let step=0;step<10;step++){const square=row*10+(row%2===0?step+1:10-step),destination=ladders[square]||snakes[square],effect=ladders[square]?". Ladder to ":snakes[square]?". Snake to ":"",cell=node("div",{class:"ladders-cell"+(ladders[square]?" ladder-start":snakes[square]?" snake-start":""),role:"gridcell","data-square":String(square),"aria-label":"Square "+square+(destination?effect+destination:"")});cell.append(node("span",{class:"ladders-number"},String(square)));cells.append(cell)}tokenLayer.replaceChildren();tokens=pos.map((_,i)=>node("span",{class:"ladders-token player-"+(i+1),"data-player":String(i+1),"data-square":"1","aria-hidden":"true"},players[i].token));tokens.forEach(token=>tokenLayer.append(token));renderArtwork()}
function placeTokens(){const offsets=[[0,0],[-9,-9],[9,-9],[0,9]];tokens.forEach((token,i)=>{const point=squarePoint(pos[i]),offset=offsets[i];token.style.left=point.x/10+"%";token.style.top=point.y/10+"%";token.style.marginLeft=offset[0]+"px";token.style.marginTop=offset[1]+"px";token.setAttribute("data-square",String(pos[i]));token.setAttribute("aria-label",players[i].name+", square "+pos[i]);token.style.setProperty("--piece-colour",players[i].colour)})}
function updateTurn(){turnInfo.textContent=over?"Player "+(turn+1)+" wins!":"Player "+(turn+1)+"’s turn";turnInfo.className="ladders-turn active";turnInfo.style.setProperty("--active-colour",players[turn].colour);turnInfo.setAttribute("data-player",String(turn+1));bar.setAttribute("data-active-player",String(turn+1));newGame.disabled=locked;count.disabled=locked;menuBtn.disabled=locked;board.setAttribute("aria-label",over?"Game over":players[turn].name+"’s turn. Click or press Space to roll.")}
function render(){drawBoard();placeTokens();updateTurn()}
function nextPosition(position,rollValue){const landed=position+rollValue;return landed<=100?landed:200-landed}
function moveTo(player,target,onDone,runId){if(runId!==generation)return;if(pos[player]===target){onDone();return}const delta=target>pos[player]?1:-1;pos[player]+=delta;placeTokens();if(pos[player]!==target)setTimeout(()=>moveTo(player,target,onDone,runId),animationDelay(85));else onDone()}
function finishMove(player,landed,runId){if(runId!==generation)return;const ladder=ladders[landed],snake=snakes[landed],endpoint=ladder||snake;if(endpoint){const token=tokens[player];token.className+=" "+(ladder?"climbing":"sliding");pos[player]=endpoint;placeTokens();status.textContent=ladder?"Climbing the ladder to "+endpoint+".":"Sliding down the snake to "+endpoint+".";setTimeout(()=>{if(runId!==generation)return;token.className=token.className.replace(/ (climbing|sliding)/g,"");completeTurn(player,ladder?"Climbed a ladder to "+endpoint+".":"Slid down a snake to "+endpoint+".",runId)},animationDelay(ladder?720:460));return}completeTurn(player,landed===100?"Reached square 100.":"",runId)}
function completeTurn(player,detail,runId){if(runId!==generation)return;locked=false;if(pos[player]===100){over=true;status.textContent=players[player].name+" wins!";if(player===0)window.RodSpaceAccounts?.recordWin("ladders")}else{turn=(turn+1)%pos.length;status.textContent=detail||players[player].name+" moved to square "+pos[player]+"."}updateTurn()}
async function roll(){
  if(over||locked||!setup.hidden)return;
  locked=true;
  const runId=generation,player=turn,from=pos[player];
  status.textContent=players[player].name+" is rolling.";
  updateTurn();
  try{
    const physics=await diceReady;
    if(runId!==generation)return;
    const value=await physics.roll();
    if(runId!==generation||value===null)return;
    status.textContent=players[player].name+" rolled "+value+".";
    const target=nextPosition(from,value);
    moveTo(player,target,()=>finishMove(player,target,runId),runId);
  }catch(error){
    if(runId!==generation)return;
    locked=false;status.textContent="The die could not load. Click to retry.";
    updateTurn();console.error(error);
  }
}
root.addEventListener("click",event=>{if(!setup.hidden||over||locked||event.target.closest?.("button,select,input,a"))return;roll()});
setupCount.value="2";count.value="2";setupCount.addEventListener("change",()=>{count.value=setupCount.value});count.addEventListener("change",()=>{setupCount.value=count.value;status.textContent="Press New game to apply the player count."});showSetup();drawBoard();updateTurn();
});
register("uno",function(root){
const COLORS=["red","blue","green","yellow"],labels={red:"Red",blue:"Blue",green:"Green",yellow:"Yellow"};
let mode="solo",screen="menu",maxPlayers=2,hands=[],deck=[],pile=[],seats=[],turn=0,direction=1,activeColor="red",phase="playing",pendingCard=null,pendingDraw=0,finished=[],winner=-1,log="",lastAction="",lastDrawnCardId=null,localSeat=0,remoteView=null,roomHost=null,roomClient=null,roomWatcher=null,roomName="Player",peerSeats=new Map(),hostPeers=new Map(),lastSeen=new Map(),reservations=new Map(),handOrder=[],activeCardDrag=null,suppressCardClick=false,botTimer=0,idleTimer=0,heartbeatTimer=0,hostLivenessTimer=0,localTurnRevealed=true,lastLocalTurn=0;
const menu=node("section",{class:"uno-menu"}),lobby=node("section",{class:"uno-lobby"}),center=node("div",{class:"uno-table"}),bar=node("div",{class:"toolbar uno-toolbar"}),status=node("span",{class:"stat uno-turn"}),handArea=node("section",{class:"uno-hand-area"}),controls=node("div",{class:"choice-row uno-controls"}),msg=node("p",{class:"sr-only",role:"status","aria-live":"polite"});
menu.append(node("h1",{class:"uno-menu-title"},"UNO"),button("Solo",()=>startSolo()),button("Shared device",startLan,"secondary"),button("Online",openLobby,"secondary"));
const rulesPanel=node("details",{class:"uno-rules"});
rulesPanel.append(node("summary",{},"Table settings"));
function setting(label,options,initial){
  const row=node("label"),select=node("select");
  for(const [value,text] of options)select.append(node("option",{value},text));
  select.value=String(initial);
  row.append(node("span",{},label),select);
  rulesPanel.append(row);
  return select;
}
function numericSetting(parent,label,initial,min,max){
  const row=node("label",{class:"uno-number-setting"});
  const field=node("input",{type:"number",inputmode:"numeric",step:"1",min,max,value:initial});
  field.addEventListener("focus",()=>field.select());
  field.addEventListener("blur",()=>numericValue(field));
  row.append(node("span",{},label),field);
  parent.append(row);
  return field;
}
function numericValue(field){
  const typed=field.valueAsNumber;
  const value=Number.isFinite(typed)?Math.trunc(typed):Number(field.defaultValue);
  const bounded=Math.min(Number(field.max),Math.max(Number(field.min),value));
  field.value=String(bounded);
  return bounded;
}
const seatsOption=numericSetting(rulesPanel,"Solo / shared-device seats",4,2,10);
const handOption=numericSetting(rulesPanel,"Starting hand (cards)",7,1,1000);
const timerOption=numericSetting(rulesPanel,"Turn seconds (0 = no limit)",10,0,2147483);
const penaltyOption=numericSetting(rulesPanel,"Counter UNO penalty (cards)",2,2,7);
let callRace=null,callSerial=0;
const callPanel=node("div",{class:"uno-call-panel"});
function resolveCall(seat,action){
  if(!callRace || action.race!==callRace.id || !seats[seat]||finished.includes(seat))return;
  const target=callRace.seat, defending=seat===target;
  if(action.kind!==(defending?"uno":"counter"))return;
  callRace=null;
  if(!defending)deal(target,rules.penalty);
  addLog(defending?seats[target].name+" called UNO!":seats[seat].name+" countered "+seats[target].name+"!");
  afterAction();
}
function renderCall(players){
  callPanel.replaceChildren();
  callPanel.hidden=!callRace;
  if(!callRace||finished.includes(localSeat)){callPanel.hidden=true;return;}
  const {seat,id}=callRace;
  const shared=mode==="local";
  callPanel.append(node("strong",{},players[seat].name+" has one card"));
  for(const kind of ["uno","counter"]){
    if(!shared && (kind==="uno")!==(localSeat===seat))continue;
    callPanel.append(button(kind==="uno"?"UNO":"Counter UNO",()=>{
      const action={kind,race:id};
      if(shared)resolveCall(kind==="uno"?seat:nextSeat(seat),action);
      else sendAction(action);
    }));
  }
}
menu.append(rulesPanel);
let rules={hand:7,seconds:10,actions:true};
const nameInput=node("input",{type:"text",maxlength:"18",placeholder:"Your Rod Space username or choose one","aria-label":"Your player name"});nameInput.value=window.RodSpaceAccounts?.user?window.RodSpaceAccounts.username:"";window.RodSpaceAccounts?.bindNameInput(nameInput);
const countControl=node("details",{class:"uno-rules"});
countControl.append(node("summary",{},"Table settings"));
countControl.open=true;
const roomSeats=numericSetting(countControl,"Room seats",2,2,10);
const roomHand=numericSetting(countControl,"Starting hand (cards)",7,1,1000);
const roomTimer=numericSetting(countControl,"Turn seconds (0 = no limit)",10,0,2147483);
const roomPenalty=numericSetting(countControl,"Counter UNO penalty (cards)",2,2,7);
const roomStatus=node("p",{class:"message",role:"status"}),roomList=node("div",{class:"uno-rooms","aria-live":"polite"});
lobby.append(node("h2",{},"Multiplayer"),node("p",{},"Create or join a room. Bots fill open seats."),nameInput,countControl,button("Create room",hostRoom),button("Join a room",findRooms,"secondary"),roomList,roomStatus,button("Back",backToMenu,"secondary"));
bar.append(button("Main menu",backToMenu,"secondary"),status,callPanel);root.append(menu,lobby,center,bar,handArea,controls,msg);lobby.hidden=true;center.hidden=true;bar.hidden=true;handArea.hidden=true;controls.hidden=true;msg.hidden=true;
function show(view){menu.hidden=view!=="menu";lobby.hidden=view!=="lobby";center.hidden=view!=="game";bar.hidden=view!=="game";handArea.hidden=view!=="game";controls.hidden=view!=="game";msg.hidden=view!=="game";screen=view;document.body.classList.toggle("uno-in-game",view==="game")}
function playerKey(){try{let key=localStorage.getItem("rodspace.uno.player-key");if(!key){key=globalThis.crypto?.randomUUID?.()||("uno-"+Date.now().toString(36)+Math.random().toString(36).slice(2));localStorage.setItem("rodspace.uno.player-key",key)}return key}catch{return"uno-"+Math.random().toString(36).slice(2)}}
function buildDeck(){const d=[];COLORS.forEach(color=>{d.push({color,value:"0"});for(let n=1;n<=9;n++)for(let j=0;j<2;j++)d.push({color,value:String(n)});for(const value of ["Skip","Reverse","+2"])for(let j=0;j<2;j++)d.push({color,value})});for(let j=0;j<4;j++){d.push({color:"wild",value:"Wild"});d.push({color:"wild",value:"+4"})}while(d.length<maxPlayers*rules.hand+rules.penalty+2){const extra=d.length-108;d.push({color:COLORS[extra%COLORS.length],value:String(extra%9+1)})}return shuffle(d).map((card,index)=>({...card,id:"uno-card-"+index}))}
function take(){if(!deck.length&&pile.length>1){const top=pile.pop();deck=shuffle(pile);pile=[top]}return deck.pop()||null}
function deal(seat,count){for(let i=0;i<count;i++){const c=take();if(c)hands[seat].push(c)}}
function resetRound(){callRace=null;hands=Array.from({length:maxPlayers},()=>[]);deck=buildDeck();pile=[];const firstIndex=deck.findIndex(card=>/^\d$/.test(card.value));const [first]=deck.splice(firstIndex,1);for(let i=0;i<maxPlayers;i++)deal(i,rules.hand);pile=[first];turn=0;direction=1;activeColor=first.color;phase="playing";pendingCard=null;pendingDraw=0;finished=[];winner=-1;handOrder=[];lastAction="";lastDrawnCardId=null;log=mode==="solo"?"Your turn.":"Room ready.";remoteView=null;show("game");render();publishState();scheduleBot()}
function matchRules(hand,timer,penalty){return{penalty:numericValue(penalty),hand:numericValue(hand),seconds:numericValue(timer),actions:true}}
function setupMatch(kind,count,name,settings=matchRules(handOption,timerOption,penaltyOption)){rules=settings;mode=kind;maxPlayers=count;seats=Array.from({length:count},(_,i)=>({name:i===0?name:kind==="local"?"Player "+(i+1):"Bot "+(i+1),playerKey:i===0?playerKey():null,peerId:null,connected:kind==="local"||i===0,bot:(kind==="solo"||kind==="host")&&i!==0}));localSeat=0;localTurnRevealed=true;lastLocalTurn=0;resetRound()}
function startSolo(){roomName=nameInput.value.trim()||"Player";setupMatch("solo",numericValue(seatsOption),roomName)}
function startLan(){roomName=nameInput.value.trim()||"Player";setupMatch("local",numericValue(seatsOption),roomName)}
function legal(card){const top=pile.at(-1);if(pendingDraw>0)return card.value==="+4"||(top?.value==="+2"&&card.value==="+2");return !top||card.color==="wild"||card.color===activeColor||card.value===top.value}
function nextSeat(seat,steps=1){if(mode!=="host"&&mode!=="guest")return((seat+direction*steps)%maxPlayers+maxPlayers)%maxPlayers;let next=seat;for(let step=0;step<steps;step++){for(let attempt=0;attempt<maxPlayers;attempt++){next=(next+direction+maxPlayers)%maxPlayers;if(!finished.includes(next))break}}return next}
function finishOnlineIfReady(){if(mode!=="host"||!finished.length||winner>=0)return false;const humans=seats.filter((s,i)=>!s.bot&&!finished.includes(i)).length;if(humans>1)return false;winner=finished[0];phase="over";pendingDraw=0;pendingCard=null;callRace=null;addLog("Match complete. "+seats[winner].name+" finished first.");return true}
function addLog(text){log=text;lastAction=text}
function finishTurnAfterCard(seat,card){const justFinished=!hands[seat].length;if(justFinished){if(mode!=="host"){winner=seat;phase="over";addLog(seats[seat].name+" wins the match!");if(seat===localSeat)window.RodSpaceAccounts?.recordWin("uno");return}if(!finished.includes(seat))finished.push(seat);if(finished.length===1&&seat===localSeat)window.RodSpaceAccounts?.recordWin("uno");if(finishOnlineIfReady())return}
if(card.value==="Reverse"){direction*=-1;if((mode==="host"?maxPlayers-finished.length:maxPlayers)===2&&!justFinished){turn=seat;addLog(seats[seat].name+" reverses direction and plays again.");return}turn=nextSeat(seat);addLog(seats[seat].name+" reverses direction.");return}
if(card.value==="Skip"){turn=nextSeat(seat,2);addLog(seats[seat].name+" skips the next player.");return}
if(card.value==="+2"||card.value==="+4"){pendingDraw+=card.value==="+2"?2:4;turn=nextSeat(seat);addLog(seats[seat].name+" plays "+card.value+". "+seats[turn].name+" must stack or draw "+pendingDraw+".");return}
turn=nextSeat(seat);addLog(seats[seat].name+" plays "+card.value+".")}
function playCard(seat,cardRef){if(callRace||phase!=="playing"||winner>=0||seat!==turn||finished.includes(seat))return;const index=typeof cardRef==="number"?cardRef:hands[seat]?.findIndex(card=>card.id===cardRef);const card=hands[seat]?.[index];if(!card||!legal(card))return;hands[seat].splice(index,1);if(hands[seat].length===1)callRace={seat,id:++callSerial};if(seat===localSeat&&card.id===lastDrawnCardId)lastDrawnCardId=null;pile.push(card);if(card.color==="wild"){pendingCard=card;phase="color";addLog(seats[seat].name+" chooses a colour.")}else{activeColor=card.color;finishTurnAfterCard(seat,card)}afterAction()}
function chooseColor(seat,color){if(callRace||phase!=="color"||seat!==turn||!COLORS.includes(color)||!pendingCard)return;activeColor=color;const card=pendingCard;pendingCard=null;phase="playing";finishTurnAfterCard(seat,card);if(card.value==="Wild"&&winner<0)addLog(seats[seat].name+" changes the colour to "+labels[color]+".");afterAction()}
function animateFishing(origin,destination,card){
  if(!origin?.width || !destination?.width || !Element.prototype.animate || matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const back=node("img",{src:"assets/uno/card-back.png",alt:"",draggable:"false"});
  Object.assign(back.style,{position:"fixed",pointerEvents:"none",zIndex:"9999",borderRadius:"8%",left:origin.left+"px",top:origin.top+"px",width:origin.width+"px",height:origin.height+"px",transformOrigin:"top left"});
  document.body.append(back);
  const x=destination.left-origin.left,y=destination.top-origin.top;
  const sx=destination.width/origin.width,sy=destination.height/origin.height;
  const flight=back.animate([
    {transform:"rotate(-8deg)"},
    {offset:.55,transform:`translate(${x*.55}px,${y*.55-28}px) scale(${(1+sx)/2},${(1+sy)/2}) rotate(-4deg)`},
    {transform:`translate(${x}px,${y}px) scale(${sx},${sy})`,opacity:0}
  ],{duration:380,easing:"ease-in-out"});
  card?.animate([{opacity:0},{offset:.65,opacity:0},{opacity:1}],380);
  flight.finished.then(()=>back.remove(),()=>back.remove());
}
function drawAndPass(seat,timedOut=false){if(callRace||phase!=="playing"||seat!==turn||winner>=0||finished.includes(seat))return;const sharedOrigin=mode==="local" && center.querySelector(".uno-draw-pile")?.getBoundingClientRect();
const sharedTarget=sharedOrigin && handArea.querySelector(".uno-card:last-child")?.getBoundingClientRect();
const before=hands[seat].length;
const amount=pendingDraw||1;pendingDraw=0;deal(seat,amount);
if(sharedTarget && hands[seat].length>before)animateFishing(sharedOrigin,sharedTarget);
const drawn=hands[seat]?.at(-1);if(seat===localSeat)lastDrawnCardId=drawn?.id||null;addLog(seats[seat].name+(timedOut?" ran out of time and":"")+" draws "+amount+(amount===1?" card.":" cards and is skipped."));turn=nextSeat(seat);afterAction()}
function afterAction(){render();publishState();scheduleBot()}
function faceFile(card){
  const value=({"+2":"plus2","+4":"plus4"})[card.value]||card.value.toLowerCase();
  return "assets/uno/faces-vector/"+(card.color==="wild"?"":card.color+"-")+value+".svg?v=2";
}
function animateDiscard(target,origin,previous){
  if(!origin || !previous || !target.animate || matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const end=target.getBoundingClientRect();
  if(!end.width || !end.height)return;
  target.before(previous);
  const flight=target.animate([
    {transform:`translate(${origin.left-end.left}px,${origin.top-end.top}px) scale(${origin.width/end.width},${origin.height/end.height})`},
    {transform:getComputedStyle(target).transform}
  ],{duration:320,easing:"cubic-bezier(.22,.7,.25,1)"});
  flight.finished.then(()=>previous.remove(),()=>previous.remove());
}
function compareCards(a,b){const colorOrder={wild:0,blue:1,yellow:2,green:3,red:4},valueOrder=value=>/^\d$/.test(value)?Number(value):({"+2":10,Skip:11,Reverse:12,Wild:13,"+4":14}[value]??15);return(colorOrder[a.color]-colorOrder[b.color])||(valueOrder(a.value)-valueOrder(b.value))||String(a.id).localeCompare(String(b.id))}
function orderedHand(hand){const byId=new Map(hand.map(card=>[card.id,card]));const ordered=handOrder.map(id=>byId.get(id)).filter(Boolean);const missing=hand.filter(card=>!ordered.includes(card)).sort(compareCards);for(const card of missing){const index=ordered.findIndex(existing=>compareCards(card,existing)<0);if(index<0)ordered.push(card);else ordered.splice(index,0,card)}handOrder=ordered.map(card=>card.id);return ordered}
const UNO_SEAT_PRESET=[[50,12],[74,16],[91,28],[95,47],[88,62],[50,89],[12,62],[5,47],[9,28],[26,16]];
const UNO_OPPONENT_SLOTS=[0,1,2,3,4,6,7,8,9];
function renderOpponents(players){const seatsLayer=node("div",{class:"uno-opponents","aria-label":"Other players"}),counts=remoteView?.counts||hands.map(hand=>hand.length),playerCount=players.length,localIndex=localSeat>=0?localSeat:(remoteView?.seat??0),opponentCount=Math.max(1,playerCount-1);let relative=0;players.forEach((player,index)=>{if(index===localIndex)return;const slotIndex=UNO_OPPONENT_SLOTS[Math.round(relative*(UNO_OPPONENT_SLOTS.length-1)/Math.max(1,opponentCount-1))];relative++;const [x,y]=UNO_SEAT_PRESET[slotIndex],count=Math.max(0,Number(counts[index])||0),side=(x-50)/43,depth=(y-50)/42,figureX=Math.max(-4,Math.min(104,x+side*14)),figureY=Math.max(3,Math.min(98,y+depth*12)),style="--seat-x:"+x+"%;--seat-y:"+y+"%;--side:"+side+";--depth:"+depth+";--yaw:"+(-side*53)+"deg;--slope:"+(-side*4)+"deg",figureStyle="--seat-x:"+figureX+"%;--seat-y:"+figureY+"%;--side:"+side+";--depth:"+depth+";--yaw:"+(-side*53)+"deg;--slope:"+(-side*4)+"deg",nameText=(player.name||"Player "+(index+1))+(finished.includes(index)?" · #"+(finished.indexOf(index)+1):""),seat=node("div",{class:"uno-opponent"+(index===turn?" is-active":""),style:"left:"+x+"%;top:"+y+"%;"+style,"aria-label":nameText+", "+count+" cards"+(index===turn?", their turn":"")}),figure=node("div",{class:"uno-opponent-figure",style:figureStyle,"aria-hidden":"true"}),pawn=node("span",{class:"uno-seat-piece","aria-hidden":"true",style:"--seat-hue:"+((index*79+20)%360)}),neck=node("span",{class:"uno-seat-neck","aria-hidden":"true"}),head=node("span",{class:"uno-seat-head","aria-hidden":"true"}),fan=node("span",{class:"uno-opponent-cards","aria-hidden":"true"});figure.append(pawn,neck,head);const visibleCount=Math.min(24,count),step=Math.min(.76,2.1/Math.max(1,visibleCount-1));fan.style.setProperty("--uno-card-overlap",String(step-1));for(let i=0;i<visibleCount;i++){const angle=(i-(visibleCount-1)/2)*Math.min(3,18/Math.max(1,visibleCount-1));fan.append(node("span",{class:"uno-opponent-card","style":"--back-angle:"+angle+"deg"}))}const name=node("span",{class:"uno-opponent-name"},nameText),total=node("strong",{class:"uno-opponent-count"},String(count)),label=node("span",{class:"uno-opponent-label"});label.append(name,total);seat.append(fan,label);seatsLayer.append(figure,seat)});return seatsLayer}
function startCardDrag(event,cardElement,handPanel){if(event.button!==undefined&&event.button!==0)return;activeCardDrag={pointerId:event.pointerId,element:cardElement,x:event.clientX,y:event.clientY,moved:false,handPanel};if(!cardElement.className.includes("card-held"))cardElement.className+=" card-held";try{cardElement.setPointerCapture(event.pointerId)}catch{}}
function moveCardDrag(event,handPanel){const drag=activeCardDrag;if(!drag||drag.pointerId!==event.pointerId)return;if(!drag.moved&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<7)return;drag.moved=true;event.preventDefault?.();if(!drag.element.className.includes("card-dragging"))drag.element.className+=" card-dragging";const cards=[...handPanel.children].filter(card=>card!==drag.element);const target=cards.find(card=>event.clientX<card.getBoundingClientRect().left+card.getBoundingClientRect().width/2);if(target)handPanel.insertBefore(drag.element,target);else handPanel.append(drag.element)}
function endCardDrag(event,handPanel){const drag=activeCardDrag;if(!drag||drag.pointerId!==event.pointerId)return;if(drag.moved){handOrder=[...handPanel.children].map(card=>card.getAttribute("data-card-id")).filter(Boolean);suppressCardClick=true;setTimeout(()=>{suppressCardClick=false},300)}drag.element.className=drag.element.className.replace(" card-dragging","").replace(" card-held","");activeCardDrag=null}
function cardElement(card,fn,disabled,handPanel=null){const isNumber=/^\d$/.test(card.value),actionClass=card.value.toLowerCase().replace(/[^a-z0-9]+/g,"-"),playState=handPanel?(disabled?" unplayable":" playable"):"";const b=button("",()=>{if(!suppressCardClick&&!disabled)fn()},"uno-card "+card.color+" "+(isNumber?"number-card":"action-card action-"+actionClass)+playState);b.setAttribute("aria-label",card.color+" "+card.value);b.setAttribute("aria-disabled",String(disabled));b.setAttribute("data-card-id",card.id||"");b.append(node("img",{class:"uno-art",src:faceFile(card),alt:"",draggable:"false"}));if(handPanel){b.setAttribute("aria-keyshortcuts","Alt+ArrowLeft Alt+ArrowRight");b.addEventListener("pointerdown",event=>startCardDrag(event,b,handPanel));b.addEventListener("keydown",event=>{if(!event.altKey||!["ArrowLeft","ArrowRight"].includes(event.key))return;event.preventDefault();const cards=[...handPanel.children],index=cards.indexOf(b),next=Math.max(0,Math.min(cards.length-1,index+(event.key==="ArrowLeft"?-1:1)));if(next===index)return;handPanel.insertBefore(b,event.key==="ArrowLeft"?cards[next]:cards[next].nextSibling);handOrder=[...handPanel.children].map(item=>item.getAttribute("data-card-id")).filter(Boolean);b.focus()})}return b}
function visiblePlayers(){return remoteView?.players||seats.map(s=>({name:s.name,bot:s.bot,connected:s.connected}))}
function visibleHand(){return remoteView?.hand||hands[localSeat]||[]}
function render(){
if(screen!=="game")return;
if(mode==="local"&&!callRace&&turn!==lastLocalTurn){lastLocalTurn=turn;localSeat=turn;localTurnRevealed=false}
const validColorPhase=phase==="color"&&(mode==="guest"?pile[pile.length-1]?.color==="wild":pendingCard?.color==="wild");
if(phase==="color"&&!validColorPhase){phase="playing";pendingCard=null}
const players=visiblePlayers(),isTurn=!callRace&&turn===localSeat&&!finished.includes(localSeat),concealed=mode==="local"&&!localTurnRevealed,hand=concealed?[]:orderedHand(visibleHand());
renderCall(players);
status.textContent=winner>=0?(finished.length?"Match complete · "+(players[winner]?.name||"Player")+" finished first":(players[winner]?.name||"Player")+" wins!"):finished.includes(localSeat)?"Finished #"+(finished.indexOf(localSeat)+1)+" · Spectating":isTurn?"Your turn":(players[turn]?.name||"Player "+(turn+1))+"’s turn";
if(pendingDraw&&winner<0)status.textContent+=" · Draw +"+pendingDraw;
msg.textContent=winner>=0?log:concealed?"Pass to "+players[turn]?.name+".":validColorPhase&&isTurn?"Choose a colour.":isTurn?"Your turn.":players[turn]?.bot?"Bot turn.":"Waiting for "+(players[turn]?.name||"player")+".";
const oldHand=handArea.querySelector(".uno-hand");
const oldIds=new Set(oldHand?[...oldHand.children].map(card=>card.dataset.cardId):[]);
const incoming=oldHand && hand.length>oldIds.size ? hand.find(card=>!oldIds.has(card.id)) : null;
const fishingOrigin=incoming && center.querySelector(".uno-draw-pile")?.getBoundingClientRect();
const topId=pile.at(-1)?.id;
const previous=center.querySelector(".uno-discard .uno-card:last-child");
const origin=previous && previous.dataset.cardId!==topId
  ? [...handArea.querySelectorAll(".uno-card")].find(card=>card.dataset.cardId===topId)?.getBoundingClientRect()
  : null;
center.replaceChildren();handArea.replaceChildren();controls.replaceChildren();
const drawPile=button("",()=>sendAction({kind:"draw"}),"uno-draw-pile");drawPile.setAttribute("aria-label",pendingDraw?"Draw "+pendingDraw+" cards":"Draw a card");drawPile.title=pendingDraw?"Draw "+pendingDraw+" cards":"Draw a card";drawPile.disabled=!isTurn||winner>=0||phase!=="playing"||concealed;
const deckBack=node("img",{class:"uno-art",src:"assets/uno/card-back.png",alt:"",draggable:"false"});drawPile.append(deckBack);
const tableRow=node("div",{class:"uno-table-row"});const rotation=node("span",{class:"uno-rotation"+(direction<0?" reversed":""),role:"img","aria-label":direction<0?"Counterclockwise turn order":"Clockwise turn order"});
tableRow.append(rotation,drawPile);
const discard=node("div",{class:"uno-discard","aria-label":"Discard pile"});if(pile.length){const mainCard=cardElement(pile[pile.length-1],()=>{},true);if(mainCard.className.split(" ").includes("wild")&&phase!=="color")mainCard.setAttribute("data-active-color",activeColor);discard.append(mainCard)}tableRow.append(discard);center.dataset.crowded=String(players.length>6);center.append(tableRow,renderOpponents(players));
if(origin)animateDiscard(discard.lastElementChild,origin,previous);
if(concealed){const pass=node("div",{class:"uno-pass-screen"});pass.append(node("strong",{},"Pass to "+players[turn]?.name),node("span",{},"Your cards stay hidden until they’re ready."));handArea.append(pass);controls.append(button("Ready "+players[turn]?.name,()=>{localTurnRevealed=true;render()}));return}
const handPanel=node("div",{class:"card-hand uno-hand","aria-label":"Your cards"});handPanel.addEventListener("pointermove",event=>moveCardDrag(event,handPanel));handPanel.addEventListener("pointerup",event=>endCardDrag(event,handPanel));handPanel.addEventListener("pointercancel",event=>endCardDrag(event,handPanel));const viewport=Math.min(window.innerWidth||1200,920),available=Math.max(260,viewport-32),cardWidth=Math.max(36,Math.min(96,available/(1+Math.max(0,hand.length-1)*.82)));handPanel.style.width="min("+available+"px,100%)";handPanel.style.setProperty("--uno-card-width",cardWidth+"px");hand.forEach((c,i)=>{const drawn=c.id===lastDrawnCardId,card=cardElement(c,()=>sendAction({kind:"play",id:c.id}),!isTurn||winner>=0||phase!=="playing"||!legal(c),handPanel);if(drawn)card.className+=" just-drawn";card.style.setProperty("--hand-index",String(i));card.style.setProperty("--fan-angle",((i-(hand.length-1)/2)*1.2)+"deg");card.style.width=cardWidth+"px";card.style.flexBasis=cardWidth+"px";card.style.height=cardWidth*1.46+"px";card.style.marginLeft=i?-(cardWidth*.18)+"px":"0";handPanel.append(card)});handArea.append(handPanel);
if(fishingOrigin){
  const target=[...handPanel.children].find(card=>card.dataset.cardId===incoming.id);
  if(target)animateFishing(fishingOrigin,target.getBoundingClientRect(),target);
}
if(validColorPhase&&isTurn){COLORS.forEach(c=>controls.append(button(labels[c],()=>sendAction({kind:"color",color:c}),"uno-color-choice "+c)));return}
if(winner>=0){if(finished.length){const result=node("div",{class:"stat"},finished.map((seat,i)=>"#"+(i+1)+" "+players[seat]?.name).join(" · "));controls.append(result)}if(mode==="solo"||mode==="local"||localSeat===0)controls.append(button("Play again",restartMatch));}}
function sendAction(action){if(winner>=0||finished.includes(localSeat))return;if(mode==="guest"){roomClient?.client.send("uno-action",action);return}if(action.kind==="uno"||action.kind==="counter")resolveCall(localSeat,action);else if(action.kind==="play")playCard(localSeat,action.id??action.index);else if(action.kind==="draw")drawAndPass(localSeat);else if(action.kind==="color")chooseColor(localSeat,action.color)}
function chooseBotCard(seat){const hand=hands[seat];const legalCards=hand.map((card,index)=>({card,index})).filter(item=>legal(item.card));if(!legalCards.length){drawAndPass(seat);return}legalCards.sort((a,b)=>{const score=x=>(x.card.color==="wild"?1:0)+(x.card.value==="+4"?8:x.card.value==="+2"?6:x.card.value==="Skip"||x.card.value==="Reverse"?4:0);return score(b)-score(a)});const choice=legalCards[0];playCard(seat,choice.index);if(phase==="color"){const counts=Object.fromEntries(COLORS.map(c=>[c,hands[seat].filter(x=>x.color===c).length]));chooseColor(seat,[...COLORS].sort((a,b)=>counts[b]-counts[a])[0])}}
function scheduleBot(){clearTimeout(botTimer);clearTimeout(idleTimer);if(winner>=0||!seats.length||mode==="guest")return;
if(callRace){
  const bots=seats.map((player,index)=>player.bot&&!finished.includes(index)?index:-1).filter(index=>index>=0);
  if(bots.length){
    const actor=bots[Math.floor(Math.random()*bots.length)],race=callRace.id;
    botTimer=setTimeout(()=>resolveCall(actor,{kind:actor===callRace?.seat?"uno":"counter",race}),1300+Math.random()*1600);
  }
  return;
}
const seat=turn;if(seats[seat]?.bot){botTimer=setTimeout(()=>{if(winner<0&&turn===seat&&seats[seat]?.bot){if(phase==="color")chooseColor(seat,botColor(seat));else chooseBotCard(seat)}},650);return}if(!rules.seconds)return;idleTimer=setTimeout(()=>{if(winner>=0||turn!==seat||seats[seat]?.bot)return;if(phase==="color"){chooseColor(seat,botColor(seat));return}drawAndPass(seat,true)},rules.seconds*1000)}
function botColor(seat){const counts=Object.fromEntries(COLORS.map(c=>[c,hands[seat].filter(x=>x.color===c).length]));return [...COLORS].sort((a,b)=>counts[b]-counts[a])[0]}
function restartMatch(){if(mode==="guest"){roomClient?.client.send("uno-rematch",{});return}resetRound()}
function wireState(seat){return{seat,rules,callRace,direction,players:seats.map(s=>({name:s.name,bot:s.bot,connected:s.connected})),turn,activeColor,topCard:pile[pile.length-1]||null,counts:hands.map(h=>h.length),hand:hands[seat]||[],phase,winner,log,deckCount:deck.length,pendingDraw,finished:[...finished],maxPlayers}}
function publishState(){if(mode!=="host"||!roomHost)return;for(const [peerId,peer] of hostPeers){const seat=peerSeats.get(peerId);if(seat!==undefined)roomHost.lan.send(peer,"uno-state",wireState(seat))}roomHost.setPlayerCount?.(Math.max(1,seats.filter(s=>s.connected&&!s.bot).length));}
function sendInitial(peer){roomHost?.lan.send(peer,"uno-ready",{maxPlayers})}
function attachPeer(peer){const id=peer.meta?.id;if(!id)return;hostPeers.set(id,peer);lastSeen.set(id,Date.now());sendInitial(peer)}
function handleHello(peer,payload){const id=peer.meta?.id,key=String(payload?.playerKey||"");if(!id)return;reservations.delete(id);let seat=key?seats.findIndex((s,i)=>i>0&&s.playerKey===key&&s.bot&&!s.peerId):-1;if(seat<0)seat=seats.findIndex((s,i)=>i>0&&s.bot&&!s.peerId&&s.playerKey&&!finished.includes(i));if(seat<0)seat=seats.findIndex((s,i)=>i>0&&s.bot&&!s.peerId&&!finished.includes(i));if(seat<0){roomHost.lan.send(peer,"uno-reject",{message:"This room is full."});return}const s=seats[seat];s.name=String(payload?.name||s.name).slice(0,18);s.playerKey=key||s.playerKey;s.peerId=id;s.connected=true;s.bot=false;hostPeers.set(id,peer);peerSeats.set(id,seat);lastSeen.set(id,Date.now());addLog(s.name+" joined the room.");publishState();render();scheduleBot()}
function disconnectPeer(id){const seat=peerSeats.get(id);hostPeers.delete(id);peerSeats.delete(id);lastSeen.delete(id);if(seat===undefined)return;const s=seats[seat];if(!s||s.peerId!==id)return;s.peerId=null;s.connected=false;s.bot=true;addLog(s.name+" disconnected. A bot is playing until they rejoin or someone takes the seat.");finishOnlineIfReady();publishState();render();scheduleBot()}
function handleHostPacket(event){const peer=event.peer,packet=event.data||{},id=peer?.meta?.id;if(!id)return;lastSeen.set(id,Date.now());if(packet.type==="uno-hello"){handleHello(peer,packet.payload);return}if(packet.type==="uno-heartbeat"){if(!peerSeats.has(id))handleHello(peer,packet.payload);return}const seat=peerSeats.get(id);if(seat===undefined)return;if(packet.type==="uno-action"){const a=packet.payload||{};if(a.kind==="uno"||a.kind==="counter")resolveCall(seat,a);else if(a.kind==="play")playCard(seat,a.id??Number(a.index));else if(a.kind==="draw")drawAndPass(seat);else if(a.kind==="color")chooseColor(seat,a.color)}else if(packet.type==="uno-rematch"&&winner>=0)restartMatch()}
function loadRooms(){if(globalThis.PartyRooms)return Promise.resolve(globalThis.PartyRooms);return new Promise((resolve,reject)=>{let resolved=false;const finish=()=>{resolved=true;resolve(globalThis.PartyRooms)};addEventListener("partyroomsready",finish,{once:true});if(!globalThis.PartyLan){const lan=document.createElement("script");lan.src="party-lan.js";lan.onerror=()=>reject(Error("Could not load the phone connection support."));lan.onload=loadModule;document.head.append(lan)}else loadModule();function loadModule(){if(resolved)return;const mod=document.createElement("script");mod.type="module";mod.src="party-rooms.js";mod.onerror=()=>reject(Error("Online rooms need an internet connection."));document.head.append(mod)}})}
function multiplayerName(){const name=nameInput.value.trim();if(!name){roomStatus.textContent="Enter a username, or sign in to use your Rod Space account name.";nameInput.focus();return""}return name}
function openLobby(){roomName=nameInput.value.trim();show("lobby");roomStatus.textContent="Create a room or find one to join."}
async function hostRoom(){roomName=multiplayerName();if(!roomName)return;const count=numericValue(roomSeats),settings=matchRules(roomHand,roomTimer,roomPenalty);roomStatus.textContent="Creating a room…";try{const rooms=await loadRooms();roomHost=await rooms.createHost({game:"uno",name:roomName,metadata:{maxPlayers:count},onStatus:s=>roomStatus.textContent=s,onConnectionRequest:async request=>{for(const [id,time] of reservations)if(Date.now()-time>35000)reservations.delete(id);const open=seats.filter((seat,i)=>i>0&&seat.bot&&!seat.peerId).length;const accepted=open>reservations.size;if(accepted)reservations.set(request.id,Date.now());return accepted},onConnected:peer=>attachPeer(peer)});setupMatch("host",count,roomName,settings);roomHost.lan.on("message",handleHostPacket);roomHost.lan.on("open",attachPeer);roomHost.lan.on("close",peer=>disconnectPeer(peer?.meta?.id));hostLivenessTimer=setInterval(()=>{for(const [id,time] of lastSeen)if(Date.now()-time>15000)disconnectPeer(id)},3000);roomStatus.textContent="Room "+roomHost.roomId.slice(0,6)+" is open. Bots cover empty seats.";publishState()}catch(error){roomStatus.textContent="Could not create the room: "+error.message}}
async function findRooms(){roomName=multiplayerName();if(!roomName)return;roomList.replaceChildren(node("p",{},"Searching for rooms…"));roomStatus.textContent="";try{const rooms=await loadRooms();roomWatcher?.();roomWatcher=await rooms.watch("uno",list=>{roomList.replaceChildren();const open=list.filter(r=>(r.players||1)<(r.maxPlayers||2));if(!open.length){roomList.append(node("p",{},"No open rooms right now. Create one and invite a friend."));return}open.forEach(room=>roomList.append(button(room.name+" · "+(room.players||1)+"/"+(room.maxPlayers||2)+" players",()=>joinRoom(room))))},error=>roomStatus.textContent="Room search failed: "+error.message)}catch(error){roomStatus.textContent=error.message}}
async function joinRoom(room){roomName=multiplayerName();if(!roomName)return;roomStatus.textContent="Joining "+room.name+"…";try{const rooms=await loadRooms();roomClient=await rooms.join(room,{name:roomName,onStatus:s=>roomStatus.textContent=s});mode="guest";localSeat=-1;finished=[];remoteView=null;show("game");roomClient.client.on("message",event=>{const packet=event.data||{};if(packet.type==="uno-state"){remoteView=packet.payload;callRace=remoteView.callRace||null;rules=remoteView.rules||{hand:7,seconds:10,actions:true};direction=remoteView.direction||1;localSeat=remoteView.seat??localSeat;turn=remoteView.turn;activeColor=remoteView.activeColor;pendingDraw=Number(remoteView.pendingDraw)||0;finished=Array.isArray(remoteView.finished)?remoteView.finished:[];pile=remoteView.topCard?[remoteView.topCard]:[];winner=remoteView.winner;phase=remoteView.phase;log=remoteView.log;render()}else if(packet.type==="uno-reject"){clearInterval(heartbeatTimer);roomClient?.client.close?.();roomClient?.stop?.();roomClient=null;show("lobby");roomStatus.textContent=packet.payload?.message||"Room is full."}});roomClient.client.on("close",()=>{msg.textContent="Connection lost. A bot will keep your seat; return to the room to reconnect."});const hello={playerKey:playerKey(),name:roomName};roomClient.client.send("uno-hello",hello);heartbeatTimer=setInterval(()=>roomClient?.client.send("uno-heartbeat",hello),4000);render()}catch(error){roomStatus.textContent="Could not join: "+error.message}}
async function backToMenu(){callRace=null;clearTimeout(botTimer);clearTimeout(idleTimer);clearInterval(heartbeatTimer);clearInterval(hostLivenessTimer);roomWatcher?.();roomWatcher=null;if(roomClient){roomClient.client.close?.();roomClient.stop?.();roomClient=null}if(roomHost){await roomHost.stop();roomHost=null}hostPeers.clear();peerSeats.clear();lastSeen.clear();reservations.clear();remoteView=null;hands=[];seats=[];finished=[];winner=-1;show("menu")}
});
register("combat",function(root){
let mode="menu",role="solo",localSeat=0,battle=null,roomHost=null,roomClient=null,roomWatcher=null,hostPeer=null,hostListener=null,hostReserved=false,roomName="Player";
const menu=node("section",{class:"combat-menu"}),lanPanel=node("section",{class:"combat-lan"}),bar=node("div",{class:"toolbar battle-toolbar"}),scene=node("div",{class:"duel-scene","aria-label":"Turn-based battle"}),log=node("div",{class:"battle-dialogue",role:"log","aria-live":"polite"}),actions=node("div",{class:"choice-row battle-actions"}),msg=node("p",{class:"message",role:"status"});
const fighters=[{name:"Mage",emoji:"🧙"},{name:"Knight",emoji:"🛡️"},{name:"Archer",emoji:"🏹"},{name:"Ninja",emoji:"🥷"},{name:"Elf",emoji:"🧝"},{name:"Robot",emoji:"🤖"}],characterSelect=node("select",{"aria-label":"Choose your character"});fighters.forEach((fighter,index)=>characterSelect.append(node("option",{value:String(index)},fighter.emoji+" "+fighter.name)));characterSelect.value=String(Math.max(0,Math.min(fighters.length-1,Number(read("combat.character",0))||0)));characterSelect.addEventListener("change",()=>store("combat.character",Number(characterSelect.value)));const characterLabel=node("label",{"class":"combat-character-label"},"Choose your character"),characterHelp=node("span",{},"Pick the fighter shown in battle.");characterLabel.append(characterSelect,characterHelp);menu.append(characterLabel,button("Singleplayer",()=>startSolo()),button("LAN",startLocalBattle,"secondary"),button("Multiplayer",()=>showOnline(),"secondary"));
const nameInput=node("input",{type:"text",maxlength:"18",placeholder:"Your Rod Space username or choose one","aria-label":"Your player name"});nameInput.value=window.RodSpaceAccounts?.user?window.RodSpaceAccounts.username:"";window.RodSpaceAccounts?.bindNameInput(nameInput);
const roomsList=node("div",{class:"combat-rooms","aria-live":"polite"}),lanStatus=node("p",{class:"message",role:"status"});
lanPanel.append(node("h2",{},"Play a friend"),node("p",{},"Host a room on one phone, then join it from the other."),nameInput,button("Host a room",hostRoom),button("Find rooms",findRooms,"secondary"),roomsList,lanStatus,button("Back",backToMenu,"secondary"));
const enemySide=node("div",{class:"battle-side enemy-side"}),heroSide=node("div",{class:"battle-side hero-side"}),enemyFigure=node("div",{class:"fighter enemy","aria-hidden":"true"},"👹"),heroFigure=node("div",{class:"fighter hero","aria-hidden":"true"},fighters[Number(characterSelect.value)].emoji),enemyStatus=node("div",{class:"battle-status enemy-status"}),heroStatus=node("div",{class:"battle-status hero-status"});
const enemyLabel=node("div",{class:"battle-name"}),enemyHpLabel=node("span",{class:"battle-hp-value"}),enemyTrack=node("div",{class:"battle-hp-track"}),enemyFill=node("span",{class:"battle-hp-fill enemy-fill"}),heroLabel=node("div",{class:"battle-name"}),heroHpLabel=node("span",{class:"battle-hp-value"}),heroTrack=node("div",{class:"battle-hp-track"}),heroFill=node("span",{class:"battle-hp-fill"}),manaLabel=node("span",{class:"battle-mana-value"}),manaTrack=node("div",{class:"battle-mana-track"}),manaFill=node("span",{class:"battle-mana-fill"});
enemyTrack.append(enemyFill);heroTrack.append(heroFill);manaTrack.append(manaFill);enemyStatus.append(enemyLabel,enemyHpLabel,enemyTrack);heroStatus.append(heroLabel,heroHpLabel,heroTrack,manaLabel,manaTrack);enemySide.append(enemyStatus,enemyFigure);heroSide.append(heroFigure,heroStatus);scene.append(enemySide,heroSide);
bar.append(node("span",{class:"battle-round"},"BATTLE"),button("New battle",resetBattle,"secondary"),button("Main menu",backToMenu,"secondary"));root.append(menu,lanPanel,bar,scene,log,actions,msg);lanPanel.hidden=true;bar.hidden=true;scene.hidden=true;log.hidden=true;actions.hidden=true;msg.hidden=true;
function show(view){menu.hidden=view!=="menu";lanPanel.hidden=view!=="online";bar.hidden=view!=="battle";scene.hidden=view!=="battle";log.hidden=view!=="battle";actions.hidden=view!=="battle";msg.hidden=view!=="battle";mode=view}
function newBattle(online){role=online?"online":"solo";battle={hp:[100,online?100:120],max:[100,online?100:120],mana:[20,20],guard:[false,false],characters:[fighters[Number(characterSelect.value)].emoji,online?"🛡️":"👹"],turn:0,ended:false,winner:null,logs:[online?"A challenger joined! Player 1 goes first.":"A wild Cave Ogre appeared! Choose your move."],names:online?[roomName,"Friend"]:["You","Cave Ogre"]};show("battle");render()}
function startSolo(){localSeat=0;newBattle(false)}
function startLocalBattle(){localSeat=0;role="local";battle={hp:[100,100],max:[100,100],mana:[20,20],guard:[false,false],characters:[fighters[Number(characterSelect.value)].emoji,"🛡️"],turn:0,ended:false,winner:null,logs:["Local battle. Player 1 goes first."],names:[nameInput.value.trim()||"Player 1","Player 2"]};show("battle");render()}
function updateNames(){if(!battle)return;heroLabel.textContent=battle.names[localSeat]+" · Lv. 6";enemyLabel.textContent=battle.names[1-localSeat]+(role==="solo"?" · Lv. 8":" · Lv. 6")}
function render(){if(!battle)return;if(role==="local")localSeat=battle.turn;const me=localSeat,foeSeat=1-me;heroFigure.textContent=battle.characters?.[me]||fighters[Number(characterSelect.value)].emoji;enemyFigure.textContent=role==="solo"?"👹":(battle.characters?.[foeSeat]||"🛡️");updateNames();const foe=1-localSeat;enemyHpLabel.textContent=battle.hp[foe]+" / "+battle.max[foe]+" HP";enemyFill.style.width=Math.max(0,battle.hp[foe]/battle.max[foe]*100)+"%";heroHpLabel.textContent=battle.hp[me]+" / "+battle.max[me]+" HP";heroFill.style.width=Math.max(0,battle.hp[me]/battle.max[me]*100)+"%";manaLabel.textContent="MP  "+battle.mana[me]+" / 30";manaFill.style.width=Math.max(0,battle.mana[me]/30*100)+"%";log.replaceChildren(...battle.logs.slice(-4).reverse().map(s=>node("div",{},s)));const isMyTurn=battle.turn===localSeat;msg.textContent=battle.ended?(battle.winner===localSeat?"You win!":"You were defeated."):isMyTurn?"Your turn — choose a move.":role==="solo"?"The bot is thinking…":role==="local"?"Pass the device to "+battle.names[battle.turn]+".":"Waiting for "+battle.names[battle.turn]+"…";actions.replaceChildren();if(battle.ended){actions.append(button("Fight again",resetBattle));return}[["Attack","Restore 5 MP", "attack",0],["Power strike","10 MP","power",10],["Heal","12 MP","heal",12],["Guard","Restore 7 MP","guard",0]].forEach(([title,hint,key,cost])=>{const b=button("",()=>perform(key),"battle-action");b.append(node("strong",{},title),node("small",{},hint));b.disabled=!isMyTurn||battle.mana[me]<cost;actions.append(b)})}
function addLog(text){battle.logs.push(text);battle.logs=battle.logs.slice(-5)}
function dealDamage(target,amount){if(battle.guard[target]){amount=Math.max(1,Math.floor(amount*.35));battle.guard[target]=false}battle.hp[target]=Math.max(0,battle.hp[target]-amount);return amount}
function processAction(key,seat){if(!battle||battle.ended||battle.turn!==seat)return;const target=1-seat;let amount=0;
if(key==="attack"){amount=dealDamage(target,13+Math.floor(Math.random()*9));battle.mana[seat]=Math.min(30,battle.mana[seat]+5);addLog(battle.names[seat]+" attacks for "+amount+" damage.")}
else if(key==="power"&&battle.mana[seat]>=10){battle.mana[seat]-=10;amount=dealDamage(target,27+Math.floor(Math.random()*14));addLog(battle.names[seat]+" lands a power strike for "+amount+" damage.")}
else if(key==="heal"&&battle.mana[seat]>=12){battle.mana[seat]-=12;amount=Math.min(battle.max[seat]-battle.hp[seat],24+Math.floor(Math.random()*9));battle.hp[seat]+=amount;addLog(battle.names[seat]+" restores "+amount+" HP.")}
else if(key==="guard"){battle.guard[seat]=true;battle.mana[seat]=Math.min(30,battle.mana[seat]+7);addLog(battle.names[seat]+" braces for the next hit.")}
else return;
if(battle.hp[target]<=0){battle.ended=true;battle.winner=seat;addLog(battle.names[seat]+" wins the battle!");if(seat===localSeat)window.RodSpaceAccounts?.recordWin("combat")}else{battle.turn=target;if(battle.guard[target]&&key!=="guard"){}}
render()}
function perform(key){if(!battle||battle.turn!==localSeat||battle.ended)return;if(role==="online"&&localSeat===1){roomClient?.client.send("combat-action",{key});return}processAction(key,localSeat);if(role==="solo"&&!battle.ended){const aiSeat=1;setTimeout(()=>{if(!battle||battle.ended||battle.turn!==aiSeat)return;const hpRatio=battle.hp[aiSeat]/battle.max[aiSeat],mp=battle.mana[aiSeat];const choice=hpRatio<.55&&mp>=12?"heal":mp>=10&&Math.random()<.55?"power":Math.random()<.2?"guard":"attack";processAction(choice,aiSeat);if(!battle.ended)battle.turn=0;render()},550)}else if(role==="online")sendSnapshot()}
function snapshot(){return JSON.parse(JSON.stringify(battle))}function sendSnapshot(){roomHost?.lan.broadcast("combat-state",snapshot())}
function resetBattle(){if(role==="online"&&localSeat===1){roomClient?.client.send("combat-reset",{});return}const online=role==="online",local=role==="local";if(local){startLocalBattle();return}newBattle(online);if(online){battle.names=[roomName,hostPeer?.meta.name||"Friend"];sendSnapshot()}}
async function loadRooms(){if(globalThis.PartyRooms)return globalThis.PartyRooms;if(!globalThis.PartyLan){await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="party-lan.js";s.onload=resolve;s.onerror=()=>reject(Error("Could not load the phone connection support."));document.head.append(s)})}return new Promise((resolve,reject)=>{const done=()=>resolve(globalThis.PartyRooms);addEventListener("partyroomsready",done,{once:true});const s=document.createElement("script");s.type="module";s.src="party-rooms.js";s.onerror=()=>reject(Error("Room discovery needs an internet connection. Try again online."));document.head.append(s)})}
async function showOnline(){roomName=nameInput.value.trim();if(!roomName){lanStatus.textContent="Enter a username, or sign in to use your Rod Space account name.";nameInput.focus();show("online");return}show("online");lanStatus.textContent="Connecting to room service…";try{await loadRooms();lanStatus.textContent="Host a room or find a friend’s room."}catch(error){lanStatus.textContent=error.message}}
async function hostRoom(){roomName=nameInput.value.trim();if(!roomName){lanStatus.textContent="Enter a username, or sign in to use your Rod Space account name.";nameInput.focus();return}lanStatus.textContent="Creating room…";try{const rooms=await loadRooms();roomHost=await rooms.createHost({game:"turn-based-combat",name:roomName,onStatus:s=>{lanStatus.textContent=s},onConnectionRequest:async()=>{if(hostReserved||hostPeer)return false;hostReserved=true;return true},onConnected:peer=>{hostPeer=peer;attachHost()}});lanStatus.textContent="Room ready. Ask your friend to tap Find rooms on their phone.";attachHost()}catch(error){lanStatus.textContent="Could not host: "+error.message}}
function attachHost(){if(!roomHost||!hostPeer)return;if(!hostListener)roomListenerSetup();if(!battle||role!=="online"){newBattle(true);battle.names=[roomName,hostPeer.meta.name||"Friend"]}sendSnapshot()}
function roomListenerSetup(){hostListener=roomHost.lan.on("message",event=>{const packet=event.data||{};if(packet.type==="combat-action")processAction(packet.payload?.key,1);if(packet.type==="combat-ready")sendSnapshot();if(packet.type==="combat-reset")resetBattle();sendSnapshot()})}
async function findRooms(){roomName=nameInput.value.trim();if(!roomName){lanStatus.textContent="Enter a username, or sign in to use your Rod Space account name.";nameInput.focus();return}roomsList.replaceChildren(node("p",{},"Looking for open battles…"));lanStatus.textContent="";try{const rooms=await loadRooms();roomWatcher?.();roomWatcher=await rooms.watch("turn-based-combat",list=>{roomsList.replaceChildren();const open=list.filter(room=>(room.players||1)<2);if(!open.length){roomsList.append(node("p",{},"No open rooms yet. Ask your friend to host first."));return}open.forEach(room=>{const b=button("Join "+room.name,()=>joinRoom(room));roomsList.append(b)})},error=>lanStatus.textContent="Room search failed: "+error.message)}catch(error){lanStatus.textContent=error.message}}
async function joinRoom(room){roomName=nameInput.value.trim();if(!roomName){lanStatus.textContent="Enter a username, or sign in to use your Rod Space account name.";nameInput.focus();return}lanStatus.textContent="Joining "+room.name+"…";try{const rooms=await loadRooms();roomClient=await rooms.join(room,{name:roomName,onStatus:s=>lanStatus.textContent=s});localSeat=1;role="online";show("battle");battle={hp:[100,100],max:[100,100],mana:[20,20],guard:[false,false],turn:0,ended:false,winner:null,logs:["Connected. Waiting for the host to start."],names:[room.name,roomName]};roomClient.client.on("message",event=>{const packet=event.data||{};if(packet.type==="combat-state"&&packet.payload){battle=packet.payload;render()} });roomClient.client.send("combat-ready",{});render()}catch(error){lanStatus.textContent="Could not join: "+error.message}}
async function backToMenu(){roomWatcher?.();roomWatcher=null;hostListener?.();hostListener=null;if(roomClient){roomClient.client.close?.();roomClient.stop?.();roomClient=null}if(roomHost){await roomHost.stop();roomHost=null}hostPeer=null;battle=null;show("menu")}
});
})();
