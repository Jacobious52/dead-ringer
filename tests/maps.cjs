const test=require('node:test')
const assert=require('node:assert/strict')
const {load}=require('./support/load.cjs')
const {Arena,Sim,Graphics}=load(['arena','sim','render'])

test('map snapshots identify the first active collider under the crosshair',()=>{
  const state=Sim.create(1,{map:0,solo:true,props:true})
  const door=Arena.maps[0].props[0]
  const origin={x:door.x,y:door.y,z:door.z-2}
  const hit=Sim.mapRay(origin,0,0,10)
  assert.equal(hit.box,door)
  assert.ok(Math.abs(hit.point.z-(door.z-door.d/2))<1e-9)
  state.integrity[door.slot]=0
  Arena.select(state.map,state.integrity)
  assert.equal(Sim.mapRay(origin,0,0,3),null)
  assert.equal(Sim.mapRay({x:0,y:5,z:-2},0,0,5).type,'bell')
})

test('each arena has four unobstructed openings, accessible pads and a complete finite mesh',()=>{
  const layouts=new Set()
  for(const [map,world] of Arena.maps.entries()){
    const s=Sim.create(4,{map})
    assert.equal(Arena.index,map)
    // Without hit points the glass floors stand for good.
    assert.equal(Arena.boxes,world.whole)
    layouts.add(JSON.stringify(Arena.boxes))
    const g=new Graphics.Mesh()
    Arena.build(g)
    const mesh=g.packed()
    assert.ok(mesh.length>90000&&mesh.length%30===0&&mesh.every(Number.isFinite))
    for(const q of [...world.hazards,...world.pickups]){
      const dist=b=>Math.hypot(Math.max(0,Math.abs(q.x-b.x)-b.w/2),Math.max(0,Math.abs(q.z-b.z)-b.d/2))
      assert.ok(Arena.boxes.some(b=>Math.abs(b.y+b.h/2-q.y)<.001&&dist(b)===0))
      assert.ok(Arena.boxes.every(b=>b.y+b.h/2<=q.y+.001||b.y-b.h/2>=q.y+1.8||dist(b)>(q.r||.36)),JSON.stringify({map,q}))
    }
    for(let i=0;i<65;i++)Sim.step(s,s.players.map(()=>({forward:1})))
    for(const p of s.players){
      const spawn=world.spawns[p.id]
      assert.ok(Sim.stats[p.weapon]?.damage&&p.weapon!=='fists',JSON.stringify({map,weapon:p.weapon}))
      assert.ok(Math.hypot(spawn.x-p.x,spawn.z-p.z)>7.8)
    }
  }
  assert.equal(layouts.size,Arena.maps.length,'two maps share a layout')
})

test('Afterburn launch pads carry fighters onto upper decks',()=>{
  const map=3
  assert.equal(Arena.maps[map].hazards.length,2)
  for(const h of Arena.maps[map].hazards){
    const s=Sim.create(2,{map}),p=s.players[0]
    Object.assign(p,{x:h.x,z:h.z,y:h.y})
    assert.equal(h.type,'jump')
    p.vx=Math.sign(h.x)*8.5
    p.yaw=Math.sign(h.x)*Math.PI/2
    for(let i=0;i<48;i++)Sim.step(s,[{forward:1}])
    assert.ok(p.ground&&p.y>3.5)
  }
})

test('Last Train has a walk-through carriage and a separate roof route',()=>{
  const s=Sim.create(2,{map:1}),p=s.players[0]
  Object.assign(p,{x:-6,z:9,yaw:Math.PI/2})
  for(let t=0;t<86;t++)Sim.step(s,[{forward:1}])
  assert.ok(p.x>4.5&&p.y===0)
  Object.assign(p,{x:7.6,z:-10,yaw:0,vx:0,vz:0})
  for(let t=0;t<72;t++)Sim.step(s,[{forward:1}])
  assert.ok(p.ground&&p.y>3.5)
  assert.ok(!Sim.visible({x:0,y:1.55,z:0},{x:0,y:5.15,z:0}))
})

