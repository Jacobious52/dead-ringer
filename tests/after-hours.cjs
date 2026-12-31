'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {load}=require('./support/load.cjs')
const {Arena,Sim,Bots,Models,Kit,Graphics}=load(['arena','sim','bots','render','looks','models','kit'])
const tour=Arena.maps.flatMap((m,i)=>m.features?[i]:[])
const weapons=tour.flatMap(i=>Arena.maps[i].features)
const run=(s,n,input={},other={})=>{
  const e=[]
  for(let i=0;i<n;i++)e.push(...Sim.step(s,[input,other]))
  return e
}
function duel(w,dist=8,opts={}){
  const s=Sim.create(2,opts),[p,q]=s.players
  s.pickups=[];s.gear=[]
  Object.assign(p,{x:0,y:0,z:-11,yaw:0,pitch:0,weapon:w,ammo:Sim.stats[w].ammo})
  Object.assign(q,{x:0,y:0,z:-11+dist,yaw:Math.PI})
  return {p,q,s}
}
test('the six newest maps deal their twelve features, with every pad and spawn accessible on foot',()=>{
  assert.equal(tour.length,6);assert.equal(new Set(weapons).size,12)
  for(const map of tour){
    const m=Arena.select(map),nav=Bots.navigation()
    nav.flood(m.spawns[0])
    for(const q of [...m.pickups,...m.spawns]){
      assert.ok(Number.isFinite(nav.range(q))&&Math.abs(q.y-nav.height(q))<.31,m.name+' '+JSON.stringify(q))
    }
    for(let seed=1;seed<=12;seed++){
      const s=Sim.create(1,{map,solo:true,loot:'wild',props:true,grunts:seed%2===0,seed})
      for(const type of m.features)assert.ok(s.pickups.some(p=>p.type===type),m.name+' '+type)
      for(const p of [...s.grunts,...s.packs,...m.props.filter(b=>!b.floor)]){
        assert.ok(m.boxes.some(b=>b.y<0&&Math.abs(b.x-p.x)<b.w/2&&Math.abs(b.z-p.z)<b.d/2),m.name)
      }
      // Gear is dealt on pads, which are walkable above.
      for(const g of s.gear)assert.ok(m.pickups.some(q=>Math.hypot(g.x-q.x,g.z-q.z)<.01&&Math.abs(g.y-q.y)<.01),m.name)
    }
  }
})
test('a new map asks for its features on its openings, and they deal whenever the match has them',()=>{
  const openings=s=>s.pickups.slice(0,4).map(q=>q.type)
  for(const count of [2,4]){
    const s=Sim.create(count,{rotate:true,pool:tour,props:true,seed:111})
    for(const map of tour){
      assert.equal(s.map,map)
      for(const type of Arena.maps[map].features)assert.ok(openings(s).includes(type),Arena.maps[map].name+' '+type)
      s.round++;Sim.reset(s)
    }
  }
  for(const map of tour){
    const [one,other]=Arena.maps[map].features
    // A pick with one feature deals it on an opening, and one with neither still arms them all.
    const some=Sim.create(4,{map,loot:'all.sword.axe.'+one,seed:9})
    assert.ok(openings(some).includes(one)&&!openings(some).includes(other),Arena.maps[map].name)
    const none=Sim.create(4,{map,loot:'all.sword.axe',seed:9})
    assert.ok(openings(none).every(w=>['sword','axe'].includes(w)),Arena.maps[map].name)
  }
})
test('All weapons deals every item over a tour, favours fresh items each round and keeps the armory across rematches',()=>{
  const every=Sim.lootOrder()
  for(const pool of [[0],[13],[26],tour,null]){
    const opts={loot:'all',rotate:pool?.length!==1,map:pool?.[0]||0,pool,shuffle:pool?.length!==1,seed:431}
    let s=Sim.create(4,opts),seen=new Set(),prev=[],repeats=0,dealt=0
    for(let i=0;i<(pool?60:150);i++){
      const roll=[...s.pickups,...s.gear].map(q=>q.type)
      assert.equal(new Set(roll).size,roll.length)
      assert.ok(roll.every(k=>every.includes(k)))
      assert.ok(roll.slice(0,4).every(w=>Sim.stats[w].damage>0))
      assert.ok(s.gear.length<=3)
      // Items dealt last round are less likely, so most of a round is fresh.
      repeats+=roll.filter(k=>prev.includes(k)).length;dealt+=roll.length
      for(const w of roll)seen.add(w)
      prev=roll
      if(i%7===5){
        const prior=s.armory,copy=JSON.stringify(prior)
        s=Sim.create(4,{...opts,resume:s})
        assert.equal(JSON.stringify(prior),copy)
      }else{s.round++;Sim.reset(s)}
    }
    assert.ok(repeats<dealt/2,String(pool))
    // A full tour reaches every weapon and gear item below Relic, and a relic or two.
    if(!pool){
      assert.deepEqual(every.filter(k=>!seen.has(k)&&Sim.rarityOf(k)!=='relic'),[])
      assert.ok(every.some(k=>seen.has(k)&&Sim.rarityOf(k)==='relic'))
    }
  }
  // The same seed deals the same rounds.
  const a=Sim.create(4,{loot:'all',rotate:true,seed:77}),b=Sim.create(4,{loot:'all',rotate:true,seed:77})
  for(let i=0;i<4;i++){
    assert.deepEqual([a.pickups,a.gear],[b.pickups,b.gear])
    for(const s of [a,b]){s.round++;Sim.reset(s)}
  }
})
test('each arena deals its favourites every round, rotates guests and never repeats a personal opening',()=>{
  for(const count of [1,2,3,4]){
    let s=Sim.create(count,{loot:'wild',map:29,seed:105})
    const guests=new Set(),prev=[],favour=Sim.mapLoot[29].favour
    for(let n=0;n<26;n++){
      assert.ok([...s.pickups,...s.gear].some(q=>favour.includes(q.type)))
      for(const pad of s.pickups)if(!favour.includes(pad.type))guests.add(pad.type)
      for(const p of s.players){
        const q=s.pickups.find(i=>Math.hypot(i.x-p.x,i.z-p.z)<4)
        assert.notEqual(q.type,prev[p.id])
        prev[p.id]=q.type
      }
      if(n%5===4)s=Sim.create(count,{loot:'wild',map:29,resume:s,seed:185})
      else{s.round++;Sim.reset(s)}
    }
    assert.ok(guests.size>=26)
  }
})
test('an arcade bumper launches a fighter once and the exact move is predicted',()=>{
  const s=Sim.create(2,{map:26,props:true}),p=s.players[0]
  Object.assign(p,{x:0,z:-2.67,vz:6})
  const predicted={...p}
  Sim.predict(predicted,{},1/60,[],s.fields,[],1/60)
  const e=run(s,1)
  assert.equal(e.filter(a=>a.kind==='bumper').length,1)
  assert.ok(p.vz< -20&&p.vy>6)
  for(const key of ['x','y','z','vz','vy'])assert.equal(p[key],predicted[key])
  assert.ok(!run(s,10).some(a=>a.kind==='bumper'))
})
test('the moon pool quenches fire, conducts and slows falls only within its rim',()=>{
  const s=Sim.create(2,{map:27,props:true}),[p,q]=s.players
  s.pickups=[]
  Object.assign(p,{x:-3,z:1,y:0,burn:1,weapon:'storm',ammo:18,yaw:Math.PI/2})
  Object.assign(q,{x:4,z:1,y:0})
  run(s,1,{alt:true})
  assert.ok(!p.burn&&q.hp<100)
  assert.ok(Arena.inFlood(s,p)&&!Arena.inFlood(s,{...p,z:11}))
  Object.assign(p,{x:3,z:2,y:2,vy:0,ground:false})
  Object.assign(q,{x:21,z:23,y:2,vy:0,ground:false})
  run(s,5);assert.ok(Math.abs(p.vy)<Math.abs(q.vy)*.5)
})
test('shrine petals cloak once per entry and attacking breaks the veil',()=>{
  const s=Sim.create(2,{map:28,props:true}),p=s.players[0]
  Object.assign(p,{x:10.5,z:-13})
  run(s,1)
  assert.ok(p.stealth>3)
  run(s,2,{fire:true});assert.ok(!p.stealth)
  run(s,10);assert.ok(!p.stealth)
})
test('toast throws across to a board while golden crates award capped armour',()=>{
  const s=Sim.create(2,{map:29,props:true}),p=s.players[0]
  Object.assign(p,{x:6,z:0})
  const e=run(s,37);assert.ok(e.some(a=>a.kind==='toast'))
  assert.ok(p.x>8&&p.y>3.6)
  const m=Sim.create(2,{map:30,props:true}),q=m.players[0],b=Arena.maps[30].props.find(a=>a.kind==='crate')
  Object.assign(q,{x:b.x,z:b.z-2,y:0,yaw:0,pitch:-.34,weapon:'elephant',ammo:5,armor:31})
  const ev=run(m,1,{fire:true})
  assert.ok(ev.some(a=>a.kind==='nugget'))
  assert.equal(q.armor,40);assert.equal(m.integrity[b.slot],0)
})
test('bots cross the conveyor seam against the flow before turning onto the bank',()=>{
  for(const side of [-1,1]){
    const s=Sim.create(2,{map:30,props:true}),p=s.players[0],b=Bots.create()
    s.pickups=[]
    // Isolate the seam from the bot's jump over low crates on the bank.
    for(const b of Arena.maps[30].props)if(!b.floor)s.integrity[b.slot]=0
    Object.assign(p,{x:10*side,z:-7.65*side,yaw:side>0?Math.PI:0})
    Bots.think(b,s,0)
    Object.assign(b,{target:-1,scan:2,gun:null,goal:{x:7*side,z:-8*side}})
    for(let i=0;i<14;i++)Sim.step(s,[Bots.think(b,s,0)])
    assert.ok(p.ground&&p.z*-side>8.35)
  }
})
test('a pilot can fall off either new bottomless map and respawn with fresh pads',()=>{
  for(const map of tour.filter(i=>Arena.maps[i].voidY!=null)){
    const s=Sim.create(1,{solo:true,map,props:true,loot:'all'}),p=s.players[0]
    const opening=s.pickups.map(p=>p.type),turn=s.armory.turn
    Object.assign(p,{x:28.5,z:19,yaw:Math.PI/2})
    const down=run(s,78,{forward:1})
    assert.equal(down.filter(e=>e.type==='death'&&e.weapon==='void').length,1)
    run(s,114)
    assert.equal(s.phase,'live');assert.equal(s.players[0].hp,100)
    // The respawn deals every pad afresh.
    assert.equal(s.armory.turn,turn+1)
    assert.notDeepEqual(s.pickups.map(p=>p.type),opening)
  }
})
test('jumping the Thunderhead pulse clears it and one ring damages a grounded target once',()=>{
  const s=Sim.create(2,{map:31,props:true}),[p,q]=s.players
  s.cycleTime=7.36;s.pickups=[]
  Object.assign(p,{x:9,z:0});Object.assign(q,{x:-9,z:0})
  const e=run(s,32,{}, {jump:true})
  assert.equal(e.filter(a=>a.kind==='surge').length,1)
  assert.equal(q.hp,100);assert.equal(p.hp,75)
})
test('shooting a thrown coin detonates it, skipping teammates and solid cover',()=>{
  for(const blocked of [true,false]){
    const {s,p,q}=duel('coin',8,{teams:true})
    Object.assign(q,{x:2,z:-6.63})
    Object.assign(s.players[2],{x:-1,z:-6.63})
    Object.assign(s.players[3],{x:-15,z:12})
    if(blocked)Arena.boxes.push({x:1.5,z:-6.63,w:.2,d:3,h:4,y:2})
    try{
      run(s,1,{alt:true});run(s,13);assert.equal(s.coins.length,1)
      const blast=run(s,1,{fire:true}).find(e=>e.type==='boom')
      assert.equal(s.coins.length,0)
      assert.ok(blast.radius>5&&blast.weapon==='coin')
      assert.ok(blocked?q.hp===100:q.hp<32)
      assert.equal(s.players[2].hp,100);assert.equal(p.ammo,18)
    }finally{if(blocked)Arena.boxes.pop()}
  }
})
test('Dead Mint travels 18 metres, hangs in the sights, then blasts multiple opponents with a stronger radius',()=>{
  const s=Sim.create(3),[p,a,b]=s.players
  s.pickups=[]
  Object.assign(p,{x:-5,z:-15,yaw:0,pitch:0,weapon:'coin',ammo:10})
  Object.assign(a,{x:-3,z:3,hp:200})
  Object.assign(b,{x:-7,z:3,hp:200})
  run(s,1,{alt:true});run(s,28)
  assert.ok(s.coins[0].z>-7&&s.coins[0].z< -4)
  const clone=structuredClone(s)
  run(s,41);run(clone,41);assert.deepEqual(s,clone)
  const c=s.coins[0]
  assert.ok(Math.abs(c.z-3)<.01&&Math.abs(c.y-p.eye)<.1)
  assert.equal(c.vz,0)
  const e=run(s,1,{fire:true})
  assert.ok(e.some(e=>e.type==='boom'&&e.radius>7.9))
  assert.ok(a.hp<100&&b.hp<100&&p.hp===100)
  assert.ok(a.vx>10&&b.vx< -10)
})
test('holding the toss button keeps one coin in the air and leaves the trigger free to cash it in',()=>{
  for(const four of [false,true]){
    const {s,p}=duel('coin',10)
    if(four)Sim.grantGear(p,'arms')
    const toss=run(s,38,{alt:true})
    assert.equal(toss.filter(e=>e.type==='shoot').length,1)
    assert.equal(s.coins.length,1)
    const blast=run(s,1,{fire:true,alt:true})
    assert.ok(blast.some(e=>e.type==='boom'&&e.weapon==='coin'))
    assert.equal(s.coins.length,0)
    assert.equal(p.ammo,(four?80:20)-2)
    if(four)assert.deepEqual(p.hands.ammo,[19,19,20,20])
  }
})
test('a tossed coin stops before the target and expires harmlessly if left alone',()=>{
  const {s,q}=duel('coin',6)
  run(s,1,{alt:true});run(s,62)
  assert.ok(s.coins[0].z<q.z-.5&&s.coins[0].z>q.z-2)
  run(s,112)
  assert.equal(s.coins.length,0);assert.equal(q.hp,100)
})
test('balloons lift, pop harder at height and respect bubble shields',()=>{
  const {s,p,q}=duel('balloon')
  run(s,1,{fire:true});run(s,41)
  assert.ok(q.inflated&&q.y>1)
  run(s,1,{alt:true})
  assert.ok(!q.inflated&&q.vy<0&&q.hp<61);assert.equal(p.ammo,15)
  const b=duel('balloon');b.q.bubble=true
  run(b.s,1,{fire:true});assert.ok(!b.q.inflated&&b.q.hp===100)
})
test('the last balloon and pearl keep their free command until it is used or expires',()=>{
  const {s,p,q}=duel('balloon')
  p.ammo=1
  run(s,1,{fire:true});run(s,28)
  assert.equal(p.weapon,'balloon');assert.equal(p.ammo,0)
  run(s,1,{alt:true});assert.ok(!q.inflated&&q.vy<0)
  run(s,38);assert.equal(p.weapon,'fists')
  const b=duel('pearl',15);b.p.ammo=1
  run(b.s,1,{fire:true});run(b.s,10);run(b.s,1,{alt:true})
  assert.ok(b.p.z>-8);assert.equal(b.s.rockets.length,0)
  run(b.s,42);assert.equal(b.p.weapon,'fists')
})
test('the trident tip hooks harder, and a geyser launches and extinguishes',()=>{
  const near=duel('trident',2),far=duel('trident',4.5)
  for(const a of [near,far])run(a.s,12,{fire:true})
  assert.ok(far.q.hp<near.q.hp&&far.q.vz<0)
  const {s,q}=duel('trident')
  q.burn=1
  run(s,1,{alt:true});assert.ok(q.vy>14&&!q.burn)
})
test('a pearl can damage or carry its caster while still in flight',()=>{
  const {s,q}=duel('pearl')
  run(s,26,{fire:true});assert.equal(q.hp,44)
  const b=duel('pearl',12)
  run(b.s,1,{fire:true});run(b.s,10);const z=b.s.rockets[0].z
  run(b.s,1,{alt:true});assert.equal(b.p.z,z);assert.equal(b.p.ammo,9);assert.equal(b.s.rockets.length,0)
})
test('Petal Fan can launch once in the air, glide, then launch again after landing',()=>{
  const {s,p,q}=duel('fan',3)
  const events=run(s,66,{alt:true})
  assert.ok(events.filter(e=>e.type==='shoot').length===1&&p.vy>=-2.36&&p.fanned)
  assert.ok(q.hp<100)
  for(let i=0;i<50&&p.fanned;i++)run(s,1)
  assert.ok(p.ground&&p.fanFold>0)
  run(s,6);assert.ok(p.fanFold>0&&p.fanFold<.12)
  run(s,10);assert.ok(!p.fanFold)
  run(s,1,{alt:true});assert.ok(p.vy>10)
})
test('a returning star cuts each way once and refunds the hand that threw it',()=>{
  const {s,p,q}=duel('star')
  const e=run(s,115,{fire:false})
  assert.equal(e.filter(a=>a.type==='shoot').length,0)
  run(s,1,{fire:true});const hit=run(s,105)
  assert.equal(q.hp,14);assert.equal(hit.filter(a=>a.type==='hit').length,2)
  assert.equal(p.ammo,12)
  const b=duel('star',12);b.p.arms=9
  run(b.s,12,{fire:true});run(b.s,3);run(b.s,1,{alt:true})
  assert.equal(b.s.rockets.filter(r=>r.inbound).length,2)
  assert.deepEqual(b.p.hands.ammo,[11,11,12,12])
  run(b.s,20);assert.deepEqual(b.p.hands.ammo,[12,12,12,12])
})
test('a pan sends a stronger bullet back on a fresh guard than on a held block',()=>{
  function block(t){
    const {p,q,s}=duel('pistol')
    Object.assign(q,{weapon:'pan',ammo:-1})
    run(s,t,{},{alt:true})
    const e=run(s,1,{fire:true},{alt:true})
    assert.equal(q.hp,100)
    assert.ok(e.some(a=>a.weapon==='pan'&&a.reflected))
    return 100-p.hp
  }
  assert.ok(block(1)>block(22)*2)
})
test('honey guides the swarm, slows the victim and wears off',()=>{
  const {s,p,q}=duel('hive')
  run(s,1,{fire:true})
  assert.ok(q.honey>3&&q.keeper===p.id)
  run(s,22)
  run(s,1,{alt:true,yaw:.33})
  assert.equal(s.rockets.length,5);assert.equal(p.ammo,20)
  run(s,80)
  assert.ok(q.hp<50)
  run(s,140)
  assert.ok(!q.honey)
})
test('the drill bores through a stack and its rush agrees with input prediction',()=>{
  const {s,p}=duel('drill',9,{props:true})
  const b=Arena.maps[0].props.find(a=>a.kind==='crate')
  Object.assign(p,{x:b.x,z:b.z-2,yaw:0,pitch:-.28})
  run(s,12,{fire:true})
  assert.equal(s.integrity[b.slot],0)
  const a=duel('drill',6),predicted={...a.p}
  Sim.predict(predicted,{alt:true})
  run(a.s,1,{alt:true})
  assert.equal(a.p.vz,predicted.vz)
  run(a.s,25)
  assert.ok(a.q.hp<=33)
})
test('twin pistols alternate, fan six and never spend ammunition below zero',()=>{
  const {s,p}=duel('duo')
  run(s,1,{fire:true});assert.equal(p.leftGun,true)
  run(s,12);run(s,1,{fire:true});assert.equal(p.leftGun,false)
  run(s,12);const e=run(s,1,{alt:true,yaw:Math.PI})
  assert.equal(p.ammo,16)
  assert.equal(e.filter(a=>a.type==='trace').length,6)
  run(s,60);p.ammo=2
  assert.equal(run(s,1,{alt:true,yaw:Math.PI}).filter(a=>a.type==='trace').length,2)
  assert.equal(p.ammo,0)
})
test('lightning warns before striking, can be dodged and respects a solid wall',()=>{
  for(const mode of ['keep','dodge','wall']){
    const {s,q}=duel('rod')
    run(s,1,{fire:true})
    assert.equal(s.strikes.length,1);assert.equal(q.hp,100)
    if(mode==='dodge')q.z+=5
    if(mode==='wall'){
      q.z+=2;Arena.boxes.push({x:0,y:1.5,z:q.z-1,w:2,h:3,d:.18})
    }
    try{
      run(s,50)
      assert.equal(q.hp,mode==='keep'?26:100)
      assert.equal(s.strikes.length,0)
    }finally{if(mode==='wall')Arena.boxes.pop()}
  }
})
test('prism banks once for higher damage and splits into five rays',()=>{
  const {p,q,s}=duel('prism')
  Object.assign(p,{x:-3,z:-11,yaw:Math.PI/4})
  Object.assign(q,{x:2.98,z:-11})
  Arena.boxes.push({x:0,z:-7.92,w:4,h:4,y:2,d:.16})
  try{
    const e=run(s,1,{fire:true,yaw:p.yaw})
    assert.ok(e.some(a=>a.type==='hit'&&a.bounce&&a.damage>60))
    run(s,31)
    const fan=run(s,1,{alt:true})
    assert.equal(fan.filter(a=>a.type==='trace'&&!a.bounce).length,5)
  }finally{Arena.boxes.pop()}
})
test('primary and alternate volleys with Four Arms replay from a snapshot, including a moving target and grunts',()=>{
  for(const w of weapons)for(const alt of [true,false]){
    const {p,s}=duel(w,Sim.stats[w].blade?2.2:7,{grunts:true,props:true})
    p.arms=9
    run(s,1,{fire:!alt,alt})
    const copy=JSON.parse(JSON.stringify(s))
    for(const a of [s,copy])run(a,48,{fire:alt,alt:!alt},{strafe:.76})
    assert.deepEqual(s,copy,w)
    for(const obj of [...s.players,...s.grunts,...s.rockets,...s.coins||[],...s.strikes||[]]){
      assert.ok(Number.isFinite(obj.x+obj.y+obj.z),w)
    }
  }
})
