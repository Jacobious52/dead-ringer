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
    for(const b of [...kit(m,'roof','deck'),...m.props.filter(p=>p.floor)]){
      // Any point along the piece will do; a crossing walk may cover the middle.
      const long=b.w>b.d,run=long?b.w:b.d,points=[-.4,-.2,0,.2,.4].map(f=>({x:b.x+(long?f*run:0),y:top(b),z:b.z+(long?0:f*run)}))
      const ok=points.some(p=>Math.abs(nav.height(p)-p.y)<.01&&nav.range(p)<Infinity)
      assert.ok(ok,m.name+' '+b.part+' at '+b.x+','+b.z+' needs a vault, climb or wall run')
      count++
    }
  }
  assert.ok(count>=20,'set pieces in use: '+count)
})

test('no stair tops out against a catwalk rail',()=>{
  for(const m of Arena.maps){
    const steps=m.boxes.filter(b=>b.kind==='step'||b.part==='step')
    for(const rail of kit(m,'rail'))for(const s of steps){
      if(Math.abs(top(s)-(rail.y-rail.h/2))>.05)continue
      // Gap across the rail, and overlap along it.
      const along=rail.w>rail.d,dx=Math.abs(s.x-rail.x)-(s.w+rail.w)/2,dz=Math.abs(s.z-rail.z)-(s.d+rail.d)/2
      const [across,beside]=along?[dz,dx]:[dx,dz]
      assert.ok(across>.1||beside>-.01,m.name+' stair at '+s.x+','+s.z+' runs into a rail')
    }
  }
})

test('grate catwalks carry fighters and let sight and shots through',()=>{
  let decks=0
  for(const [map,m] of Arena.maps.entries()){
    for(const b of kit(m,'deck')){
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

test('glass floors carry fighters and stop shots until enough fire shatters them',()=>{
  let floors=0
  for(const [map,m] of Arena.maps.entries()){
    for(const b of m.props.filter(p=>p.floor)){
      // Without hit points the glass holds for good.
      const fixed=Sim.create(2,{map}),q=fixed.players[0]
      Object.assign(q,{x:b.x,z:b.z,y:top(b)+.6,vx:0,vz:0,vy:0,ground:false})
      for(let i=0;i<30;i++)Sim.step(fixed,[{}])
      assert.ok(q.ground&&Math.abs(q.y-top(b))<.001,m.name+' glass at '+b.x+','+b.z)
      const below={x:b.x,y:b.y-.5,z:b.z},above={x:b.x,y:top(b)+.5,z:b.z}
      assert.ok(!Sim.visible(below,above),m.name+' glass is seen through')
      // Stand on it, clear of the posts under it, and shoot at your feet
      // with the pistol until it breaks.
      const long=b.w>b.d,spot=[0,.3,-.3,.15,-.15].map(f=>({x:b.x+(long?f*b.w:0),z:b.z+(long?0:f*b.d)}))
        .find(c=>!m.boxes.some(q=>top(q)>top(b)-.6&&q.y-q.h/2<b.y&&Math.abs(c.x-q.x)<q.w/2+.5&&Math.abs(c.z-q.z)<q.d/2+.5))
      assert.ok(spot,m.name+' glass at '+b.x+','+b.z+' has no clear drop')
      const s=Sim.create(2,{map,props:true}),p=s.players[0],down=.05-Math.PI/2
      s.pickups=[]
      assert.equal(s.integrity[b.slot],b.hp)
      Object.assign(p,{...spot,y:top(b)+.1,vx:0,vz:0,vy:0,ground:false})
      for(let i=0;i<20;i++)Sim.step(s,[{},{}])
      assert.ok(p.ground&&Math.abs(p.y-top(b))<.001,m.name+' glass does not hold a fighter')
      let shots=0
      for(let i=0;i<1200&&s.integrity[b.slot];i++){
        Object.assign(p,{...spot,weapon:'pistol',ammo:99,vx:0,vz:0})
        const before=s.integrity[b.slot]
        Sim.step(s,[{fire:i%2===0,yaw:0,pitch:down},{}])
        if(s.integrity[b.slot]<before)shots++
      }
      assert.equal(s.integrity[b.slot],0,m.name+' glass never breaks')
      assert.ok(shots>=4,m.name+' glass breaks in '+shots+' hits')
      for(let i=0;i<20;i++)Sim.step(s,[{},{}])
      assert.ok(p.y<top(b)-.5,m.name+' fighter stays up after the glass at '+b.x+','+b.z+' breaks: '+p.y)
      floors++
    }
  }
  assert.ok(floors>=8,'glass floors: '+floors)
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

test('nothing to duck under has a way round for a standing fighter right beside it',()=>{
  // Walk from just outside each shutter, low girder or low pipe to just
  // beyond it. If an upright fighter gets there almost as quickly through
  // a door or past the end, ducking is pointless.
  let count=0
  for(const [map,m] of Arena.maps.entries()){
    Sim.create(2,{map})
    const nav=Bots.navigation()
    for(const b of m.boxes.filter(b=>b.kind==='kit')){
      const low=b.y-b.h/2
      let u,v
      if(b.part==='shutter')[u,v]=inward[b.side]
      else if((b.part==='girder'||b.part==='pipe')&&low>1.25&&low<1.75)[u,v]=b.axis==='x'?[0,1]:[1,0]
      else continue
      const y=Math.max(0,low-1.45),from={x:b.x-u*1.4,y,z:b.z-v*1.4},to={x:b.x+u*1.4,y,z:b.z+v*1.4}
      nav.flood(from)
      const walk=nav.range(to)
      assert.ok(walk>=10,m.name+' '+b.part+' at '+b.x.toFixed(1)+','+b.z.toFixed(1)+' is walked round in '+walk.toFixed(1)+' m')
      count++
    }
  }
  assert.ok(count>=30,'duck-unders: '+count)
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
    // Sky across a chasm is not open ground. Only measure uninterrupted
    // runs across the walkable floor when the map has exposed edges.
    const floor=(x,z)=>m.boxes.some(b=>b.y<0&&Math.abs(x-b.x)<=b.w/2&&Math.abs(z-b.z)<=b.d/2)
    if(m.voidY!=null&&!floor(x,z))continue
    if(Math.abs(nav.height(p))>.05||nav.range(p)===Infinity)continue
    let tot=0,far=0
    for(let k=0;k<16;k++){
      const hit=Sim.mapRay({x,y:1.55,z},k*Math.PI/8,0,40)
      let d=hit?hit.distance:40
      if(m.voidY!=null)for(let j=.5;j<d;j+=.5){
        if(!floor(x+j*Math.sin(k*Math.PI/8),z+j*Math.cos(k*Math.PI/8))){d=j;break}
      }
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
