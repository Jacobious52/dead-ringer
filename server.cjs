'use strict';
// Dead Ringer playtest server. Authoritative four-seat FFA rooms with bot fill.
// Start: node server.cjs  |  open http://127.0.0.1:8080/?online
const http = require('node:http');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {randomBytes} = require('node:crypto');
const {performance} = require('node:perf_hooks');
const code = ['arena','sim','bots'].map(f=>readFileSync(join(__dirname,'src',f+'.js'),'utf8')).join('\n');
const {Sim,Bots,Arena} = new Function(code+'\nreturn {Sim,Bots,Arena}')();
const DT=1/60;
const empty=p=>({yaw:p.yaw,pitch:p.pitch});
const clamp=(v,k=1)=>Number.isFinite(v)?Math.min(k,Math.max(-k,v)):0;
function command(packet,p){
  const {forward,strafe,yaw,pitch,jump,slide,fire,aim,alt,use,swap}=packet;
  return {
    forward:clamp(forward),strafe:clamp(strafe),
    yaw:Number.isFinite(yaw)?yaw%(2*Math.PI):p.yaw,
    pitch:Number.isFinite(pitch)?clamp(pitch,1.56):p.pitch,
    jump:!!jump,slide:!!slide,fire:!!fire,aim:!!aim,alt:!!alt,use:!!use,swap:!!swap
  };
}

