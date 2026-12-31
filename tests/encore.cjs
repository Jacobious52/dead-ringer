'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {load}=require('./support/load.cjs')
const {Arena,Sim,Bots,Graphics,Models,Kit}=load(['arena','sim','bots','render','looks','models','kit'])
const {padItem}=require('./support/pads.cjs')
const fresh=Arena.maps.flatMap((m,i)=>m.encore?[i]:[])
const pits=fresh.filter(i=>Arena.maps[i].voidY!=null)
const guns=['bass','whip','rapier','guitar','rings','camera']
function run(s,n,input={},other={}){
  const events=[]
  for(let i=0;i<n;i++)events.push(...Sim.step(s,[input,other]))
  return events
}
function duel(weapon,gap=4){
  const s=Sim.create(2),[p,q]=s.players
  s.pickups=[];s.gear=[]
  Object.assign(p,{x:0,z:-11,yaw:0,weapon,ammo:Sim.stats[weapon].ammo})
  Object.assign(q,{x:0,z:-11+gap,yaw:Math.PI})
  return {s,p,q}
}
test('Encore tours, map weapons and gear are available from host links',()=>{
  assert.deepEqual(fresh,[20,21,22,23,24,25,37])
  assert.deepEqual(pits,[23,24,25])
  const choice='rotate.'+fresh.join('.'),s=Sim.create(4,{...Sim.mapChoice(choice),loot:'wild',props:true})
  const weapons=new Set(),gear=new Set()
  // Rares are about one pad in ten, so give the tour three laps.
  for(const id of [...fresh,...fresh,...fresh]){
    assert.equal(Sim.mapValue(s),choice)
    assert.equal(s.map,id)
    const m=Arena.maps[id]
    assert.ok(Number.isInteger(m.track)&&m.track>=0&&m.track<20)
    for(const p of s.pickups)weapons.add(p.type)
    for(const g of s.gear)gear.add(g.type)
    s.round++;Sim.reset(s)
  }
  for(const w of guns)assert.ok(weapons.has(w)&&Sim.hints[w]&&Models.names[w]&&Kit.glyphs[w],w)
  // Pads deal gear on these maps, and each newer gear item is some map's favourite.
  assert.ok(gear.size)
  for(const w of ['arms','plug','socks'])assert.ok(fresh.some(id=>Sim.mapLoot[id].favour.includes(w))&&Kit.equipment[w],w)
})
test('every new Classic pad and spawn has a walkable route, all breakables and random supplies have ground, and gear sits on a pad',()=>{
  for(const map of fresh){
    const m=Arena.select(map),nav=Bots.navigation()
    nav.flood(m.spawns[0])
    for(const at of [...m.spawns,...m.pickups]){
      assert.ok(Number.isFinite(nav.range(at))&&Math.abs(nav.height(at)-at.y)<.31,m.name+JSON.stringify(at))
    }
    const supported=(p,x=0,z=0)=>m.boxes.some(b=>b.y<0&&Math.abs(p.x+x-b.x)<=b.w/2&&Math.abs(p.z+z-b.z)<=b.d/2)
    for(const b of m.props)if(!b.floor)for(const a of [-1,1])for(const c of [-1,1])assert.ok(supported(b,a*b.w/2,c*b.d/2))
    for(let seed=1;seed<11;seed++){
      const s=Sim.create(4,{map,seed,props:true,grunts:!!(seed%2)})
      for(const p of [...s.packs,...s.grunts])assert.ok(supported(p))
      // Gear is dealt on pads, and every pad is walkable above.
      for(const g of s.gear)assert.ok(m.pickups.some(q=>Math.hypot(g.x-q.x,g.z-q.z)<.01&&Math.abs(g.y-q.y)<.01),m.name)
    }
  }
})
test('walk off the outer edge on each bottomless map, score one death, then respawn solo',()=>{
  for(const map of pits){
    const s=Sim.create(1,{map,solo:true,props:true}),p=s.players[0]
    Object.assign(p,{x:25,z:25,yaw:Math.PI/2,armor:40,bubble:true,recall:{x:25,y:0,z:25}})
    const events=run(s,80,{forward:1})
    assert.ok(p.y<=Arena.maps[map].voidY&&p.hp===0)
    assert.equal(p.deaths,1);assert.equal(p.kills,0)
    assert.equal(p.death.weapon,'void');assert.equal(p.death.killer,0)
    assert.equal(events.filter(e=>e.type==='death').length,1)
    assert.equal(s.phase,'end')
    run(s,95)
    assert.equal(s.phase,'live');assert.ok(s.players[0].ground&&s.players[0].hp===100)
  }
})
test('a bass ring-out credits the attacker once, including a team score',()=>{
  const s=Sim.create(4,{map:24,teams:true}),[p,q,,ally]=s.players
  Object.assign(p,{x:22,z:22.8,yaw:Math.PI/2,weapon:'bass',ammo:6})
  Object.assign(q,{x:27,z:22.8})
  Object.assign(ally,{hp:0})
  const ev=run(s,85,{fire:true})
  assert.equal(q.death.weapon,'void');assert.equal(q.death.killer,0)
  assert.equal(p.kills,1);assert.equal(q.deaths,1)
  assert.equal(ev.filter(e=>e.type==='death').length,1)
  assert.deepEqual(s.players.map(q=>q.score),[1,0,1,0])
})
test('a fall after the credit window is a self elimination, and grunts respawn normally',()=>{
  const s=Sim.create(2,{map:23,grunts:true}),[p,q]=s.players,g=s.grunts[0]
  Object.assign(g,{x:10,z:9,y:-9.99,vy:-32,ground:false})
  run(s,1)
  assert.equal(g.hp,0);assert.equal(g.respawn,10)
  assert.equal(s.phase,'live')
  Object.assign(q,{x:10,z:9,y:-9,vy:-20,ground:false,lastRival:0,creditTime:.01})
  run(s,20)
  assert.equal(q.death.killer,q.id);assert.equal(p.kills,0)
})
test('shooting out the high pass credits the shooter and routes bots across the lower bridges',()=>{
  const s=Sim.create(2,{map:24,props:true}),[p,q]=s.players
  s.pickups=[]
  Object.assign(p,{x:-6,y:4.8,z:0,yaw:Math.PI/2,pitch:-Math.atan2(1.55,4.5),weapon:'pistol',ammo:18})
  Object.assign(q,{x:1,y:4.8,z:0})
  const intact=Bots.navigation()
  assert.ok(intact.clear(p,12,0))
  const events=run(s,195,{fire:true})
  assert.equal(events.filter(e=>e.type==='breakProp'&&e.material==='glass').length,1)
  assert.equal(q.death.weapon,'void')
  assert.equal(q.death.killer,p.id)
  assert.equal(p.kills,1)
  const broken=Bots.navigation()
  assert.ok(!broken.clear(p,12,0))
  broken.flood(p)
  assert.ok(Number.isFinite(broken.range({x:6,y:4.8,z:0})))
  Sim.reset(s)
  assert.ok(Bots.navigation().clear(p,12,0))
})
test('a Magic Plug rescues one drop and can instead be spent on a shock jump',()=>{
  const s=Sim.create(2,{map:23}),p=s.players[0],start={x:p.x,y:p.y,z:p.z}
  Sim.grantGear(p,'plug')
  Object.assign(p,{x:9,z:10,y:-2.5,vy:-20,ground:false})
  const ev=run(s,1)
  assert.ok(ev.some(e=>e.gear==='plug'&&e.rescue))
  assert.ok(p.hp&&p.vy>0&&!p.plug)
  assert.deepEqual({x:p.x,y:p.y,z:p.z},start)
  Object.assign(p,{x:9,z:10,y:-2.5,vy:-20,ground:false})
  run(s,60);assert.equal(p.hp,0)
  const d=duel('pistol')
  Sim.grantGear(d.p,'plug')
  run(d.s,1,{slide:true,jump:true})
  assert.ok(d.p.vy>=19&&d.q.hp===78&&!d.p.plug)
})
test('socks extend slides, brake on ice and expire in prediction and simulation',()=>{
  const slide=socks=>{
    const s=Sim.create(2,{map:22}),p=s.players[0]
    Object.assign(p,{x:0,y:0,z:-6,yaw:0,vz:8})
    if(socks)Sim.grantGear(p,'socks')
    const pred={...p}
    // Sample after a plain slide (.46 s) ends but while a socked one (.72 s) still runs.
    for(let i=0;i<40;i++){
      const cmd={forward:i===0?1:0,slide:i===0}
      Sim.predict(pred,cmd);run(s,1,cmd)
    }
    assert.equal(pred.z,p.z)
    assert.equal(p.slideTime>0,socks)
    return p.z
  }
  assert.ok(slide(true)>slide(false)+1)
  const s=Sim.create(2,{map:22}),p=s.players[0]
  Object.assign(p,{x:0,z:0,vx:8,socks:.04})
  run(s,1);assert.ok(p.vx<7)
  run(s,2);assert.equal(p.socks,0)
})
test('crosswinds reverse direction and crouching shelters a bridge crossing',()=>{
  for(const [time,sign] of [[9,1],[21,-1]]){
    const s=Sim.create(2,{map:24,props:true}),[p,q]=s.players
    s.cycleTime=time
    for(const a of [p,q])Object.assign(a,{x:-2,y:4.8,z:0})
    run(s,12,{}, {slide:true})
    assert.ok(sign*p.vz>4&&q.vz===0&&p.ground&&q.ground)
  }
})
test('bass shatters frost, obeys occlusion, and jumps on the drop',()=>{
  const {s,p,q}=duel('bass',5)
  q.frost=2
  const ev=run(s,1,{fire:true})
  assert.ok(ev.some(e=>e.combo==='shatter')&&q.hp<40&&q.vz>16)
  p.cd=0
  assert.ok(run(s,1,{alt:true}).some(e=>e.type==='wave'&&e.radial))
  assert.ok(p.vy>13)
  const hidden=duel('bass')
  Object.assign(hidden.p,{x:9.55,z:-13})
  Object.assign(hidden.q,{x:9.55,z:-5})
  run(hidden.s,1,{fire:true});assert.equal(hidden.q.hp,100)
})
test('whip rewards a distant crack, hooks players and can rescue on terrain',()=>{
  const near=duel('whip',3),far=duel('whip',7)
  for(const d of [near,far])run(d.s,24,{fire:true})
  assert.ok(far.q.hp<near.q.hp&&near.q.hp<100)
  const {s,p,q}=duel('whip',10)
  run(s,1,{alt:true})
  assert.ok(q.vz<0&&q.hp===82&&!p.guard)
  p.cd=0
  run(s,1,{yaw:Math.PI,alt:true})
  assert.ok(p.grapple&&p.vy>0&&p.vz<0)
})
test('rapier has a narrow thrust and a lethal timed counter',()=>{
  const {s,p,q}=duel('rapier',2.2)
  Object.assign(q,{weapon:'sword',swing:{weapon:'sword',index:1,hit:[],windup:.13,active:.14,t:.12,total:.43,damage:53,side:1}})
  const ev=run(s,7,{alt:true})
  assert.ok(ev.some(e=>e.type==='parry')&&p.counter>0&&p.hp===100)
  run(s,12,{fire:true});assert.equal(q.hp,0)
  const side=duel('rapier',2)
  side.q.x=1.7;run(side.s,14,{fire:true});assert.equal(side.q.hp,100)
})
test('the guitar banks charge on contact and spends it on a power chord',()=>{
  const {s,p,q}=duel('guitar',2.6)
  run(s,25,{fire:true});assert.equal(p.amp,1)
  assert.equal(q.hp,42)
  p.cd=0
  const ev=run(s,1,{alt:true})
  assert.ok(ev.some(e=>e.type==='wave'&&e.charge===1))
  assert.equal(p.amp,0);assert.equal(q.hp,0)
})
test('Riot Rings return an incoming missile to its sender',()=>{
  const {s,p}=duel('rings',8)
  s.rockets=[{id:1,x:0,y:1.4,z:-7,vx:0,vy:0,vz:-32,life:2}]
  const ev=run(s,1,{alt:true})
  assert.ok(ev.some(e=>e.type==='return')&&!p.guard)
  assert.ok(s.rockets[0].vz>0&&s.rockets[0].id===0)
})
test('Riot Rings finish a three-punch string with an uppercut',()=>{
  const {s,q}=duel('rings',2)
  const hits=run(s,35,{fire:true}).filter(e=>e.type==='hit')
  assert.deepEqual(hits.map(e=>e.damage),[26,26,40])
  assert.ok(hits[2].heavy&&q.vy>12&&q.hp===8)
})
test('Snapshot restores a marked position and rewards the distance travelled',()=>{
  const {s,p,q}=duel('camera',7)
  run(s,1,{fire:true})
  assert.equal(q.hp,71);assert.equal(p.photo.id,1)
  q.z-=6;p.cd=0
  run(s,1,{alt:true})
  assert.equal(q.z,-4);assert.equal(q.hp,18);assert.ok(!p.photo)
  p.cd=0;run(s,1,{alt:true});assert.equal(p.ammo,10)
})
test('predicting the marker timer leaves the network snapshot intact and recall clears its effect',()=>{
  const {s,p,q}=duel('camera',7)
  run(s,1,{fire:true})
  const pred={...p}
  Sim.predict(pred,{})
  assert.equal(p.photo.life,4)
  assert.ok(pred.photo.life<4)
  q.recalled=true;q.z=-7;p.cd=0
  run(s,1,{alt:true})
  assert.equal(q.z,-7)
  assert.equal(q.hp,71)
})
test('General Kenobi cycles separate magazines, keeps them across swaps and folds the copies on expiry',()=>{
  const {s,p,q}=duel('rocket',8)
  q.hp=1000
  Sim.grantGear(p,'arms')
  Object.assign(p,{backup:'pistol',backupAmmo:18})
  run(s,1,{fire:true})
  assert.equal(s.rockets.length,1)
  assert.deepEqual(p.hands.ammo,[5,6,6,6])
  run(s,13,{fire:true})
  assert.equal(p.ammo,23)
  run(s,2,{fire:true})
  assert.deepEqual(p.hands.ammo,[5,5,6,6])
  s.rockets=[];p.cd=0
  run(s,8,{swap:true})
  assert.equal(p.weapon,'pistol')
  const fire=()=>run(s,1,{fire:true,yaw:1.4}).filter(e=>e.type==='trace')
  assert.equal(fire().length,1);assert.equal(p.ammo,71)
  assert.deepEqual(p.hands.ammo,[17,18,18,18])
  run(s,8,{swap:true})
  assert.deepEqual(p.hands.ammo,[5,5,6,6])
  assert.equal(p.hands.next,2)
  run(s,1);run(s,8,{swap:true})
  p.arms=.012;p.cd=0;assert.equal(fire().length,1)
  assert.equal(p.arms,0);assert.equal(p.ammo,16);assert.equal(p.backupAmmo,5)
  assert.ok(!p.hands&&!p.backupHands)
})
test('a held trigger fits four individually aimed shots into the normal cooldown, including fractional ticks',()=>{
  for(const w of ['pistol','smg','rocket','shotgun','elephant','duo','crossbow','staff']){
    const {s,p,q}=duel(w,7)
    q.hp=10000;Sim.grantGear(p,'arms')
    const n=Math.ceil(Sim.stats[w].cd*60)
    const shots=run(s,n,{fire:true,yaw:.5}).filter(e=>e.type==='shoot')
    assert.deepEqual(shots.map(e=>e.hand),[0,1,2,3],w)
    assert.deepEqual(p.hands.ammo,Array(4).fill(Sim.stats[w].ammo-1),w)
  }
})
test('empty magazines are skipped and picking up matching ammo replenishes all four',()=>{
  const {s,p,q}=duel('duo',10)
  q.hp=1000
  p.ammo=3;Sim.grantGear(p,'arms')
  run(s,1,{alt:true});assert.deepEqual(p.hands.ammo,[0,3,3,3])
  run(s,14);run(s,8,{fire:true})
  assert.deepEqual(p.hands.ammo,[0,2,2,2])
  assert.equal(p.hands.next,1)
  const {ammo}=padItem(Sim,s,'duo',p)
  run(s,1,{use:true});assert.deepEqual(p.hands.ammo,[ammo,ammo+2,ammo+2,ammo+2])
  assert.equal(p.ammo,4*ammo+6)
})
test('four melee strikes register once per hand and replay identically',()=>{
  const {s,p,q}=duel('rapier',2.5)
  Sim.grantGear(p,'arms');q.hp=500
  const other=JSON.parse(JSON.stringify(s)),cmd={fire:true}
  const attacks=run(s,20,cmd)
  assert.deepEqual(attacks,run(other,20,cmd))
  assert.deepEqual(attacks.filter(e=>e.type==='shoot').map(e=>e.hand),[0,1,2,3])
  assert.equal(attacks.filter(e=>e.type==='hit').length,4)
  assert.equal(q.hp,500-4*39)
})
test('Four Arms winds and glints one knife at a time and advances on release',()=>{
  const {s,p,q}=duel('knife',9)
  q.hp=10000;Sim.grantGear(p,'arms')
  const mesh=()=>Models.view(p,0,0,0,0,0,{clock:2,age:2}).packed()
  const idle=mesh().length
  for(let i=0;i<4;i++){
    const e=run(s,1+Math.ceil(Sim.stats.knife.windup*15),{fire:true})
    assert.equal(e.filter(x=>x.type==='ready').length,1)
    assert.equal(p.hands.next,i)
    const drawn=mesh()
    assert.ok(drawn.every(Number.isFinite)&&drawn.length>idle)
    assert.deepEqual(run(s,12).filter(e=>e.type==='shoot').map(e=>e.hand),[i])
    assert.equal(p.hands.next,(i+1)%4)
  }
  assert.deepEqual(p.hands.ammo,[5,5,5,5])
})
test('each field emitter replaces only its own last cast',()=>{
  for(const weapon of ['orbit','chrono']){
    const {s,p}=duel(weapon,8)
    Sim.grantGear(p,'arms')
    run(s,60,{fire:true})
    assert.equal(s.fields.length,4)
    const before=s.fields.slice()
    p.cd=0
    run(s,1,{alt:true})
    assert.equal(s.fields.length,4)
    assert.equal(s.fields.filter(f=>!before.includes(f)).length,1)
  }
})
test('all four-arm loadouts produce finite geometry and deterministic primary and alternate attacks',()=>{
  for(const key of Object.keys(Sim.stats))for(const cmd of [{fire:true},{alt:true}]){
    const {s,p}=duel(key,3)
    Sim.grantGear(p,'arms')
    const copy=JSON.parse(JSON.stringify(s)),n=key==='bloom'?100:24
    const ev=run(s,n,cmd)
    assert.deepEqual(run(copy,n,cmd),ev,key)
    assert.deepEqual(copy,s,key)
    assert.ok(!JSON.stringify(s,(_,v)=>typeof v==='number'&&!Number.isFinite(v)?'invalid':v).includes('invalid'),key)
    const g=new Graphics.Mesh()
    Models.enemy(g,p,1,false,false,{shotAge:.02})
    for(const mesh of [g,Models.view(p,1,0,.2,0,0,{clock:1,age:.02})]){
      const data=mesh.packed()
      assert.ok(data.length>0&&data.every(Number.isFinite),key)
    }
  }
})
test('shooting the sundae freezes nearby fighters once and opens a shatter combo',()=>{
  const s=Sim.create(2,{map:21}),[p,q]=s.players
  Object.assign(p,{x:0,z:-11,yaw:0,weapon:'pistol',ammo:10})
  Object.assign(q,{x:0,z:5})
  const hit=run(s,1,{fire:true})
  assert.ok(hit.some(e=>e.combo==='sundae')&&q.frost>2&&!p.frost)
  p.cd=0
  assert.ok(!run(s,1,{fire:true}).some(e=>e.combo==='sundae'))
  Object.assign(p,{x:0,z:11,yaw:Math.PI,cd:0})
  assert.ok(run(s,1,{fire:true}).some(e=>e.combo==='shatter'))
  Sim.reset(s);assert.equal(s.sundaeUntil,undefined)
})
test('the spin drum reverses every cycle and socks keep their grip',()=>{
  for(const [time,sign] of [[6,-1],[15,1]]){
    const s=Sim.create(2,{map:25,props:true}),[p,q]=s.players
    // The socks reach q through a pad at its spawn.
    padItem(Sim,s,'socks',q)
    run(s,1)
    assert.ok(q.socks&&!p.socks)
    s.cycleTime=time
    for(const a of [p,q])Object.assign(a,{x:-2,z:0})
    run(s,6)
    assert.ok(p.vz*sign< -3&&q.vz===0)
  }
})
test('the rink puck banks off the ice rim and a shot primes an ice shatter',()=>{
  const s=Sim.create(2,{map:22,props:true}),[p,q]=s.players
  Object.assign(p,{x:0,z:-9,yaw:0,pitch:Math.atan2(.24-p.eye,6.2),weapon:'pistol',ammo:10})
  Object.assign(q,{x:0,z:2})
  const hits=run(s,20,{fire:true})
  assert.equal(hits.filter(e=>e.type==='hit'&&e.weapon==='puck').length,1)
  assert.ok(q.hp<100&&q.frost>1&&s.puck.vz<0)
  const copy=JSON.parse(JSON.stringify(s))
  p.pitch=0;p.cd=0
  assert.ok(run(s,1,{fire:true}).some(e=>e.combo==='shatter'))
  run(copy,80)
  assert.ok(copy.puck.vz>0&&Math.abs(copy.puck.z)<6.1)
  copy.map=23;Sim.reset(copy)
  assert.equal(copy.puck,undefined)
})
test('sliding steals a moving puck and a jumping player can clear it',()=>{
  const s=Sim.create(2,{map:22,props:true}),[p,q]=s.players
  Object.assign(p,{x:0,z:-3.86,yaw:0,vz:8})
  Object.assign(q,{x:0,z:2})
  Object.assign(s.puck,{id:q.id,vz:-10})
  run(s,1,{slide:true,forward:1},{jump:true})
  assert.ok(p.hp===100&&s.puck.id===0&&s.puck.vz>24)
  run(s,17)
  assert.equal(q.hp,100)
})
test('predicted movement follows bass jumps and the emergency plug',()=>{
  for(const rescue of [false,true]){
    const s=Sim.create(2,{map:24}),p=s.players[0]
    Object.assign(p,{weapon:'bass',ammo:5})
    if(rescue){
      Sim.grantGear(p,'plug')
      Object.assign(p,{x:7,z:8,y:-2.7,ground:false})
    }
    const cmd={alt:!rescue},pred={...p}
    for(let i=0;i<12;i++){
      Sim.predict(pred,cmd);run(s,1,cmd)
      for(const k of ['x','y','z','vx','vy','vz','cd'])assert.equal(pred[k],p[k],k)
    }
  }
})
