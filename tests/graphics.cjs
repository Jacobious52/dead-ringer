const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const code=['arena','sim','render','looks','models'].map(n=>fs.readFileSync(path.join(__dirname,'..','src',n+'.js'),'utf8')).join('\n;\n')
const {Graphics,Arena,Models,Sim}=new Function(code+';return {Graphics,Arena,Models,Sim}')()
test('map, weapon pickups, view models, guards and dead fighters produce finite triangles',()=>{
 const world=new Graphics.Mesh()
 Arena.build(world)
 assert.ok(world.data.length>90000&&world.data.length%30===0)
 assert.ok(world.data.every(Number.isFinite))
 const state=Sim.create(4),player=state.players[1]
 const check=m=>{const d=m.packed(); assert.ok(d.length>0&&d.length%30===0&&d.every(Number.isFinite))}
 for(const weapon of Object.keys(Sim.stats)){
   player.weapon=weapon;player.guard=weapon==='sword'
   const scene=new Graphics.Mesh()
   Models.enemy(scene,player,1,false,false)
   Models.enemy(scene,state.players[2],1,true,true)
   Models.items(scene,state,2)
   check(scene)
   check(Models.view(player,1,1,.95,0,0))
 }
})
test('every spawn runs through a pistol and clears cover without steering',()=>{
 const s=Sim.create(4)
 for(let i=0;i<65;i++)Sim.step(s,s.players.map(()=>({forward:1})))
 for(const p of s.players){
   const start=Arena.spawns[p.id]
   assert.equal(p.weapon,'pistol')
   assert.ok(Math.hypot(start.x-p.x,start.z-p.z)>7.8)
 }
})
test('mod cycling, spells, equipped armour, planted traps and gear render finite geometry',()=>{
 const source=fs.readFileSync(path.join(__dirname,'..','src','wild.js'),'utf8')
 const state=Sim.create(4,{wild:true}),[p,q]=state.players
 const labels=[]
 const wild=new Function('Sim','Graphics','Models','state','labels',`
   let clock=0, me=0, shock=0, chill=0, particles=[]
   const {min,max,PI,sin,cos,hypot,abs}=Math,clamp=(v,a,b)=>min(b,max(v,a))
   const burst=()=>{},toast=()=>{},SFX={play(){}},txt=t=>labels.push(t),rect=()=>{},dark='black'
   ${source}
   return {...Wild,advance(){clock+=.09}}
 `)(Sim,Graphics,Models,state,labels)
 const check=m=>{const a=m.packed();assert.ok(a.length>0&&a.every(Number.isFinite)&&a.length%30===0)}
 state.traps=['web','mine','vortex','void'].map((mod,j)=>({x:1,y:.1,z:j,mod,arm:0}))
 for(const actor of [p,q])Object.assign(actor,{jet:true,thrust:true,armor:40,boots:true,burn:1.8,frost:.5,fuel:.69})
 for(const [gun,pool] of Object.entries(Sim.mods)){
   p.weapon=q.weapon=gun
   p.mod=''
   for(const mod of pool){
     wild.rangeMod(p)
     assert.equal(p.mod,mod)
     q.mod=p.mod
     const info=Sim.modInfo[mod]
     assert.equal(wild.name(gun,mod),info.name)
     assert.equal(wild.color(gun,mod),info.color)
     const g=new Graphics.Mesh()
     state.rockets=[{x:0,y:2,z:1,vx:0,vy:0,vz:32,mod,life:2.1}]
     for(const tz of [2,5])wild.event({type:'magic',x:0,y:1,z:2,id:0,tx:0,ty:1,tz,mod})
     wild.advance()
     wild.draw(g,{})
     wild.hud(p,1000,700,500,350)
     assert.ok(labels.includes(info.desc.toUpperCase()))
     Models.enemy(g,q,1,false,false)
     Models.items(g,state,1)
     check(g)
     check(Models.view(p,1,.5,.8,0,0,{clock:1,age:.03,ads:0}))
     check(Models.view(p,1,.5,.8,0,0,{clock:1,age:.3,ads:1}))
   }
   wild.rangeMod(p)
   assert.equal(p.mod,'')
 }
})
test('bloom reuses its targets on map change, resizes on demand and restores the default framebuffer',()=>{
 const draws=[],sizes=[]
 let fb=null
 const gl=new Proxy({FRAMEBUFFER_COMPLETE:1,checkFramebufferStatus:()=>1,
   getShaderParameter:()=>true,getProgramParameter:()=>true,createFramebuffer:()=>({}),
   bindFramebuffer:(k,v)=>{fb=v},copyTexSubImage2D:(...a)=>draws.push(a.slice(-2)),
   texImage2D:(...a)=>sizes.push(a.slice(3,5))
 },{get:(o,k)=>o[k]??(()=>{})})
 const c={width:1280,height:720,getContext:()=>gl},draw=Graphics.init(c)
 const frame=bloom=>draw({x:0,y:3,z:0,yaw:0,pitch:0,bloom},new Graphics.Mesh(),null,0,[],[0,0,0,0],74)
 frame(false)
 assert.equal(draws.length,0)
 frame(true);Arena.select(8);frame(true)
 assert.equal(sizes.length,4);assert.equal(draws.length,2)
 c.width=641;c.height=359;frame(true)
 assert.deepEqual(sizes.slice(-3),[[641,359],[161,90],[161,90]])
 assert.equal(fb,null)
 Arena.select(0)
})

