const {readFileSync}=require('node:fs'),{join}=require('node:path')
const test=require('node:test'),assert=require('node:assert/strict')
const {Sim,Bots,Arena}=new Function(['arena','sim','bots'].map(k=>readFileSync(join(__dirname,'../src/'+k+'.js'),'utf8')).join('\n;\n')+';return {Sim,Bots,Arena}')()
function duel(weapon,distance=6,mod=''){
 const s=Sim.create(2);s.pickups=[]
 Object.assign(s.players[0],{x:0,z:-11,yaw:0,pitch:0,weapon,ammo:Sim.stats[weapon].ammo,mod})
 Object.assign(s.players[1],{x:0,z:-11+distance,yaw:Math.PI})
 return s
}
function run(s,n,cmd={}){
 const events=[]
 while(n--)events.push(...Sim.step(s,[cmd]))
 return events
}
test('Fusebow sticks to moving targets for three quarters of a second, then blasts',()=>{
 const s=duel('crossbow'),q=s.players[1]
 run(s,1,{fire:true,pitch:-.08})
 run(s,15)
 assert.ok(q.hp<100&&q.hp>0)
 assert.equal(s.fields[0].target,q.id)
 q.x+=2;run(s,1);assert.equal(s.fields[0].x,q.x)
 assert.ok(run(s,40).some(e=>e.type==='boom'&&e.weapon==='crossbow'))
 assert.equal(s.fields.length,0)
})
test('minigun pre-spin is free and unlocks immediate sustained fire',()=>{
 const s=duel('minigun'),p=s.players[0]
 assert.equal(run(s,27,{alt:true}).length,0)
 assert.equal(p.spin,1)
 assert.equal(p.ammo,144)
 run(s,7,{fire:true});assert.equal(p.ammo,141)
})
test('elephant punch-through fires a second trace, boots the shooter, hits two targets',()=>{
 const s=duel('elephant',4),[p,q]=s.players
 s.players.push({...q,z:-3,id:2})
 assert.equal(run(s,1,{fire:true,pitch:-.053}).filter(e=>e.type==='trace').length,2)
 assert.ok(p.vz<-16&&q.hp<100&&s.players[2].hp<100)
})
test('Chaos Wand converts incoming missile into a tracking wisp owned by its new caster',()=>{
 const s=duel('wand')
 s.rockets.push({x:0,y:1.1,z:-7,id:1,life:2,vx:0,vy:0,vz:-30})
 run(s,1,{alt:true})
 const missile=s.rockets[0]
 assert.ok(missile.returned&&missile.id===0&&missile.weapon==='tome'&&missile.vz>0)
})
test('blower redirects a rocket, moves a fire zone and can inhale a target',()=>{
 const s=duel('blower')
 s.fields.push({x:0,y:.06,z:-8,id:1,weapon:'flask',radius:1,life:3})
 s.rockets.push({x:0,y:1.1,z:-7,id:1,life:2,vx:0,vy:0,vz:-30})
 run(s,1,{fire:true})
 assert.ok(s.rockets[0].vz>0&&s.fields[0].z>-8)
 const other=duel('blower');run(other,1,{alt:true});assert.ok(other.players[1].vz<0)
})
test('swap scroll exchanges player locations without turning cameras',()=>{
 const s=duel('scroll'),[p,q]=s.players
 run(s,1,{fire:true})
 assert.equal(q.z,-11);assert.equal(p.z,-5)
 assert.equal(q.yaw,Math.PI);assert.equal(p.yaw,0)
})
test('Winter Staff shatters frozen targets and Microwave cashes out accumulated heat',()=>{
 const s=duel('staff'),q=s.players[1]
 run(s,1,{fire:true});assert.ok(q.frost>0)
 run(s,40);run(s,1,{alt:true});assert.equal(q.hp,0)
 const h=duel('microwave'),v=h.players[1]
 run(h,26,{fire:true});assert.equal(v.cooked,4)
 run(h,8);const before=v.hp;run(h,1,{alt:true});assert.ok(before-v.hp>=42)
})
test('hammer reaches outside melee, fish hurls sideways, flail rewards the sweet spot',()=>{
 const hammer=duel('hammer');run(hammer,20,{fire:true})
 assert.ok(hammer.players[1].hp<100&&hammer.players[1].vy>4)
 const fish=duel('fish',2);run(fish,14,{fire:true})
 assert.ok(Math.abs(fish.players[1].vx)>6)
 const near=duel('flail',2);run(near,26,{fire:true})
 const far=duel('flail',4.3);run(far,26,{fire:true})
 assert.ok(far.players[1].hp<near.players[1].hp&&near.players[1].hp<100)
})
test('arc blade strikes distant targets and Soul Eater gains reach-independent damage when wounded',()=>{
 const lightning=duel('sword',8,'storm')
 const events=run(lightning,15,{fire:true})
 assert.equal(events.filter(e=>e.type==='magic'&&e.mod==='storm').length,5)
 assert.ok(lightning.players[1].hp<100)
 const blood=duel('sword',2,'blood')
 blood.players[0].hp=10;run(blood,20,{fire:true})
 assert.ok(blood.players[0].hp>35&&blood.players[1].hp<39)
})
test('Phase Dagger stabs faster and lighter than the Bellblade with less reach, and still lunges in',()=>{
 const sword=duel('sword',2),dagger=duel('sword',2,'blink')
 run(sword,1,{fire:true});run(dagger,1,{fire:true})
 const [a,b]=[sword.players[0].swing,dagger.players[0].swing]
 assert.ok(b.reach<Sim.stats.sword.range&&b.total<a.total&&b.windup<a.windup)
 run(sword,39);run(dagger,39)
 assert.equal(sword.players[1].hp,100-Sim.stats.sword.damage)
 assert.ok(dagger.players[1].hp>sword.players[1].hp&&dagger.players[1].hp<100)
 const far=duel('sword',6,'blink');run(far,1,{fire:true});run(far,39)
 assert.ok(far.players[1].hp<100)
 assert.equal(Sim.modInfo.blink.name,'Phase Dagger')
})
test('all new weapons can be used by a bot against a rival and changes remain JSON-safe',()=>{
 for(const key of ['coin','balloon','trident','pearl','fan','star','pan','hive','drill','duo','rod','prism','fish','hammer','flail','crossbow','elephant','minigun','microwave','blower','staff','wand','scroll','bloom']){
   const s=duel(key,Sim.stats[key].blade?2:7),brain=Bots.create(),p=s.players[0]
   p.backup='pistol';p.backupAmmo=8
   for(let i=0;i<24;i++)Sim.step(s,[Bots.think(brain,s,0)])
   const packet=JSON.parse(JSON.stringify(s))
   assert.ok(packet.players.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)))
 }
})

