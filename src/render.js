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
 const objects=new Map(),stamps=new Map()
 let stream=new Float32Array(300000)
 class Mesh {
  constructor(){this.data=[];this.transform=null;this.instances=[];this.owner=[];this.part=0;this.open=false}
  // Cache immutable parts. Use one rigid transform per instance rather than rebuilding
  // the same barrel, rivet and glove triangles each frame. packed() is uploaded immediately.
  instance(key,make){
    if(!objects.has(key)){
      const m=new Mesh()
      make(m)
      objects.set(key,new Float32Array(m.data))
    }
    const tr=this.transform||((p)=>p),o=tr([0,0,0]),d=objects.get(key)
    this.instances.push({d,o,a:sub(tr([1,0,0]),o),b:sub(tr([0,1,0]),o),c:sub(tr([0,0,1]),o)})
  }
  // Cache a rigid part with its coplanar faces separated by settle(), then
  // copy it into this mesh as ordinary triangles under the current transform.
  // Use it for decorated pieces drawn every frame, like cosmetics.
  stamp(key,make){
    if(!stamps.has(key)){
      const m=new Mesh()
      make(m)
      // A raised face can land near a third one, so repeat until clean.
      for(let i=0;i<4&&m.settle(.004,.006);i++);
      stamps.set(key,{d:m.data.slice(),owner:m.owner.slice(),parts:m.part})
    }
    const {d,owner,parts}=stamps.get(key),tr=this.transform||((p)=>p),o=tr([0,0,0])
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
    if(!this.instances.length)return new Float32Array(this.data)
    let off=this.data.length,len=off
    for(const part of this.instances)len+=part.d.length
    if(stream.length<len)stream=new Float32Array(len*2)
    const f=stream
    f.set(this.data)
    for(const {d,o,a,b,c} of this.instances){
      for(let i=0;i<d.length;i+=10){
        const x=d[i],y=d[i+1],z=d[i+2],u=d[i+3],v=d[i+4],w=d[i+5]
        for(let j=0;j<3;j++){
          f[off+j]=o[j]+a[j]*x+b[j]*y+c[j]*z
          f[off+j+3]=a[j]*u+b[j]*v+c[j]*w
        }
        f[off+6]=d[i+6];f[off+7]=d[i+7];f[off+8]=d[i+8];f[off+9]=d[i+9];off+=10
      }
    }
    return f.subarray(0,len)
  }
  group(pos,y,x,z,k,fn){
    const prior=this.transform
    const scale=Array.isArray(k)?p=>p.map((n,i)=>n*k[i]):p=>mul(p,k)
    this.transform=p=>{let v=add(pos,rotate(scale(p),y,x,z));return prior?prior(v):v}
    fn();this.transform=prior
  }
  // A material 12 triangle with an opacity per corner, for soft shading.
  shadeTri(a,b,c,alphas){
    if(this.transform){a=this.transform(a);b=this.transform(b);c=this.transform(c)}
    const n=unit(cross(sub(b,a),sub(c,a)))
    ;[a,b,c].forEach((p,i)=>this.data.push(...p,...n,alphas[i],0,0,12))
    this.owner.push(++this.part)
  }
  tri(a,b,c,col,m=0){
    if(this.transform){a=this.transform(a);b=this.transform(b);c=this.transform(c)}
    const n=unit(cross(sub(b,a),sub(c,a))),r=rgb(col)
    for(const p of [a,b,c]) this.data.push(...p,...n,...r,m)
    this.owner.push(this.open?this.part:++this.part)
  }
  // Every triangle remembers the primitive that emitted it, so settle()
  // can move a whole face at once.
  shape(fn){
    if(this.open)return fn()
    this.part++;this.open=true
    try{fn()}finally{this.open=false}
  }
  quad(a,b,c,d,col,m){this.shape(()=>{this.tri(a,b,c,col,m);this.tri(a,c,d,col,m)})}
  // Z-fighting guard for static geometry. Two faces that look the same way,
  // overlap and lie within `near` of one plane cannot be ordered by the depth
  // buffer. The face drawn later is raised `lift` along its normal, so trim
  // and decals always win over the surface they were laid on. Identically
  // shaded faces are left alone: they cannot shimmer.
  settle(near=.003,lift=.006){
    const d=this.data,count=d.length/30,faces=new Map(),order=[]
    const info=new Array(count)
    for(let t=0;t<count;t++){
      const i=t*30,nx=d[i+3],ny=d[i+4],nz=d[i+5]
      if(!(nx*nx+ny*ny+nz*nz>.5))continue
      const dir=Math.round(nx*500)+','+Math.round(ny*500)+','+Math.round(nz*500)
      const off=nx*d[i]+ny*d[i+1]+nz*d[i+2]
      const id=(this.owner[t]??-t)+'|'+dir+'|'+Math.round(off*2e4)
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
  box(x,y,z,w,h,d,col,m=0,ry=0,rz=0,rx=0){this.shape(()=>{
    let p=[]
    for(let i=0;i<8;i++)p.push(add([x,y,z],rotate([(i&1?.5:-.5)*w,(i&2?.5:-.5)*h,(i&4?.5:-.5)*d],ry,rx,rz)))
    for(const [a,b,c,e] of [[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]])this.quad(p[a],p[b],p[c],p[e],col,m)
  })}
  cyl(x,y,z,r,s,h,N,col,m=0,rx=0,rz=0,ry=0){this.shape(()=>{
    const pt=(i,a,k)=>add([x,y,z],rotate([C(i*TAU/N)*a,k,S(i*TAU/N)*a],ry,rx,rz))
    for(let i=0;i<N;i++){
      let a=pt(i,r,-h/2),b=pt(i+1,r,-h/2),c=pt(i+1,s,h/2),d=pt(i,s,h/2)
      this.quad(a,d,c,b,col,m)
      if(i>0&&i<N-1){if(r)this.tri(pt(0,r,-h/2),a,b,col,m);if(s)this.tri(pt(0,s,h/2),c,d,col,m)}
    }
  })}
  // Oriented square-section bar with endpoints a and b.
  bar(a,b,w,d,c,m=0){
    const delta=sub(b,a)
    this.box(...mul(add(a,b),.5),w,d,Math.hypot(...delta),c,m,Math.atan2(delta[0],delta[2]),0,-Math.atan2(delta[1],Math.hypot(delta[0],delta[2])))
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
 const vec3 sun=normalize(vec3(-.62,.88,.45));
 void main(){
  P=pos;N=norm;K=tint;M=mat;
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
    // Stipple anchored to the surface, not the screen. Fade to its mean
    // once a dot cell shrinks toward a pixel, before it aliases.
    vec2 grid=mat2(.8,.6,-.6,.8)*uv*9.;
    float cells=max(fwidth(grid.x),fwidth(grid.y));
    float dotSize=mix(smoothstep(.15,.39,length(fract(grid)-.5)),.75,smoothstep(.3,.6,cells));
    c+=(dotSize-.75)*shade*.032;
    return clamp((c-.36)*1.045+.36,0.,1.);
 }`
 const frag=`#version 300 es
 precision highp float;
 in vec3 P,N,K,L;flat in float M;
 uniform vec3 eye;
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
   // the wall with v pointing up the face.
   vec3 tu=an.y>max(an.x,an.z)?normalize(cross(n,vec3(0,0,1))):normalize(vec3(-n.z,0.,n.x));
   vec2 uv=vec2(dot(P,tu),dot(P,cross(tu,n)));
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
     for(int i=0;i<12;i++){
       vec3 l=lights[i].xyz-P;float d=dot(l,l);
       float f=max(0.,1.-sqrt(d)/max(.01,lights[i].w));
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
      col=mix(haze,zenith,smoothstep(.01,.72,r.y));
      if(theme==12||theme==17||theme==14){
        vec2 st=r.xz/(1.2+r.y)*173.;
        float seed=hash(floor(st));
        col+=step(.966,seed)*(1.-smoothstep(.02,.205,length(fract(st)-.5)))*vec3(.87,.96,1.);
        if(theme==12){
          col+=vec3(.28,.41,.57)*(1.-smoothstep(.19,.193,f));
          col+=vec3(.27,.65,.94)*(1.-smoothstep(.0,.042,abs(f-.19)));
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
   function batch(){
      let vao=gl.createVertexArray(),buf=gl.createBuffer(),n=0
      gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf)
      for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===3?1:3,gl.FLOAT,false,40,12*i)}
      return {load(mesh,stat=false){gl.bindBuffer(gl.ARRAY_BUFFER,buf);const data=mesh.packed();gl.bufferData(gl.ARRAY_BUFFER,data,stat?gl.STATIC_DRAW:gl.STREAM_DRAW);n=data.length/10},
        draw(){gl.bindVertexArray(vao);gl.drawArrays(gl.TRIANGLES,0,n)}}
   }
   const arena=batch(),actors=batch(),view=batch()
   let loaded=-1
   const loc=(p,name)=>gl.getUniformLocation(p,name)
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
       gl.uniform2f(loc(bloom,'delta'),[1/w,1/qw,0][i],[1/h,0,1/qh][i])
       if(i===2){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE_MINUS_DST_COLOR,gl.ONE)}
       gl.drawArrays(gl.TRIANGLES,0,3)
     }
     gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.bindTexture(gl.TEXTURE_2D,tex)
   }
   // Reuse the same GPU buffers and shadow texture on rotation. Fill unused
   // light slots so a previous arena cannot leave phantom lamps behind.
   function changeMap(){
     const mesh=new Mesh()
     Arena.build(mesh);arena.load(mesh,true)
     gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
     gl.enable(gl.DEPTH_TEST);gl.viewport(0,0,2048,2048);gl.clear(gl.DEPTH_BUFFER_BIT)
     gl.useProgram(depth);gl.uniform1f(loc(depth,'extent'),Arena.extent||18);gl.uniform1i(loc(depth,'pass'),1);arena.draw()
     gl.bindFramebuffer(gl.FRAMEBUFFER,null)
     loaded=Arena.index
     gl.useProgram(sky);gl.uniform1i(loc(sky,'theme'),loaded)
     gl.useProgram(main);gl.uniform1f(loc(main,'extent'),Arena.extent||18);gl.uniform1i(loc(main,'theme'),loaded)
     const lamps=new Float32Array(48)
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
       gl.uniform3fv(loc(p,'dir'),rotate([0,0,1],a,-b,r))
       gl.uniform3fv(loc(p,'rightV'),rotate([1,0,0],a,-b,r))
       gl.uniform3fv(loc(p,'upV'),rotate([0,1,0],a,-b,r))
       let scale=1/Math.tan(angle*PI/360)
       gl.uniform2f(loc(p,'scale'),scale/aspect,scale);gl.uniform1f(loc(p,'time'),t)
       if(p===main){
         const [near,far]=clipPlanes(aspect,scale,viewmodel)
         gl.uniform2f(loc(p,'depthRange'),(far+near)/(far-near),2*near*far/(far-near))
       }
     }
     gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST)
     camera(sky,cam,fov);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)
     gl.enable(gl.DEPTH_TEST);camera(main,cam,fov)
     gl.uniform1i(loc(main,'pass'),0)
     gl.uniform1f(loc(main,'contact'),cam.contact||0)
     gl.uniform4fv(loc(main,'flash'),flash)
     gl.uniform4fv(loc(main,'feet[0]'),Array.from({length:4},(_,i)=>players[i]?[players[i].x,players[i].y,players[i].z,1]:[0,0,0,0]).flat())
     arena.draw();actors.load(entities);actors.draw()
     if(cam.bloom)halo()
     if(weapon){
       gl.clear(gl.DEPTH_BUFFER_BIT);camera(main,viewCam,adsFov??weaponFov,true)
       gl.uniform1i(loc(main,'pass'),2);view.load(weapon)
       gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);view.draw();gl.disable(gl.BLEND)
     }
   }
   return draw
 }
 return {Mesh,init,rotate,add,sub,mul,unit,cross,clipPlanes}
})()
