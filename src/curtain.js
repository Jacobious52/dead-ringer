// Curtain call. Head-and-hat portraits for the scoreboard and result cards,
// the round winner's hero shot and the match-end line-up. Every shot uses
// the arena the match was played on and the game's own renderer.
const Curtain=(()=>{
 const {PI,sin,cos,atan2,hypot,tan,min,max,abs}=Math
 const clamp=(v,a,b)=>min(b,max(a,v)),ease=u=>u*u*(3-2*u)

 // Portraits. Each head is drawn over black and over white by the view
 // pass, and the difference gives an exact matte, as the Codex does for
 // weapons. One shot per look and colour, kept for the session.
 const SIZE=96,FOV=22,DIST=2.4,SUN=2.2
 const shots=new Map(),queue=new Map(),mesh=new Graphics.Mesh()
 let scratch=null
 const key=(look,color)=>Looks.encode(look)+color
 // Turned a little off the lens so the hat and the face both read.
 const pose=(g,look,color)=>g.group([0,0,0],PI-.42,-.08,0,1,()=>Looks.head(g,look,color,0,'#fff0ba'))
 function frame(look,color,crop){
   mesh.reset();pose(mesh,look,color)
   const d=mesh.packed()
   let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
   for(let i=0;i<d.length;i+=10){
     const x=d[i],y=d[i+1],z=d[i+2]
     if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z
   }
   if(!(x1>x0))return null
   const half=DIST*tan(FOV*PI/360)*crop
   let k=.86*2*half/max(x1-x0,y1-y0)
   k*=DIST/(DIST+(z1-z0)*k/2)
   const at=[-(x0+x1)/2*k,-(y0+y1)/2*k,DIST-(z0+z1)/2*k]
   mesh.reset()
   mesh.group([0,0,0],SUN,0,0,1,()=>mesh.group(at,0,0,0,k,()=>pose(mesh,look,color)))
   return mesh
 }
 function capture(render,canvas,look,color,t){
   const side=min(canvas.width,canvas.height)
   const model=frame(look,color,side/canvas.height)
   if(!model)return null
   const sx=(canvas.width-side)/2,sy=(canvas.height-side)/2
   const view={x:0,y:0,z:0,yaw:SUN,pitch:0}
   scratch??=document.createElement('canvas')
   scratch.width=SIZE;scratch.height=SIZE*2
   const c=scratch.getContext('2d',{willReadFrequently:true})
   for(const [i,backdrop] of [0,1].entries()){
     render({...view,backdrop},null,model,t,[],[0,0,0,0],FOV,FOV,view)
     c.drawImage(canvas,sx,sy,side,side,0,i*SIZE,SIZE,SIZE)
   }
   const dark=c.getImageData(0,0,SIZE,SIZE),light=c.getImageData(0,SIZE,SIZE,SIZE)
   const out=new ImageData(SIZE,SIZE),a=dark.data,b=light.data,o=out.data
   for(let i=0;i<a.length;i+=4){
     const alpha=1-((b[i]-a[i])+(b[i+1]-a[i+1])+(b[i+2]-a[i+2]))/765
     if(alpha<.02)continue
     o[i]=a[i]/alpha;o[i+1]=a[i+1]/alpha;o[i+2]=a[i+2]/alpha;o[i+3]=alpha*255
   }
   const shot=document.createElement('canvas')
   shot.width=shot.height=SIZE
   shot.getContext('2d').putImageData(out,0,0)
   return shot
 }
 // The shot for this look, or null until it has been developed. Asking for
 // a missing one queues it for the next quiet frame.
 function head(look,color){
   const k=key(look,color)
   if(shots.has(k))return shots.get(k)
   queue.set(k,{look,color})
   return null
 }
 // Call before the frame's own render, which paints over the scratch work.
 function develop(render,canvas,t,limit=1){
   // Headless stand-ins have no canvas to develop into.
   if(!queue.size||!canvas?.width||typeof document.createElement!=='function')return 0
   let taken=0
   for(const [k,{look,color}] of queue){
     if(taken>=limit)break
     queue.delete(k)
     shots.set(k,capture(render,canvas,look,color,t))
     taken++
   }
   return taken
 }

 // Staging. Both shots look for an unobstructed lens before the cut and
 // never move the camera through a wall while it drifts.
 const floor=at=>Sim.floorAt?.(at)
 // Weapon stands sit at hip height. One between the lens and the subject
 // would fill the frame, so keep the whole view cone in front of them clear.
 function unblocked(s,subject,lens){
   const dx=subject.x-lens.x,dz=subject.z-lens.z,len=hypot(dx,dz)||1
   return (s.pickups||[]).every(q=>{
     const x=q.x-lens.x,z=q.z-lens.z
     const along=(x*dx+z*dz)/len,side=abs(x*dz-z*dx)/len
     return along<-.4||along>len-.6||side>along*1.1+.6
   })
 }
 const ring=n=>[0,...Array.from({length:n},(_,i)=>(i>>1)+1).map((k,i)=>i%2?-k:k)]
 // Round winner: a low three-quarter angle in front of the fighter.
 const HERO={height:.85,aim:1.12,sweep:.34,fov:46}
 function hero(s,id){
   const p=s.players[id]
   if(!p?.hp||p.absent)return null
   const k=p.scale||1
   const marks=[.38,1.05,1.72].map(y=>({x:p.x,y:p.y+y*k,z:p.z}))
   // Full body first. A clear weapon stand view beats a closer lens, and a
   // close lens beats no hero shot at all.
   for(const [r,tidy] of [[4.2,true],[3.5,true],[4.2,false],[3.5,false],[2.7,false]])for(const step of ring(12)){
     const bearing=p.yaw+.45+step*PI/7
     const clear=[0,.5,1].every(u=>{
       const at=lens({x:p.x,y:p.y,z:p.z,bearing,r},u,HERO)
       return marks.every(m=>Sim.visible(m,at))&&(!tidy||unblocked(s,p,at))
     })
     // Turned three-quarters to the lens, chest to the camera's path.
     if(clear)return {kind:'hero',id,x:p.x,y:p.y,z:p.z,bearing,r,yaw:bearing-.75}
   }
   return null
 }
 function lens(stage,u,shape){
   const b=stage.bearing+shape.sweep*(u-.5),r=stage.r*(1.12-.16*u)
   return {x:stage.x+r*sin(b),y:stage.y+shape.height,z:stage.z+r*cos(b)}
 }
 // Match end: the winners stand at the front, the beaten lie behind them.
 const FINALE={height:1.45,aim:1.02,sweep:.22,fov:50,depth:2.15,gap:1.3}
 // After the Bellkeeper falls the whole crew takes its place on the dais.
 // This also works when the first seat left, or finished the wave downed.
 function squad(s){
   const podium=Arena.at(s.map).podium
   const crew=s.players.filter(a=>!a.absent&&!a.waiting)
   if(s.outcome!=='survived'||!podium||!crew.length)return null
   const r=3.4+(crew.length-1)*1.1
   const winners=crew.map((a,i)=>{
     const side=(i-(crew.length-1)/2)*1.02
     return {...podium,x:podium.x+side,yaw:PI+atan2(side,r),id:a.id,look:Looks.of(a),scale:a.scale||1}
   })
   return {...podium,kind:'finale',bearing:PI,r,winners,losers:[]}
 }
 function finale(s){
   if(s.horde)return squad(s)
   const lead=s.players[s.winner]
   if(!lead?.hp)return null
   const present=s.players.filter(a=>!a.absent&&!a.waiting)
   const winners=present.filter(a=>a===lead||s.teams&&a.team===lead.team&&a!==lead)
   winners.sort((a,b)=>(b===lead)-(a===lead))
   const losers=present.filter(a=>!winners.includes(a))
   const base=floor({x:lead.x,y:lead.y+.6,z:lead.z})||{x:lead.x,y:lead.y,z:lead.z}
   const standing=at=>{
     const f=floor({x:at.x,y:base.y+.9,z:at.z})
     return f&&abs(f.y-base.y)<.75?f:null
   }
   let best=null
   // A clear weapon-stand view first, then any clear lens, then a closer one.
   search:for(const [r,tidy] of [[4.7,true],[4.7,false],[3.7,false],[2.9,false]])for(const step of ring(15)){
     const bearing=lead.yaw+step*PI/8
     const fx=sin(bearing),fz=cos(bearing),rx=cos(bearing),rz=-sin(bearing)
     const stage={x:base.x,y:base.y,z:base.z,bearing,r}
     const ends=[0,.5,1].map(u=>lens(stage,u,FINALE))
     const chest={x:base.x,y:base.y+1.2,z:base.z}
     if(!ends.every(c=>Sim.visible(c,chest)&&Sim.visible(c,{...chest,y:base.y+.35})&&(!tidy||unblocked(s,base,c))))continue
     const seen=at=>ends.every(c=>Sim.visible(c,{x:at.x,y:at.y+.5,z:at.z}))
     const reach=(a,b)=>Sim.visible({x:a.x,y:a.y+.8,z:a.z},{x:b.x,y:b.y+.8,z:b.z})
     // Each place must stand on the same floor, in view and with room to fall.
     const place=(side,depth)=>{
       const at=standing({x:base.x+rx*side-fx*depth,z:base.z+rz*side-fz*depth})
       if(!at||!reach(base,at)||!seen(at))return null
       for(const [dx,dz] of [[rx,rz],[-rx,-rz],[-fx,-fz]])
         if(!Sim.visible({x:at.x,y:at.y+.5,z:at.z},{x:at.x+dx*.7,y:at.y+.5,z:at.z+dz*.7}))return null
       return at
     }
     let score=0
     const front=winners.map((w,i)=>{
       if(!i)return base
       const at=place(i%2?.95:-.95,0)
       if(at)score++
       return at||standing({x:base.x+rx*.6,z:base.z+rz*.6})||base
     })
     const lanes=losers.length===1?[0]:losers.length===2?[-.8,.8]:[0,-FINALE.gap,FINALE.gap,-2*FINALE.gap,2*FINALE.gap]
     const back=losers.map((l,i)=>{
       for(const depth of [FINALE.depth,1.55,1.1]){
         const at=place(lanes[i]??0,depth)
         if(at){score+=2;return at}
       }
       return null
     })
     if(!best||score>best.score)best={score,bearing,front,back,r}
     if(score===2*losers.length+winners.length-1)break search
   }
   if(!best)return null
   const {r}=best
   const {bearing}=best,fx=sin(bearing),fz=cos(bearing),rx=cos(bearing),rz=-sin(bearing)
   // Aim between the winners and the fallen so the whole group fits.
   const cx=base.x-fx*.75,cz=base.z-fz*.75
   const facing=x=>atan2(base.x+fx*r-x.x,base.z+fz*r-x.z)
   return {kind:'finale',x:cx,y:base.y,z:cz,bearing,r:r+.75,
     winners:winners.map((w,i)=>{const at=best.front[i];return {id:w.id,look:Looks.of(w),scale:w.scale||1,x:at.x,y:at.y,z:at.z,yaw:facing(at)+(i?.25:-.12)}}),
     losers:losers.map((l,i)=>{
       const at=best.back[i]||{x:base.x-fx*1.1+rx*spread(i),y:base.y,z:base.z-fz*1.1+rz*spread(i)}
       return {id:l.id,look:Looks.of(l),scale:l.scale||1,x:at.x,y:at.y,z:at.z,yaw:facing(at)+(i%2?.5:-.5)}
     })}
   function spread(i){return [0,-.9,.9,-1.8][i]??0}
 }
 // Ragdolls for the beaten, settled once so they lie slumped where they fell.
 function fallen(stage){
   return stage.losers.map((l,i)=>{
     const body=Ragdoll.create({id:l.id,look:l.look,scale:l.scale,x:l.x,y:l.y,z:l.z,yaw:l.yaw,vx:0,vy:0,vz:0,walk:0},
       i%3===1?{x:sin(l.yaw)*2.4,y:1,z:cos(l.yaw)*2.4}:{})
     Ragdoll.step(body,3)
     return body
   })
 }
 // Move `cam` along the chosen path. `aspect` frames the subject left of
 // centre on a wide screen to leave the right side for the results card.
 const SIDE=.42
 function camera(stage,cam,age,aspect){
   const shape=stage.kind==='hero'?HERO:FINALE
   const u=ease(clamp(age/14,0,1))
   const at=lens(stage,u,shape)
   // A quick push in on the cut.
   const push=1+.22*(1-ease(clamp(age/.8,0,1)))
   at.x=stage.x+(at.x-stage.x)*push;at.z=stage.z+(at.z-stage.z)*push
   const aim={x:stage.x,y:stage.y+shape.aim,z:stage.z}
   const yaw=atan2(aim.x-at.x,aim.z-at.z),pitch=atan2(aim.y-at.y,hypot(aim.x-at.x,aim.z-at.z))
   const shift=wide(aspect)?atan2(SIDE*tan(shape.fov*PI/360)*aspect,1):0
   Object.assign(cam,at,{yaw:yaw+shift,pitch,roll:0,zoom:shape.fov,staged:true})
   return cam
 }
 const wide=aspect=>aspect>=1.3
 return {head,develop,hero,finale,fallen,camera,wide,SIZE,
   get pending(){return queue.size},get developed(){return shots.size}}
})()