test('Abracadabra commits once, kills through wards, then crumbles and draws the reserve',()=>{
 const s=duel('bloom'),[p,q]=s.players
 Object.assign(p,{backup:'pistol',backupAmmo:7,backupMod:'arc',dynamo:true})
 Object.assign(q,{hp:180,armor:80,shield:90,bubble:true,recall:{x:1,y:0,z:1}})
 const start=run(s,1,{fire:true})
 assert.equal(start.filter(e=>e.type==='gather').length,1)
 assert.equal(p.ammo,0)
 s.pickups.push({type:'rifle',ammo:20,x:p.x,y:p.y,z:p.z})
 run(s,89,{use:true,swap:true})
 assert.equal(q.hp,180)
 assert.equal(p.weapon,'bloom')
 const release=Sim.step(s,[{},{gear:true}])
 assert.equal(release.filter(e=>e.type==='shoot').length,1)
 assert.equal(q.hp,0)
 assert.equal(q.death.weapon,'bloom')
 assert.equal(p.kills,1)
 assert.ok(p.bloom.at)
 run(s,71)
 assert.ok(p.bloom.at)
 assert.ok(run(s,1).some(e=>e.type==='crumble'))
 assert.equal(p.bloom.at,undefined)
 run(s,36)
 assert.equal(p.bloom,undefined)
 assert.deepEqual([p.weapon,p.ammo,p.mod],['pistol',7,'arc'])
})
test('Abracadabra defeats a raised sword guard and armour',()=>{
 const s=duel('bloom'),[,q]=s.players
 Object.assign(q,{weapon:'sword',ammo:-1,armor:80})
 run(s,89,{fire:true})
 Sim.step(s,[{},{alt:true}])
 assert.ok(q.guard)
 Sim.step(s,[{},{alt:true}])
 assert.equal(q.hp,0)
})
test('Abracadabra anchors to the near face of solid cover and spares the player behind it',()=>{
 const s=duel('bloom'),[p,q]=s.players
 Object.assign(q,{weapon:'sword',ammo:-1})
 const wall={x:0,y:2,z:-8,w:4,h:4,d:1}
 Arena.boxes.push(wall)
 try{
   run(s,90,{fire:true})
   assert.ok(Sim.mapRay({x:0,y:1.55,z:-11},0,0,6))
   Sim.step(s,[{},{alt:true}])
   assert.equal(q.hp,100)
   assert.equal(p.bloom.at.z,wall.z-wall.d/2)
 }finally{Arena.boxes.pop()}
})
test('a miss pins to cover, ignores teammates and cannot be steered onto an enemy',()=>{
 const s=duel('bloom'),[p,q]=s.players
 p.team=0;q.team=0
 run(s,91,{fire:true})
 assert.equal(q.hp,100)
 const impact={...p.bloom.at}
 q.team=1
 run(s,5,{yaw:Math.PI/2})
 run(s,1,{yaw:0})
 assert.equal(q.hp,100)
 assert.deepEqual(p.bloom.at,impact)
})
test('a missed cast cannot be swapped away and expires even if the trigger is held',()=>{
 const s=duel('bloom'),[p,q]=s.players
 const ev=run(s,271,{fire:true,yaw:Math.PI})
 assert.equal(q.hp,100)
 assert.equal(ev.filter(e=>e.type==='shoot'&&e.weapon==='bloom').length,1)
 assert.equal(p.weapon,'fists')
 assert.equal(p.bloom,undefined)
})
test('only selected high pads have one wand and its 60 second restock waits for release',()=>{
 const maps=[]
 for(let map=0;map<Arena.maps.length;map++){
   const s=Sim.create(2,{map,loot:'wild'})
   const rods=s.pickups.filter(q=>q.type==='bloom')
   if(!rods.length)continue
   assert.equal(rods.length,1)
   assert.ok(rods[0].y>=7&&s.pickups.indexOf(rods[0])>=4)
   maps.push(map)
 }
 assert.deepEqual(maps,[3,6,9,15,17])
 const s=Sim.create(2,{map:9,loot:'wild'}),p=s.players[0]
 const {x,y,z}=s.pickups.find(q=>q.type==='bloom')
 Object.assign(p,{x,y,z})
 run(s,1)
 assert.equal(p.weapon,'bloom')
 const pad=s.restock.find(q=>q.type==='bloom')
 assert.equal(pad.left,60)
 pad.left=.01
 run(s,2)
 assert.ok(!s.pickups.some(q=>q.type==='bloom'))
 Object.assign(p,{weapon:'fists',ammo:-1,x:3})
 run(s,1)
 assert.equal(s.pickups.filter(q=>q.type==='bloom').length,1)
})

test('Abracadabra stays pinned after a kill even when aiming at another target',()=>{
 const s=Sim.create(3),[p,q,r]=s.players
 s.pickups=[]
 Object.assign(p,{x:0,z:-10,yaw:0,weapon:'bloom',ammo:1})
 Object.assign(q,{x:0,z:-4})
 Object.assign(r,{x:3,z:-4})
 const ev=run(s,91,{fire:true})
 assert.equal(q.hp,0)
 assert.equal(r.hp,100)
 const impact={...p.bloom.at}
 const snap=JSON.parse(JSON.stringify(s)),aim={yaw:Math.atan2(3,6)}
 const sweep=run(s,10,aim)
 assert.deepEqual(sweep,run(snap,10,aim))
 assert.deepEqual(p.bloom.at,impact)
 assert.equal(r.hp,100)
 assert.equal(p.kills,1)
 assert.equal([...ev,...sweep].filter(e=>e.type==='shoot').length,1)
})
