// Exercise the real online client, request handler, room and fixed-step server.
// The only substitution is an in-memory pipe in place of TCP.
const {createLobby,handler,peerView:shared,Sim}=require('../server.cjs');
const {EventEmitter}=require('node:events');
const assert=require('node:assert/strict');
const test=require('node:test');
const {load}=require('./support/load.cjs');

function harness(t){
  const lobby=createLobby(2), request=handler(lobby), streams=[], clients=[], requests=[];
  class Reply extends EventEmitter{
    writeHead(code){this.code=code;return this;}
    write(body){this.packet=JSON.parse(body.slice(6));this.onmessage?.({data:body.slice(6)});}
    end(body){if(body)this.write(body);this.writableEnded=true;}
    close(){this.emit('close');}
  }
  function send(url,packet,res=new Reply()){
    const req=Object.assign(new EventEmitter(),{headers:{},url,method:packet?'POST':'GET',setEncoding(){}});
    request(req,res);
    if(packet){req.emit('data',JSON.stringify(packet));req.emit('end');}
    return res;
  }
  class Stream extends Reply{
    constructor(url){
      super();this.url=url;streams.push(this);
      queueMicrotask(()=>send(url,null,this));
    }
  }
  async function post(url,options){
    const packet=JSON.parse(options.body);
    requests.push({url,packet});
    const status=send(url,packet).code;
    return {status,ok:status===204};
  }
  const {Online}=load(['arena','sim','online'],{globals:{EventSource:Stream,fetch:post}});
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  async function add(code,opts){
    const c={events:[],resets:0};
    c.net=Online.connect((state,events,id,humans,reset)=>{
      Object.assign(c,{state,id,humans});c.events.push(...events);
      if(reset)c.resets++;
    // Bare joins deal a pistol on every pad, so spawns start on pistols.
    },assert.fail,code,opts??{loot:'all.pistol'});
    c.source=streams.at(-1);clients.push(c);
    await flush();
    return c;
  }
  async function play(ticks,command){
    for(let n=0;n<ticks;n++){
      for(const c of clients)c.net.tick(command(c,n));
      lobby.advance();await flush();
    }
  }
  t.after(()=>clients.forEach(c=>c.net.close()));
  return {lobby,send,streams,requests,add,play};
}

test('case-insensitive rooms isolate scores, inputs and streams, clean up and enforce capacity',async t=>{
  const {lobby,add,play,send}=harness(t);
  const a=await add('ABC123'),b=await add('abc123'),other=await add('WEST');
  await play(22,c=>({forward:c===other?0:1,yaw:c.state.players[c.id].yaw}));
  assert.equal(lobby.size,2);
  assert.deepEqual(a.humans,[0,1]);assert.deepEqual(b.humans,[0,1]);assert.deepEqual(other.humans,[0]);
  assert.equal(a.state.players[0].weapon,'pistol');
  assert.equal(other.state.players[0].weapon,'fists');
  assert.equal(send('/input?room=WEST',{token:a.source.packet.token,seq:90,input:{fire:true}}).code,403);
  assert.match(send('/events?room=EXTRA').packet.error,/limit/);
  for(const bad of ['?room=','?room=a/b','?room=abc&room=def','?room=1234567890123'])assert.equal(send('/events'+bad).code,400);
  a.net.close();b.net.close();assert.equal(lobby.size,1);
  const fresh=await add('ABC123');assert.equal(fresh.state.elapsed,0);
  other.net.close();fresh.net.close();assert.equal(lobby.size,0);
});
test('a tap resent in a later batch survives a reordered POST and a blocked stream receives each impact once',async t=>{
  const {lobby,send}=harness(t);
  const a=send('/events'),b=send('/events');
  const {token,epoch}=a.packet;
  b.writableNeedDrain=true;
  send('/input',{token,seq:2,epoch,cmds:[{seq:1,input:{jump:true}},{seq:2,input:{}}]});
  send('/input',{token,seq:1,epoch,input:{jump:true}});
  for(let i=0;i<3;i++)lobby.advance();
  assert.ok(a.packet.state.players[0].vy>0);
  assert.equal(a.packet.events.filter(e=>e.id===0&&e.type==='jump').length,1);
  b.writableNeedDrain=false;
  for(let i=0;i<3;i++)lobby.advance();
  assert.equal(b.packet.events.filter(e=>e.id===0&&e.type==='jump').length,1);
  for(let i=0;i<3;i++)lobby.advance();
  assert.equal(b.packet.events.filter(e=>e.id===0&&e.type==='jump').length,0);
  a.close();b.close();
});
test('a burst after a stall keeps at most eight commands and delivers a skipped tap once',t=>{
  const {lobby,send}=harness(t),a=send('/events');
  const {token,epoch}=a.packet;
  for(let n=0;n<30;n+=6){
    const cmds=Array.from({length:6},(_,i)=>({seq:n+i+1,input:{jump:n+i===0}}));
    assert.equal(send('/input',{token,epoch,seq:n+6,cmds}).code,204);
  }
  for(let i=0;i<3;i++)lobby.advance();
  assert.equal(a.packet.ack,25);
  assert.equal(a.packet.events.filter(e=>e.id===0&&e.type==='jump').length,1);
  for(let i=0;i<6;i++)lobby.advance();
  assert.equal(a.packet.ack,30);
  assert.ok(!a.packet.events.some(e=>e.id===0&&e.type==='jump'));
  a.close();
});
test('two clients recover from a temporary stream failure with no inherited trigger state',async t=>{
  const {add,streams,play}=harness(t);
  const a=await add('TEST'),b=await add('TEST');
  await play(3,c=>({fire:c===a}));
  assert.equal(a.net.status().phase,'live');assert.equal(a.net.status().humans,2);
  assert.ok(Number.isFinite(a.net.status().rtt));
  a.source.onerror();
  assert.equal(a.net.status().phase,'reconnecting');
  await play(3,()=>({}));assert.deepEqual(b.humans,[1]);
  await new Promise(resolve=>setTimeout(resolve,540));
  assert.equal(a.net.status().phase,'live');
  assert.equal(a.id,0);assert.equal(a.resets,2);
  assert.notEqual(a.source.packet.token,streams.at(-1).packet.token);
  a.events=[];
  await play(36,()=>({}));
  assert.equal(a.events.some(e=>e.id===0&&e.type==='shoot'),false);
});
test('four simultaneous clients agree on aimed fire, death events, scoring and respawn',async t=>{
  const {add,play,send}=harness(t);
  const users=await Promise.all(Array.from({length:4},()=>add('DUEL')));
  const [a,b]=users;
  const {epoch,token}=a.source.packet;
  await play(72,c=>({forward:1,yaw:c.state.players[c.id].yaw}));
  assert.ok(users.every(c=>c.state.players[c.id].weapon==='pistol'));
  await play(20,c=>({aim:true,yaw:c.state.players[c.id].yaw}));
  assert.ok(users.every(c=>c.state.players.every(p=>p.aim===1)));
  await play(180,c=>{
    if(c!==a)return {};
    const p=a.state.players[0],q=a.state.players.find(q=>q.id&&q.hp);
    if(!q)return {};
    return {fire:true,aim:true,yaw:Math.atan2(q.x-p.x,q.z-p.z),pitch:.01};
  });
  const deaths=a.events.filter(e=>e.type==='death');
  assert.equal(deaths.length,3);
  assert.equal(a.state.phase,'end');
  for(const c of users){
    assert.deepEqual(c.events.filter(e=>e.type==='death'),deaths);
    for(const e of deaths){
      assert.ok(e.impulse.y>0);
      // Peers draw a rounded copy of another fighter's ragdoll impulse.
      const impulse=c.state.players[e.target].death.impulse
      assert.deepEqual(impulse,e.target===c.id?e.impulse:shared(e.impulse));
    }
    assert.equal(c.state.players[0].score,1);
  }
  await play(20*60+10,()=>({}));
  assert.equal(b.state.round,2);
  assert.ok(users.every(c=>c.state.players.every(p=>p.hp===100)));
  send('/input?room=DUEL',{token,epoch,seq:5000,input:{jump:true}});
  await play(3,()=>({}));
  assert.equal(b.state.players[0].vy,0);
  assert.ok(a.source.packet.ack<5000);
});

