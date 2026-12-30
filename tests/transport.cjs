const {createLobby,createServer,handler}=require('../server.cjs');
const {duplexPair}=require('node:stream');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {once}=require('node:events');
const assert=require('node:assert/strict');
const test=require('node:test');
const src=['arena','sim','online'].map(f=>readFileSync(join(__dirname,'..','src',f+'.js'),'utf8')).join('\n');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
let WebSocket;
try{WebSocket=require('ws');}catch{}
const wsTest={timeout:5000,skip:!(duplexPair&&WebSocket)};
// Deflate makes delivery asynchronous. Most tests step one tick per flush,
// so they use raw frames. One test below covers the compressed transport.
function harness(t,deflate=false){
  const room=createLobby(),server=createServer(room,{deflate}),sockets=[],clients=[];
  t.after(()=>{
    clients.forEach(c=>c.net.close());
    sockets.forEach(s=>s.destroy());
    server.close();
  });
  const site={protocol:'http:',host:'localhost:8080'};
  function createConnection(){
    const [a,b]=duplexPair();
    sockets.push(a,b);server.emit('connection',b);
    return a;
  }
  const peers=[];
  class BrowserSocket extends WebSocket{
    constructor(url){
      super(url,{origin:'http://'+site.host,createConnection});
      peers.push(this);
    }
  }
  const Online=new Function('location','WebSocket','EventSource','fetch',src+'\nreturn Online')(site,BrowserSocket,assert.fail,assert.fail);
  async function add(name,options={}){
    const client={events:[]};
    client.net=Online.connect((state,events,id,humans)=>{
      Object.assign(client,{state,id,humans});
      client.events.push(...events);
    },assert.fail,'WS1',{skill:'off',lobby:1,name,...options});
    clients.push(client);
    client.socket=peers.at(-1);
    await flush();
    return client;
  }
  async function play(n,input){
    for(let i=0;i<n;i++){
      for(const c of clients)c.net.tick(input?.(c,i)||{});
      await flush();room.advance();await flush();
    }
  }
  function health(){
    let out;
    const res={
      writeHead(code,headers){assert.equal(code,200);assert.equal(headers['Cache-Control'],'no-store');return this;},
      end(body){out=JSON.parse(body);}
    };
    handler(room)({url:'/healthz',method:'GET',headers:{}},res);
    return out;
  }
  return {room,add,play,peers,health,createConnection};
}
test('two real socket clients share snapshots, input, ping and occupancy with no HTTP posts',wsTest,async t=>{
  const {add,play,health}=harness(t);
  assert.deepEqual(health(),{humans:0});
  const a=await add('HOST'),b=await add('GUEST');
  assert.equal(a.net.status().transport,'ws');
  assert.deepEqual(health(),{humans:2});
  await play(6);
  assert.deepEqual(a.state.names,['HOST','GUEST','','']);
  assert.equal(a.state.waitingForPlayers,false);
  a.net.begin();await play(190);
  assert.equal(a.state.phase,'live');
  const sent=[];
  const send=a.socket.send.bind(a.socket);
  a.socket.send=body=>{sent.push(JSON.parse(body));send(body);};
  await play(6,(c,i)=>c===a?{forward:1,sprint:i>=1,yaw:a.state.players[0].yaw}:{});
  assert.equal(b.state.players[0].sprinting,true);
  assert.ok(b.state.players[0].stamina<1 && b.state.players[0].stamina>0);
  assert.equal(b.state.players[1].stamina,1);
  await play(18,(c,i)=>c===a?{forward:1,sprint:true,jump:i===2,yaw:a.state.players[0].yaw}:{});
  assert.ok(sent.some(m=>m.input.sprint));
  assert.ok(sent.every(m=>Number.isInteger(m.viewTick)));
  assert.equal(b.events.filter(e=>e.type==='jump'&&e.id===0).length,1);
  assert.ok(b.state.players[0].vy>0);
  assert.ok(Number.isFinite(a.net.status().rtt));
  assert.ok(Number.isFinite(a.state.pings[1]));
  b.net.close();await play(6);
  assert.deepEqual(health(),{humans:1});
  assert.equal(a.state.waitingForPlayers,true);
  a.net.close();await flush();
  assert.deepEqual(health(),{humans:0});
});
test('WebSocket peers carry their draft into a new arena with fresh cover and mutation',wsTest,async t=>{
  const {add,play,room}=harness(t);
  const a=await add('HOST',{extras:'chaos',map:'rotate',loot:'wild'});
  const b=await add('GUEST',{extras:'standard'});
  await play(6);
  assert.equal(b.state.extras,'chaos');
  a.net.begin();
  await play(190);
  assert.equal(a.state.phase,'live');
  assert.equal(b.state.map,1);
  const original=a.state.mutation;
  // Idle until timeout, draining the socket every snapshot.
  for(let i=0;i<2400&&a.state.phase!=='draft';i++){
    room.advance();room.advance();room.advance();await flush();
  }
  assert.equal(b.state.phase,'draft');
  const builds=[[a.state.offers[0][1]],[b.state.offers[1][2]],[],[]];
  a.net.pick(1);b.net.pick(2);
  await play(42);
  assert.equal(b.state.phase,'countdown');
  await play(120);
  for(const {state} of [a,b]){
    assert.equal(state.phase,'live');
    assert.equal(state.map,2);
    assert.notEqual(state.mutation,original);
    assert.deepEqual(state.builds,builds);
    assert.ok(state.integrity.length&&state.integrity.every(hp=>hp>0));
    assert.ok(state.cycleTime<1);
  }
  assert.equal(a.state.mutation,b.state.mutation);
});
test('WebSocket reconnect keeps the original seat and previous match state',wsTest,async t=>{
  const {add,play,health,peers}=harness(t);
  const a=await add('A'),b=await add('B');
  await play(6);a.net.begin();await play(190);
  a.socket.close();await play(6);
  assert.equal(a.net.status().phase,'reconnecting');
  assert.deepEqual(health(),{humans:1});
  assert.equal(b.state.waitingForPlayers,true);
  await new Promise(resolve=>setTimeout(resolve,530));
  await play(6);
  assert.equal(a.id,0);
  assert.equal(a.state.phase,'live');
  assert.equal(a.net.status().transport,'ws');
  assert.equal(peers.length,3);
  assert.deepEqual(health(),{humans:2});
  assert.equal(b.state.waitingForPlayers,false);
});
test('socket upgrades enforce same-host requests and valid room codes',wsTest,async t=>{
  const {createConnection,health}=harness(t);
  for(const [path,origin] of [['play','https://another.invalid'],['play?room=bad/room','http://localhost:8080']]){
    const socket=new WebSocket('ws://localhost:8080/'+path,{origin,createConnection});
    await once(socket,'error');
  }
  assert.deepEqual(health(),{humans:0});
});
test('a refused socket upgrade falls back once with cookie-free HTTP input',async t=>{
  let stream,tries=0,request;
  class Blocked{
    constructor(url){assert.match(url,/^wss:\/\/example\.org\/play\?room=X/);tries++;queueMicrotask(()=>{this.onerror();this.onclose();});}
    close(){}
  }
  class Source{
    constructor(url){this.url=url;stream=this;}
    close(){}
  }
  const post=async(url,opts)=>{request={url,opts};return {ok:true};};
  const {Online,Sim}=new Function('location','WebSocket','EventSource','fetch',src+'\nreturn {Online,Sim}')(
    {protocol:'https:',host:'example.org'},Blocked,Source,post);
  const client=Online.connect(()=>{},assert.fail,'X');
  t.after(()=>client.close());
  await flush();
  assert.equal(stream.url,'/events?room=X&v=dev');
  stream.onmessage({data:JSON.stringify({state:Sim.create(2),id:0,events:[],humans:[0],ack:-1,epoch:1,tick:3})});
  client.tick({forward:1});
  assert.equal(client.status().transport,'http');
  assert.equal(tries,1);
  assert.equal(request.url,'/input?room=X');
  assert.equal(request.opts.credentials,'omit');
});
test('compressed sockets negotiate deflate and still deliver ordered snapshots',wsTest,async t=>{
  const {add,room}=harness(t,true);
  const a=await add('HOST'),b=await add('GUEST');
  const settle=async()=>{for(let i=0;i<20&&!(a.state&&b.state);i++)await new Promise(r=>setTimeout(r,5));};
  await settle();
  assert.match(a.socket.extensions,/permessage-deflate/);
  for(let i=0;i<12;i++)room.advance();
  for(let i=0;i<40&&a.state?.names[1]!=='GUEST';i++)await new Promise(r=>setTimeout(r,5));
  assert.deepEqual(a.state.names,['HOST','GUEST','','']);
  assert.equal(b.id,1);
});
