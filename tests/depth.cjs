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

test('all menu cameras see one material on each roof and box top',()=>{
 try {
  for(const [map,{name}] of Arena.maps.entries()){
   Arena.select(map)
   const mesh=new Graphics.Mesh()
   Arena.build(mesh)
   const d=mesh.packed(), planes=new Map()
   for(let i=0;i<d.length;i+=30){
    if(d[i+4]<.99999||d[i+1]<0)continue
    const y=Math.round(d[i+1]*1000)
    const triangle=[0,10,20].map(j=>[d[i+j],d[i+j+2]])
    const color=d.slice(i+6,i+10).join()
    if(!planes.has(y))planes.set(y,[])
    const surface=planes.get(y)
    for(const other of surface)if(other.color!==color)
      assert.ok(!overlaps(other.triangle,triangle),name+' overlapping faces at '+[d[i],d[i+1],d[i+2]])
    surface.push({triangle,color})
   }
  }
 }finally{Arena.select(0)}
})
