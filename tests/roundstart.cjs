// Real room and online client through lobby, countdown and GO over a
// deterministic 100 ms pipe, optionally with jitter and a client frame hitch.
// GO must not reset the view or held keys, and prediction must run off the
// line without a correction.
const {createRoom}=require('../server.cjs'),{EventEmitter}=require('node:events')
const test=require('node:test'),assert=require('node:assert/strict')
const {load}=require('./support/load.cjs')
function match(rtt=100,jitter=0,count=2){
  const room=createRoom(()=>{},{noBots:true,lobby:true}),players=[]
  let now=0,seed=7
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  function pipe(){
    const queue=[]
    let due=0
    return {
      // Jittered but in order, as on a socket.
      queue(fn){due=Math.max(due,now+Math.max(1,Math.round(rtt/2*.06+random()*jitter)));queue.push({due,fn})},
      flush(){while(queue[0]?.due<=now)queue.shift().fn()}
    }
  }
  for(let id=0;id<count;id++){
    const up=pipe(),down=pipe(),peer=new EventEmitter(),c={up,down,frames:[]}
    let socket
    class PipeSocket{
      constructor(){socket=this;this.readyState=1;this.bufferedAmount=0}
      send(body){
        const cmd=JSON.parse(body)
        up.queue(()=>{
          const status=room.update(cmd,peer)
          down.queue(()=>socket.onmessage({data:JSON.stringify({receipt:cmd.seq,status})}))
        })
      }
      close(){}
    }
    peer.send=data=>down.queue(()=>socket.onmessage({data}))
    const {Online}=load(['arena','sim','online'],{globals:{location:{protocol:'https:',host:'example.org'},WebSocket:PipeSocket,performance:{now:()=>now*1000/60}}})
    c.net=Online.connect((state,events,me,humans,reset)=>c.frames.push({now,phase:state.phase,reset,p:state.players[me],correction:c.net?.status().correctionCm}),assert.fail,'GO',{lobby:1})
    room.joinRoom(peer)
    players.push(c)
  }
  return {players,room,run(ticks,input,frames=()=>1,stall=false){
    for(const end=now+ticks;now<end;now++){
      for(const [id,c] of players.entries()){
        c.down.flush()
        // A client may run several ticks in one frame after a hitch.
        for(let n=c.frames.length?frames(id,c):0;n>0;n--)c.net.tick(input(id,c,now))
      }
      if(!stall)for(const c of players)c.up.flush()
      room.advance()
    }
  },close(){for(const c of players)c.net.close()}}
}
test('GO keeps the camera and held keys and predicts off the line',()=>{
  const d=match()
  try{
    d.run(400,(id,c)=>{
      if(!id&&c.frames.at(-1).phase==='lobby')c.net.begin()
      return {forward:1,yaw:.4,pitch:0}
    })
    for(const c of d.players){
      const go=c.frames.findIndex(f=>f.phase==='live')
      assert.ok(go>0&&c.frames[go-1].phase==='countdown','reached GO from the countdown')
      assert.ok(c.frames.slice(0,go).some(f=>f.reset),'entering the arena still resets the view')
      assert.equal(c.frames.slice(go).filter(f=>f.reset).length,0,'GO does not reset the view or held keys')
      assert.equal(c.net.status().snaps,0)
      // Moving on the very next client tick, never pulled back towards spawn.
      const live=c.frames.slice(go),start=live[0].p
      const travel=live.map(f=>Math.hypot(f.p.x-start.x,f.p.z-start.z))
      assert.ok(travel.some(v=>v>.05)&&live.findIndex(f=>Math.hypot(f.p.x-start.x,f.p.z-start.z)>.01)<=4)
      for(let i=1;i<travel.length;i++)assert.ok(travel[i]>=travel[i-1]-.02,'no pull back after GO')
    }
  }finally{d.close()}
})
test('jitter and a frame hitch just after GO never pull a runner back',()=>{
  const d=match(100,3)
  try{
    // Player 0 freezes for six ticks just after GO, then catches up at once.
    d.run(500,(id,c)=>{
      if(!id&&c.frames.at(-1).phase==='lobby')c.net.begin()
      return {forward:1,sprint:true,yaw:.4,pitch:0}
    },(id,c)=>{
      if(id||c.frames.at(-1).phase!=='live')return 1
      c.live=(c.live||0)+1
      return c.live>=4&&c.live<10?0:c.live===10?7:1
    })
    for(const c of d.players){
      const go=c.frames.findIndex(f=>f.phase==='live')
      const live=c.frames.slice(go),start=live[0].p
      const travel=live.map(f=>Math.hypot(f.p.x-start.x,f.p.z-start.z))
      assert.ok(travel.at(-1)>3)
      for(let i=1;i<travel.length;i++)assert.ok(travel[i]>=travel[i-1]-.005,'no pull back after GO')
      assert.equal(c.net.status().snaps,0)
      assert.ok(live.every(f=>f.correction===0),'prediction matched the server')
    }
  }finally{d.close()}
})
test('four sprinting players keep turning through a 333 ms input stall without double travel or snapback',t=>{
  const d=match(67,0,4)
  t.after(()=>d.close())
  const run=(id,c,now)=>{
    if(!id&&c.frames.at(-1).phase==='lobby')c.net.begin()
    return {forward:1,sprint:true,yaw:(id%2?Math.PI:0)+now*.0001,pitch:now*.002}
  }
  d.run(152,run)
  d.run(20,run,undefined,true)
  d.run(22,run)
  for(const [id,c] of d.players.entries()){
    const frames=c.frames.filter(f=>f.now>=152)
    assert.ok(frames.length>=42&&frames.every(f=>f.phase==='live'))
    assert.equal(c.net.status().snaps,0)
    const sign=id%2?-1:1
    assert.ok((frames.at(-1).p.z-frames[0].p.z)*sign>6)
    for(let i=1;i<frames.length;i++){
      const dz=(frames[i].p.z-frames[i-1].p.z)*sign
      assert.ok(dz>=-.02&&dz<.3,'one sprint step at most, got '+dz)
    }
  }
})
