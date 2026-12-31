const test=require('node:test'),assert=require('node:assert/strict')
const {load}=require('./support/load.cjs')
const {Sim}=load(['arena','sim'])
function draft(s){
 s.phase='end';s.time=0
 Sim.step(s,[])
 assert.equal(s.phase,'draft')
}
test('one choice per seat, timeout, no duplicates, full decks and rematch',()=>{
 const s=Sim.create(4,{extras:'chaos',shuffle:true,seed:8})
 const n=Object.keys(Sim.perks).length
 for(let i=0;i<n;i++){
   draft(s)
   const stop=s.stop
   const opts=s.offers[0]
   assert.equal(new Set(opts).size,Math.min(3,n-i))
   assert.ok(opts.every(k=>!s.builds[0].includes(k)))
   assert.equal(Sim.choose(s,0,3),false)
   assert.equal(Sim.choose(s,0,'0'),false)
   assert.equal(Sim.choose(s,0,opts.length-1),true)
   assert.equal(Sim.choose(s,0,0),false)
   assert.equal(s.stop,stop)
   const fallback=s.offers[1][0]
   for(let j=0;j<482&&s.phase==='draft';j++)Sim.step(s,[{},{},{autoDraft:true},{autoDraft:true}])
   assert.equal(s.round,i+2)
   assert.equal(s.phase,'countdown')
   assert.equal(s.builds[0][i],opts.at(-1))
   assert.equal(s.builds[1][i],fallback)
   assert.equal(s.offers,undefined)
 }
 assert.equal(s.players[0].armor,40)
 assert.ok(s.players[0].jet&&s.players[0].recall&&s.players[0].bubble)
 s.phase='end';s.time=0;Sim.step(s,[])
 assert.equal(s.phase,'countdown')
 const rematch=Sim.create(4,{extras:'chaos',resume:s,shuffle:true})
 assert.deepEqual(rematch.builds,[[],[],[],[]])
 assert.ok(!rematch.players[0].armor)
})
test('all locked choices start early, absent seats do not stall, solo and standard skip drafting',()=>{
 const s=Sim.create(4,{extras:'draft'})
 s.players[3].absent=true
 draft(s)
 assert.equal(Sim.choose(s,3,1),false)
 for(let i=0;i<33&&s.phase==='draft';i++)Sim.step(s,s.players.map(()=>({autoDraft:true})))
 assert.equal(s.phase,'countdown');assert.deepEqual(s.builds.map(x=>x.length),[1,1,1,0])
 for(const opts of [{},{extras:'bad'},{extras:'mutations'},{solo:true,extras:'chaos'}]){
   const q=Sim.create(opts.solo?1:2,opts)
   q.phase='end';q.time=0;Sim.step(q,[])
   // Solo exploration respawns straight into play. Matches count down first.
   assert.equal(q.phase,opts.solo?'live':'countdown')
   assert.equal(q.builds,undefined)
 }
})
test('party mode never repeats last round, skips Pinball without guns, and a reconnect reset keeps the deal',()=>{
 for(const loot of ['classic','wild','melee','magic']){
   const a=Sim.create(2,{extras:'party',loot,seed:111})
   const b=Sim.create(2,{loot,seed:111})
   for(let i=0;i<12;i++){
     assert.deepEqual(a.pickups,b.pickups)
     const deal=a.partyRound
     Sim.reset(a,false)
     assert.deepEqual(a.partyRound,deal)
     Sim.reset(b,false)
     a.round++;b.round++;Sim.reset(a);Sim.reset(b)
     for(const k of Object.keys(a.partyRound))assert.ok(!(k in deal),loot+' dealt '+k+' twice running')
     if(['magic','melee'].includes(loot))assert.ok(!('pinball' in a.partyRound))
   }
 }
 // The old name for party mode still opens one.
 assert.equal(Sim.create(2,{extras:'mutations'}).extras,'party')
 assert.ok(Sim.create(2,{extras:'chaos'}).party)
 assert.ok(!Sim.create(2,{extras:'draft'}).party)
})
function duel(tweaks){
 const s=Sim.create(2,{extras:'draft',tweaks}),[p,q]=s.players
 Object.assign(p,{x:0,z:-10,yaw:0,weapon:'pistol',ammo:18,hp:50})
 Object.assign(q,{x:0,z:-4,yaw:Math.PI})
 s.pickups=[]
 return {s,p,q}
}
test('double jump is edge triggered, blood pact heals from hostile HP damage, ward prevents it',()=>{
 const {s,p,q}=duel()
 p.air=p.siphon=true
 q.bubble=true;Sim.step(s,[{fire:true}])
 assert.equal(p.hp,50)
 p.cd=0;Sim.step(s,[{fire:true,jump:true}])
 assert.equal(p.hp,57)
 for(let i=0;i<17;i++)Sim.step(s,[{jump:true}])
 assert.ok(!p.airUsed)
 Sim.step(s,[]);Sim.step(s,[{jump:true}])
 assert.ok(p.airUsed&&p.vy>10)
 Sim.step(s,[]);Sim.step(s,[{jump:true}])
 assert.ok(p.vy<10)
})
test('big heads widen the head and pinball rounds rebound',()=>{
 function hit(tweaks){
   const {s,q}=duel(tweaks);q.x=.34
   return Sim.step(s,[{fire:true}]).some(e=>e.zone==='head')
 }
 assert.ok(hit({heads:'on'})&&!hit())
 const {s,p}=duel({pinball:'on'});p.yaw=Math.PI
 assert.ok(Sim.step(s,[{fire:true}]).some(e=>e.bounce))
})

test('unused human-only seats cannot reopen the draft after all active builds are full',()=>{
 const s=Sim.create(4,{extras:'draft'})
 for(const id of [0,1])s.builds[id]=Object.keys(Sim.perks)
 for(const id of [2,3])s.players[id].absent=true
 s.phase='end';s.time=0
 Sim.step(s,[])
 assert.equal(s.phase,'countdown')
 assert.equal(s.round,2)
})
test('round time options set the clock, and unlimited never times out',()=>{
 assert.equal(Sim.create(2).limit,90)
 assert.equal(Sim.create(2,{time:'bogus'}).limit,90)
 for(const [value,limit] of [['60',60],[90,90],['180',180],['unlimited',0],['300',90]]){
   const s=Sim.create(2,{time:value})
   assert.equal(s.limit,limit)
   assert.equal(Sim.timeValue(s),limit?String(limit):'unlimited')
   Sim.countdown(s)
   while(s.phase==='countdown')Sim.step(s,[])
   assert.equal(s.phase,'live')
   assert.equal(s.time,limit)
   assert.ok(Sim.roundAge(s)<1e-9)
 }
 const timed=Sim.create(2,{time:60})
 timed.time=1/120;Sim.step(timed,[])
 assert.equal(timed.phase,'end')
 assert.equal(timed.outcome,'time')
 const open=Sim.create(2,{time:'unlimited'})
 for(let i=0;i<60*200;i++)Sim.step(open,[])
 assert.equal(open.phase,'live')
 assert.ok(Math.abs(open.time-200)<1e-6)
 assert.ok(Math.abs(Sim.roundAge(open)-200)<1e-6)
 open.players[1].hp=0;Sim.step(open,[])
 assert.equal(open.phase,'end')
 assert.equal(open.outcome,'last')
 assert.equal(open.winner,0)
 open.time=0;Sim.step(open,[])
 assert.equal(open.phase,'countdown')
 assert.equal(open.limit,0)
})
