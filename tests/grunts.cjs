'use strict'
const assert=require('node:assert/strict')
const test=require('node:test')
const fs=require('node:fs'),path=require('node:path')
const src=['arena','sim','bots'].map(n=>fs.readFileSync(path.join(__dirname,'../src',n+'.js'),'utf8')).join('\n;\n')
const {Sim,Arena}=new Function(src+';return {Sim,Arena}')()
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)
function run(s,n,inputs=[]){
  const events=[]
  while(n--)events.push(...Sim.step(s,inputs))
  return events
}
function fixed(weapon='pistol',range=5){
  const s=Sim.create(3,{grunts:true}),p=s.players[0],g=s.grunts[0]
  s.pickups=[]
  s.grunts.length=1
  Object.assign(p,{x:0,z:-10,yaw:0,pitch:Math.atan2(g.eye-p.eye,range),weapon,hp:55,ammo:Sim.stats[weapon].ammo})
  Object.assign(g,{x:0,z:p.z+range,yaw:Math.PI})
  return {s,p,g}
}
test('each map alternates between safe healing sites and weak hostiles, with no change to weapon rolls',()=>{
  for(let map=0;map<Arena.maps.length;map++){
    for(const grunts of [true,false]){
      const opts={map,wild:true,seed:975,rotate:true}
      const s=Sim.create(4,{...opts,grunts})
      assert.equal(s.gruntsEnabled,grunts)
      assert.deepEqual(s.pickups,Sim.create(4,opts).pickups)
      assert.equal((grunts?s.packs:s.grunts).length,0)
      const sites=grunts?s.grunts:s.packs
      // Grunt dens fill each sector; medkits are rare.
      assert.ok(grunts?sites.length>=3:sites.length===2)
      for(const q of sites){
        assert.ok(Arena.maps[map].spawns.every(p=>dist(p,q)>=6))
        assert.ok([...s.pickups,...s.gear].every(a=>dist(a,q)>=2))
        assert.ok(Arena.maps[map].hazards.every(a=>dist(a,q)>a.r+1))
      }
      s.round++;Sim.reset(s)
      assert.equal((grunts?s.grunts:s.packs).length>=3,grunts)
    }
  }
})
test('health packs only heal wounded fighters, have cooldowns and cannot exceed full health',()=>{
  const s=Sim.create(2,{grunts:false}),p=s.players[0],pack=s.packs[0]
  Object.assign(p,{x:pack.x,y:pack.y,z:pack.z})
  run(s,1)
  assert.equal(pack.respawn,0)
  p.hp=55
  const first=run(s,1).find(e=>e.type==='heal')
  assert.equal(first.amount,25)
  assert.equal(first.source,'pack')
  assert.equal(p.hp,80)
  run(s,60)
  assert.equal(p.hp,80)
  pack.respawn=.01
  const second=run(s,1).find(e=>e.type==='heal')
  assert.equal(second.amount,20)
  assert.equal(p.hp,100)
})
test('hitscan, thrown, melee, area and spell kills grant exactly one heal without affecting PvP counts',()=>{
  for(const weapon of ['pistol','fists','sword','axe','knife','rocket','tome','gravity','disc']){
    const {s,p,g}=fixed(weapon,['sword','axe','fists'].includes(weapon)?1.6:6)
    // Thrown knives start wound. This checks the kill, not the windup.
    if(weapon==='knife')p.windup={t:Sim.stats.knife.windup-1/60,alt:false}
    const events=run(s,1,[{fire:true}]).concat(run(s,45))
    assert.equal(g.hp,0,weapon)
    assert.ok(events.some(e=>e.type==='gruntHit'&&e.target===4&&e.id===0),weapon)
    assert.ok(events.some(e=>e.type==='gruntDeath'&&e.target===4&&e.id===0),weapon)
    const heals=events.filter(e=>e.type==='heal')
    assert.equal(heals.length,1)
    assert.equal(heals[0].source,'grunt')
    assert.equal(p.hp,75)
    assert.equal(p.kills,0)
    assert.equal(p.score,0)
    assert.equal(s.phase,'live')
    assert.ok(!events.some(e=>e.type==='death'))
  }
})
test('swipes are telegraphed, can be dodged, never kill and cannot spend a shield',()=>{
  const {s,p,g}=fixed('pistol',1.5)
  g.cd=.01
  run(s,1);assert.ok(g.wind>0)
  run(s,36,[{strafe:1}])
  assert.equal(p.hp,55)
  Object.assign(p,{x:g.x,z:g.z-1.5,vx:0,vz:0,hp:3,bubble:true})
  g.cd=0
  run(s,90)
  assert.equal(p.hp,3)
  assert.ok(p.bubble)
  p.bubble=false
  run(s,240)
  assert.equal(p.hp,1)
  assert.equal(p.deaths,0)
  s.players[1].hp=s.players[2].hp=0
  run(s,1)
  assert.equal(s.phase,'end')
  assert.equal(s.winner,0)
})
test('a possessed grunt is steerable, never becomes a seat, and releases on second press, death and respawn',()=>{
  const {s,p,g}=fixed('pistol',5)
  const q=s.players[1]
  q.hp=0
  run(s,5,[{possess:true},{possess:true,forward:1,yaw:Math.PI}])
  assert.equal(g.owner,1)
  assert.equal(p.possessing,undefined)
  assert.equal(q.possessing,4)
  assert.ok(g.vz<-2)
  run(s,1);run(s,1,[{},{possess:true}])
  assert.equal(g.owner,undefined)
  assert.equal(q.possessing,undefined)
  run(s,1);run(s,1,[{},{possess:true}])
  assert.equal(q.possessing,4)
  run(s,1,[{fire:true}])
  assert.equal(g.hp,0)
  assert.equal(q.possessing,undefined)
  assert.equal(s.players.length,3)
  assert.equal(s.phase,'live')
  assert.ok(g.respawn>9)
  run(s,603)
  assert.equal(s.grunts[0].hp,25)
  assert.equal(s.grunts[0].owner,undefined)
})
test('grunts navigate around cover, sharing no player inputs or seats',()=>{
  const map=Arena.maps.findIndex(m=>m.name==='Last Train')
  const s=Sim.create(4,{grunts:true,map})
  const blocked=s.grunts.filter(g=>!s.players.some(p=>Sim.visible({...g,y:g.eye},{...p,y:p.eye})))
  assert.ok(blocked.length>0)
  const events=run(s,900)
  for(const g of blocked)assert.ok(events.some(e=>e.type==='gruntSwipe'&&e.grunt===g.id))
  assert.ok(s.players.every(p=>p.hp>0&&p.score===0&&p.kills===0))
  assert.ok(s.grunts.every(g=>g.weapon==='fists'&&g.hp===25))
})
test('grunt windup, possession, medkits and cooldown pads render finite geometry',()=>{
  const renderer=['render','models','wild'].map(n=>fs.readFileSync(path.join(__dirname,'../src',n+'.js'),'utf8')).join('\n;\n')
  function mesh(s,view){
    const g=new Function('Sim','state','view',`
      const {abs,PI,sin,cos}=Math,clock=1
      ${renderer}
      const g=new Graphics.Mesh()
      Wild.encounters(g,view,[])
      return g.packed()
    `)(Sim,s,view)
    assert.ok(g.length%30===0&&g.every(Number.isFinite))
    return g.length
  }
  const s=Sim.create(3,{grunts:true})
  s.grunts[0].owner=0;s.grunts[1].wind=.13;s.grunts[2].cd=2.1
  Object.assign(s.grunts[1],{honey:1,inflated:.8,balloons:2})
  const all=mesh(s,s.players[0])
  assert.ok(all>mesh(s,s.grunts[0]))
  const off=Sim.create(3,{grunts:false})
  const packs=mesh(off,off.players[0])
  off.packs[1].respawn=10
  assert.ok(packs>mesh(off,off.players[0]))
})
test('smaller grunts dodge high shots and the rendered head, chest and limbs receive the correct hit',()=>{
  for(const [zone,x,y] of [['miss',0,1.55],['head',0,1.15],['body',0,.86],
    ['arm',.275,.89],['leg',.14,.26],['arm',-.275,.89],['leg',-.14,.26]]){
    const {s,p,g}=fixed('sniper',6)
    p.x=x;p.aim=1;p.pitch=Math.atan2(y-p.eye,6)
    const hit=run(s,1,[{fire:true,aim:true}]).find(e=>e.type==='gruntHit')
    if(zone==='miss'){assert.ok(!hit);continue}
    assert.equal(hit?.zone,zone)
    assert.equal(g.death.zone,zone)
    assert.ok(g.death.at>0)
    if(x)assert.equal(g.death.side,-Math.sign(x))
  }
})
test('a grunt falls from its animated pose, releases struck limbs, and clears the body on respawn',()=>{
  const renderer=['render','models','ragdoll','wild'].map(n=>fs.readFileSync(path.join(__dirname,'../src',n+'.js'),'utf8')).join('\n;\n')
  const draw=new Function('Sim','Arena','state','fall','dt','breakup',`
    const {abs,PI,sin,cos}=Math,clock=1
    ${renderer}
    const g=new Graphics.Mesh()
    Wild.encounters(g,state.players[0],[],fall,dt,breakup)
    return g.packed()
  `)
  for(const [zone,free] of [['arm',2],['head',1],['leg',2],['body',0]]){
    const {s,g}=fixed()
    g.hp=0;g.wind=.15
    g.death={zone,side:-1,weapon:'sniper',impulse:{x:1,y:5,z:6},at:0}
    const fall=[],intact=[]
    draw(Sim,Arena,s,fall,0,true)
    draw(Sim,Arena,s,intact,0,false)
    const {body}=fall[g.id]
    assert.equal(body.points.filter(p=>p.free).length,free)
    assert.equal(intact[g.id].body.points.filter(p=>p.free).length,0)
    assert.equal(body.head.y,g.y+Sim.gruntPose(g).head[1]*Sim.gruntScale)
    const mesh=draw(Sim,Arena,s,fall,1.4,true)
    assert.ok(mesh.length>9000&&mesh.every(Number.isFinite))
    assert.ok(body.points.every(p=>p.y>=p.r-.002))
    g.hp=25;delete g.death
    draw(Sim,Arena,s,fall,.01,true)
    assert.ok(!fall[g.id])
  }
})

