const {EventEmitter}=require('node:events')
const test=require('node:test')
const assert=require('node:assert/strict')
const {createRoom,peerView}=require('../server.cjs')
const {load}=require('./support/load.cjs')
const {Sim}=load(['arena','sim'])

function range(weapon,aimTicks=0,input={}){
  const s=Sim.create(2),[p,q]=s.players
  s.pickups=[]
  Object.assign(p,{x:0,z:-10,yaw:0,weapon,ammo:Sim.stats[weapon].ammo})
  Object.assign(q,{x:0,z:-1.5,yaw:Math.PI})
  const aim=aimTicks>0
  for(let i=1;i<aimTicks;i++)Sim.step(s,[{aim}])
  const events=Sim.step(s,[{fire:true,pitch:-.08,aim,...input}])
  return {s,p,q,events,shot:events.find(e=>e.type==='shoot')}
}

test('planting and aiming progressively braces heavy fire in the range',()=>{
  for(const weapon of ['shotgun','rocket','sniper']){
    const hip=range(weapon),half=range(weapon,4),ads=range(weapon,12)
    assert.equal(hip.shot.brace,0)
    assert.equal(ads.shot.brace,1)
    assert.ok(hip.p.vz<half.p.vz&&half.p.vz<ads.p.vz)
    assert.ok(hip.p.ground&&ads.p.ground)
    for(const {s} of [hip,ads])for(let i=0;i<18;i++)Sim.step(s,[])
    // Measure displacement, including ground braking after the impulse ends.
    assert.ok(hip.p.z<-11&&ads.p.z>-10.6,weapon)
    assert.ok(ads.q.hp<100)
  }
})

test('midair recoil follows the barrel and retains the full boost even in ADS',()=>{
  for(const weapon of ['shotgun','gravity','rocket','sniper']){
    const jump={jump:true,pitch:-.5,yaw:Math.PI/2}
    const {p,shot}=range(weapon,12,jump)
    const free=range(weapon,0,jump)
    assert.ok(shot.airborne&&shot.brace===0)
    assert.equal(p.vx,free.p.vx)
    assert.equal(p.vy,free.p.vy)
    assert.ok(shot.recoil>range(weapon).shot.recoil)
    assert.ok(Math.abs(p.vx+shot.recoil*Math.cos(.5))<1e-6)
    assert.ok(Math.abs(p.vz)<1e-6&&p.vy>15)
  }
})

test('the shotgun fires one shell at a time and alternate fire does nothing',()=>{
  const {p,s}=range('shotgun',0,{pitch:-1.55})
  assert.equal(p.ammo,Sim.stats.shotgun.ammo-1)
  Object.assign(p,{cd:0,ground:true,vy:0})
  assert.ok(!Sim.step(s,[{alt:true,pitch:-1.55}]).some(e=>e.type==='shoot'))
  assert.equal(p.ammo,Sim.stats.shotgun.ammo-1)
})

test('a launcher shot at the floor still adds a separate explosion impulse',()=>{
  const {s,p,shot}=range('rocket',0,{pitch:-1.55})
  const events=[]
  for(let i=0;i<4;i++)events.push(...Sim.step(s,[]))
  assert.ok(events.some(e=>e.type==='pressure'&&e.target===0))
  assert.ok(p.hp<100&&p.hp>60&&p.vy>shot.recoil+9)
})

test('server and local play agree on a running shotgun pickup and airborne shot',()=>{
  // The room seeds its own deal, so pick only the shotgun to match the pads.
  const loot='all.shotgun',room=createRoom(()=>{},{loot}),local=Sim.create(4,{loot})
  const listeners=local.players.map(()=>{
    const peer=new EventEmitter()
    peer.writeHead=()=>{}
    peer.write=data=>{peer.packet=JSON.parse(data.slice(6))}
    room.joinRoom(peer)
    return peer
  })
  const shooter=listeners[2],{token}=shooter.packet
  // Run over the nearest opening pad, then up the east lane. Fire on the
  // last tick before a snapshot. The server holds the first command a tick
  // to buffer the next, so it plays each input one tick after it arrives.
  const me=local.players[2],pad=local.pickups.reduce((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)<Math.hypot(b.x-me.x,b.z-me.z)?a:b)
  const toPad=Math.atan2(pad.x-me.x,pad.z-me.z)
  let prev={}
  for(let seq=1;seq<=78;seq++){
    const input={forward:seq<=70?1:0,yaw:seq<=12?toPad:0,aim:true,fire:seq===77,jump:seq===77}
    if(seq<78)assert.equal(room.update({token,seq,input}),204)
    room.advance()
    Sim.step(local,[{},{},prev,{}])
    prev=input
  }
  const shot=shooter.packet.events.find(e=>e.type==='shoot')
  assert.equal(shot.weapon,'shotgun')
  assert.ok(shot.airborne&&shot.recoil>10)
  const predicted=shooter.packet.state.players[2]
  assert.equal(predicted.vz,local.players[2].vz)
  // Peers receive the drawn subset, rounded. The owner receives the exact state.
  assert.deepEqual(listeners[0].packet.state.players[2],peerView(predicted))
  for(let i=0;i<12;i++){
    const input={yaw:0,aim:true}
    Sim.predict(predicted,input)
    Sim.step(local,[{},{},input,{}])
    room.advance()
  }
  for(const k of ['x','y','z','vx','vy','vz','impulse']){
    assert.equal(predicted[k],local.players[2][k],k)
    assert.equal(shooter.packet.state.players[2][k],predicted[k],k)
  }
})
