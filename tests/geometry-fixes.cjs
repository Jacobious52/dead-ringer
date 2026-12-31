const test=require('node:test')
const assert=require('node:assert/strict')
const {load}=require('./support/load.cjs')
const {Models,Sim,Arena}=load(['arena','sim','render','looks','models'])

test('each Last Train route map sits flush within its wall between doorways',()=>{
  const world=Arena.select(1)
  const signs=[]
  Arena.build({
    box(x,y,z,w,h,d){if(y===1.59&&h===1.82)signs.push({x,z,w,d})},
    cyl(){},bar(){},group(){}
  })
  assert.equal(signs.length,4)
  for(const sign of signs){
    const side=Math.sign(sign.x)
    const back=side*sign.x+sign.w/2
    const wall=world.boxes.find(b=>b.kind==='wall'&&side*b.x-b.w/2===11&&
      Math.abs(sign.z-b.z)+sign.d/2<=b.d/2-.19)
    assert.ok(wall,JSON.stringify(sign))
    assert.ok(Math.abs(back-11)<1e-9)
  }
})

test('hands, pages and weapon grips never use the tiled plank material',()=>{
  const p=Sim.create(2).players[0]
  for(const weapon of Object.keys(Sim.stats)){
    p.weapon=weapon
    for(const age of [.16,.94]){
      const mesh=Models.view(p,0,0,0,0,0,{age}).packed()
      for(let i=9;i<mesh.length;i+=10)assert.notEqual(mesh[i],3,weapon)
    }
  }
})

test('Encore and After Hours spawn shelters block shots through the joint and keep both exits walkable',()=>{
  const shelters=["Etcher's Staircase",'Sugar Badlands','Powder Keg',"Bird's Nest",'Knife Edge','Spin Cycle',
    'Tilt City','Pressure Dome','Petal Shrine','Sunny Side Up','Gold Rush','Thunderhead']
  for(const name of shelters){
    const map=Arena.maps.findIndex(m=>m.name===name),world=Arena.select(map)
    for(const spawn of world.spawns){
      // The opening sprint goes towards smaller u. Larger v is outwards.
      const turn=Math.abs(spawn.x)>Math.abs(spawn.z)
      const at=(u,v,y=0)=>({x:Math.sign(spawn.x)*(turn?v:u),z:Math.sign(spawn.z)*(turn?u:v),y})
      const where=name+' at '+spawn.x+','+spawn.z
      // Even a crack too small for the layout checker can let shots through.
      assert.ok(!Sim.visible(at(11,22.01,1.55),at(16,22.01,1.55)),where+' leaks fire')
      // Walk past the free end of the screen, then try the lane behind the cap.
      const routes=[[at(24.25,23),at(24.25,19)],[at(16,28.25),at(11.5,28.25)]]
      // The reef must not force a fighter sideways off the top of the screen.
      if(name==='Pressure Dome')routes.push([at(19,21.55,3.6),at(14,21.55,3.6)])
      for(const [start,end] of routes){
        const s=Sim.create(1,{map,solo:true}),p=s.players[0]
        Object.assign(p,start,{yaw:Math.atan2(end.x-start.x,end.z-start.z)})
        const distance=()=>Math.hypot(p.x-end.x,p.z-end.z)
        for(let i=0;i<50&&distance()>.15;i++)Sim.step(s,[{forward:1}])
        assert.ok(p.ground&&p.y===end.y&&distance()<=.15,where+' blocked towards '+end.x+','+end.z)
      }
    }
  }
})

test('Afterburn stairs leave both a side lane and a turning space at the foot of each flight',()=>{
  const map=Arena.maps.findIndex(m=>m.name==='Afterburn')
  const boxes=Arena.maps[map].boxes
  const stairs=boxes.filter(b=>b.kind==='step'),posts=boxes.filter(b=>b.kind==='support')
  assert.ok(stairs.length&&posts.length)
  for(const stair of stairs){
    assert.ok(15-Math.abs(stair.x)-stair.w/2>=1.2)
    assert.ok(17-Math.abs(stair.z)-stair.d/2>=2)
    for(const post of posts)assert.ok(Math.abs(post.z-stair.z)>=(post.d+stair.d)/2)
  }
  for(const side of [-1,1])for(const end of [-1,1]){
    const s=Sim.create(2,{map}),p=s.players[0]
    Object.assign(p,{x:side*12,z:end*16.4,yaw:end<0?0:Math.PI})
    for(let i=0;i<80&&Math.abs(p.z)>9;i++)Sim.step(s,[{forward:1}])
    assert.ok(p.ground&&Math.abs(p.z)<=9&&Math.abs(p.y-3.9)<.001)
  }
})

