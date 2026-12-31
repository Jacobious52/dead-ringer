const test=require('node:test'),assert=require('node:assert/strict')
const {load,read}=require('./support/load.cjs')
const {Sim,Arena,Bots}=load(['arena','sim','bots'])
const {padItem}=require('./support/pads.cjs')
function arena(){
  const s=Sim.create(2)
  s.pickups=[]
  Object.assign(s.players[0],{x:0,z:-12,yaw:0,pitch:0,weapon:'pistol',ammo:18})
  Object.assign(s.players[1],{x:0,z:-4,yaw:Math.PI,pitch:0,weapon:'pistol',ammo:18})
  return s
}
function advance(s,n=1,inputs=[]){
  const events=[]
  for(let i=0;i<n;i++)events.push(...Sim.step(s,inputs))
  return events
}
test('pads deal gear: at most three a round, each on its own pad, favouring each arena, every item on some arena',()=>{
  const seen=new Set(),gear=Sim.gearOrder()
  for(let map=0;map<Arena.maps.length;map++){
    const favour=Sim.mapLoot[map].favour.filter(k=>gear.includes(k)),local=new Set()
    for(let seed=0;seed<3;seed++){
      const s=Sim.create(4,{map,seed})
      for(let round=1;round<=4;round++){
        if(round>1){s.round=round;Sim.reset(s)}
        const items=s.gear.map(g=>g.type)
        assert.equal(new Set(items).size,items.length)
        assert.ok(items.length<=3,Arena.maps[map].name)
        assert.ok(items.every(k=>gear.includes(k)))
        // A gear pad replaces a weapon pad, so none shares a spot with one.
        for(const g of s.gear)assert.ok(s.pickups.every(q=>Math.hypot(g.x-q.x,g.z-q.z,g.y-q.y)>.5))
        for(const k of items){seen.add(k);local.add(k)}
      }
    }
    // A map small enough for only its four openings deals no gear.
    if(local.size)assert.ok(favour.some(k=>local.has(k)),Arena.maps[map].name+' deals some of its own gear')
  }
  assert.deepEqual(gear.filter(k=>!seen.has(k)),[])
  // A pick with no gear ticked deals none.
  const bare=Sim.create(4,{loot:'all.'+Sim.weaponOrder().join('.'),map:3})
  assert.equal(bare.gear.length,0)
})
test('the double jump pickup grants one extra jump per airtime, refreshed on landing, for 60 seconds',()=>{
  const s=Sim.create(1,{map:0}),p=s.players[0]
  s.pickups=[];s.gear=[]
  padItem(Sim,s,'air',p)
  const got=advance(s,1,[{}])
  assert.ok(got.some(e=>e.type==='gear'&&e.gear==='air'))
  assert.equal(p.air,60);assert.equal(s.gear.length,0)
  // Jump, release, then tap again in the air for a second boost.
  const peak=extra=>{
    const t=Sim.create(1),q=t.players[0]
    t.pickups=[];q.air=extra
    let top=0,jumps=0
    for(let i=0;i<120;i++){
      const ev=advance(t,1,[{jump:i===0||i===20||i===40}])
      jumps+=ev.filter(e=>e.type==='jump'&&e.air).length
      top=Math.max(top,q.y)
    }
    return {top,jumps,q}
  }
  const plain=peak(false),boosted=peak(true)
  assert.equal(plain.jumps,0);assert.equal(boosted.jumps,1)
  assert.ok(boosted.top>plain.top+1.2)
  assert.ok(boosted.q.ground&&!boosted.q.airUsed&&boosted.q.air)
  // The pickup runs out after 60 seconds and takes the extra jump with it.
  const t=Sim.create(1),q=t.players[0]
  t.pickups=[];Sim.grantGear(q,'air')
  advance(t,60*59)
  assert.ok(q.air>0)
  advance(t,60*1.2)
  assert.ok(!q.air)
  const ev=[]
  for(let i=0;i<60;i++)ev.push(...advance(t,1,[{jump:i===0||i===20}]))
  assert.ok(!ev.some(e=>e.air))
  // The draft perk never expires.
  Sim.grantGear(q,'air',q,true)
  assert.equal(q.air,true)
  advance(t,60*61)
  assert.equal(q.air,true)
})
test('leash, mirror and cinder pickups expire after 40 seconds; draft perks do not',()=>{
  const s=arena(),p=s.players[0]
  for(const key of ['leash','mirror','ember'])Sim.grantGear(p,key)
  Sim.grantGear(s.players[1],'mirror',s.players[1],true)
  advance(s,60*39)
  for(const key of ['leash','mirror','ember'])assert.ok(p[key]>0,key)
  advance(s,60*1.2)
  for(const key of ['leash','mirror','ember'])assert.ok(!p[key],key)
  assert.equal(s.players[1].mirror,true)
})
test('growth and shrink change eye height, shot zones, melee damage and wear off',()=>{
  for(const key of ['grow','shrink']){
    const s=arena(),[a,b]=s.players
    Sim.grantGear(b,key)
    advance(s,42)
    assert.equal(b.scale,key==='grow'?1.38:.65)
    assert.ok(Math.abs(b.eye-1.55*b.scale)<.001)
    const hit=advance(s,1,[{fire:true}]).find(e=>e.type==='hit')
    assert.equal(hit?.zone,key==='grow'?'body':undefined)
    advance(s,730)
    assert.equal(b.scale,undefined)
    assert.ok(Math.abs(b.eye-1.55)<.001)
  }
  const s=arena(),[a,b]=s.players
  Sim.grantGear(a,'grow')
  advance(s,40)
  Object.assign(a,{weapon:'fists',pitch:-.46,ammo:-1,z:-5.6})
  const hit=advance(s,19,[{fire:true}]).find(e=>e.type==='hit')
  assert.equal(hit?.damage,46)
})
test('hold to block front shots, suppress own fire, take rear hits and break the shield',()=>{
  const s=arena(),[a,b]=s.players
  Sim.grantGear(b,'shield')
  const shoot=()=>{a.cd=0;return advance(s,1,[{fire:true},{gear:true,fire:true}])}
  shoot()
  assert.equal(a.hp,100);assert.equal(b.hp,100)
  assert.ok(b.shield>0&&b.shield<90)
  const remaining=b.shield
  b.yaw=0
  shoot()
  assert.ok(b.hp<100);assert.equal(b.shield,remaining)
  b.yaw=Math.PI
  const events=shoot()
  assert.ok(events.some(e=>e.gear==='shield'&&e.broken))
  assert.equal(b.shield,0)
  shoot()
  assert.equal(b.hp,0)
})
test('leash tugs rivals on hit then breaks behind cover',()=>{
  const s=arena(),[a,b]=s.players
  Sim.grantGear(a,'leash')
  advance(s,1,[{fire:true}])
  assert.equal(a.tether.id,1);assert.equal(a.leash,false)
  advance(s,83)
  assert.ok(b.z<-5)
  Object.assign(b,{x:0,z:8,y:3})
  advance(s)
  assert.equal(a.tether,undefined)
})
test('a held gear key places one Horde spike trap. Victims can clear it with a jump',()=>{
  const s=arena(),[a,b]=s.players
  a.spikes=2
  advance(s,42,[{gear:true}])
  assert.equal(a.spikes,1);assert.equal(s.traps.length,1)
  assert.equal(a.hp,100)
  Object.assign(b,{z:a.z,y:1,ground:false})
  advance(s)
  assert.equal(b.hp,100)
  b.y=0
  const ev=advance(s)
  assert.equal(b.hp,55)
  assert.ok(b.vy>10&&ev.some(e=>e.sprung))
  advance(s,38)
  assert.equal(s.traps.length,0)
})
test('cloak breaks on attack or damage, expires and cancels bot targeting',()=>{
  const s=arena(),[a,b]=s.players
  const brain=Bots.create(1)
  Sim.grantGear(b,'stealth')
  for(let i=0;i<60;i++)Bots.think(brain,s,0,1/60)
  assert.equal(brain.target,-1)
  advance(s,1,[{fire:true}])
  assert.equal(b.stealth,0)
  Sim.grantGear(b,'stealth')
  advance(s,1,[{},{fire:true}])
  assert.equal(b.stealth,0)
  Sim.grantGear(b,'stealth')
  advance(s,421)
  assert.equal(b.stealth,0)
})
test('the Spikes gadget plants one trap per press on the floor where you aim',()=>{
  const s=arena(),[a,b]=s.players
  Object.assign(a,{weapon:'spikes',ammo:Sim.stats.spikes.ammo,pitch:-.5})
  advance(s,42,[{fire:true}])
  assert.equal(s.traps.length,1);assert.equal(a.ammo,Sim.stats.spikes.ammo-1)
  const t=s.traps[0]
  assert.ok(t.z>a.z+1&&t.z-a.z<=Sim.stats.spikes.reach&&Math.abs(t.y-a.y)<.1,JSON.stringify(t))
  advance(s,60)
  Object.assign(b,{x:t.x,z:t.z,y:a.y,ground:true})
  advance(s)
  assert.equal(b.hp,100-Sim.stats.spikes.damage)
})
test('all new gear, cables, held shield and sprung spikes render finite triangles',()=>{
  const state=arena(),[a,b]=state.players
  state.gear=['shield','stealth','grow','shrink','leash','air','plug','socks','arms'].map((type,x)=>({type,x,y:0,z:0}))
  state.traps=[{mod:'spikes',x:0,y:.03,z:0,arm:0,sprung:true,life:.28}]
  a.tether={id:1,life:1}
  a.air=b.air=true;b.airUsed=true
  for(const p of [a,b]){Sim.grantGear(p,'shield');p.shieldUp=true}
  const mesh=new Function('state','Sim',`
    const me=0, clock=1, {min,max,sin,cos,hypot,abs,PI}=Math, clamp=(n,a,b)=>min(b,max(a,n))
    ${['render','kit','wild'].map(read).join('\n;\n')}
    const g=new Graphics.Mesh()
    Wild.draw(g,{})
    Wild.shieldView(g,state.players[0])
    return g.packed()
  `)(state,Sim)
  assert.ok(mesh.length>20000&&mesh.every(Number.isFinite))
})
