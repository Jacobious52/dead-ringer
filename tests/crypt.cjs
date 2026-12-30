// Pharaoh's Crypt: a stepped pyramid with three rings of tunnels round a
// burial chamber. The routes in and between the levels work on foot.
const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict')
const {Arena,Sim,Bots}=new Function(['arena','sim','bots'].map(f=>fs.readFileSync(path.join(__dirname,'../src/'+f+'.js'),'utf8')).join('\n;')+';return {Arena,Sim,Bots}')()
const map=Arena.maps.findIndex(m=>m.name==="Pharaoh's Crypt")
// The layout is drawn on the north face and turned a quarter at a time.
const turn=(k,x,z)=>[[x,z],[z,-x],[-x,-z],[-z,x]][k]
function walk(k,x,z,y,heading,n,input={}){
  const s=Sim.create(2,{map}),p=s.players[0],[u,v]=turn(k,x,z),[a,b]=turn(k,Math.sin(heading),Math.cos(heading))
  const yaw=Math.atan2(a,b)
  s.pickups=[]
  Object.assign(p,{x:u,z:v,y,yaw,vx:0,vz:0})
  for(let i=0;i<n;i++)Sim.step(s,[{forward:1,yaw,...input}])
  // Report the end point back in the north face's frame.
  const back=turn((4-k)%4,p.x,p.z)
  return {x:back[0],z:back[1],y:p.y,ground:p.ground}
}

test("Pharaoh's Crypt reaches all three rings, both galleries, the treasuries and the terraces from every start",()=>{
  assert.ok(map>0)
  const m=Arena.select(map),nav=Bots.navigation()
  // Chamber floor, gallery, lower, upper and high rings, treasury, first
  // terrace, terrace portal, stair landing.
  const spots=[[0,3.5,0],[-6.5,6.5,3.6],[0,12.5,0],[0,12.25,3.6],[0,11.75,7.2],[-13,19,0],[0,22,3.6],[0,17,3.6],[-9,15,3.6]]
  for(const start of m.spawns){
    nav.flood(start)
    for(let k=0;k<4;k++)for(const [x,z,y] of [...spots,...(k%2?[]:[[0,6.5,7.2]]),...(k?[]:[[0,18,7.2],[0,14.5,7.2]])]){
      const [u,v]=turn(k,x,z),p={x:u,y,z:v}
      assert.ok(nav.range(p)<Infinity&&Math.abs(nav.height(p)-y)<.01,JSON.stringify({start,k,x,z,y}))
    }
  }
  Arena.select(0)
})

test('only the starting pistols are outside the pyramid',()=>{
  for(const p of Arena.maps[map].pickups){
    const inside=Math.max(Math.abs(p.x),Math.abs(p.z))<24
    assert.equal(inside,p.type!=='pistol',JSON.stringify(p))
  }
})

test('a ground portal leads into the lower ring, and the ring wall hides the chamber door',()=>{
  for(let k=0;k<4;k++){
    const p=walk(k,7.5,27,0,Math.PI,170)
    assert.ok(p.ground&&p.y===0&&p.z<11.5&&p.z>11,JSON.stringify(p))
  }
  // From the portal mouth there is no straight line into the burial chamber.
  for(let k=0;k<4;k++)for(const x of [6.4,7.5,8.6]){
    const [u,v]=turn(k,x,24.5),[a,b]=turn(k,0,0)
    assert.ok(!Sim.visible({x:u,y:1.6,z:v},{x:a,y:1.6,z:b}))
  }
})

test('the stairwells climb from the lower ring to the upper ring, and north and south on to the high ring',()=>{
  for(let k=0;k<4;k++){
    const p=walk(k,0,15,0,-Math.PI/2,120)
    assert.ok(p.ground&&Math.abs(p.y-3.6)<.01&&p.x<-7.5,JSON.stringify(p))
  }
  for(const k of [0,2]){
    const p=walk(k,1.5,14.5,3.6,Math.PI/2,120)
    assert.ok(p.ground&&Math.abs(p.y-7.2)<.01&&p.x>9,JSON.stringify(p))
  }
})

test('the north scaffold climbs to the high portal on the second terrace',()=>{
  // Second flight on the first terrace, then in through the high portal.
  const up=walk(0,2,21,3.6,Math.PI/2,51)
  assert.ok(up.ground&&Math.abs(up.y-7.2)<.01&&up.x>8.25,JSON.stringify(up))
  const p=walk(0,0,19.5,7.2,Math.PI,120)
  assert.ok(p.ground&&Math.abs(p.y-7.2)<.01&&p.z<13.5,JSON.stringify(p))
})

test('the chamber stairs climb from the floor onto the gallery',()=>{
  for(let k=0;k<4;k++){
    const p=walk(k,-1.5,6.5,0,Math.PI/2,90)
    assert.ok(p.ground&&Math.abs(p.y-3.6)<.01,JSON.stringify(p))
  }
})

test("only a crouching fighter gets through the robbers' crawl",()=>{
  for(let k=0;k<4;k++){
    const standing=walk(k,-9.75,25.6,0,Math.PI,80)
    assert.ok(standing.z>24,JSON.stringify(standing))
    const crouched=walk(k,-9.75,25.6,0,Math.PI,100,{slide:true})
    assert.ok(crouched.z<21,JSON.stringify(crouched))
  }
})

