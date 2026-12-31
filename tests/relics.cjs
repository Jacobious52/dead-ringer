'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {load}=require('./support/load.cjs')
const {Arena,Sim,Bots,Graphics,Models}=load(['arena','sim','bots','render','looks','models'])
const {padItem}=require('./support/pads.cjs')
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
function run(s,n,input={},other={}){
  const events=[]
  for(let i=0;i<n;i++)events.push(...Sim.step(s,[input,other]))
  return events
}
// Put a relic in hand like a picked-up weapon, with the pistol stowed.
function arm(s,p,type){
  Object.assign(p,{weapon:type,ammo:Sim.stats[type].ammo,backup:'pistol',backupAmmo:7,backupMod:''})
  run(s,13)
}
function duel(type,gap=6){
  const s=Sim.create(2),[p,q]=s.players
  s.pickups=[]
  Object.assign(p,{x:0,y:0,z:-11,yaw:0,pitch:0,weapon:'pistol',ammo:7,backup:'rocket',backupAmmo:2})
  Object.assign(q,{x:0,y:0,z:p.z+gap,yaw:Math.PI,pitch:0,hp:500})
  if(type)arm(s,p,type)
  return {s,p,q}
}
const fire={fire:true},charge={alt:true}
// A pad just ahead of the fighter deals the relic.
const pad=(s,p,type,dz=.53)=>padItem(Sim,s,type,{x:p.x,y:p.y,z:p.z+dz})
test('relics are Relic-tier pad weapons: summits ask for Abracadabra and the hammer only lands under open sky',()=>{
  const seen=new Set()
  for(let map=0;map<Arena.maps.length;map++){
    const s=Sim.create(2,{map,seed:5734,props:true,grunts:true})
    Arena.select(map)
    const summit=Arena.pickups.filter(q=>q.want?.includes('bloom'))
    for(let i=0;i<8;i++){
      if(i){s.round++;Sim.reset(s)}
      for(const q of s.pickups)if(Sim.rarityOf(q.type)==='relic')seen.add(q.type)
      for(const q of s.pickups.filter(q=>q.type==='godhammer'))assert.ok(Sim.openSky(q),Arena.maps[map].name)
      if(summit.length)assert.ok(s.pickups.some(q=>summit.some(u=>distance(u,q)<.01&&u.want.includes(q.type))),Arena.maps[map].name)
      assert.equal(s.relic,undefined)
    }
  }
  assert.deepEqual([...seen].sort(),Sim.weaponKinds.relic.list.slice().sort())
  for(const k of Sim.weaponKinds.relic.list)assert.equal(Sim.rarityOf(k),'relic')
  // Weapon sets without relics never deal them.
  for(const loot of ['classic','guns']){
    const s=Sim.create(2,{loot})
    for(let i=0;i<10;i++){
      assert.ok(s.pickups.every(q=>Sim.rarityOf(q.type)!=='relic'),loot)
      s.round++;Sim.reset(s)
    }
  }
})
test('a relic pickup needs E, stows the gun, keeps its uses through a swap and never refills from Four Arms',()=>{
  const {p,s}=duel()
  pad(s,p,'godhammer')
  Sim.grantGear(p,'arms')
  run(s,14);assert.equal(p.weapon,'pistol')
  run(s,1,{use:true})
  // Both slots were full, so the pistol drops and the rocket stays stowed.
  assert.deepEqual([p.weapon,p.ammo,p.backup],['godhammer',3,'rocket'])
  assert.ok(p.relic.drawn)
  run(s,116,charge)
  assert.ok(p.relic.charged)
  run(s,18,{swap:true});assert.equal(p.weapon,'rocket');assert.equal(p.relic,undefined)
  assert.deepEqual(p.hands.ammo,[2,2,2,2])
  run(s,1);run(s,2,{swap:true});run(s,2)
  assert.ok(p.relic.drawn&&!p.relic.charged)
  assert.equal(p.ammo,3)
  p.arms=.01;run(s,1)
  assert.equal(p.ammo,3)
})
test('a fresh click during the draw or lightning flash is kept, while firing before pickup cannot waste a relic',()=>{
  for(const type of ['eclipse','gorgon']){
    const {s,p}=duel()
    pad(s,p,type,.6)
    run(s,24,{fire:true,use:true})
    assert.equal(p.weapon,type)
    assert.equal(p.ammo,Sim.stats[type].ammo)
    assert.ok(!p.relic.wind&&!p.relic.queued)
    run(s,2,{swap:true});run(s,12)
    run(s,1,{swap:true})
    run(s,1,fire)
    assert.ok(p.relic.queued)
    const actions=run(s,45)
    assert.equal(actions.filter(e=>e.type==='castStar'||e.type==='gaze').length,1)
    // The Gorgon's Eye had one use, so it has broken back to the pistol.
    assert.equal(p.weapon===type?p.ammo:0,Sim.stats[type].ammo-1)
  }
  const {s,p}=duel('godhammer')
  run(s,56,charge);assert.ok(p.relic.charged)
  run(s,1,fire)
  assert.ok(p.relic.queued)
  const hits=run(s,60)
  assert.equal(hits.filter(e=>e.type==='boom').length,1)
  assert.equal(p.ammo,2)
})
test('God Hammer rejects a roof at any point, visibly raises the hammer, and only spends a charge at impact',()=>{
  const {p,q,s}=duel('godhammer')
  const roof={x:p.x,y:4,z:p.z,w:3,d:3,h:.28}
  run(s,28,charge)
  assert.ok(p.relic.raise>.7&&!p.relic.charged)
  Arena.boxes.push(roof)
  try{
    const cancel=run(s,76,charge)
    assert.equal(cancel.filter(e=>e.type==='roof').length,1)
    assert.ok(!p.relic.charged&&!p.relic.charge&&!p.relic.raise)
    run(s,35,fire)
    assert.equal(q.hp,500);assert.equal(p.ammo,3)
  }finally{Arena.boxes.pop()}
  const call=run(s,56,charge)
  assert.equal(call.filter(e=>e.type==='thunder').length,1)
  assert.ok(p.relic.charged&&p.relic.flash>.5&&p.relic.raise===1)
  run(s,38);assert.equal(p.relic.raise,0)
  const snapshot=JSON.parse(JSON.stringify(s))
  run(s,1,fire);assert.equal(p.ammo,3)
  const hit=run(s,16)
  run(snapshot,1,fire);assert.deepEqual(hit,run(snapshot,16))
  assert.deepEqual(s,snapshot)
  assert.equal(p.ammo,2)
  assert.ok(q.hp<350&&q.vz>24&&q.vy>10)
  assert.ok(!p.relic.charged&&p.hp===100)
  assert.equal(hit.find(e=>e.type==='boom').radius,11)
})
test("Pharaoh's Crypt blocks lightning in the burial chamber and tunnels but allows it in the camp",()=>{
  const map=Arena.maps.findIndex(m=>m.name.includes('Crypt'))
  assert.ok(map>=0)
  const s=Sim.create(2,{map,props:true}),[p]=s.players
  const camp={x:p.x,y:p.y,z:p.z}
  arm(s,p,'godhammer')
  for(const z of [3.5,12.5]){
    Object.assign(p,{x:0,y:0,z});run(s,2)
    assert.equal(run(s,80,charge).filter(e=>e.type==='roof').length,1)
    assert.ok(!p.relic.charged&&!p.relic.raise)
  }
  Object.assign(p,camp)
  assert.equal(run(s,80,charge).filter(e=>e.type==='thunder').length,1)
  assert.ok(p.relic.charged)
})
test('three hammer slams break it, and an intervening wall protects players beyond the impact',()=>{
  const {p,q,s}=duel('godhammer')
  Arena.boxes.push({x:0,z:p.z+2,w:8,d:.19,y:3,h:6})
  try{
    for(let i=0;i<3;i++){
      run(s,62,charge);run(s,39)
      assert.ok(p.relic.charged)
      const hit=run(s,1,fire).concat(run(s,64))
      assert.equal(hit.filter(e=>e.type==='boom').length,1)
      assert.equal(hit.filter(e=>e.type==='relicBreak').length,Number(i===2))
      assert.equal(q.hp,500)
    }
    assert.equal(p.relic,undefined)
    assert.deepEqual([p.weapon,p.ammo,p.backup],['pistol',7,'fists'])
  }finally{Arena.boxes.pop()}
})
test('Pocket Eclipse pulls fighters and bends rockets, releases early on right click and breaks after two throws',()=>{
  const {p,q,s}=duel('eclipse',8)
  q.x=3
  run(s,1,fire)
  const b=s.eclipses[0]
  assert.ok(b.flight>0)
  run(s,15);const x=q.x
  s.rockets.push({x:5,y:2,z:q.z,id:1,life:3,vx:0,vy:0,vz:1})
  b.flight=0;b.vx=b.vy=b.vz=0
  const clone=structuredClone(s)
  run(s,22);run(clone,22)
  assert.deepEqual(s,clone)
  assert.ok(q.x<x&&q.vx<0)
  assert.ok(s.rockets[0].vx<0)
  const first=run(s,1,charge)
  assert.equal(first.filter(e=>e.type==='boom'&&e.weapon==='eclipse').length,1)
  assert.ok(q.hp<500);assert.equal(p.ammo,1)
  s.rockets=[]
  run(s,36);run(s,1,fire)
  assert.ok(s.eclipses.length===1&&!p.ammo)
  run(s,184)
  assert.ok(!s.eclipses.length&&!p.relic&&p.weapon==='pistol')
})
test('Gorgon gaze is telegraphed and can be dodged by turning away. Stone shatters once on a follow-up hit',()=>{
  for(const lookAway of [true,false]){
    const {p,q,s}=duel('gorgon')
    const e=run(s,1,fire)
    assert.ok(e.some(a=>a.type==='glare'))
    assert.ok(p.relic.wind>0&&Sim.meetsGaze(p,q))
    const cast=run(s,34,{},lookAway?{yaw:0}:{})
    assert.equal(cast.some(e=>e.type==='petrify'),!lookAway)
    assert.equal(!!q.stone,!lookAway)
    const hp=q.hp
    const held=run(s,42,{},lookAway?{}:fire)
    assert.ok(!held.some(e=>e.id===1&&e.type==='shoot'))
    assert.equal(p.relic,undefined)
    const hit=run(s,1,fire)
    assert.equal(hit.filter(e=>e.type==='shatter').length,lookAway?0:1)
    assert.equal(hp-q.hp,lookAway?50:125)
    assert.ok(!q.stone&&!q.stun)
  }
})
test('a lethal Gorgon shatter reaches the feed and death camera with the finishing weapon',()=>{
  const {s,q}=duel('gorgon')
  q.hp=100
  run(s,1,fire);run(s,76)
  const death=run(s,1,fire).find(e=>e.type==='death')
  for(const d of [death,q.death]){
    assert.equal(d.stoneShatter,true)
    assert.equal(d.weapon,'pistol')
  }
})
test('legendary models, transitions and stone opponents produce finite view and world geometry',()=>{
  for(const type of Object.keys(Sim.relics)){
    const {p,s}=duel(type)
    const g=new Graphics.Mesh()
    for(let tick=0;tick<132;tick++){
      run(s,1,type==='godhammer'&&tick<60?charge:tick===(type==='godhammer'?100:1)?fire:{})
      if(tick%7)continue
      Models.enemy(g.reset(),p,1,false,false)
      Models.enemy(g,s.players[1],1,false,false)
      for(const mesh of [g,Models.view(p,0,0,0,0,0,{clock:1})]){
        const data=mesh.packed()
        assert.ok(data.length>0&&data.every(Number.isFinite),type+' frame '+tick)
      }
    }
  }
})
test('rivals charge in the open and can use every prize without a player issuing commands',()=>{
  for(const type of Object.keys(Sim.relics)){
    const {p,q,s}=duel(type)
    q.hp=10000
    const brain=Bots.create(2),ev=[]
    for(let i=0;i<230;i++){
      const input=Bots.think(brain,s,0)
      ev.push(...Sim.step(s,[{...input,forward:0,strafe:0,slide:false,jump:false},{}]))
    }
    assert.ok(ev.some(e=>e.type===(type==='gorgon'?'petrify':'boom')&&e.weapon===type),type)
    assert.ok(!p.relic||p.ammo<Sim.stats[type].ammo)
  }
})
