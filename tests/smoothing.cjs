// Replay the 60 Hz client against a fixed-speed moving target over a
// simulated ordered transport. No live server, sleep or wall clock.
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const test=require('node:test');
const code=['arena','sim'].map(f=>readFileSync(join(__dirname,'../src',f+'.js'),'utf8')).join('\n');
const current=readFileSync(join(__dirname,'../src/online.js'),'utf8');
function session(t,online=current){
  const sent=[];
  let now=0,socket,state;
  class WS{
    constructor(){socket=this;this.readyState=1;this.bufferedAmount=0;}
    send(data){sent.push({...JSON.parse(data),at:now});}
    close(){}
  }
  const {Online,Sim}=new Function('location','WebSocket','performance',code+'\n'+online+'\nreturn {Online,Sim}')(
    {protocol:'https:',host:'example.org'},WS,{now:()=>now*1000/60});
  const net=Online.connect(s=>{state=s;},assert.fail);
  t.after(()=>net.close());
  const world=Sim.create(2);
  function deliver(packet){socket.onmessage({data:JSON.stringify(packet)});}
  function send(tick,changes={}){
    deliver({epoch:1,id:0,tick,ack:-1,state:world,humans:[0,1],events:[],...changes});
  }
  return {sent,net,world,send,deliver,get state(){return state;},set now(n){now=n;}};
}
function run(t,online,rtt,jitter,hz=60){
  const c=session(t,online),frames=[],acks=[];
  let seed=5942,last,stalls=0,error=0,total=0,delays=0;
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296*2-1)*jitter;
  const {net,world}=c;
  const angle=.05;
  const speed=2*angle;
  function snapshot(tick){
    // Constant-speed circle on the open floor. One revolution every ~2s.
    const a=tick*angle;
    Object.assign(world.players[1],{x:2*Math.sin(a),z:-8+2*Math.cos(a),vx:6*Math.cos(a),vz:-6*Math.sin(a),yaw:a});
    c.send(tick,{ack:c.sent.at(-1)?.seq??-1});
  }
  for(let n=0;n<1200;n++){
    c.now=n;
    if(n%3===0)frames.push({tick:n,when:n+Math.round(Math.max(0,rtt/2+noise())*.06)});
    while(frames.length&&frames[0].when<=n)snapshot(frames.shift().tick);
    while(acks.length&&acks[0].when<=n)c.deliver({receipt:acks.shift().seq,status:204});
    const was=c.sent.length;
    net.tick({});
    if(c.sent.length>was)acks.push({seq:c.sent.at(-1).seq,when:n+Math.ceil(Math.max(1,rtt+noise())*.06)});
    for(let f=0;f<hz/60;f++){
      net.render?.(f*60/hz);
      if(!c.state)continue;
      const p=c.state.players[1];
      if(last&&n>=120){
        const amount=Math.hypot(p.x-last.x,p.z-last.z)*hz/60;
        stalls+=amount<.0001;
        error+=(amount/speed-1)**2;
        total++;
        delays+=net.status().bufferMs||0;
      }
      last=p;
    }
  }
  return {stalls,total,rmsPercent:+(Math.sqrt(error/total)*100).toFixed(2),
    inputsPerSecond:+(c.sent.filter(p=>p.at>=120).length/18).toFixed(1),bufferMs:Math.round(delays/total)};
}
for(const [rtt,jitter] of [[33,0],[150,35],[250,60]]){
  test('remote motion at '+rtt+' ms RTT with ±'+jitter+' ms snapshot jitter',t=>{
    const stats=run(t,current,rtt,jitter);
    if(process.env.COMPARE_NETCODE){
      const baseline=run(t,readFileSync(process.env.COMPARE_NETCODE,'utf8'),rtt,jitter);
      t.diagnostic(JSON.stringify({baseline,stats}));
    }
    assert.ok(stats.inputsPerSecond>=29.9,JSON.stringify(stats));
    assert.ok(stats.stalls<stats.total*.02,JSON.stringify(stats));
    assert.ok(stats.rmsPercent<15,JSON.stringify(stats));
    if(!jitter)assert.equal(stats.bufferMs,50);
    else assert.ok(stats.bufferMs>50&&stats.bufferMs<=100);
  });
}
test('draws actors between network ticks at 120 Hz',t=>{
  const stats=run(t,current,150,35,120);
  assert.ok(stats.rmsPercent<15,JSON.stringify(stats));
  assert.ok(stats.stalls<stats.total*.02);
});
test('warp, recall, rejoin and new rounds never blend across the old pose',t=>{
  const c=session(t),q=c.world.players[1];
  c.send(0);
  for(const [tick,x,events] of [[3,2,[{type:'magic',id:1,mod:'warp'}]],[6,3,[{type:'recall',id:1}]],[9,-6,[]]]){
    q.x=x;
    c.send(tick,{events,epoch:tick===9?2:1});
    c.net.tick({});c.net.render(.5);
    assert.equal(c.state.players[1].x,x);
  }
});
test('an outage extrapolates for at most two ticks, with no drift through the map',t=>{
  const c=session(t),q=c.world.players[1];
  Object.assign(q,{x:0,z:-8,vx:9});
  c.send(0);
  for(let j=0;j<12;j++)c.net.tick({});
  assert.ok(Math.abs(c.state.players[1].x-.3)<1e-6);
  for(let j=0;j<60;j++)c.net.tick({});
  assert.ok(Math.abs(c.state.players[1].x-.3)<1e-6);
});
test('possession sends a tap and controls while the dead player stays put',t=>{
  const c=session(t),[p,q]=c.world.players;
  c.world.gruntsEnabled=true;
  c.world.grunts=[{...q,id:4}];
  p.hp=0;
  c.send(0);c.net.tick({possess:true});
  assert.ok(c.sent.at(-1).cmds.at(-1).input.possess);
  p.possessing=4;
  c.world.grunts[0].owner=0;
  c.send(3);c.net.tick({forward:1});
  assert.equal(c.sent.at(-1).cmds.at(-1).input.forward,1);
  assert.equal(c.state.players[0].z,p.z);
});
test('the 120 Hz local camera advances between ticks without false reversals',t=>{
  const c=session(t),p=c.world.players[0];
  Object.assign(p,{x:0,z:-11,yaw:0});
  c.send(0);
  let last=p.z;
  for(let i=0;i<12;i++){
    c.net.tick({forward:1});
    for(const f of [0,.5]){
      c.net.render(f);
      const z=c.state.players[0].z;
      if(f||i)assert.ok(z>last);
      last=z;
    }
  }
});
test('a tick the server held for a late command is not replayed twice, and a newly pressed jump still is',t=>{
  const c=session(t);
  c.send(0);
  c.net.tick({forward:1});
  c.net.tick({forward:1});
  // Command 2 was late, so the server repeated command 1 in its place.
  Object.assign(c.world.players[0],c.state.players[0]);
  c.send(2,{ack:1,held:1});
  assert.equal(c.state.players[0].z,c.world.players[0].z);
  assert.equal(c.net.status().correctionCm,0);
  c.net.tick({forward:1,jump:true});
  c.send(3,{ack:1,held:1});
  assert.ok(c.state.players[0].vy>0);
});
test('grunts and projectiles sample the same positions between snapshots even if projectiles reorder',t=>{
  const c=session(t),q=c.world.players[1];
  c.world.grunts=[{...q,id:4,x:1}];
  c.world.rockets=[{uid:1,id:0,x:1,y:1,z:0},{uid:2,id:0,x:9,y:1,z:0}];
  c.send(0);
  for(let i=0;i<3;i++)c.net.tick({});
  c.world.grunts[0].x=2;
  c.world.rockets[0].x=2;
  c.world.rockets.reverse();
  c.send(3);
  c.net.tick({});c.net.render(.5);
  assert.equal(c.state.grunts[0].x,1.5);
  assert.equal(c.state.rockets[0].x,9);
  assert.equal(c.state.rockets[1].x,1.5);
});
test('interpolated shot tick is monotonic across subframes and simulated delivery jitter',t=>{
  const c=session(t);
  c.send(0);
  for(let i=1;i<=24;i++){
    c.net.tick({fire:i%2});
    c.net.render(.9);
    if(i%3===0)c.send(i);
  }
  const view=new Map(c.sent.flatMap(p=>p.cmds??[]).map(cmd=>[cmd.seq,cmd.viewTick]));
  const ticks=[...view.keys()].sort((a,b)=>a-b).map(seq=>view.get(seq));
  // No receipts arrive here, so the socket stops at 16 sends in flight.
  assert.ok(ticks.length>=16);
  for(let i=1;i<ticks.length;i++)assert.ok(ticks[i]>=ticks[i-1]);
});
