'use strict';
// Dead Ringer playtest server. Authoritative four-seat versus and co-op rooms.
// Start: node server.cjs  |  open http://127.0.0.1:8080/?online
const http = require('node:http');
const {readFile,readFileSync,statSync} = require('node:fs');
const {gzipSync} = require('node:zlib');
const {join} = require('node:path');
const {randomBytes,createHash} = require('node:crypto');
const {performance} = require('node:perf_hooks');
const code = ['horde-maps','arena','horde','sim','bots'].map(f=>readFileSync(join(__dirname,'src',f+'.js'),'utf8')).join('\n');
const {Sim,Bots,Arena} = new Function(code+'\nreturn {Sim,Bots,Arena}')();
const DT=1/60;
const empty=p=>({yaw:p.yaw,pitch:p.pitch});
const clamp=(v,k=1)=>Number.isFinite(v)?Math.min(k,Math.max(-k,v)):0;
function command(packet,p){
  const {forward,strafe,yaw,pitch,jump,slide,sprint,fire,aim,alt,use,swap,possess,gear,spot}=packet;
  return {
    forward:clamp(forward),strafe:clamp(strafe),
    yaw:Number.isFinite(yaw)?yaw%(2*Math.PI):p.yaw,
    pitch:Number.isFinite(pitch)?clamp(pitch,1.56):p.pitch,
    jump:!!jump,slide:!!slide,sprint:!!sprint,fire:!!fire,aim:!!aim,alt:!!alt,use:!!use,swap:!!swap,possess:!!possess,gear:!!gear,spot:!!spot
  };
}

