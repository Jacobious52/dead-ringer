const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const code=['arena','sim','render','looks','models'].map(n=>fs.readFileSync(path.join(__dirname,'..','src',n+'.js'),'utf8')).join('\n;\n')
// Inspect the pose without adding test-only exports to the shipped client.
const {Graphics,Models,Sim}=new Function(code.replace('return {view,items','return {bladePose,trail,view,items')+';return {Graphics,Models,Sim}')()
function attack(weapon,combo=0,counter=0,alt=false){
  const s=Sim.create(2),p=s.players[0]
  Object.assign(p,{weapon,combo,comboTime:1,counter,ammo:-1,x:0,z:-10,yaw:0})
  s.pickups=[]
  Sim.step(s,[{fire:!alt,alt}])
  assert.ok(p.swing)
  return {...p.swing,t:0}
}
const cuts=[attack('sword'),attack('sword',1),attack('sword',2),attack('sword',0,.5),attack('axe'),attack('axe',0,0,true),attack('axe',1),attack('axe',2)]
const at=(s,t)=>Models.bladePose({...s,t})
const delta=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
test('melee draws back, crosses aim during contact, carries past the hit and settles',()=>{
  assert.equal(cuts[1].side,-1)
  assert.ok(cuts[3].counter&&cuts[5].heavy)
  for(const s of cuts){
    const {windup,active,total,side}=s
    const rest=at(s,0),load=at(s,windup),end=at(s,windup+active)
    const [x,y,z,ry,rx,rz]=at(s,windup+active/2)
    const tip=Graphics.add([x,y,z],Graphics.rotate([0,0,s.weapon==='axe'?.85:1.2],ry,rx,rz))
    assert.ok(load[2]<rest[2]&&z>end[2])
    assert.ok(Math.abs(tip[0])<.1&&tip[1]<0&&tip[1]>-.4&&tip[2]>1.5)
    assert.ok(side*load[3]>0&&side*end[3]<0)
    const follow=at(s,windup+active+.04)
    assert.ok(side*(end[3]-follow[3])>.02&&follow[1]<end[1])
    for(const t of [windup,windup+active,total]){
      assert.ok(delta(at(s,t-.00001),at(s,t+.00001))<.001)
    }
    assert.deepEqual(at(s,total),rest)
  }
})
test('parries stop the cut and leave only a shrinking wake on the near side',()=>{
  for(const cut of [cuts[0],cuts[4]]){
    const s={...cut,blocked:true,stop:.22}
    const stop=s.windup+s.active*s.stop
    assert.ok(at(s,stop+.04)[3]>at(s,stop)[3])
    assert.ok(delta(at(s,s.total-.001),at(s,0))<.001)
    const wake=t=>{
      const g=new Graphics.Mesh()
      Models.trail(g,{...s,t},null,s.weapon==='axe',[0,0,0],0,0)
      return g.packed()
    }
    assert.equal(wake(s.windup).length,0)
    const mesh=wake(stop+.022)
    assert.ok(mesh.length)
    for(let i=0;i<mesh.length;i+=10)assert.ok(mesh[i]>0)
    assert.equal(wake(stop+.08).length,0)
  }
})
test('hands, weapons and trails stay clear of the camera through windup, clash and recovery',()=>{
  for(const s of [...cuts,attack('fists'),attack('fists',0,0,true)]){
    for(let i=0;i<=24;i++){
      const swing={...s,t:s.total*i/24}
      const p={weapon:s.weapon,swing}
      const mesh=Models.view(p,.4,.7,.8,0,.01,{tilt:.1,clash:.5}).packed()
      assert.ok(mesh.length&&mesh.every(Number.isFinite))
      for(let j=2;j<mesh.length;j+=10)assert.ok(mesh[j]>.012)
    }
  }
})
test('a returning blade passes below aim instead of making a second cut',()=>{
  for(const s of cuts.filter(c=>!c.heavy)){
    const tip=s.weapon==='axe'?.764:1.15
    let crossed=false
    for(let t=s.windup+s.active;t<s.total;t+=.001){
      const [x,y,z,ry,rx,rz]=at(s,t)
      const head=Graphics.add([x,y,z],Graphics.rotate([0,0,tip],ry,rx,rz))
      if(Math.abs(head[0]/head[2])<.075){
        crossed=true
        assert.ok(head[1]/head[2]<-.24,s.weapon+' returns at '+head)
      }
    }
    if(s.side===1)assert.ok(crossed)
  }
})

test('the rail hammer braces across the sightline and returns to a low outside carry',()=>{
 const p=Sim.create(2).players[0]
 Object.assign(p,{weapon:'hammer',ammo:-1})
 const tip=guard=>{
   const view=Models.view(p,0,0,0,0,0,{guard})
   const head=view.instances.find(part=>part.d.length>0)
   return Graphics.add(head.o,Graphics.mul(head.c,.85))
 }
 const rest=tip(0),brace=tip(1)
 assert.ok(rest[0]>.56&&rest[1]<0)
 assert.ok(brace[0]<-.4&&Math.abs(brace[1])<.09)
 assert.ok(brace[2]>.51)
 const scene=new Graphics.Mesh()
 Models.enemy(scene,{...p,guard:true},1,false,false)
 assert.ok(scene.packed().every(Number.isFinite))
})

test('all melee rests clear aim, each guarded weapon has its own pose and visible parry colour',()=>{
 const p=Sim.create(2).players[0],poses=new Set()
 for(const weapon of ['axe','hammer','sword','flail','fish','fists']){
   Object.assign(p,{weapon,ammo:-1})
   for(const clock of [0,.27,.8,1.45]){
     const rest=Models.view(p,0,0,0,0,0,{clock}).packed()
     for(let i=0;i<rest.length;i+=10)
       assert.ok(Math.hypot(rest[i],rest[i+1])>.115*rest[i+2],weapon+' idle aim')
   }
   if(weapon==='axe'||weapon==='fists')continue
   const high=Models.bladePose(null,1,weapon==='hammer',weapon)
   poses.add(high.join(','))
   for(const guardTime of [0,.35]){
     const g=new Graphics.Mesh()
     Models.enemy(g,{...p,guard:true,guardTime},1,false,false)
     const vertices=g.packed(),tint=guardTime?[255,190,57]:[123,255,243]
     assert.ok(vertices.some((v,i)=>i%10===6&&vertices[i+3]===4&&tint.every((c,j)=>Math.round(vertices[i+j]*255)===c)))
   }
 }
 assert.equal(poses.size,4)
})
