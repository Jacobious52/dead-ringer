'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const files=['arena','sim','bots','render','looks','models']
const {Arena,Sim,Bots,Graphics,Models}=new Function(files.map(n=>fs.readFileSync(path.join(__dirname,'../src',n+'.js'),'utf8')).join('\n;')+';return {Arena,Sim,Bots,Graphics,Models}')()
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
function run(s,n,input={},other={}){
  const events=[]
  for(let i=0;i<n;i++)events.push(...Sim.step(s,[input,other]))
  return events
}
function duel(type,gap=6){
  const s=Sim.create(2),[p,q]=s.players
  s.pickups=[]
  Object.assign(p,{x:0,y:0,z:-11,yaw:0,pitch:0,weapon:'pistol',ammo:7,backup:'rocket',backupAmmo:2})
  Object.assign(q,{x:0,y:0,z:p.z+gap,yaw:Math.PI,pitch:0,hp:500})
  if(type){Sim.grantGear(p,type);run(s,13)}
  return {s,p,q}
}
const fire={fire:true},charge={alt:true}
test('every arena deals a separate rare item once per four Wild rounds, only offering the hammer under open sky',()=>{
  const seen=new Set()
  for(let map=0;map<Arena.maps.length;map++){
    const s=Sim.create(2,{map,seed:5734,wild:true,props:true,grunts:true})
    const count=[0,0,0]
    for(let i=0;i<12;i++){
      if(i){s.round++;Sim.reset(s)}
      assert.ok(!s.pickups.some(b=>b.type in Sim.relics))
      const r=s.relic
      if(!r)continue
      count[Math.floor(i/4)]++;seen.add(r.type)
      assert.ok(s.gear.every(q=>distance(q,r)>=5))
      assert.ok(s.pickups.every(q=>distance(q,r)>=3.5))
      assert.ok(s.grunts.every(q=>distance(q,r)>=2))
      assert.ok(Arena.maps[map].boxes.some(b=>b.y<0&&Math.abs(r.x-b.x)<b.w/2&&Math.abs(r.z-b.z)<b.d/2))
      if(r.type==='godhammer')assert.ok(Sim.openSky(r),Arena.maps[map].name)
    }
    assert.deepEqual(count,[1,1,1],Arena.maps[map].name)
  }
  assert.deepEqual([...seen].sort(),Object.keys(Sim.relics).sort())
  for(const loot of ['classic','guns','melee']){
    const s=Sim.create(2,{loot})
    for(let i=0;i<10;i++){
      assert.ok(!s.relic||loot==='melee'&&s.relic.type==='godhammer')
      s.round++;Sim.reset(s)
    }
  }
})
test('a pickup needs E, preserves both slots and its charge through holstering and never refills from Four Arms',()=>{
  const {p,s}=duel()
  s.relic={x:0,y:0,z:p.z+.53,type:'godhammer'}
  Sim.grantGear(p,'arms')
  run(s,14);assert.ok(!p.relic)
  const take=run(s,1,{use:true})
  assert.equal(take.filter(e=>e.type==='relicPickup').length,1)
  assert.ok(!s.relic&&p.relic.drawn)
  run(s,116,charge)
  assert.ok(p.relic.charged)
  run(s,18,{relic:true});assert.ok(!p.relic.drawn)
  run(s,1,fire);assert.deepEqual(p.hands.ammo,[6,7,7,7])
  run(s,2,{relic:true});assert.ok(p.relic.drawn&&p.relic.charged)
  assert.equal(p.relic.uses,3)
  p.arms=.01;run(s,1)
  assert.deepEqual([p.weapon,p.ammo,p.backup,p.backupAmmo],['pistol',6,'rocket',2])
})
test('a fresh click during the draw or lightning flash is kept, while firing before pickup cannot waste a relic',()=>{
  for(const type of ['eclipse','gorgon']){
    const {s,p}=duel()
    s.relic={x:p.x,y:p.y,z:p.z+.6,type}
    run(s,24,{fire:true,use:true})
    assert.equal(p.relic.uses,Sim.relics[type].uses)
    assert.ok(!p.relic.wind&&!p.relic.queued)
    run(s,2,{relic:true});run(s,12)
    run(s,1,{relic:true})
    run(s,1,fire)
    assert.ok(p.relic.queued)
    const actions=run(s,45)
    assert.equal(actions.filter(e=>e.type==='castStar'||e.type==='gaze').length,1)
    assert.equal(p.relic.uses,Sim.relics[type].uses-1)
  }
  const {s,p}=duel('godhammer')
  run(s,56,charge);assert.ok(p.relic.charged)
  run(s,1,fire)
  assert.ok(p.relic.queued)
  const hits=run(s,60)
  assert.equal(hits.filter(e=>e.type==='boom').length,1)
  assert.equal(p.relic.uses,2)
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
    assert.equal(q.hp,500);assert.equal(p.relic.uses,3)
  }finally{Arena.boxes.pop()}
  const call=run(s,56,charge)
  assert.equal(call.filter(e=>e.type==='thunder').length,1)
  assert.ok(p.relic.charged&&p.relic.flash>.5&&p.relic.raise===1)
  run(s,38);assert.equal(p.relic.raise,0)
  const snapshot=JSON.parse(JSON.stringify(s))
  run(s,1,fire);assert.equal(p.relic.uses,3)
  const hit=run(s,16)
  run(snapshot,1,fire);assert.deepEqual(hit,run(snapshot,16))
  assert.deepEqual(s,snapshot)
  assert.equal(p.relic.uses,2)
  assert.ok(q.hp<350&&q.vz>24&&q.vy>10)
  assert.ok(!p.relic.charged&&p.hp===100)
  assert.equal(hit.find(e=>e.type==='boom').radius,11)
})
test("Pharaoh's Crypt blocks lightning in the burial chamber and tunnels but allows it in the camp",()=>{
  const map=Arena.maps.findIndex(m=>m.name.includes('Crypt'))
  assert.ok(map>=0)
  const s=Sim.create(2,{map,props:true}),[p]=s.players
  const camp={x:p.x,y:p.y,z:p.z}
  Sim.grantGear(p,'godhammer')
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
    assert.deepEqual([p.weapon,p.ammo,p.backup,p.backupAmmo],['pistol',7,'rocket',2])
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
  assert.ok(q.hp<500);assert.equal(p.relic.uses,1)
  s.rockets=[]
  run(s,36);run(s,1,fire)
  assert.ok(s.eclipses.length===1&&!p.relic.uses)
  run(s,184)
  assert.ok(!s.eclipses.length&&!p.relic)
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
    assert.ok(!p.relic||p.relic.uses<Sim.relics[type].uses)
  }
})
