const test=require('node:test'),assert=require('node:assert/strict')
const {load}=require('./support/load.cjs')
const {Arena,Curtain,Graphics,Models,Sim}=load(['horde-maps','arena','horde','sim','render','looks','models','ragdoll','kit','wild','codex','curtain'],{globals:{document:{}}})
const fighter=(weapon,pose)=>({id:0,look:[0,0,0,0],x:0,y:0,z:0,yaw:0,pitch:0,vx:0,vz:0,walk:0,wall:0,arms:0,weapon,pose})
// Vertices inside the box around the head, in front of the face.
function faceVertices(p){
 const g=new Graphics.Mesh()
 Models.enemy(g,p,0,false,false,{})
 const d=g.packed()
 assert.ok(d.every(Number.isFinite))
 let n=0
 for(let i=0;i<d.length;i+=10)if(d[i+1]>1.38&&d[i+1]<2.1&&Math.abs(d[i])<.32&&d[i+2]>-.05)n++
 return n
}
test('the round winner holds every weapon clear of their face',()=>{
 const bare=faceVertices(fighter('fists','hero'))
 for(const weapon of Object.keys(Sim.stats))
   assert.equal(faceVertices(fighter(weapon,'hero')),bare,weapon)
})
test('every arena stages a hero shot and a match-end line-up with an unobstructed lens',()=>{
 let heroes=0,finales=0
 for(let map=0;map<Arena.maps.length;map++){
   Arena.select(map)
   for(const teams of [false,true]){
     const s=Sim.create(4,{props:true,map,teams})
     for(const a of s.players)if(a.id&&(!teams||a.team!==s.players[0].team))a.hp=0
     s.winner=0
     const hero=Curtain.hero(s,0)
     if(hero){
       heroes++
       const cam=Curtain.camera(hero,{},3,16/9)
       assert.ok(['x','y','z','yaw','pitch'].every(k=>Number.isFinite(cam[k])),Arena.maps[map].name)
       assert.ok(Sim.visible(cam,{x:hero.x,y:hero.y+1.6,z:hero.z}),Arena.maps[map].name+' hero head')
     }
     const finale=Curtain.finale(s)
     if(!finale)continue
     finales++
     assert.equal(finale.winners.length,teams?2:1)
     assert.equal(finale.losers.length,teams?2:3)
     assert.equal(finale.winners[0].id,0)
     for(const body of Curtain.fallen(finale))assert.ok(body.points.every(q=>Number.isFinite(q.x+q.y+q.z)))
   }
 }
 // A spawn boxed in on every side may skip the shot, but nearly all stage one.
 assert.ok(heroes>=Arena.maps.length*2*.9,'hero shots '+heroes)
 assert.ok(finales>=Arena.maps.length*2*.9,'line-ups '+finales)
})
test('Last Bell celebrates the entire squad on the dais, even with a downed or disconnected host',()=>{
 const s=Sim.create(4,{horde:true})
 s.round=3;Sim.reset(s)
 Object.assign(s,{phase:'over',outcome:'survived',winner:0})
 s.players[0].hp=0
 const shot=Curtain.finale(s)
 assert.deepEqual(shot.winners.map(a=>a.id),[0,1,2,3])
 assert.equal(shot.losers.length,0)
 assert.equal(new Set(shot.winners.map(a=>a.x)).size,4)
 for(const t of [0,2,14]){
   const cam=Curtain.camera(shot,{},t,16/9)
   for(const a of shot.winners)assert.ok(Sim.visible(cam,{x:a.x,y:a.y+1.6,z:a.z}))
 }
 s.players[0].absent=true;s.players[3].waiting=true
 assert.deepEqual(Curtain.finale(s).winners.map(a=>a.id),[1,2])
 s.outcome='wipe'
 assert.equal(Curtain.finale(s),null)
})
test('portraits wait for a canvas and cache one shot per look and colour',()=>{
 assert.equal(Curtain.head([1,2,3,4],'#ff4234'),null)
 assert.equal(Curtain.pending,1)
 Curtain.head([1,2,3,4],'#ff4234')
 assert.equal(Curtain.pending,1)
 assert.equal(Curtain.develop(()=>{},{width:0}),0)
})
