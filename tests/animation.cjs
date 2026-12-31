const test=require('node:test')
const assert=require('node:assert/strict')
const {load}=require('./support/load.cjs')
const {Graphics,Models,Sim}=load(['arena','sim','render','looks','models'],{edit:code=>code.replace('return {view,items','return {boltAction,view,items')})
// A relic in hand carries its own runtime state, so let the sim draw it.
const fighter=w=>{
 const s=Sim.create(2),p=Object.assign(s.players[0],{weapon:w,ammo:Sim.stats[w].ammo})
 if(Object.hasOwn(Sim.relics,w))Sim.step(s,[{},{}])
 return {...p}
}
const view=(p,options={},switching=0)=>Models.view(p,1,0,0,switching,0,options)
const same=(a,b)=>assert.deepEqual(a.instances.map(o=>[o.o,o.c]),b.instances.map(o=>[o.o,o.c]))
test('the outgoing weapon holsters, the next rises, and firing can interrupt either phase',()=>{
 const p=fighter('rifle'),previous=fighter('shotgun')
 const swap={previous,swapping:true}
 const start=view(p,swap,1)
 same(start,view(previous))
 const stow=view(p,swap,.805),draw=view(p,swap,.735)
 assert.ok(stow.instances[0].o[1]<-.6)
 assert.ok(draw.instances[0].o[1]<-.6)
 assert.notEqual(stow.instances[0].d,draw.instances[0].d)
 same(view(p,swap),view(p))
 same(view(p,{...swap,age:0},.87),view(p,{age:0}))
})
test('all weapon transitions clear the near plane and sprint keeps the crosshair clear',()=>{
 for(const w of Object.keys(Sim.stats)){
   const p=fighter(w)
   for(const switching of [0,.23,.49,.74,.95]){
     for(const swapping of [false,true]){
       const g=Models.view(p,6*switching,1,0,switching,0,{sprint:1,clock:2,swapping})
       const data=g.packed()
       assert.ok(data.length&&data.every(Number.isFinite),w)
       for(let i=0;i<data.length;i+=10){
         assert.ok(data[i+2]>.012,w)
         if(!switching)assert.ok(Math.hypot(data[i],data[i+1])>.065*data[i+2],w)
       }
     }
   }
 }
})
test('sprint carry respects sights, melee contact frames and full guards',()=>{
 for(const [w,info] of Object.entries(Sim.stats)){
   const p=fighter(w)
   if(info.ads)same(view(p,{ads:1,sprint:1}),view(p,{ads:1}))
   if(!info.blade)continue
   const swing={t:.26,windup:.19,active:.2,total:.65,weapon:w,side:1}
   for(const options of [{swing},{guard:1}]){
     const a=view(p,options).packed().slice()
     const b=view(p,{...options,sprint:1}).packed()
     assert.deepEqual(a,b,w)
   }
 }
})
test('bolt unlocks, ejects, closes, and releases before the next shot',()=>{
 for(const w of ['elephant','sniper']){
   const elephant=w==='elephant',tick=t=>Models.boltAction(t*(elephant?.76:1),elephant)
   assert.equal(tick(.15).slide,0)
   assert.ok(tick(.26).lift>.8&&tick(.26).slide===0)
   assert.deepEqual(tick(.5),{lift:1,slide:1,grasp:1})
   assert.ok(tick(.8).slide<.01&&tick(.8).grasp===1)
   assert.deepEqual(Models.boltAction(Sim.stats[w].cd,elephant),{lift:0,slide:0,grasp:0})
 }
})
test('bolt and string recovery have real moving parts, while the minigun conserves rotor phase',()=>{
 for(const w of ['elephant','sniper','crossbow']){
   const p=fighter(w)
   const ready=view(p),cycling=view(p,{age:.29})
   assert.ok(cycling.instances[0].o[0]<ready.instances[0].o[0]-.035,w)
   if(w==='crossbow')assert.equal(ready.instances.length,cycling.instances.length+1)
   same(ready,view(p,{age:Sim.stats[w].cd}))
 }
 const p=fighter('minigun')
 const a=view(p,{rotor:1,clock:10}),b=view(p,{rotor:1,clock:12})
 same(a,b)
 assert.notDeepEqual(a.instances[1].a,view(p,{rotor:2,clock:12}).instances[1].a)
})
test('remote weapons and wrists follow pickup, sprint, casting and release without player mutation',()=>{
 for(const w of ['rifle','elephant','tome','hammer','bomb','knife','flask','minigun']){
   const p=fighter(w)
   p.walk=1;p.sprinting=true
   const snapshot=structuredClone(p)
   const frame=reaction=>{
     const g=new Graphics.Mesh()
     Models.enemy(g,p,0,false,false,reaction)
     assert.ok(g.packed().every(Number.isFinite),w)
     return g
   }
   const drawn=frame({}),pickup=frame({drawAge:.02}),shot=frame({shotAge:.07})
   assert.notDeepEqual(drawn.instances[0].o,pickup.instances[0].o,w)
   if(['bomb','knife','flask'].includes(w))assert.equal(shot.instances.length,0)
   assert.deepEqual(p,snapshot)
 }
})
test('a climbing fighter grips the ledge with both hands, slings the weapon and draws finite geometry',()=>{
 for(const w of ['fists','rifle','sword','tome']){
   const p=fighter(w)
   const draw=extra=>{
     const g=new Graphics.Mesh()
     Models.enemy(g,{...p,look:[0,0,0,0],...extra},0,false,false,{})
     const data=g.packed()
     assert.ok(data.length&&data.every(Number.isFinite),w)
     return data
   }
   const top=data=>{let y=-Infinity;for(let i=1;i<data.length;i+=10)y=Math.max(y,data[i]);return y}
   const standing=draw({}),hanging=draw({climbing:.8,ledgeY:2,ledgeX:0,ledgeZ:1,ground:false})
   // Raised hands reach above the helmet while hanging below the lip.
   assert.ok(top(hanging)>top(standing)+.1,w)
 }
})
test('Plating shows as a vest that sheds plates as armour drains and is gone at zero',()=>{
 const p=fighter('rifle')
 const size=armor=>{
   const g=new Graphics.Mesh()
   Models.enemy(g,{...p,look:[0,0,0,0],armor},0,false,false,{})
   const data=g.packed()
   assert.ok(data.every(Number.isFinite))
   return data.length
 }
 const bare=size(0),full=size(40),worn=size(20),last=size(5)
 assert.ok(full>worn&&worn>last&&last>bare,[full,worn,last,bare].join())
})
