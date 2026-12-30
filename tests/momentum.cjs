const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict')
const code=['arena','sim'].map(n=>fs.readFileSync(path.join(__dirname,'..','src',n+'.js'),'utf8')).join('\n')
const Sim=new Function(code+';return Sim')()
function runner(){
 const s=Sim.create(1),p=s.players[0]
 s.pickups=[]
 Object.assign(p,{x:0,z:-11,yaw:0,vz:8.5})
 return {s,p}
}
test('sprint accelerates forward only, respects aim and yields to evasions in prediction and play',()=>{
 const {s,p}=runner()
 p.z=-12.5
 p.weapon='pistol'
 p.ammo=18
 const copy=structuredClone(p)
 const speed=()=>Math.hypot(p.vx,p.vz)
 function advance(ticks,keys){
   const cmd={sprint:true,...keys}
   for(let i=0;i<ticks;i++){
     Sim.step(s,[cmd]);Sim.predict(copy,cmd)
     for(const k of ['x','z','vx','vz','sprinting','stamina','winded','sprintDelay','slide','dash','aim'])assert.equal(p[k],copy[k],k)
   }
 }
 advance(6,{forward:1})
 assert.ok(p.sprinting&&Math.abs(speed()-Sim.sprint.base*Sim.sprint.boost)<.001&&!p.skid)
 advance(12,{forward:1,aim:true})
 assert.ok(!p.sprinting&&speed()<7)
 advance(12,{strafe:1})
 assert.ok(!p.sprinting&&speed()===Sim.sprint.base)
 advance(12,{strafe:1,forward:1})
 assert.ok(p.sprinting&&Math.abs(speed()-Sim.sprint.base*Sim.sprint.boost)<.001)
 advance(1,{forward:1,slide:true})
 assert.ok(!p.sprinting&&p.slide&&p.vz>15)
 advance(1,{forward:1,jump:true})
 assert.ok(!p.sprinting&&!p.ground&&p.vz>14)
})
test('a sustained sprint runs out, recovers without stutter and auto-resumes on held Shift',()=>{
 const {s,p}=runner(),copy=structuredClone(p)
 const run=(n,sprint=true)=>{
   for(let i=0;i<n;i++){
     // Keep both runners on a clear section of floor even beyond the map length.
     p.z=copy.z=-11
     const cmd={forward:1,sprint}
     Sim.step(s,[cmd]);Sim.predict(copy,cmd)
     for(const k of ['vz','stamina','winded','sprinting','sprintDelay'])assert.equal(p[k],copy[k],k)
     assert.ok(p.stamina>=0&&p.stamina<=1)
   }
 }
 run(Sim.sprint.duration*60-1);assert.ok(p.sprinting&&p.stamina>0)
 run(1);assert.equal(p.stamina,0);assert.ok(p.winded)
 run(30);assert.equal(p.vz,Sim.sprint.base);assert.equal(p.stamina,0)
 run(50);assert.ok(p.stamina>.25&&p.winded&&!p.sprinting)
 run(15);assert.ok(!p.winded&&p.sprinting&&p.vz===Sim.sprint.base*Sim.sprint.boost)
 run(200,false);assert.equal(p.stamina,1)
 run(12);Sim.reset(s);assert.equal(s.players[0].stamina,1)
})
test('guarding costs no stamina and each evasion takes a chunk it must afford',()=>{
 for(const weapon of ['sword','hammer','fish','flail']){
   const {s,p}=runner()
   p.weapon=weapon
   Sim.step(s,[{forward:1,alt:true,sprint:true}])
   assert.ok(p.guard&&!p.sprinting);assert.equal(p.stamina,1)
 }
 for(const direction of [{forward:1},{strafe:-1},{forward:-1}]){
   const {s,p}=runner()
   Object.assign(p,{stamina:.1,winded:true,sprintDelay:.3})
   Sim.step(s,[{...direction,sprint:true,slide:true}])
   assert.ok(!p.dash&&!p.slideTime&&!p.skid);assert.ok(!p.sprinting)
   const cost=direction.forward>0?Sim.sprint.cost.slide:Sim.sprint.cost.dash
   Object.assign(p,{stamina:.5,winded:false,slideHeld:false,slideQueue:0})
   Sim.step(s,[{...direction,slide:true}])
   assert.ok(p.dash||p.slideTime);assert.ok(Math.abs(p.stamina-(.5-cost))<1e-9);assert.ok(p.strain>0)
 }
})
test('an early slide is buffered through landing and a slide jump keeps momentum',()=>{
 const {s,p}=runner()
 Object.assign(p,{ground:false,y:.47,vy:-9,airTime:.46})
 let events=[]
 for(let i=0;i<6;i++)events.push(...Sim.step(s,[{forward:1,slide:true}]))
 assert.equal(events.filter(e=>e.type==='slide').length,1)
 assert.ok(p.vz>11)
 Sim.step(s,[{forward:1,jump:true}])
 assert.ok(!p.ground&&p.vy>10&&p.vz>11)
})
test('a slide cannot drain a faster blast or stack infinite speed',()=>{
 const {s,p}=runner()
 p.vz=20
 Sim.step(s,[{slide:true,forward:1}])
 assert.ok(p.vz>19)
})
test('slide steering curves a run without spinning or accelerating past its boost',()=>{
 const {s,p}=runner()
 for(let i=0;i<10;i++)Sim.step(s,[{forward:1,strafe:1,slide:true}])
 assert.ok(p.vx>2&&p.vz>8)
 assert.ok(Math.hypot(p.vx,p.vz)<=18)
})
test('wall runs build horizontal speed and wall kicks work just after losing contact',()=>{
 const {s,p}=runner()
 Object.assign(p,{x:17.64,y:4.2,z:-5,airTime:.2,ground:false})
 for(let i=0;i<12;i++)Sim.step(s,[{forward:1}])
 assert.ok(p.wall&&p.vz>9.5)
 p.x=17.27
 Sim.step(s,[{forward:1}])
 const e=Sim.step(s,[{jump:true,forward:1}])
 assert.ok(e.some(ev=>ev.type==='jump'&&ev.kick))
 assert.ok(p.vx<-6&&p.vy>9)
})
test('predicted slide and wall jump state agrees with a server after packet round trips',()=>{
 const {s,p}=runner()
 Object.assign(p,{x:17.64,y:3,z:-7})
 let client=JSON.parse(JSON.stringify(p))
 for(let i=0;i<90;i++){
   const cmd={forward:1,jump:i===6||i===23,slide:i<5||i>60}
   Sim.step(s,[cmd]);Sim.predict(client,cmd)
   for(const k of ['x','y','z','vx','vy','vz','wall','slide','ground','skid'])assert.equal(client[k],p[k],k)
   if(i%3===2)client=JSON.parse(JSON.stringify(p))
 }
})
test('death carries a reproducible weapon impulse for clients and late joiners',()=>{
 const s=Sim.create(2),[p,q]=s.players
 Object.assign(p,{x:0,z:-10,yaw:0,weapon:'shotgun',ammo:10})
 Object.assign(q,{x:0,z:-7.8,yaw:Math.PI})
 const e=Sim.step(s,[{fire:true},{}]).find(e=>e.type==='death')
 assert.equal(e.target,1)
 assert.ok(e.impulse.z>5&&e.impulse.y>3)
 assert.deepEqual(JSON.parse(JSON.stringify(q)).death.impulse,e.impulse)
 for(let i=0;i<Sim.RESULTS*60+10;i++)Sim.step(s,[])
 assert.equal(s.players[1].death,null)
})
test('direction key selects a grounded burst from rest, with no re-trigger on hold',()=>{
 for(const [name,forward,strafe] of [['left',0,-1],['right',0,1],['back',-1,0],['slide',1,0]]){
   const {s,p}=runner();p.vz=0;p.z=-8
   const input={forward,strafe,slide:true}
   const type=name==='slide'?'slide':'dash'
   const e=Sim.step(s,[input]).find(e=>e.type===type)
   assert.equal(e?.direction,name)
   assert.equal(p.slide,name==='slide')
   assert.ok(p.vx*strafe+p.vz*forward>13)
   for(let i=0;i<10;i++)Sim.step(s,[input])
   assert.ok(p.x*strafe+(p.z+8)*forward>2.35)
   for(let i=0;i<50;i++)assert.ok(!Sim.step(s,[input]).some(e=>e.type===type))
 }
})
test('side dash cuts across a sprint and stays in sync during prediction and recovery',()=>{
 const {s,p}=runner()
 let client=structuredClone(p)
 for(let i=0;i<37;i++){
   const cmd={strafe:1,slide:i===0||i===16}
   const ev=Sim.step(s,[cmd]);Sim.predict(client,cmd)
   for(const key of ['x','z','vx','vz','dash','slide','skid','evade'])assert.equal(client[key],p[key],key)
   if(i===0)assert.ok(p.vx>16&&p.vz<3)
   else assert.ok(!ev.some(e=>e.type==='dash'))
   assert.ok(!p.slide)
 }
 assert.equal(p.dash,0)
})
test('jump keeps its crest with a quicker fall and a grounded landing',()=>{
 const {s,p}=runner();p.vz=0
 let n=0,peak=0
 do{Sim.step(s,[{jump:true}]);peak=Math.max(peak,p.y);n++}while(!p.ground&&n<90)
 assert.ok(peak>1.74&&peak<1.88)
 assert.ok(n<=35&&n>=30,n+' airborne ticks')
})
test('wall entries have a side and regularly spaced wall footfalls, with an audible exit',()=>{
 const {s,p}=runner()
 Object.assign(p,{x:-17.45,z:-7,y:4,vy:3,ground:false,airTime:.18})
 const events=[]
 for(let i=0;i<29;i++)events.push(...Sim.step(s,[{forward:1}]))
 assert.equal(events.filter(e=>e.type==='wall'&&e.side===-1).length,1)
 assert.ok(events.filter(e=>e.type==='wallStep'&&e.side===-1).length>=2)
 assert.ok(Sim.step(s,[{forward:1,jump:true}]).some(e=>e.type==='jump'&&e.kick&&e.side===-1))
})
test('Overdrive keeps stamina full through sprints and evasions',()=>{
 const {s,p}=runner()
 p.mutation='haste'
 for(let i=0;i<400;i++){p.z=-11;Sim.step(s,[{forward:1,sprint:true}])}
 assert.equal(p.stamina,1);assert.ok(p.sprinting&&!p.winded)
 Sim.step(s,[{strafe:1,slide:true}])
 assert.ok(p.dash);assert.equal(p.stamina,1)
})
