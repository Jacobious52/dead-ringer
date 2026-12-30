const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const read=n=>fs.readFileSync(path.join(__dirname,'..','src',n+'.js'),'utf8')
const {Graphics}=new Function(read('render')+';return {Graphics}')()
// Arena, looks and models against a chosen Graphics, so the same scene can
// be built with the shipped Mesh and with the reference below.
const world=G=>new Function('Graphics',['arena','sim','looks','models','ragdoll'].map(read).join('\n;\n')+';return {Graphics,Arena,Models,Sim,Ragdoll}')(G)

// The original array-backed Mesh, kept as an oracle. The fast Mesh must
// emit the same float32 vertices, bit for bit.
const {sin:S,cos:C,PI}=Math,TAU=PI*2
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k)
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>mul(a,1/(Math.hypot(...a)||1))
const rgb=hex=>{const n=parseInt(hex.slice(1),16);return [n>>16,(n>>8)&255,n&255].map(c=>c/255)}
const rotate=(p,y,x,z)=>{
  const a=p[0]*C(z)-p[1]*S(z),b=p[0]*S(z)+p[1]*C(z),c=p[2]*C(x)+b*S(x)
  return [a*C(y)+c*S(y),b*C(x)-p[2]*S(x),c*C(y)-a*S(y)]
}
const objects=new Map(),stamps=new Map()
class Reference {
  constructor(){this.data=[];this.transform=null;this.instances=[];this.owner=[];this.part=0;this.open=false}
  instance(key,make){
    if(!objects.has(key)){const m=new Reference();make(m);objects.set(key,new Float32Array(m.data))}
    const tr=this.transform||(p=>p),o=tr([0,0,0])
    this.instances.push({d:objects.get(key),o,a:sub(tr([1,0,0]),o),b:sub(tr([0,1,0]),o),c:sub(tr([0,0,1]),o)})
  }
  stamp(key,make){
    if(!stamps.has(key)){
      const m=new Reference();make(m)
      for(let i=0;i<4&&m.settle(.004,.006);i++);
      stamps.set(key,{d:m.data.slice(),owner:m.owner.slice(),parts:m.part})
    }
    const {d,owner,parts}=stamps.get(key),tr=this.transform||(p=>p),o=tr([0,0,0])
    const a=sub(tr([1,0,0]),o),b=sub(tr([0,1,0]),o),c=sub(tr([0,0,1]),o),base=this.part
    this.part+=parts
    for(let i=0;i<d.length;i+=10){
      const x=d[i],y=d[i+1],z=d[i+2],u=d[i+3],v=d[i+4],w=d[i+5]
      for(let j=0;j<3;j++)this.data.push(o[j]+a[j]*x+b[j]*y+c[j]*z)
      for(let j=0;j<3;j++)this.data.push(a[j]*u+b[j]*v+c[j]*w)
      this.data.push(d[i+6],d[i+7],d[i+8],d[i+9])
      if(i%30===0)this.owner.push(base+owner[i/30])
    }
  }
  packed(){
    const out=[...this.data]
    for(const {d,o,a,b,c} of this.instances)for(let i=0;i<d.length;i+=10){
      const x=d[i],y=d[i+1],z=d[i+2],u=d[i+3],v=d[i+4],w=d[i+5]
      for(let j=0;j<3;j++)out.push(o[j]+a[j]*x+b[j]*y+c[j]*z)
      for(let j=0;j<3;j++)out.push(a[j]*u+b[j]*v+c[j]*w)
      out.push(d[i+6],d[i+7],d[i+8],d[i+9])
    }
    return new Float32Array(out)
  }
  group(pos,y,x,z,k,fn){
    const prior=this.transform,scale=Array.isArray(k)?p=>p.map((n,i)=>n*k[i]):p=>mul(p,k)
    this.transform=p=>{const v=add(pos,rotate(scale(p),y,x,z));return prior?prior(v):v}
    fn();this.transform=prior
  }
  shadeTri(a,b,c,alphas){
    if(this.transform){a=this.transform(a);b=this.transform(b);c=this.transform(c)}
    const n=unit(cross(sub(b,a),sub(c,a)))
    ;[a,b,c].forEach((p,i)=>this.data.push(...p,...n,alphas[i],0,0,12))
    this.owner.push(++this.part)
  }
  tri(a,b,c,col,m=0){
    if(this.transform){a=this.transform(a);b=this.transform(b);c=this.transform(c)}
    const n=unit(cross(sub(b,a),sub(c,a))),r=rgb(col)
    for(const p of [a,b,c])this.data.push(...p,...n,...r,m)
    this.owner.push(this.open?this.part:++this.part)
  }
  shape(fn){
    if(this.open)return fn()
    this.part++;this.open=true
    try{fn()}finally{this.open=false}
  }
  quad(a,b,c,d,col,m){this.shape(()=>{this.tri(a,b,c,col,m);this.tri(d,a,c,col,m)})}
  box(x,y,z,w,h,d,col,m=0,ry=0,rz=0,rx=0){this.shape(()=>{
    const p=[]
    for(let i=0;i<8;i++)p.push(add([x,y,z],rotate([(i&1?.5:-.5)*w,(i&2?.5:-.5)*h,(i&4?.5:-.5)*d],ry,rx,rz)))
    for(const [a,b,c,e] of [[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]])this.quad(p[a],p[b],p[c],p[e],col,m)
  })}
  cyl(x,y,z,r,s,h,N,col,m=0,rx=0,rz=0,ry=0){this.shape(()=>{
    const pt=(i,a,k)=>add([x,y,z],rotate([C(i*TAU/N)*a,k,S(i*TAU/N)*a],ry,rx,rz))
    for(let i=0;i<N;i++){
      const a=pt(i,r,-h/2),b=pt(i+1,r,-h/2),c=pt(i+1,s,h/2),d=pt(i,s,h/2)
      this.quad(a,d,c,b,col,m)
      if(i>0&&i<N-1){if(r)this.tri(a,b,pt(0,r,-h/2),col,m);if(s)this.tri(c,d,pt(0,s,h/2),col,m)}
    }
  })}
  bar(a,b,w,d,c,m=0){
    const delta=sub(b,a)
    this.box(...mul(add(a,b),.5),w,d,Math.hypot(...delta),c,m,Math.atan2(delta[0],delta[2]),0,-Math.atan2(delta[1],Math.hypot(delta[0],delta[2])))
  }
}
Reference.prototype.settle=Graphics.Mesh.prototype.settle