test('caster ribbons begin at the view model without moving chained impacts or remote shots',()=>{
 const source=fs.readFileSync(path.join(__dirname,'..','src','wild.js'),'utf8')
 const state=Sim.create(2)
 const wild=new Function('Sim','Graphics','Models','state',`
   let clock=0,me=0,particles=[]
   const {min,max,PI,sin,cos,hypot,abs}=Math,burst=()=>{}
   ${source}
   return Wild
 `)(Sim,Graphics,Models,state)

 for(const weapon of ['storm','microwave','blower','wand','staff','tow']){
   wild.reset()
   Sim.reset(state);state.pickups=[]
   Object.assign(state.players[0],{weapon,cd:0,ammo:Sim.stats[weapon].ammo,x:0,z:-10,yaw:0})
   Object.assign(state.players[1],{x:0,z:-2})
   const p=state.players[0]
   const shot=Sim.step(state,[{fire:true}]).find(e=>e.type==='magic'&&e.emit===1)
   assert.ok(shot,weapon)
   const model=Models.view(p,0,0,0,0,0,{age:.03})
   const emitter=Graphics.add(model.emitter,[0,p.eye,-10])
   const eye=[shot.x,shot.y,shot.z],target=[shot.tx,shot.ty,shot.tz]
   function render(event,shooter){
     wild.reset();wild.event(event)
     const g=new Graphics.Mesh()
     wild.draw(g,{x:0,y:p.eye,z:-10,emitter,shooter,weapon})
     assert.ok(g.data.every(Number.isFinite))
     return point=>g.data.some((v,i,a)=>i%10===0&&Math.hypot(v-point[0],a[i+1]-point[1],a[i+2]-point[2])<.0001)
   }
   const local=render(shot,0)
   assert.ok(local(emitter)&&local(target)&&!local(eye),weapon)
   const remote=render(shot,1)
   assert.ok(remote(eye)&&!remote(emitter))
   assert.ok(render({...shot,emit:0},0)(eye))
 }
})

test('Abracadabra bows toward local and remote aim while both ends stay pinned',()=>{
 const source=fs.readFileSync(path.join(__dirname,'..','src','wild.js'),'utf8')
 const state=Sim.create(2),p=state.players[0]
 const wild=new Function('Sim','Graphics','Models','state',`
   const clock=0,me=0,{min,max,PI,sin,cos,hypot,abs}=Math
   ${source}
   return Wild
 `)(Sim,Graphics,Models,state)
 const emitter=[0,1,0]
 Object.assign(p,{weapon:'bloom',yaw:-Math.PI/2,pitch:0,bloom:{at:{x:0,y:1,z:12}}})
 for(const shooter of [0,1]){
   const g=new Graphics.Mesh()
   g.bloomTips={0:emitter}
   wild.draw(g,{shooter,weapon:'bloom',emitter,yaw:Math.PI/2,pitch:0,x:0,y:1,z:-1})
   assert.ok(g.data.every(Number.isFinite))
   const points=Array.from(g.data).filter((_,i)=>i%10===0).map((x,i)=>[x,g.data[i*10+1],g.data[i*10+2]])
   for(const end of [0,12])assert.ok(points.some(([x,y,z])=>x===0&&y===1&&z===end))
   assert.ok(points.some(([x,,z])=>z>1&&z<6&&(shooter===0?x>2:x< -2)))
 }
})
