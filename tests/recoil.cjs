const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {EventEmitter}=require('node:events')
const test=require('node:test')
const assert=require('node:assert/strict')
const {createRoom}=require('../server.cjs')
const src=['arena','sim'].map(n=>readFileSync(join(__dirname,'..','src',n+'.js'),'utf8')).join('\n')
const Sim=new Function(src+';return Sim')()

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

test('double barrel launch costs two shells, and a dry second barrel gives no bonus',()=>{
  const single=range('shotgun',0,{pitch:-1.55})
  const both=range('shotgun',0,{alt:true,pitch:-1.55})
  assert.ok(both.p.vy>13&&both.p.vy>single.p.vy)
  assert.equal(both.p.ammo,single.p.ammo-1)
  const {p,s}=single
  Object.assign(p,{cd:0,ammo:1,ground:true,vy:0})
  const last=Sim.step(s,[{alt:true,pitch:-1.55}]).find(e=>e.type==='shoot')
  assert.equal(last.alt,false)
  assert.equal(last.recoil,single.shot.recoil)
})

test('a launcher shot at the floor still adds a separate explosion impulse',()=>{
  const {s,p,shot}=range('rocket',0,{pitch:-1.55})
  const events=[]
  for(let i=0;i<4;i++)events.push(...Sim.step(s,[]))
  assert.ok(events.some(e=>e.type==='pressure'&&e.target===0))
  assert.ok(p.hp<100&&p.hp>60&&p.vy>shot.recoil+9)
})

test('server and local play agree on a running shotgun pickup and airborne shot',()=>{
  const room=createRoom(),local=Sim.create(4)
  const listeners=local.players.map(()=>{
    const peer=new EventEmitter()
    peer.writeHead=()=>{}
    peer.write=data=>{peer.packet=JSON.parse(data.slice(6))}
    room.joinRoom(peer)
    return peer
  })
  const shooter=listeners[2],{token}=shooter.packet
  // Follow the east lane from spawn. Fire on the last tick before a snapshot.
  for(let seq=1;seq<=78;seq++){
    const input={forward:seq<=70?1:0,yaw:0,aim:true,fire:seq===78,jump:seq===78}
    assert.equal(room.update({token,seq,input}),204)
    room.advance()
    Sim.step(local,[{},{},input,{}])
  }
  const shot=shooter.packet.events.find(e=>e.type==='shoot')
  assert.equal(shot.weapon,'shotgun')
  assert.ok(shot.airborne&&shot.recoil>10)
  const predicted=shooter.packet.state.players[2]
  assert.equal(predicted.vz,local.players[2].vz)
  assert.deepEqual(listeners[0].packet.state.players[2],predicted)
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