test('changing maps rebuilds static geometry and shadow depth once per switch',()=>{
  const uploads=[],themes=[],shadows=[]
  let fb=null
  const gl=new Proxy({
    STATIC_DRAW:'static', STREAM_DRAW:'dynamic', createFramebuffer:()=>({}),
    getShaderParameter:()=>true,getProgramParameter:()=>true,
    getUniformLocation:(p,name)=>name,uniform1i:(k,n)=>{if(k==='theme')themes.push(n)},
    bindFramebuffer:(k,v)=>{fb=v},drawArrays:(k,i,n)=>{if(fb)shadows.push(n)},
    bufferData:(k,buffer,mode)=>{if(mode==='static')uploads.push(buffer.length/10)}
  },{get:(o,k)=>o[k]??(()=>{})})
  const draw=Graphics.init({width:1600,height:900,getContext:()=>gl})
  for(const map of [0,1,1,2,3,3,0]){
    Arena.select(map)
    draw({x:0,y:1,z:0,pitch:0,yaw:0},new Graphics.Mesh(),null,0,[],[0,0,0,0],74)
  }
  assert.deepEqual(themes,[0,0,1,1,2,2,3,3,0,0])
  assert.equal(uploads.length,5)
  assert.deepEqual(shadows,uploads)
  assert.equal(uploads[0],uploads[4])
})

test('large levels keep all spawn pairs out of sight and give each a clear opening run',()=>{
  for(const map of Arena.maps.slice(1).map((_,i)=>i+1)){
    const s=Sim.create(4,{map})
    // Mini maps are small by design. They still hide every start.
    if(!Arena.maps[map].mini)assert.ok(Arena.extent>=30)
    if(map!==13&&!Arena.maps[map].mini)assert.ok(Arena.pickups.length>=18)
    for(let t=0;t<=48;t++){
      if(t%12===0)for(const a of s.players)for(const b of s.players){
        if(a.id>=b.id)continue
        assert.equal(Sim.visible({...a,y:a.y+a.eye},{...b,y:b.y+b.eye}),false,
          JSON.stringify({map,t,a:a.id,b:b.id}))
      }
      Sim.step(s,s.players.map(()=>({forward:1})))
    }
  }
})

test('Open Wide keeps the side lanes clear and preserves the four opening pickups',()=>{
  for(const loot of ['classic','wild','all','melee','guns','magic']){
    const s=Sim.create(4,{map:13,loot,seed:1}),pads=Arena.pickups.length,dealt=[...s.pickups,...s.gear]
    // Pads deal weapons or gear, and the large weapon sets fill every authored pad.
    assert.ok(dealt.length<=pads)
    if(['classic','wild','all'].includes(loot))assert.equal(dealt.length,pads)
    for(const pad of dealt)for(const side of [-1,1]){
      assert.ok(Math.hypot(pad.x-side*26,pad.z)>8,JSON.stringify({loot,pad}))
    }
    for(let t=0;t<36;t++)Sim.step(s,s.players.map(()=>({forward:1})))
    assert.ok(s.players.every(p=>p.weapon!=='fists'),loot)
  }
})

test('cross the siege bridge or take the sheltered route underneath',()=>{
  function run(map,x,z,yaw,n){
    const s=Sim.create(2,{map}),p=s.players[0]
    Object.assign(p,{x,z,yaw})
    for(let i=0;i<n;i++)Sim.step(s,[{forward:1}])
    assert.ok(p.ground&&Math.hypot(x-p.x,z-p.z)>10)
    return p
  }
  assert.ok(run(2,16.75,-10.8,0,81).y>4.7)
  assert.equal(run(2,17.5,0,-Math.PI/2,133).y,0)
})

test('Sunken Choir updraft supports entry in midair and releases onto a gallery',()=>{
  const s=Sim.create(2,{map:6}),p=s.players[0],a=Arena.hazards[0]
  Object.assign(p,{x:a.x,y:1.8,z:a.z,ground:false,vy:-5,yaw:Math.PI})
  for(let i=0;i<30;i++)Sim.step(s,[{}])
  assert.ok(p.y>6&&p.vy>0)
  for(let i=0;i<37;i++)Sim.step(s,[{forward:1}])
  assert.ok(p.ground&&Math.abs(p.y-4.8)<.001)
})

test('Switchback speed strips carry a fighter through the gorge in the marked direction',()=>{
  for(const a of Arena.maps[7].hazards){
    const s=Sim.create(2,{map:7}),p=s.players[0]
    Object.assign(p,{x:a.x,z:a.z})
    const events=[]
    for(let i=0;i<30;i++)events.push(...Sim.step(s,[{}]))
    assert.equal(events.filter(e=>e.travel==='boost').length,1)
    assert.ok((p.x-a.x)*a.dx+(p.z-a.z)*a.dz>9)
    assert.ok(p.ground)
  }
})

