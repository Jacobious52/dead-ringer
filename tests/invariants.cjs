// Guard rails for the ever-growing list of mechanics. These tests are
// table-driven over the registries in sim.js (tweaks, perks,
// weapons, maps), so a new entry is covered automatically and a half-wired
// one fails here instead of in a live match.
//
// Contracts the rest of the code relies on:
// 1. Match state is plain JSON. The server sends it with JSON.stringify and
//    the owner replays inputs from that copy, so Infinity, NaN, undefined
//    holes, Maps or functions anywhere in state desync prediction.
// 2. Sim.step is deterministic for the same state and inputs.
// 3. Sim.predict moves a lone fighter exactly as Sim.step does, for every
//    tweak and party deal. Anything that changes movement must ride on the
//    fighter, not on match state that predict cannot see.
// 4. Every registry entry is actually wired: each tweak value and perk
//    changes the fighter, and party mode deals only party tweaks.
const assert=require('node:assert/strict'),test=require('node:test')
const {load,read}=require('./support/load.cjs')
const math=Object.create(Math)
let seed=1
math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
const {Sim,Bots,Arena}=load(['horde-maps','arena','horde','sim','bots'],{globals:{Math:math}})
const json=v=>JSON.parse(JSON.stringify(v))

// Report the first path where state stops being plain JSON.
function impure(v,path='state',seen=new Set()){
  if(v===null||typeof v==='string'||typeof v==='boolean')return null
  if(typeof v==='number')return Number.isFinite(v)?null:`${path} is ${v}`
  if(typeof v!=='object')return `${path} is a ${typeof v}`
  if(seen.has(v))return `${path} is shared or circular`
  seen.add(v)
  const proto=Object.getPrototypeOf(v)
  if(!Array.isArray(v)&&proto!==Object.prototype&&proto!==null)return `${path} is a ${proto.constructor?.name}`
  for(const [k,x] of Object.entries(v)){
    if(x===undefined){if(Array.isArray(v))return `${path}[${k}] is undefined`;continue}
    const bad=impure(x,`${path}.${k}`,seen)
    if(bad)return bad
  }
  seen.delete(v)
  return null
}

// Each config is one row of the soak matrix. A new tweak value
// joins the matrix automatically.
const configs=[
  {name:'default duel'},
  {name:'teams, wild arsenal, grunts, chaos',count:4,opts:{teams:true,loot:'wild',grunts:'more',extras:'chaos',tweaks:{friendly:'full'}}},
  {name:'props and rotation',count:3,opts:{props:true,rotate:true,shuffle:true,loot:'wild'}},
  ...Object.entries(Sim.tweaks).filter(([k])=>k!=='grunts').flatMap(([k,t])=>t.values.map(([v])=>v).filter(v=>v!==t.def)
    .map(v=>({name:`tweak ${k}=${v}`,count:k==='friendly'?4:2,opts:{teams:k==='friendly',loot:'wild',tweaks:{[k]:v}}}))),
  {name:'party mode',opts:{extras:'party',loot:'wild'}},
]
function match(c){
  return Sim.create(c.count||2,{botSeed:7,...c.opts})
}
function soak(c,ticks){
  seed=11
  const s=match(c),twin=structuredClone(s)
  const brains=s.players.map(()=>Bots.create(1))
  for(let i=0;i<ticks;i++){
    if(s.phase==='over')break
    // Skip the results screen so the soak also covers resets, drafts and
    // party deals.
    if(s.phase==='end')s.time=twin.time=Math.min(s.time,.05)
    const inputs=s.phase==='live'?brains.map((b,id)=>Bots.think(b,s,id)):s.players.map(()=>({autoDraft:true}))
    Sim.step(s,inputs);Sim.step(twin,structuredClone(inputs))
    if(i%30===0){
      const bad=impure(s)
      assert.equal(bad,null,`${c.name}, tick ${i}: ${bad}`)
    }
  }
  return {s,twin}
}
for(const c of configs)test(`state stays JSON and deterministic: ${c.name}`,()=>{
  // Headshots-only rounds run long, so give that soak more time to reach a second round.
  const {s,twin}=soak(c,c.name==='default duel'?6000:c.name==='tweak headshots=on'?3000:1500)
  assert.equal(impure(s),null)
  assert.deepEqual(twin,s,'two runs of the same inputs diverged')
  assert.ok(s.round>1,'the soak should play more than one round')
})

