const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict')
const code=['arena','sim','render','looks','models','ragdoll'].map(n=>fs.readFileSync(path.join(__dirname,'..','src',n+'.js'),'utf8')).join('\n;\n')
const {Graphics,Looks,Models,Ragdoll,Sim}=new Function(code+';return {Graphics,Looks,Models,Ragdoll,Sim}')()
const fighter=look=>({id:0,look,x:0,y:0,z:0,yaw:0,vx:0,vz:0,walk:0,wall:0,weapon:'fists'})
// settle() raises any face that overlaps a differently shaded face on the same
// plane. A count above the classic fighter means a cosmetic would z-fight.
function overlaps(draw){
 const g=new Graphics.Mesh()
 draw(g)
 assert.ok(g.packed().every(Number.isFinite))
 return g.settle(.004,.006)
}
const everyLook=()=>Looks.slots.flatMap((slot,i)=>slot.items.map((item,j)=>{
 const look=Looks.classic.slice();look[i]=j
 return {look,label:slot.key+' '+item.name}
}))
test('every slot offers at least ten options and a look survives the network',()=>{
 assert.deepEqual(Looks.slots.map(s=>s.key),['hat','head','outfit','shoes'])
 for(const slot of Looks.slots)assert.ok(slot.items.length>=10,slot.key)
 for(let i=0;i<50;i++){
   const look=Looks.random()
   assert.deepEqual(Looks.decode(Looks.encode(look)),look)
 }
 assert.equal(Looks.decode('1-2-3'),null)
 assert.equal(Looks.decode('<script>'),null)
})
test('no option z-fights with itself or with the fighter it is worn on',()=>{
 const hit={zone:'head',age:.1}
 const baseline=overlaps(g=>Models.enemy(g,fighter(Looks.classic),0,false,false,{}))
 const flinch=overlaps(g=>Models.enemy(g,fighter(Looks.classic),0,true,false,hit))
 for(const {look,label} of everyLook()){
   assert.equal(overlaps(g=>Models.enemy(g,fighter(look),0,false,false,{})),baseline,label)
   assert.equal(overlaps(g=>Models.enemy(g,fighter(look),0,true,false,hit)),flinch,label+' flinch')
 }
 for(let hat=0;hat<Looks.slots[0].items.length;hat++)for(let head=0;head<Looks.slots[1].items.length;head++)
   assert.equal(overlaps(g=>Looks.head(g,[hat,head,0,0],'#ff4234')),0,'hat '+hat+' head '+head)
})
test('ragdolls keep the outfit of the fighter that fell',()=>{
 for(const {look,label} of everyLook()){
   const body=Ragdoll.create({...fighter(look),hp:0},{})
   assert.deepEqual(body.look,look,label)
   const g=new Graphics.Mesh()
   Ragdoll.draw(g,body,1/60)
   assert.ok(g.packed().every(Number.isFinite),label)
 }
})
test('a seat without its own look falls back to the source, then to its bot',()=>{
 Looks.source=id=>id===1?'2-3-4-5':undefined
 assert.deepEqual(Looks.of({id:1}),[2,3,4,5])
 assert.deepEqual(Looks.of({id:2}),Looks.bot(2))
 assert.deepEqual(Looks.of({id:1,look:[1,1,1,1]}),[1,1,1,1])
 Looks.source=()=>undefined
})
test('first-person hands show the skin of a bare outfit and keep gloves otherwise',()=>{
 const baby=Looks.slots[2].items.findIndex(o=>o.skin)
 assert.ok(baby>0)
 const skin=Looks.slots[2].items[baby].skin
 const rgb=[1,3,5].map(i=>parseInt(skin.slice(i,i+2),16)/255)
 const shows=mesh=>{
   const d=mesh.packed()
   for(let i=0;i<d.length;i+=10)if(rgb.every((v,j)=>Math.abs(d[i+6+j]-v)<1e-6))return true
   return false
 }
 for(const weapon of ['fists','rifle','sword','knife','tome']){
   const p={...Sim.create(2).players[0],weapon,ammo:Sim.stats[weapon].ammo}
   assert.ok(shows(Models.view({...p,look:[0,0,baby,0]},1,0,0,0,0,{})),weapon+' bare')
   assert.ok(!shows(Models.view({...p,look:Looks.classic},1,0,0,0,0,{})),weapon+' gloved')
   assert.ok(shows((()=>{const g=new Graphics.Mesh();Models.enemy(g,{...fighter([0,0,baby,0]),weapon},0,false,false,{});return g})()),weapon+' third person')
 }
})
