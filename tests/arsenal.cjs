'use strict'
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const assert=require('node:assert/strict')
const test=require('node:test')
const code=['arena','sim'].map(f=>readFileSync(join(__dirname,'..','src',f+'.js'),'utf8')).join('\n')
const {Sim,Arena}=new Function(code+'\nreturn {Sim,Arena}')()
function duel(weapon,range=7){
  const s=Sim.create(2,{wild:true})
  Object.assign(s.players[0],{x:0,z:-10,yaw:0,weapon,ammo:Sim.stats[weapon].ammo})
  Object.assign(s.players[1],{x:0,z:-10+range,yaw:Math.PI,weapon:'fists'})
  s.pickups=[];s.gear=[]
  return s
}
function run(s,n,input={}){
  const events=[]
  while(n--)events.push(...Sim.step(s,[input]))
  return events
}
test('Wild deals seven new weapon types on every map, with four different opening weapons',()=>{
  for(let map=0;map<Arena.maps.length;map++){
    const classic=Sim.create(4,{map})
    assert.ok(classic.pickups.every(q=>!Sim.hints[q.type]))
    for(const seed of [0,8,0x7fffffff]){
      const s=Sim.create(4,{map,wild:true,seed})
      for(const type in Sim.hints)assert.ok(s.pickups.some(q=>q.type===type),type)
      for(let i=0;i<36;i++)Sim.step(s,s.players.map(()=>({forward:1})))
      assert.equal(new Set(s.players.map(p=>p.weapon)).size,4)
      for(const p of s.players)assert.ok(Sim.hints[p.weapon],Arena.maps[map].name+' '+p.weapon)
    }
  }
})
test('the cluster bomb bounces, bursts into six active children and expires without recursion',()=>{
  const s=duel('bomb')
  s.players[1].x=11
  run(s,1,{alt:true,pitch:-.56})
  const first=run(s,21)
  assert.ok(first.some(e=>e.type==='impact'&&e.weapon==='bomb'))
  assert.ok(s.rockets[0].vy>0)
  const split=run(s,19)
  assert.equal(split.filter(e=>e.type==='boom'&&!e.child).length,1)
  assert.equal(s.rockets.filter(r=>r.child).length,6)
  assert.equal(run(s,60).filter(e=>e.type==='boom'&&e.child).length,6)
  assert.equal(s.rockets.length,0)
})
test('three wisps converge on a moving target, ice nova chills an enemy behind the caster',()=>{
  const s=duel('tome')
  run(s,1,{fire:true})
  assert.equal(s.rockets.length,3)
  const first=s.rockets[0].vx
  s.players[1].x=.35
  run(s,8)
  assert.ok(s.rockets[0].vx>first)
  run(s,22)
  assert.equal(s.players[1].hp,52)
  const ice=duel('tome',-2)
  run(ice,1,{alt:true})
  assert.ok(ice.players[1].frost>1&&ice.players[1].vz<0)
  assert.equal(ice.players[0].ammo,Sim.stats.tome.ammo-3)
})
test('a sweeping axe can hit both sides and its heavy attack leaps before a delayed ground wave',()=>{
  const s=duel('axe',1.9)
  s.players[1].x=-1.7
  s.players.push({...s.players[1],id:2,x:1.7})
  run(s,1,{fire:true})
  run(s,25)
  assert.equal(s.players[1].hp,24)
  assert.equal(s.players[2].hp,24)
  const leap=duel('axe',3.2)
  // A direct strike now kills before landing. Keep a bystander off the
  // blade's path so the round continues through the ground wave.
  leap.players.push({...leap.players[1],id:2,x:-2.2})
  run(leap,1,{alt:true})
  run(leap,8)
  assert.ok(leap.players[0].y>.25)
  assert.equal(leap.players[1].hp,100)
  const wave=run(leap,28)
  assert.ok(wave.some(e=>e.type==='magic'&&e.mod==='quake'))
  assert.equal(leap.players[1].hp,0)
  assert.ok(leap.players[2].hp<100&&leap.players[2].hp>0)
})
test('the overhead axe finisher can drop a fresh opponent without the leap wave',()=>{
  const s=duel('axe',2)
  s.players[0].combo=2
  s.players[0].comboTime=.3
  const events=run(s,27,{fire:true})
  assert.equal(s.players[1].hp,0)
  assert.ok(events.some(e=>e.type==='hit'&&e.heavy&&e.damage===100))
  assert.ok(!events.some(e=>e.type==='magic'))
})
test('knives cover seven metres in eight ticks and a body hit deals 65',()=>{
  const s=duel('knife')
  const throwBlade={fire:true,pitch:-.055}
  run(s,6,throwBlade)
  assert.equal(s.players[1].hp,100)
  const hit=run(s,2,throwBlade).find(e=>e.type==='hit')
  assert.equal(hit.zone,'body')
  assert.equal(hit.damage,65)
  run(s,10,throwBlade)
  assert.equal(s.players[0].ammo,10)
})
test('throwing knives take time to arrive, headshots kill and fan fire consumes three blades',()=>{
  const s=duel('knife')
  run(s,1,{fire:true})
  assert.equal(s.players[1].hp,100)
  const hits=run(s,12).filter(e=>e.type==='hit')
  assert.equal(hits[0].zone,'head')
  assert.equal(s.players[1].hp,0)
  const fan=duel('knife')
  run(fan,1,{alt:true})
  assert.equal(fan.rockets.length,3)
  assert.equal(fan.players[0].ammo,Sim.stats.knife.ammo-3)
  assert.ok(fan.rockets[0].vx<0&&fan.rockets[2].vx>0)
})
test('SMG hoses continuously, rifle completes a burst after release, sniper rewards a scoped headshot',()=>{
  const smg=duel('smg')
  smg.players[1].x=5
  const spray=run(smg,60,{fire:true}).filter(e=>e.type==='trace')
  assert.equal(spray.length,15)
  assert.ok(spray.some(e=>e.tx!==0))
  const rifle=duel('rifle')
  rifle.players[1].x=5
  run(rifle,1,{fire:true})
  assert.equal(run(rifle,60).filter(e=>e.type==='trace').length,2)
  const sniper=duel('sniper')
  run(sniper,12,{aim:true})
  const shot=run(sniper,1,{fire:true,aim:true})
  assert.ok(shot.some(e=>e.type==='death'&&e.zone==='head'))
  assert.ok(sniper.players[0].cd>1)
})
test('new weapons preserve deterministic outcomes after snapshots, including burst and flight state',()=>{
  for(const type in Sim.hints){
    const s=duel(type)
    run(s,1,{fire:true})
    const copy=JSON.parse(JSON.stringify(s))
    assert.deepEqual(run(s,120),run(copy,120),type)
    assert.deepEqual(s,copy,type)
  }
})
test('a sword parries a flying knife back at its owner',()=>{
  const s=duel('knife')
  const q=s.players[1]
  Object.assign(q,{weapon:'sword',ammo:-1})
  const events=Sim.step(s,[{fire:true},{alt:true}])
  for(let i=0;i<23;i++)events.push(...Sim.step(s,[{},{alt:true}]))
  assert.ok(events.some(e=>e.type==='parry'&&e.target===1))
  assert.ok(events.some(e=>e.type==='hit'&&e.reflected&&e.id===1&&e.target===0))
  assert.equal(q.hp,100)
})
test('frost, cluster blasts and axe slams leave teammates unharmed',()=>{
  for(const weapon of ['tome','bomb','axe']){
    const s=duel(weapon,3)
    const [p,q]=s.players
    p.team=q.team=0
    run(s,1,{alt:true,pitch:weapon==='bomb'?-.9:0})
    run(s,120)
    assert.equal(q.hp,100)
    assert.equal(q.frost,undefined)
    assert.equal(q.z,-7)
  }
})