// Include Node's HTTP encoder and parser in the test. The duplex stream pair
// carries HTTP/1.1 bytes both ways without requiring permission to bind a port.
const {duplexPair}=require('node:stream');
test('HTTP streams share one arena and deliver actual POST input to both clients',
  {skip:!duplexPair,timeout:5000},async t=>{
    const http=require('node:http');
    const lobby=createLobby(),server=http.createServer(handler(lobby));
    const sockets=[];
    function createConnection(){
      const [a,b]=duplexPair();
      sockets.push(a,b);server.emit('connection',b);return a;
    }
    t.after(()=>{for(const s of sockets)s.destroy();server.close();});
    const options=path=>({path:path+'?room=wire42',createConnection,headers:{host:'localhost:8080',origin:'http://localhost:8080'}});
    const connect=()=>new Promise((resolve,reject)=>{
      http.get(options('/events'),res=>{
        assert.equal(res.statusCode,200);
        assert.equal(res.headers['content-type'],'text/event-stream');
        resolve(res[Symbol.asyncIterator]());
      }).on('error',reject);
    });
    const read=async stream=>{
      const {value}=await stream.next();
      assert.match(value.toString(),/^data: .*\n\n$/);
      return JSON.parse(value.toString().slice(6));
    };
    const streams=await Promise.all([connect(),connect()]);
    const [a,b]=await Promise.all(streams.map(read));
    assert.notEqual(a.token,b.token);
    const move=packet=>new Promise((resolve,reject)=>{
      const req=http.request({...options('/input'),method:'POST'},res=>{
        res.resume();resolve(res.statusCode);
      });
      req.on('error',reject);
      req.end(JSON.stringify({token:packet.token,epoch:packet.epoch,seq:1,input:{forward:1,jump:true}}));
    });
    assert.deepEqual(await Promise.all([move(a),move(b)]),[204,204]);
    for(let i=0;i<3;i++)lobby.advance();
    const [one,two]=await Promise.all(streams.map(read));
    assert.deepEqual(shared(one.state),shared(two.state));
    assert.deepEqual(one.humans,[0,1]);
    assert.ok(one.state.players.slice(0,2).every(p=>p.vy>0));
  });
