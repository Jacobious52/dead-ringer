// Layout rules every arena is held to: clear floor at both ends of a flight
// of stairs, headroom over it, wall between openings, no slot too narrow
// for a fighter and no fall-to-death hole too small to read. The rules live
// in tests/support/mapcheck.cjs; `node tools/mapcheck.cjs` prints the same
// findings with a plan of the map.
const test=require('node:test'),assert=require('node:assert/strict')
const {load}=require('./support/load.cjs')
const mc=require('./support/mapcheck.cjs')
const known=require('./support/playability-known.json')
const {Arena}=load(['arena'])

// A 40 m slab with a flight of n steps climbing north from the origin onto
// a platform, and whatever else the case adds.
const slab={kind:'floor',x:0,y:-.5,z:0,w:40,h:1,d:40}
const step=(i,x=0)=>({kind:'step',x,z:(i+.5)*.5,w:2,d:.5,h:(i+1)*.3,y:(i+1)*.15})
const flight=(n=10)=>Array.from({length:n},(_,i)=>step(i))
const platform=(n=10)=>({kind:'deck',x:0,z:n*.5+2,w:4,d:4,h:n*.3,y:n*.15})
const wall=(x,z,w,d,h=4,base=0)=>({kind:'wall',x,z,w,d,h,y:base+h/2})
const lintel=(x,w)=>({kind:'kit',part:'lintel',side:'n',x,z:10,w,d:.3,h:.85,y:2.925})
const world=(boxes,extra)=>({name:'fixture',extent:20,boxes:[slab,...boxes],...extra})
// Four slabs round a square hole of the given side, over a void.
const pit=side=>({name:'fixture',extent:20,voidY:-10,boxes:[[-1,0],[1,0],[0,-1],[0,1]].map(([a,b])=>
  ({kind:'floor',y:-.5,h:1,x:a*(10+side/4),z:b*(10+side/4),w:a?20-side/2:b?40:0,d:b?20-side/2:side})).map(b=>b.d===side?b:{...b,w:40})})

const cases=[
  ['a flight with open floor below and a platform above',world([...flight(),platform()]),[]],
  ['a foot boxed in by walls',world([...flight(),platform(),wall(0,-.6,2.6,.3),wall(-1.15,2.125,.3,5.75),wall(1.15,2.125,.3,5.75)]),['stair-foot']],
  ['a foot facing a wall with room to step on from the side',world([...flight(),platform(),wall(0,-.6,6,.3)]),[]],
  ['a first step too tall to walk onto',world([...flight().slice(3),platform()]),['stair-foot']],
  ['a flight that climbs to nothing',world(flight()),['stair-head']],
  ['a wall across the top step',world([...flight(),platform(),wall(0,5.4,4,.3,3,3)]),['stair-head']],
  ['a landing off the side of the top step',world([...flight(),wall(0,5.15,6,.3,6),{kind:'deck',x:3,z:4.5,w:4,d:1,h:3,y:1.5}]),[]],
  ['a beam across the flight at head height',world([...flight(),platform(),wall(0,2.25,4,.5,.4,2.7)]),['stair-headroom']],
  ['a beam well above the flight',world([...flight(),platform(),wall(0,2.25,4,.5,.4,5.5)]),[]],
  ['two doors with a sliver of wall between',world([lintel(-1,1.8),lintel(1.1,1.8)]),['opening-spacing']],
  ['two doors with a metre of wall between',world([lintel(-1.4,1.8),lintel(1.4,1.8)]),[]],
  ['two buildings half a metre apart',world([wall(-2.25,0,4,6),wall(2.25,0,4,6)]),['gap']],
  ['two buildings a metre apart',world([wall(-2.5,0,4,6),wall(2.5,0,4,6)]),[]],
  ['two buildings built against each other',world([wall(-2,0,4,6),wall(2,0,4,6)]),[]],
  ['a column half a metre off a wall',world([wall(0,0,6,1),{kind:'column',x:0,z:1.5,w:1,d:1,r:.5,h:4,y:2}]),['gap']],
  ['a slot between two kerbs a fighter steps over',world([wall(-2.25,0,4,6,.4),wall(2.25,0,4,6,.4)]),[]],
  ['a one-metre hole over the void',pit(1),['hole']],
  ['a four-metre hole over the void',pit(4),[]],
  ['a one-metre hole over solid ground',{...pit(1),voidY:undefined},[]]
]

for(const [name,map,expected] of cases)test('layout rules: '+name,()=>{
  const found=mc.check(map)
  assert.deepEqual([...new Set(found.map(f=>f.rule))],expected,JSON.stringify(found))
  for(const f of found)assert.ok([f.x,f.y,f.z,f.limit].every(Number.isFinite),JSON.stringify(f))
})

test('a limit can be tightened or relaxed for one run',()=>{
  const map=world([wall(-2.5,0,4,6),wall(2.5,0,4,6)])
  assert.equal(mc.check(map,{limits:{gap:1.2}}).length,1)
  assert.equal(mc.check(world([wall(-2.25,0,4,6),wall(2.25,0,4,6)]),{limits:{gap:.4}}).length,0)
  assert.equal(mc.check(map,{limits:{gap:1.2},rules:['stairs']}).length,0)
})

test('every tagged staircase in every arena is seen as a flight',()=>{
  let flights=0
  for(const m of Arena.maps){
    const steps=m.boxes.filter(b=>b.kind==='step'||b.part==='step'),found=mc.flights(m)
    assert.ok(steps.length,m.name+' has no tagged steps, so its stairs go unchecked')
    assert.ok(found.length,m.name)
    const used=new Set(found.flatMap(f=>f.steps))
    // Stray step blocks are fine, a map of them means the grouping failed.
    assert.ok(used.size>=steps.length/2,m.name+' groups '+used.size+' of '+steps.length+' steps')
    flights+=found.length
  }
  assert.ok(flights>Arena.maps.length)
})

test('no arena has a new layout finding, and the known list holds nothing that is fixed',()=>{
  const names=new Set(Arena.maps.map(m=>m.name))
  for(const name of Object.keys(known))assert.ok(names.has(name),'known findings for a map that does not exist: '+name)
  const say=f=>f.rule+' at x '+f.x+' z '+f.z+' y '+f.y+(f.note?': '+f.note:'')
  for(const m of Arena.maps){
    const {fresh,stale}=mc.split(mc.check(m),known[m.name])
    assert.deepEqual(fresh.map(say),[],m.name+': fix these, or see `node tools/mapcheck.cjs --help`')
    assert.deepEqual(stale.map(say),[],m.name+': fixed, so drop these from tests/support/playability-known.json')
  }
})

test('the plan marks every finding on a drawing of the map',()=>{
  const m=Arena.maps.find(m=>known[m.name]?.length),found=mc.check(m)
  const svg=mc.plan(m,found)
  assert.equal(svg.split('font-weight="bold"').length-1,found.length)
  assert.ok(svg.split('<rect').length>m.boxes.length/4)
})
