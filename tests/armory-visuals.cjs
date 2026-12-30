const test=require('node:test')
const assert=require('node:assert/strict')
const {load}=require('./support/load.cjs')
const {Graphics,Models,Sim}=load(['arena','sim','render','looks','models'])
const arsenal=['coin','balloon','trident','pearl','fan','star','pan','hive','drill','duo','rod','prism','bass','rapier','whip','guitar','rings','camera','bloom','flail','hammer','fish','elephant','crossbow','minigun','blower','microwave','scroll','wand','staff','chrono','storm','mortar','tar','spring','tow','bomb','tome','axe','knife','shuriken','claymore','tnt','smg','rifle','sniper','disc','orbit','flask']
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
test('Petal Fan opens on the draw, folds into a narrow grip, and stays open during glide',()=>{
  const p=Sim.create(2).players[0];p.weapon='fan'
  const span=(drawAge,glide=false,fold=0)=>{
    p.fanned=glide
    p.fanFold=fold
    const data=Models.view(p,0,0,0,0,0,{clock:0,drawAge,age:3}).packed()
    let left=Infinity,right=-Infinity
    for(let j=0;j<data.length;j+=10)if(data[j+9]===4){
      left=Math.min(left,data[j]);right=Math.max(right,data[j])
    }
    return right-left
  }
  assert.ok(span(.34)>span(.02)*2)
  assert.ok(span(2.8)<span(.34)*.6)
  assert.ok(span(2.8,true)>span(2.8)*2)
  assert.ok(span(2.8,false,.18)>span(2.8,false,.09))
  assert.ok(span(2.8,false,.09)>span(2.8,false,.01))
})
test('new projectiles, bomblets and fully armed racks render with finite coordinates',()=>{
  const pickups=arsenal.map((type,x)=>({type,x,y:0,z:1}))
  const rockets=['bomb','bomb','crossbow','mortar','knife','shuriken','tome','flask','disc','star','pearl','hive'].map((weapon,x)=>({weapon,child:x===1,x,y:2,z:1,vx:4,vy:7,vz:11,life:.6}))
  const g=new Graphics.Mesh()
  Models.items(g,{pickups,rockets,coins:[{x:0,y:1,z:3,life:2}],strikes:[{x:0,y:0,z:6,life:.3,r:4}]},.41)
  Models.marks(g,{x:1,y:1,z:1,eye:1,balloons:3,inflated:.7,honey:1},.41)
  check(g)
})
test('placed claymores and TNT on every surface, and the detonator in hand, render with finite coordinates',()=>{
  const mines=[{weapon:'claymore',x:0,y:0,z:0,yaw:.4,uid:1,arm:.3},{weapon:'claymore',x:1,y:0,z:0,yaw:1,uid:2},
    {weapon:'claymore',x:2,y:0,z:0,yaw:2,uid:3,fuse:.1}]
  for(const [nx,ny,nz] of [[0,1,0],[0,-1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]])mines.push({weapon:'tnt',x:3,y:1,z:0,nx,ny,nz,yaw:.2,uid:4})
  const g=new Graphics.Mesh()
  Models.items(g,{pickups:[],rockets:[],mines},.41)
  check(g)
  const p=Sim.create(2).players[0]
  Object.assign(p,{weapon:'tnt',ammo:0,wired:true})
  const plain=new Graphics.Mesh();Models.weapon(plain,'tnt')
  const remote=new Graphics.Mesh();Models.weapon(remote,'detonator')
  assert.notEqual(check(plain),check(remote))
  for(const age of [0,.04,.2,1])check(Models.view(p,.4,.7,.8,0,.01,{age,clock:.84}))
  const e=new Graphics.Mesh()
  Models.enemy(e,p,1,false,false,{shotAge:1})
  check(e)
})
test('all field tools, glyphs and rotating gear draw visible, finite geometry',()=>{
  const kit=load(['kit'],{globals:{Models}}).Kit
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
