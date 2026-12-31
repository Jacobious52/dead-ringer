// Match tweaks from the Mutators panel: each one changes the shared
// simulation, rides on the fighter so prediction agrees, and a standard
// match carries no tweak state at all.
const assert=require('node:assert/strict'),test=require('node:test')
const {load}=require('./support/load.cjs')
const {Sim,Arena}=load(['arena','sim'])
const snapshot=p=>JSON.parse(JSON.stringify(p))
// Step one fighter on Bell Foundry while a JSON copy replays the same inputs.
function run(tweaks,start,cmd,n,each=()=>{}){
  const s=Sim.create(1,{tweaks}),p=s.players[0]
  s.pickups=[]
  Object.assign(p,start)
  const local=snapshot(p)
  for(let i=0;i<n;i++){
    const input=cmd(i)
    Sim.step(s,[input]);Sim.predict(local,input)
    for(const k of ['x','y','z','vx','vy','vz','wall','stamina'])assert.equal(local[k],p[k],k+' tick '+i)
    each(p,i)
  }
  return p
}
const open={x:0,z:-4,yaw:Math.PI}
test('tweaks keep only known values that differ from the default',()=>{
  assert.deepEqual(Sim.tweakChoice({speed:'fast',gravity:'normal',wallrun:'off',jump:'huge',damage:'__proto__',grunts:'more'}),{speed:'fast',wallrun:'off'})
  assert.deepEqual(Sim.tweakChoice(k=>({gravity:'low'})[k]??null),{gravity:'low'})
  const s=Sim.create(2,{tweaks:{speed:'normal'}})
  assert.equal(s.tweaks,undefined)
  for(const k of ['pace','weight','noWallRun','endless','harm','knock','headsOnly','gore','ff','regen'])assert.equal(s.players[0][k],undefined,k)
  const t=Sim.create(2,{tweaks:{speed:'slow',regen:'fast',friendly:'full'}})
  assert.deepEqual(t.tweaks,{speed:'slow',friendly:'full',regen:'fast'})
  // Friendly fire is only stamped in Teams.
  assert.ok(t.players.every(p=>p.pace===.75&&p.regen&&p.ff===undefined))
  assert.ok(Sim.create(4,{teams:true,tweaks:{friendly:'reduced'}}).players.every(p=>p.ff===.35))
})
test('gravity sets jump height from floating to crushing, and no gravity still lands',()=>{
  const peaks=['none','low','normal','high','crushing'].map(gravity=>{
    let peak=0,landed=-1
    run({gravity},open,i=>({jump:i===0}),900,(p,i)=>{peak=Math.max(peak,p.y);if(i>10&&p.ground&&landed<0)landed=i})
    assert.ok(landed>0,gravity+' lands')
    return peak
  })
  for(let i=1;i<peaks.length;i++)assert.ok(peaks[i]<peaks[i-1],'peak '+peaks)
  assert.ok(peaks[0]<12,'a weightless jump stays in the arena')
  assert.ok(peaks[4]>.5,'crushing still leaves the ground')
})
test('move speed scales running pace',()=>{
  const reach=speed=>{const p=run({speed},open,()=>({forward:1}),40);return Math.hypot(p.x-open.x,p.z-open.z)}
  const [slow,normal,fast]=['slow','normal','fast'].map(reach)
  assert.ok(Math.abs(slow/normal-.75)<.05&&Math.abs(fast/normal-1.3)<.05,[slow,normal,fast].join())
})
test('wall running off keeps fighters off the wall',()=>{
  const start={x:17.45,y:3,z:-7,yaw:0,vz:9,vy:4,ground:false,airTime:.3}
  const ticks=wallrun=>{let n=0;run({wallrun},start,()=>({forward:1}),60,p=>{if(p.wall)n++});return n}
  assert.ok(ticks('on')>10)
  assert.equal(ticks('off'),0)
})
test('endless stamina never drains the bar',()=>{
  const p=run({stamina:'endless'},open,()=>({forward:1,sprint:true}),60)
  assert.equal(p.stamina,1)
  assert.ok(run({},open,()=>({forward:1,sprint:true}),60).stamina<.9)
})
test('damage scales every hit',()=>{
  const hit=damage=>{
    const s=Sim.create(2,{tweaks:{damage}});s.pickups=[]
    Object.assign(s.players[0],{x:0,z:-3,yaw:0,weapon:'pistol',ammo:Sim.stats.pistol.ammo,pitch:Math.atan2(1.2-1.55,6)})
    Object.assign(s.players[1],{x:0,z:3,yaw:Math.PI,weapon:'fists'})
    return Sim.step(s,[{fire:true,pitch:s.players[0].pitch},{}]).find(e=>e.type==='hit').damage
  }
  const [low,normal,high,brutal]=['low','normal','high','brutal'].map(hit)
  assert.equal(low,Math.round(normal*.6));assert.equal(high,Math.round(normal*1.5));assert.equal(brutal,Math.round(normal*3))
})
test('grunt count sets the dens, doubles them when overwhelming and grunts share gravity',()=>{
  for(let map=0;map<Arena.maps.length;map++){
    const count=grunts=>Sim.create(4,{map,grunts,tweaks:{gravity:'low'}})
    const none=count('none'),less=count('less'),normal=count('normal'),more=count('more'),many=count('overwhelming')
    assert.ok(!none.gruntsEnabled&&!none.grunts.length&&none.packs.length===2)
    assert.equal(less.grunts.length,2,'map '+map)
    assert.ok(normal.grunts.length>less.grunts.length&&more.grunts.length>=normal.grunts.length,'map '+map)
    assert.ok(many.grunts.length>more.grunts.length,'map '+map)
    assert.ok(many.grunts.every((g,i)=>g.id===4+i&&g.hp&&g.weight===.45))
    // Every grunt stands clear of the others.
    for(const g of many.grunts)assert.ok(many.grunts.every(q=>q===g||Math.hypot(q.x-g.x,q.z-g.z)>1.7),'map '+map)
    assert.equal(Sim.gruntValue(many),'overwhelming');assert.equal(Sim.gruntValue(normal),'normal');assert.equal(Sim.gruntValue(none),'none')
  }
  // Older clients send on and off.
  assert.equal(Sim.create(2,{grunts:'on'}).gruntsEnabled,true)
  assert.equal(Sim.create(2,{grunts:'off'}).gruntsEnabled,false)
})

