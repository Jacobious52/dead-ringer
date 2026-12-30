const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict')
const {Sim,Arena,Graphics}=new Function(['arena','sim','render'].map(f=>fs.readFileSync(path.join(__dirname,'../src/'+f+'.js'),'utf8')).join('\n;')+';return {Sim,Arena,Graphics}')()
test('all cover has a clear footprint, a mesh and no overlapping spawn or item pad',()=>{
 for(const [map,m] of Arena.maps.entries()){
  const s=Sim.create(4,{map,props:true,loot:'wild',grunts:true})
  assert.equal(s.integrity.length,m.props.length)
  const g=new Graphics.Mesh()
  Arena.scenery(g,s.integrity)
  const data=g.packed()
  assert.ok(data.length&&data.every(Number.isFinite))
  for(const p of m.props){
   // Cover stands on the ground; glass floors are raised.
   const low=p.y-p.h/2,high=p.y+p.h/2
   for(const b of m.boxes)assert.ok(Math.abs(p.x-b.x)>=(p.w+b.w)/2-.001||Math.abs(p.z-b.z)>=(p.d+b.d)/2-.001||
    b.y+b.h/2<=low+.001||b.y-b.h/2>=high,m.name+' '+p.kind)
   for(const a of [...m.spawns,...s.pickups,...s.gear,...s.grunts])
     assert.ok(Math.abs(a.x-p.x)>p.w/2+.35||Math.abs(a.z-p.z)>p.d/2+.35||a.y>=high||a.y+1.8<=low,m.name+' '+p.kind+' at '+p.x+','+p.z)
  }
 }
})
function setup(slot){
 const s=Sim.create(2,{props:true}),[p,q]=s.players,b=Arena.maps[0].props[slot]
 s.pickups=[]
 Object.assign(p,{x:b.x-(b.side?2:0),z:b.z-(b.side?0:2),yaw:b.side?Math.PI/2:0,pitch:Math.atan2(b.y-1.55,2),weapon:'pistol',ammo:18})
 Object.assign(q,{x:14,y:3,z:0})
 return {s,p,q,b,shoot:()=>{p.cd=0;p.fireHeld=false;return Sim.step(s,[{fire:true}])}}
}
test('a glass pane stops the shot then opens the route, with separate collision per room and round',()=>{
 const {s,p,b,shoot}=setup(1),other=Sim.create(2,{props:true})
 const a={...p,y:1},end={...a,x:a.x+3}
 assert.ok(!Sim.visible(a,end))
 assert.equal(shoot().filter(e=>e.type==='breakProp').length,1)
 assert.ok(Sim.visible(a,end));assert.equal(s.integrity[1],0)
 Sim.step(other,[]);assert.ok(!Sim.visible(a,end))
 Sim.step(s,[]);assert.ok(Sim.visible(a,end))
 const copy=JSON.parse(JSON.stringify(s))
 Sim.step(copy,[]);assert.ok(Sim.visible(a,end))
 Sim.reset(s);assert.equal(s.integrity[1],b.hp);assert.ok(!Sim.visible(a,end))
})
test('door and crate chip away, barrels detonate once with falloff and shooter credit',()=>{
 for(const slot of [0,2]){
   const {s,b,shoot}=setup(slot)
   const ev=shoot()
   assert.ok(ev.some(e=>e.type==='chip'),b.kind)
   assert.ok(s.integrity[slot]>0&&s.integrity[slot]<b.hp)
   shoot();shoot();assert.equal(s.integrity[slot],0)
 }
 const {p,q,b,shoot}=setup(3)
 Object.assign(q,{x:b.x,z:b.z+1,y:0,hp:40})
 const events=shoot()
 assert.equal(events.filter(e=>e.type==='boom'&&e.barrel).length,1)
 assert.ok(p.hp<100&&p.hp>0)
 assert.equal(q.hp,0);assert.equal(p.kills,1)
})
