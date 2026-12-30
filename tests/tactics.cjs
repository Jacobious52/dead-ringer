const test=require('node:test'),assert=require('node:assert/strict')
const {load}=require('./support/load.cjs')
const math=Object.create(Math)
math.random=()=>.5
const {Sim,Bots}=load(['arena','sim','bots'],{globals:{Math:math}})
test('server navigation stays bounded across versus rotations and co-op while keeping active rooms hot',()=>{
  const {Arena,Bots}=load(['horde-maps','arena','horde','sim','bots'])
  const grid=id=>{Arena.select(id);return Bots.navigation()}
  Bots.create()
  assert.equal(Bots.gridCount,0,'unoccupied bot seats do not build a grid in the lobby')
  const hot=grid(0),cold=grid(1)
  for(const id of [...Arena.maps.keys(),...Arena.hordeRoute].slice(2)){
    const nav=grid(id)
    assert.ok(Number.isFinite(nav.height(Arena.current.spawns[0])))
    assert.equal(grid(0),hot)
    assert.ok(Bots.gridCount<=16)
  }
  assert.notEqual(grid(1),cold)
})
function duel() {
  const s=Sim.create(2),[p,q]=s.players,b=Bots.create()
  s.pickups=[]
  Object.assign(p,{x:0,z:-10,yaw:0,weapon:'pistol',ammo:15})
  Object.assign(q,{x:0,z:-1.5,yaw:Math.PI})
  return {b,s,p,q}
}
test('wounded bot selects occluded cover and a fresh angle, without modifying match state',()=>{
  const {b,s,p,q}=duel()
  p.hp=60
  const before=structuredClone(s)
  const u=Bots.think(b,s,0)
  assert.deepEqual(s,before)
  assert.ok(b.cover && !u.fire)
  const visible=point=>Sim.visible({...point,y:point.y+1.5},{...q,y:q.y+q.eye})
  assert.ok(!visible(b.cover))
  Object.assign(p,{x:b.cover.x,y:b.cover.y,z:b.cover.z})
  b.scan=0
  Bots.think(b,s,0)
  assert.equal(b.cover,null)
  assert.ok(b.peek>0 && b.flank && visible(b.flank))
})
test('bots respect reaction time and stop firing immediately when a target moves behind cover',()=>{
  const {b,s,q}=duel()
  Bots.think(b,s,0)
  b.attackTime=0;b.scan=0;b.seen=-1
  assert.equal(Bots.think(b,s,0).fire,false)
  assert.ok(b.attackTime>.4)
  b.attackTime=0
  assert.ok(Bots.think(b,s,0).fire)
  b.attackTime=0
  q.z=-16
  assert.equal(Bots.think(b,s,0).fire,false)
})
test('bots use sprint for a long approach and stop before exhausting their reserve',()=>{
  const {b,s,p}=duel()
  Bots.think(b,s,0)
  Object.assign(b,{goal:{x:0,z:-3},scan:1,target:-1,focus:null})
  assert.equal(Bots.think(b,s,0).sprint,true)
  p.sprinting=true;p.stamina=.16
  assert.equal(Bots.think(b,s,0).sprint,false)
})
test('bots put the launcher away at point blank and use the blade',()=>{
  const {b,s,p,q}=duel()
  Object.assign(p,{weapon:'rocket',ammo:3,backup:'sword',backupAmmo:-1})
  q.z=-7.5
  const u=Bots.think(b,s,0)
  assert.ok(u.swap && !u.fire)
})
