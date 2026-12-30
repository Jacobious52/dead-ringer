const test=require('node:test'),assert=require('node:assert/strict')
const support=require('./support/load.cjs'),{read}=support
// Load the Codex against a fake localStorage, so saves can be inspected.
function load(saved={}){
  const store={...saved}
  const localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)}}
  const api=support.load(['arena','sim','render','models','kit','wild','codex'],{globals:{localStorage,Path2D:class {}}})
  return {...api,store}
}

test('the Codex lists every weapon, variant and gear pickup once, under one group each',()=>{
  const {Sim,Codex,Wild,Models}=load()
  const ids=Codex.entries.map(e=>e.id)
  assert.equal(new Set(ids).size,ids.length)
  const weapons=Object.keys(Sim.stats).filter(w=>w!=='fists')
  assert.deepEqual(Codex.entries.filter(e=>e.id.startsWith('w:')).map(e=>e.key).sort(),weapons.sort())
  assert.deepEqual(Codex.entries.filter(e=>e.id.startsWith('v:')).map(e=>e.mod).sort(),Object.keys(Sim.modInfo).sort())
  for(const [weapon,mods] of Object.entries(Sim.mods))for(const mod of mods)
    assert.equal(Codex.entries.find(e=>e.mod===mod).key,weapon,mod)
  // Every themed arena pickup, plus the perk-only and range-only items.
  const gear=new Set([...Sim.gearThemes.flat(),'arms','plug','socks','jet','dynamo'])
  for(const key of gear)assert.ok(ids.includes('g:'+key),key)
  for(const e of Codex.entries){
    assert.ok(Codex.groups.some(g=>g.key===e.group),e.id)
    assert.ok(e.name&&e.color,e.id)
    assert.ok(e.desc||e.moves.length,e.id+' says what it does')
    for(const line of [e.desc,...e.moves.map(m=>m[1])])assert.ok(line.length<=110,e.id+' description is short')
    for(const [key] of e.moves)assert.match(key,/^(LMB|RMB|Space|R|V)$/,e.id)
    if(e.kind==='gear'){assert.ok(Wild.equipment[e.key],e.id);assert.ok(e.glyph,e.id)}
    else assert.ok(Models.names[e.key],e.id)
  }
  // Weapons and gear sit under the same category the Arsenal picker tags them with.
  for(const e of Codex.entries.filter(e=>e.id.startsWith('w:')))assert.equal(e.group,Sim.weaponKind(e.key),e.id)
  for(const e of Codex.entries.filter(e=>e.kind==='gear'))assert.equal(e.group,Sim.gearKind(e.key),e.id)
  // Legendaries come first, and the gear categories share one Gear filter.
  assert.equal(Codex.groups[0].key,'legendary')
  assert.deepEqual(Codex.groups.filter(g=>g.filter==='gear').map(g=>g.key),Object.keys(Sim.gearKinds))
})

test('every weapon lists its attack first and its right click second, if it has one',()=>{
  const {Codex}=load()
  for(const e of Codex.entries.filter(e=>e.id.startsWith('w:'))){
    assert.equal(e.moves[0][0],'LMB',e.id)
    assert.ok(e.moves.length<=2&&(e.moves.length<2||e.moves[1][0]==='RMB'),e.id)
  }
  assert.equal(Codex.entries.find(e=>e.id==='w:bloom').moves.length,1)
  assert.equal(Codex.entries.find(e=>e.id==='w:sword').moves[1][0],'RMB')
})

test('kills are tallied per weapon, variant and legendary, and saved',()=>{
  const {Codex,store}=load()
  assert.equal(Codex.killsOf('w:sword'),0)
  Codex.kill('sword','quake');Codex.kill('sword');Codex.kill('pistol','fan')
  assert.equal(Codex.killsOf('w:sword'),2)
  assert.equal(Codex.killsOf('v:quake'),1)
  assert.equal(Codex.killsOf('w:pistol'),1)
  assert.equal(Codex.killsOf('v:fan'),1,'the pistol variant, not the fan weapon')
  assert.equal(Codex.killsOf('w:fan'),0)
  Codex.kill('godhammer','')
  assert.equal(Codex.killsOf('r:godhammer'),1)
  // A variant reported against another weapon, a hazard or fists counts nothing new.
  Codex.kill('rocket','quake');Codex.kill('lava');Codex.kill('fists')
  assert.equal(Codex.killsOf('v:quake'),1)
  assert.equal(Codex.killsOf('w:rocket'),1)
  assert.deepEqual(Object.keys(JSON.parse(store['dr.kills'])).sort(),['r:godhammer','v:fan','v:quake','w:pistol','w:rocket','w:sword'])
  // A fresh page reads the saved tally back.
  assert.equal(load(store).Codex.killsOf('w:sword'),2)
})

test('legendaries, Abracadabra included, have their own group of big cards',()=>{
  const {Sim,Codex,Models}=load()
  assert.deepEqual(Codex.entries.filter(e=>e.group==='legendary').map(e=>e.key).sort(),[...Object.keys(Sim.relics),'bloom'].sort())
  assert.match(read('shell.html'),/\.codexGroup\[data-group=legendary\] \.codexGrid\{grid-template-columns:repeat\(auto-fill,minmax\(clamp\(230px/)
  const entries=Codex.entries.filter(e=>e.kind==='relic')
  assert.deepEqual(entries.map(e=>e.key).sort(),Object.keys(Sim.relics).sort())
  for(const e of entries){
    assert.equal(e.group,'legendary')
    assert.equal(e.name,Models.names[e.key])
    assert.equal(e.uses,Sim.relics[e.key].uses)
    assert.ok(e.moves.some(([key])=>key==='V'),e.id)
  }
})

test('only your own match kills reach the Codex and the pause menu has no gear guide',()=>{
  const game=read('game'),codex=read('codex'),shell=read('shell.html')
  assert.match(game,/if\(local&&target!==me&&!range\)Codex\.kill\(weapon,e\.mod\)/)
  for(const gone of ['guideToggle','gearGuide','Gear guide'])assert.ok(!shell.includes(gone)&&!game.includes(gone),gone)
  // Nothing is locked any more.
  for(const gone of ['codexNew','Codex.observe','Codex.badge'])assert.ok(!shell.includes(gone)&&!game.includes(gone),gone)
  for(const gone of ['.locked','???','dr.codex'])assert.ok(!shell.includes(gone)&&!codex.includes(gone),gone)
  assert.match(shell,/id="codexOpen"/)
})