// One pistol shot from seat 0 at seat 1 across open floor, at the given height.
function shot(opts,y=1.2,events){
  const s=Sim.create(opts.teams?4:2,opts);s.pickups=[]
  const [a,b]=s.players
  Object.assign(a,{x:0,z:-3,yaw:0,weapon:'pistol',ammo:Sim.stats.pistol.ammo,pitch:Math.atan2(y-1.55,6)})
  Object.assign(b,{x:0,z:3,yaw:Math.PI,weapon:'fists'})
  if(opts.teams){b.team=a.team;for(const p of s.players.slice(2))Object.assign(p,{x:10,z:10})}
  const out=Sim.step(s,[{fire:true,pitch:a.pitch},{}])
  events?.push(...out)
  return {s,a,b,hit:out.find(e=>e.type==='hit')}
}
test('headshots only ignores body hits but not head hits or hazards',()=>{
  assert.equal(shot({tweaks:{headshots:'on'}}).hit,undefined)
  assert.equal(shot({tweaks:{headshots:'on'}}).b.hp,100)
  const head=shot({tweaks:{headshots:'on'}},1.61)
  assert.equal(head.hit.zone,'head');assert.ok(head.b.hp<100)
})
test('friendly fire lets teammates hurt each other at the chosen share',()=>{
  assert.equal(shot({teams:true}).hit,undefined)
  const full=shot({teams:true,tweaks:{friendly:'full'}}).hit.damage
  const reduced=shot({teams:true,tweaks:{friendly:'reduced'}}).hit
  assert.equal(reduced.damage,Math.max(1,Math.round(full*.35)))
  assert.ok(reduced.friendly)
  // A teamkill never counts as a kill.
  const {s,a,b}=shot({teams:true,tweaks:{friendly:'full'}})
  b.hp=1;Sim.step(s,[{},{}])
  for(let i=0;i<60&&b.hp;i++)Sim.step(s,[{fire:i%20===0,pitch:a.pitch},{}])
  assert.equal(b.hp,0);assert.equal(a.kills,0)
})
test('knockback scales the push from a hit',()=>{
  const push=knockback=>{const {b}=shot({tweaks:{knockback}});return Math.hypot(b.vx,b.vz)}
  const [light,normal,heavy]=['light','normal','heavy'].map(push)
  assert.ok(normal>0&&Math.abs(light/normal-.5)<.01&&Math.abs(heavy/normal-2)<.01)
})
test('gory deaths mark the body to burst apart and set off a blast',()=>{
  const events=[]
  const {s,a,b}=shot({tweaks:{deaths:'gory'}},1.61,events)
  b.hp=1
  for(let i=0;i<60&&b.hp;i++)events.push(...Sim.step(s,[{fire:i%20===0,pitch:a.pitch},{}]))
  assert.ok(b.death.gib)
  assert.ok(events.some(e=>e.type==='death'&&e.gib))
  assert.ok(events.some(e=>e.type==='boom'))
})
test('health regen heals in whole points after a spell unhurt and pauses on damage',()=>{
  const {s,b}=shot({tweaks:{regen:'fast'}})
  const hp=b.hp
  for(let i=0;i<120;i++)Sim.step(s,[{},{}])
  assert.equal(b.hp,hp)
  for(let i=0;i<60;i++)Sim.step(s,[{},{}])
  assert.ok(b.hp>hp&&Number.isInteger(b.hp))
  for(let i=0;i<60*20;i++)Sim.step(s,[{},{}])
  assert.equal(b.hp,100)
  const none=shot({})
  for(let i=0;i<600;i++)Sim.step(none.s,[{},{}])
  assert.equal(none.b.hp,100-none.hit.damage)
})
test('headshots only still lets blasts through at a fraction',()=>{
  const blast=on=>{
    const s=Sim.create(4,{tweaks:{headshots:on}});s.pickups=[]
    const [a,b,c,d]=s.players
    Object.assign(a,{x:0,z:-9,yaw:0,weapon:'rocket',ammo:6})
    Object.assign(b,{x:0,z:-2});Object.assign(c,{x:1.4,z:-2});Object.assign(d,{x:14,z:14})
    for(let i=0;i<18;i++)Sim.step(s,[{fire:true}])
    return [100-b.hp,100-c.hp]
  }
  const [direct,splash]=blast('off'),[headDirect,headSplash]=blast('on')
  assert.ok(direct>0&&splash>0)
  // A direct rocket kills outright normally, so compare the splash exactly
  // and check the direct hit now lands as a survivable blast.
  assert.ok(Math.abs(headSplash-splash*.35)<=1,[splash,headSplash].join())
  assert.ok(direct===100&&headDirect>headSplash&&headDirect<60,headDirect)
  // A body shot from a gun still deals nothing.
  assert.equal(shot({tweaks:{headshots:'on'}}).b.hp,100)
})
test('rules compose: perks outlast pickups, grunts share Moonwalk, gory skips Last laugh',()=>{
  // A drafted perk is permanent. Walking over the same timed gear keeps it.
  for(const k of ['air','leash','mirror']){
    const p={}
    Sim.grantGear(p,k,p,true);Sim.grantGear(p,k)
    assert.equal(p[k],true,k)
  }
  const s=Sim.create(2,{grunts:true,extras:'mutations'})
  s.mutationBag=['moon'];delete s.mutation;s.mutationRound=0;Sim.reset(s,false)
  assert.equal(s.mutation,'moon')
  assert.ok(s.grunts.length&&s.grunts.every(g=>g.mutation==='moon'))
  const gory=Sim.create(2,{extras:'mutations',tweaks:{deaths:'gory'}})
  assert.ok(gory.mutation&&!gory.mutationBag.includes('volatile')&&gory.mutation!=='volatile')
})
