const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const src=['arena','sim','render','looks','models','ragdoll'].map(name=>
 fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8')).join('\n;\n')
const {Graphics,Arena,Ragdoll,Sim}=new Function(src+'; return {Graphics,Arena,Ragdoll,Sim}')()
const fighter=Object.freeze({id:1,x:0,y:0,z:-6,yaw:0,vx:0,vy:0,vz:1})
const impulse=Object.freeze({x:0,y:6,z:10})
const coordinates=b=>b.points.map(p=>[p.x,p.y,p.z])
test('an impulse launches the armoured torso, rotates the body and settles on the floor',()=>{
 const body=Ragdoll.create(fighter,impulse)
 const {chest,head,pelvis}=body
 Ragdoll.step(body,.1)
 assert.ok(chest.z>fighter.z+1&&chest.y>1.4)
 Ragdoll.step(body,.2)
 assert.ok(head.y<pelvis.y,'the impact should roll the head below the hips')
 Ragdoll.step(body,2)
 assert.ok(body.asleep)
 assert.ok(chest.y<.32&&pelvis.y<.3)
 for(const p of body.points)assert.ok(p.y>=p.r-.00001)
 const atRest=coordinates(body)
 Ragdoll.step(body,.5)
 assert.deepEqual(coordinates(body),atRest)
})
test('fall and draw agree at different frame rates without changing live player data',()=>{
 const a=Ragdoll.create(fighter,impulse),b=Ragdoll.create(fighter,impulse)
 for(let i=0;i<18;i++)Ragdoll.step(a,1/30)
 for(let i=0;i<86;i++)Ragdoll.step(b,1/144)
 const g=new Graphics.Mesh()
 Ragdoll.draw(g,b,.6-86/144)
 assert.deepEqual(coordinates(a),coordinates(b))
 const mesh=g.packed()
 assert.ok(mesh.length>9000&&mesh.length%30===0&&mesh.every(Number.isFinite))
 assert.deepEqual(fighter,{id:1,x:0,y:0,z:-6,yaw:0,vx:0,vy:0,vz:1})
})
test('hard impacts stay inside the walls and collide with galleries and cover',()=>{
 const b=Ragdoll.create({...fighter,x:17,y:3,z:0,slide:true},{x:26,y:8,z:2})
 for(let step=0;step<120;step++){
   Ragdoll.step(b,1/60)
   for(const p of b.points){
     assert.ok(p.x<=18-p.r+.00001&&p.y>=3+p.r-.00001)
   }
 }
 assert.ok(b.chest.x<17.7&&b.chest.y<3.45,'should rebound and land on the gallery')
 const crate=Arena.boxes.find(box=>box.x>0&&box.z<0&&box.h===1.46)
 const onCrate=Ragdoll.create({...fighter,x:crate.x,y:1.46,z:crate.z,vz:0})
 Ragdoll.step(onCrate,2)
 assert.ok(onCrate.chest.y>=1.46+onCrate.chest.r-.00001)
})
test('vertical launches under the bell and side impacts hit the shared collision bands',()=>{
 for(const [x,y,z,vx] of [[0,0,0,0],[0,0,-1,0],[-3.5,2.6,0,16]]){
   const b=Ragdoll.create({...fighter,x,y,z,vz:0},{x:vx,y:12,z:0})
   for(let i=0;i<100;i++){
     Ragdoll.step(b,1/120)
     for(const p of b.points)for(const [base,top,r] of Sim.bellBands){
       const radial=Math.hypot(p.x-Arena.bell.x,p.z-Arena.bell.z)
       assert.ok(p.y<=base-p.r+.00001||p.y>=top+p.r-.00001||radial>=r+p.r-.00001)
     }
   }
 }
})
test('a nearby explosion wakes fallen armour while a pillar shelters it',()=>{
 const body=Ragdoll.create({...fighter,x:11.5,z:8.5,vz:0})
 Ragdoll.step(body,2)
 assert.ok(body.asleep)
 Ragdoll.blast(body,{x:7,y:.3,z:8.5})
 assert.ok(body.asleep)
 Ragdoll.blast(body,{x:11.1,y:.1,z:7.4})
 assert.ok(!body.asleep&&body.pelvis.vy>2&&body.pelvis.vz>0)
})
test('finishing blows release only selected pieces and still collide with the arena',()=>{
 for(const [weapon,zone,heavy,n] of [['rocket','body',false,4],['axe','leg',false,2],['sword','body',true,2],['pistol','head',false,1],['pistol','body',false,0]]){
   const player={...fighter,death:{weapon,zone,heavy,killer:0}}
   const body=Ragdoll.create(player,impulse,true)
   assert.equal(body.points.filter(p=>p.free).length,n)
   assert.ok(!Ragdoll.create(player,impulse,false).broken)
   assert.ok(body.links.every(l=>!!l.a.free===!!l.b.free))
   Ragdoll.step(body,1.8)
   const mesh=new Graphics.Mesh()
   Ragdoll.draw(mesh,body,.1)
   assert.ok(mesh.packed().every(Number.isFinite))
   assert.ok(body.points.every(p=>p.y>=p.r-.001))
 }
})
test('lethal rifle hits release the struck limb on the correct side',()=>{
 for(const side of [-1,1])for(const zone of ['arm','leg','head']){
   const body=Ragdoll.create({...fighter,death:{weapon:'rifle',zone,side}},impulse,true)
   const i=side<0?0:1
   const detached=zone==='arm'?[body.arms[i].hand,body.arms[i].elbow]:
     zone==='leg'?[body.legs[i].foot,body.legs[i].knee]:[body.head]
   assert.deepEqual(new Set(body.points.filter(p=>p.free)),new Set(detached))
   assert.ok(body.links.every(l=>!!l.a.free===!!l.b.free))
 }
})
