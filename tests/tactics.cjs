const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict')
const src=['arena','sim','bots'].map(n=>fs.readFileSync(path.join(__dirname,'../src',n+'.js'),'utf8')).join('\n')
const math=Object.create(Math)
math.random=()=>.5
const {Sim,Bots}=new Function('Math',src+';return {Sim,Bots}')(math)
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
