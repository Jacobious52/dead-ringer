// Mock the HTTP transport at the request/response boundary. No ports required.
const {createRoom,handler,peerView:shared} = require('../server.cjs');
const assert=require('node:assert/strict');
const test=require('node:test');
const {EventEmitter}=require('node:events');
class Response extends EventEmitter{
  writeHead(status,headers){this.status=status;this.headers=headers;return this;}
  write(data){this.message=JSON.parse(data.slice(6));return true;}
  end(data){
    if(data&&this.headers?.['Content-Type']==='application/json')this.message=JSON.parse(data);
    else if(data)this.write(data);
    this.writableEnded=true;
  }
}
function mock(room){
  const service=handler(room);
  function send(url,body,origin){
    const res=new Response();
    const req=Object.assign(new EventEmitter(),{
      headers:{host:'localhost:8080',origin},url,method:body===undefined?'GET':'POST',setEncoding(){}});
    service(req,res);
    if(body!==undefined){req.emit('data',body);req.emit('end');}
    return res;
  }
  return {
    connect:()=>send('/events'),
    post:(c,seq,input)=>send('/input',JSON.stringify({token:c.message.token,seq,input})).status,
    advance:n=>{while(n-->0)room.advance();},
    send
  };
}
test('two players see the same arena, valid inputs, bot fill and disconnect handling',()=>{
  const {connect,post,advance}=mock(createRoom());
  const a=connect(),b=connect();
  assert.equal(a.status,200);
  assert.equal(a.headers['Content-Type'],'text/event-stream');
  assert.notEqual(a.message.token,b.message.token);
  assert.equal(a.message.id,0);assert.equal(b.message.id,1);
  assert.equal(post(a,1,{forward:1}),204);
  assert.equal(post(a,0,{forward:-1}),204);
  assert.equal(post(b,2,{strafe:30,hp:999,x:500}),204);
  const before=b.message.state;
  advance(18);
  assert.deepEqual(a.message.humans,[0,1]);
  assert.equal(a.message.ack,1);assert.equal(b.message.ack,2);
  // Owners alone receive their physics bookkeeping. Everything drawn matches.
  assert.deepEqual(shared(a.message.state),shared(b.message.state));
  const players=a.message.state.players;
  assert.equal(players[0].weapon,'pistol');
  assert.ok(players[1].x<before.players[1].x);assert.equal(players[1].hp,100);
  assert.notEqual(players[2].z,before.players[2].z);
  b.emit('close');advance(3);
  assert.deepEqual(a.message.humans,[0]);
  assert.equal(post(b,3,{forward:1}),403);
  const c=connect();assert.equal(c.message.id,1);assert.notEqual(c.message.token,b.message.token);
  advance(60);assert.equal(a.message.state.players[0].vx,0);
});
test('room limits, request validation and disconnect reset',()=>{
  const {connect,send,advance}=mock(createRoom());
  const clients=Array.from({length:4},connect);
  assert.equal(connect().message.error,'Room full');
  assert.equal(send('/input','{}').status,400);
  assert.equal(send('/input','x'.repeat(3000)).status,413);
  assert.equal(send('/input','{broken').status,400);
  assert.equal(send('/input','{}','http://other.invalid').status,403);
  assert.equal(send('/src/sim.js').status,404);
  advance(75);
  for(const c of clients)c.emit('close');
  assert.equal(connect().message.state.elapsed,0);
});

test('browser prediction reconciles with authoritative input and emits effects only once',async()=>{
  const {readFileSync}=require('node:fs');
  const {join}=require('node:path');
  const src=['arena','sim','online'].map(f=>readFileSync(join(__dirname,'..','src',f+'.js'),'utf8')).join('\n');
  const room=createRoom(), net=mock(room);
  const sources=[];
  class Stream extends Response {
    constructor(url){
      super();
      assert.equal(url,'/events?v=dev');
      sources.push(this);
    }
    write(data){super.write(data);this.onmessage({data:data.slice(6)});}
    close(){this.emit('close');}
  }
  async function request(url,options){
    assert.equal(url,'/input');
    return {ok:net.send(url,options.body).status===204};
  }
  const online=new Function('EventSource','fetch',src+'\nreturn Online')(Stream,request);
  const frames=[],grabs=[];
  function add(){
    const player=online.connect((state,events,id,humans)=>{
      frames[id]={state,humans};
      for(const e of events)if(e.type==='pickup'&&e.id===id)grabs.push(id);
    },assert.fail);
    room.joinRoom(sources.at(-1));
    return player;
  }
  const a=add(),b=add();
  const origin=frames[0].state.players[0].x;
  const move={forward:1,yaw:frames[0].state.players[0].yaw,pitch:0};
  for(let i=0;i<24;i++){
    a.tick(move);b.tick({forward:0,yaw:0,pitch:0});
    if(i===0)assert.ok(frames[0].state.players[0].x>origin);
    net.advance(1);
    await new Promise(resolve=>setImmediate(resolve));
  }
  assert.deepEqual(grabs,[0]);
  assert.deepEqual(frames[1].humans,[0,1]);
  assert.equal(frames[1].state.players[0].weapon,'pistol');
  assert.ok(Math.abs(frames[0].state.players[0].x-frames[1].state.players[0].x)<.5);
  a.close();net.advance(3);assert.deepEqual(frames[1].humans,[1]);b.close();
});
test('a short jump tap survives two updates within one server tick',()=>{
  const {connect,post,advance}=mock(createRoom());
  const c=connect();
  post(c,1,{jump:true});post(c,2,{jump:false});advance(3);
  assert.ok(c.message.state.players[0].vy>0);assert.equal(c.message.ack,2);
});
test('health and HTTPS requests behind a TLS terminator remain same-host only',()=>{
 const {send}=mock(createRoom())
 assert.equal(send('/healthz').status,200)
 assert.deepEqual(send('/healthz').message,{humans:0})
 const c=send('/events',undefined,'https://localhost:8080')
 assert.equal(c.status,200)
 assert.deepEqual(send('/healthz').message,{humans:1})
 const body=JSON.stringify({seq:1,input:{jump:true},token:c.message.token})
 assert.equal(send('/input',body,'https://localhost:8080').status,204)
 assert.equal(send('/input',body,'https://example.org').status,403)
})
test('all arena and menu music routes serve cacheable, distinct Ogg files',async()=>{
 const service=handler(createRoom());
 const get=url=>new Promise(resolve=>{
   const res=new Response()
   res.end=body=>resolve({status:res.status,headers:res.headers,body})
   service({headers:{},method:'GET',url},res)
 })
 const sizes=new Set()
 for(const i of [...Array(20).keys(),'menu']){
   const {status,headers,body}=await get('/music/'+i+'.ogg?v=1')
   assert.equal(status,200)
   assert.equal(headers['Content-Type'],'audio/ogg')
   assert.match(headers['Cache-Control'],/max-age=/)
   assert.equal(body.subarray(0,4).toString(),'OggS')
   assert.equal(body.length,headers['Content-Length'])
   sizes.add(body.length)
 }
 assert.equal(sizes.size,21)
 for(const url of ['/music/20.ogg','/music/01.ogg','/music/../server.cjs','/music/1.ogg/x','/music/1.mp3'])assert.equal((await get(url)).status,404)
})