test('possessed claws respond immediately, alternate, and recover while running',()=>{
 const {s,p,g}=fixed('pistol',1.65)
 s.players[1].hp=0
 const cmd={possess:true,fire:true,yaw:Math.PI}
 run(s,1,[{},cmd])
 assert.equal(g.wind,Sim.claws.wind)
 assert.equal(g.swipeId,1)
 run(s,8,[{},cmd])
 assert.equal(p.hp,55)
 assert.ok(run(s,1,[{},cmd]).some(e=>e.type==='gruntSwipe'))
 assert.equal(p.hp,51)
 run(s,33,[{},cmd])
 assert.equal(g.swipeId,2)
 assert.ok(g.wind>0)
 const x=g.x
 run(s,7,[{},{...cmd,strafe:1}])
 assert.ok(Math.abs(g.x-x)>.1)
 assert.equal(Sim.gruntPose(g).limbs[0].hand[2]>Sim.gruntPose(g).limbs[1].hand[2],true)
})

test('each map colours live and fallen grunts, with consistent attack, possession and hit cues',()=>{
  const renderer=['render','models','ragdoll','wild'].map(n=>fs.readFileSync(path.join(__dirname,'../src',n+'.js'),'utf8')).join('\n;')
  const render=new Function('Sim','Arena',`
    const {abs,PI,sin,cos}=Math,clock=1
    let state
    ${renderer}
    return (s,flash=false)=>{
      state=s
      const mesh=new Graphics.Mesh(),blink=[]
      if(flash)blink[s.grunts[0].id]=2
      Wild.encounters(mesh,s.players[0],blink,[])
      return [Wild.gruntSkin(s.map),mesh.packed()]
    }
  `)(Sim,Arena)
  const names=new Set()
  for(const [map,m] of Arena.maps.entries()){
    const s=Sim.create(2,{map,grunts:true}),q=s.grunts[0]
    s.grunts=[q]
    function palette(flash=false){
      const [skin,data]=render(s,flash),colours=new Set()
      for(let i=6;i<data.length;i+=10)
        colours.add('#'+[0,1,2].map(k=>Math.round(255*data[i+k]).toString(16).padStart(2,'0')).join(''))
      return {skin,has:(...cs)=>cs.forEach(c=>assert.ok(colours.has(c),m.name+' '+c))}
    }
    const {skin,has}=palette()
    names.add(skin.hide+skin.shell)
    has(skin.hide,skin.shell,skin.bone,skin.hot)
    q.owner=0
    palette().has(skin.hide,skin.shell,'#67ffd5')
    q.wind=.1
    palette().has('#fff692','#67ffd5',skin.bone)
    palette(true).has('#fff5d5','#fffdf2',skin.bone)
    q.hp=0;q.death={zone:'body',impulse:{x:0,y:2,z:4},at:0}
    palette().has(skin.fallen.hide,skin.fallen.shell,skin.fallen.bone)
  }
  assert.equal(names.size,Arena.maps.length)
})

