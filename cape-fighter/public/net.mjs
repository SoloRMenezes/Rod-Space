import {modeById, isTeamMode, botFill} from './modes.mjs?v=20261207-shield';
import {ModeMatch} from './round-state.mjs?v=20261207-shield2';
import {Arena, DT, applyControl, fillBots} from './sim.mjs?v=20261207-shield';
import {WIRE_VERSION, unpackSnapshot} from './wire.mjs?v=20261207-shield';
import {apiUrl} from './backend.mjs';

const FLIGHT_KEY = 'cape-active-flight';
let lastFlight;
try { lastFlight = JSON.parse(sessionStorage.getItem(FLIGHT_KEY)); } catch {}

export function clearFlightResume(){
 lastFlight=null;try{sessionStorage.removeItem(FLIGHT_KEY)}catch{}
}
export async function connect({name, base, mode = 'elim', duel, practice, localBots = false, open = false, aircraft = 0, signal, onState, onError, onReady, onRound, onReject, onMode}) {
  signal?.throwIfAborted();
  if(localBots){
    const rules=modeById(mode),arena=new Arena({mode:rules}),id='lead';
    const team=isTeamMode(rules)?'red':null;
    const player=arena.add(id,name,false,base,aircraft,team);
    const fill=botFill(rules,{red:1,blue:0});
    if(team){for(const side of ['red','blue'])for(let i=0;i<fill[side];i++)arena.add('bot'+side+i,'AI '+side+' '+(i+1),true,base,1,side);}
    else for(let i=0;i<fill;i++)arena.add('bot'+i,'AI '+(i+1),true,base,1);
    const match=new ModeMatch(arena);
    match.clock.startedAt-=match.clock.timing.joinMs;
    match.previous=match.clock.state;
    const snapshot=()=>({...arena.snapshot(),round:match.state});
    onMode?.(rules.id,team);onReady(id);onState(snapshot());
    let ticks=0;
    const timer=setInterval(()=>{match.step();if(++ticks%2===0)onState(snapshot());},DT*1000);
    return {send:input=>applyControl(player,input),stop:()=>clearInterval(timer)};
  }
  if (practice || open) {
    const arena = new Arena({open});
    const id = 'lead';
    const player = arena.add(id, name, false, base, aircraft);
    if (!open) fillBots(arena);
    onReady(id);
    onState(arena.snapshot());
    let ticks = 0, paused = false;
    const timer = setInterval(() => {
      if (paused) return;
      arena.step();
      if (++ticks % 2 === 0) onState(arena.snapshot());
    }, DT * 1000);
    const connection = {send: input => applyControl(player, input), stop: () => clearInterval(timer)};
    if (open) {
      connection.pause = value => { paused = value; };
      connection.changeAircraft = level => {
        if (!arena.changeAircraft(player, level)) return false;
        onState(arena.snapshot());
        return true;
      };
    }
    return connection;
  }

  let backend;
  try {
    const response = await fetch(apiUrl('/api/status'), {cache: 'no-store', signal: AbortSignal.timeout(4000)});
    if (response.ok) backend = await response.json();
  } catch {}
  signal?.throwIfAborted();
  if (backend?.host !== 'cape') throw Error('暂时连不上公共空域，可先进入训练场');
  if (backend.transport !== 'websocket' && backend.wire !== WIRE_VERSION) {
    throw Error('本地空域正在更新，请稍后重新进入');
  }
  const join = {name, base, mode, wire: WIRE_VERSION,...(duel?{duel}:{})};
  const callbacks = {signal, onReady, onState, onError, onRound, onReject, onMode};
  return backend.transport === 'websocket' ? connectSocket(join, callbacks) : connectLocal(join, callbacks);
}

function connectSocket({name, base, wire, mode, duel}, {signal, onReady, onState, onError, onRound, onReject, onMode}) {
  const url = new URL(apiUrl('/api/airspace'));
  if(duel)url.searchParams.set('duel',duel);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  const socket = new WebSocket(url);
  const resumeToken = lastFlight?.name === name && lastFlight.mode===mode && lastFlight.duel===duel && lastFlight.base === base ? lastFlight.token : undefined;
  return new Promise((resolve, reject) => {
    let ready = false, stopped = false, timer;
    function stop() {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      if (socket.readyState < WebSocket.CLOSING) socket.close();
    }

    function abort() {
      stop();
      if (!ready) reject(signal.reason);
    }

    function fail(message, allowRetry = true) {
      if (stopped) return;
      stop();
      if (ready) onError(message, allowRetry);
      else reject(Error(message));
    }

    timer = setTimeout(() => fail('连接公共空域超时'), 10000);
    signal?.addEventListener('abort', abort, {once: true});
    socket.addEventListener('open', () => {
      if (!stopped) socket.send(JSON.stringify({join: name, base, wire, mode, resumeToken}));
    });
    socket.addEventListener('close', event => {
      if (event.code === 4000) fail('飞行已在另一个页面继续', false);
      else fail('与公共空域断开连接');
    });
    socket.addEventListener('error', () => fail('无法连接公共空域服务器'));
    socket.addEventListener('message', ({data}) => {
      if (stopped) return;
      let packet, state;
      try {
        packet = JSON.parse(data);
        if (ready && packet.s) state = unpackSnapshot(packet.s);
      } catch (error) {
        fail(error.message);
        return;
      }
      if (packet.err) {
        // A closed join window is not a failure to retry blindly; the caller
        // needs the time until it opens again.
        if (!ready && onReject) onReject(packet.err);
        fail(packet.err);
      } else if (packet.round && ready) {
        onRound?.(packet.round);
      } else if (!ready && packet.id) {
        ready = true;
        clearTimeout(timer);
        if (typeof packet.resumeToken === 'string') {
          lastFlight = {name, base, duel, mode, token: packet.resumeToken};
          try { sessionStorage.setItem(FLIGHT_KEY, JSON.stringify(lastFlight)); } catch {}
        }
        if (packet.round) onRound?.(packet.round);
        if (packet.mode || packet.team) onMode?.(packet.mode ?? mode, packet.team ?? null);
        onReady(packet.id, packet.resumed === true);
        resolve({send, stop});
      } else if (state) {
        onState(state);
      }
    });

    function send(input) {
      if (socket.readyState === WebSocket.OPEN && socket.bufferedAmount < 65536) {
        socket.send(JSON.stringify(input));
      }
    }
  });
}

async function connectLocal(join, {signal, onReady, onState, onError}) {
  const response = await fetch('./api/join?' + new URLSearchParams(join), {method: 'POST'});
  if (response.status === 409) throw Error('空域已满，稍后可重连');
  if (!response.ok) throw Error('加入公共空域失败');
  const {id, token} = await response.json();
  const leave = () => fetch('./api/leave?token=' + token, {method: 'POST', keepalive: true}).catch(() => {});
  if (signal?.aborted) {
    leave();
    signal.throwIfAborted();
  }
  const events = new EventSource('./api/events?token=' + token);
  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    events.close();
    leave();
  }
  function fail(message) {
    if (stopped) return;
    stop();
    onError(message);
  }
  events.onmessage = ({data}) => {
    let state;
    try { state = unpackSnapshot(JSON.parse(data)); } catch (error) {
      fail(error.message);
      return;
    }
    onState(state);
  };
  events.onerror = () => fail('与空域服务器的连接已断开');
  onReady(id);
  return {
    send: input => fetch('./api/input?token=' + token, {method: 'POST', body: JSON.stringify(input)}).catch(() => {}),
    stop,
  };
}
