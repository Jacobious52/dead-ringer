const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const code=['arena','sim','render','looks','models'].map(n=>fs.readFileSync(path.join(__dirname,'..','src',n+'.js'),'utf8')).join('\n;\n')
const {Graphics,Models,Sim}=new Function(code+';return {Graphics,Models,Sim}')()
const arsenal=['coin','balloon','trident','pearl','fan','star','pan','hive','drill','duo','rod','prism','bass','rapier','whip','guitar','rings','camera','bloom','flail','hammer','fish','elephant','crossbow','minigun','blower','microwave','scroll','wand','staff','chrono','storm','mortar','tar','spring','tow','bomb','tome','axe','knife','smg','rifle','sniper','disc','orbit','flask']
function check(m){
  const data=m.packed()
  assert.ok(data.length&&data.length%30===0&&data.every(Number.isFinite))
  return data.length
}
test('new armory has distinct pickup silhouettes and valid weapon poses from release through recovery',()=>{
  const s=Sim.create(2),p=s.players[0],meshes=new Set()
  for(const weapon of arsenal){
    const m=new Graphics.Mesh()
    Models.weapon(m,weapon)
    check(m)
    // Equal triangle counts can describe entirely different meshes.
    const vertices=m.packed()
    meshes.add(Buffer.from(vertices.buffer,vertices.byteOffset,vertices.byteLength).toString('base64'))
    p.weapon=weapon;p.ammo=6
    for(const heavy of [false,true])for(const age of [0,.032,.15,.46,.7,1.21]){
      p.swing=Sim.stats[weapon].blade?{weapon,heavy,t:age,side:1,windup:.19,active:.22,total:.67}:null
      check(Models.view(p,.4,.7,.8,0,.01,{heavy,age,clock:.84,ads:.4,bind:age===.46?1:0}))
      const g=new Graphics.Mesh()
      Models.enemy(g,p,1,false,false,{shotAge:age})
      check(g)
    }
  }
  assert.equal(meshes.size,arsenal.length)
})
test('new projectiles, bomblets and fully armed racks render with finite coordinates',()=>{
  const pickups=arsenal.map((type,x)=>({type,x,y:0,z:1}))
  const rockets=['bomb','bomb','crossbow','mortar','knife','tome','flask','disc','star','pearl','hive'].map((weapon,x)=>({weapon,child:x===1,x,y:2,z:1,vx:4,vy:7,vz:11,life:.6}))
  const g=new Graphics.Mesh()
  Models.items(g,{pickups,rockets,coins:[{x:0,y:1,z:3,life:2}],strikes:[{x:0,y:0,z:6,life:.3,r:4}]},.41)
  Models.marks(g,{x:1,y:1,z:1,eye:1,balloons:3,inflated:.7,honey:1},.41)
  check(g)
})
test('all field tools, glyphs and rotating gear draw visible, finite geometry',()=>{
  const kit=new Function('Models',fs.readFileSync(path.join(__dirname,'../src/kit.js'),'utf8')+';return Kit')(Models)
  const types=Object.keys(kit.glyphs)
  assert.equal(types.length,36)
  for(const type of types)assert.ok(Models.names[type]&&Sim.stats[type]&&Sim.hints[type]&&kit.glyphs[type].startsWith('M'))
  for(const type of Object.keys(kit.equipment)){
    const g=new Graphics.Mesh()
    assert.ok(kit.item(g,type))
    check(g)
  }
  for(const weapon of ['tar','chrono','spring','crossbow']){
    const g=new Graphics.Mesh()
    kit.fields(g,{fields:[{x:0,y:0,z:0,life:.67,radius:3,weapon}]},.2)
    check(g)
  }
})
