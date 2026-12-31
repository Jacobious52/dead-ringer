const assert=require('node:assert/strict')
const test=require('node:test')
const {load}=require('./support/load.cjs')
const {Sim,Arena}=load(['arena','sim'])
const classics=['pistol','shotgun','rocket','sword','gravity']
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
test('all maps roll repeatable loot, with gear on clear floor and no duplicate weapons',()=>{
  for(let map=0;map<Arena.maps.length;map++){
    const s=Sim.create(4,{wild:true,map,seed:104})
    assert.deepEqual(s,Sim.create(4,{wild:true,map,seed:104}))
    assert.equal(s.gear.length,Sim.gearThemes[map].length)
    assert.equal(new Set(s.pickups.map(q=>q.type)).size,s.pickups.length)
    assert.ok(s.pickups.length<=14)
    for(const q of s.gear)assert.ok(s.pickups.every(p=>Math.hypot(q.x-p.x,q.z-p.z,p.y)>=3.5))
    for(const item of s.pickups)assert.ok(Sim.hints[item.type]||classics.includes(item.type),item.type)
    const families=s.pickups.map(q=>Sim.base(q.type)).filter(w=>classics.includes(w))
    assert.ok(families.length&&new Set(families).size===families.length,'at most one weapon per classic family')
    for(const {x,z} of s.gear){
      assert.ok(Arena.boxes.every(b=>b.y<0||b.y-b.h/2>=1.8||Math.abs(x-b.x)>b.w/2+.24||Math.abs(z-b.z)>b.d/2+.24))
    }
  }
})
test('every spin-off and Horde weapon survives replay across a network snapshot with no invalid coordinates',()=>{
  assert.equal(Object.values(Sim.variants).filter(v=>!v.horde).length,20)
  assert.equal(Object.values(Sim.variants).filter(v=>v.horde).length,2)
  for(const [mod,v] of Object.entries(Sim.variants)){
    assert.ok(classics.includes(v.base),mod)
    assert.deepEqual(Sim.stats[mod],Sim.stats[v.base],mod)
    const s=duel(mod)
    const first=run(s,1,{fire:true})
    assert.ok(first.some(e=>e.type==='shoot'&&e.weapon===mod&&e.mod===v.style))
    const copy=JSON.parse(JSON.stringify(s))
    for(const game of [s,copy])run(game,90,{fire:true})
    assert.deepEqual(s,copy)
    for(const p of [...s.players,...s.rockets,...s.traps])assert.ok(Number.isFinite(p.x+p.y+p.z),mod)
  }
})
test('spin-offs are ordinary weapons when swapping, replacing and emptying weapons',()=>{
  const s=duel('arcdriver'),p=s.players[0]
  s.pickups=[{x:p.x,y:0,z:p.z,type:'tripletap',ammo:18}]
  run(s,1,{use:true});assert.equal(p.weapon,'tripletap');assert.equal(p.backup,'arcdriver')
  run(s,15);run(s,1,{swap:true})
  assert.equal(p.weapon,'arcdriver');assert.equal(p.backup,'tripletap')
  s.pickups.push({x:p.x,y:0,z:p.z,type:'limpet',ammo:6})
  run(s,1,{use:true});assert.equal(s.pickups[0].type,'arcdriver');assert.equal(p.weapon,'limpet')
  p.ammo=0;run(s,7)
  assert.equal(p.weapon,'tripletap');assert.equal(p.backup,'fists')
  assert.ok(!('mod' in p)&&!('backupMod' in p))
})
test('rocket spin-offs emit three projectiles, steer, or leave arming bombs and timed vortices',()=>{
  const swarm=duel('locust');run(swarm,1,{fire:true});assert.equal(swarm.rockets.length,3)
  assert.ok(swarm.rockets.every(r=>r.weapon==='locust'))
  const seeker=duel('bloodhound');seeker.players[1].x=2
  run(seeker,4,{fire:true});assert.ok(seeker.rockets[0].vx>0)
  for(const [weapon,mod] of [['limpet','mine'],['blackhole','vortex']]){
    const s=duel(weapon),q=s.players[1]
    run(s,9,{fire:true,pitch:-1})
    assert.equal(s.traps[0].mod,mod)
    assert.equal(s.traps[0].weapon,weapon)
    q.z=-7.5
    run(s,3)
    if(mod==='mine'){
      assert.equal(q.hp,100)
      const events=run(s,25)
      assert.ok(q.hp<100&&events.some(e=>e.type==='hit'&&e.weapon==='limpet'))
      assert.equal(s.traps.length,0)
    }else assert.ok(q.vz<0)
  }
})
test('arc chains only to enemy players and ignores allies even when they are nearer',()=>{
  const s=Sim.create(4,{wild:true,teams:true})
  s.gear=[];s.pickups=[]
  for(const [i,p] of s.players.entries())Object.assign(p,{x:[0,0,1,2][i],z:i?-3:-10,yaw:0})
  Object.assign(s.players[0],{weapon:'arcdriver',ammo:18})
  run(s,1,{fire:true})
  assert.equal(s.players[2].hp,100)
  assert.equal(s.players[3].hp,83)
})
test('armor absorbs damage, thrust consumes fuel, and predictive jet motion matches authority',()=>{
  const s=duel('dracula'),[p,q]=s.players
  p.hp=70
  s.gear=[{x:0,y:0,z:-10,type:'jet'},{x:0,y:0,z:-3,type:'armor'}]
  run(s,1);assert.ok(p.jet);assert.equal(q.armor,40)
  run(s,1,{fire:true});assert.ok(p.hp>70&&q.armor<40&&q.hp>65)
  const predicted={...p}
  for(let i=0;i<27;i++){
    Sim.predict(predicted,{jump:true})
    run(s,1,{jump:true})
    assert.equal(predicted.y,p.y)
  }
  assert.ok(p.thrust&&p.fuel<1)
  // Fuel never refills on landing.
  const left=p.fuel
  for(let i=0;i<240&&!p.ground;i++)run(s,1)
  run(s,60);assert.ok(p.ground);assert.equal(p.fuel,left)
  // Once empty, the pack glides the player down and is gone on landing.
  Object.assign(p,{fuel:.001,vy:6,y:p.y+6,ground:false,airTime:.5,thrust:true})
  const emptying={...p}
  Sim.predict(emptying,{jump:true})
  run(s,1,{jump:true})
  assert.equal(p.fuel,0)
  assert.ok(p.jet)
  assert.equal(p.thrust,false)
  for(const key of ['y','vy','fuel','jet','thrust','glide'])assert.equal(emptying[key],p[key])
  for(let i=0;i<60&&!p.glide;i++)run(s,1,{jump:true})
  assert.ok(p.glide&&p.jet&&!p.thrust)
  let slowest=0
  for(let i=0;i<400&&!p.ground;i++){run(s,1,{jump:true});slowest=Math.min(slowest,p.vy)}
  assert.ok(slowest>=-5.21,'glide caps the fall speed')
  assert.ok(p.ground&&!p.jet&&!p.glide)
  run(s,20,{jump:true})
  assert.ok(!p.jet&&!p.thrust&&!p.glide)
  s.gear=[{x:p.x,y:p.y,z:p.z,type:'jet'}]
  run(s,1)
  assert.ok(p.jet)
  assert.equal(p.fuel,1)
})
test('a warp stops before solid cover, a web slows enemies, and a nova hits behind',()=>{
  const s=duel('riftwalker'),[p,q]=s.players
  Object.assign(p,{x:9.55,z:4})
  run(s,1,{alt:true});assert.ok(p.z<6&&p.z>4)
  const web=duel('gossamer');run(web,1,{fire:true});assert.ok(web.players[1].frost>0)
  const nova=duel('supernova',-2);run(nova,1,{fire:true});assert.ok(nova.players[1].vz<0)
})
test('a bubble absorbs every pellet on the impact frame before armor, then breaks',()=>{
  const s=duel('dragonfire',3),[p,q]=s.players
  s.gear=[{x:0,y:0,z:-7,type:'bubble'}]
  q.armor=40
  run(s,1)
  assert.ok(q.bubble)
  const first=run(s,1,{fire:true,aim:true})
  assert.equal(first.filter(e=>e.type==='shield'&&e.id===1&&e.attacker===0).length,1)
  assert.ok(!first.some(e=>e.type==='hit'))
  assert.ok(!q.bubble&&!q.burn&&q.vz>0)
  assert.equal(q.hp,100);assert.equal(q.armor,40)
  p.cd=0
  run(s,1,{fire:true,aim:true})
  assert.ok(q.hp<100&&q.armor<40)
})
test('recall returns a fighter to the spent anchor exactly once and preserves the round',()=>{
  const s=duel('dracula'),[p,q]=s.players
  s.gear=[{x:0,y:0,z:-3,type:'recall'}]
  run(s,1)
  assert.deepEqual(q.recall,{x:0,y:0,z:-3})
  Object.assign(q,{hp:5,z:-6,burn:2,burner:0,frost:1})
  const copy=JSON.parse(JSON.stringify(s))
  const events=run(s,1,{fire:true})
  assert.deepEqual(events,run(copy,1,{fire:true}))
  assert.deepEqual(s,copy)
  assert.ok(events.some(e=>e.type==='recall'&&e.attacker===0&&e.tz===-3&&e.z===-6))
  assert.ok(!events.some(e=>e.type==='death'))
  assert.equal(q.z,-3)
  assert.equal(q.hp,25)
  assert.ok(q.recalled&&!q.recall&&!q.burn&&!q.frost&&!q.death&&!q.vz)
  assert.equal(s.phase,'live')
  assert.equal(p.score,0)
  p.cd=0;q.hp=1
  const next=run(s,1,{fire:true})
  assert.ok(next.some(e=>e.type==='death'&&e.target===1))
  assert.equal(s.phase,'end')
  assert.equal(p.score,1)
})
test('Bloodhound flies slower than a Hellfire rocket and lands a lighter direct hit',()=>{
  const plain=Sim.create(2,{wild:true})
  Object.assign(plain.players[0],{x:0,z:-10,yaw:0,weapon:'rocket',ammo:6})
  Object.assign(plain.players[1],{x:0,z:0,yaw:Math.PI,weapon:'fists'})
  plain.pickups=[];plain.gear=[]
  const seeker=duel('bloodhound',10)
  for(const s of [plain,seeker])run(s,1,{fire:true})
  const speed=s=>Math.hypot(s.rockets[0].vx,s.rockets[0].vy,s.rockets[0].vz)
  assert.ok(speed(seeker)<speed(plain)*.55,speed(seeker)+' vs '+speed(plain))
  const hits=[plain,seeker].map(s=>run(s,60).find(e=>e.type==='hit'&&e.target===1))
  assert.ok(hits[0]&&hits[1])
  assert.ok(hits[1].damage<=75&&hits[1].damage<hits[0].damage*.8,hits.map(h=>h.damage).join(' vs '))
})
test('a kill with a spin-off names the spin-off, never its classic',()=>{
  for(const [weapon,range,ticks] of [['arcdriver',7,1],['piledriver',5,1],['locust',8,40],['souleater',2,30],['supernova',4,1]]){
    const s=duel(weapon,range),q=s.players[1]
    q.hp=1
    const events=run(s,ticks,{fire:true})
    assert.equal(q.hp,0,weapon)
    assert.equal(q.death.weapon,weapon)
    assert.ok(!('mod' in q.death),weapon)
    assert.ok(events.some(e=>e.type==='death'&&e.weapon===weapon),weapon)
  }
  // Dragonfire's afterburn keeps the credit.
  const s=duel('dragonfire',4),q=s.players[1]
  Object.assign(q,{hp:3,burn:2,burner:0})
  run(s,90)
  assert.equal(q.death?.weapon,'dragonfire')
})