const buttons=['fire','alt','jump','slide','use','swap'];
// At most ten ticks (167ms) of target history, scoped to one room and round.
// Rewind only hitscan targets. Damage, parries, ammunition and motion stay live.
function poseBuffer(){
  const history=new Map(),limit=10;
  return {
    clear(){history.clear();},
    record(tick,players){
      history.set(tick,players.map(({x,y,z,yaw,wall,slide,walk,hp,recalled})=>({x,y,z,yaw,wall,slide,walk,hp,recalled})));
      history.delete(tick-limit-1);
    },
    get(tick,viewTick){
      if(!Number.isSafeInteger(viewTick)||viewTick<0||viewTick>tick)return;
      return history.get(Math.max(tick-limit,viewTick));
    }
  };
}
function createRoom(onEmpty=()=>{},settings={}){
  const clients=new Map(),poses=poseBuffer();
  let state,brains,tick,rematch,epoch=0,idleTicks=0,returns=0;
  // Preserve slot indices for hit tests, player inputs and reconnects.
  // Vacant slots have no health, model, or controller.
  const noBots=settings.noBots===true,departed=new Map();
  function syncSeats(){
    if(!noBots)return;
    const sides=new Set();
    for(const p of state.players){
      p.absent=!clients.has(p.id);
      if(p.absent){p.hp=0;continue;}
      if(state.phase==='lobby'||state.phase==='countdown')p.hp=100;
      sides.add(state.teams?p.team:p.id);
    }
    state.waitingForPlayers=sides.size<2;
    if(state.waitingForPlayers&&state.phase==='countdown')state.phase='lobby';
  }
  function restart(){
    state=Sim.create(4,{...settings,seed:settings.wild?randomBytes(4).readUInt32LE():12345});
    if(settings.lobby)state.phase='lobby';
    state.level=settings.level??1;
    state.noBots=noBots;
    brains=noBots?null:state.players.map(()=>Bots.create(state.level));
    departed.clear();syncSeats();
    tick=0;rematch=360;epoch++;poses.clear();poses.record(tick,state.players);
  }
  function send(c){
    if(c.res.writableEnded||c.res.destroyed)return;
    if(c.res.writableNeedDrain){
      // Preserve events through short stalls, but never retain an unbounded queue.
      if(++c.stalls>15)c.res.destroy();
      return;
    }
    c.stalls=0;
    state.host=clients.keys().next().value;
    state.pings=state.players.map(p=>clients.get(p.id)?.rtt??null);
    state.rejoins=returns;
    state.names=state.players.map(p=>clients.get(p.id)?.name||'');
    const message={id:c.id,token:c.token,humans:[...clients.keys()],state,epoch,tick,events:c.events,ack:c.ack};
    c.res.write('data: '+JSON.stringify(message)+'\n\n');
    c.events=[];
  }
  function joinRoom(res,code='',preferred,options={}){
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store, no-transform','X-Accel-Buffering':'no'});
    if(!clients.size&&!idleTicks)restart();
    idleTicks=0;
    const available=state.players.filter(p=>!clients.has(p.id));
    // The proxy may leave the old stream open briefly. Retry the original
    // seat instead of silently switching player, team, inventory and score.
    if(preferred!==undefined&&clients.has(preferred))
      return res.end('data: {"error":"Seat pending"}\n\n');
    const slot=available.find(p=>p.id===preferred)||available.find(p=>p.hp>0)||available[0];
    if(!slot) return res.end('data: {"error":"Room full"}\n\n');
    if(preferred!==undefined){
      returns++;
      if(require.main===module)console.info('Client rejoined',state.phase,options.reason||'unknown','round',state.round);
    }
    const c={id:slot.id,name:options.name,token:randomBytes(24).toString('hex'),res,events:[],stalls:0,ack:-1,seq:-1,last:tick,input:empty(slot),press:{}};
    const wasWaiting=state.waitingForPlayers;
    clients.set(c.id,c);
    if(noBots){
      const saved=departed.get(slot.id);
      const resume=preferred===slot.id&&saved&&saved.round===state.round;
      if(resume)state.players[slot.id]=saved.player;
      else if(state.phase==='live'||state.phase==='end'){
        slot.death=null;slot.waiting=true;
        slot.hp=0;
        slot.kills=slot.deaths=0;
        slot.score=state.teams?state.players.find(p=>p.team===slot.team&&!p.absent&&p!==slot)?.score||0:0;
      }
      departed.delete(slot.id);
      syncSeats();
      if(wasWaiting&&!state.waitingForPlayers&&state.phase==='live'&&!resume){
        // A new opponent replaces a departed player. Restart this round
        // with a fair spawn instead of awarding a point for an empty seat.
        Sim.reset(state,false);departed.clear();syncSeats();
        state.phase='countdown';state.time=3;epoch++;poses.clear();
      }
    }
    res.once('close',()=>{
      clients.delete(c.id);
      if(noBots){
        const player=state.players[c.id];
        departed.set(c.id,{round:state.round,player});
        state.players[c.id]={...player,hp:0,absent:true,swing:null,guard:false};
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
  function update(packet){
    if(!packet||typeof packet!=='object')return 400;
    const {token,seq,input}=packet;
    if(!input||typeof input!=='object'||!Number.isSafeInteger(seq)||seq<0)return 400;
    const c=[...clients.values()].find(v=>v.token===token);
    if(!c)return 403;
    if(seq<=c.seq)return 204;
    if(packet.epoch!==undefined&&packet.epoch!==epoch)return 204;
    if(Number.isFinite(packet.rtt))c.rtt=Math.max(0,Math.min(9999,Math.round(packet.rtt)));
    if(packet.ping)return 204;
    if(packet.begin&&state.phase==='lobby'){
      if(clients.keys().next().value!==c.id)return 403;
      if(state.waitingForPlayers)return 204;
      state.phase='countdown';state.time=3;c.seq=seq;return 204;
    }
    if(state.phase!=='live'||state.waitingForPlayers)return 204;
    const previous=c.seq;
    c.seq=seq;c.last=tick;
    c.input=command(input,state.players[c.id]);
    // Client cannot submit positions or reuse an old frame throughout a burst.
    c.viewTick=packet.viewTick;
    // Keep a tap for at least one simulation tick when press and release arrive together.
    // Press sequence numbers recover short taps when the release packet wins
    // the race over HTTP or the client has reached its in-flight request cap.
    for(const action of buttons){
      const edge=packet.presses?.[action];
      const fresh=Number.isSafeInteger(edge)&&edge>previous&&edge<=seq;
      if(c.input[action]||fresh)c.press[action]=true;
      // Preserve direction on a tap, even if its release arrives first.
      if(action==='slide'&&fresh&&packet.evadeInput){
        c.press.evadeF=clamp(packet.evadeInput.forward);
        c.press.evadeR=clamp(packet.evadeInput.strafe);
      }
    }
    return 204;
  }
  function advance(){
    if(!clients.size){
      if(idleTicks&&!--idleTicks)onEmpty();
      return;
    }
    tick++;
    if(state.phase==='lobby'||state.phase==='countdown'||(state.phase==='live'&&state.waitingForPlayers)){
      if(state.phase==='countdown'&&(state.time-=DT)<=0){
        state.phase='live';state.time=90;epoch++;poses.clear();poses.record(tick,state.players);
      }
      if(tick%6===0||state.phase==='live'&&!state.waitingForPlayers)for(const c of clients.values())send(c);
      return;
    }
    const inputs=state.players.map(p=>{
      const c=clients.get(p.id);
      if(!c)return !noBots&&state.phase==='live'?Bots.think(brains[p.id],state,p.id,DT):{};
      c.ack=c.seq;
      const input=tick-c.last>24?empty(p):{...c.input,...c.press};
      if(Number.isSafeInteger(c.viewTick)&&c.viewTick<=c.last&&c.viewTick>=0){
        input.hitPoses=poses.get(tick,c.viewTick+tick-c.last-1);
      }
      c.press={};
      return input;
    });
    const round=state.round;
    const events=Sim.step(state,inputs,DT);
    if(state.round!==round){
      epoch++;poses.clear();departed.clear();syncSeats();
      if(noBots&&state.teams){
        for(const p of state.players)if(!p.absent){
          p.score=Math.max(...state.players.filter(q=>q.team===p.team).map(q=>q.score));
        }
      }
    }
    poses.record(tick,state.players);
    if(state.phase==='over'&&--rematch<=0)restart();
    for(const c of clients.values()){
      if(state.round!==round||tick===0){
        c.viewTick=undefined;c.press={};c.input=empty(state.players[c.id]);
        c.events=[];
      }
      c.events.push(...events);
      if(tick%3===0)send(c);
    }
  }
  return {joinRoom,update,advance};
}

// Codes are a routing convenience, not passwords. The empty code is the
// default arena. Live invite rooms briefly survive a shared outage.
function createLobby(limit=32){
  const rooms=new Map();
  return {
    get size(){return rooms.size;},
    joinRoom(res,code='',preferred,options={}){
      if(!rooms.has(code)){
        if(rooms.size>=limit){
          res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store'});
          return res.end('data: {"error":"Server at room limit"}\n\n');
        }
        rooms.set(code,createRoom(()=>rooms.delete(code),options));
      }
      return rooms.get(code).joinRoom(res,code,preferred,options);
    },
    update(packet,code=''){return rooms.get(code)?.update(packet)??403;},
    advance(){for(const room of rooms.values())room.advance();}
  };
}
function handler(room){
  return (req,res)=>{
    const separator=req.url.indexOf('?');
    const path=separator<0?req.url:req.url.slice(0,separator);
    const params=new URLSearchParams(separator<0?'':req.url.slice(separator+1));
    const raw=params.get('room')||'';
    const code=raw.toUpperCase();
    const seat=params.get('seat');
    const finish=code=>res.writeHead(code).end();
    // Only accept browser gameplay requests from the same origin as the game.
    if(req.headers.origin&&!['https://','http://'].some(s=>req.headers.origin===s+req.headers.host))return finish(403);
    if(req.method==='GET'&&path==='/healthz')return finish(200);
    const track=/^\/music\/([0-3])\.ogg$/.exec(path);
    if(req.method==='GET'&&track){
      const {readFile}=require('node:fs');
      return readFile(join(__dirname,'music',track[1]+'.ogg'),(err,data)=>{
        if(err)return finish(404);
        res.writeHead(200,{'Content-Type':'audio/ogg','Content-Length':data.length,'Cache-Control':'public, max-age=604800'}).end(data);
      });
    }
    if(params.getAll('room').length>1||(params.has('room')&&!/^[A-Za-z0-9]{1,12}$/.test(raw)))return finish(400);
    if(code&&room.size===undefined)return finish(400);
    if(req.method==='GET'&&path==='/'){
      let page;
      try{page=readFileSync(join(__dirname,'outputs','DeadRinger.html'));}
      catch{return res.writeHead(503,{'Content-Type':'text/plain'}).end('Build outputs/DeadRinger.html first.');}
      return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(page);
    }
    if(req.method==='GET'&&path==='/events'){
      const reason=params.get('reason');
      const options={
        reason:['stream closed','no snapshots','seat expired','input timeout','input failed'].includes(reason)?reason:null,
        name:(params.get('name')||'').replace(/[^A-Za-z0-9 _-]/g,'').trim().slice(0,10).toUpperCase(),
        lobby:params.get('lobby')==='1',teams:params.get('mode')==='teams',
        wild:params.get('loot')==='wild',rotate:params.get('map')==='rotate',
        map:params.get('map')==='rotate'?1:Math.max(0,clamp(Number(params.get('map')),Arena.maps.length-1)|0),
        noBots:params.get('skill')==='off',
        level:['0','1','2'].includes(params.get('skill'))?Number(params.get('skill')):1
      };
      return room.joinRoom(res,code,/^[0-3]$/.test(seat)?Number(seat):undefined,options);
    }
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

if(require.main===module){
  const room=createLobby(10),server=http.createServer(handler(room));
  const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||8080);
  server.listen(port,host,()=>{
    console.log('Dead Ringer: http://'+host+':'+port+'/?online');
    let last=performance.now(),rest=0;
    setInterval(()=>{
      const now=performance.now();
      rest+=Math.min(.12,(now-last)/1000);last=now;
      while(rest>=DT){room.advance();rest-=DT;}
    },5);
  });
}
module.exports={createRoom,createLobby,handler,poseBuffer};
