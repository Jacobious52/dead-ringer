// Run shared traversal on real Bell Foundry geometry, including prediction
// replay from JSON snapshots. No player input is allowed to specify a victim.
const assert=require('node:assert/strict'),test=require('node:test')
const {load}=require('./support/load.cjs')
const {Sim,Arena}=load(['arena','sim'])
const snapshot=p=>JSON.parse(JSON.stringify(p))
function run(start,cmd,n){
  const s=Sim.create(1),p=s.players[0],events=[]
  s.pickups=[]
  Object.assign(p,start)
  let local=snapshot(p)
  for(let i=0;i<n;i++){
    const input=cmd(i)
    events.push(...Sim.step(s,[input]))
    Sim.predict(local,input)
    for(const k of ['x','y','z','vx','vy','vz','ground','mantle','climbing','ledgeY','stamina','wall','chainWall','slideCarry','slide','skid'])
      assert.equal(local[k],p[k],k+' tick '+i)
    if(i%3===2)local=snapshot(p)
  }
  return {p,events}
}
const approach={x:11,z:4.2,yaw:Math.PI/2,vx:Sim.sprint.base}
test('holding forward and jump catches the 3 m gallery once, restores running speed and stays in sync',()=>{
  const {p,events}=run(approach,()=>({forward:1,jump:true}),39)
  const grabs=events.filter(e=>e.mantle)
  assert.equal(grabs.length,1)
  assert.equal(grabs[0].y,3)
  assert.ok(p.ground&&p.y===3&&p.x>14.4&&p.vx>Sim.sprint.base-.5)
  // A tapped jump with forward held still catches; letting go of forward does not.
  const tap=run(approach,i=>({forward:1,jump:i===0}),39)
  assert.ok(tap.p.ground&&tap.p.y===3)
  const idle=run(approach,i=>({forward:i<3?1:0,jump:i===0}),39)
  assert.ok(!idle.events.some(e=>e.mantle))
})
test('the catch forgives a glancing angle, an early or late jump and an outside approach',()=>{
  const lands=r=>r.p.ground&&r.p.y===3&&r.events.filter(e=>e.mantle).length===1
  // Looking up to 30 degrees off the wall's normal.
  for(const turn of [-.5,.5])lands(run({...approach,yaw:Math.PI/2+turn,vx:8.5*Math.cos(turn),vz:-8.5*Math.sin(turn)},
    i=>({forward:1,jump:i===0}),48))||assert.fail('glancing '+turn)
  // Jumping a few steps early or late still reaches the lip.
  for(const x of [10.2,11.6])assert.ok(lands(run({...approach,x},i=>({forward:1,jump:i===0}),48)),'x '+x)
})
test('a ceiling over the landing, an unreachable ledge or an impulse cannot produce a mantle',()=>{
  const cmd=()=>({forward:1,jump:true})
  const pushed=run({...approach,impulse:.55},cmd,38)
  assert.ok(!pushed.events.some(e=>e.mantle))
  const boxes=Arena.boxes
  boxes.push({x:16,z:4.2,y:4.65,w:4,d:2.4,h:.2})
  try{
    const low=run(approach,cmd,38)
    assert.ok(!low.events.some(e=>e.mantle));assert.equal(low.p.y,0)
  }finally{boxes.pop()}
  // A 4.2 m wall is beyond arm's reach from a standing jump.
  boxes.push({x:0,z:-3,y:2.1,w:4,d:2,h:4.2})
  try{
    const high=run({x:0,z:-6,yaw:0,vz:8.5},cmd,40)
    assert.ok(!high.events.some(e=>e.mantle));assert.equal(high.p.y,0)
  }finally{boxes.pop()}
})
// The 3.3 m ledge north of the bell is above vault height but within reach.
const wallRun={x:0,z:10.8,yaw:0,vz:8.5}
test('a ledge above vault height but within reach is climbed: hang, haul up, stand on top, in sync',()=>{
  const {p,events}=run(wallRun,()=>({forward:1,jump:true}),60)
  const grabs=events.filter(e=>e.mantle)
  assert.equal(grabs.length,1)
  assert.ok(grabs[0].climb&&grabs[0].y===3.3)
  assert.ok(p.ground&&p.y===3.3&&p.z>13.6)
  assert.ok(p.stamina<1&&p.climbing===undefined)
  // Releasing forward mid-climb still finishes the haul.
  const lazy=run(wallRun,i=>({forward:i<17?1:0,jump:i<17}),60)
  assert.ok(lazy.p.ground&&lazy.p.y===3.3)
  // A lower lip is still a quick vault rather than a climb.
  assert.ok(!run(approach,()=>({forward:1,jump:true}),39).events.some(e=>e.climb))
  // A tapped jump with forward held climbs too; no forward means no grab.
  const tap=run(wallRun,i=>({forward:1,jump:i===0}),60)
  assert.ok(tap.p.ground&&tap.p.y===3.3)
  const idle=run(wallRun,i=>({forward:i<3?1:0,jump:i===0}),60)
  assert.ok(!idle.events.some(e=>e.mantle))
})
test('climbing needs stamina, ignores jump presses and lets go when knocked back',()=>{
  const tired=run({...wallRun,stamina:.05,sprintDelay:2},()=>({forward:1,jump:true}),60)
  assert.ok(!tired.events.some(e=>e.mantle));assert.equal(tired.p.y,0)
  const s=Sim.create(1),p=s.players[0]
  s.pickups=[]
  Object.assign(p,wallRun)
  let i=0
  for(;i<40&&!p.climbing;i++)Sim.step(s,[{forward:1,jump:true}])
  assert.ok(p.climbing>0&&p.y<p.ledgeY)
  const events=Sim.step(s,[{forward:1,jump:false}]).concat(Sim.step(s,[{forward:1,jump:true}]))
  assert.ok(p.climbing>0&&p.vy>0&&!events.some(e=>e.type==='jump'))
  Object.assign(p,{impulse:.2,vz:-6,vy:3})
  Sim.step(s,[{forward:1,jump:true}])
  assert.equal(p.climbing,undefined)
  for(let j=0;j<90&&!p.ground;j++)Sim.step(s,[{}])
  assert.equal(p.y,0)
})
test('a late slide jump restores speed along either wall and carries into a stronger wall kick',()=>{
  for(const sign of [-1,1]){
    const {p,events}=run({x:17.45*sign,y:3,z:-7,yaw:0,vz:8.5},
      i=>({forward:1,slide:i<15,jump:i===15||i===29}),30)
    assert.equal(events.filter(e=>e.type==='wall'&&e.chain&&e.side===sign).length,1)
    assert.equal(events.filter(e=>e.type==='jump'&&e.chain&&e.kick).length,1)
    assert.ok(p.vz>14&&p.vy>12&&p.vx*sign<-10)
    assert.ok(!p.chainWall&&!p.slideCarry&&p.skid>0)
  }
})
test('wall runs drain stamina, looking up climbs at the top rate and an empty bar drops the run',()=>{
  const trial=(pitch,stamina=1)=>{
    const s=Sim.create(1),p=s.players[0],local={}
    s.pickups=[]
    Object.assign(p,{x:17.45,y:3,z:-7,yaw:0,vz:9,vy:4,ground:false,airTime:.3,stamina})
    Object.assign(local,snapshot(p))
    let ticks=0,peak=0
    const tiers=new Set()
    for(let i=0;i<120&&!(p.ground&&i>5);i++){
      const input={forward:1,pitch}
      Sim.step(s,[input]);Sim.predict(local,input)
      for(const k of ['y','vy','wall','stamina','climb'])assert.equal(local[k],p[k],k+' tick '+i)
      if(p.wall){ticks++;tiers.add(p.drain)}
      peak=Math.max(peak,p.y)
    }
    return {p,ticks,peak,tiers:[...tiers]}
  }
  const level=trial(0),climb=trial(.6),low=trial(.6,.3)
  assert.deepEqual(level.tiers,[2]);assert.deepEqual(climb.tiers,[3])
  assert.ok(level.ticks>48&&level.p.stamina<1&&level.p.stamina>.6)
  // Looking up climbs well above a level run and lasts longer than the old 0.96 s cap.
  assert.ok(climb.ticks>.96*60&&climb.peak>level.peak+3)
  assert.ok(low.ticks<climb.ticks/2&&low.p.winded)
})
function encounter(){
  const s=Sim.create(2),[p,q]=s.players
  s.pickups=[]
  Object.assign(p,{x:0,z:-10,y:.72,ground:false,airTime:.24,yaw:0,vz:7})
  Object.assign(q,{x:0,z:-8.6,yaw:Math.PI})
  return {s,p,q}
}
test('rebound is steerable and predicted, while the server alone nudges the rival without damage',()=>{
  for(const strafe of [-1,1]){
    const {s,p,q}=encounter(),local=snapshot(p),others=snapshot(s.players)
    const cmd={jump:true,strafe}
    Sim.predict(local,cmd,1/60,null,s.fields,others)
    assert.deepEqual(others,s.players)
    const e=Sim.step(s,[cmd,{}]).find(e=>e.playerKick)
    assert.ok(e.kick&&e.target===1&&e.id===0)
    assert.ok(p.vy>12&&p.vz<-10&&p.vx*strafe>6&&p.kickTime>0)
    assert.ok(q.vz>3&&q.hp===100)
    for(const k of ['x','y','z','vx','vy','vz','kickTime','kicked'])assert.equal(p[k],local[k],k)
    Sim.step(s,[{},{}])
    Object.assign(p,{x:0,z:-10,y:.72,impulse:0})
    assert.ok(!Sim.step(s,[cmd,{}]).some(e=>e.playerKick))
  }
})
test('kicks require an intentional jump, a visible rival within reach and clear line of sight',()=>{
  for(const [player,rival] of [[{jumpHeld:true},{}],[{team:1},{team:1}],[{stun:.25},{}],[{impulse:.2},{}],
      [{},{stealth:1}],[{},{hp:0}],[{},{z:-11}],[{},{z:-8}],[{},{y:3}],[{weapon:'sword'},{}]]){
    const {s,p,q}=encounter()
    Object.assign(p,player);Object.assign(q,rival)
    const input={jump:true,alt:!!player.weapon,playerKick:true,target:1}
    assert.ok(!Sim.step(s,[input]).some(e=>e.playerKick))
  }
  const {s}=encounter(),boxes=Arena.boxes
  boxes.push({x:0,y:.65,z:-9.3,w:3,h:1.3,d:.1})
  try{
    assert.ok(!Sim.step(s,[{jump:true}]).some(e=>e.playerKick))
  }finally{boxes.pop()}
})
test('network prediction replays unacknowledged rebound input without changing remote health or velocity',t=>{
  let socket,view
  class WS{
    constructor(){socket=this;this.readyState=1;this.bufferedAmount=0}
    send(){}
    close(){}
  }
  const {Online}=load(['arena','sim','online'],{globals:{location:{protocol:'https:',host:'example.org'},WebSocket:WS}})
  const net=Online.connect(s=>view=s,assert.fail)
  t.after(()=>net.close())
  const {s}=encounter()
  const send=tick=>socket.onmessage({data:JSON.stringify({epoch:1,id:0,tick,ack:-1,state:s,humans:[0,1],events:[]})})
  send(0);net.tick({jump:true})
  assert.ok(view.players[0].kickTime&&view.players[0].vz<-10)
  send(3)
  assert.ok(view.players[0].kickTime&&view.players[0].vz<-10)
  assert.equal(view.players[1].vz,0);assert.equal(view.players[1].hp,100)
})
test('stairs walk as ramps: down and back up any straight flight, walking or sprinting, the feet stay on it at its pitch with prediction in sync',()=>{
  const mc=require('./support/mapcheck.cjs')
  const top=b=>b.y+b.h/2
  let walked=0
  for(const [map,arena] of Arena.maps.entries()){
    for(const f of mc.flights(arena)){
      const {axis,sign}=f.up
      if(f.arrive.axis!==axis||f.arrive.sign!==sign)continue
      const head=f.head,foot=f.foot,depth=axis==='x'?'w':'d'
      // A riser snap moves the feet far more steeply than the flight climbs.
      const pitch=(top(head)-top(foot))/Math.abs(head[axis]-foot[axis])
      // A flight that ends over a drop has no foot to walk off on to.
      const below=Sim.floorAt({x:foot.x,z:foot.z,y:top(foot)+.1,[axis]:foot[axis]-sign*(foot[depth]/2+.6)})
      if(!below||top(foot)-below.y>.6)continue
      // Start in a lane across the top tread that no wall or prop crowds.
      const side=axis==='x'?'z':'x',span=head[side==='x'?'w':'d']/2-.4
      const lane=[0,.25,-.25,.5,-.5,.75,-.75,1].map(k=>head[side]+k*span).find(c=>{
        const at={[axis]:head[axis],[side]:c}
        return !Arena.boxes.some(b=>!f.steps.includes(b)&&b.y+b.h/2>top(head)+.01&&b.y-b.h/2<top(head)+1.8&&
          Math.abs(at.x-b.x)<b.w/2+.4&&Math.abs(at.z-b.z)<b.d/2+.4)
      })
      if(lane==null)continue
      for(const sprint of [false,true]){
        const s=Sim.create(1,{map}),p=s.players[0]
        s.pickups=[];s.gear=[]
        Object.assign(p,{[axis]:head[axis],[side]:lane,y:top(head),vx:0,vy:0,vz:0,ground:true})
        let local=JSON.parse(JSON.stringify(p)),done=true
        const legs=[
          {yaw:axis==='x'?-sign*Math.PI/2:sign>0?Math.PI:0,end:foot[axis]-sign*foot[depth]/4,y:top(foot),dir:-1},
          {yaw:axis==='x'?sign*Math.PI/2:sign>0?0:Math.PI,end:head[axis],y:top(head),dir:1}
        ]
        for(const leg of legs){
          let reached=false
          for(let i=0;i<240&&!reached;i++){
            const input={forward:1,yaw:leg.yaw,sprint},was={y:p.y,at:p[axis]}
            Sim.step(s,[input]);Sim.predict(local,input)
            const where=arena.name+' flight at '+head.x+','+head.z+(sprint?' sprinting':' walking')+(leg.dir<0?' down':' up')+' tick '+i
            assert.equal(local.y,p.y,where+' prediction')
            assert.ok(p.ground,where+' left the ground')
            assert.ok(Math.abs(p.y-was.y)<=pitch*1.3*Math.abs(p[axis]-was.at)+.005,where+' stepped '+(p.y-was.y).toFixed(3))
            reached=(leg.end-p[axis])*sign*leg.dir<=0&&Math.abs(p.y-leg.y)<.5
          }
          // A flight blocked by props or a wall is the map checker's business.
          if(!reached){done=false;break}
        }
        if(done)walked++
      }
    }
  }
  assert.ok(walked>=10,'walked '+walked+' flights')
})