test('Parallax gates are reciprocal, preserve momentum and cannot loop while occupied',()=>{
  for(const [i,a] of Arena.maps[8].hazards.entries()){
    const s=Sim.create(2,{map:8}),p=s.players[0],exit=Arena.hazards[a.to]
    assert.equal(exit.to,i)
    assert.equal(exit.hue,a.hue)
    Object.assign(p,{x:a.x,y:a.y,z:a.z,vx:6,vz:1,yaw:.35})
    const events=Sim.step(s,[{}])
    assert.ok(p.vx>4&&p.vz>0&&p.yaw===.35)
    for(let t=0;t<90;t++)events.push(...Sim.step(s,[{}]))
    assert.ok(Math.hypot(p.x-exit.x,p.y-exit.y,p.z-exit.z)<.5)
    assert.equal(events.filter(e=>e.travel==='portal').length,1)
  }
})

test('expedition landmarks animate without changing their collision shapes',()=>{
  for(const map of Arena.maps.slice(6).map((_,i)=>i+6)){
    const m=Arena.select(map),before=JSON.stringify(m.boxes)
    const frame=t=>{const g=new Graphics.Mesh();m.animate(g,t);return g.packed()}
    const a=frame(0),b=frame(.33)
    assert.ok(a.every(Number.isFinite)&&b.every(Number.isFinite))
    assert.notDeepEqual(a,b)
    assert.equal(before,JSON.stringify(m.boxes))
  }
})

test('large arena previews have clearance, open space and a bounded static mesh',()=>{
  for(let i=9;i<Arena.maps.length;i++){
    const m=Arena.select(i),cam=m.preview,g=new Graphics.Mesh()
    assert.ok((m.mini||m.extent>=30)&&m.lights.length<=12)
    Arena.build(g)
    assert.ok(g.packed().length<720000,m.name)
    for(const drift of [-.036,0,.036])for(let d=0;d<5;d+=.25){
      const x=cam.x+d*Math.sin(cam.yaw+drift),y=cam.y+d*Math.sin(cam.pitch),z=cam.z+d*Math.cos(cam.yaw+drift)
      assert.ok(m.boxes.every(b=>Math.abs(b.x-x)>b.w/2+.16||Math.abs(b.y-y)>b.h/2+.24||Math.abs(b.z-z)>b.d/2+.16),m.name)
    }
    const area=m.boxes.reduce((a,b)=>a+(b.kind!=='rim'&&b.y>0&&b.y-b.h*.5<1.8?b.w*b.d:0),0)
    if(!m.mini)assert.ok(area<4*m.extent**2*.38,m.name)
  }
})

test('mini maps are small, stack storeys joined by ramps and doors, and some drop into the void',()=>{
  const minis=Arena.maps.filter(m=>m.mini)
  assert.ok(minis.length)
  const big=Arena.maps.filter(m=>!m.mini&&m.extent>18)
  for(const m of minis){
    assert.ok(m.tags.includes('mini'),m.name)
    assert.equal(m.tags.includes('void'),m.voidY!=null,m.name)
    assert.ok(m.extent<=18,m.name)
    assert.ok(m.plan.length>=2,m.name+' needs an upper storey')
    const parts=new Set(m.boxes.map(b=>b.part))
    for(const part of ['lintel','step'])assert.ok(parts.has(part),m.name+' has no '+part)
    assert.ok(parts.has('roof')||parts.has('deck')||m.floors?.length,m.name+' has no upper floor')
    assert.ok(m.boxes.filter(b=>b.part==='lintel').length>=12,m.name+' needs more doorways')
    // Several times as many doorways per square metre as any large arena.
    const doors=w=>w.boxes.filter(b=>b.part==='lintel').length/(4*w.extent**2)
    assert.ok(big.every(w=>doors(m)>3*doors(w)),m.name)
    assert.equal(Arena.maps.filter(w=>!w.mini&&w.tags?.includes('mini')).length,0)
  }
  assert.ok(minis.some(m=>m.voidY!=null))
})

