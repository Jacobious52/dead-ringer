const {poseBuffer}=require('../server.cjs')
const assert=require('node:assert/strict'),test=require('node:test')
const {load}=require('./support/load.cjs')
const {Sim}=load(['arena','sim'])
function duel(x=0,z=-10,targetZ=-4){
  const s=Sim.create(2),[p,q]=s.players,history=poseBuffer()
  Object.assign(p,{x,z,yaw:0,weapon:'pistol',ammo:18})
  Object.assign(q,{x,z:targetZ,yaw:Math.PI})
  s.pickups=[]
  history.record(10,s.players)
  q.x+=2
  const shoot=()=>Sim.step(s,[{fire:true,hitPoses:history.get(17,10)}])
  return {s,p,q,shoot}
}
test('lag compensation hits the visible head and leaves the target at its current location',()=>{
  const {shoot,q,p}=duel()
  const events=shoot()
  assert.ok(events.some(e=>e.type==='hit'&&e.zone==='head'))
  assert.equal(q.hp,50)
  assert.equal(q.x,2)
  assert.equal(p.ammo,17)
  const control=duel()
  Sim.step(control.s,[{fire:true}])
  assert.equal(control.q.hp,100)
})
test('pose history is bounded, rejects invalid ticks and clears on a round change',()=>{
  const h=poseBuffer()
  for(let t=0;t<=30;t++)h.record(t,[{x:t}])
  // 15 ticks of rewind plus 8 ticks a command may wait in the input queue.
  assert.equal(h.get(30,0)[0].x,7)
  assert.equal(h.get(30,29)[0].x,29)
  for(const t of [-1,31,24.2,null,undefined,'26'])assert.equal(h.get(30,t),undefined)
  h.record(63,[{x:63}])
  assert.equal(h.get(63,54),undefined,'no stale target in a skipped tick after a pause')
  assert.equal(h.get(63,63)[0].x,63)
  h.clear()
  assert.equal(h.get(63,63),undefined)
})
test('history cannot bypass cover, death, recall or team protection',()=>{
  const cover=duel(9.55,-13,-4)
  cover.shoot()
  assert.equal(cover.q.hp,100)
  for(const flag of [{hp:0},{recalled:true},{team:0}]){
    const {shoot,p,q}=duel()
    p.team=0
    Object.assign(q,flag)
    assert.ok(!shoot().some(e=>e.type==='hit'))
  }
})
test('rockets fly through past target positions on the live timeline',()=>{
  const {p,s,q,shoot}=duel()
  p.weapon='rocket'
  shoot()
  for(let t=0;t<16;t++)Sim.step(s,[])
  assert.equal(q.hp,100)
  assert.equal(s.rockets.length,1)
})
