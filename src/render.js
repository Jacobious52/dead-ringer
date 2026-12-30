// World convention: +Y up, +Z forward. Geometry is batched by lifetime.
const Graphics=(()=>{
 const {sin:S,cos:C,PI}=Math, TAU=PI*2
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k)
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
 const unit=a=>mul(a,1/(Math.hypot(...a)||1))
 const colors=new Map()
 function rgb(hex){
    if(!colors.has(hex)){let n=parseInt(hex.slice(1),16);colors.set(hex,[n>>16,(n>>8)&255,n&255].map(c=>c/255))}
    return colors.get(hex)
 }
 function rotate(p,y,x,z){
    let a=p[0]*C(z)-p[1]*S(z),b=p[0]*S(z)+p[1]*C(z),c=p[2]*C(x)+b*S(x)
    return [a*C(y)+c*S(y),b*C(x)-p[2]*S(x),c*C(y)-a*S(y)]
 }
 // rotate() into a scratch vector, for per-frame camera axes.
 const axis=new Float64Array(3)
 function basis(px,py,pz,y,x,z,out=axis){
    const a=px*C(z)-py*S(z),b=px*S(z)+py*C(z),c=pz*C(x)+b*S(x)
    out[0]=a*C(y)+c*S(y);out[1]=b*C(x)-pz*S(x);out[2]=c*C(y)-a*S(y)
 }
 const objects=new Map(),stamps=new Map()
 // Scratch shared by the hot paths below. None of them call back into user
 // code while it is live, so one copy is enough.
 let X=0,Y=0,Z=0,NX=0,NY=0,NZ=0
 const corners=new Float64Array(24)
 const faces=[0,2,3,1,4,5,7,6,0,1,5,4,2,6,7,3,0,4,6,2,1,3,7,5]
 let ring=new Float64Array(6*65)
 // One group level: position, sin/cos of yaw, pitch and roll, and scale.
 const LEVEL=12
 // Triangles live in a growable Float64Array with a write cursor, ten floats
 // per vertex: position, normal, tint and material. Doubles keep stamp() and
 // settle() exact; packed() rounds to float32 once, as before.
 // Reuse one Mesh across frames with reset() to build without garbage.
 class Mesh {
  constructor(){
    this.buf=new Float64Array(3000);this.n=0
    this.own=new Int32Array(100);this.tris=0
    this.instances=[];this.pool=[];this.part=0;this.open=false
    this.stack=new Float64Array(LEVEL*8);this.depth=0
    this.out=null;this.view=null
  }
  // Views of the live triangles. Writes through, so settle() can edit in place.
  get data(){return this.buf.subarray(0,this.n)}
  get owner(){return this.own.subarray(0,this.tris)}
  // Empty the mesh but keep its storage, ready to build the next frame.
  // Also clear tags callers attach to a frame's mesh, such as the muzzle emitter.
  reset(){this.n=0;this.tris=0;this.instances.length=0;this.part=0;this.open=false;this.depth=0;this.emitter=undefined;return this}
  room(k){
    if(this.n+k<=this.buf.length)return
    let size=this.buf.length*2
    while(size<this.n+k)size*=2
    const next=new Float64Array(size);next.set(this.buf.subarray(0,this.n));this.buf=next
  }
  mark(id){
    if(this.tris===this.own.length){const next=new Int32Array(this.own.length*2);next.set(this.own);this.own=next}
    this.own[this.tris++]=id
  }
  // Apply the group stack to one point, innermost first, into X, Y, Z. The
  // arithmetic matches add(pos,rotate(scale(p),y,x,z)) at every level.
  apply(x,y,z){
    const s=this.stack
    for(let l=this.depth-1;l>=0;l--){
      const o=l*LEVEL
      x*=s[o+9];y*=s[o+10];z*=s[o+11]
      const cy=s[o+3],sy=s[o+4],cx=s[o+5],sx=s[o+6],cz=s[o+7],sz=s[o+8]
      const a=x*cz-y*sz,b=x*sz+y*cz,c=z*cx+b*sx
      const rx=a*cy+c*sy,ry=b*cx-z*sx,rz=c*cy-a*sy
      x=s[o]+rx;y=s[o+1]+ry;z=s[o+2]+rz
    }
    X=x;Y=y;Z=z
  }
  transform(p){this.apply(p[0],p[1],p[2]);return [X,Y,Z]}
  // Face normal of a transformed triangle into NX, NY, NZ.
  normal(ax,ay,az,bx,by,bz,cx,cy,cz){
    const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,k=1/(Math.hypot(nx,ny,nz)||1)
    NX=nx*k;NY=ny*k;NZ=nz*k
  }
  // Write a triangle with one tint and material. Room must already exist.
  put(ax,ay,az,bx,by,bz,cx,cy,cz,r,g,b,m){
    this.normal(ax,ay,az,bx,by,bz,cx,cy,cz)
    const d=this.buf,i=this.n
    d[i]=ax;d[i+1]=ay;d[i+2]=az;d[i+10]=bx;d[i+11]=by;d[i+12]=bz;d[i+20]=cx;d[i+21]=cy;d[i+22]=cz
    for(let j=i;j<i+30;j+=10){d[j+3]=NX;d[j+4]=NY;d[j+5]=NZ;d[j+6]=r;d[j+7]=g;d[j+8]=b;d[j+9]=m}
    this.n=i+30
  }
  // Triangle from three transformed points stored in a scratch array.
  putAt(p,a,b,c,r,g,bl,m){
    this.room(30)
    this.put(p[a],p[a+1],p[a+2],p[b],p[b+1],p[b+2],p[c],p[c+1],p[c+2],r,g,bl,m)
    this.mark(this.part)
  }
  // Rigid frame of the current transform: origin and three axis vectors.
  axes(rec){
    this.apply(0,0,0);const ox=X,oy=Y,oz=Z
    rec.o[0]=ox;rec.o[1]=oy;rec.o[2]=oz
    this.apply(1,0,0);rec.a[0]=X-ox;rec.a[1]=Y-oy;rec.a[2]=Z-oz
    this.apply(0,1,0);rec.b[0]=X-ox;rec.b[1]=Y-oy;rec.b[2]=Z-oz
    this.apply(0,0,1);rec.c[0]=X-ox;rec.c[1]=Y-oy;rec.c[2]=Z-oz
    return rec
  }
  // Cache immutable parts. Use one rigid transform per instance rather than rebuilding
  // the same barrel, rivet and glove triangles each frame. packed() is uploaded immediately.
  instance(key,make){
    let d=objects.get(key)
    if(!d){
      const m=new Mesh()
      make(m)
      objects.set(key,d=new Float32Array(m.data))
    }
    const k=this.instances.length
    let rec=this.pool[k]
    if(!rec)this.pool[k]=rec={d:null,o:[0,0,0],a:[0,0,0],b:[0,0,0],c:[0,0,0]}
    rec.d=d
    this.instances.push(this.axes(rec))
  }
  // Cache a rigid part with its coplanar faces separated by settle(), then
  // copy it into this mesh as ordinary triangles under the current transform.
  // Use it for decorated pieces drawn every frame, like cosmetics.
  stamp(key,make){
    let cached=stamps.get(key)
    if(!cached){
      const m=new Mesh()
      make(m)
      // A raised face can land near a third one, so repeat until clean.
      for(let i=0;i<4&&m.settle(.004,.006);i++);
      stamps.set(key,cached={d:m.data.slice(),owner:m.owner.slice(),parts:m.part})
    }
    const {d,owner,parts}=cached,base=this.part
    this.apply(0,0,0);const ox=X,oy=Y,oz=Z
    this.apply(1,0,0);const ax=X-ox,ay=Y-oy,az=Z-oz
    this.apply(0,1,0);const bx=X-ox,by=Y-oy,bz=Z-oz
    this.apply(0,0,1);const cx=X-ox,cy=Y-oy,cz=Z-oz
    this.part+=parts
    this.room(d.length)
    const f=this.buf
    let n=this.n
    for(let i=0;i<d.length;i+=10){
      const x=d[i],y=d[i+1],z=d[i+2],u=d[i+3],v=d[i+4],w=d[i+5]
      f[n]=ox+ax*x+bx*y+cx*z;f[n+1]=oy+ay*x+by*y+cy*z;f[n+2]=oz+az*x+bz*y+cz*z
      f[n+3]=ax*u+bx*v+cx*w;f[n+4]=ay*u+by*v+cy*w;f[n+5]=az*u+bz*v+cz*w
      f[n+6]=d[i+6];f[n+7]=d[i+7];f[n+8]=d[i+8];f[n+9]=d[i+9];n+=10
      if(i%30===0)this.mark(base+owner[i/30])
    }
    this.n=n
  }
  // Float32 vertices for upload. The array belongs to this mesh and is
  // overwritten by its next packed() call.
  packed(){
    const list=this.instances
    let len=this.n
    for(let k=0;k<list.length;k++)len+=list[k].d.length
    if(!this.out||this.out.length<len)this.out=new Float32Array(this.out?Math.max(len,this.out.length*2):len)
    const f=this.out
    if(this.n)f.set(this.n===this.buf.length?this.buf:this.buf.subarray(0,this.n))
    let off=this.n
    for(let k=0;k<list.length;k++){
      const {d,o,a,b,c}=list[k]
      const o0=o[0],o1=o[1],o2=o[2],a0=a[0],a1=a[1],a2=a[2],b0=b[0],b1=b[1],b2=b[2],c0=c[0],c1=c[1],c2=c[2]
      for(let i=0;i<d.length;i+=10){
        const x=d[i],y=d[i+1],z=d[i+2],u=d[i+3],v=d[i+4],w=d[i+5]
        f[off]=o0+a0*x+b0*y+c0*z;f[off+1]=o1+a1*x+b1*y+c1*z;f[off+2]=o2+a2*x+b2*y+c2*z
        f[off+3]=a0*u+b0*v+c0*w;f[off+4]=a1*u+b1*v+c1*w;f[off+5]=a2*u+b2*v+c2*w
        f[off+6]=d[i+6];f[off+7]=d[i+7];f[off+8]=d[i+8];f[off+9]=d[i+9];off+=10
      }
    }
    if(!this.view||this.view.buffer!==f.buffer||this.view.length!==len)this.view=f.subarray(0,len)
    return this.view
  }
  group(pos,y,x,z,k,fn){
    const l=this.depth
    if((l+1)*LEVEL>this.stack.length){const next=new Float64Array(this.stack.length*2);next.set(this.stack);this.stack=next}
    const s=this.stack,o=l*LEVEL
    s[o]=pos[0];s[o+1]=pos[1];s[o+2]=pos[2]
    s[o+3]=C(y);s[o+4]=S(y);s[o+5]=C(x);s[o+6]=S(x);s[o+7]=C(z);s[o+8]=S(z)
    if(Array.isArray(k)){s[o+9]=k[0];s[o+10]=k[1];s[o+11]=k[2]}else s[o+9]=s[o+10]=s[o+11]=k
    this.depth=l+1
    try{fn()}finally{this.depth=l}
  }
  // A material 12 triangle with an opacity per corner, for soft shading.
  shadeTri(a,b,c,alphas){
    this.apply(a[0],a[1],a[2]);const ax=X,ay=Y,az=Z
    this.apply(b[0],b[1],b[2]);const bx=X,by=Y,bz=Z
    this.apply(c[0],c[1],c[2]);const cx=X,cy=Y,cz=Z
    this.room(30);this.put(ax,ay,az,bx,by,bz,cx,cy,cz,0,0,0,12)
    const d=this.buf,i=this.n-30
    d[i+6]=alphas[0];d[i+16]=alphas[1];d[i+26]=alphas[2]
    this.mark(++this.part)
  }
  tri(a,b,c,col,m=0){
    this.apply(a[0],a[1],a[2]);const ax=X,ay=Y,az=Z
    this.apply(b[0],b[1],b[2]);const bx=X,by=Y,bz=Z
    this.apply(c[0],c[1],c[2]);const cx=X,cy=Y,cz=Z
    const r=rgb(col)
    this.room(30);this.put(ax,ay,az,bx,by,bz,cx,cy,cz,r[0],r[1],r[2],m)
    this.mark(this.open?this.part:++this.part)
  }
  // Every triangle remembers the primitive that emitted it, so settle()
  // can move a whole face at once.
  shape(fn){
    if(this.open)return fn()
    this.part++;this.open=true
    try{fn()}finally{this.open=false}
  }
  // Both triangles of a quad, and every triangle of a cylinder cap, end on
  // the same corner. The shader anchors moving surfaces' textures to a
  // triangle's last vertex, so this keeps each face's pattern seamless.
  quad(a,b,c,d,col,m){
    const outer=!this.open
    if(outer){this.part++;this.open=true}
    try{this.tri(a,b,c,col,m);this.tri(d,a,c,col,m)}finally{if(outer)this.open=false}
  }
  // Z-fighting guard for static geometry. Two faces that look the same way,
  // overlap and lie within `near` of one plane cannot be ordered by the depth
  // buffer. The face drawn later is raised `lift` along its normal, so trim
  // and decals always win over the surface they were laid on. Identically
  // shaded faces are left alone: they cannot shimmer.
  settle(near=.003,lift=.006){
    const d=this.data,owner=this.owner,count=d.length/30,faces=new Map(),order=[]
    const info=new Array(count)
    for(let t=0;t<count;t++){
      const i=t*30,nx=d[i+3],ny=d[i+4],nz=d[i+5]
      if(!(nx*nx+ny*ny+nz*nz>.5))continue
      const dir=Math.round(nx*500)+','+Math.round(ny*500)+','+Math.round(nz*500)
      const off=nx*d[i]+ny*d[i+1]+nz*d[i+2]
      const id=(owner[t]??-t)+'|'+dir+'|'+Math.round(off*2e4)
      let face=faces.get(id)
      if(!face){
        const ax=Math.abs(nx),ay=Math.abs(ny),az=Math.abs(nz),skip=ax>=ay&&ax>=az?0:ay>=az?1:2
        face={dir,off,n:[nx,ny,nz],u:(skip+1)%3,v:(skip+2)%3,tris:[],tint:d[i+6]+','+d[i+7]+','+d[i+8]+','+d[i+9]}
        faces.set(id,face);order.push(face)
      }
      face.tris.push(t)
    }
    const project=(t,{u,v})=>{
      const i=t*30,p=[[d[i+u],d[i+v]],[d[i+10+u],d[i+10+v]],[d[i+20+u],d[i+20+v]]]
      const xs=p.map(q=>q[0]),ys=p.map(q=>q[1])
      return {p,x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)}
    }
    const cross2=(a,b)=>{
      if(a.x1-b.x0<1e-4||b.x1-a.x0<1e-4||a.y1-b.y0<1e-4||b.y1-a.y0<1e-4)return false
      for(const poly of [a.p,b.p])for(let j=0;j<3;j++){
        const [x,y]=poly[j],[X,Y]=poly[(j+1)%3]
        let s0=Infinity,s1=-Infinity,t0=Infinity,t1=-Infinity
        for(const [p,q] of a.p){const k=(p-x)*(Y-y)-(q-y)*(X-x);s0=Math.min(s0,k);s1=Math.max(s1,k)}
        for(const [p,q] of b.p){const k=(p-x)*(Y-y)-(q-y)*(X-x);t0=Math.min(t0,k);t1=Math.max(t1,k)}
        if(Math.min(s1,t1)-Math.max(s0,t0)<=1e-5)return false
      }
      return true
    }
    const planes=new Map()
    let moved=0
    for(const face of order){
      let plane=planes.get(face.dir)
      if(!plane)planes.set(face.dir,plane=new Map())
      let shapes=face.tris.map(t=>project(t,face))
      for(let pass=0;pass<8;pass++){
        const cell=Math.round(face.off/near)
        let top=-Infinity
        for(let c=cell-1;c<=cell+1;c++)for(const other of plane.get(c)||[]){
          if(other.tint===face.tint||Math.abs(other.off-face.off)>=near||other.off<=top)continue
          if(shapes.some(a=>other.shapes.some(b=>cross2(a,b))))top=other.off
        }
        if(top===-Infinity)break
        const step=top+lift-face.off
        for(const t of face.tris)for(let j=0;j<30;j+=10)for(let k=0;k<3;k++)d[t*30+j+k]+=face.n[k]*step
        face.off=top+lift;moved++
        shapes=face.tris.map(t=>project(t,face))
      }
      face.shapes=shapes
      const cell=Math.round(face.off/near)
      if(!plane.has(cell))plane.set(cell,[])
      plane.get(cell).push(face)
    }
    return moved
  }
  box(x,y,z,w,h,d,col,m=0,ry=0,rz=0,rx=0){
    const r=rgb(col),cy=C(ry),sy=S(ry),cx=C(rx),sx=S(rx),cz=C(rz),sz=S(rz)
    for(let i=0;i<8;i++){
      const px=(i&1?.5:-.5)*w,py=(i&2?.5:-.5)*h,pz=(i&4?.5:-.5)*d
      const a=px*cz-py*sz,b=px*sz+py*cz,c=pz*cx+b*sx
      this.apply(x+(a*cy+c*sy),y+(b*cx-pz*sx),z+(c*cy-a*sy))
      corners[i*3]=X;corners[i*3+1]=Y;corners[i*3+2]=Z
    }
    const outer=!this.open
    if(outer){this.part++;this.open=true}
    for(let f=0;f<24;f+=4){
      const a=faces[f]*3,b=faces[f+1]*3,c=faces[f+2]*3,e=faces[f+3]*3
      this.putAt(corners,a,b,c,r[0],r[1],r[2],m);this.putAt(corners,e,a,c,r[0],r[1],r[2],m)
    }
    if(outer)this.open=false
  }
  cyl(x,y,z,r,s,h,N,col,m=0,rx=0,rz=0,ry=0){
    const tint=rgb(col),cy=C(ry),sy=S(ry),cx=C(rx),sx=S(rx),cz=C(rz),sz=S(rz)
    const count=Math.ceil(N)+1,top=count*3
    if(ring.length<top*2)ring=new Float64Array(top*2)
    const p=ring
    // Bottom ring at radius r, then top ring at radius s, both transformed.
    for(let i=0;i<count;i++)for(let end=0;end<2;end++){
      const rad=end?s:r,px=C(i*TAU/N)*rad,py=end?h/2:-h/2,pz=S(i*TAU/N)*rad
      const a=px*cz-py*sz,b=px*sz+py*cz,c=pz*cx+b*sx
      this.apply(x+(a*cy+c*sy),y+(b*cx-pz*sx),z+(c*cy-a*sy))
      const o=end*top+i*3
      p[o]=X;p[o+1]=Y;p[o+2]=Z
    }
    const outer=!this.open
    if(outer){this.part++;this.open=true}
    const R=tint[0],G=tint[1],B=tint[2]
    for(let i=0;i<N;i++){
      const a=i*3,b=a+3,c=top+a+3,d=top+a
      this.putAt(p,a,d,c,R,G,B,m);this.putAt(p,b,a,c,R,G,B,m)
      if(i>0&&i<N-1){if(r)this.putAt(p,a,b,0,R,G,B,m);if(s)this.putAt(p,c,d,top,R,G,B,m)}
    }
    if(outer)this.open=false
  }
  // Oriented square-section bar with endpoints a and b.
  bar(a,b,w,d,c,m=0){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    this.box((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,w,d,Math.hypot(dx,dy,dz),c,m,Math.atan2(dx,dz),0,-Math.atan2(dy,Math.hypot(dx,dz)))
  }
 }
 const vertex=`#version 300 es
 layout(location=0)in vec3 pos;
 layout(location=1)in vec3 norm;
 layout(location=2)in vec3 tint;
 layout(location=3)in float mat;
 uniform vec3 eye, rightV, upV, dir;
 uniform vec2 scale,depthRange;
 uniform float extent;
 uniform highp int pass;
 out vec3 P,N,K,L;
 flat out float M;
 flat out vec3 O;
 const vec3 sun=normalize(vec3(-.62,.88,.45));
 void main(){
  P=pos;N=norm;K=tint;M=mat;O=pos;
  vec3 sx=normalize(cross(sun,vec3(0,1,0)));
  L=vec3(dot(sx,P),dot(cross(sun,sx),P),-dot(sun,P)*.55)/max(32.,extent*1.56);
  if(pass==1){gl_Position=vec4(L,1.);return;}
  vec3 v=P-eye;
  float z=dot(dir,v);
  gl_Position=vec4(dot(rightV,v)*scale.x,dot(upV,v)*scale.y,z*depthRange.x-depthRange.y,z);
 }`
 const noise=`
 float hash(vec2 p){
   vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
   q+=dot(q,q.yzx+19.19);
   return fract((q.x+q.y)*q.z);
 }
 float noise(vec2 p){
   vec2 i=floor(p);vec2 a=fract(p);a=a*a*(3.-2.*a);
   return mix(mix(hash(i),hash(i+vec2(1.,0)),a.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),a.x),a.y);
 }`
 // Soft highlight rolloff and printed stipple in the shadows.
 // Keep the HUD and crosshair out of the grading pass.
 const inkGrade=`
 vec3 grade(vec3 c,vec2 uv){
    c=max(vec3(0.),c);
    vec3 peak=max(vec3(0.),c-.72);
    c=min(c,vec3(.72))+.28*(1.-exp(-peak*3.57));
    float lum=dot(c,vec3(.23,.7,.07));
    float shade=1.-smoothstep(.09,.58,lum);
    vec3 split=c*vec3(.94,1.,1.09)+vec3(.014,.007,.022);
    c=mix(c,split,shade*.69);
    c=mix(vec3(lum),c,1.09);
    // Stipple anchored to the surface but about 4 px across at any
    // distance: pick the two power-of-two cell sizes either side of 4.2 px
    // and blend, so dots split or merge smoothly instead of swimming.
    vec2 grid=mat2(.8,.6,-.6,.8)*uv;
    float lod=log2(max(4.2*max(length(dFdx(grid)),length(dFdy(grid))),1e-7));
    float level=floor(lod),blend=lod-level,fine=exp2(-level);
    float dotSize=mix(smoothstep(.15,.39,length(fract(grid*fine)-.5)),
                      smoothstep(.15,.39,length(fract(grid*fine*.5)-.5)),blend);
    c+=(dotSize-.75)*shade*.032;
    return clamp((c-.36)*1.045+.36,0.,1.);
 }`
 const frag=`#version 300 es
 precision highp float;
 in vec3 P,N,K,L;flat in float M;flat in vec3 O;
 uniform vec3 eye;
 uniform bool anchored;
 uniform highp sampler2DShadow shadow;
 uniform vec4 lights[12],flash,feet[4];
 uniform float time,extent,contact;
 uniform highp int pass,theme;
 out vec4 outColor;
 ${noise}
 ${inkGrade}
 void main(){
   // Material 12: unlit translucent shade for the overlay pass. The tint's
   // red channel carries opacity, interpolated across the triangle.
   if(M==12.){outColor=vec4(.016,.027,.047,K.r);return;}
   vec3 n=normalize(N),v=normalize(eye-P);
   if(dot(n,v)<0.)n=-n;
   vec3 an=abs(n);
   // Texture coordinates in the face's own plane, in metres, so ramps and
   // rotated props are not stretched. Floors match P.xz, walls run along
   // the wall with v pointing up the face. The static arena uses world
   // position. Fighters, props and the overlay move every frame, so their
   // patterns start at a corner of each triangle and travel with it.
   vec3 tu=an.y>max(an.x,an.z)?normalize(cross(n,vec3(0,0,1))):normalize(vec3(-n.z,0.,n.x));
   vec3 Q=anchored?P-O:P;
   vec2 uv=vec2(dot(Q,tu),dot(Q,cross(tu,n)));
   // Fade subpixel texture detail as the projected footprint widens.
   vec2 footprint=fwidth(uv);
   // Screen-door transmission lets the scene show through thin safety glass.
   if(M==11. && mod(gl_FragCoord.x+gl_FragCoord.y,3.)>0.5)discard;
   float span=max(footprint.x,footprint.y);
   float tex=1.+(noise(uv*3.)-.5)*.12*(1.-smoothstep(.12,.42,span))
              +(hash(floor(uv*55.))-.5)*.09*(1.-smoothstep(.008,.032,span));
   if(M==1.||M==3.){
     vec2 t=M==1.?uv*vec2(.88,1.8):uv*vec2(.42,4.);
     vec2 width=fwidth(t);
     t.x+=.5*mod(floor(t.y),2.);
     vec2 f=fract(t);vec2 edge=min(f,1.-f)/vec2(1.,1.7);
     vec2 aa=max(width*vec2(.5,.294),vec2(.002));
     vec2 seam=smoothstep(vec2(.012)-aa,vec2(.012)+aa,edge);
     float detail=1.-smoothstep(.12,.64,max(width.x,width.y));
     float tile=(.88+.23*hash(floor(t)))*mix(.56,1.,min(seam.x,seam.y));
     tex*=mix(.976,tile,detail);
     tex+=.073*(1.-smoothstep(.014,.043+aa.y,f.y))*detail;
     if(M==3.)tex+=.16*(noise(uv*vec2(1.5,70.))-.5)*(1.-smoothstep(.004,.025,footprint.y));
   }
   if(M==9.){
     vec2 f=abs(fract(uv*.52)-.5);
     tex*=1.-.31*smoothstep(.478,.499,max(f.x,f.y))*(1.-smoothstep(.06,.21,span));
   }
   if(M==5.)tex*=.91+.14*sin(uv.x*13.+sin(uv.y*3.));
   vec3 sun=normalize(vec3(-.62,.88,.45));
   float lam=max(dot(n,sun),0.);
   // Filter comparisons in shadow texels. Normal offset helps sloping
   // surfaces without pushing the base of the shadow away from the caster.
   vec3 sx=normalize(cross(sun,vec3(0,1,0)));
   vec3 sh=L*.5+.5;
   vec2 axis=vec2(dot(sx,n),dot(cross(sun,sx),n));
   sh.xy+=axis*.00085;
   sh.z-=.00035;
   float visibility=1.;
   if(pass==0 && lam>0. && max(abs(L.x),abs(L.y))<.998) {
      vec2 r=vec2(.58,-.58)/2048.;
      visibility=.25*(texture(shadow,sh+vec3(r.xx,0.))+texture(shadow,sh+vec3(r.yy,0.))+
                      texture(shadow,sh+vec3(r.xy,0.))+texture(shadow,sh+vec3(r.yx,0.)));
   }
   vec3 ambient=mix(vec3(.34,.34,.44),vec3(.76,.85,.98),n.y*.45+.55);
   vec3 light=ambient+vec3(1.,.69,.42)*lam*visibility*.91;
   vec3 glow=vec3(0);
   if(pass==0){
     vec3 lamp=theme==1?vec3(.12,.64,1.):theme==2?vec3(.13,1.,.66):vec3(1.,.34,.07);
     if(theme==20){
       light*=vec3(.96,.94,1.09);lamp=vec3(1.,.68,.23);
       if(an.y>.95&&abs(P.y)<.05)tex*=mix(.49,1.22,mod(floor(P.x*.53)+floor(P.z*.53),2.));
     }
     if(theme==21){light*=vec3(1.12,.94,.8);lamp=vec3(.17,1.,.93);}
     if(theme==22){light*=vec3(.74,.91,1.16);lamp=vec3(1.,.53,.13);}
     if(theme==23){light*=vec3(1.01,1.08,.83);lamp=vec3(.43,1.,.33);}
     if(theme==24){light*=vec3(.89,.92,1.09);lamp=vec3(1.,.38,.18);}
     if(theme==25){light*=vec3(.96,.81,1.14);lamp=vec3(1.,.19,.61);}
     if(theme==26){light*=vec3(.98,.77,1.08);lamp=vec3(.12,1.,.93);}
     if(theme==27){
       light*=vec3(.66,.97,1.13);lamp=vec3(.32,1.,.8);
       float ripple=sin(P.x*2.+time*.86+1.7*sin(time*.7+P.z))+sin(P.z*2.7-time);
       light+=vec3(.14,.3,.32)*smoothstep(1.33,1.94,ripple);
     }
     if(theme==28){light*=vec3(1.13,.9,.98);lamp=vec3(1.,.45,.18);}
     if(theme==29){light*=vec3(1.08,1.,.86);lamp=vec3(.98,.65,.3);}
     if(theme==30){light*=vec3(1.03,.89,.73);lamp=vec3(1.,.65,.14);}
     if(theme==31){light*=vec3(.79,.87,1.18);lamp=vec3(.31,1.,1.);}
     if(theme==32){light*=vec3(1.08,.93,.84);lamp=vec3(1.,.55,.18);}
     if(theme==33){light*=vec3(.9,.95,1.03);lamp=vec3(1.,.36,.12);}
     if(theme==34){light*=vec3(1.05,1.02,.92);lamp=vec3(1.,.8,.2);}
     if(theme==35){light*=vec3(.95,1.06,.92);lamp=vec3(.7,1.,.5);}
     if(theme==36){light*=vec3(.86,.94,1.12);lamp=vec3(.4,.8,1.);}
     if(theme==37){light*=vec3(1.1,.99,.84);lamp=vec3(1.,.5,.13);}
     if(theme==4){light*=vec3(.86,.98,1.13);lamp=vec3(.19,.72,1.);}
     if(theme==5){light*=vec3(.98,.79,1.15);lamp=vec3(1.,.09,.47);}
     if(theme==6){
       float water=sin(P.x*2.9+time+sin(P.z*3.1))*sin(P.z*2.2-time*.8+P.y*4.);
       lamp=vec3(.04,1.,.82);light*=vec3(.64,.95,1.01);
       glow+=lamp*pow(max(water,0.),4.)*.38*(1.-smoothstep(0.,3.5,P.y));
     }
     if(theme==7){lamp=vec3(1.,.55,.12);light*=vec3(1.16,.84,.68);light+=vec3(.03,.04,.18)*(1.-visibility);}
     if(theme==8){lamp=vec3(.42,.28,1.);light*=vec3(.79,.72,1.16);light+=vec3(.06,.04,.21)*(1.-lam);}
     if(theme==1)light*=vec3(.81,.93,1.16);
     if(theme==2)light*=vec3(1.07,1.04,.87);
     if(theme==3)light*=vec3(1.,.84,.86);
     if(theme==9){light*=vec3(1.120,1.076,0.957);lamp=vec3(1.000,0.722,0.302);}
     if(theme==10){light*=vec3(1.032,0.874,0.707);lamp=vec3(1.000,0.561,0.094);}
     if(theme==11){light*=vec3(0.804,0.791,0.936);lamp=vec3(0.251,1.000,0.769);}
     if(theme==12){light*=vec3(0.773,0.922,1.120);lamp=vec3(0.275,0.812,1.000);}
     if(theme==13){light*=vec3(0.997,1.107,1.120);lamp=vec3(1.000,0.400,0.616);}
     if(theme==14){light*=vec3(0.659,0.839,1.050);lamp=vec3(0.400,1.000,0.565);}
     if(theme==15){light*=vec3(1.120,0.760,0.646);lamp=vec3(1.000,0.220,0.063);}
     if(theme==16){light*=vec3(1.120,1.001,0.808);lamp=vec3(1.000,0.706,0.231);}
     if(theme==17){light*=vec3(1.015,0.865,1.120);lamp=vec3(0.976,0.294,1.000);}
     if(theme==19){light*=vec3(.94,.98,1.);lamp=vec3(.57,1.,.91);}
     if(theme==18){light*=vec3(0.795,0.957,0.817);lamp=vec3(0.851,1.000,0.255);}
     if(theme==15)glow+=lamp*(1.-smoothstep(0.,4.,P.y))*(.22+.036*sin(P.x*1.6+time*4.));
     if(theme==14)glow+=lamp*.16*(1.-smoothstep(.0,.09,abs(fract(P.z*.055-time*.13)-.5)));
     float edgeDistance=extent-max(abs(P.x),abs(P.z));
     float corner=max(0.,n.y)*(1.-smoothstep(0.,.75,edgeDistance))*(1.-smoothstep(3.1,4.,P.y));
     light*=1.-.26*corner;
     // Empty slots have zero reach, and a lamp adds nothing beyond its reach.
     for(int i=0;i<12;i++){
       if(lights[i].w<=0.)continue;
       vec3 l=lights[i].xyz-P;float d=dot(l,l),reach=max(.01,lights[i].w);
       if(d>=reach*reach)continue;
       float f=max(0.,1.-sqrt(d)/reach);
       glow+=lamp*f*f*(.32+max(0.,dot(n,l)*inversesqrt(max(.00001,d))))*2.5;
     }
     float f=max(0.,1.-distance(P,flash.xyz)/5.);
     glow+=(flash.w<0.?vec3(.15,.76,1.):vec3(1.,.58,.18))*f*f*abs(flash.w);
     for(int i=0;i<4;i++){
       vec3 delta=P-feet[i].xyz;
       if(delta.y<.1 && delta.y> -3.)light*=1.-feet[i].w*.59*(1.-smoothstep(0.,.75,length(delta.xz)))*max(0.,n.y);
     }
   }
   vec3 color=K*tex*(light+glow)+glow*.115;
   if(M==2.){
    float spec=pow(max(0.,dot(n,normalize(v+sun))),24.)*smoothstep(0.,.2,lam);
    color+=K*vec3(1.,.8,.52)*spec*visibility*.98+vec3(.19,.21,.24)*pow(1.-max(0.,dot(n,v)),3.);
   }
   if(M==4.)color=K*1.2;
   if(M==7.)color=mix(vec3(.84,.12,.008),vec3(1.35,.88,.21),smoothstep(.22,.82,noise(uv*2.+time*.38)+.16*noise(uv*9.)));
   if(M==8.){
     float frost=noise(uv*3.);
     float shine=pow(1.-abs(dot(v,n)),3.);
     color=K*(.62+.24*frost)+vec3(.27,.36,.43)*shine;
     color+=vec3(.52)*smoothstep(.48,.5,frost)*(1.-smoothstep(.5,.52,frost))*(1.-smoothstep(.01,.09,span));
   }
   if(M==10.)color=K*(.93+.54*sin(time*8.-abs(P.x)*17.));
   float dist=distance(eye,P);
   vec3 fog=theme==1?vec3(.29,.45,.61):theme==2?vec3(.46,.66,.59):theme==3?vec3(.56,.24,.19):vec3(.43,.44,.53);
   if(theme==20)fog=vec3(.71,.68,.69);
   if(theme==21)fog=vec3(.95,.49,.26);
   if(theme==22)fog=vec3(.33,.6,.89);
   if(theme==23)fog=vec3(.58,.83,.75);
   if(theme==24)fog=vec3(.82,.58,.69);
   if(theme==25)fog=vec3(.36,.15,.62);
   if(theme==26)fog=vec3(.4,.14,.62);
   if(theme==27)fog=vec3(.04,.54,.71);
   if(theme==28)fog=vec3(.98,.59,.71);
   if(theme==29)fog=vec3(.91,.8,.61);
   if(theme==30)fog=vec3(.88,.47,.21);
   if(theme==31)fog=vec3(.24,.33,.62);
   if(theme==37)fog=vec3(.9,.71,.47);
   if(theme==4)fog=vec3(.55,.74,.94);
   if(theme==5)fog=vec3(.36,.15,.47);
   if(theme==6)fog=vec3(.09,.52,.56);
   if(theme==7)fog=vec3(.92,.47,.31);
   if(theme==8)fog=vec3(.28,.18,.52);
   if(theme==9)fog=vec3(0.557,0.796,0.961);
   if(theme==10)fog=vec3(0.839,0.537,0.286);
   if(theme==11)fog=vec3(0.224,0.463,0.451);
   if(theme==12)fog=vec3(0.118,0.235,0.412);
   if(theme==13)fog=vec3(0.545,0.843,0.922);
   if(theme==14)fog=vec3(0.137,0.322,0.408);
   if(theme==15)fog=vec3(0.765,0.204,0.075);
   if(theme==16)fog=vec3(1.000,0.671,0.384);
   if(theme==17)fog=vec3(0.667,0.373,0.871);
   if(theme==19)fog=vec3(.23,.33,.4);
   if(theme==18)fog=vec3(0.314,0.545,0.404);
   if(theme==18)color=mix(color,fog,.21*smoothstep(6.,27.,dist)*(1.-smoothstep(.2,3.7,P.y)));
   color=mix(color,fog,pass==2?0.:min(.85,1.-exp(-(extent>18.?.00013:.00022)*dist*dist)));
   color=grade(color,uv);
   // A short two-tone exposure on major confirmed hits. Keep the reticle
   // and HUD in their own pass, untouched by the contrast change.
   if(contact>0.){
     float luma=dot(color,vec3(.2126,.7152,.0722));
     vec3 ink=mix(vec3(.034,.021,.073),vec3(1.,.87,.63),smoothstep(.4,.69,luma));
     color=mix(color,ink,contact*(pass==2?.52:.84));
   }
   outColor=vec4(color,1.);
 }`
 const skyV=`#version 300 es
 out vec2 xy;
 void main(){xy=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(xy,1.,1.);}`
 const skyF=`#version 300 es
 precision highp float;
 uniform vec3 rightV,upV,dir;uniform vec2 scale;uniform float time;
 uniform highp int theme;
 in vec2 xy;out vec4 outColor;
 ${noise}
 ${inkGrade}
 void main(){
    vec3 r=normalize(dir+rightV*xy.x/scale.x+upV*xy.y/scale.y);
    vec2 uv=r.xz/(.15+max(.0,r.y))*.95+vec2(time*.008,0);
    float cloud=noise(uv*2.)*.58+noise(uv*4.)*.26+noise(uv*9.)*.13+noise(uv*19.)*.06;
    vec3 col=mix(vec3(1.1,.63,.34),vec3(.115,.19,.32),smoothstep(.04,.72,r.y));
    col+=vec3(.81,.46,.24)*smoothstep(.43,.78,cloud)*.73;
    float f=distance(r,normalize(vec3(-.5,.53,.84)));
    col+=vec3(1.,.69,.32)*(.13/(f+.07)+1.-smoothstep(.073,.075,f));
    if(theme==1){
      col=mix(vec3(.87,.99,1.),vec3(.09,.24,.51),smoothstep(.08,.98,r.y));
      col+=vec3(.7,.84,1.)*smoothstep(.42,.82,cloud)*.6;
      col+=vec3(.86,1.,1.)*(.035/(f+.08)+1.-smoothstep(.058,.06,f));
    }else if(theme==3){
      col=mix(vec3(.93,.29,.11),vec3(.155,.055,.11),smoothstep(.12,.78,r.y));
      col=mix(col,vec3(.11,.08,.14),.75*smoothstep(.37,.79,cloud));
      col+=vec3(.99,.43,.11)*smoothstep(.76,.9,cloud);
    }else if(theme==2){
      col=mix(vec3(1.,.86,.52),vec3(.034,.33,.39),smoothstep(.04,.84,r.y));
      col=mix(col,vec3(1.,.94,.72),.65*smoothstep(.33,.79,cloud));
      col+=vec3(1.,.81,.39)*(.08/(f+.065)+1.-smoothstep(.066,.067,f));
    }
    if(theme==4){
      col=mix(vec3(.92,.76,.76),vec3(.04,.25,.54),smoothstep(.01,.61,r.y));
      col+=vec3(.26,.69,.8)*smoothstep(.52,.76,cloud)*.62;
      col+=vec3(.89,.95,1.)*(1.-smoothstep(.094,.097,f));
    }
    if(theme==5){
      col=mix(vec3(.89,.17,.45),vec3(.056,.017,.16),smoothstep(.08,.49,r.y));
      col+=vec3(.19,.086,.25)*smoothstep(.38,.71,cloud);
      col+=vec3(1.,.81,.57)*(1.-smoothstep(.148,.15,f))*(.48+.52*smoothstep(.11,.23,fract(r.y*42.)));
    }
    if(theme==6){
      col=mix(vec3(.88,.84,.51),vec3(.01,.18,.24),smoothstep(.0,.72,r.y));
      col+=vec3(.39,.83,.7)*smoothstep(.52,.91,cloud);
      col+=vec3(1.,.87,.43)*(.07/(f+.055)+1.-smoothstep(.12,.122,f));
    }
    if(theme==7){
      col=mix(vec3(1.24,.59,.21),vec3(.25,.12,.39),smoothstep(.03,.78,r.y));
      float dusk=distance(r,normalize(vec3(-.6,.27,.85)));
      col+=vec3(1.,.64,.29)*(.085/(dusk+.04)+1.-smoothstep(.16,.162,dusk));
      col+=vec3(.75,.39,.22)*smoothstep(.47,.77,noise(uv*vec2(1.,8.))*.7+cloud*.3)*.62;
    }
    if(theme==8){
      col=mix(vec3(.44,.21,.63),vec3(.026,.013,.102),smoothstep(-.05,.51,r.y));
      float veil=1.-smoothstep(.02,.37,abs(r.x*.58+r.y-.33-.29*cloud));
      col+=mix(vec3(.22,.14,.71),vec3(.57,.16,.41),cloud)*veil*cloud*1.4;
      vec2 st=r.xz/(1.1+r.y)*216.;
      float seed=hash(floor(st));
      float star=1.-smoothstep(.0,.24,length(fract(st)-.5));
      col+=vec3(.85,.95,1.)*step(.966,seed)*star*(.87+.13*sin(time*2.+seed*1032.));
    }
    if(theme>=9){
      vec3 haze=vec3(.5),zenith=vec3(.1);
      if(theme==9){haze=vec3(0.557,0.796,0.961);zenith=vec3(0.137,0.337,0.678);}
      if(theme==10){haze=vec3(0.839,0.537,0.286);zenith=vec3(0.329,0.161,0.267);}
      if(theme==11){haze=vec3(0.224,0.463,0.451);zenith=vec3(0.059,0.082,0.196);}
      if(theme==12){haze=vec3(0.118,0.235,0.412);zenith=vec3(0.024,0.035,0.102);}
      if(theme==13){haze=vec3(0.545,0.843,0.922);zenith=vec3(0.286,0.553,0.678);}
      if(theme==14){haze=vec3(0.137,0.322,0.408);zenith=vec3(0.027,0.090,0.157);}
      if(theme==15){haze=vec3(0.765,0.204,0.075);zenith=vec3(0.188,0.027,0.129);}
      if(theme==16){haze=vec3(1.000,0.671,0.384);zenith=vec3(0.502,0.235,0.412);}
      if(theme==17){haze=vec3(0.667,0.373,0.871);zenith=vec3(0.133,0.082,0.278);}
      if(theme==18){haze=vec3(0.314,0.545,0.404);zenith=vec3(0.090,0.180,0.216);}
      if(theme==20){haze=vec3(.93,.83,.69);zenith=vec3(.23,.23,.38);}
      if(theme==21){haze=vec3(1.,.55,.23);zenith=vec3(.07,.55,.68);}
      if(theme==22){haze=vec3(.44,.64,.86);zenith=vec3(.024,.07,.22);}
      if(theme==23){haze=vec3(.64,.97,.87);zenith=vec3(.08,.4,.71);}
      if(theme==24){haze=vec3(.96,.64,.54);zenith=vec3(.22,.28,.61);}
      if(theme==25){haze=vec3(.38,.14,.62);zenith=vec3(.04,.014,.14);}
      if(theme==26){haze=vec3(.73,.15,.64);zenith=vec3(.026,.012,.13);}
      if(theme==27){haze=vec3(.04,.29,.51);zenith=vec3(.31,.93,1.);}
      if(theme==28){haze=vec3(1.13,.68,.69);zenith=vec3(.17,.06,.33);}
      if(theme==29){haze=vec3(1.,.77,.54);zenith=vec3(.19,.72,.91);}
      if(theme==30){haze=vec3(.99,.53,.15);zenith=vec3(.22,.16,.33);}
      if(theme==31){haze=vec3(.29,.34,.69);zenith=vec3(.063,.058,.25);}
      if(theme==37){haze=vec3(1.,.8,.55);zenith=vec3(.16,.42,.74);}
      col=mix(haze,zenith,smoothstep(.01,.72,r.y));
      if(theme>=23&&r.y<0.){
        float mist=noise(r.xz/(.16-r.y)*6.+time*.029);
        col=mix(haze,zenith*.3,smoothstep(.0,.69,-r.y))+.21*mist;
      }
      if(theme==22){
        float curtain=r.y-.53-.22*sin(6.*r.x+time*.17+cloud);
        col+=vec3(.09,.68,.49)*exp(-abs(curtain)*9.)*(.6+.4*noise(uv*vec2(92.,8.)));
      }
      if(theme==27){
        float shaft=noise(vec2(uv.x*9.+time*.34,uv.y));
        col+=vec3(.25,.52,.51)*smoothstep(.58,.9,shaft)*smoothstep(.1,.85,r.y);
      }else if(theme==31){
        col+=vec3(.25,.27,.53)*smoothstep(.42,.72,cloud);
      }else if(theme==12||theme==17||theme==14||theme==25||theme==26||theme==28){
        vec2 st=r.xz/(1.2+r.y)*173.;
        float seed=hash(floor(st));
        col+=step(.966,seed)*(1.-smoothstep(.02,.205,length(fract(st)-.5)))*vec3(.87,.96,1.);
        if(theme==12){
          col+=vec3(.28,.41,.57)*(1.-smoothstep(.19,.193,f));
          col+=vec3(.27,.65,.94)*(1.-smoothstep(.0,.042,abs(f-.19)));
        }else if(theme==28){
          float moon=length(r-normalize(vec3(.41,.55,.94)));
          col+=vec3(1.,.81,.59)*(1.-smoothstep(.16,.164,moon)+.18/(.4+moon*4.));
        }else if(theme==17){
          col+=vec3(.74,.29,.91)*(1.-smoothstep(.01,.23,abs(.36+r.y*.51-.37*r.x-cloud)));
        }
      }else{
        col+=haze*.44*smoothstep(.46,.69,cloud);
        vec3 sunbeam=theme==11||theme==18?vec3(.56,.92,.84):vec3(1.,.78,.36);
        col+=sunbeam*(.068/(f+.07)+1.-smoothstep(.091,.096,f));
        if(theme==10||theme==15)col*=smoothstep(.078,.083,f);
      }
    }
    // Pin the sky's stipple to view direction so it turns with the sky.
    outColor=vec4(grade(col,r.xz/(1.+r.y)*16.7),1.);
 }`
 // Enclose the entire near rectangle inside 18 cm even at ultrawide FOV.
 // The hand pass can then move close to the eye without taxing world depth.
 function clipPlanes(aspect,scale,viewmodel=false){
   if(viewmodel)return [.012,5]
   return [Math.min(.135,.18/Math.hypot(1,aspect/scale,1/scale)),116]
 }
 function init(canvas){
   const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})
   if(!gl)throw Error('WebGL 2 unavailable. Open this file in Chrome with graphics acceleration enabled.')
   function program(v,f){
     const p=gl.createProgram()
     for(let [kind,code] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
       const sh=gl.createShader(kind);gl.shaderSource(sh,code);gl.compileShader(sh)
       if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
       gl.attachShader(p,sh)
     }
     gl.linkProgram(p)
     if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
     return p
   }
   const main=program(vertex,frag),sky=program(skyV,skyF),depth=program(vertex,'#version 300 es\nprecision highp float; void main(){}')
   // Static batches upload once at their exact size. Streamed batches keep a
   // GPU buffer that only grows, by half again, and refill it in place.
   function batch(){
      let vao=gl.createVertexArray(),buf=gl.createBuffer(),n=0,capacity=0
      gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf)
      for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===3?1:3,gl.FLOAT,false,40,12*i)}
      return {load(mesh,stat=false){
          gl.bindBuffer(gl.ARRAY_BUFFER,buf)
          const data=mesh instanceof Float32Array?mesh:mesh.packed()
          n=data.length/10
          if(stat){gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);capacity=0;return}
          if(data.byteLength>capacity){
            capacity=Math.max(data.byteLength,Math.ceil(capacity*1.5),1<<20)
            gl.bufferData(gl.ARRAY_BUFFER,capacity,gl.STREAM_DRAW)
          }
          if(n)gl.bufferSubData(gl.ARRAY_BUFFER,0,data)
        },
        draw(){if(!n)return;gl.bindVertexArray(vao);gl.drawArrays(gl.TRIANGLES,0,n)}}
   }
   const arena=batch(),actors=batch(),view=batch()
   let loaded=-1
   // Look each uniform up once per program, then reuse the location.
   const locations=new Map()
   function loc(p,name){
     let table=locations.get(p)
     if(!table)locations.set(p,table=new Map())
     let at=table.get(name)
     if(at===undefined)table.set(name,at=gl.getUniformLocation(p,name))
     return at
   }
   const feet=new Float32Array(16),lamps=new Float32Array(48)
   let tex=gl.createTexture(),fb=gl.createFramebuffer()
   gl.bindTexture(gl.TEXTURE_2D,tex)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,2048,2048,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
   for(let [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0)
   gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
   // Sample the resolved arena, keeping hardware antialiasing and sharp HUD.
   // Four bilinear taps cover a 4x4 pixel footprint before the soft threshold.
   const bloom=program(skyV,`#version 300 es
     precision highp float;
     in vec2 xy; out vec4 outColor;
     uniform sampler2D source;
     uniform vec2 delta;
     uniform int stage;
     void main(){
       vec2 uv=xy*.5+.5;
       vec3 c;
       if(stage==0){
         c=.25*(texture(source,uv+delta).rgb+texture(source,uv-delta).rgb+
                 texture(source,uv+vec2(delta.x,-delta.y)).rgb+texture(source,uv+vec2(-delta.x,delta.y)).rgb);
         float peak=max(c.r,max(c.g,c.b));
         float edge=smoothstep(.69,.98,peak)*smoothstep(.79,1.34,peak+.34*(c.r+c.g+c.b));
         c*=edge;
       }else{
         c=texture(source,uv).rgb*.216;
         for(int i=1;i<=3;i++){
           float d=float(i)*2.-.65;
           float w=i==1?.228:i==2?.12:.044;
           c+=w*(texture(source,uv+delta*d).rgb+texture(source,uv-delta*d).rgb);
         }
         if(stage==2)c*=.46;
       }
       outColor=vec4(c,1.);
     }`)
   const targets=Array.from({length:3},(_,i)=>({tex:gl.createTexture(),fb:i?gl.createFramebuffer():null}))
   let bw=0,bh=0,available=true
   function halo(){
     if(!available||!canvas.width||!canvas.height)return
     const w=canvas.width,h=canvas.height,qw=Math.ceil(w/4),qh=Math.ceil(h/4)
     if(w!==bw||h!==bh){
       bw=w;bh=h
       for(const {tex:surface,fb:target} of targets){
         gl.bindTexture(gl.TEXTURE_2D,surface)
         for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR)
         for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
         gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,target?qw:w,target?qh:h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
         if(target){
           gl.bindFramebuffer(gl.FRAMEBUFFER,target)
           gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,surface,0)
           if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)available=false
         }
       }
       gl.bindFramebuffer(gl.FRAMEBUFFER,null)
       if(!available){gl.bindTexture(gl.TEXTURE_2D,tex);return}
     }
     gl.disable(gl.DEPTH_TEST);gl.useProgram(bloom);gl.bindVertexArray(null)
     for(let i=0;i<3;i++){
       gl.bindTexture(gl.TEXTURE_2D,targets[i].tex)
       if(!i)gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h)
       gl.bindFramebuffer(gl.FRAMEBUFFER,targets[(i+1)%3].fb)
       gl.viewport(0,0,i===2?w:qw,i===2?h:qh)
       gl.uniform1i(loc(bloom,'stage'),i)
       gl.uniform2f(loc(bloom,'delta'),i===0?1/w:i===1?1/qw:0,i===0?1/h:i===1?0:1/qh)
       if(i===2){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE_MINUS_DST_COLOR,gl.ONE)}
       gl.drawArrays(gl.TRIANGLES,0,3)
     }
     gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.bindTexture(gl.TEXTURE_2D,tex)
   }
   // Reuse the same GPU buffers and shadow texture on rotation. Fill unused
   // light slots so a previous arena cannot leave phantom lamps behind.
   // Built static arenas, most recent last. Arena.build depends only on the
   // map index: breakable props are drawn per frame by Arena.scenery.
   const built=new Map(),KEEP=4
   function geometry(index){
     let data=built.get(index)
     if(data)built.delete(index)
     else{const mesh=new Mesh();Arena.build(mesh);data=mesh.packed()}
     built.set(index,data)
     while(built.size>KEEP)built.delete(built.keys().next().value)
     return data
   }
   // Build a map into the cache without switching the live one. Pass the
   // live integrity so the active map's breakable cover is restored too.
   function prepare(index,integrity){
     if(built.has(index)||!Number.isInteger(index)||index<0||index>=Arena.maps.length)return
     const keep=Arena.index
     try{Arena.select(index);geometry(index)}
     finally{Arena.select(keep,integrity)}
   }
   function changeMap(){
     arena.load(geometry(Arena.index),true)
     gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
     gl.enable(gl.DEPTH_TEST);gl.viewport(0,0,2048,2048);gl.clear(gl.DEPTH_BUFFER_BIT)
     gl.useProgram(depth);gl.uniform1f(loc(depth,'extent'),Arena.extent||18);gl.uniform1i(loc(depth,'pass'),1);arena.draw()
     gl.bindFramebuffer(gl.FRAMEBUFFER,null)
     loaded=Arena.index
     gl.useProgram(sky);gl.uniform1i(loc(sky,'theme'),loaded)
     gl.useProgram(main);gl.uniform1f(loc(main,'extent'),Arena.extent||18);gl.uniform1i(loc(main,'theme'),loaded)
     lamps.fill(0)
     Arena.lights.slice(0,12).forEach((l,i)=>lamps.set([l.x,l.y,l.z,l.r],4*i))
     gl.uniform4fv(loc(main,'lights[0]'),lamps)
   }
   function draw(cam,entities,weapon,t,players,flash,fov,weaponFov=64,adsFov,viewCam={x:0,y:0,z:0,yaw:0,pitch:0}){
     if(loaded!==Arena.index)changeMap()
     const aspect=canvas.width/canvas.height
     gl.viewport(0,0,canvas.width,canvas.height)
     function camera(p,c,angle,viewmodel=false){
       gl.useProgram(p)
       const {x,y,z,yaw:a,pitch:b,roll:r=0}=c
       gl.uniform3f(loc(p,'eye'),x,y,z)
       basis(0,0,1,a,-b,r);gl.uniform3f(loc(p,'dir'),axis[0],axis[1],axis[2])
       basis(1,0,0,a,-b,r);gl.uniform3f(loc(p,'rightV'),axis[0],axis[1],axis[2])
       basis(0,1,0,a,-b,r);gl.uniform3f(loc(p,'upV'),axis[0],axis[1],axis[2])
       let scale=1/Math.tan(angle*PI/360)
       gl.uniform2f(loc(p,'scale'),scale/aspect,scale);gl.uniform1f(loc(p,'time'),t)
       if(p===main){
         const [near,far]=clipPlanes(aspect,scale,viewmodel)
         gl.uniform2f(loc(p,'depthRange'),(far+near)/(far-near),2*near*far/(far-near))
       }
     }
     // A backdrop replaces the sky and arena with one flat colour, for
     // photographing the view pass alone (the Codex renders weapons this way).
     if(cam.backdrop!=null){
       const v=cam.backdrop,[r,g,b]=Array.isArray(v)?v:[v,v,v]
       gl.clearColor(r,g,b,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST)
       camera(main,viewCam,adsFov??weaponFov,true)
       gl.uniform1i(loc(main,'pass'),2);gl.uniform1i(loc(main,'anchored'),1);gl.uniform1f(loc(main,'contact'),0);gl.uniform4fv(loc(main,'flash'),flash)
       view.load(weapon)
       gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);view.draw();gl.disable(gl.BLEND)
       return
     }
     gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST)
     camera(sky,cam,fov);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)
     gl.enable(gl.DEPTH_TEST);camera(main,cam,fov)
     gl.uniform1i(loc(main,'pass'),0)
     gl.uniform1f(loc(main,'contact'),cam.contact||0)
     gl.uniform4fv(loc(main,'flash'),flash)
     for(let i=0;i<4;i++){
       const q=players[i]
       feet[4*i]=q?q.x:0;feet[4*i+1]=q?q.y:0;feet[4*i+2]=q?q.z:0;feet[4*i+3]=q?1:0
     }
     gl.uniform4fv(loc(main,'feet[0]'),feet)
     const anchored=loc(main,'anchored')
     gl.uniform1i(anchored,0);arena.draw()
     gl.uniform1i(anchored,1);actors.load(entities);actors.draw()
     if(cam.bloom)halo()
     if(weapon){
       gl.clear(gl.DEPTH_BUFFER_BIT);camera(main,viewCam,adsFov??weaponFov,true)
       gl.uniform1i(loc(main,'pass'),2);view.load(weapon)
       gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);view.draw();gl.disable(gl.BLEND)
     }
   }
   draw.prepare=prepare
   return draw
 }
 return {Mesh,init,rotate,add,sub,mul,unit,cross,clipPlanes}
})()
