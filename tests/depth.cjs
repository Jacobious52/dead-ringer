const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const code=['arena','render'].map(n=>fs.readFileSync(path.join(__dirname,'..','src',n+'.js'),'utf8')).join('\n;\n')
const {Arena,Graphics}=new Function(code+';return {Arena,Graphics}')()

// Group triangles by normal, then test for overlap of their 2D
// projections using all edge normals. Shared edges have zero overlap.
function overlaps(a,b) {
 for(const poly of [a,b]){
  for(let j=0;j<3;j++){
   const [u,v]=poly[j], [x,y]=poly[(j+1)%3]
   const d=([p,q])=>(p-u)*(y-v)-(q-v)*(x-u)
   const s=a.map(d),t=b.map(d)
   if(Math.min(Math.max(...s),Math.max(...t))-
      Math.max(Math.min(...s),Math.min(...t))<=1e-5)return false
  }
 }
 return true
}
test('arena meshes do not stack differently coloured surfaces in the same plane',()=>{
 const g=new Graphics.Mesh()
 let origin=''
 const calls=[]
 const tri=g.tri.bind(g)
 for(const op of ['box','cyl']) {
   const orig=g[op].bind(g)
   g[op]=(...args)=>{
     origin=args.slice(0,6).map(n=>+n.toFixed(3)).join(',')
     orig(...args)
     origin=''
   }
 }
 g.tri=(...args)=>{calls.push(origin);tri(...args)}
 Arena.build(g)
 const planes=new Map(), errors=new Set()
 const d=g.packed()
 for(let i=0;i<d.length;i+=30) {
   const n=d.slice(i+3,i+6)
   const offset=n.reduce((v,x,k)=>v+x*d[i+k],0)
   if(n[1]===-1&&offset>=0)continue // buried underside of an object
   const key=[...n].map(x=>Math.round(x*10000)).join(',')
   const skip=[0,1,2].reduce((p,c)=>Math.abs(n[p])>Math.abs(n[c])?p:c)
   const poly=[0,10,20].map(j=>[d[i+j+(skip+1)%3],d[i+j+(skip+2)%3]])
   const color=d.slice(i+6,i+10).join()
   const candidates=planes.get(key)||[]
   for (const other of candidates) {
     // Leave extra clearance on inward-facing trim across long sight lines.
     const gap=offset<0?.005:.0001
     if(Math.abs(offset-other.offset)<gap&&other.color!==color&&overlaps(poly,other.poly))errors.add(other.entry+' / '+calls[i/30])
   }
   candidates.push({poly,offset,color,entry:calls[i/30]})
   planes.set(key,candidates)
 }
 assert.deepEqual([...errors],[])
})

test('the world depth range clears the wall trim and resolves layered surfaces',()=>{
 const world=new Graphics.Mesh()
 Arena.build(world)
 let maxDistance=0
 for(let i=0;i<world.data.length;i+=10) {
   const [x,y,z]=world.data.slice(i,i+3)
   const X=Math.abs(x),Z=Math.abs(z)
   maxDistance=Math.max(maxDistance,Math.hypot(X+18,Z+18,Math.max(y,10-y)))
 }
 for(const aspect of [9/16,4/3,16/9,21/9,32/9]) {
   for (const fov of [55,74,82]){
     const s=1/Math.tan(fov*Math.PI/360)
     const [near,far]=Graphics.clipPlanes(aspect,s)
     assert.ok(near*Math.hypot(1,aspect/s,1/s)<.181)
     assert.ok(maxDistance<far)
     const depth24=z=>Math.round((1-near/z)*far/(far-near)*(2**24-1))
     assert.ok(depth24(45.01)-depth24(45)>=3)
   }
 }
 const [near,far]=Graphics.clipPlanes(16/9,1,true)
 assert.ok(near<.02&&far>=3)
})

test('every arena resolves faces that share a plane, in any direction',()=>{
 try {
  for(const [map,{name}] of Arena.maps.entries()){
   Arena.select(map)
   const mesh=new Graphics.Mesh()
   Arena.build(mesh)
   const d=mesh.packed(), planes=new Map()
   for(let i=0;i<d.length;i+=30){
    const n=[d[i+3],d[i+4],d[i+5]]
    if(!(Math.hypot(...n)>.5))continue
    const offset=n[0]*d[i]+n[1]*d[i+1]+n[2]*d[i+2]
    const skip=[0,1,2].reduce((p,c)=>Math.abs(n[p])>=Math.abs(n[c])?p:c)
    const triangle=[0,10,20].map(j=>[d[i+j+(skip+1)%3],d[i+j+(skip+2)%3]])
    const color=d.slice(i+6,i+10).join()
    const key=n.map(x=>Math.round(x*500)).join()
    if(!planes.has(key))planes.set(key,new Map())
    const plane=planes.get(key),cell=Math.round(offset/.003)
    for(let c=cell-1;c<=cell+1;c++)for(const other of plane.get(c)||[])
     if(other.color!==color&&Math.abs(other.offset-offset)<.0025)
      assert.ok(!overlaps(other.triangle,triangle),name+' overlapping faces at '+[d[i],d[i+1],d[i+2]])
    if(!plane.has(cell))plane.set(cell,[])
    plane.get(cell).push({triangle,color,offset})
   }
  }
 }finally{Arena.select(0)}
})

test('settling a mesh raises the later of two coplanar faces and leaves the rest alone',()=>{
 const g=new Graphics.Mesh()
 g.box(0,1,0,4,2,4,'#808080')
 g.box(0,1.5,0,2,1,2,'#ff0000')   // same top plane, drawn second
 g.box(6,1,0,2,2,2,'#808080')     // same colour as its neighbour: no conflict
 g.box(7,1,0,2,2,2,'#808080')
 const before=g.data.slice()
 assert.equal(g.settle(),1)
 let raised=0
 for(let i=0;i<g.data.length;i+=10){
  const dy=g.data[i+1]-before[i+1]
  assert.ok(g.data[i]===before[i]&&g.data[i+2]===before[i+2])
  if(dy){raised++;assert.ok(Math.abs(dy-.006)<1e-9&&g.data[i+4]===1&&g.data[i+6]===1)}
 }
 assert.equal(raised,6)
 assert.equal(g.settle(),0)
})