const fast=world(Graphics),slow=world({...Graphics,Mesh:Reference})
const same=(a,b,label)=>{
  assert.equal(a.length,b.length,label)
  assert.ok(Buffer.from(a.buffer,a.byteOffset,a.byteLength).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength)),label)
}
function scenes(E,mesh){
  const out=[]
  for(const map of [0,1,8,18]){
    E.Arena.select(map)
    const w=new E.Graphics.Mesh();E.Arena.build(w);out.push(['map '+map,w.packed().slice()])
    const s=E.Sim.create(4,{props:true,map,seed:3});s.phase='live'
    for(let i=0;i<60;i++)E.Sim.step(s,s.players.map((_,k)=>({forward:1,yaw:k*.1})))
    const g=mesh?mesh.reset():new E.Graphics.Mesh()
    E.Arena.scenery(g,s.integrity);E.Arena.weather(g,s,0);E.Models.items(g,s,1.3);E.Arena.maps[s.map].animate?.(g,1.7)
    s.players.forEach((a,i)=>{a.look=[i,i+1,i,i].join('-');E.Models.enemy(g,a,1.1,i===2,i===3,{})})
    out.push(['frame '+map,g.packed().slice()])
  }
  const s=E.Sim.create(4),p=s.players[0]
  for(const w of Object.keys(E.Sim.stats)){p.weapon=w;out.push(['view '+w,E.Models.view(p,.4,1,.3,0,.2,{clock:.4,age:.4}).packed().slice()])}
  return out
}

test('the typed-array Mesh packs the same vertices as the original array Mesh',()=>{
  const want=scenes(slow),got=scenes(fast),reused=scenes(fast,new Graphics.Mesh())
  want.forEach(([label,d],i)=>{same(got[i][1],d,label);same(reused[i][1],d,label+' after reset')})
})

// The shader anchors a moving surface's texture to each triangle's last
// vertex, so both halves of a face must end on the same corner.
test('both triangles of every box face, and every cap triangle, end on one corner',()=>{
  const g=new Graphics.Mesh()
  g.box(.3,1,-2,1,2,.5,'#ff0000',0,.4,.2,.1);g.quad([0,0,0],[1,0,0],[1,1,0],[0,1,0],'#00ff00')
  const last=(d,t)=>[...d.subarray(t*30+20,t*30+23)].join()
  for(let t=0;t<g.data.length/30;t+=2)assert.equal(last(g.data,t),last(g.data,t+1),'triangle pair '+t/2)
  const c=new Graphics.Mesh();c.cyl(0,0,0,1,.5,2,8,'#0000ff')
  const caps=[],d=c.data
  for(let t=0;t<d.length/30;t++)if(Math.abs(d[t*30+4])>.99)caps.push([d[t*30+4]>0,last(d,t)])
  for(const up of [true,false])assert.equal(new Set(caps.filter(x=>x[0]===up).map(x=>x[1])).size,1,up?'top cap':'bottom cap')
})

test('a reset mesh keeps its storage and starts empty',()=>{
  const g=new Graphics.Mesh()
  g.group([1,2,3],.3,.2,.1,[1,2,1],()=>{g.box(0,0,0,1,1,1,'#ff0000');g.instance('mesh-test-cube',m=>m.box(0,0,0,1,1,1,'#00ff00'))})
  const first=g.packed().slice(),buf=g.buf
  assert.equal(g.data.length,12*30)
  assert.equal(g.owner.length,12)
  g.reset()
  assert.equal(g.data.length,0);assert.equal(g.instances.length,0);assert.equal(g.packed().length,0)
  g.group([1,2,3],.3,.2,.1,[1,2,1],()=>{g.box(0,0,0,1,1,1,'#ff0000');g.instance('mesh-test-cube',m=>m.box(0,0,0,1,1,1,'#00ff00'))})
  same(g.packed(),first,'rebuilt')
  assert.equal(g.buf,buf)
  assert.deepEqual(g.transform([0,0,0]),[0,0,0])
  g.group([1,2,3],0,0,0,1,()=>assert.deepEqual(g.transform([1,0,0]),[2,2,3]))
})