test('dash tap and direction survive when release arrives before the press',async t=>{
 const {lobby,send}=harness(t)
 const a=send('/events'),b=send('/events')
 const {token,epoch}=a.packet
 const tap={seq:1,input:{slide:true,strafe:-1}}
 send('/input',{token,epoch,seq:2,cmds:[tap,{seq:2,input:{}}]})
 send('/input',{token,epoch,...tap})
 for(let i=0;i<3;i++)lobby.advance()
 assert.equal(b.packet.state.players[0].evade,'left')
 assert.equal(a.packet.events.filter(e=>e.type==='dash').length,1)
 assert.deepEqual(a.packet.events,b.packet.events)
 a.close();b.close()
})
test('four peers see the same launcher blast, health cost and rocket jump',async t=>{
  const {add,play}=harness(t);
  const users=await Promise.all(Array.from({length:4},()=>add('PRESSURE',{loot:'all.rocket'})));
  const [a]=users;
  // Every pad deals a launcher, so the first seat runs onto one.
  await play(22,c=>c===a?{forward:1,yaw:c.state.players[c.id].yaw}:{});
  assert.equal(a.state.players[0].weapon,'rocket');
  await play(10,c=>c===a?{fire:true,pitch:-1.55}:{});
  for(const c of users){
    assert.equal(c.events.filter(e=>e.type==='boom').length,1);
    assert.deepEqual(c.events,a.events);
    assert.ok(c.state.players[0].vy>12&&c.state.players[0].hp<100);
    assert.equal(c.state.players[0].hp,a.state.players[0].hp);
  }
});
test('HTTPS lobbies isolate rules, transfer host and start together with mixed teams',async t=>{
 const {send,lobby}=harness(t)
 const a=send('/events?room=ICE&lobby=1&mode=teams&name=Snow&loot=wild&map=1&skill=2')
 const b=send('/events?room=ICE&lobby=1&name=Ash')
 const c=send('/events?room=LAVA&lobby=1&map=18&loot=melee&name=Fire')
 const play=n=>{while(n-->0)lobby.advance()}
 play(42)
 assert.equal(a.packet.state.elapsed,0)
 assert.equal(a.packet.state.phase,'lobby')
 assert.deepEqual(b.packet.state.names,['SNOW','ASH','',''])
 assert.equal(b.packet.state.level,2)
 assert.equal(b.packet.state.map,1)
 // Gear rides on pads now, at most a few per round, and every seat sees the same deal.
 assert.ok(b.packet.state.gear.length<=3)
 assert.deepEqual(b.packet.state.gear,a.packet.state.gear)
 assert.equal(c.packet.state.map,18)
 assert.equal(c.packet.state.loot,'melee')
 assert.ok(c.packet.state.pickups.length>=4&&c.packet.state.pickups.every(q=>Sim.presetItems('melee').includes(q.type)))
 assert.equal(b.packet.state.loot,'wild')
 assert.equal(c.packet.state.teams,false)
 assert.deepEqual(a.packet.state.players.map(p=>p.team),[0,1,0,1])
 const start=(code,res)=>send('/input?room='+code,{token:res.packet.token,seq:1,begin:true,input:{}}).code
 assert.equal(start('ICE',b),403)
 a.close();play(6)
 assert.equal(b.packet.state.host,1)
 assert.equal(start('ICE',b),204)
 assert.equal(start('LAVA',c),204)
 play(30)
 assert.equal(b.packet.state.phase,'countdown')
 play(210)
 assert.equal(b.packet.state.phase,'live')
 assert.equal(b.packet.state.map,1)
 assert.equal(c.packet.state.map,18)
 assert.equal(c.packet.state.loot,'melee')
 assert.ok(c.packet.state.pickups.length+c.packet.state.restock.length>=4)
 assert.equal(b.packet.state.loot,'wild')
 for(const p of b.packet.state.players)assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.z))
})
test('a host and guest share a bottomless tour, its gear and the result of walking off an edge',async t=>{
 const {add,play}=harness(t)
 const host=await add('SKY',{lobby:1,skill:'off',map:'rotate.23.24.25',loot:'wild',name:'HOST'})
 const guest=await add('SKY',{lobby:1,name:'GUEST'})
 await play(6,()=>({}))
 for(const c of [host,guest]){
   assert.deepEqual(c.state.route,[23,24,25])
   assert.equal(c.state.map,23)
   assert.ok(c.state.gear.every(g=>Sim.gearOrder().includes(g.type)))
 }
 assert.deepEqual(guest.state.gear,host.state.gear)
 assert.deepEqual(guest.state.pickups,host.state.pickups)
 host.net.begin()
 await play(160,()=>({}))
 assert.equal(host.state.phase,'live')
 const yaw=host.state.players[host.id].z>0?0:Math.PI
 await play(123,c=>c===host?{forward:1,yaw}:{})
 for(const c of [host,guest]){
   assert.equal(c.state.phase,'end')
   assert.equal(c.state.players[guest.id].score,1)
   assert.equal(c.state.players[host.id].deaths,1)
   assert.equal(c.events.filter(e=>e.type==='death'&&e.weapon==='void').length,1)
 }
})
test('two humans with bots off both run straight onto their opening weapons and a new map deals its featured pair',async t=>{
 const {add,play}=harness(t)
 const host=await add('PAIR',{lobby:1,mode:'teams',skill:'off',map:'rotate.26.27.28.29.30.31',loot:'wild',name:'HOST'})
 const guest=await add('PAIR',{lobby:1,name:'GUEST'})
 await play(6,()=>({}))
 host.net.begin()
 await play(164,()=>({}))
 const {Arena}=load(['arena']),{features}=Arena.maps[host.state.map]
 assert.ok(features)
 const types=host.state.pickups.map(q=>q.type)
 assert.ok(features.every(w=>types.includes(w)))
 const nearest=p=>host.state.pickups.slice().sort((x,y)=>Math.hypot(x.x-p.x,x.z-p.z)-Math.hypot(y.x-p.x,y.z-p.z))[0].type
 const openings=host.state.players.slice(0,2).map(nearest)
 await play(27,c=>({yaw:c.state.players[c.id].yaw,forward:1}))
 for(const c of [host,guest]){
   assert.equal(c.state.phase,'live')
   assert.equal(c.state.noBots,true)
   assert.deepEqual(c.state.players.slice(0,2).map(p=>p.weapon),openings)
 }
})
test('the new tour and dealt pads reach both peers but the unrevealed weapon queue stays on the host',async t=>{
 const {add,play}=harness(t)
 const host=await add('AFTER',{lobby:1,skill:'off',map:'rotate.26.27.28.29.30.31',loot:'all',grunts:'on',name:'HOST'})
 const guest=await add('AFTER',{lobby:1,name:'GUEST'})
 await play(6,()=>({}))
 host.net.begin()
 await play(165,()=>({}))
 for(const c of [host,guest]){
   assert.deepEqual(c.state.route,[26,27,28,29,30,31])
   assert.equal(c.state.map,26)
   assert.equal(c.state.phase,'live')
   assert.equal(c.state.loot,'all')
   assert.equal(Object.hasOwn(c.state,'armory'),false)
   assert.ok(c.state.grunts.length>0)
   assert.ok(c.state.pickups.length>=9)
   assert.equal(new Set(c.state.pickups.map(p=>p.type)).size,c.state.pickups.length)
 }
 assert.deepEqual(guest.state.pickups,host.state.pickups)
 assert.deepEqual(guest.state.integrity,host.state.integrity)
})
test('the lobby host edits the room rules in place and guests keep their seats',t=>{
 const {send,lobby}=harness(t)
 const a=send('/events?room=EDIT&lobby=1&name=Host&map=1&loot=classic&skill=1')
 const b=send('/events?room=EDIT&lobby=1&name=Guest&skill=off&mode=teams&loot=melee')
 const play=n=>{while(n-->0)lobby.advance()}
 let seq=1
 const post=(res,packet)=>send('/input?room=EDIT',{token:res.packet.token,seq:seq++,input:{},...packet}).code
 play(6)
 assert.equal(post(b,{ready:true}),204);play(6)
 assert.deepEqual(a.packet.state.ready.slice(0,2),[false,true])
 // A guest cannot change the rules. A stale epoch still lands for the host.
 assert.equal(post(b,{settings:{mode:'teams'}}),403)
 const epoch=a.packet.epoch
 assert.equal(post(a,{settings:{mode:'teams',map:'shuffle.2.3',loot:'melee',grunts:'on',skill:'off',extras:'draft'},epoch:epoch-1}),204)
 for(const res of [a,b]){
   const s=res.packet.state
   assert.equal(s.phase,'lobby')
   assert.equal(s.teams,true)
   assert.equal(s.loot,'melee')
   assert.equal(s.gruntsEnabled,true)
   assert.equal(s.noBots,true)
   assert.equal(s.extras,'draft')
   assert.deepEqual(s.pool,[2,3])
   assert.ok([2,3].includes(s.map)&&s.shuffle)
   assert.deepEqual(s.names.slice(0,2),['HOST','GUEST'])
 }
 assert.equal(a.packet.id,0);assert.equal(b.packet.id,1)
 assert.ok(a.packet.epoch>epoch)
 assert.deepEqual(a.packet.state.ready.slice(0,2),[false,false])
 assert.equal(a.packet.state.waitingForPlayers,false)
 // A pick reaches every seat and deals only those weapons.
 assert.equal(post(a,{settings:{loot:'all.sword.axe.pistol.jet',map:'1'}}),204)
 for(const res of [a,b]){
   assert.equal(res.packet.state.loot,'all')
   assert.deepEqual(res.packet.state.weapons.slice().sort(),['axe','pistol','sword'])
   assert.deepEqual(res.packet.state.kit,['jet'])
   assert.ok(res.packet.state.gear.every(g=>g.type==='jet'))
   assert.ok(res.packet.state.pickups.every(q=>['pistol','sword','axe'].includes(q.type)))
 }
 // Turning bots back on with unknown values falls back to the defaults.
 assert.equal(post(a,{settings:{skill:'9',loot:'lasers',map:'1',extras:'__proto__'}}),204)
 assert.equal(a.packet.state.noBots,false)
 assert.equal(a.packet.state.level,1)
 assert.equal(a.packet.state.loot,'wild')
 assert.equal(a.packet.state.map,1)
 assert.equal(a.packet.state.teams,false)
 assert.equal(a.packet.state.extras,undefined)
 // Mutator tweaks reach every seat on each fighter. Unknown values drop out.
 assert.equal(post(a,{settings:{map:'1',grunts:'overwhelming',gravity:'low',speed:'fast',wallrun:'off',damage:'huge'}}),204)
 for(const res of [a,b]){
   const s=res.packet.state
   assert.deepEqual(s.tweaks,{speed:'fast',gravity:'low',wallrun:'off'})
   assert.equal(s.gruntCount,'overwhelming')
   assert.ok(s.grunts.length>6)
   assert.ok(s.players.every(p=>p.pace===1.3&&p.weight===.45&&p.noWallRun&&p.harm===undefined))
 }
 assert.equal(post(a,{settings:{map:'1'}}),204)
 assert.equal(a.packet.state.tweaks,undefined)
 assert.equal(a.packet.state.gruntsEnabled,false)
 assert.equal(post(a,{settings:null}),400)
 // Once the match starts the rules are locked.
 assert.equal(post(a,{begin:true}),204);play(6)
 assert.equal(a.packet.state.phase,'countdown')
 assert.equal(post(a,{settings:{loot:'melee'}}),204);play(6)
 assert.equal(a.packet.state.loot,'wild')
})
test('after match point the host sends the room back to the lobby to change the rules',t=>{
 const {send,lobby}=harness(t)
 const a=send('/events?room=AGAIN&lobby=1&name=Host&loot=classic&map=1')
 const b=send('/events?room=AGAIN&lobby=1&name=Guest')
 const play=n=>{while(n-->0)lobby.advance()}
 let seq=1
 const post=(res,packet)=>send('/input?room=AGAIN',{token:res.packet.token,seq:seq++,input:{},...packet}).code
 post(a,{begin:true});play(200)
 assert.equal(a.packet.state.phase,'live')
 // End the match on the next step.
 const step=Sim.step
 t.after(()=>{Sim.step=step})
 Sim.step=(s,...rest)=>{Sim.step=step;const events=step(s,...rest);s.phase='over';return events}
 play(6)
 assert.equal(a.packet.state.phase,'over')
 assert.equal(post(a,{settings:{loot:'melee'}}),204);play(6)
 assert.equal(a.packet.state.loot,'classic')
 // The room waits for the host. Guests cannot choose.
 play(600)
 assert.equal(a.packet.state.phase,'over')
 assert.equal(post(b,{after:'lobby'}),204);play(6)
 assert.equal(b.packet.state.phase,'over')
 assert.equal(post(a,{after:'nonsense'}),400)
 assert.equal(post(a,{after:'lobby'}),204);play(6)
 assert.equal(a.packet.state.phase,'lobby')
 assert.equal(post(a,{settings:{loot:'melee',mode:'teams',map:'2'}}),204)
 for(const res of [a,b]){
   assert.equal(res.packet.state.phase,'lobby')
   assert.equal(res.packet.state.loot,'melee')
   assert.equal(res.packet.state.teams,true)
   assert.equal(res.packet.state.map,2)
   assert.deepEqual(res.packet.state.names.slice(0,2),['HOST','GUEST'])
 }
 assert.equal(post(a,{begin:true}),204);play(6)
 assert.equal(b.packet.state.phase,'countdown')
})
test('a rematch starts the next match at once on the same rules with every seat kept',t=>{
 const {send,lobby}=harness(t)
 const a=send('/events?room=REDO&lobby=1&name=Host&loot=melee&map=1')
 const b=send('/events?room=REDO&lobby=1&name=Guest')
 const play=n=>{while(n-->0)lobby.advance()}
 let seq=1
 const post=(res,packet)=>send('/input?room=REDO',{token:res.packet.token,seq:seq++,input:{},...packet}).code
 // Only at match point.
 assert.equal(post(a,{after:'rematch'}),204);play(6)
 assert.equal(a.packet.state.phase,'lobby')
 post(a,{begin:true});play(200)
 const step=Sim.step
 t.after(()=>{Sim.step=step})
 Sim.step=(s,...rest)=>{Sim.step=step;const events=step(s,...rest);s.players[0].score=5;s.phase='over';return events}
 play(6)
 assert.equal(a.packet.state.phase,'over')
 assert.equal(post(a,{after:'rematch'}),204);play(6)
 for(const res of [a,b]){
   assert.equal(res.packet.state.phase,'countdown')
   assert.equal(res.packet.state.round,1)
   assert.equal(res.packet.state.loot,'melee')
   assert.deepEqual(res.packet.state.players.map(p=>p.score),[0,0,0,0])
   assert.deepEqual(res.packet.state.names.slice(0,2),['HOST','GUEST'])
 }
 play(200)
 assert.equal(b.packet.state.phase,'live')
})
test('live online clients can host, wait and start from an invite',async t=>{
 const {add,play}=harness(t)
 const settings={lobby:1,mode:'teams',loot:'wild',skill:1,map:'rotate'}
 const a=await add('CROWN',{...settings,name:'HOST'})
 const b=await add('CROWN',{...settings,name:'RIVAL'})
 await play(12,()=>({fire:true}))
 assert.equal(a.state.phase,'lobby')
 b.net.begin()
 await play(6,()=>({}))
 assert.equal(a.state.phase,'lobby')
 a.net.begin()
 await play(195,()=>({}))
 assert.equal(a.state.phase,'live')
 assert.equal(b.state.teams,true)
 assert.equal(a.state.rotate,true)
 assert.equal(a.state.loot,'wild')
 assert.deepEqual(a.state.names,b.state.names)
 const spawn=b.state.players[1]
 const gap=w=>Math.hypot(w.x-spawn.x,w.y-spawn.y,w.z-spawn.z)
 const opening=b.state.pickups.slice().sort((x,y)=>gap(x)-gap(y))[0]
 assert.ok(gap(opening)<4)
 await play(32,c=>({forward:1,yaw:c.state.players[c.id].yaw}))
 assert.equal(b.state.map,1)
 assert.equal(a.state.map,1)
 assert.equal(b.state.players[1].weapon,opening.type)
 assert.equal(a.state.players[1].weapon,b.state.players[1].weapon)
})
test('clients send an interpolated server tick without sending target positions',async t=>{
  const {add,requests,play}=harness(t)
  const a=await add('TIMING')
  await play(30,()=>({forward:1}))
  const cmds=requests.flatMap(({packet})=>packet.cmds??[])
  const view=new Map(cmds.map(cmd=>[cmd.seq,cmd.viewTick]))
  const ticks=[...view.keys()].sort((a,b)=>a-b).map(seq=>view.get(seq))
  assert.deepEqual(ticks,[...ticks].sort((a,b)=>a-b))
  assert.ok(ticks.at(-1)>=a.source.packet.tick-7&&ticks.at(-1)<a.source.packet.tick)
  assert.ok(cmds.length&&cmds.every(cmd=>!('hitPoses' in cmd.input)&&!('x' in cmd.input)))
})
test('a shared disconnect preserves the running match and expires abandoned rooms',async t=>{
 const {send,lobby}=harness(t)
 const a=send('/events?room=RACE&lobby=1&map=2')
 const b=send('/events?room=RACE&lobby=1')
 const advance=n=>{while(n--)lobby.advance()}
 send('/input?room=RACE',{token:a.packet.token,seq:1,input:{},begin:true})
 advance(240)
 const before=b.packet
 assert.equal(before.state.phase,'live')
 a.close();b.close();advance(600)
 const rejoin=send('/events?room=RACE&lobby=1&seat=1')
 assert.equal(rejoin.packet.id,1)
 assert.equal(rejoin.packet.state.elapsed,before.state.elapsed)
 assert.equal(rejoin.packet.state.map,2)
 assert.equal(rejoin.packet.state.rejoins,1)
 assert.notEqual(rejoin.packet.token,before.token)
 assert.equal(send('/input?room=RACE',{token:before.token,seq:2,input:{}}).code,403)
 rejoin.close();advance(1501)
 assert.equal(lobby.size,0)
})
test('ping reports are per seat, bounded and independent of gameplay commands',async t=>{
 const {send,lobby}=harness(t)
 const a=send('/events?room=PING&lobby=1'),b=send('/events?room=PING&lobby=1')
 for(const [c,rtt] of [[a,22.3],[b,50]]){
   send('/input?room=PING',{token:c.packet.token,seq:1,begin:true,ping:true,input:{fire:true},rtt})
 }
 for(let n=0;n<6;n++)lobby.advance()
 assert.equal(a.packet.state.phase,'lobby')
 assert.deepEqual(a.packet.state.pings,[22,50,null,null])
 assert.deepEqual(a.packet.state.pings,b.packet.state.pings)
 send('/input?room=PING',{token:a.packet.token,seq:2,ping:true,input:{},rtt:1e9})
 for(let n=0;n<6;n++)lobby.advance()
 assert.equal(b.packet.state.pings[0],9999)
})
test('one stale failed input does not tear down a healthy server stream',async t=>{
 let stream,lose,posted=0
 class Source{constructor(){stream=this}close(){}}
 const post=()=>++posted===1?new Promise((_,reject)=>{lose=reject}):Promise.resolve({ok:true})
 const {Online,Sim}=load(['arena','sim','online'],{globals:{EventSource:Source,fetch:post}})
 const client=Online.connect(()=>{},assert.fail)
 t.after(()=>client.close())
 stream.onmessage({data:JSON.stringify({state:Sim.create(2),id:0,events:[],humans:[0],ack:-1,epoch:1,tick:3})})
 for(let i=0;i<5;i++)client.tick({forward:1})
 await new Promise(resolve=>setImmediate(resolve))
 lose(Error('lost input'))
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(client.status().phase,'live')
 assert.equal(client.status().reconnects,0)
})
test('timed-out lobby ping and start keep the stream and retry the start on the same seat',async t=>{
 let stream,now=100,opens=0,closed=0
 const timeouts=new Map(),sent=[]
 class Source{constructor(){stream=this;opens++}close(){closed++}}
 const post=(_,opts)=>{
   sent.push(JSON.parse(opts.body))
   if(sent.length>2)return Promise.resolve({ok:true})
   return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('timeout'))))
 }
 const {Online,Sim}=load(['arena','sim','online'],{globals:{EventSource:Source,fetch:post,performance:{now:()=>now},
   setTimeout:(fn,ms)=>{timeouts.set(ms,fn);return ms},clearTimeout:ms=>timeouts.delete(ms)}})
 const client=Online.connect(()=>{},assert.fail,'TIME',{lobby:1})
 t.after(()=>client.close())
 const state=Object.assign(Sim.create(4),{phase:'lobby',host:0})
 const deliver=()=>stream.onmessage({data:JSON.stringify({state,id:0,events:[],humans:[0],ack:-1,epoch:1,tick:3})})
 const flush=()=>new Promise(resolve=>setImmediate(resolve))
 deliver();client.tick({});assert.ok(sent[0].ping)
 now+=4000;deliver();timeouts.get(4000)();await flush()
 assert.equal(client.status().reconnects,0)
 client.begin();assert.ok(sent[1].begin)
 now+=1800;deliver();timeouts.get(1800)();await flush()
 assert.ok(client.status().delayed)
 now+=400;client.tick({});await flush()
 assert.ok(sent[2].begin)
 assert.equal(client.status().delayed,false)
 state.phase='countdown';deliver();now+=3000;client.tick({})
 assert.equal(sent.filter(c=>c.begin).length,2)
 assert.equal(closed,0)
 assert.equal(opens,1)
 assert.equal(client.status().phase,'live')
})
test('a stale open stream never shifts a reconnecting player to a different team',t=>{
 const {send}=harness(t)
 const old=send('/events?room=SEATS&mode=teams')
 const peer=send('/events?room=SEATS')
 const retry=()=>send('/events?room=SEATS&seat=0')
 assert.equal(retry().packet.error,'Seat pending')
 old.close()
 const next=retry()
 assert.equal(next.packet.id,0)
 assert.deepEqual(next.packet.humans,[1,0])
 assert.notEqual(old.packet.token,next.packet.token)
 peer.close();next.close()
})
test('bots off is host-owned and never spawns extra fighters, even after a map change',async t=>{
 const {add,play}=harness(t)
 const a=await add('NOBOTS',{lobby:1,skill:'off',map:'rotate'})
 assert.ok(a.state.waitingForPlayers)
 a.net.begin()
 await play(12,()=>({}))
 assert.equal(a.state.phase,'lobby')
 const b=await add('NOBOTS',{lobby:1,skill:2})
 await play(6,()=>({}))
 assert.ok(b.state.noBots)
 assert.equal(a.state.waitingForPlayers,false)
 a.net.begin()
 await play(210,()=>({}))
 const health=()=>a.state.players.map(p=>p.hp)
 assert.deepEqual(health(),[100,100,0,0])
 assert.equal(a.state.phase,'live')
 const c=await add('NOBOTS',{lobby:1})
 assert.ok(c.state.players[2].waiting)
 assert.equal(c.state.players[2].hp,0)
 await play(5400+20*60+60,()=>({}))
 assert.equal(a.state.round,2)
 assert.equal(a.state.map,2)
 assert.deepEqual(health(),[100,100,100,0])
 assert.ok(a.state.players.every(p=>p.score===0))
 assert.deepEqual(a.state.players[3],b.state.players[3])
})
test('human duels pause on disconnect and resume without bots, free wins or a timer jump',t=>{
 const {send,lobby}=harness(t)
 const a=send('/events?room=DUOS&lobby=1&skill=off&mode=teams')
 const b=send('/events?room=DUOS&lobby=1')
 const step=n=>{while(n--)lobby.advance()}
 send('/input?room=DUOS',{token:a.packet.token,seq:1,input:{},begin:true})
 step(204)
 const before=b.packet.state
 b.close();step(300)
 assert.equal(a.packet.state.time,before.time)
 assert.ok(a.packet.state.waitingForPlayers)
 assert.deepEqual(a.packet.state.players.map(p=>p.hp),[100,0,0,0])
 assert.equal(a.packet.state.players[0].score,0)
 const rejoin=send('/events?room=DUOS&lobby=1&seat=1')
 assert.equal(rejoin.packet.state.phase,'live')
 assert.equal(rejoin.packet.state.players[1].hp,100)
 step(6)
 assert.ok(a.packet.state.time<before.time)
 rejoin.close()
 const newFriend=send('/events?room=DUOS&lobby=1')
 assert.equal(newFriend.packet.state.phase,'countdown')
 step(192)
 assert.deepEqual(a.packet.state.players.map(p=>p.hp),[100,100,0,0])
})
test('empty seats do not take kills or share round points in a no-fill team match',async t=>{
 const {add,play}=harness(t)
 const a=await add('TEAMS',{lobby:1,skill:'off',mode:'teams',map:0,loot:'all.pistol'})
 const b=await add('TEAMS',{lobby:1})
 await play(6,()=>({}))
 a.net.begin();await play(186,()=>({}))
 await play(72,c=>({forward:1,yaw:c.state.players[c.id].yaw}))
 await play(180,c=>{
   const [p,q]=c.state.players
   return c===a?{fire:true,aim:true,yaw:Math.atan2(q.x-p.x,q.z-p.z),pitch:.01}:{}
 })
 assert.equal(b.state.phase,'end')
 assert.deepEqual(a.state.players.map(p=>p.score),[1,0,0,0])
 assert.deepEqual(a.state.players.map(p=>p.kills),[1,0,0,0])
})