test('a horde run stays JSON and deterministic',()=>{
  seed=5
  const s=Sim.create(2,{horde:true,seed:3,botSeed:4}),twin=structuredClone(s)
  const brains=s.players.map(()=>Bots.create(1))
  for(let i=0;i<1200;i++){
    const inputs=s.phase==='live'?brains.map((b,id)=>Bots.think(b,s,id)):s.players.map(()=>({autoDraft:true}))
    Sim.step(s,inputs);Sim.step(twin,structuredClone(inputs))
    if(i%60===0)assert.equal(impure(s),null,'tick '+i)
  }
  assert.deepEqual(twin,s)
})

// One fighter, no pickups: the server step and the client replay of a JSON
// copy must agree on every movement field under every tweak.
const movement=['x','y','z','vx','vy','vz','ground','wall','slide','stamina','climb']
for(const c of configs.filter(c=>!c.opts?.teams))test(`prediction matches the server: ${c.name}`,()=>{
  const s=match({...c,count:1}),p=s.players[0]
  s.pickups=[];s.restock=[]
  Object.assign(p,Arena.spawns[0])
  let local=json(p),r=99
  const rnd=()=>((r=(Math.imul(1664525,r)+1013904223)>>>0)/4294967296)
  let input={}
  for(let i=0;i<900;i++){
    if(i%20===0)input={forward:rnd()<.8?1:-1,strafe:rnd()-.5,yaw:p.yaw+(rnd()-.5)*2,pitch:0}
    const cmd={...input,jump:rnd()<.08,slide:rnd()<.06,sprint:rnd()<.7}
    p.yaw=local.yaw=cmd.yaw
    Sim.step(s,[cmd]);Sim.predict(local,cmd)
    for(const k of movement)assert.equal(local[k],p[k],`${k} at tick ${i}`)
    // Resync like a snapshot would, so one divergence is not reported 900 times.
    local=json(p)
  }
})

// A tweak value that leaves every fighter untouched is not wired up.
const fighter=s=>s.players.map(({stride,...p})=>p)
test('every tweak value changes the fighters it applies to',()=>{
  for(const [k,t] of Object.entries(Sim.tweaks)){
    assert.ok(t.name&&t.desc,`${k} needs a name and description`)
    const values=t.values.map(([v])=>v)
    assert.ok(values.includes(t.def),`${k} default ${t.def} is not one of its values`)
    assert.equal(new Set(values).size,values.length,`${k} repeats a value`)
    for(const [v,label,desc] of t.values)assert.ok(label&&desc,`${k}=${v} needs a label and description`)
    if(k==='grunts')continue
    const opts={teams:k==='friendly'}
    const base=Sim.create(4,opts)
    for(const v of values.filter(v=>v!==t.def)){
      const s=Sim.create(4,{...opts,tweaks:{[k]:v}})
      assert.notDeepEqual(fighter(s),fighter(base),`${k}=${v} does not reach the fighters`)
      // Tweaks are stamped again on every new round.
      s.round++;Sim.reset(s)
      base.round++;Sim.reset(base)
      assert.notDeepEqual(fighter(s),fighter(base),`${k}=${v} is lost on the next round`)
      base.round--;Sim.reset(base)
    }
  }
})
test('every grunt count is accepted and changes the encounter',()=>{
  const dens=v=>Sim.create(2,{grunts:v}).grunts?.length??0
  const counts=Sim.tweaks.grunts.values.map(([v])=>dens(v))
  assert.equal(counts[0],0)
  for(let i=1;i<counts.length;i++)assert.ok(counts[i]>0,Sim.tweaks.grunts.values[i][0])
  assert.equal(new Set(counts).size,counts.length,'two grunt counts spawn the same number')
})

