const {readFileSync}=require('node:fs'),{join}=require('node:path')
const assert=require('node:assert/strict'),test=require('node:test')
const code=['arena','sim','render','online'].map(f=>readFileSync(join(__dirname,'../src',f+'.js'),'utf8')).join('\n;')
let socket
class Wire {
  constructor(){socket=this;this.readyState=1;this.bufferedAmount=0}
  send(){}
  close(){}
}
const {Sim,Arena,Graphics,Online}=new Function('location','WebSocket',code+';return {Sim,Arena,Graphics,Online}')(
  {protocol:'https:',host:'example.org'},Wire)
const dt=1/60
function setup(map,t,x,z,props=true){
  const s=Sim.create(1,{map,props})
  if(props)s.cycleTime=t
  s.pickups=[]
  Object.assign(s.players[0],{x,z})
  return s
}
function run(s,n,cmd={}){
  const events=[],p=s.players[0],copy=JSON.parse(JSON.stringify(p))
  for(let i=0;i<n;i++){
    events.push(...Sim.step(s,[cmd]))
    Sim.predict(copy,cmd,dt,undefined,s.fields,s.players,s.cycleTime)
    for(const k of ['x','y','z','vx','vy','vz','ground','trainPass','tidePass','ventAlarm'])
      assert.equal(copy[k],p[k],k+' tick '+i)
  }
  return events.filter(e=>e.type==='environment').map(e=>e.kind)
}
test('Last Train signals early, launches once in travel direction and can be jumped',()=>{
  for(const side of [-1,1])for(const pass of [0,1]){
    const s=setup(1,pass*9+3,0,side*31.75),p=s.players[0]
    assert.deepEqual(run(s,90),['signal'])
    assert.deepEqual(run(s,89),['train'])
    assert.ok(p.vx*side*(pass?-1:1)>16&&p.y>1&&p.hp===100)
    assert.deepEqual(run(s,55),[])
    const jump=setup(1,pass*9+5.65,0,side*31.75)
    assert.deepEqual(run(jump,24,{jump:true}),['signal'])
    assert.ok(jump.players[0].y>1.24)
  }
})
test('express trains emerge through clear tunnel mouths and disappear behind the back walls',()=>{
  const s=setup(1,0,0,31.75)
  for(const side of [-1,1])for(const end of [-1,1]){
    for(const z of [30.78,32.72])for(const y of [.12,1.25]){
      const hit=Sim.mapRay({x:18*end,y,z:z*side},end*Math.PI/2,0,10)
      assert.equal(hit?.box?.kind,'tunnelShadow')
      assert.ok(Math.abs(hit.point.x-24*end)<1e-9)
    }
  }
  const trainPositions=x=>{
    const positions=[]
    Arena.weather({box(){},group(position){positions.push(position)}},s,(6+x/17))
    return positions
  }
  assert.equal(trainPositions(-25.5).length,2)
  assert.equal(trainPositions(25.5).length,2)
  assert.deepEqual(trainPositions(-26.6),[])
  assert.deepEqual(trainPositions(26.6),[])
})
test('Sunken Choir tides extinguish fire, reverse and leave raised platforms dry',()=>{
  const s=setup(6,5.5,4,0),p=s.players[0]
  p.burn=1
  assert.equal(Arena.floodHeight(s),.65)
  assert.equal(Arena.inFlood(s,p),true)
  assert.ok(!Arena.inFlood(s,{x:0,y:.65,z:0})&&!Arena.inFlood(s,{x:20,y:0,z:0}))
  assert.deepEqual(run(s,30),['tide'])
  assert.ok(p.z>1.4&&p.burn===0&&p.hp===100)
  s.cycleTime+=14
  assert.deepEqual(run(s,30),['tide'])
  assert.ok(p.z<.35)
  s.cycleTime=11
  assert.equal(Arena.floodHeight(s),0)
  Object.assign(p,{x:10,y:4.8,z:0,vz:0})
  s.cycleTime=6
  assert.deepEqual(run(s,30),[])
  assert.equal(p.z,0)
})
test('Starliner extraction ramps up after warning, respects bulkheads, and allows escape',()=>{
  for(const sign of [-1,1]){
    const s=setup(12,2.5,20*sign,3),p=s.players[0]
    assert.deepEqual(run(s,90),['vent'])
    assert.equal(p.x,20*sign)
    assert.deepEqual(run(s,90),[])
    assert.ok(p.x*sign>23&&p.x*sign<=23.64&&Math.abs(p.z)<1)
    run(s,60,{yaw:-sign*Math.PI/2,forward:1,sprint:true})
    assert.ok(p.x*sign<19)
    const out=setup(12,5,6*sign,0)
    assert.deepEqual(run(out,40),[])
  }
})
test('environment state resets with the round, pauses between rounds and skips range or disabled props',()=>{
  for(const props of [true,false]){
    const s=setup(6,0,4,0,props)
    s.training=props
    assert.deepEqual(run(s,400),[])
    assert.equal(Arena.floodHeight(s),0)
    assert.equal(s.players[0].z,0)
    const g=new Graphics.Mesh()
    Arena.weather(g,s)
    assert.equal(g.packed().length,0)
  }
  const s=setup(6,6,4,0)
  s.phase='end';s.time=1
  Sim.step(s,[{}])
  assert.equal(s.cycleTime,6)
  Sim.reset(s)
  assert.equal(s.cycleTime,0)
})
test('warnings and active environmental meshes stay finite and bounded across a full cycle',()=>{
  for(const map of [1,6,12]){
    const s=setup(map,0,0,0)
    let peak=0
    for(let i=0;i<60;i++){
      const g=new Graphics.Mesh()
      s.cycleTime=i/4
      Arena.weather(g,s,dt*.5)
      const data=g.packed()
      assert.ok(data.every(Number.isFinite))
      peak=Math.max(peak,data.length/30)
    }
    assert.ok(peak>100&&peak<1600,map+' '+peak+' triangles')
  }
})
test('delayed station snapshots replay unacknowledged movement at the right train phase',t=>{
  const s=setup(1,5.79,0,31.75)
  let view
  const net=Online.connect(state=>{view=state},assert.fail)
  t.after(()=>net.close())
  const send=(tick,ack)=>socket.onmessage({data:JSON.stringify({
    epoch:1,id:0,tick,ack,state:s,humans:[0],events:[]
  })})
  send(100,-1)
  for(let i=0;i<7;i++)net.tick({})
  net.render(1)
  assert.ok(view.players[0].y>0)
  const before=view
  Sim.step(s,[{}])
  send(101,1)
  net.render(1)
  assert.equal(view.players[0].y,before.players[0].y)
  assert.equal(view.cycleTime,before.cycleTime)
  net.render(.5)
  assert.equal(view.cycleTime,before.cycleTime-dt*.5)
})
