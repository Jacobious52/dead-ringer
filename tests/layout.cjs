const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict')
const {Sim,Arena}=new Function(['arena','sim'].map(f=>fs.readFileSync(path.join(__dirname,'../src/'+f+'.js'),'utf8')).join('\n;')+';return {Sim,Arena}')()
const top=b=>b.y+b.h/2,bottom=b=>b.y-b.h/2

test('a round column stops a fighter at its curved face and lets a glancing run slide past',()=>{
  const map=Arena.maps.findIndex(m=>m.name==='Frostline')
  const drum=Arena.maps[map].boxes.find(b=>b.r&&b.kind==='pillar'&&b.x>0&&b.z>0&&b.r>1)
  for(const [offset,passes] of [[0,false],[.9,true]]){
    const s=Sim.create(2,{map}),p=s.players[0]
    Object.assign(p,{x:drum.x+offset,z:drum.z-4,yaw:0})
    for(let i=0;i<90;i++){
      Sim.step(s,[{forward:1}])
      assert.ok(Math.hypot(p.x-drum.x,p.z-drum.z)>=drum.r+.36-1e-6)
    }
    assert.equal(p.z>drum.z+drum.r,passes,'offset '+offset+' ended at '+p.x.toFixed(2)+','+p.z.toFixed(2))
  }
  // The corner of the bounding square is open air, the face is solid.
  const eye={x:drum.x-drum.r-1,y:1,z:drum.z-drum.r-1}
  assert.ok(Sim.visible(eye,{x:drum.x-drum.r*.95,y:1,z:drum.z-drum.r*.95}))
  assert.ok(!Sim.visible(eye,{x:drum.x+drum.r+1,y:1,z:drum.z+drum.r+1}))
})

test('drawn spires, roofs and treetops are solid',()=>{
  const capped=['Frostline','Night Market','Sunken Choir','Switchback','Parallax','Sky Temple','Mirewood','Hexspire']
  for(const name of capped){
    const map=Arena.maps.findIndex(m=>m.name===name),m=Arena.select(map)
    const caps=m.boxes.filter(b=>b.kind==='cap')
    assert.ok(caps.length,name)
    for(const b of caps){
      // Each cap blocks a shot through its middle.
      const reach=(b.r||Math.min(b.w,b.d)/2)+1
      const across=b.r||b.d<=b.w?{x:0,z:reach}:{x:reach,z:0}
      assert.ok(!Sim.visible({x:b.x-across.x,y:b.y,z:b.z-across.z},{x:b.x+across.x,y:b.y,z:b.z+across.z}),name)
    }
  }
  Arena.select(0)
})

test('weapon pads keep their distance and every arena has a high ground pad',()=>{
  const peaks=[]
  for(const m of Arena.maps){
    for(const [i,a] of m.pickups.entries())for(const b of m.pickups.slice(i+1))
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z,2*(a.y-b.y))>=6.5,m.name+' '+a.type+' '+b.type)
    peaks.push(Math.max(...m.pickups.map(p=>p.y)))
    assert.ok(peaks.at(-1)>=2,m.name)
  }
  // Some arenas stay low, several climb three storeys or more.
  assert.ok(peaks.filter(y=>y<=4).length>=3)
  assert.ok(peaks.filter(y=>y>=8).length>=5)
})

test('arenas differ in footprint and in how much of the floor is built on',()=>{
  const extents=new Set(Arena.maps.map(m=>m.extent||18))
  assert.ok(extents.size>=6)
  const built=Arena.maps.slice(9).map(m=>m.boxes.reduce((a,b)=>a+(b.kind!=='rim'&&b.kind!=='cap'&&b.y>0&&bottom(b)<1.8?b.w*b.d:0),0)/(4*m.extent**2))
  assert.ok(Math.max(...built)-Math.min(...built)>.12)
  assert.ok(Arena.maps.filter(m=>m.boxes.some(b=>b.r&&b.kind!=='cap')).length>=12)
})

test('cover is plentiful, fits its doorway, and sits flush to a wall or clear of it',()=>{
  const kinds=new Set()
  for(const m of Arena.maps){
    assert.ok(m.props.length>=9&&m.props.length<=31,m.name)
    const solids=m.boxes.filter(b=>top(b)>.05&&bottom(b)<2.5&&!b.r)
    // Glass floors share the hit point table but are not ground cover.
    const cover=m.props.filter(p=>!p.floor)
    for(const p of cover.slice(m.name==='Bell Foundry'?4:0)){
      kinds.add(p.kind)
      const fitted=p.kind==='door'||p.kind==='glass'
      for(const b of solids.concat(cover.filter(o=>o!==p))){
        const gx=Math.abs(p.x-b.x)-(p.w+b.w)/2,gz=Math.abs(p.z-b.z)-(p.d+b.d)/2
        // A slot is a gap beside a face the cover overlaps. Corners are open.
        const slot=gz<-1e-6&&gx>=.08&&gx<2.2||gx<-1e-6&&gz>=.08&&gz<2.2
        assert.ok(!slot,m.name+' '+p.kind+' at '+p.x+','+p.z+' leaves a slot beside '+(b.kind||'box'))
      }
      if(fitted){
        // Both jambs meet full-height masonry.
        const ends=[-1,1].map(e=>({x:p.x+(p.side?0:e*(p.span/2+.2)),z:p.z+(p.side?e*(p.span/2+.2):0)}))
        for(const e of ends)assert.ok(m.boxes.some(b=>top(b)>=2.3&&bottom(b)<=.3&&Math.abs(e.x-b.x)<=b.w/2&&Math.abs(e.z-b.z)<=b.d/2),m.name+' '+p.kind)
      }
      for(const s of m.spawns)assert.ok(Math.hypot(s.x-p.x,s.z-p.z)>=7,m.name)
    }
  }
  for(const k of ['door','glass','crate','box','stack','barrel'])assert.ok(kinds.has(k),k)
})

test('upper tiers added to the older arenas can be climbed by jumping and mantling',()=>{
  const climbs=[['Afterburn',0,3.9,-8,0,7],['Frostline',15,3,7.5,0,5.6],['Frostline',16.5,0,4,0,3],['Parallax',12.25,0,7.3,0,3],['Switchback',20,4.8,6.6,Math.PI,6.4],['Switchback',20,6.4,4.2,Math.PI,8]]
  for(const [name,x,y,z,yaw,goal] of climbs){
    const s=Sim.create(2,{map:Arena.maps.findIndex(m=>m.name===name)}),p=s.players[0]
    Object.assign(p,{x,y,z,yaw})
    let landed=false,over=false
    for(let i=0;i<150&&!landed;i++){
      over||=p.y>=goal
      Sim.step(s,[{forward:1,jump:!over}])
      landed=p.ground&&Math.abs(p.y-goal)<.01
    }
    assert.ok(landed,name+' '+goal)
  }
})