test('Classic rooms vary encounters independently from pellet spread using their roster seed',()=>{
 const mix=new Set()
 for(let botSeed=1;botSeed<=24;botSeed++){
   const opts={grunts:true,botSeed}
   const a=Sim.create(4,opts),b=Sim.create(4,opts)
   assert.deepEqual(a.grunts,b.grunts)
   assert.equal(a.seed,12345)
   mix.add(a.grunts.map(g=>g.kind).join())
 }
 assert.ok(mix.size>=4)
})
test('seeded dens are mostly grunts, occasionally Imps and rarely a single Gimp',()=>{
 const count={imp:0,gimp:0,grunt:0}
 for(let seed=1;seed<=320;seed++){
   const opts={grunts:true,map:seed%Arena.maps.length,seed}
   const {grunts}=Sim.create(2,opts)
   assert.deepEqual(grunts,Sim.create(2,opts).grunts)
   assert.ok(grunts.filter(g=>g.kind==='gimp').length<=1)
   for(const g of grunts)count[g.kind]++
 }
 assert.ok(count.grunt>count.imp*2&&count.imp>count.gimp*2&&count.gimp>24)
})
test('a flying Imp winds up, then fires a small, dodgeable, nonlethal projectile',()=>{
 for(const evade of [true,false]){
   const {s,p,g}=fixed('pistol',8)
   s.players.length=1;s.training=true;g.kind='imp'
   p.hp=4
   run(s,101)
   assert.ok(g.y>1&&g.wind>0)
   assert.ok(run(s,10).some(e=>e.type==='spit'))
   assert.equal(s.fireballs.length,1)
   const copy=JSON.parse(JSON.stringify(s)),input=[{strafe:evade?1:0}]
   const ev=run(s,70,input)
   assert.deepEqual(ev,run(copy,70,input))
   assert.equal(p.hp,evade?4:1)
   if(!evade)assert.ok(ev.some(e=>e.type==='gruntSwipe'&&e.fireball&&e.damage===3))
 }
})
test('Imp fireballs collide with cover, and pilots can fly up and back down under a ceiling',()=>{
 const {s,p,g}=fixed('pistol',6)
 s.players[1].hp=0;g.kind='imp'
 run(s,2,[{},{possess:true}])
 const cmd={jump:true,yaw:Math.PI,pitch:0}
 Arena.boxes.push({x:0,y:3,z:g.z,w:3,h:.4,d:3},{x:0,y:1.5,z:g.z-2,w:3,h:3,d:.25})
 try{
   run(s,60,[{},cmd])
   assert.ok(g.y>1&&g.y<=1.471)
   run(s,40,[{},{slide:true,yaw:Math.PI}])
   assert.ok(g.y<.15)
   const ev=run(s,36,[{},{fire:true,yaw:Math.PI}])
   assert.ok(ev.some(e=>e.type==='spit'))
   assert.ok(ev.some(e=>e.type==='cinder'))
   assert.equal(p.hp,55)
 }finally{Arena.boxes.splice(-2)}
})
test('cuffs interrupt held attacks, last exactly five seconds and allow escape without a free shot on swap',()=>{
 const {s,p,g}=fixed('knife',1.5)
 g.kind='gimp';g.cd=0
 p.backup='rocket';p.backupAmmo=3
 Sim.grantGear(p,'arms')
 run(s,22,[{fire:true}])
 assert.ok(p.windup?.ready)
 const e=run(s,9,[{fire:true}])
 assert.ok(e.some(a=>a.cuffed))
 assert.equal(p.cuffed,5);assert.ok(!p.windup)
 const z=p.z
 const predict=structuredClone(p)
 Sim.predict(predict,{fire:true})
 assert.ok(!predict.windup)
 const locked=run(s,299,[{forward:-.3,fire:true,alt:true,swap:true}])
 assert.ok(!locked.some(e=>['shoot','windup','uncuff'].includes(e.type)))
 assert.ok(p.z<z-.5)
 assert.equal(p.weapon,'rocket')
 const free=run(s,1,[{fire:true}])
 assert.ok(free.some(e=>e.type==='uncuff')&&free.some(e=>e.type==='shoot'))
 assert.ok(!p.cuffed&&g.cd>1)
})
test('a blocked swipe cannot cuff, and both ends of the whip grow a Gimp with collision and matching hit zones',()=>{
 const {s,p,g}=fixed('whip',1.5)
 Object.assign(g,{kind:'gimp',cd:0})
 p.bubble=true
 run(s,32)
 assert.ok(p.bubble&&!p.cuffed)
 Object.assign(g,{x:0,z:p.z+4,cd:10})
 run(s,1,[{alt:true}])
 assert.equal(g.swell,1.45)
 assert.equal(g.hp,25)
 const roof={x:0,z:p.z+2,w:6,d:6,h:.2,y:1.95}
 Arena.boxes.push(roof)
 try{
   run(s,40)
   assert.ok(g.scale>1&&g.scale*1.33<=1.85+.001)
 }finally{Arena.boxes.pop()}
 const hit=run(s,127,[{fire:true}])
 assert.ok(hit.some(e=>e.type==='swell'))
 assert.equal(g.hp,25)
 assert.equal(g.scale,2.35);assert.equal(g.eye,Sim.gruntScale*1.65*2.35)
 // Back off the enlarged torso so the ray reaches the face first.
 Object.assign(p,{x:0,z:-11,vx:0,vz:0})
 Object.assign(g,{x:0,z:-5,vx:0,vz:0,yaw:Math.PI,cd:1})
 Object.assign(p,{weapon:'sniper',ammo:1,cd:0,aim:1,swing:null,pitch:Math.atan2(g.eye-p.eye,g.z-p.z)})
 const kill=run(s,1,[{fire:true,aim:true}]).find(e=>e.type==='gruntDeath')
 assert.equal(kill?.kind,'gimp')
 assert.equal(kill?.zone,'head')
})
