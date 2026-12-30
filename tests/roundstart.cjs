// Real room and online client through lobby, countdown and GO over a
// deterministic 100 ms pipe. GO must not reset the view or held keys, and
// prediction must run off the line without a correction.
const {createRoom}=require('../server.cjs'),{EventEmitter}=require('node:events')
const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict')
const code=['arena','sim','online'].map(f=>fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8')).join('\n;')
function duel(rtt=100){
  const room=createRoom(()=>{},{noBots:true,lobby:true}),players=[]
  let now=0
  function pipe(){
    const queue=[]
    return {
      queue(fn){queue.push({due:now+Math.max(1,Math.round(rtt/2*.06)),fn})},
      flush(){while(queue[0]?.due<=now)queue.shift().fn()}
    }
  }
  for(let id=0;id<2;id++){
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
    const Online=new Function('location','WebSocket','performance',code+';return Online')(
      {protocol:'https:',host:'example.org'},PipeSocket,{now:()=>now*1000/60})
    c.net=Online.connect((state,events,me,humans,reset)=>c.frames.push({now,phase:state.phase,reset,p:state.players[me]}),assert.fail,'GO',{lobby:1})
    room.joinRoom(peer)
    players.push(c)
  }
  return {players,room,run(ticks,input){
    for(const end=now+ticks;now<end;now++){
      for(const [id,c] of players.entries()){
        c.down.flush()
        if(c.frames.length)c.net.tick(input(id,c,now))
      }
      for(const c of players)c.up.flush()
      room.advance()
    }
  },close(){for(const c of players)c.net.close()}}
}
test('GO keeps the camera and held keys and predicts off the line',()=>{
  const d=duel()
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