test('the summit is open: step into the shaft and fall into the burial chamber',()=>{
  const s=Sim.create(2,{map}),p=s.players[0],summit=21.6
  s.pickups=[]
  Object.assign(p,{x:-2.5,z:.4,y:summit,yaw:Math.PI/2})
  for(let i=0;i<120;i++)Sim.step(s,[{forward:i<14?1:0,yaw:Math.PI/2}])
  assert.ok(p.ground&&p.y<1.5&&Math.max(Math.abs(p.x),Math.abs(p.z))<7.5,JSON.stringify({x:p.x,y:p.y,z:p.z}))
  // And from the chamber you can see straight up and out of it.
  assert.ok(Sim.visible({x:.4,y:2,z:-1.6},{x:.4,y:summit+3,z:.4}))
})

test('east and west the high ring opens through a door on to a balcony over the chamber',()=>{
  for(const k of [1,3]){
    const p=walk(k,-3,12,7.2,Math.PI,40)
    assert.ok(p.ground&&Math.abs(p.y-7.2)<.01&&p.z<7.4,JSON.stringify(p))
  }
})

test('the tiers can be climbed from terrace to summit by jumping and mantling',()=>{
  // Each tier stands 3.6 m above the terrace below: a jump and a climb.
  let y=7.2
  for(const z of [16,12,8,4]){
    const s=Sim.create(2,{map}),p=s.players[0]
    s.pickups=[]
    Object.assign(p,{x:-3,z:z+.9,y,yaw:Math.PI})
    let over=false
    for(let i=0;i<150&&!(p.ground&&p.y>y+3);i++){
      over||=p.y>=y+3.6
      Sim.step(s,[{forward:1,jump:!over,yaw:Math.PI}])
    }
    assert.ok(p.ground&&Math.abs(p.y-(y+3.6))<.01,'climb from '+y+' ended at '+p.y.toFixed(2))
    y+=3.6
  }
})

test('every step has clear headroom over its footprint and half a metre either side',()=>{
  // A fighter climbing at the edge of a flight must not meet a ceiling.
  const m=Arena.maps[map],steps=m.boxes.filter(b=>b.kind==='step'||b.kind==='planks')
  for(const s of steps){
    const top=s.y+s.h/2
    for(const b of m.boxes){
      if(steps.includes(b))continue
      const low=b.y-b.h/2
      if(low<=top+.01||low>=top+2.3)continue
      // Where the widened step and the box overlap, is there open air
      // under the box? A wall split into stacked boxes is not a ceiling.
      const x0=Math.max(s.x-s.w/2-.5,b.x-b.w/2),x1=Math.min(s.x+s.w/2+.5,b.x+b.w/2)
      const z0=Math.max(s.z-s.d/2-.5,b.z-b.d/2),z1=Math.min(s.z+s.d/2+.5,b.z+b.d/2)
      if(x1-x0<1e-6||z1-z0<1e-6)continue
      const at={x:(x0+x1)/2,y:low-.05,z:(z0+z1)/2}
      const wall=m.boxes.some(o=>o!==b&&Math.abs(at.x-o.x)<o.w/2&&Math.abs(at.z-o.z)<o.d/2&&Math.abs(at.y-o.y)<o.h/2)
      assert.ok(wall,'step at '+s.x+','+s.z+' top '+top.toFixed(1)+' under '+b.kind+' at '+low.toFixed(1))
    }
  }
})

test('a fighter hugging the ring side of each stairwell climbs without a bump',()=>{
  for(let k=0;k<4;k++){
    const p=walk(k,0,14.9,0,-Math.PI/2,120)
    assert.ok(p.ground&&Math.abs(p.y-3.6)<.01&&p.x<-7.5,JSON.stringify(p))
  }
  for(const k of [0,2]){
    const p=walk(k,1.5,13.9,3.6,Math.PI/2,120)
    assert.ok(p.ground&&Math.abs(p.y-7.2)<.01&&p.x>9,JSON.stringify(p))
  }
})

test('treasury and high ring windows look out over the sand and terraces',()=>{
  for(let k=0;k<4;k++){
    for(const [x,z,y] of [[-12.25,20,1.65],[-8,12,8.9]]){
      const [a,b]=turn(k,x,z),[c,d]=turn(k,x,z+8)
      assert.ok(Sim.visible({x:a,y,z:b},{x:c,y,z:d}),JSON.stringify({k,x,z}))
    }
  }
})

test('a fighter steps through the windows upright, without jumping or crouching',()=>{
  for(let k=0;k<4;k++){
    const out=walk(k,-12.25,19.5,0,0,60)
    assert.ok(out.ground&&out.z>25&&out.y<.01,JSON.stringify({k,out}))
    const terrace=walk(k,-8,11.5,7.2,0,50)
    assert.ok(terrace.ground&&terrace.z>16.5&&Math.abs(terrace.y-7.2)<.01,JSON.stringify({k,terrace}))
  }
})

test('the rocket waits on the sarcophagus lid, up two steps at its foot',()=>{
  const m=Arena.select(map),pad=m.pickups.find(p=>p.type==='rocket'&&Math.hypot(p.x,p.z)<2)
  const lid=m.boxes.find(b=>b.kind==='coffin')
  assert.ok(pad&&Math.abs(pad.y-(lid.y+lid.h/2))<1e-9)
  // Walk up from the tomb floor south of the dais onto the lid.
  const s=Sim.create(2,{map}),p=s.players[0]
  s.pickups=[]
  Object.assign(p,{x:0,z:-4,y:0,yaw:0,vx:0,vz:0})
  for(let i=0;i<22;i++)Sim.step(s,[{forward:1,yaw:0}])
  assert.ok(p.ground&&Math.abs(p.y-1.2)<.01,JSON.stringify({x:p.x,y:p.y,z:p.z}))
})
