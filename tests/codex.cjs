const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,'..','src',f+'.js'),'utf8')
const code=['arena','sim','render','models','kit','wild','codex'].map(read).join('\n;\n')
// Load the Codex against a fake localStorage, so saves can be inspected.
function load(saved={}){
  const store={...saved}
  const localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)}}
  const api=new Function('localStorage',`const Path2D=class {};${code};return {Sim,Codex,Wild,Models}`)(localStorage)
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
    assert.ok(e.name&&e.desc&&e.color,e.id)
    assert.ok(e.desc.length<=110,e.id+' description is short')
    if(e.kind==='gear'){assert.ok(Wild.equipment[e.key],e.id);assert.ok(e.glyph,e.id)}
    else assert.ok(Models.names[e.key],e.id)
  }
  // Melee, guns and magic follow the Arsenal decks.
  const group=key=>Codex.entries.find(e=>e.id==='w:'+key).group
  for(const key of weapons)if(Sim.stats[key].blade)assert.equal(group(key),'melee',key)
  for(const key of ['pistol','shotgun','rocket','smg','rifle','sniper','minigun','coin','camera'])assert.equal(group(key),'guns',key)
  for(const key of ['wand','scroll','staff','tome','storm','gravity','orbit','chrono','bloom'])assert.equal(group(key),'magic',key)
})

test('carrying a weapon, variant or gear unlocks it and the find is saved',()=>{
  const {Codex,store}=load()
  assert.equal(Codex.found.size,0)
  Codex.observe({hp:100,weapon:'fists'})
  assert.equal(Codex.found.size,0,'empty hands are not an entry')
  Codex.observe({hp:100,weapon:'sword',mod:'quake',jet:true,armor:0,shield:90})
  assert.deepEqual([...Codex.found].sort(),['g:jet','g:shield','v:quake','w:sword'])
  Codex.observe({hp:100,weapon:'pistol',armor:40,tether:{id:1}})
  assert.ok(Codex.found.has('g:armor')&&Codex.found.has('g:leash')&&Codex.found.has('w:pistol'))
  // A possessed grunt or a fallen fighter's leftovers do not count.
  Codex.observe({hp:100,grunt:true,weapon:'rocket'})
  Codex.observe({hp:0,weapon:'axe'})
  assert.ok(!Codex.found.has('w:rocket')&&!Codex.found.has('w:axe'))
  const saved=JSON.parse(store['dr.codex'])
  assert.deepEqual(saved.sort(),[...Codex.found].sort())
  // A fresh page reads the saved finds back.
  const again=load(store)
  assert.deepEqual([...again.Codex.found].sort(),saved)
})

test('legendary gear has its own journal renders and unlocks once even when stowed',()=>{
  const {Sim,Codex,Models,store}=load()
  const p=Sim.create(1).players[0]
  const entries=Codex.entries.filter(e=>e.kind==='relic')
  assert.deepEqual(entries.map(e=>e.key).sort(),Object.keys(Sim.relics).sort())
  for(const e of entries){
    assert.equal(e.group,'gear')
    assert.equal(e.name,Models.names[e.key])
    assert.equal(e.uses,Sim.relics[e.key].uses)
    assert.equal(Codex.found.has(e.id),false)
    Sim.grantGear(p,e.key)
    p.relic.drawn=false;Codex.observe(p)
    p.relic.drawn=true;Codex.observe(p)
    assert.ok(Codex.found.has(e.id))
  }
  assert.deepEqual([...load(store).Codex.found],entries.map(e=>e.id))
})

test('the firing range never fills the Codex and the pause menu has no gear guide',()=>{
  const game=read('game'),shell=fs.readFileSync(path.join(__dirname,'..','src','shell.html'),'utf8')
  assert.match(game,/if\(!range\)Codex\.observe\(p\)/)
  for(const gone of ['guideToggle','gearGuide','Gear guide'])assert.ok(!shell.includes(gone)&&!game.includes(gone),gone)
  assert.match(shell,/id="codexOpen"/)
})
