const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'), path=require('node:path')
const code=['arena','sim','render'].map(n=>fs.readFileSync(path.join(__dirname,'..','src',n+'.js'),'utf8')).join('\n;\n')
const {Arena,Sim,Graphics}=new Function(code+';return {Arena,Sim,Graphics}')()

test('each arena has four unobstructed openings, accessible pads and a complete finite mesh',()=>{
  assert.equal(Arena.maps.length,4)
  const layouts=new Set()
  for(const [map,world] of Arena.maps.entries()){
    const s=Sim.create(4,{map})
    assert.equal(Arena.index,map)
    assert.equal(Arena.boxes,world.boxes)
    layouts.add(JSON.stringify(Arena.boxes))
    const g=new Graphics.Mesh()
    Arena.build(g)
    const mesh=g.packed()
    assert.ok(mesh.length>90000&&mesh.length%30===0&&mesh.every(Number.isFinite))
    for(const q of [...world.hazards,...world.pickups]){
      const dist=b=>Math.hypot(Math.max(0,Math.abs(q.x-b.x)-b.w/2),Math.max(0,Math.abs(q.z-b.z)-b.d/2))
      assert.ok(Arena.boxes.some(b=>Math.abs(b.y+b.h/2-q.y)<.001&&dist(b)===0))
      assert.ok(Arena.boxes.every(b=>b.y+b.h/2<=q.y+.001||dist(b)>(q.r||.36)))
    }
    for(let i=0;i<60;i++)Sim.step(s,s.players.map(()=>({forward:1})))
    for(const p of s.players){
      const spawn=world.spawns[p.id]
      assert.equal(p.weapon,'pistol')
      assert.ok(Math.hypot(spawn.x-p.x,spawn.z-p.z)>7.8)
    }
  }
  assert.equal(layouts.size,4)
})

test('ice retains speed, lava burns periodically and launch pads carry fighters onto upper decks',()=>{
  for(const [map,world] of Arena.maps.entries())for(const h of world.hazards){
    const s=Sim.create(2,{map}),p=s.players[0]
    Object.assign(p,{x:h.x,z:h.z,y:h.y})
    if(h.type==='ice'){
      p.vx=7
      for(let i=0;i<6;i++)Sim.step(s,[])
      assert.ok(p.vx>6)
    }else if(h.type==='lava'){
      Sim.step(s,[])
      const first=p.hp
      assert.ok(first<100&&first>0)
      Sim.step(s,[])
      assert.equal(p.hp,first)
      for(let i=0;i<25;i++)Sim.step(s,[])
      assert.ok(p.hp<first)
    }else{
      assert.equal(h.type,'jump')
      p.vx=Math.sign(h.x)*8.5
      p.yaw=Math.sign(h.x)*Math.PI/2
      for(let i=0;i<48;i++)Sim.step(s,[{forward:1}])
      assert.ok(p.ground&&p.y>3.5&&p.weapon!=='fists')
    }
  }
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
