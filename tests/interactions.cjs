'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const source=name=>require('fs').readFileSync(require('path').join(__dirname,'..','src',name+'.js'),'utf8')
const {Sim,Arena,Graphics,Models}=new Function(['arena','sim','render','looks','models'].map(source).join('\n;\n')+';return {Sim,Arena,Graphics,Models}')()
function setup(weapon,map=0){
  const s=Sim.create(2,{map,wild:true,props:map===6})
  s.pickups=[];s.gear=[]
  Object.assign(s.players[0],{x:0,y:0,z:-10,yaw:0,pitch:0,weapon,ammo:Sim.stats[weapon].ammo})
  Object.assign(s.players[1],{x:0,y:0,z:-4,yaw:Math.PI})
  return s
}
const run=(s,n=1,input={})=>Array.from({length:n},()=>Sim.step(s,[input])).flat()
const fire=s=>run(s,1,{fire:true})
const magic=(events,key)=>events.filter(e=>e.type==='magic'&&e.combo===key)
test('freeze with staff then switch to a gun for a single ice shatter',()=>{
  const s=setup('staff'),[p,q]=s.players
  Object.assign(p,{backup:'pistol',backupAmmo:18})
  fire(s)
  assert.ok(q.frost>2&&q.hp===64)
  run(s,1,{swap:true});run(s,42)
  assert.equal(p.weapon,'pistol')
  const ev=fire(s),hit=ev.find(e=>e.type==='hit')
  assert.equal(magic(ev,'shatter').length,1)
  assert.equal(hit.damage,Math.min(64,Math.round(22*Sim.stats.pistol.zones[hit.zone])+24))
  assert.equal(q.frost,0)
  assert.ok(q.vy>3&&q.vz>4)
})
test('physical hits shatter ice once, freeze sources and bubble blocks never do',()=>{
  for(const w of ['sword','knife','disc','crossbow','shotgun','fish','pistol']){
    const s=setup(w),[p,q]=s.players
    q.z=-8;q.frost=1.8
    if(w==='shotgun')p.mod='frost'
    if(w==='pistol')q.bubble=true
    // Knives throw when the held button comes up after the windup.
    const events=fire(s).concat(w==='knife'?run(s,Math.round(Sim.stats.knife.windup*60),{fire:true}):[],run(s,18))
    const shatters=!['shotgun','fish','pistol'].includes(w)
    assert.equal(magic(events,'shatter').length,shatters?1:0,w)
    if(w==='pistol')assert.equal(q.hp,100)
    if(shatters)assert.equal(q.frost,0)
  }
})
function flood(){
  const s=setup('storm',6)
  s.cycleTime=7
  Object.assign(s.players[0],{x:0,z:0})
  Object.assign(s.players[1],{x:9,z:1})
  return s
}
test('Tesla pulse and primary beam both conduct through flooded floor, with no double hits',()=>{
  for(const input of [{alt:true},{fire:true,pitch:-.62}]){
    const s=flood(),[p,q]=s.players,ev=run(s,1,input)
    assert.equal(magic(ev,'conduct').length,1)
    assert.equal(q.hp,81)
    assert.equal(p.hp,100)
  }
  const s=flood()
  s.players[1].x=3
  const ev=run(s,1,{alt:true})
  assert.equal(magic(ev,'conduct').length,0)
  assert.equal(ev.filter(e=>e.type==='hit').length,1)
})
test('wet arcs respect walls, allies, ebb tide, elevation and range',()=>{
  for(const change of ['wall','team','dry','air','far']){
    const s=flood(),[p,q]=s.players
    if(change==='team')q.team=p.team=1
    if(change==='dry')s.cycleTime=1
    if(change==='air'){q.y=1.8;q.ground=false}
    if(change==='far')q.z=14
    if(change==='wall')Object.assign(q,{x:8,z:8.6})
    const ev=run(s,1,{alt:true})
    assert.equal(magic(ev,'conduct').length,0,change)
    assert.equal(q.hp,100,change)
  }
})
function bubble(){
  const s=setup('microwave')
  s.players[1].x=2
  for(const weapon of ['orbit','chrono'])s.fields.push({weapon,id:1,radius:5,x:0,y:1.1,z:-5,life:3})
  s.rockets.push({x:0,y:1.1,z:-4,id:1,weapon:'bomb',vx:0,vy:0,vz:-8,suspended:true,life:1})
  return s
}
test('microwave ruptures zero G, breaks stasis and returns a live volley without resetting its fuse',()=>{
  const s=bubble(),ev=fire(s),r=s.rockets[0],q=s.players[1]
  assert.equal(magic(ev,'rupture').length,1)
  assert.equal(s.fields.length,0)
  assert.ok(r.returned&&r.id===0&&r.vz>15&&!r.suspended&&r.life<1)
  assert.ok(q.vx>10&&q.vy>7&&q.hp===100)
  assert.ok(ev.some(e=>e.type==='pressure'&&e.target===1))
  assert.ok(magic(ev,'rupture')[0].affected.includes(1))
})
test('microwave cannot pop a field behind cover, steal friendly missiles or launch allies',()=>{
  const s=bubble()
  s.players[0].team=s.players[1].team=1
  fire(s)
  assert.equal(s.rockets[0].id,1)
  assert.equal(s.players[1].vx,0)
  const other=bubble()
  Object.assign(other.players[0],{x:9.55,z:-13})
  for(const b of other.fields)Object.assign(b,{x:9.55,z:-5})
  assert.equal(magic(fire(other),'rupture').length,0)
  assert.equal(other.fields.length,2)
})
test('combo signals render on the caster and victim HUD and clear automatically',()=>{
  for(const [key,label] of [['shatter','ICE SHATTER'],['conduct','LIVE WATER'],['rupture','ZERO-G BURST']]){
    const s=key==='conduct'?flood():key==='rupture'?bubble():setup('pistol')
    if(key==='shatter')s.players[1].frost=1
    const ev=run(s,1,key==='conduct'?{alt:true}:{fire:true})
    for(const me of [0,1]){
      const labels=[]
      const wild=new Function('Sim','Arena','Graphics','Models','state','me','labels',`
        let clock=0,shock=0,chill=0,particles=[]
        const {min,max,PI,sin,cos,hypot,abs}=Math,clamp=(v,a,b)=>min(b,max(v,a))
        const burst=()=>{},toast=()=>{},SFX={play(){}},txt=t=>labels.push(t),rect=()=>{},dark='black'
        ${source('wild')}
        return {...Wild,advance(t){clock+=t}}
      `)(Sim,Arena,Graphics,Models,s,me,labels)
      for(const e of ev)if(e.type==='magic')wild.event(e)
      wild.advance(.1)
      const g=new Graphics.Mesh()
      wild.draw(g,{x:0,y:1,z:-10});wild.hud(s.players[me],1200,720,600,360)
      assert.ok(g.data.length>0&&g.data.every(Number.isFinite))
      assert.ok(labels.includes(label),key)
      if(key==='conduct')assert.ok(labels.includes('WET  /  CONDUCTIVE'))
      labels.length=0;wild.advance(2);wild.hud(s.players[me],1200,720,600,360)
      assert.ok(!labels.includes(label))
    }
  }
})
test('an hourglass field stops spells and Stormcaller lightning but not hitscan',()=>{
  const cases=[['wand',{fire:true}],['staff',{fire:true}],['scroll',{fire:true}],['sword',{fire:true}],['rod',{fire:true}],['trident',{alt:true}],['pistol',{fire:true}]]
  for(const [w,input] of cases){
    for(const held of [false,true]){
      const s=setup(w),[p,q]=s.players
      if(w==='sword'){p.mod='storm';q.z=-3}
      if(held)s.fields.push({weapon:'chrono',id:1,radius:1.2,x:0,y:1.4,z:(p.z+q.z)/2,life:3})
      run(s,1,input);run(s,w==='rod'?50:30)
      const hurt=q.hp<100||(w==='scroll'&&Math.abs(p.z+10)>1)
      assert.equal(hurt,w==='pistol'||!held,w+(held?' through':' without')+' the field')
    }
  }
})
