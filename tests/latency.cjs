// Real room, protocol, client prediction and pose history over deterministic queues.
// Loss is simulated at the game-message level. Receipts are separate, as on
// the fallback transport. A lost reliable frame is also tested as an ordered stall.
const {createRoom}=require('../server.cjs'),{EventEmitter}=require('node:events')
const test=require('node:test'),assert=require('node:assert/strict')
const {load}=require('./support/load.cjs')
function match(rtt,jitter,loss,seed){
 // Every pad deals a pistol, so each seat duels with one.
 const room=createRoom(undefined,{loot:'all.pistol'}),players=[],corrections=[]
 let now=0,drops=0,stalls=0,shots=0,hits=0,snaps=0
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 function pipe(){
   const queue=[]
   return {
    queue(fn,lossy){
      const issue=lossy&&random()<loss
      if(issue&&random()<.6){drops++;return}
      if(issue)stalls++
      const delay=Math.max(1,Math.round((rtt/2+(random()*2-1)*jitter+(issue?65:0))*.06))
      queue.push({due:now+delay,fn})
    },
    flush(){while(queue[0]?.due<=now)queue.shift().fn()}
   }
 }
 for(let id=0;id<4;id++){
   const up=pipe(),down=pipe(),peer=new EventEmitter(),client={up,down}
   let socket
   class PipeSocket{
     constructor(){socket=this;this.readyState=1;this.bufferedAmount=0}
     send(body){
       const cmd=JSON.parse(body)
       up.queue(()=>{
         room.update(cmd,peer)
       },true)
       up.queue(()=>down.queue(()=>socket.onmessage({data:JSON.stringify({receipt:cmd.seq,status:204})})))
     }
     close(){}
   }
   peer.send=data=>{
     const packet=JSON.parse(data)
     if(!id)for(const e of packet.events){
       if(e.id===0&&e.type==='shoot'&&e.weapon==='pistol')shots++
       if(e.id===0&&e.type==='hit'&&e.target===2)hits++
     }
     down.queue(()=>{
       socket.onmessage({data})
       if(packet.tick>=20&&packet.state.phase==='live')corrections.push(client.net.status().correctionCm)
     },packet.tick>0)
   }
   const {Online}=load(['arena','sim','online'],{globals:{location:{protocol:'https:',host:'example.org'},WebSocket:PipeSocket,performance:{now:()=>now*1000/60}}})
   client.net=Online.connect(s=>client.state=s,assert.fail)
   room.joinRoom(peer)
   players.push(client)
 }
 try{
   for(;now<265;now++){
     for(const [id,c] of players.entries()){
       c.down.flush()
       if(!c.state)continue
       const p=c.state.players[id],q=c.state.players[2]
       // Duel across the south aisle. Aim at the interpolated centre of mass.
       const yaw=Math.atan2(q.x-p.x,q.z-p.z)
       let input={yaw:p.yaw}
       if(now<75)input.forward=1
       else if(id===0)input={aim:true,yaw,pitch:Math.atan2(-.5,Math.hypot(q.x-p.x,q.z-p.z)),fire:now>104&&!!q.hp}
       else if(id===2)input={yaw:-Math.PI/2,strafe:now<106?0:((now-106)%42<21?.47:-.47)}
       else input={yaw:0,strafe:now%50<25?-.6:.6,jump:now===135}
       c.net.tick(input);c.net.render(.5)
       for(const a of c.state.players)assert.ok(Number.isFinite(a.x+a.y+a.z))
     }
     for(const c of players)c.up.flush()
     room.advance()
   }
   for(const c of players)snaps+=c.net.status().snaps
   return {hits,shots,drops,stalls,snaps,corrections}
 }finally{for(const c of players)c.net.close()}
}
// The two ends of the range run by default. FULL_LATENCY=1 sweeps every step.
const links=[[50,8,.01],[100,16,.025],[150,25,.04],[200,35,.05],[250,48,.06]]
for(const [rtt,jitter,loss] of process.env.FULL_LATENCY?links:[links[0],links.at(-1)]){
 test('four-seat drill with input and snapshot loss at '+rtt+'ms',t=>{
   const runs=[159,243,746].map(seed=>match(rtt,jitter,loss,seed))
   const sum=k=>runs.reduce((a,s)=>a+s[k],0)
   const samples=runs.flatMap(s=>s.corrections).sort((a,b)=>a-b)
   const p95=samples[Math.floor(samples.length*.95)]
   t.diagnostic(JSON.stringify({rtt,jitter,loss,hits:sum('hits'),shots:sum('shots'),p95cm:p95,snaps:sum('snaps'),drops:sum('drops'),stalls:sum('stalls')}))
   assert.ok(samples.length>650&&sum('drops')&&sum('stalls'))
   assert.ok(p95<95&&sum('snaps')<12)
   assert.ok(sum('hits')>=.65*sum('shots')&&sum('hits')>=12&&sum('hits')<=sum('shots'))
 })
}