const buttons=['fire','alt','jump','slide','use','swap','possess','gear','spot'];
// Movement plays out when a fighter catches up, so only these carry as taps.
const triggers=buttons.filter(action=>action!=='jump'&&action!=='slide');
// Commands per input packet, and queued commands kept against jitter. After
// a stall of up to maxRest ticks (250 ms) nothing is lost: the server runs
// every tick it owes, and a fighter leaving rest runs every command it sent.
const maxBatch=12,buffered=2,maxQueued=8,maxRest=15;
// Rewind at most 15 ticks (250ms) from when a command arrives, scoped to one
// room and round. History covers that plus time spent in the input queue.
// Rewind only hitscan targets. Damage, parries, ammunition and motion stay live.
const rewind=15;
function poseBuffer(){
  // Paused rooms skip ticks, so use a fixed ring even across gaps.
  const limit=rewind+maxQueued,history=new Array(limit+1);
  return {
    clear(){history.fill(undefined);},
    record(tick,players,grunts){
      const poses=players.map(({x,y,z,yaw,wall,slide,walk,hp,recalled,scale,bigHead})=>({x,y,z,yaw,wall,slide,walk,hp,recalled,scale,bigHead}));
      if(grunts)for(const g of grunts)if(g.hp){
        const {x,y,z,yaw,scale,kind,stride,vx,vz,ground,wind,cd,hp,serial,tell,cool}=g;
        poses[g.id]={id:g.id,x,y,z,yaw,scale,kind,stride,vx,vz,ground,wind,cd,hp,serial,tell,cool,grunt:true};
      }
      history[tick%history.length]={tick,poses};
    },
    get(tick,viewTick){
      if(!Number.isSafeInteger(viewTick)||viewTick<0||viewTick>tick)return;
      const at=Math.max(tick-limit,viewTick),frame=history[at%history.length];
      if(frame?.tick===at)return frame.poses;
    }
  };
}
// Both transports use the same authoritative room. Only framing and
// backpressure differ. On the socket each packet is a JSON text frame.
function streamHeader(res){
  res.writeHead?.(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store, no-transform','X-Accel-Buffering':'no'});
}
function emitPacket(res,json){
  if(res.writeHead)res.write('data: '+json+'\n\n');
  else res.send(json);
}
// Snapshot encoding. For other actors, round floats to 0.1 mm and drop physics
// bookkeeping that only the owner's prediction reads. Other actors are drawn, never simulated,
// on the client. A test fails if client code starts reading a dropped key.
const ownerOnly=new Set(['jumpHeld','slideHeld','swapHeld','useConsumed','possessHeld','gearHeld','fireHeld','bufferAlt',
  'airTime','wallTime','wallDelay','wallGrace','wallBeat','wallX','wallZ','chainWall','slideQueue','jumpQueue','slideF','slideR',
  'slideCarry','pickDelay','comboTime','slamTime','slamAxe','mantled','ledgeX','ledgeZ','boostPad','burnUntil','bindDelay',
  'pusher','markedBy','tidePass','ventAlarm','scan']);
// cycleTime drives moving geometry that the owner's prediction replays, so it stays exact.
const round=(k,v)=>typeof v==='number'&&!Number.isInteger(v)&&k!=='cycleTime'?Math.round(v*1e4)/1e4:v;
const visual=(k,v)=>ownerOnly.has(k)?undefined:round(k,v);
// Horde enemies never become player-controlled. Send their animated pose,
// attack cues and recent death, keeping their navigation and AI on the server.
function hordePose(g,elapsed){
  const {id,serial,kind,hp,maxHp,x,y,z,vx,vy,vz,ground,yaw,pitch,walk,stride,eye,scale,
    wind,tell,cd,cool,ranged,slam,frost,death}=g;
  if(!hp&&(!death||elapsed-death.at>=2.8))return {id,serial,hp,grunt:true};
  return {id,serial,kind,hp,maxHp,x,y,z,vx,vy,vz,ground,yaw,pitch,walk,stride,eye,scale,
    wind,tell,cd,cool,ranged,slam,frost,death,grunt:true};
}
function encodeState(state){
  const {players,grunts,armory,...rest}=state;
  const enemies=grunts?.map(g=>state.horde?hordePose(g,state.elapsed):JSON.parse(JSON.stringify(g,visual)));
  return {
    // The owner replays inputs from this exact state, so it stays bit-exact.
    full:players.map(p=>JSON.stringify(p)),
    remote:players.map(p=>JSON.stringify(p,visual)),
    rest:JSON.stringify({...rest,grunts:enemies},round)
  };
}
function encodeSnapshot(c,shared,head){
  const players=shared.full.map((p,i)=>i===c.id?p:shared.remote[i]).join(',');
  return head.slice(0,-1)+',"state":{"players":['+players+'],'+shared.rest.slice(1)+'}';
}
function rejectSeat(res,error){
  emitPacket(res,JSON.stringify({error}));
  if(res.writeHead)res.end();
  else res.close();
}
// Refuse a seat before any stream has started.
function refuse(res,error){
  streamHeader(res);
  rejectSeat(res,error);
}
function createRoom(onEmpty=()=>{},settings={}){
  const clients=new Map(),poses=poseBuffer();
  let state,brains,tick,rematch,epoch=0,idleTicks=0,returns=0;
  // Preserve slot indices for hit tests, player inputs and reconnects.
  // Vacant slots have no health, model, or controller.
  let noBots=settings.noBots===true||!!settings.horde;
  const departed=new Map();
  function syncSeats(){
    if(!noBots)return;
    const sides=new Set();
    for(const p of state.players){
      p.absent=!clients.has(p.id);
      if(p.absent){p.hp=0;continue;}
      if(state.phase==='lobby'||state.phase==='countdown')p.hp=100;
      sides.add(state.teams?p.team:p.id);
    }
    state.waitingForPlayers=sides.size<(state.horde?1:2);
    // Only the opening countdown returns to the lobby. A between-round
    // countdown runs on and the round pauses like live play.
    if(state.waitingForPlayers&&state.phase==='countdown'&&state.kickoff){state.phase='lobby';delete state.kickoff;}
  }
  function restart(resume){
    state=Sim.create(4,{...settings,resume,seed:randomBytes(4).readUInt32LE(),botSeed:randomBytes(4).readUInt32LE()});
    if(settings.lobby)state.phase='lobby';
    state.level=settings.level??1;
    state.noBots=noBots;
    brains=noBots?null:state.players.map(()=>Bots.create(state.level));
    departed.clear();syncSeats();
    unready();tick=0;rematch=360;newEpoch();
  }
  function unready(){for(const c of clients.values())c.ready=false;}
  // Every epoch starts from fresh spawns. Commands queued for the old one
  // must not move anyone in the new one. GO is not a new epoch, because the
  // countdown already froze everyone on those spawns.
  function newEpoch(){
    epoch++;poses.clear();poses.record(tick,state.players);
    for(const c of clients.values())idle(c);
  }
  function shared(){
    state.host=clients.keys().next().value;
    state.pings=state.players.map(p=>clients.get(p.id)?.rtt??null);
    state.rejoins=returns;
    state.names=state.players.map(p=>clients.get(p.id)?.name||'');
    // Bot seats send null so clients draw that seat's bot outfit.
    state.looks=state.players.map(p=>clients.has(p.id)?clients.get(p.id).look||'0-0-0-0':null);
    // Ready flags for connected people. Bot and empty seats send null.
    state.ready=state.players.map(p=>clients.has(p.id)?!!clients.get(p.id).ready:null);
    return encodeState(state);
  }
  // Each snapshot is the whole state, so a congested link skips stale ones
  // instead of queueing seconds of them. Events wait for the next send.
  // Keep under ~3 compressed snapshots queued, and give up after 8 s.
  function send(c,encoded){
    if(c.res.writableEnded||c.res.destroyed||c.res.readyState>1)return;
    if(c.res.writableNeedDrain||c.res.bufferedAmount>24*1024){
      c.stalled??=performance.now();
      if(c.events.length>512)c.events.splice(0,c.events.length-512);
      if(performance.now()-c.stalled>8000){
        if(c.res.writeHead)c.res.destroy();
        else c.res.terminate();
      }
      return;
    }
    c.stalled=null;
    encoded??=shared();
    const head=JSON.stringify({id:c.id,token:c.token,humans:[...clients.keys()],epoch,tick,events:c.events,ack:c.ack,held:c.debt});
    const json=encodeSnapshot(c,encoded,head);
    emitPacket(c.res,json);
    c.events=[];
  }
  function broadcast(){
    let encoded;
    for(const c of clients.values())send(c,encoded??=shared());
  }
  function joinRoom(res,code='',preferred,options={}){
    streamHeader(res);
    if(!clients.size&&!idleTicks)restart();
    idleTicks=0;
    const available=state.players.filter(p=>!clients.has(p.id));
    // The proxy may leave the old stream open briefly. Retry the original
    // seat instead of silently switching player, team, inventory and score.
    if(preferred!==undefined&&clients.has(preferred))
      return rejectSeat(res,'Seat pending');
    const slot=available.find(p=>p.id===preferred)||available.find(p=>p.hp>0)||available[0];
    if(!slot) return rejectSeat(res,'Room full');
    if(preferred!==undefined){
      returns++;
      if(require.main===module)console.info('Client rejoined',state.phase,options.reason||'unknown','round',state.round);
    }
    const c={id:slot.id,name:options.name,look:options.look,token:randomBytes(24).toString('hex'),res,events:[],ready:false,ack:-1,seq:-1,last:tick,queue:[]};
    idle(c);
    const wasWaiting=state.waitingForPlayers;
    clients.set(c.id,c);
    if(noBots){
      const saved=departed.get(slot.id);
      const resume=preferred===slot.id&&saved&&saved.round===state.round;
      // A new joiner never inherits a departed player's record.
      const fresh=()=>{
        slot.death=null;slot.kills=slot.deaths=0;
        slot.score=state.teams?state.players.find(p=>p.team===slot.team&&!p.absent&&p!==slot)?.score||0:0;
      };
      if(resume&&state.horde)Sim.horde.resume(state,saved.player,saved.cleared,saved.at);
      else if(resume)state.players[slot.id]=saved.player;
      else if(state.horde&&state.phase!=='lobby')Sim.horde.join(state,slot);
      else if(state.phase==='live'||state.phase==='end'||state.phase==='draft'){
        fresh();slot.waiting=true;slot.hp=0;
      }else if(state.phase==='countdown'&&!state.kickoff){
        // A between-round countdown has fresh spawns. Join this round.
        fresh();
      }
      departed.delete(slot.id);
      syncSeats();
      if(!state.horde&&wasWaiting&&!state.waitingForPlayers&&state.phase==='live'&&!resume){
        // A new opponent replaces a departed player. Restart this round
        // with a fair spawn instead of awarding a point for an empty seat.
        Sim.reset(state,false);departed.clear();syncSeats();
        Sim.countdown(state);newEpoch();
      }
    }
    res.once('close',()=>{
      clients.delete(c.id);
      delete state.players[c.id].possessing;
      if(noBots){
        const player=state.players[c.id];
        departed.set(c.id,{round:state.round,cleared:state.horde?.cleared,at:state.elapsed,player});
        state.players[c.id]={...player,hp:0,absent:true,swing:null,guard:false};
        if(state.horde&&state.phase!=='lobby')state.players[c.id].away=true;
        syncSeats();
      }else brains[c.id]=Bots.create(state.level);
      // Pause an empty ongoing invite room so a shared connection loss
      // does not reset the match. Lobby departures still free it at once.
      if(!clients.size){
        if(code&&settings.lobby&&state.phase!=='lobby')idleTicks=25*60;
        else onEmpty();
      }
    });
    send(c);
  }
  function update(packet,peer){
    if(!packet||typeof packet!=='object')return 400;
    const {token,seq,input}=packet;
    const cmds=Array.isArray(packet.cmds)?packet.cmds:[{seq,input,viewTick:packet.viewTick}];
    if(cmds.length>maxBatch||!cmds.every(cmd=>cmd&&typeof cmd.input==='object'&&cmd.input)||!Number.isSafeInteger(seq)||seq<0)return 400;
    const c=[...clients.values()].find(v=>v.token===token);
    if(!c||(peer&&c.res!==peer))return 403;
    if(seq<=c.seq)return 204;
    // The host may change the rules while the room is in the lobby. Everyone
    // keeps their seat. Checked before the epoch, which each change bumps,
    // so quick successive edits all land.
    if(packet.settings!==undefined){
      if(!packet.settings||typeof packet.settings!=='object')return 400;
      if(state.phase!=='lobby')return 204;
      if(clients.keys().next().value!==c.id)return 403;
      c.seq=seq;
      const next=packet.settings;
      settings={...matchSettings(key=>Object.hasOwn(next,key)&&next[key]!=null?String(next[key]):null),lobby:settings.lobby};
      noBots=settings.noBots===true;
      restart();broadcast();
      return 204;
    }
    if(packet.epoch!==undefined&&packet.epoch!==epoch)return 204;
    if(Number.isFinite(packet.rtt))c.rtt=Math.max(0,Math.min(9999,Math.round(packet.rtt)));
    if(packet.ping)return 204;
    if(packet.pick!==undefined){
      if(packet.round===state.round&&packet.epoch===epoch&&Sim.choose(state,c.id,packet.pick))c.seq=seq;
      return 204;
    }
    // Players ready up in the lobby and between rounds. The host may start
    // the match without everyone ready, but only a full house of ready
    // players cuts the between-round wait short.
    if(packet.ready!==undefined){
      if(state.phase==='lobby'||state.phase==='end'){c.ready=!!packet.ready;c.seq=seq;}
      return 204;
    }
    if(packet.begin&&state.phase==='lobby'){
      if(clients.keys().next().value!==c.id)return 403;
      if(state.waitingForPlayers)return 204;
      Sim.countdown(state);state.kickoff=true;unready();c.seq=seq;return 204;
    }
    // After match point the host picks what happens next. A rematch starts a
    // fresh match on the same rules at once. Lobby keeps every seat and gives
    // the host the chance to change the rules first. Both continue the map
    // rotation and the armory.
    if(packet.after!==undefined){
      if(state.phase!=='over'||clients.keys().next().value!==c.id)return 204;
      if(packet.after!=='rematch'&&packet.after!=='lobby')return 400;
      c.seq=seq;
      restart(state);
      if(packet.after==='rematch'&&state.phase==='lobby'&&!state.waitingForPlayers){Sim.countdown(state);state.kickoff=true;}
      broadcast();
      return 204;
    }
    if(state.phase!=='live'||state.waitingForPlayers)return 204;
    // Each command is one client tick. Queue them so every one is simulated
    // for exactly one server tick, in order, the way the client predicted it.
    // Batches repeat recent commands in case a send was lost.
    for(const cmd of cmds){
      if(!Number.isSafeInteger(cmd.seq)||cmd.seq<=c.seq||cmd.seq>seq)continue;
      // Client cannot submit positions or claim a view from the future.
      const view=Number.isSafeInteger(cmd.viewTick)&&cmd.viewTick>=0&&cmd.viewTick<=tick?Math.max(cmd.viewTick,tick-rewind):undefined;
      c.seq=cmd.seq;
      c.queue.push({seq:cmd.seq,input:command(cmd.input,state.players[c.id]),view,at:tick});
    }
    c.last=tick;
    // Ticks already spent repeating the last input while these commands were
    // late stand in for them, so a late batch does not add latency. Keep one
    // to play next tick.
    for(;c.debt>0&&c.queue.length>1;c.debt--)skip(c);
    // A long stall can release many batches before the next tick. Keep
    // only the window covered by hit history, carrying taps forward, and
    // what the fighter is about to catch up on.
    while(c.queue.length>maxQueued+c.rest)skip(c);
    return 204;
  }
  // Drop the oldest queued command. A tap it carried lands next tick.
  function skip(c){
    const gone=c.queue.shift();
    for(const action of buttons)if(gone.input[action])c.tap[action]=true;
    c.ack=gone.seq;
  }
  function idle(c){c.queue.length=0;c.input=null;c.view=undefined;c.debt=c.rest=c.low=0;c.tap={};}
  // One queued command per tick, simulated the way its client predicted it.
  // At rest there is no command to repeat and the fighter stands still,
  // earning a tick of catch-up for each tick stood, up to maxRest. Wait a
  // tick for the next batch so 30 Hz sends never leave the queue empty.
  // Commands beyond the buffer were held up on the way, by the network or a
  // server hitch, while their player was already running. Move the fighter
  // through them in this tick, ahead of the command it plays, or it is
  // pulled back to where the server kept it. Sim.step simulates each one.
  // Their other buttons land with this tick's command. Catch-up left over
  // runs out a tick at a time once the fighter is moving.
  // Starved, repeat the last command, which is what a held key would send
  // anyway, and count the debt. Debt the client never sends commands for,
  // because its frame stalled, is written off. Stop altogether after 24
  // ticks without input.
  // A backlog that never drains below the buffer, such as a burst after a
  // hitch, sheds a command every quarter second so latency returns to normal.
  function nextInput(c,p){
    c.low=Math.min(c.low,c.queue.length);
    if(tick%15===0){
      if(c.low>buffered)skip(c);
      c.low=c.queue.length;
    }
    const ready=c.input||c.queue.length>1||tick-c.queue[0]?.at>1;
    const input={};
    if(ready&&c.rest){
      const held=c.queue.splice(0,Math.max(0,Math.min(c.rest,c.queue.length-buffered-1)));
      for(const cmd of held)for(const action of triggers)if(cmd.input[action])c.tap[action]=true;
      if(held.length)input.earlier=held.map(cmd=>cmd.input);
      c.rest-=held.length;
    }
    const cmd=ready&&c.queue.shift();
    if(cmd){
      c.input=cmd.input;c.view=cmd.view;c.ack=cmd.seq;
      c.debt=0;
      if(c.rest)c.rest--;
    }else if(c.input&&tick-c.last<=24){
      c.debt++;
      if(c.view!==undefined)c.view++;
    }else{
      if(c.input)idle(c);
      c.rest=Math.min(maxRest,c.rest+1);
    }
    Object.assign(input,c.input??empty(p),c.tap);
    c.tap={};
    // Rewind hitscan targets to the poses on this player's screen.
    if(c.view!==undefined)input.hitPoses=poses.get(tick,c.view);
    return input;
  }
  function advance(){
    if(!clients.size){
      if(idleTicks&&!--idleTicks)onEmpty();
      return;
    }
    tick++;
    const paused=state.waitingForPlayers&&(state.phase==='live'||state.phase==='draft');
    if(state.phase==='lobby'||state.phase==='countdown'||paused){
      if(state.phase==='countdown'){
        // Bake the bots' routes while the round is frozen. Baking on the
        // first live tick stalls the server just as everyone starts to run.
        if(brains&&clients.size<state.players.length){Arena.select(state.map,state.integrity);Bots.navigation();}
        if((state.time-=DT)<=0){state.phase='live';state.time=state.limit;delete state.kickoff;}
      }
      if(tick%6===0||state.phase==='live'&&!state.waitingForPlayers)broadcast();
      return;
    }
    const inputs=state.players.map(p=>{
      const c=clients.get(p.id);
      if(!c)return !noBots&&state.phase==='draft'?{autoDraft:true}:!noBots&&state.phase==='live'?Bots.think(brains[p.id],state,p.id,DT):{};
      return nextInput(c,p);
    });
    const round=state.round;
    if(state.phase==='end'&&[...clients.values()].every(c=>c.ready))state.time=0;
    const events=Sim.step(state,inputs,DT);
    if(state.round!==round||state.phase!=='end')unready();
    if(state.round!==round){
      newEpoch();
      // A dropped connection can span the lift and draft. Save the new
      // spawn and perk before vacant seats are hidden for the next area.
      if(state.horde){
        for(const id of departed.keys()){
          const p=state.players[id];
          departed.set(id,{round:state.round,cleared:state.horde.cleared,at:state.elapsed,player:{...p}});
          p.away=true;
        }
      }else departed.clear();
      syncSeats();
      if(noBots&&state.teams){
        for(const p of state.players)if(!p.absent){
          p.score=Math.max(...state.players.filter(q=>q.team===p.team).map(q=>q.score));
        }
      }
    }
    poses.record(tick,state.players,state.horde?state.grunts:null);
    // Lobby rooms wait at match point for the host's choice. Older rooms
    // without a lobby roll straight into the next match.
    if(state.phase==='over'&&!settings.lobby&&--rematch<=0)restart(state);
    for(const c of clients.values()){
      if(state.round!==round||tick===0)c.events=[];
      c.events.push(...events);
    }
    if(tick%3===0)broadcast();
  }
  return {joinRoom,update,advance,get humans(){return clients.size;}};
}

// Codes are a routing convenience, not passwords. The empty code is the
// default arena. Live invite rooms briefly survive a shared outage.
function createLobby(limit=32){
  const rooms=new Map();
  return {
    get size(){return rooms.size;},
    get humans(){let n=0;for(const r of rooms.values())n+=r.humans;return n;},
    joinRoom(res,code='',preferred,options={}){
      if(!rooms.has(code)){
        if(rooms.size>=limit)return refuse(res,'Server at room limit');
        rooms.set(code,createRoom(()=>rooms.delete(code),options));
      }
      return rooms.get(code).joinRoom(res,code,preferred,options);
    },
    update(packet,code='',peer){return rooms.get(code)?.update(packet,peer)??403;},
    advance(){for(const room of rooms.values())room.advance();}
  };
}
function sameOrigin(req){
  return !req.headers.origin||['https://','http://'].some(s=>req.headers.origin===s+req.headers.host);
}
function route(req,room){
  const separator=req.url.indexOf('?');
  const path=separator<0?req.url:req.url.slice(0,separator);
  const params=new URLSearchParams(separator<0?'':req.url.slice(separator+1));
  const code=(params.get('room')||'').toUpperCase();
  if(params.getAll('room').length>1||(params.has('room')&&!/^[A-Za-z0-9]{1,12}$/.test(params.get('room'))))return;
  if(code&&room.size===undefined)return;
  return {path,params,code};
}
// Every online client must run the build this server hosts. A page loaded
// before a deploy is turned away on join or reconnect, before it takes a
// seat in a lobby or round, and told to reload.
function versionMismatch(params,version){
  if(!version)return;
  const client=params.get('v');
  if(client===version)return;
  return /^[0-9a-f]{12}$/.test(client||'')
    ?`Version mismatch. Your game is version ${client} but the server runs ${version}. Reload the page to update.`
    :`Version mismatch. Your game is out of date and the server runs ${version}. Reload the page to update.`;
}
// Room rules from a join request or a host's lobby edit. Sim.create
// validates the arsenal, twist and maps.
function matchSettings(get){
  if(get('mode')==='horde')return {horde:true,noBots:true};
  // A missing or unknown arsenal falls back to the Classic preset.
  const chosen=Sim.lootChoice(get('loot')).loot,loot=chosen?get('loot'):'wild',grunts=Sim.gruntLevel(get('grunts'));
  return {
    teams:get('mode')==='teams',props:true,extras:get('extras'),time:Sim.roundLimit(get('time')),loot,
    ...Sim.mapChoice(get('map')),
    noBots:get('skill')==='off',grunts:!!grunts&&grunts!=='none',gruntCount:grunts,tweaks:Sim.tweakChoice(get),
    level:['0','1','2'].includes(get('skill'))?Number(get('skill')):1
  };
}
function joinPlayer(room,res,code,params,version){
  const mismatch=versionMismatch(params,version);
  if(mismatch)return refuse(res,mismatch);
  const seat=params.get('seat');
  const reason=params.get('reason');
  const options={
    reason:['stream closed','no snapshots','seat expired','input timeout','input failed'].includes(reason)?reason:null,
    name:(params.get('name')||'').replace(/[^A-Za-z0-9 _-]/g,'').trim().slice(0,10).toUpperCase(),
    look:/^\d{1,2}(-\d{1,2}){3}$/.test(params.get('look')||'')?params.get('look'):'',
    lobby:params.get('lobby')==='1',...matchSettings(key=>params.get(key))
  };
  room.joinRoom(res,code,/^[0-3]$/.test(seat)?Number(seat):undefined,options);
}
// Compress the page once per build. Revalidate so a deploy is never stale.
let page=null;
function loadPage(file){
  let stat;
  try{stat=statSync(file);}catch{return null;}
  if(page?.file!==file||page.mtime!==stat.mtimeMs){
    const raw=readFileSync(file);
    page={file,mtime:stat.mtimeMs,raw,gzip:gzipSync(raw,{level:9}),etag:'"'+createHash('sha1').update(raw).digest('base64url')+'"'};
  }
  return page;
}
function handler(room,{version,file=join(__dirname,'outputs','DeadRinger.html')}={}){
  return (req,res)=>{
    const finish=code=>res.writeHead(code).end();
    if(!sameOrigin(req))return finish(403);
    const target=route(req,room);
    if(!target)return finish(400);
    const {path,params,code}=target;
    if(req.method==='GET'&&path==='/healthz'){
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
      return res.end(JSON.stringify(version?{humans:room.humans,version}:{humans:room.humans}));
    }
    const track=/^\/music\/([0-9]|1[0-9]|menu)\.ogg$/.exec(path);
    if(req.method==='GET'&&track){
      return readFile(join(__dirname,'music',track[1]+'.ogg'),(err,data)=>{
        if(err)return finish(404);
        res.writeHead(200,{'Content-Type':'audio/ogg','Content-Length':data.length,'Cache-Control':'public, max-age=604800'}).end(data);
      });
    }
    if(req.method==='GET'&&path==='/'){
      const page=loadPage(file);
      if(!page)return res.writeHead(503,{'Content-Type':'text/plain'}).end('Build outputs/DeadRinger.html first.');
      const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','ETag':page.etag,'Vary':'Accept-Encoding'};
      if(req.headers['if-none-match']===page.etag)return res.writeHead(304,headers).end();
      const gzip=/\bgzip\b/.test(req.headers['accept-encoding']||'');
      if(gzip)headers['Content-Encoding']='gzip';
      const body=gzip?page.gzip:page.raw;
      headers['Content-Length']=body.length;
      return res.writeHead(200,headers).end(body);
    }
    if(req.method==='GET'&&path==='/events')return joinPlayer(room,res,code,params,version);
    if(req.method==='POST'&&path==='/input'){
      let body='';
      req.setEncoding('utf8');
      req.on('data',chunk=>{
        if(res.writableEnded)return;
        if(body.length+chunk.length>2048)return finish(413);
        body+=chunk;
      });
      req.on('end',()=>{
        if(res.writableEnded)return;
        let packet;
        try{packet=JSON.parse(body);}catch{return finish(400);}
        finish(room.update(packet,code));
      });
      return;
    }
    finish(404);
  };
}

function createServer(room,options={}){
  const {deflate=true}=options;
  const server=http.createServer(handler(room,options));
  // Keep dependency-free local runs playable on SSE. The hosted image
  // installs the locked ws package and supports both transports.
  try{require.resolve('ws');}catch{
    console.warn('Using HTTP fallback. Run npm ci to enable WebSockets.');
    return server;
  }
  const {WebSocketServer}=require('ws');
  // Snapshots repeat most keys and values each tick. Level 1 deflate with a
  // shared window cuts them about 4x for ~20 us each. Receipts stay raw.
  const wss=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:deflate&&{
    threshold:256,zlibDeflateOptions:{level:1,memLevel:8},concurrencyLimit:16
  }});
  server.on('upgrade',(req,socket,head)=>{
    const target=route(req,room);
    if(!sameOrigin(req)||target?.path!=='/play')return socket.destroy();
    const {code,params}=target;
    wss.handleUpgrade(req,socket,head,ws=>{
      ws.on('error',()=>ws.terminate());
      // Release an unreachable seat well inside the reconnect window,
      // even if TCP has not noticed a dead connection yet.
      let alive=true;
      ws.on('pong',()=>{alive=true;});
      const timer=setInterval(()=>{
        if(!alive)return ws.terminate();
        alive=false;ws.ping();
      },5000);
      timer.unref();
      ws.once('close',()=>clearInterval(timer));
      ws.on('message',(bytes,binary)=>{
        if(binary||ws.readyState!==1)return ws.terminate();
        let packet;
        try{packet=JSON.parse(bytes.toString());}catch{return ws.terminate();}
        const status=room.update(packet,code,ws);
        if(status===400||ws.bufferedAmount>256*1024)return ws.terminate();
        // Receipt measures transport RTT without adding the snapshot interval.
        // Snapshot ack is distinct and means the server simulated the input.
        ws.send(JSON.stringify({receipt:packet.seq,status}),{compress:false});
      });
      joinPlayer(room,ws,code,params,options.version);
    });
  });
  return server;
}
if(require.main===module){
  const {gameVersion}=require('./version.cjs');
  const version=gameVersion();
  const room=createLobby(10),server=createServer(room,{version});
  const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||8080);
  server.listen(port,host,()=>{
    console.log('Dead Ringer: http://'+host+':'+port+'/?online · version '+version);
    let last=performance.now(),rest=0,maxGap=0;
    // Keep enough context in the runtime log to distinguish a server stall
    // from a slow connection. No names, room codes or per-player data.
    setInterval(()=>{
      if(room.humans||maxGap>=100){
        const {heapUsed,arrayBuffers,rss}=process.memoryUsage();
        const mib=bytes=>Math.round(bytes/1048576);
        console.info('Game health',JSON.stringify({humans:room.humans,grids:Bots.gridCount,
          heapMiB:mib(heapUsed),buffersMiB:mib(arrayBuffers),rssMiB:mib(rss),maxLoopGapMs:Math.round(maxGap)}));
      }
      maxGap=0;
    },60000).unref();
    setInterval(()=>{
      const now=performance.now();
      maxGap=Math.max(maxGap,now-last);
      // Time dropped here is time every client still sends commands for,
      // which the rooms could then only discard.
      rest+=Math.min(maxRest*DT,(now-last)/1000);last=now;
      while(rest>=DT){room.advance();rest-=DT;}
    },5);
  });
}
// What a peer sees of any value: the drawn subset, rounded. Used by tests.
const peerView=value=>JSON.parse(JSON.stringify(value,visual));
module.exports={createRoom,createLobby,handler,poseBuffer,createServer,ownerOnly,peerView,Sim,Bots};
