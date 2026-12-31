// Pharaoh's Crypt: a stepped pyramid with three rings of tunnels round a
// burial chamber. The routes in and between the levels work on foot.
const test=require('node:test'),assert=require('node:assert/strict')
const {load}=require('./support/load.cjs')
const {Arena,Sim,Bots}=load(['arena','sim','bots'])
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
const on=(p,y)=>p.ground&&Math.abs(p.y-y)<.01
const all=[0,1,2,3],northSouth=[0,2],eastWest=[1,3]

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
  // Every weapon but the starting pistols is inside the pyramid.
  for(const p of m.pickups)assert.equal(Math.max(Math.abs(p.x),Math.abs(p.z))<24,p.type!=='pistol',JSON.stringify(p))
  Arena.select(0)
})

// Each walk starts on the north face layout, turned to each listed face.
const walks=[
  ['ground portal into the lower ring',all,[7.5,27,0,Math.PI,170],p=>on(p,0)&&p.z<11.5&&p.z>11],
  ['stairwell up to the upper ring',all,[0,15,0,-Math.PI/2,120],p=>on(p,3.6)&&p.x<-7.5],
  ['stairwell hugging the ring side',all,[0,14.9,0,-Math.PI/2,120],p=>on(p,3.6)&&p.x<-7.5],
  ['stairwell on to the high ring',northSouth,[1.5,14.5,3.6,Math.PI/2,120],p=>on(p,7.2)&&p.x>9],
  ['high stairwell hugging the ring side',northSouth,[1.5,13.9,3.6,Math.PI/2,120],p=>on(p,7.2)&&p.x>9],
  ['north scaffold to the second terrace',[0],[2,21,3.6,Math.PI/2,51],p=>on(p,7.2)&&p.x>8.25],
  ['high portal into the top ring',[0],[0,19.5,7.2,Math.PI,120],p=>on(p,7.2)&&p.z<13.5],
  ['chamber stairs on to the gallery',all,[-1.5,6.5,0,Math.PI/2,90],p=>on(p,3.6)],
  ['door on to a balcony over the chamber',eastWest,[-3,12,7.2,Math.PI,40],p=>on(p,7.2)&&p.z<7.4],
  ["standing fighter stopped by the robbers' crawl",all,[-9.75,25.6,0,Math.PI,80],p=>p.z>24],
  ["crouching fighter through the robbers' crawl",all,[-9.75,25.6,0,Math.PI,100,{slide:true}],p=>p.z<21],
  ['upright step out of a treasury window',all,[-12.25,19.5,0,0,60],p=>p.ground&&p.z>25&&p.y<.01],
  ['upright step out of a top ring window',all,[-8,11.5,7.2,0,50],p=>on(p,7.2)&&p.z>16.5],
]
test('the routes in and between the levels work on foot',()=>{
  for(const [name,faces,[x,z,y,heading,n,input],ok] of walks)for(const k of faces){
    const p=walk(k,x,z,y,heading,n,input)
    assert.ok(ok(p),`${name}, face ${k}: ${JSON.stringify(p)}`)
  }
})

test('the summit shaft drops into the chamber, the tiers climb to it and the rocket waits on the lid',()=>{
  const summit=21.6
  let s=Sim.create(2,{map}),p=s.players[0]
  s.pickups=[]
  Object.assign(p,{x:-2.5,z:.4,y:summit,yaw:Math.PI/2})
  for(let i=0;i<120;i++)Sim.step(s,[{forward:i<14?1:0,yaw:Math.PI/2}])
  assert.ok(p.ground&&p.y<1.5&&Math.max(Math.abs(p.x),Math.abs(p.z))<7.5,JSON.stringify({x:p.x,y:p.y,z:p.z}))
  // Each tier stands 3.6 m above the terrace below: a jump and a climb.
  let y=7.2
  for(const z of [16,12,8,4]){
    s=Sim.create(2,{map});p=s.players[0]
    s.pickups=[]
    Object.assign(p,{x:-3,z:z+.9,y,yaw:Math.PI})
    let over=false
    for(let i=0;i<150&&!(p.ground&&p.y>y+3);i++){
      over||=p.y>=y+3.6
      Sim.step(s,[{forward:1,jump:!over,yaw:Math.PI}])
    }
    assert.ok(on(p,y+3.6),'climb from '+y+' ended at '+p.y.toFixed(2))
    y+=3.6
  }
  // The rocket sits on the sarcophagus lid, two steps up from the floor.
  const m=Arena.select(map),pad=m.pickups.find(q=>q.type==='rocket'&&Math.hypot(q.x,q.z)<2)
  const lid=m.boxes.find(b=>b.kind==='coffin')
  assert.ok(pad&&Math.abs(pad.y-(lid.y+lid.h/2))<1e-9)
  s=Sim.create(2,{map});p=s.players[0]
  s.pickups=[]
  Object.assign(p,{x:0,z:-4,y:0,yaw:0,vx:0,vz:0})
  for(let i=0;i<22;i++)Sim.step(s,[{forward:1,yaw:0}])
  assert.ok(on(p,1.2),JSON.stringify({x:p.x,y:p.y,z:p.z}))
  Arena.select(0)
})

test('sightlines: the ring wall hides the chamber door, the shaft opens to the sky and the windows look out',()=>{
  Arena.select(map)
  for(let k=0;k<4;k++){
    // From a portal mouth there is no straight line into the burial chamber.
    for(const x of [6.4,7.5,8.6]){
      const [u,v]=turn(k,x,24.5)
      assert.ok(!Sim.visible({x:u,y:1.6,z:v},{x:0,y:1.6,z:0}))
    }
    for(const [x,z,y] of [[-12.25,20,1.65],[-8,12,8.9]]){
      const [a,b]=turn(k,x,z),[c,d]=turn(k,x,z+8)
      assert.ok(Sim.visible({x:a,y,z:b},{x:c,y,z:d}),JSON.stringify({k,x,z}))
    }
  }
  assert.ok(Sim.visible({x:.4,y:2,z:-1.6},{x:.4,y:21.6+3,z:.4}))
  Arena.select(0)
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