test('an online shuffle is owned by the host, independent of the arsenal and shared by late joiners',async t=>{
 const {add,play}=harness(t)
 const a=await add('TOUR',{map:'shuffle',skill:'off',loot:'classic',lobby:1})
 const b=await add('TOUR',{map:'3',loot:'wild',lobby:1})
 await play(10,()=>({}))
 assert.ok(a.state.shuffle&&b.state.rotate)
 assert.equal(a.state.loot,'classic')
 assert.deepEqual(a.state.route,b.state.route)
 assert.equal(new Set(a.state.route).size,Sim.mapOrder().length)
 assert.equal(b.state.map,a.state.route[0])
})

test('an online map pool from the host link is shared by late joiners',async t=>{
 const {add,play}=harness(t)
 const a=await add('POOL',{map:'rotate.6.2.0',skill:'off',loot:'classic',lobby:1})
 const b=await add('POOL',{map:'shuffle',lobby:1})
 await play(10,()=>({}))
 assert.deepEqual(a.state.pool,[2,6,0])
 assert.deepEqual(b.state.route,[2,6,0])
 assert.equal(b.state.map,2)
 assert.ok(!b.state.shuffle)
})

test('mixed lobby drafts use host rules, one vote per player, shared builds and a new epoch',async t=>{
  const {add,play,requests,lobby,streams}=harness(t)
  const a=await add('DRAFT',{skill:'off',extras:'chaos',map:0})
  const b=await add('DRAFT',{extras:'standard'})
  assert.equal(b.state.extras,'chaos')
  assert.deepEqual(a.state.partyRound,b.state.partyRound)
  const epoch=streams[0].packet.epoch
  for(let i=0;i<7300&&a.state.phase!=='draft';i++)lobby.advance()
  assert.equal(a.state.phase,'draft')
  const left=a.state.offers[0][2],right=b.state.offers[1][1]
  a.net.pick(2);a.net.pick(0);b.net.pick(1)
  assert.ok(requests.some(r=>r.packet.pick===2))
  await play(6,()=>({}))
  assert.deepEqual(a.state.votes,[2,1,-1,-1])
  await play(32,()=>({}))
  assert.equal(a.state.round,2)
  assert.ok(streams[0].packet.epoch>epoch)
  assert.deepEqual(b.state.builds,[[left],[right],[],[]])
  assert.deepEqual(a.state.builds,b.state.builds)
})