for(const name of ['Frostline','Night Market'])test(name+' spawns open into a three-metre lane',()=>{
  const map=Arena.maps.findIndex(m=>m.name===name)
  const state=Sim.create(4,{map})
  for(const player of state.players){
    const side=Math.sign(player.x),end=Math.sign(player.z)
    const gates=Arena.maps[map].boxes.filter(b=>b.kind==='gate'&&Math.sign(b.x)===side&&Math.sign(b.z)===end)
    const front=gates.find(b=>b.w>b.d),inner=gates.find(b=>b.d>b.w&&Math.abs(b.z)>20)
    assert.equal(Math.abs(front.x)-front.w/2-(Math.abs(inner.x)+inner.w/2),3)
    assert.equal(Arena.extent-(Math.abs(front.z)+front.d/2),7)
  }
  for(let t=0;t<60;t++)Sim.step(state,state.players.map(p=>({forward:Math.abs(p.x)>15.5?1:0})))
  assert.ok(state.players.every(p=>p.weapon!=='fists'&&Math.abs(p.x-15.5*Math.sign(p.x))<1))
  const exits=state.players.map(p=>({yaw:p.z<0?0:Math.PI,forward:1}))
  for(let t=0;t<66;t++)Sim.step(state,exits)
  assert.ok(state.players.every(p=>p.ground&&Math.abs(p.z)<20))
})

test('Frostline leaves room to approach both viaduct staircases from behind',()=>{
  const map=Arena.maps.findIndex(m=>m.name==='Frostline')
  for(const side of [-1,1]){
    const state=Sim.create(1,{map,solo:true}),player=state.players[0]
    const boxes=Arena.maps[map].boxes
    const firstStep=boxes.find(b=>b.kind==='step'&&Math.sign(b.x)===side)
    const gate=boxes.find(b=>b.kind==='gate'&&b.z===0&&Math.sign(b.x)===side)
    const foot=Math.abs(firstStep.x)+firstStep.w/2
    assert.ok(Math.abs(gate.x)-gate.w/2-foot>=2.75)
    Object.assign(player,{x:side*(foot+2),z:0,yaw:-side*Math.PI/2})
    for(let t=0;t<100;t++)Sim.step(state,[{forward:1}])
    assert.ok(player.ground&&Math.abs(player.y-4.2)<.001&&Math.abs(player.x)<12)
  }
})

test('Night Market leaves a clear two-metre approach at the foot of both roof stairs',()=>{
  const map=Arena.maps.findIndex(m=>m.name==='Night Market')
  for(const side of [-1,1]){
    const state=Sim.create(1,{map,solo:true}),player=state.players[0]
    const world=Arena.maps[map],firstStep=world.boxes.find(b=>b.kind==='step'&&b.x===side*9)
    const foot=Math.abs(firstStep.z)+firstStep.d/2
    const approach=foot+2
    const gates=world.boxes.filter(b=>b.kind==='gate')
    assert.ok(gates.every(b=>Math.abs(b.x-firstStep.x)>=b.w/2+firstStep.w/2||
      Math.abs(b.z+side*(foot+1))>=b.d/2+1))
    Object.assign(player,{x:side*9,z:-side*approach,yaw:side>0?0:Math.PI})
    for(let t=0;t<90;t++)Sim.step(state,[{forward:1}])
    assert.ok(player.ground&&Math.abs(player.y-4.2)<.001)
  }
})

test('Night Market stall fronts face the lane and leave room to run between each pair',()=>{
  const map=Arena.maps.findIndex(m=>m.name==='Night Market')
  const world=Arena.select(map)
  const headings=[]
  Arena.build({
    box(){},cyl(){},bar(){},group([x,,z],yaw){if(Math.abs(z)===18)headings.push({x,z,yaw})}
  })
  assert.equal(headings.length,4)
  for(const end of [-1,1]){
    const z=end*18
    const stalls=world.boxes.filter(b=>b.kind==='stall'&&b.z===z)
    assert.equal(stalls.length,2)
    assert.ok(stalls.every(b=>Math.abs(b.x)-b.w/2>=2.2&&b.w===2&&b.d===4))
    for(const stall of stalls){
      assert.ok(headings.some(h=>h.x===stall.x&&h.z===z&&h.yaw===Math.sign(stall.x)*Math.PI/2))
    }
    const state=Sim.create(1,{map,solo:true}),player=state.players[0]
    Object.assign(player,{x:1.507,z:end*15.8,yaw:end>0?0:Math.PI})
    for(let t=0;t<42;t++)Sim.step(state,[{forward:1}])
    assert.ok(player.ground&&Math.abs(player.z)>20)
  }
})

test('open and curled fingers share vertices across the glove and fingertip joints',()=>{
  const p=Sim.create(2).players[0]
  for(const t of [0,.072,.125]){
    const mesh=Models.view(p,0,0,0,0,0,{swing:{t,total:.42}}).packed()
    const colors=new Map()
    for(let i=0;i<mesh.length;i+=10){
      const rgb=mesh.slice(i+6,i+9).reduce((v,x)=>v*256+Math.round(x*255),0)
      if(!colors.has(rgb))colors.set(rgb,new Set())
      colors.get(rgb).add(mesh.slice(i,i+3).join())
    }
    const common=(a,b)=>[...colors.get(a)].filter(v=>colors.get(b).has(v)).length
    // Each of eight fingers has a bevelled eight-sided cross-section.
    assert.equal(common(0x773723,0xc37a50),64)
    assert.equal(common(0xc37a50,0xdf9563),80) // includes two thumbs
  }
})
