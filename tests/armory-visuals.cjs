const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const code=['arena','sim','render','models'].map(n=>fs.readFileSync(path.join(__dirname,'..','src',n+'.js'),'utf8')).join('\n;\n')
const {Graphics,Models,Sim}=new Function(code+';return {Graphics,Models,Sim}')()
const arsenal=['bomb','tome','axe','knife','smg','rifle','sniper','disc','orbit','flask']
function check(m){
  const data=m.packed()
  assert.ok(data.length&&data.length%30===0&&data.every(Number.isFinite))
  return data.length
}
test('new armory has distinct pickup silhouettes and valid weapon poses from release through recovery',()=>{
  const s=Sim.create(2),p=s.players[0],sizes=new Set()
  for(const weapon of arsenal){
    const m=new Graphics.Mesh()
    Models.weapon(m,weapon)
    sizes.add(check(m))
    p.weapon=weapon;p.ammo=6
    for(const heavy of [false,true])for(const age of [0,.032,.15,.46,.7,1.21]){
      p.swing=weapon==='axe'?{heavy,t:age,side:1,windup:.19,active:.22,total:.67}:null
      check(Models.view(p,.4,.7,.8,0,.01,{heavy,age,clock:.84,ads:.4}))
      const g=new Graphics.Mesh()
      Models.enemy(g,p,1,false,false,{shotAge:age})
      check(g)
    }
  }
  assert.equal(sizes.size,arsenal.length)
})
test('new projectiles, bomblets and fully armed racks render with finite coordinates',()=>{
  const pickups=arsenal.map((type,x)=>({type,x,y:0,z:1}))
  const rockets=['bomb','bomb','knife','tome','flask','disc'].map((weapon,x)=>({weapon,child:x===1,x,y:2,z:1,vx:4,vy:7,vz:11,life:.6}))
  const g=new Graphics.Mesh()
  Models.items(g,{pickups,rockets},.41)
  check(g)
})
