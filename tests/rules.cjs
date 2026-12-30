const {readFileSync}=require('node:fs'),{join}=require('node:path')
const test=require('node:test'),assert=require('node:assert/strict')
const {Sim}=new Function(['arena','sim'].map(f=>readFileSync(join(__dirname,'..','src',f+'.js'),'utf8')).join('\n')+'\nreturn {Sim}')()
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
test('mutation bag rotates without repeats and a reconnect reset does not reroll',()=>{
 for(const loot of ['classic','wild','melee','magic']){
   const a=Sim.create(2,{extras:'mutations',loot,seed:111})
   const b=Sim.create(2,{loot,seed:111})
   const seen=new Set()
   for(let i=0;i<12;i++){
     assert.deepEqual(a.pickups,b.pickups)
     const key=a.mutation
     assert.ok(Sim.mutations[key])
     assert.equal(a.players[1].mutation,key)
     Sim.reset(a,false)
     assert.equal(a.mutation,key)
     Sim.reset(b,false)
     seen.add(key)
     a.round++;b.round++;Sim.reset(a);Sim.reset(b)
     assert.notEqual(a.mutation,key)
   }
   assert.equal(seen.size,['magic','melee'].includes(loot)?5:6)
 }
})
function duel(key){
 const s=Sim.create(2,{extras:'draft'}),[p,q]=s.players
 Object.assign(p,{x:0,z:-10,yaw:0,weapon:'pistol',ammo:18,hp:50,mutation:key})
 Object.assign(q,{x:0,z:-4,yaw:Math.PI,mutation:key})
 s.pickups=[];s.mutation=key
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
test('mutations change hit volume, rebounds, fall speed, sprint, blast chains and kick',()=>{
 function hit(key){
   const {s,q}=duel(key);q.x=.34
   return Sim.step(s,[{fire:true}]).some(e=>e.zone==='head')
 }
 assert.ok(hit('heads')&&!hit())
 for(const key of ['pinball','volatile']){
   const {s,p,q}=duel(key)
   if(key==='pinball')p.yaw=Math.PI
   else {q.hp=1;q.z=-8}
   const ev=Sim.step(s,[{fire:true}])
   if(key==='pinball')assert.ok(ev.some(e=>e.bounce))
   else assert.ok(ev.some(e=>e.type==='boom')&&p.hp<50)
 }
 function velocity(key,input){
   const {s,p}=duel(key)
   if(input.fire){p.weapon='elephant';p.ammo=2}
   for(let i=0;i<(input.sprint?20:1);i++)Sim.step(s,[input])
   return p
 }
 assert.ok(velocity('moon',{jump:true}).vy>velocity(null,{jump:true}).vy)
 const fast=velocity('haste',{sprint:true,forward:1})
 assert.equal(fast.stamina,1);assert.ok(fast.vz>13)
 assert.ok(Math.abs(velocity('rubber',{fire:true}).vz)>Math.abs(velocity(null,{fire:true}).vz))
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