test('a human-only draft holds votes and time across a disconnect and a map change',t=>{
  const {send,lobby}=harness(t)
  const join='/events?room=CARDS&lobby=1'
  const a=send(join+'&skill=off&extras=chaos&map=rotate&loot=wild')
  const b=send(join)
  const step=n=>{while(n--)lobby.advance()}
  const input=(c,seq,data)=>send('/input?room=CARDS',{
    token:c.packet.token,epoch:c.packet.epoch,round:c.packet.state.round,seq,input:{},...data
  })
  input(a,1,{begin:true})
  for(let i=0;i<7300&&a.packet.state.phase!=='draft';i++)lobby.advance()
  assert.equal(a.packet.state.phase,'draft')
  input(a,2,{pick:2})
  step(6)
  const {time,offers,partyRound,map}=a.packet.state
  b.close()
  step(540)
  assert.equal(a.packet.state.phase,'draft')
  assert.ok(a.packet.state.waitingForPlayers)
  assert.equal(a.packet.state.time,time)
  const back=send(join+'&seat=1')
  assert.deepEqual(back.packet.state.offers,offers)
  assert.deepEqual(back.packet.state.votes,[2,-1,-1,-1])
  input(back,1,{pick:1})
  step(39)
  assert.equal(a.packet.state.phase,'countdown')
  step(3*60+6)
  assert.equal(a.packet.state.phase,'live')
  assert.equal(a.packet.state.round,2)
  assert.notEqual(a.packet.state.map,map)
  assert.notDeepEqual(a.packet.state.partyRound,partyRound)
  assert.deepEqual(a.packet.state.builds,[[offers[0][2]],[offers[1][1]],[],[]])
  assert.deepEqual(back.packet.state.builds,a.packet.state.builds)
  assert.deepEqual(back.packet.state.integrity,a.packet.state.integrity)
})
test('players ready up in the lobby and between rounds, and the host cannot skip the break alone',t=>{
  const {send,lobby}=harness(t)
  const join='/events?room=READY&lobby=1&skill=off'
  const a=send(join),b=send(join)
  const step=n=>{while(n--)lobby.advance()}
  let seq=0 // Shared by both players. The server only needs it to rise per player.
  const input=(c,data)=>send('/input?room=READY',{token:c.packet.token,epoch:c.packet.epoch,seq:++seq,input:{},...data}).code
  step(6)
  assert.deepEqual(a.packet.state.ready,[false,false,null,null])
  input(b,{ready:true});step(6)
  assert.deepEqual(a.packet.state.ready,[false,true,null,null])
  input(b,{ready:false});input(a,{ready:true});step(6)
  assert.deepEqual(b.packet.state.ready,[true,false,null,null])
  // The host may start before everyone is ready. Ready flags then clear.
  assert.equal(input(a,{begin:true}),204);step(6)
  assert.equal(a.packet.state.phase,'countdown')
  assert.deepEqual(a.packet.state.ready,[false,false,null,null])
  // Ready is ignored during play.
  for(let i=0;i<7000&&a.packet.state.phase!=='end';i++){if(i===300)input(a,{ready:true});lobby.advance()}
  assert.equal(a.packet.state.phase,'end')
  assert.deepEqual(a.packet.state.ready,[false,false,null,null])
  const round=a.packet.state.round
  // One ready player, host included, does not cut the break short.
  input(a,{ready:true});input(a,{begin:true});step(120)
  assert.equal(a.packet.state.phase,'end')
  assert.deepEqual(b.packet.state.ready,[true,false,null,null])
  // Once everyone is ready the next round starts at once.
  input(b,{ready:true});step(6)
  assert.equal(a.packet.state.round,round+1)
  assert.equal(a.packet.state.phase,'countdown')
  assert.deepEqual(a.packet.state.ready,[false,false,null,null])
})
test('without everyone ready the break between rounds lasts fifteen seconds',t=>{
  const {send,lobby}=harness(t)
  const join='/events?room=WAIT&lobby=1&skill=off'
  const a=send(join),b=send(join)
  send('/input?room=WAIT',{token:a.packet.token,epoch:a.packet.epoch,seq:1,input:{},begin:true})
  let ended=0
  for(let i=0;i<7000&&a.packet.state.phase!=='end';i++)lobby.advance()
  assert.equal(a.packet.state.phase,'end')
  send('/input?room=WAIT',{token:b.packet.token,epoch:b.packet.epoch,seq:1,input:{},ready:true})
  while(a.packet.state.phase==='end'&&ended<20*60){lobby.advance();ended++}
  assert.ok(Math.abs(ended-15*60)<=6,'break lasted '+ended+' ticks')
})

