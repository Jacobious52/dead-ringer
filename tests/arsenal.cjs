'use strict'
const assert=require('node:assert/strict')
const test=require('node:test')
const {load,read}=require('./support/load.cjs')
const {Sim,Arena}=load(['arena','sim'])
function duel(weapon,range=7){
  const s=Sim.create(2)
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
test('Wild uses distinct level-specific loot and four different offensive starting weapons',()=>{
  // Every arena has its own loot, drawn from real themes and items.
  assert.equal(Sim.mapLoot.length,Arena.maps.length)
  assert.equal(new Set(Sim.mapLoot.map(m=>m.favour.slice().sort().join())).size,Arena.maps.length)
  for(const [map,{themes,favour}] of Sim.mapLoot.entries()){
    assert.ok(themes.every(t=>Sim.themes[t]?.kind==='flavour'),Arena.maps[map].name)
    assert.ok(favour.every(k=>Sim.lootOrder().includes(k)),Arena.maps[map].name)
  }
  for(let map=0;map<Arena.maps.length;map++){
    for(const seed of [0,8,0x7fffffff]){
      const s=Sim.create(4,{map,seed})
      const guns=[...new Set(s.pickups.map(q=>q.type))]
      assert.ok(guns.every(w=>Sim.weaponOrder().includes(w)),Arena.maps[map].name)
      assert.ok(guns.length<Sim.weaponOrder().length)
      // The arena's signature items turn up beyond the opening pads.
      const later=[...s.pickups.slice(4),...s.gear].map(q=>q.type)
      // A map small enough for only its four openings has no later pads.
      if(later.length)assert.ok(later.some(k=>Sim.mapLoot[map].favour.includes(k)),Arena.maps[map].name+' '+later)
      for(let i=0;i<36;i++)Sim.step(s,s.players.map(()=>({forward:1})))
      assert.equal(new Set(s.players.map(p=>p.weapon)).size,4)
      for(const p of s.players)assert.ok(Sim.stats[p.weapon]?.damage>0,Arena.maps[map].name+' '+p.weapon)
    }
  }
})
test('a chosen pick parses in picker order, deals only its weapons and needs one that deals damage',()=>{
  const gear=Sim.gearOrder().join('.'),inOrder=list=>Sim.weaponOrder().filter(w=>list.includes(w))
  assert.deepEqual(Sim.lootChoice('all.pistol.sword.'+gear),{loot:'all',weapons:inOrder(['pistol','sword'])})
  assert.deepEqual(Sim.lootChoice('all.sword.pistol'),{loot:'all',weapons:inOrder(['pistol','sword']),kit:[]})
  assert.deepEqual(Sim.lootChoice('all'),{loot:'all'})
  // Zero-damage-only and unknown picks fall back to every weapon.
  assert.deepEqual(Sim.lootChoice('all.tar.spring.'+gear),{loot:'all'})
  assert.deepEqual(Sim.lootChoice('all.lasers.'+gear),{loot:'all'})
  assert.deepEqual(Sim.lootChoice('all.'+Sim.weaponOrder().join('.')+'.jet'),{loot:'all',kit:['jet']})
  // Relics are ordinary weapons in a chosen pick.
  assert.deepEqual(Sim.lootChoice('all.sword.gorgon.jet'),{loot:'all',weapons:inOrder(['sword','gorgon']),kit:['jet']})
  assert.equal(Sim.lootValue(Sim.create(2,{loot:'all.sword.eclipse.jet'})),'all.'+inOrder(['sword','eclipse']).join('.')+'.jet')
  assert.equal(Sim.lootChoice('melee.sword').loot,null)
  assert.equal(Sim.lootChoice('wild').loot,'wild')
  assert.equal(Sim.lootValue(Sim.create(2,{loot:'all.axe.sword.jet'})),'all.'+inOrder(['axe','sword']).join('.')+'.jet')
  assert.equal(Sim.lootValue(Sim.create(2,{loot:'magic'})),'magic')
  // The picker offers every weapon, relic and gear pickup once, section by section.
  const offered=Sim.lootOrder()
  assert.equal(new Set(offered).size,offered.length)
  assert.deepEqual([...offered].sort(),[...Sim.weaponOrder(),...Sim.gearOrder()].sort())
  // Its filter buttons are the shared sections' filters.
  const buttons=[...read('shell.html').match(/id="weaponFilter"[^>]*>(.*?)<\/div>/)[1].matchAll(/<button value="(\w+)">([^<]+)</g)].map(m=>[m[1],m[2]])
  assert.deepEqual(buttons,[['all','All'],...Sim.lootFilters()])
  // Every weapon and gear pickup sits in exactly one category.
  for(const w of Sim.weaponOrder()){
    const listed=Object.keys(Sim.weaponKinds).filter(k=>Sim.weaponKinds[k].list.includes(w))
    assert.equal(listed.length,1,w)
    assert.equal(Sim.weaponKind(w)==='melee',!!Sim.stats[w].blade,w)
    assert.ok(Sim.weaponKinds[Sim.weaponKind(w)],w)
  }
  for(const list of Object.values(Sim.weaponKinds))for(const w of list.list)assert.ok(Sim.weaponOrder().includes(w),w)
  assert.equal(new Set(Object.values(Sim.gearKinds).flatMap(k=>k.list)).size,Sim.gearOrder().length)
  assert.ok(Sim.gearOrder().every(g=>Sim.gearKinds[Sim.gearKind(g)]))
  assert.equal(Sim.weaponKind('bloom'),'relic')
  for(const [w,kind] of [['gravity','tech'],['storm','tech'],['coin','gun'],['crossbow','gun'],['camera','gadget'],['hive','magic'],['rod','magic'],['star','thrown']])
    assert.equal(Sim.weaponKind(w),kind,w)
  // No gear pickup shares a weapon's name.
  assert.ok(Sim.gearOrder().every(g=>!Sim.weaponOrder().includes(g)))
  for(const map of [0,13,32]){
    // Even a one-weapon pick arms every opening pad.
    for(const loot of ['all.sword','all.sword.axe.tar']){
      const s=Sim.create(4,{map,loot,seed:3})
      const picked=Sim.lootChoice(loot).weapons
      assert.ok(s.pickups.length>=4,loot)
      assert.ok(s.pickups.every(q=>picked.includes(q.type)),JSON.stringify({map,loot,pads:s.pickups.map(q=>q.type)}))
    }
  }
})

test('every item has a known rarity and themes, every theme is used, and relics deal at the relic rarity',()=>{
  for(const k of Sim.lootOrder()){
    assert.ok(Sim.rarities[Sim.rarityOf(k)],k)
    assert.ok(Sim.themesOf(k).every(t=>Sim.themes[t]),k)
  }
  for(const t of Object.keys(Sim.themes))assert.ok(Sim.lootOrder().some(k=>Sim.themesOf(k).includes(t)),t)
  for(const w of Sim.weaponKinds.relic.list)assert.equal(Sim.rarityOf(w),'relic',w)
})

test('gear is dealt only by pads, at most three a round, and a chosen pick deals only its ticked gear',()=>{
  const weapons='all.sword.axe.pistol.shotgun.smg.rifle'
  for(const [loot,allowed] of [['all',Sim.gearOrder()],['wild',Sim.gearOrder()],[weapons+'.armor.jet',['armor','jet']],[weapons,[]],['all.pistol',[]]]){
    const seen=new Set()
    for(let map=0;map<Arena.maps.length;map++){
      const s=Sim.create(4,{map,loot,seed:4})
      for(let round=0;round<3;round++){
        if(round){s.round++;Sim.reset(s)}
        assert.ok(s.gear.length<=3,loot)
        for(const g of s.gear){
          seen.add(g.type)
          assert.ok(allowed.includes(g.type),loot+' '+g.type)
          // A pad, not a free floor spot.
          assert.ok(Arena.pickups.some(q=>Math.abs(q.x-g.x)<1e-6&&Math.abs(q.z-g.z)<1e-6),loot+' '+g.type)
        }
      }
    }
    assert.equal(seen.size>0,allowed.length>0,loot)
  }
})

test('every weapon preset deals only its own weapons and gear on every arena, and round-trips as its name',()=>{
  // Presets deal from real themes or categories, and every one can arm the opening pads.
  for(const [key,preset] of Object.entries(Sim.presets)){
    for(const t of preset.from)assert.ok(Sim.themes[t]||Sim.weaponKinds[t],key+' '+t)
    for(const k of preset.extra||[])assert.ok(Sim.lootOrder().includes(k),key+' '+k)
  }
  const buttons=[...read('shell.html').match(/id="weaponPresets"[^>]*>(.*?)<\/div>/)[1].matchAll(/<button value="(\w+)">/g)].map(m=>m[1])
  assert.deepEqual(buttons,Object.keys(Sim.presets))
  for(const [key,preset] of Object.entries(Sim.presets)){
    const choice=Sim.lootChoice(key),items=Sim.presetItems(key)
    assert.ok(items.some(w=>Sim.stats[w]?.damage),key)
    assert.deepEqual(Sim.lootChoice('all.'+items.join('.')),{...choice,loot:'all'},key)
    for(let map=0;map<Arena.maps.length;map++){
      const s=Sim.create(4,{map,loot:key,seed:map+31})
      assert.equal(Sim.lootValue(s),key)
      for(let round=0;round<4;round++){
        if(round){s.round++;Sim.reset(s)}
        assert.ok(s.pickups.every(q=>items.includes(q.type)),JSON.stringify({key,map,pads:s.pickups.map(q=>q.type)}))
        assert.ok(s.gear.every(g=>items.includes(g.type)),JSON.stringify({key,map,gear:s.gear.map(g=>g.type)}))
        assert.ok(s.pickups.slice(0,4).every(q=>Sim.stats[q.type].damage>0),key)
        if(preset.gear===false)assert.deepEqual(s.gear,[],key)
      }
    }
  }
})

test('a relic joins a chosen pick only when ticked, and a rematch keeps the same pick going',()=>{
  // Afterburn's summit deals only relics.
  const dealt=loot=>Sim.create(4,{map:3,loot,seed:5}).pickups.map(q=>q.type)
  assert.ok(dealt('all').some(k=>Sim.rarityOf(k)==='relic'))
  assert.ok(!dealt('all.sword.axe').some(k=>Sim.rarityOf(k)==='relic'))
  assert.ok(dealt('all.sword.axe.bloom').includes('bloom'))
  const first=Sim.create(4,{map:3,loot:'all.sword.axe.pistol',seed:5})
  assert.equal(Sim.create(4,{map:3,loot:'all.sword.axe.pistol',seed:6,resume:first}).armory.turn,first.armory.turn+1)
  assert.equal(Sim.create(4,{map:3,loot:'all.sword.pistol',seed:6,resume:first}).armory.turn,1)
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
test('Ninja Stars throw immediately, repeat every 12 ticks and hit once for 24 body damage',()=>{
  const s=duel('shuriken'),[p,q]=s.players
  const flick={fire:true,pitch:-.055}
  const start=run(s,1,flick)
  assert.ok(start.some(e=>e.type==='shoot'&&e.weapon==='shuriken'))
  assert.equal(p.ammo,17)
  assert.ok(!p.windup)
  assert.equal(q.hp,100)
  const impact=run(s,11,flick)
  assert.deepEqual(impact.filter(e=>e.type==='hit').map(e=>[e.zone,e.damage]),[['body',24]])
  assert.equal(s.rockets.length,0)
  assert.equal(p.ammo,17)
  assert.equal(run(s,48,flick).filter(e=>e.type==='shoot').length,4)
  assert.equal(p.ammo,13)
  assert.equal(q.hp,0)
  assert.equal(q.death.weapon,'shuriken')
})
test('a fresh guard returns a Ninja Star to the thrower',()=>{
  const s=duel('shuriken')
  Object.assign(s.players[1],{weapon:'sword',ammo:-1})
  const events=[]
  for(let i=0;i<20;i++)events.push(...Sim.step(s,[{fire:i===0},{alt:true}]))
  assert.ok(events.some(e=>e.type==='hit'&&e.reflected&&e.id===1&&e.target===0))
  assert.equal(s.players[1].hp,100)
})
test('a claymore goes down where the player looks, one per press, and arms before anyone can trip it',()=>{
  const s=duel('claymore',12),[p,q]=s.players
  // Aimed at the floor, it lands on the floor under the crosshair.
  run(s,1,{fire:true,pitch:-.5})
  assert.equal(s.mines.length,1)
  const [m]=s.mines
  const ahead=p.eye/Math.tan(.5)-.3*Math.cos(.5)
  assert.ok(Math.abs(m.z-(p.z+ahead))<.02&&Math.abs(m.x-p.x)<.01&&Math.abs(m.y)<.01,'lands '+(m.z-p.z)+' ahead')
  assert.equal(m.yaw,p.yaw)
  assert.equal(p.ammo,3)
  // A rival standing right beside it can't trip it while it arms.
  Object.assign(q,{z:m.z+.8})
  const arming=run(s,Math.round(Sim.stats.claymore.arm*60)-2,{fire:true,pitch:-.5})
  assert.ok(!arming.some(e=>e.type==='trip'))
  // Holding the trigger never plants a second one.
  assert.equal(s.mines.length,1)
  assert.ok(run(s,4,{}).some(e=>e.type==='trip'))
})
test('a claymore aimed level drops to the floor at its reach, or at the foot of a wall',()=>{
  const s=duel('claymore',30),[p]=s.players
  p.yaw=Math.PI/2
  const eye={x:p.x,y:p.y+p.eye,z:p.z}
  const wall=Sim.mapRay(eye,p.yaw,0,Sim.stats.claymore.reach)
  run(s,1,{fire:true,yaw:p.yaw,pitch:0})
  const [m]=s.mines
  const t=Math.min(wall?wall.distance:Infinity,Sim.stats.claymore.reach)-.3
  assert.ok(Math.abs(m.x-(p.x+t))<.02&&Math.abs(m.y)<.01,'dropped at '+(m.x-p.x))
})
test('an armed claymore trips only on someone in front of its face, not behind or beside it',()=>{
  const {range,arc}=Sim.stats.claymore
  // Bearings from the claymore's face, in radians, and whether each trips it.
  for(const [bearing,trips] of [[0,true],[arc*.8,true],[-arc*.8,true],[arc+.3,false],[-(arc+.3),false],
    [Math.PI/2,false],[-Math.PI/2,false],[Math.PI,false]]){
    const s=duel('claymore',12),q=s.players[1]
    run(s,1,{fire:true,pitch:-.5})
    const [m]=s.mines
    run(s,Math.round(Sim.stats.claymore.arm*60)+2,{})
    const a=m.yaw+bearing,d=range*.6
    Object.assign(q,{x:m.x+d*Math.sin(a),z:m.z+d*Math.cos(a)})
    assert.equal(run(s,3,{}).some(e=>e.type==='trip'),trips,'bearing '+bearing.toFixed(2))
  }
})
test('the owner trips their own armed claymore and takes half the blast',()=>{
  const s=duel('claymore',12),[p]=s.players
  run(s,1,{fire:true,pitch:-.5})
  const [m]=s.mines
  run(s,60,{})
  assert.equal(m.arm,0)
  assert.equal(m.fuse,undefined,'standing back leaves it alone')
  const events=run(s,40,{forward:1})
  assert.ok(events.some(e=>e.type==='trip'))
  const hit=events.find(e=>e.type==='hit'&&e.target===0&&e.weapon==='claymore')
  assert.ok(hit&&hit.damage<=Sim.stats.claymore.damage/2+1,'half damage: '+hit?.damage)
  assert.equal(s.mines.length,0)
})
test('a rival walking up trips the claymore, a quick fuse later it blows for medium damage, and it is gone',()=>{
  const s=duel('claymore',9),[p,q]=s.players
  run(s,1,{fire:true,pitch:-.5})
  run(s,60,{})
  q.x=0;q.z=s.mines[0].z+2.6;q.yaw=Math.PI
  const events=[]
  let tick=0,tripped=-1,boom=-1
  while(tick<60){
    const e=Sim.step(s,[{},{forward:.35}]);events.push(...e);tick++
    if(tripped<0&&e.some(e=>e.type==='trip'))tripped=tick
    if(boom<0&&e.some(e=>e.type==='boom'&&e.weapon==='claymore'))boom=tick
  }
  assert.ok(tripped>0&&boom>tripped,'trips first, then blows')
  assert.equal(boom-tripped,Math.round(Sim.stats.claymore.fuse*60))
  const hit=events.find(e=>e.type==='hit'&&e.target===1&&e.weapon==='claymore')
  assert.ok(hit.damage>=35&&hit.damage<=75,'medium damage: '+hit.damage)
  assert.equal(s.mines.length,0)
})
test('claymores hurt teammates, who trip them like anyone else',()=>{
  const s=Sim.create(4,{teams:true})
  s.pickups=[];s.gear=[]
  const [p,,mate]=s.players
  assert.equal(p.team,mate.team)
  Object.assign(p,{x:0,z:-10,yaw:0,weapon:'claymore',ammo:4})
  Object.assign(mate,{x:5,z:-10,yaw:0,weapon:'fists'})
  Object.assign(s.players[1],{x:20,z:10});Object.assign(s.players[3],{x:-20,z:10})
  Sim.step(s,[{fire:true,pitch:-.5}])
  for(let i=0;i<60;i++)Sim.step(s,[])
  Object.assign(mate,{x:0,z:s.mines[0].z+1.2})
  const events=[]
  for(let i=0;i<40;i++)events.push(...Sim.step(s,[]))
  assert.ok(events.some(e=>e.type==='trip'))
  assert.ok(mate.hp<100,'friendly fire')
  assert.ok(events.some(e=>e.type==='hit'&&e.target===mate.id&&e.weapon==='claymore'))
  assert.equal(p.kills,0)
})
test('remote TNT goes down, leaves the detonator in hand, and blows hard on the next press',()=>{
  const s=duel('tnt',4),[p,q]=s.players
  // Keep the rival standing so the round goes on after the blast.
  Object.assign(p,{ammo:1});Object.assign(q,{hp:400})
  run(s,1,{fire:true,pitch:-.7})
  assert.equal(s.mines.length,1)
  assert.equal(s.mines[0].ny,1)
  assert.equal(p.ammo,0)
  assert.ok(p.wired)
  // The empty bundle stays out as a detonator, even after a long wait.
  run(s,120,{})
  assert.equal(p.weapon,'tnt')
  assert.equal(s.mines.length,1)
  assert.equal(q.hp,400)
  const events=run(s,1,{fire:true})
  assert.ok(events.some(e=>e.type==='shoot'&&e.detonate))
  const hit=events.find(e=>e.type==='hit'&&e.target===1)
  assert.ok(hit.damage>=90,'high damage: '+hit.damage)
  assert.equal(s.mines.length,0)
  run(s,40,{})
  assert.ok(!p.wired)
  assert.notEqual(p.weapon,'tnt','an empty detonator is put away')
})
test('TNT sticks to the wall under the crosshair and fizzles if its owner dies',()=>{
  const s=duel('tnt',9),[p,q]=s.players
  const eye={x:p.x,y:p.y+p.eye,z:p.z}
  const wall=Sim.mapRay(eye,p.yaw,0,80)
  assert.ok(wall)
  p.z+=wall.distance-2
  run(s,1,{fire:true})
  const [m]=s.mines
  assert.equal(m.nz,-1)
  assert.ok(Math.abs(m.z-(wall.point.z-.004))<.01)
  p.hp=0
  run(s,1,{})
  assert.equal(s.mines.length,0)
})
const wind=Math.round(Sim.stats.knife.windup*60)
const knife=Sim.stats.knife
test('knives wind up while held, glint once drawn, throw on release and hit the body for full damage',()=>{
  const s=duel('knife')
  const throwBlade={fire:true,pitch:-.055},letGo={pitch:-.055}
  const start=run(s,1,throwBlade)
  assert.ok(start.some(e=>e.type==='windup')&&!start.some(e=>e.type==='shoot'))
  run(s,wind-1,throwBlade)
  assert.equal(s.rockets.length,0)
  const drawn=run(s,1,throwBlade)
  assert.equal(drawn.filter(e=>e.type==='ready').length,1)
  // A drawn blade waits for the button to come up, and glints only once.
  const waiting=run(s,30,throwBlade)
  assert.ok(!waiting.some(e=>e.type==='ready'||e.type==='shoot'))
  assert.ok(run(s,1,letGo).some(e=>e.type==='shoot'))
  assert.equal(s.players[0].ammo,knife.ammo-1)
  // Seven metres takes several ticks.
  run(s,5,letGo)
  assert.equal(s.players[1].hp,100)
  const hit=run(s,2,letGo).find(e=>e.type==='hit')
  assert.equal(hit.zone,'body')
  assert.equal(hit.damage,knife.damage)
})
test('an early release, a stun or a swap cancels a wound throw without spending a blade',()=>{
  const cases={
    early:(s,p)=>{run(s,wind-10,{fire:true});run(s,1)},
    stun:(s,p)=>{p.stun=.5;run(s,2,{fire:true})},
    swap:(s,p)=>run(s,1,{swap:true,fire:true}),
  }
  for(const [name,cancel] of Object.entries(cases)){
    const s=duel('knife',30),p=s.players[0]
    Object.assign(p,{backup:'pistol',backupAmmo:18})
    run(s,1,{fire:true})
    cancel(s,p)
    assert.ok(!p.windup,name)
    run(s,wind+5)
    assert.equal(s.rockets.length,0,name)
    assert.equal(name==='swap'?p.backupAmmo:p.ammo,knife.ammo,name)
  }
})
test('throwing knives fire no faster than windup plus cooldown',()=>{
  const s=duel('knife',30),p=s.players[0]
  s.players[1].x=20
  const ticks=[]
  // Hold until the blade is drawn, then let go, as a player would.
  for(let i=0,n=4*(wind+Math.round(knife.cd*60)+4);i<n;i++)
    if(run(s,1,{fire:!p.windup?.ready}).some(e=>e.type==="shoot"))ticks.push(i)
  assert.equal(ticks[0],wind+1)
  const cycle=Math.round((knife.windup+knife.cd)*60)
  for(let i=1;i<ticks.length;i++)assert.ok(ticks[i]-ticks[i-1]>=cycle,ticks.join())
  assert.equal(ticks.length,4)
})
test('a wound thrower walks slowly without sprinting, and the owner predicts it exactly',()=>{
  const free=duel('knife',30),s=duel('knife',30),p=s.players[0]
  for(const m of [free,s])m.players[1].x=20
  const copy=structuredClone(p)
  for(let i=0;i<wind+30;i++){
    const keys={forward:1,sprint:true,fire:i<=wind}
    Sim.predict(copy,keys,1/60,undefined,s.fields,s.players)
    Sim.step(s,[keys]);Sim.step(free,[{forward:1,sprint:true}])
    for(const key of ['x','z','vx','vz'])assert.equal(copy[key],p[key],i+' '+key)
    assert.equal(!!copy.windup,!!p.windup,i+' windup')
    assert.equal(!!copy.windup?.ready,!!p.windup?.ready,i+' ready')
    assert.ok(Math.abs(copy.cd-p.cd)<1e-9,i+' cd')
    if(i===wind-2){
      const speed=m=>Math.hypot(m.players[0].vx,m.players[0].vz)
      assert.ok(p.windup&&!p.sprinting)
      assert.ok(speed(s)<speed(free)*.6,speed(s)+' vs '+speed(free))
    }
  }
  assert.ok(!p.windup)
})
test('throwing knives take time to arrive, headshots kill and fan fire consumes three blades',()=>{
  const s=duel('knife')
  run(s,1,{fire:true})
  run(s,wind,{fire:true})
  assert.equal(s.players[1].hp,100)
  const hits=run(s,12).filter(e=>e.type==='hit')
  assert.equal(hits[0].zone,'head')
  assert.equal(s.players[1].hp,0)
  const fan=duel('knife')
  run(fan,1,{alt:true})
  run(fan,wind,{alt:true})
  run(fan,1)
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
test('a sword parries a flying knife back at its owner',()=>{
  const s=duel('knife')
  const q=s.players[1]
  Object.assign(q,{weapon:'sword',ammo:-1})
  // Raise the guard as the blade leaves the hand, so the parry is fresh.
  const events=Sim.step(s,[{fire:true},{}])
  for(let i=1;i<=wind;i++)events.push(...Sim.step(s,[{fire:true},{}]))
  for(let i=0;i<24;i++)events.push(...Sim.step(s,[{},{alt:true}]))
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
test('Drift Coil suspends a target without damaging it, enables immediate swapping and expires',()=>{
  const s=duel('orbit'),[p,q]=s.players
  Object.assign(p,{backup:'pistol',backupAmmo:18})
  const cast=run(s,1,{fire:true})
  assert.equal(s.fields.length,1)
  assert.ok(cast.some(e=>e.type==='deploy'&&e.weapon==='orbit'))
  assert.ok(!cast.some(e=>e.type==='hit'))
  run(s,1,{swap:true});assert.equal(p.weapon,'pistol')
  assert.ok(q.zeroG&&!p.zeroG)
  run(s,6);assert.equal(p.cd,0)
  const lift=q.vy
  run(s,95)
  assert.ok(q.y>1&&q.vy===lift)
  assert.equal(q.hp,100)
  run(s,245)
  assert.deepEqual(s.fields,[])
  assert.ok(!q.zeroG&&q.ground&&q.hp===100)
})
test('gun thrust inside a zero-g bubble matches predicted motion, with no repeated loss of momentum',()=>{
  for(const type of ['pistol','smg','rifle','shotgun','sniper','knife','shuriken','disc','gravity']){
    const s=duel('orbit'),[p,q]=s.players
    Object.assign(q,{weapon:type,ammo:Sim.stats[type].ammo})
    run(s,1,{fire:true})
    const copy=structuredClone(q)
    // Knives release after their windup, so watch until the blade is away.
    for(let i=0,n=type==='knife'?wind+4:16;i<n;i++){
      const keys={fire:type==='knife'?i<wind:i===0,yaw:Math.PI/2,pitch:0}
      Sim.predict(copy,keys,1/60,undefined,s.fields)
      Sim.step(s,[{},keys])
      for(const key of ['vx','vy','vz','x','y','z','zeroG'])assert.equal(copy[key],q[key],type+' '+key)
    }
    assert.ok(q.vx<-1,type)
  }
})
test('a held trigger on the last round predicts just one impulse before the next snapshot',()=>{
  const s=duel('orbit'),q=s.players[1]
  Object.assign(q,{weapon:'rifle',ammo:1})
  run(s,1,{fire:true})
  const copy=structuredClone(q)
  for(let i=0;i<15;i++){
    const keys={fire:true,yaw:Math.PI/2,pitch:0}
    Sim.predict(copy,keys,1/60,undefined,s.fields)
    Sim.step(s,[{},keys])
    assert.equal(copy.vx,q.vx)
  }
  assert.equal(q.ammo,0)
  assert.equal(copy.ammo,1)
})
test('one shotgun blast launches an occupant clear of the field',()=>{
  const s=duel('orbit'),[p,q]=s.players
  p.z=-7
  q.x=9
  run(s,1,{alt:true})
  assert.equal(s.fields[0].z,p.z)
  Object.assign(p,{weapon:'shotgun',ammo:10,cd:0})
  run(s,1,{fire:true,yaw:0,pitch:-.11})
  assert.ok(p.zeroG&&p.vz<-15)
  run(s,22)
  assert.ok(!p.zeroG&&p.z<-12)
})
test('Ripsaw ricochets off hard cover and increases damage after a bank shot',()=>{
  const s=duel('disc',8),[p,q]=s.players
  run(s,1,{fire:true,yaw:Math.PI})
  assert.ok(s.rockets[0].uid)
  const impact=run(s,50)
  assert.ok(impact.some(e=>e.type==='impact'&&e.bounces===1))
  assert.ok(impact.some(e=>e.type==='hit'&&e.bounces===1&&e.damage===57))
  assert.equal(q.hp,43)
  run(s,1,{alt:true})
  assert.equal(new Set(s.rockets.map(r=>r.uid)).size,3)
  assert.equal(p.ammo,8)
})
test('Firewater burns an area over time, allows jumping over flames and expires',()=>{
  const s=duel('flask'),[p,q]=s.players
  run(s,1,{fire:true,pitch:.08})
  const events=run(s,25)
  assert.ok(events.some(e=>e.type==='deploy'&&e.weapon==='flask'))
  assert.equal(q.hp,90)
  for(let i=0;i<20;i++)Sim.step(s,[{},{jump:true}])
  assert.ok(q.y>1.5)
  assert.equal(q.hp,90)
  run(s,40)
  assert.ok(q.hp<90)
  q.x=7
  const hp=q.hp
  run(s,185)
  assert.equal(q.hp,hp)
  assert.equal(p.hp,100)
  assert.equal(s.fields.length,0)
})
test('Hourglass stops missiles and their fuses until a Tesla pulse releases them',()=>{
  const s=duel('chrono'),[p,q]=s.players
  Object.assign(p,{backup:'storm',backupAmmo:18})
  run(s,1,{alt:true})
  const missile={x:0,y:1,z:-8,id:q.id,weapon:'bomb',vx:0,vy:0,vz:-16,life:.37}
  s.rockets.push(missile)
  run(s,1,{swap:true});run(s,44)
  assert.equal(missile.z,-8)
  assert.equal(missile.life,.37)
  run(s,1,{alt:true})
  assert.equal(s.fields.length,0)
  assert.ok(missile.z<-8&&missile.life<.37)
})
test('Tesla beam conducts through a Drift Coil field to an off-axis rival once',()=>{
  const s=duel('storm'),[p,q]=s.players
  q.x=3.2
  s.fields.push({weapon:'orbit',id:0,x:0,y:1.1,z:-4,radius:5,life:2})
  const events=run(s,1,{fire:true})
  assert.equal(q.hp,85)
  assert.equal(events.filter(e=>e.type==='hit').length,1)
  assert.equal(p.hp,100)
})
test('Jackbox launches both players and Dynamo cycles their airborne shots faster',()=>{
  const s=duel('spring',1),[p,q]=s.players
  p.dynamo=true
  run(s,1,{alt:true})
  const events=run(s,5)
  assert.equal(events.filter(e=>e.type==='jump'&&e.pad).length,2)
  assert.ok(p.y>1&&q.y>1&&p.hp===100&&q.hp===100)
  for(const t of [p,q])Object.assign(t,{weapon:'smg',ammo:48,cd:.1})
  run(s,5)
  assert.equal(p.cd,0)
  assert.ok(q.cd>0)
})
test('a bullet ignites connected slicks and Ember wearers sprint through unharmed',()=>{
  const s=duel('tar',6),[p,q]=s.players
  p.ember=true
  run(s,1,{alt:true})
  run(s,48)
  run(s,1,{fire:true})
  assert.deepEqual(s.fields.map(b=>b.weapon),['tar','tar'])
  Object.assign(p,{weapon:'pistol',ammo:2,cd:0})
  run(s,1,{fire:true,pitch:-1.3})
  assert.deepEqual(s.fields.map(b=>b.weapon),['flask','flask'])
  assert.equal(p.hp,100)
  assert.ok(p.hotStride>1)
  assert.ok(q.hp<100)
})
test('Mirror redirects one thrown blade and credits its new owner',()=>{
  const s=duel('knife'),[p,q]=s.players
  q.mirror=true
  const ev=run(s,1,{fire:true,pitch:-.05}).concat(run(s,wind,{fire:true,pitch:-.05}),run(s,19))
  assert.ok(ev.some(e=>e.type==='shield'&&e.gear==='mirror'))
  assert.ok(ev.some(e=>e.type==='hit'&&e.reflected&&e.id===q.id))
  assert.equal(q.mirror,false)
  assert.ok(p.hp<100&&q.hp===100)
})
test('Anchorline reels the victim in or pulls the caster up to the target',()=>{
  const s=duel('tow'),[p,q]=s.players
  run(s,1,{fire:true})
  assert.equal(q.hp,66)
  run(s,12)
  assert.ok(q.z<-6.5)
  const grapple=duel('tow')
  run(grapple,1,{alt:true});run(grapple,9)
  assert.ok(grapple.players[0].z>-8)
  assert.equal(grapple.players[1].hp,100)
})
test('Siege Drum airburst launches nearby fighters and recoils on the shooter',()=>{
  const s=duel('mortar',11),[p,q]=s.players
  q.x=2
  run(s,1,{alt:true})
  assert.ok(p.vz<-10)
  const events=run(s,28)
  assert.ok(events.some(e=>e.type==='boom'&&e.weapon==='mortar'))
  assert.ok(q.vy>3&&q.hp<100)
})
test('Jackbox banks a low shell up while retaining its owner and live fuse',()=>{
  const s=duel('spring')
  run(s,1,{alt:true})
  const missile={x:0,y:.59,z:-9,id:1,weapon:'mortar',vx:0,vy:-9,vz:-20,life:.23}
  s.rockets.push(missile)
  const events=run(s,1)
  assert.ok(events.some(e=>e.type==='impact'&&e.pad))
  assert.ok(missile.vy>12&&missile.life<.23&&missile.id===1)
})
test('only the relics ticked in a chosen pick turn up, and none when none are ticked',()=>{
  const gear=Sim.gearOrder().join('.'),relics=Sim.weaponKinds.relic.list
  for(const [loot,allowed] of [['all',relics],['all.sword.gorgon.'+gear,['gorgon']],['all.sword.godhammer.eclipse.'+gear,['godhammer','eclipse']],['all.sword.'+gear,[]]]){
    const seen=new Set()
    for(let map=0;map<12;map++){
      const s=Sim.create(2,{map,loot,seed:map+5})
      for(let round=0;round<12;round++){
        if(round){s.round++;Sim.reset(s)}
        for(const q of s.pickups)if(relics.includes(q.type))seen.add(q.type)
      }
    }
    assert.deepEqual([...seen].sort(),[...allowed].sort(),loot.slice(0,24))
  }
})
