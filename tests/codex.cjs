const test=require('node:test'),assert=require('node:assert/strict')
const support=require('./support/load.cjs'),{read}=support
// Load the Codex against a fake localStorage, so saves can be inspected.
function load(saved={}){
  const store={...saved}
  const localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)}}
  const api=support.load(['arena','sim','render','models','kit','wild','codex'],{globals:{localStorage,Path2D:class {}}})
  return {...api,store}
}

test('the Codex lists every weapon and gear pickup once, under one group each',()=>{
  const {Sim,Codex,Wild,Models}=load()
  const ids=Codex.entries.map(e=>e.id)
  assert.equal(new Set(ids).size,ids.length)
  const weapons=Object.keys(Sim.stats).filter(w=>w!=='fists')
  assert.deepEqual(Codex.entries.filter(e=>/^[wr]:/.test(e.id)).map(e=>e.key).sort(),weapons.sort())
  assert.deepEqual(Codex.entries.filter(e=>e.kind==='gear').map(e=>e.key).sort(),Sim.gearOrder().slice().sort())
  for(const e of Codex.entries){
    assert.ok(Codex.groups.some(g=>g.key===e.group),e.id)
    assert.ok(e.name&&e.color,e.id)
    assert.ok(e.desc||e.moves.length,e.id+' says what it does')
    for(const line of [e.desc,...e.moves.map(m=>m[1])])assert.ok(line.length<=110,e.id+' description is short')
    for(const [key] of e.moves)assert.match(key,/^(LMB|RMB|Space|R)$/,e.id)
    if(e.kind==='gear'){assert.ok(Wild.equipment[e.key],e.id);assert.ok(e.glyph,e.id)}
    else assert.ok(Models.names[e.key],e.id)
  }
  // Weapons and gear sit under the same category the Arsenal picker tags them with.
  for(const e of Codex.entries.filter(e=>/^[wr]:/.test(e.id)))assert.equal(e.group,Sim.weaponKind(e.key),e.id)
  for(const e of Codex.entries.filter(e=>e.kind==='gear'))assert.equal(e.group,Sim.gearKind(e.key),e.id)
  // Relics come first, and the gear categories share one Gear filter.
  assert.equal(Codex.groups[0].key,'relic')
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

test('kills are tallied per weapon and relic, and saved',()=>{
  const {Codex,store}=load()
  assert.equal(Codex.killsOf('w:sword'),0)
  Codex.kill('quakemaul');Codex.kill('sword');Codex.kill('tripletap')
  assert.equal(Codex.killsOf('w:sword'),1,'a weapon sharing a rig counts only for itself')
  assert.equal(Codex.killsOf('w:quakemaul'),1)
  assert.equal(Codex.killsOf('w:tripletap'),1)
  assert.equal(Codex.killsOf('w:pistol'),0)
  assert.equal(Codex.killsOf('w:fan'),0)
  Codex.kill('godhammer')
  assert.equal(Codex.killsOf('r:godhammer'),1)
  // A hazard or fists counts nothing.
  Codex.kill('rocket');Codex.kill('lava');Codex.kill('fists')
  assert.equal(Codex.killsOf('w:rocket'),1)
  assert.deepEqual(Object.keys(JSON.parse(store['dr.kills'])).sort(),['r:godhammer','w:quakemaul','w:rocket','w:sword','w:tripletap'])
  // A fresh page reads the saved tally back.
  assert.equal(load(store).Codex.killsOf('w:sword'),1)
})

test("kills saved under an old 'v:' modifier key carry over to the weapon with that effect",()=>{
  const {Codex,store}=load({'dr.kills':JSON.stringify({'w:pistol':4,'v:fan':3,'v:quake':2,'v:rime':1,'w:fan':5})})
  assert.equal(Codex.killsOf('w:tripletap'),3)
  assert.equal(Codex.killsOf('w:quakemaul'),2)
  assert.equal(Codex.killsOf('w:rime'),1)
  assert.equal(Codex.killsOf('w:fan'),5,'the Petal Fan keeps its own tally')
  assert.equal(Codex.killsOf('w:pistol'),4)
  Codex.kill('sword')
  assert.ok(!Object.keys(JSON.parse(store['dr.kills'])).some(k=>k.startsWith('v:')))
})

test('relics, Abracadabra included, have their own group of big cards',()=>{
  const {Sim,Codex,Models}=load()
  assert.deepEqual(Codex.entries.filter(e=>e.group==='relic').map(e=>e.key).sort(),Sim.weaponKinds.relic.list.slice().sort())
  assert.ok(/\.codexGroup\[data-group=relic\] \.codexGrid\{grid-template-columns:/.test(read('shell.html')),'the relic group lays out bigger cards')
  const entries=Codex.entries.filter(e=>e.kind==='relic')
  assert.deepEqual(entries.map(e=>e.key).sort(),Object.keys(Sim.relics).sort())
  for(const e of entries){
    assert.equal(e.group,'relic')
    assert.equal(e.name,Models.names[e.key])
    // Uses are the relic's ammo, like any other weapon.
    assert.equal(e.uses,Sim.stats[e.key].ammo)
  }
})

test('only your own match kills reach the Codex and the pause menu has no gear guide',()=>{
  const game=read('game'),codex=read('codex'),shell=read('shell.html')
  assert.match(game,/if\(local&&target!==me&&!range\)Codex\.kill\(e\.weapon\)/)
  for(const gone of ['guideToggle','gearGuide','Gear guide'])assert.ok(!shell.includes(gone)&&!game.includes(gone),gone)
  // Nothing is locked any more.
  for(const gone of ['codexNew','Codex.observe','Codex.badge'])assert.ok(!shell.includes(gone)&&!game.includes(gone),gone)
  for(const gone of ['.locked','???','dr.codex'])assert.ok(!shell.includes(gone)&&!codex.includes(gone),gone)
  assert.match(shell,/id="codexOpen"/)
})

test('every pickup is defined once in the catalog, and the Codex, models and HUD read it from there',()=>{
  const {Sim,Codex,Models,Wild}=load()
  const poses=['face','upright','turned']
  for(const k of Sim.lootOrder()){
    const c=Sim.catalog[k]
    assert.ok(c&&c.name&&/^#[0-9a-f]{6}$/i.test(c.tone)&&c.hint,k)
    assert.ok(Sim.rarities[c.rarity],k)
    assert.ok(c.themes.split(' ').every(t=>Sim.themes[t]),k)
    assert.equal(c.kind,Sim.gearKind(k)||Sim.weaponKind(k),k)
    assert.ok((c.pose||'').split(' ').filter(Boolean).every(p=>poses.includes(p)),k)
    if(c.rig)assert.ok(Sim.catalog[c.rig]&&!Sim.catalog[c.rig].rig&&Sim.effect(k)===c.effect,k)
    const e=Codex.entries.find(e=>e.key===k)
    assert.equal(e.name,c.name);assert.equal(e.color,c.tone)
    if(Sim.gearKind(k)){
      assert.equal(Wild.equipment[k].color,c.tone);assert.equal(e.glyph,c.glyph)
      assert.ok(c.desc||c.moves?.length,k)
    }else assert.equal(Models.names[k],c.name)
  }
})