test('the host controls hand magazines and relic charges, and a swap tap between snapshots stows a charged relic',async t=>{
  const {add,play}=harness(t)
  const users=await Promise.all(Array.from({length:4},()=>add('TEMPEST')))
  const [owner]=users
  const step=Sim.step
  let seeded=false
  t.mock.method(Sim,'step',(s,...rest)=>{
    if(!seeded){
      seeded=true
      const p=s.players[0]
      Object.assign(p,{x:0,y:0,z:-11,yaw:0,pitch:0,weapon:'pistol',ammo:6,backup:null,backupAmmo:0})
      Sim.grantGear(p,'arms')
      s.pickups.push({x:0,y:0,z:-10.47,type:'godhammer',ammo:Sim.stats.godhammer.ammo,pad:true})
    }
    return step(s,...rest)
  })
  await play(6,(c,i)=>c===owner?{use:i===0,yaw:0}:{})
  await play(86,c=>c===owner?{alt:true,yaw:0}:{})
  for(const c of users){
    const p=c.state.players[0]
    assert.equal(p.weapon,'godhammer')
    assert.equal(p.ammo,Sim.stats.godhammer.ammo)
    assert.ok(p.relic.charged&&p.relic.drawn)
    assert.ok(c.events.some(e=>e.type==='thunder'&&e.id===0))
  }
  // A one-tick swap is not lost between snapshots: the relic goes to the
  // backup slot with its uses, and the four hands fire the pistol.
  await play(26,(c,i)=>c===owner?{swap:i===0,yaw:0}:{})
  await play(18,(c,i)=>c===owner?{fire:i<17,yaw:.6}:{})
  await play(6,()=>({}))
  for(const c of users){
    const p=c.state.players[0]
    assert.equal(p.weapon,'pistol')
    assert.equal(p.relic,undefined)
    assert.deepEqual([p.backup,p.backupAmmo],['godhammer',Sim.stats.godhammer.ammo])
    assert.deepEqual(p.hands.ammo,[5,5,5,5])
    assert.deepEqual(c.events.filter(e=>e.type==='shoot'&&!e.id).map(e=>e.hand),[0,1,2,3])
  }
})