test('every draft perk changes the fighter who picks it',()=>{
  const keys=[...Object.keys(Sim.perks),...new Set([1,2].flatMap(round=>Sim.horde.perks({round,players:[{},{}]})))]
  for(const k of new Set(keys)){
    const s=Sim.create(2,{extras:'draft'})
    s.builds[0]=[k];Sim.reset(s,false)
    const [{stride:a,...picked},{stride:b,...other}]=s.players
    assert.notDeepEqual({...picked,id:0,team:0,x:0,z:0,yaw:0},{...other,id:0,team:0,x:0,z:0,yaw:0},`perk ${k} does nothing`)
    if(Sim.perks[k])for(const field of ['name','desc','color','icon'])assert.ok(Sim.perks[k][field],`perk ${k} needs a ${field}`)
  }
})

// Party mode deals one to three party tweaks a round, each at a value the
// tweak offers other than its default, and they reach the fighters.
test('party mode deals one to three party tweaks a round and stamps them',()=>{
  assert.ok(Sim.partyKeys.length>=3)
  const s=Sim.create(2,{extras:'party',seed:5,tweaks:Object.fromEntries(Sim.partyKeys.map(k=>[k,Sim.tweaks[k].values.find(([v])=>v!==Sim.tweaks[k].def)[0]]))})
  assert.equal(s.tweaks,undefined,'party mode ignores the menu for its own tweaks')
  const seen=new Set()
  for(let round=0;round<30;round++){
    const deal=Object.entries(s.partyRound)
    assert.ok(deal.length>=1&&deal.length<=3,JSON.stringify(s.partyRound))
    for(const [k,v] of deal){
      const t=Sim.tweaks[k]
      assert.ok(t.party&&v!==t.def&&t.values.some(([x])=>x===v),k+'='+v)
      seen.add(k)
    }
    const plain=Sim.create(2,{seed:5})
    plain.round=s.round;Sim.reset(plain)
    assert.notDeepEqual(s.players.map(({stride,...p})=>p),plain.players.map(({stride,...p})=>p),'the deal reaches the fighters')
    s.round++;Sim.reset(s)
  }
  assert.deepEqual([...seen].sort(),[...Sim.partyKeys].sort(),'every party tweak gets dealt')
})

test('every weapon and gear entry has stats, a hint and a kind',()=>{
  for(const w of Sim.weaponOrder()){
    assert.ok(Sim.stats[w],`${w} has no stats`)
    assert.ok(Sim.weaponKind(w),`${w} is in no weapon kind`)
  }
  for(const w of Object.keys(Sim.stats))assert.ok(Number.isFinite(Sim.stats[w].ammo),`${w} ammo`)
  for(const g of Sim.gearOrder())assert.ok(Sim.gearKind(g),`${g} is in no gear kind`)
  assert.deepEqual(json(Sim.stats),Sim.stats,'weapon stats must be plain data')
})

test('every map selects and spawns fighters on solid ground',()=>{
  for(let map=0;map<Arena.maps.length;map++){
    const s=Sim.create(4,{map})
    assert.equal(s.map,map)
    assert.equal(impure(s),null,`map ${map}`)
    for(let i=0;i<30;i++)Sim.step(s,[])
    for(const p of s.players)assert.ok(Number.isFinite(p.x+p.y+p.z)&&p.hp===100,`map ${map} fighter ${p.id}`)
  }
})

// The menu keeps one hidden input per tweak. Its starting value must be the
// tweak's default, or a new player starts on changed rules.
test('every tweak has a menu input that starts on its default',()=>{
  const html=read('shell.html')
  for(const [k,t] of Object.entries(Sim.tweaks)){
    const input=html.match(new RegExp(`<input type="hidden" id="${k}" value="([^"]*)">`))
    assert.ok(input,`shell.html has no input for tweak ${k}`)
    assert.equal(input[1],t.def,`tweak ${k} input starts on ${input[1]}`)
  }
})