test('maps carry only the new, mini and void tags, each matching the map',()=>{
  for(const m of Arena.maps){
    assert.deepEqual(m.tags,Arena.tagOrder.filter(t=>m.tags.includes(t)),m.name)
    assert.equal(m.tags.includes('void'),m.voidY!=null,m.name)
    assert.equal(m.tags.includes('mini'),!!m.mini,m.name)
    if(m.features)assert.ok(m.tags.includes('new'),m.name)
  }
  assert.deepEqual(Arena.tagOrder,['new','mini','void'])
  assert.ok(Arena.maps.some(m=>m.tags.includes('new')))
})

test('each new arena has a working local mechanic and a safe first weapon',()=>{
  for(let map=9;map<Arena.maps.length;map++){
    const w=Arena.maps[map]
    assert.equal(w.pickups.filter(p=>p.opening).length,4)
    for(const h of w.hazards){
      assert.ok(w.spawns.every(s=>Math.hypot(h.x-s.x,h.z-s.z)>h.r+7))
      const s=Sim.create(2,{map,props:true}),p=s.players[0]
      Object.assign(p,{x:h.x,y:h.y,z:h.z})
      if(h.type==='ice')p.vx=8
      const actions=Sim.step(s,[{}])
      switch(h.type){
      case 'portal':{
        const exit=w.hazards[h.to]
        assert.equal(exit.color,h.color)
        assert.equal(p.x,exit.x)
        assert.equal(p.z,exit.z)
        assert.ok(Math.abs(p.y-exit.y)<.001)
        break
      }
      case 'jump':case 'stream':assert.ok(!p.ground&&p.vy>2);break
      case 'boost':assert.ok(actions.some(e=>e.travel==='boost')&&p.vz*h.dz>20);break
      case 'petals':assert.ok(p.stealth>3);break
      case 'toast':assert.ok(!p.ground&&p.vy>17);break
      case 'ice':assert.ok(p.vx>7.8);break
      case 'lava':assert.ok(p.hp<100);break
      default:assert.fail(w.name)
      }
    }
  }
})

test('The Press has four walkable catwalk approaches and animated print lines',()=>{
  const map=Arena.maps.findIndex(m=>m.name==='The Press')
  for(const x of [-14,14])for(const side of [-1,1]){
    const s=Sim.create(2,{map}),p=s.players[0]
    Object.assign(p,{x,y:0,z:side*24.6,yaw:side===1?Math.PI:0})
    for(let i=0;i<80;i++)Sim.step(s,[{forward:1}])
    assert.ok(p.ground&&Math.abs(p.y-4.8)<.01&&Math.abs(p.z)<16)
  }
  const frame=t=>{
    const g=new Graphics.Mesh()
    Arena.maps[map].animate(g,t)
    const data=g.packed()
    assert.ok(data.length&&data.every(Number.isFinite))
    return data
  }
  assert.notDeepEqual(frame(0),frame(.33))
})
test('no weapon pad sits on a gate, so a teleport never lands on a pickup',()=>{
  Arena.maps.forEach((m,i)=>{
    for(const p of m.pickups)for(const h of m.hazards){
      if(h.type!=='portal')continue
      const flat=Math.hypot(p.x-h.x,p.z-h.z),rise=Math.abs((p.y||0)-(h.y||0))
      assert.ok(flat>h.r+1||rise>1.5,m.name+' '+p.type+' at '+p.x+','+p.z)
    }
  })
})

test('live pads stand apart, and small maps deal more weapons than gear',()=>{
  // Height counts double: a pad up on a ledge is a separate climb.
  const gap=(a,b)=>Math.hypot(a.x-b.x,2*(a.y-b.y),a.z-b.z)
  for(let map=0;map<Arena.maps.length;map++)for(const seed of [1,2,3]){
    const s=Sim.create(4,{map,seed}),pads=[...s.pickups,...s.gear],name=Arena.maps[map].name
    for(const [i,a] of pads.entries())for(const b of pads.slice(i+1))
      assert.ok(gap(a,b)>=8,name+' '+a.type+'/'+b.type+' '+gap(a,b).toFixed(1))
    // Every map deals at least one pad beyond its four openings.
    assert.ok(pads.length>4,name+' deals only its openings')
    // The four openings are weapons. At most a third of the rest is gear.
    assert.ok(s.gear.length*3<=pads.length-4,name+' '+s.gear.length+' gear of '+pads.length)
  }
})
