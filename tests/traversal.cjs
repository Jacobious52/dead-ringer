// Run shared traversal on real Bell Foundry geometry, including prediction
// replay from JSON snapshots. No player input is allowed to specify a victim.
const {readFileSync}=require('node:fs'),{join}=require('node:path')
const assert=require('node:assert/strict'),test=require('node:test')
const code=['arena','sim'].map(f=>readFileSync(join(__dirname,'..','src',f+'.js'),'utf8')).join('\n')
const {Sim,Arena}=new Function(code+';return {Sim,Arena}')()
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
    for(const k of ['x','y','z','vx','vy','vz','ground','mantle','wall','chainWall','slideCarry','slide','skid'])
      assert.equal(local[k],p[k],k+' tick '+i)
    if(i%3===2)local=snapshot(p)
  }
  return {p,events}
}
const approach={x:11,z:4.2,yaw:Math.PI/2,vx:8.5}
test('holding forward and jump catches the 3 m gallery once, restores running speed and stays in sync',()=>{
  const {p,events}=run(approach,()=>({forward:1,jump:true}),39)
  const grabs=events.filter(e=>e.mantle)
  assert.equal(grabs.length,1)
  assert.equal(grabs[0].y,3)
  assert.ok(p.ground&&p.y===3&&p.x>14.4&&p.vx>8)
  const tap=run(approach,i=>({forward:1,jump:i===0}),38)
  assert.equal(tap.p.y,0)
  assert.ok(!tap.events.some(e=>e.mantle))
})
test('a ceiling over the landing, an unreachable ledge or an impulse cannot produce a mantle',()=>{
  const cmd=()=>({forward:1,jump:true})
  const tall=run({x:0,z:10.8,yaw:0,vz:8.5},cmd,38)
  assert.ok(!tall.events.some(e=>e.mantle));assert.equal(tall.p.y,0)
  const pushed=run({...approach,impulse:.55},cmd,38)
  assert.ok(!pushed.events.some(e=>e.mantle))
  const boxes=Arena.boxes
  boxes.push({x:16,z:4.2,y:4.65,w:4,d:2.4,h:.2})
  try{
    const low=run(approach,cmd,38)
    assert.ok(!low.events.some(e=>e.mantle));assert.equal(low.p.y,0)
  }finally{boxes.pop()}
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
  const online=readFileSync(join(__dirname,'..','src','online.js'),'utf8')
  const Online=new Function('location','WebSocket',code+'\n'+online+';return Online')(
    {protocol:'https:',host:'example.org'},WS)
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
