const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const code=['arena','sim','render','models'].map(n=>fs.readFileSync(path.join(__dirname,'../src',n+'.js'),'utf8')).join('\n;\n')
const {Models,Sim,Arena}=new Function(code+';return {Models,Sim,Arena}')()

test('hands, pages and weapon grips never use the tiled plank material',()=>{
  const p=Sim.create(2).players[0]
  for(const weapon of Object.keys(Sim.stats)){
    p.weapon=weapon
    for(const age of [.16,.94]){
      const mesh=Models.view(p,0,0,0,0,0,{age}).packed()
      for(let i=9;i<mesh.length;i+=10)assert.notEqual(mesh[i],3,weapon)
    }
  }
})

test('Afterburn stairs leave both a side lane and a turning space at the foot of each flight',()=>{
  const map=Arena.maps.findIndex(m=>m.name==='Afterburn')
  const boxes=Arena.maps[map].boxes
  const stairs=boxes.filter(b=>b.kind==='step'),posts=boxes.filter(b=>b.kind==='support')
  assert.ok(stairs.length&&posts.length)
  for(const stair of stairs){
    assert.ok(15-Math.abs(stair.x)-stair.w/2>=1.2)
    assert.ok(17-Math.abs(stair.z)-stair.d/2>=2)
    for(const post of posts)assert.ok(Math.abs(post.z-stair.z)>=(post.d+stair.d)/2)
  }
  for(const side of [-1,1])for(const end of [-1,1]){
    const s=Sim.create(2,{map}),p=s.players[0]
    Object.assign(p,{x:side*12,z:end*16.4,yaw:end<0?0:Math.PI})
    for(let i=0;i<80&&Math.abs(p.z)>9;i++)Sim.step(s,[{forward:1}])
    assert.ok(p.ground&&Math.abs(p.z)<=9&&Math.abs(p.y-3.9)<.001)
  }
})

test('open and curled fingers share vertices across the glove and fingertip joints',()=>{
  const p=Sim.create(2).players[0]
  for(const t of [0,.072,.125]){
    const mesh=Models.view(p,0,0,0,0,0,{swing:{t,total:.42}}).packed()
    const colors=new Map()
    for(let i=0;i<mesh.length;i+=10){
      const rgb=mesh.slice(i+6,i+9).reduce((v,x)=>v*256+Math.round(x*255),0)
      if(!colors.has(rgb))colors.set(rgb,new Set())
      colors.get(rgb).add(mesh.slice(i,i+3).join())
    }
    const common=(a,b)=>[...colors.get(a)].filter(v=>colors.get(b).has(v)).length
    // Each of eight fingers has a bevelled eight-sided cross-section.
    assert.equal(common(0x773723,0xc37a50),64)
    assert.equal(common(0xc37a50,0xdf9563),80) // includes two thumbs
  }
})
