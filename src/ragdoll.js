// Cosmetic only. No live actor or authoritative state is changed by a fall.
// Positions and velocities use the same metres and seconds as the match.
const Ragdoll=(()=>{
 const H=1/120,gravity=34
 const {sin,cos,abs,min,max,sqrt,hypot,atan2}=Math
 const {unit,cross,sub}=Graphics
 const pos=p=>[p.x,p.y,p.z]
 function create(player,impulse={},breakup=false){
   const points=[],links=[],arms=[],legs=[]
   const rig=player.grunt?Sim.gruntPose(player):null,k=rig?Sim.gruntScale:(player.scale||1)
   const c=cos(player.yaw),s=sin(player.yaw),walk=player.slide?0:player.walk||0
   const crouch=player.slide?.34:0
   function joint(x,y,z,r,weight=1){
     x*=k;y*=k;z*=k;r*=k
     const p={x:player.x+x*c+z*s,y:player.y+y,z:player.z+z*c-x*s,r,w:1/weight}
     points.push(p)
     return p
   }
   // Equal limits are rigid segments. Different limits bound joint flexion
   // and stop the lower arm, shins or helmet folding back into the armour.
   function link(a,b,lo,hi){
     if(lo===undefined)lo=hi=hypot(b.x-a.x,b.y-a.y,b.z-a.z)
     else {lo*=k;hi*=k}
     links.push({a,b,lo,hi,share:a.w/(a.w+b.w)})
   }
   const pelvis=joint(...(rig?.pelvis||[0,.925-crouch,0]),.207,3)
   const chest=joint(...(rig?.chest||[0,1.24-crouch,0]),.221,3)
   const head=joint(...(rig?.head||[0,1.65-crouch,0]),.252,1.5)
   const armour=[pelvis,chest,joint(rig?.chest[0]||0,(rig?.chest[1]??1.24)-.05-crouch,(rig?.chest[2]||0)+.155,.095)]
   for(const side of [-1,1]){
     const limb=rig?.limbs[arms.length]
     const shoulder=joint(...(limb?.shoulder||[side*.314,1.30-crouch,0]),.179,1.4)
     const hip=joint(...(limb?.hip||[side*.156,.817-crouch,0]),.131,1.5)
     armour.push(shoulder,hip)
     const elbow=joint(...(limb?.elbow||[side*.292,1.018-crouch,.21]),.101)
     const hand=joint(...(limb?.hand||[side*.11,1.2-crouch,.46]),.115,.68)
     const knee=joint(...(limb?.knee||[side*.184,.45-crouch*.23,.115+side*walk*.21+crouch*.76]),.134)
     const foot=joint(...(limb?.foot||[side*.18,.164,side*walk*.34-crouch*.06]),.168)
     if(rig){
       // Preserve the attack and gait on the first physics frame. A fully
       // extended swipe has longer bones than the fighter's gun-ready pose.
       link(shoulder,elbow);link(elbow,hand);link(hip,knee);link(knee,foot)
       link(shoulder,hand,.19,1.15);link(hip,foot,.24,.95)
       link(hand,chest,.31,1.38);link(knee,shoulder,.5,1.17)
       link(shoulder,head,.34,.65)
       arms.push({shoulder,elbow,hand});legs.push({hip,knee,foot})
       continue
     }
     link(shoulder,elbow);link(elbow,hand);link(shoulder,hand,.29,.72)
     link(elbow,chest,.312,.68);link(hand,chest,.33,1);link(hand,head,.36,1.28)
     link(hand,pelvis,.29,1.23);link(elbow,hip,.246,.82)
     link(hip,knee,.399,.408);link(knee,foot,.327,.36);link(hip,foot,.339,.75)
     link(knee,shoulder,.685, .95);link(foot,pelvis,.391,.935)
     link(shoulder,head,.415,.516)
     arms.push({shoulder,elbow,hand});legs.push({hip,knee,foot})
   }
   link(legs[0].knee,legs[1].knee,.27,.942);link(legs[0].foot,legs[1].foot,.33,1.36)
   link(arms[0].hand,arms[1].hand,.218,2)
   if(rig){link(head,chest);link(head,pelvis)}
   else {link(head,chest,.4,.421);link(head,pelvis,.69,.732)}
   // A three-dimensional brace at the breastplate resists torsion on hard landings.
   for(let i=0;i<armour.length;i++)for(let j=0;j<i;j++)link(armour[i],armour[j])

   const ix=impulse.x||0,iy=impulse.y||0,iz=impulse.z||0
   const vx=(player.vx||0)+ix,vy=(player.vy||0)+iy,vz=(player.vz||0)+iz
   const scale=min(1,28/(hypot(vx,vy,vz)||1))
   // Torso takes the blow above the centre of mass. Angular velocity is
   // perpendicular to the hit, so the feet lag and catch up as the body rolls.
   const force=hypot(ix,iz),dx=force>.1?ix/force:-s,dz=force>.1?iz/force:-c
   const spin=min(11,4+.38*force),twist=player.id%2?2.6:-2.6
   for(const p of points){
     const x=p.x-chest.x,y=p.y-pelvis.y,z=p.z-chest.z
     p.vx=vx*scale+y*dx*spin+z*twist
     p.vy=vy*scale-(x*dx+z*dz)*spin
     p.vz=vz*scale+y*dz*spin-x*twist
   }
   for(const [i,{hand}] of arms.entries()){
     const out=i?1:-1
     hand.vx+=out*c*4;hand.vz-=out*s*4;hand.vy+=i?2:-1
   }
   const body={id:player.id,size:k,grunt:!!rig,points,links,arms,legs,pelvis,chest,head,acc:0,quiet:0,asleep:false,near:[]}
   if(breakup&&player.death){
     // Break the joint on a finishing blow. Keep the distal bones connected
     // to one another but release their braces to the torso and other limbs.
     const {weapon,zone,heavy}=player.death
     const side=player.death.side<0?0:1
     const blast=weapon==='rocket'||weapon==='bomb'||weapon==='mortar'
     const cut=weapon==='axe'||weapon==='sword'&&heavy
     if(zone==='head'||blast||cut||zone==='arm'||zone==='leg'){
       function release(parts,out){
         const free=new Set(parts)
         body.links=body.links.filter(l=>free.has(l.a)===free.has(l.b))
         for(const part of parts){
           part.free=true;part.vx+=out*c*5;part.vy+=4;part.vz-=out*s*5
         }
         body.broken=true
       }
       if(zone==='head'){
         body.helmetOff=true
         release([head],side?1:-1)
       }else{
         if(zone!=='leg'||blast){
           const arm=arms[side]
           arm.detached=true
           release([arm.elbow,arm.hand],side?1:-1)
         }
         if(zone==='leg'||blast){
           const leg=legs[blast?1-side:side]
           leg.detached=true
           release([leg.knee,leg.foot],leg===legs[0]?-1:1)
         }
       }
     }
   }
   return body
 }

 function constrain({a,b,lo,hi,share}){
   const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,d2=x*x+y*y+z*z
   if(d2<1e-12||d2>=lo*lo&&d2<=hi*hi)return
   const k=1-(d2>hi*hi?hi:lo)/sqrt(d2),l=k*share,r=k-l
   a.x+=x*l;a.y+=y*l;a.z+=z*l
   b.x-=x*r;b.y-=y*r;b.z-=z*r
 }

 function bellContact(p){
   if(Arena.index!==0)return
   const dx=p.x-Arena.bell.x,dz=p.z-Arena.bell.z
   if(abs(dx)>2.65||abs(dz)>2.65||p.y<1.88||p.y>7.72)return
   const radius=hypot(dx,dz)
   // Resolve against the outside of the complete bell, ignoring the shared
   // faces between vertical bands. The nearest exit can be up, down or out.
   let low=Infinity,high=-Infinity,out=0
   for(const [base,top,r] of Sim.bellBands){
     if(radius>=r+p.r)continue
     low=min(low,base-p.r);high=max(high,top+p.r)
     if(p.y>base-p.r&&p.y<top+p.r)out=max(out,r+p.r-radius)
   }
   if(out<=0)return
   if(radius<1e-8||out>min(p.y-low,high-p.y)){
     p.ny=p.y-low<high-p.y?-1:1
     p.y=p.ny<0?low:high
   }else{
     p.bx=dx/radius;p.bz=dz/radius
     p.x+=p.bx*out;p.z+=p.bz*out
   }
 }
 // Resolve the shallowest axis and store the normal. Apply restitution once
 // after all link projections are complete.
 function collide(p,boxes){
   const r=p.r
   for(const b of boxes){
     const x=p.x-b.x,px=b.w*.5+r-abs(x)
     if(px<=0)continue
     const z=p.z-b.z,pz=b.d*.5+r-abs(z)
     if(pz<=0)continue
     const y=p.y-b.y,py=b.h*.5+r-abs(y)
     if(py<=0)continue
     if(py<=px&&py<=pz){p.ny=y<0?-1:1;p.y+=py*p.ny}
     else if(px<=pz){p.nx=x<0?-1:1;p.x+=px*p.nx}
     else {p.nz=z<0?-1:1;p.z+=pz*p.nz}
   }
   bellContact(p)
   if(p.y>Arena.ceiling-r){p.ny=-1;p.y=Arena.ceiling-r}
 }
 function response(d,v,n,drag){
   if(!n)return d*drag
   return n*max(0,d*n,-v*n>1.8?-v*n*.22:0)
 }
 function tick(body){
   const {pelvis,points,links,near}=body
   near.length=0
   for(const b of Arena.boxes){
     if(abs(pelvis.x-b.x)<b.w*.5+2.1&&abs(pelvis.z-b.z)<b.d*.5+2.1&&abs(pelvis.y-b.y)<b.h*.5+2.1)near.push(b)
     else if(body.broken&&points.some(p=>p.free&&abs(p.x-b.x)<b.w*.5+1&&abs(p.y-b.y)<b.h*.5+1&&abs(p.z-b.z)<b.d*.5+1))near.push(b)
   }
   for(const p of points){
     p.ox=p.x;p.oy=p.y;p.oz=p.z
     p.nx=p.ny=p.nz=p.bx=p.bz=0
     p.vy-=H*gravity
     p.x+=p.vx*H;p.y+=p.vy*H;p.z+=p.vz*H
   }
   for(let i=0;i<5;i++){
     for(const link of links)constrain(link)
     for(const p of points)collide(p,near)
   }
   let peak=0
   for(const p of points){
     const drag=(p.ny||p.nx||p.nz) ? .84 : .998
     const inward=p.bx*p.vx+p.bz*p.vz
     p.vx=response((p.x-p.ox)/H,p.vx,p.nx,drag)
     p.vy=response((p.y-p.oy)/H,p.vy,p.ny,drag)
     p.vz=response((p.z-p.oz)/H,p.vz,p.nz,drag)
     if(p.bx||p.bz){
       const normal=p.bx*p.vx+p.bz*p.vz
       const bounce=max(0,normal,inward < -1.8?-inward*.22:0)-normal
       p.vx+=bounce*p.bx;p.vz+=bounce*p.bz
     }
     peak=max(peak,p.vx*p.vx+p.vy*p.vy+p.vz*p.vz)
   }
   body.quiet=peak<.045?body.quiet+H:0
   if(body.quiet>.25)body.asleep=true
 }
 // Local only. Pressure wakes an already settled body and twists the nearer limbs.
 function blast(body,origin){
   const hip=body.pelvis
   if(hypot(hip.x-origin.x,hip.y-origin.y,hip.z-origin.z)>6.5||!Sim.visible(origin,hip))return
   body.asleep=false;body.quiet=0
   for(const p of body.points){
     const dx=p.x-origin.x,dy=p.y-origin.y,dz=p.z-origin.z
     const distance=hypot(dx,dy,dz),strength=18*max(0,1-distance/6.5)
     const k=strength/max(.4,distance)
     p.vx+=dx*k;p.vy+=dy*k+strength*.54;p.vz+=dz*k
   }
 }
 function step(body,dt){
   if(body.asleep)return
   body.acc+=max(0,dt)
   while(body.acc+1e-10>=H&&!body.asleep){
     tick(body)
     body.acc-=H
   }
 }
 // Build the basis from the moving joints. Cache the detailed rigid armour
 // pieces independently, keeping the live fighter's original colours and scale.
 function orient(g,origin,right,up,fn){
   const f=unit(cross(right,up)),r=unit(cross(up,f)),u=cross(f,r)
   g.group(origin,atan2(f[0],f[2]),atan2(-f[1],hypot(f[0],f[2])),atan2(r[1],u[1]),1,fn)
 }
 const iron='#394350',ebony='#171d29',gold='#dc943b'
 function draw(g,body,dt){
   step(body,dt)
   if(body.grunt)return Wild.fallenGrunt(g,body,orient)
   const k=body.size||1
   const part=(at,right,up,draw)=>orient(g,at,right,up,()=>g.group([0,0,0],0,0,0,k,draw))
   const {id,arms,legs,chest,pelvis,head}=body,color=Models.teams[id]
   const right=sub(pos(arms[1].shoulder),pos(arms[0].shoulder)),up=sub(pos(chest),pos(pelvis))
   part(pos(chest),right,up,()=>g.instance('fallen-chest-'+color,m=>{
     const b=m.box.bind(m)
     b(0,-.19,0,.48,.565,.34,ebony,2)
     b(0,0,0,.578,.34,.413,color)
     b(0,-.02,.222,.242,.21,.034,iron,2,0,.785)
     b(0,-.02,.246,.087,.09,.025,'#fff0ba',4,0,.785)
     b(0,-.322,0,.514,.089,.38,gold,2)
     b(0,.214,0,.39,.091,.4,iron,2)
     for(const s of [-1,1]){
       b(.33*s,.07,0,.233,.235,.4,color)
       b(.33*s,.151,0,.243,.06,.423,gold,2)
     }
   }))
   part(pos(head),right,body.helmetOff?up:sub(pos(head),pos(chest)),()=>g.instance('fallen-helm-'+color,m=>{
     m.cyl(0,-.013,0,.24,.203,.342,8,color)
     m.cyl(0,.18,0,.203,.083,.084,8,gold,2)
     m.box(0,-.012,.164,.403,.145,.156,ebony,2)
     m.box(0,-.004,.247,.305,.041,.027,iron,2)
     for(const s of [-1,1])m.box(.214*s,.002,.042,.068,.135,.115,iron,2)
   }))
   for(const {shoulder,elbow,hand,detached} of arms){
     if(!detached)g.bar(pos(shoulder),pos(elbow),.165*k,.154*k,ebony,2)
     g.bar(pos(elbow),pos(hand),.153*k,.152*k,iron,2)
     g.box(...pos(hand),.171*k,.183*k,.19*k,'#773723')
   }
   for(const {hip,knee,foot,detached} of legs){
     if(!detached)g.bar(pos(hip),pos(knee),.212*k,.215*k,iron,2)
     g.bar(pos(knee),pos(foot),.172*k,.176*k,color)
     part(pos(foot),right,sub(pos(knee),pos(foot)),()=>g.instance('fallen-boot',m=>m.box(0,0,0,.217,.21,.36,ebony,2)))
     part(pos(knee),right,detached?sub(pos(knee),pos(foot)):sub(pos(hip),pos(knee)),()=>g.instance('fallen-knee',m=>m.box(0,0,0,.211,.16,.19,gold,2)))
   }
 }
 return {create,step,draw,blast}
})()
