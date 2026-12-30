// Shared set pieces and the shape of every arena: raised pieces reachable on
// foot, grates and glass that carry fighters but not sight, openings that
// work as their type says, and no large open fields at ground level.
const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict')
const {Arena,Sim,Bots}=new Function(['arena','sim','bots'].map(f=>fs.readFileSync(path.join(__dirname,'../src/'+f+'.js'),'utf8')).join('\n;')+';return {Arena,Sim,Bots}')()
const top=b=>b.y+b.h/2
const kit=(m,...parts)=>m.boxes.filter(b=>b.kind==='kit'&&parts.includes(b.part))
const inward={n:[0,-1],s:[0,1],e:[-1,0],w:[1,0]}

test('every roof, catwalk and glass floor is reached on foot by stairs alone',()=>{
  let count=0
  for(const [map,m] of Arena.maps.entries()){
    Sim.create(2,{map})
    const nav=Bots.navigation()
    nav.flood(m.spawns[0])
    for(const b of kit(m,'roof','deck','glass')){
      // Any point along the piece will do; a crossing walk may cover the middle.
      const long=b.w>b.d,run=long?b.w:b.d,points=[-.4,-.2,0,.2,.4].map(f=>({x:b.x+(long?f*run:0),y:top(b),z:b.z+(long?0:f*run)}))
      const ok=points.some(p=>Math.abs(nav.height(p)-p.y)<.01&&nav.range(p)<Infinity)
      assert.ok(ok,m.name+' '+b.part+' at '+b.x+','+b.z+' needs a vault, climb or wall run')
      count++
    }
  }
  assert.ok(count>=20,'set pieces in use: '+count)
})

test('grate catwalks and glass floors carry fighters but let sight and shots through',()=>{
  let decks=0
  for(const [map,m] of Arena.maps.entries()){
    for(const b of kit(m,'deck','glass')){
      assert.ok(b.sieve)
      const s=Sim.create(2,{map}),p=s.players[0]
      Object.assign(p,{x:b.x,z:b.z,y:top(b)+.6,vx:0,vz:0,vy:0,ground:false})
      for(let i=0;i<30;i++)Sim.step(s,[{}])
      assert.ok(p.ground&&Math.abs(p.y-top(b))<.001,m.name+' deck at '+b.x+','+b.z)
      assert.ok(Sim.visible({x:b.x,y:b.y-.5,z:b.z},{x:b.x,y:top(b)+.5,z:b.z}),m.name)
      decks++
    }
  }
  assert.ok(decks>=8)
})

test('doors are walked through, shutters crept under and windows jumped through',()=>{
  const seen={door:0,shutter:0,window:0}
  for(const [map,m] of Arena.maps.entries()){
    for(const b of kit(m,'lintel','shutter')){
      const type=b.part==='shutter'?'shutter':b.y-b.h/2>2.6?'window':'door'
      if(seen[type]>=3)continue
      const [u,v]=inward[b.side],yaw=Math.atan2(u,v)
      const run=input=>{
        const s=Sim.create(2,{map}),p=s.players[0]
        s.pickups=[]
        Object.assign(p,{x:b.x-u*1.6,z:b.z-v*1.6,y:0,yaw,vx:0,vz:0})
        for(let i=0;i<90;i++)Sim.step(s,[{forward:1,yaw,...input(i)}])
        return (p.x-b.x)*u+(p.z-b.z)*v>.8
      }
      if(type==='door')assert.ok(run(()=>({})),m.name+' door at '+b.x+','+b.z)
      if(type==='shutter'){
        assert.ok(!run(()=>({})),m.name+' shutter lets a standing fighter through')
        assert.ok(run(()=>({slide:true})),m.name+' shutter cannot be crept under')
      }
      if(type==='window'){
        assert.ok(!run(()=>({})),m.name+' window is walked through')
        assert.ok(run(i=>({jump:i>8&&i<20})),m.name+' window cannot be jumped through')
      }
      seen[type]++
    }
  }
  assert.deepEqual(seen,{door:3,shutter:3,window:3})
})

// Mean free sightline at eye height over reachable floor, and the share of
// floor that sees far in at least half of the directions.
function openness(map){
  const m=Arena.maps[map]
  Sim.create(2,{map})
  const nav=Bots.navigation(),E=m.extent||18
  nav.flood(m.spawns[0])
  let n=0,sum=0,open=0
  for(let x=-E+1;x<E;x+=2)for(let z=-E+1;z<E;z+=2){
    const p={x,y:0,z}
    if(Math.abs(nav.height(p))>.05||nav.range(p)===Infinity)continue
    let tot=0,far=0
    for(let k=0;k<16;k++){
      const hit=Sim.mapRay({x,y:1.55,z},k*Math.PI/8,0,40),d=hit?hit.distance:40
      tot+=d;if(d>18)far++
    }
    n++;sum+=tot/16;if(far>=8)open++
  }
  return {name:m.name,cells:n,mean:sum/n,open:open/n}
}
module.exports={openness}

test('no arena leaves a large open field at ground level',()=>{
  for(let map=1;map<Arena.maps.length;map++){
    const o=openness(map)
    assert.ok(o.cells>150,o.name)
    assert.ok(o.mean<10,o.name+' mean sightline '+o.mean.toFixed(1))
    assert.ok(o.open<.03,o.name+' open share '+(o.open*100).toFixed(1)+'%')
  }
})
