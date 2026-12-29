// Client-only weapon presentation. Modifiers, gear and spell contacts are server data.
const Wild=(()=>{
 const equipment={
   bubble:{name:'BUBBLE  /  ONE HIT',hint:'BUBBLE   /   BLOCKS THE NEXT HIT',color:'#5bffec'},
   recall:{name:'RECALL  /  ARMED',hint:'RECALL   /   RETURN HERE ON DEATH',color:'#f19aff'},
   armor:{name:'ARMOUR',hint:'+40 ARMOUR',color:'#60cfff'},
   boots:{name:'SPRINT BOOTS',hint:'SPRINT BOOTS',color:'#92ffa8'},
   jet:{name:'JETPACK',hint:'JETPACK   /   HOLD SPACE',color:'#ffbb39'}
 }
 const iron='#293144',goldTrim='#ed9f44'
 const {add,mul,sub,unit,cross}=Graphics
 const name=(type,mod)=>Sim.modInfo[mod]?.name||Models.names[type]||type
 const color=(type,mod)=>Sim.modInfo[mod]?.color||Models.tones[type]||'#ffffff'
 let spells=[]
 function reset(){spells=[]}
 function rangeMod(p){
   if(!Sim.mods[p.weapon]){toast('Select a weapon first',.7);return}
   const list=['',...Sim.mods[p.weapon]]
   state.wild=true;state.traps??=[];state.gear??=[]
   p.mod=list[(list.indexOf(p.mod||'')+1)%list.length]
   p.cd=.065;p.buffer=0;p.swing=null;p.combo=0
   SFX.play('draw',p.weapon,.62)
   toast(name(p.weapon,p.mod),.82)
 }
 function event(e,pan=0,distance=0){
   const local=e.id===me,point=[e.x,e.y,e.z],tint=color(e.weapon,e.mod)
   if(e.type==='gear'&&equipment[e.gear]){
     burst(point,15,equipment[e.gear].color,4)
     if(local)toast(equipment[e.gear].hint,1.7)
   }
   if(e.type==='shield'||e.type==='recall'){
     const warp=e.type==='recall',c=equipment[warp?'recall':'bubble'].color
     SFX.play(warp?'portal':'crystal',null,local?1:5/(5+distance),local?0:pan)
     const pulse=at=>{
       burst(at,18,c,8)
       spells.push({point:at,end:at,area:true,tint:c,mod:e.type,at:clock,life:.37})
     }
     pulse(point)
     if(warp)pulse([e.tx,e.ty,e.tz])
     if(local){chill=.52;shock=warp?-8:3;toast(warp?'RECALLED   /   25 HP':'BUBBLE BROKEN',1.3)}
     else if(e.attacker===me)toast(warp?'RIVAL RECALLED':'SHIELD BROKEN',.9)
   }
   if(e.type==='jet'){
     burst(point,10,'#ffc752',3)
     if(local)shock=3.4
   }
   if(e.type!=='magic'||!Sim.modInfo[e.mod])return
   const end=Number.isFinite(e.tx)?[e.tx,e.ty,e.tz]:point
   if(particles.length<125)burst(end,7,tint,4)
   if(local&&(e.mod==='warp'||e.mod==='blink')){shock=7;chill=.47}
   const area=hypot(...sub(end,point))<.1
   spells.push({point,end,area,tint,mod:e.mod,at:clock,life:area?.35:.22})
 }
 function item(m,type){
   const c=equipment[type].color
   if(type==='bubble'){
     for(let j=0;j<3;j++){
       const angle=j*PI/3,pt=a=>[sin(a)*cos(angle)*.313,.313*cos(a),sin(a)*sin(angle)*.313]
       for(let i=0;i<12;i++)m.bar(pt(i*PI/6),pt((i+1)*PI/6),.038,.036,c,4)
     }
     m.cyl(0,0,0,.148,.148,.18,6,iron,2)
     m.cyl(0,0,0,.16,.16,.062,6,c,4)
   }else if(type==='recall'){
     for(const s of [-1,1]){
       m.cyl(0,s*.268,0,.239,.239,.065,8,goldTrim,2)
       m.cyl(0,s*.119,0,s>0?.026:.176,s>0?.176:.026,.23,8,c,4)
       m.box(s*.211,0,0,.029,.475,.046,iron,2)
     }
   }else if(type==='armor'){
     m.cyl(0,0,0,.194,.327,.43,6,iron,2)
     for(const s of [-1,1]){
       m.box(.257*s,.183,0,.188,.129,.328,goldTrim,2,0,-.2*s)
       m.box(s*.1,.038,-.212,.179,.23,.106,c,4,0,.14*s)
     }
     m.box(0,.013,-.279,.129,.158,.041,goldTrim,2,0,.785)
     m.box(0,.012,-.303,.076,.076,.034,iron,2,0,.785)
   }else if(type==='boots'){
     for(const s of [-1,1]){
       m.box(s*.138,0,0,.181,.34,.2,iron,2)
       m.box(s*.138,-.136,-.084,.2,.153,.381,iron,2)
       m.box(s*.138,-.22,-.084,.208,.04,.407,c,4)
       m.box(s*.138,.14,0,.205,.079,.227,goldTrim,2)
       m.box(s*.237,.081,.046,.04,.28,.08,c,4,0,0,.68)
     }
   }else{
     m.box(0,0,0,.43,.3,.155,iron,2)
     for(const s of [-1,1]){
       m.cyl(.165*s,0,0,.108,.108,.48,8,goldTrim,2)
       m.cyl(.165*s,-.239,0,.134,.086,.103,8,iron,2)
       m.cyl(.165*s,-.293,0,.084,.104,.05,8,c,4)
       m.cyl(.165*s,.259,0,.108,.021,.137,8,iron,2)
       for(const y of [-.157,.167])m.cyl(.165*s,y,0,.114,.114,.04,8,c,4)
     }
   }
 }
 function trap(g,q){
   const {x,y,z,mod}=q,c=Sim.modInfo[mod]?.color||'#ffcc41'
   const armed=q.arm<=0,t=clock
   const pt=(a,r,h)=>[x+r*sin(a),y+.075+h,z+r*cos(a)]
   if(mod==='mine'){
     g.cyl(x,y+.055,z,.234,.161,.147,8,iron,2)
     g.cyl(x,y+.147,z,.143,.083,.058,8,armed&&sin(t*19)>-.33?'#ff4228':c,4)
     for(let j=0;j<4;j++){
       const a=j*PI/2+t
       g.bar(pt(a,.29,0),pt(a+.64,.29,0),.037,.035,armed?c:'#85818a',4)
     }
   }else if(mod==='web'){
     for(let j=0;j<8;j++){
       const a=j*PI/4,p=pt(a,1.35,.045*sin(6*t+j))
       g.bar(pt(0,0,0),p,.021,.018,c,4)
       for(const r of [.56,1.11])g.bar(pt(a,r,0),pt(a+PI/4,r,0),.024,.018,c,4)
       g.cyl(...p,.048,.001,.22,4,c,4)
     }
   }else{
     const k=.3+.037*sin(t*17)
     g.cyl(x,y+.16,z,k,.1,.36,8,'#19132d',4)
     for(let j=0;j<3;j++)for(let i=0;i<8;i++){
       const a=t*6+j*2.094,orbit=u=>pt(a+u*2.1,.26+u*.98,.21+.22*cos(2.8*u+j))
       g.bar(orbit(i/8),orbit((i+1)/8),.064-.005*i,.039,i===0?'#fff0ff':c,4)
     }
   }
 }
 function draw(g,cam){
   for(const q of state.gear||[]){
     if(!equipment[q.type])continue
     const c=equipment[q.type].color
     g.group([q.x,q.y,q.z],clock*1.8,0,0,1,()=>{
       g.instance('gear-pad-'+q.type,m=>{
         m.cyl(0,.036,0,.442,.391,.074,6,iron,2)
         m.cyl(0,.064,0,.406,.416,.015,6,c,4)
       })
       g.group([0,.74+.065*sin(3*clock+q.z),0],0,.07,.08,1,()=>g.instance('gear-'+q.type,m=>item(m,q.type)))
       for(let j=0;j<3;j++){
         const a=j*2*PI/3,u=(clock*.64+j/3)%1
         g.box(.324*sin(a),.14+.93*u,.324*cos(a),.043,.09,.043,c,4,a,.6)
       }
     })
   }
   for(const q of state.traps||[])trap(g,q)
   for(const p of state.players){
     if(!p.hp)continue
     if(p.recall){
       const q=p.recall
       for(let i=0;i<6;i++){
         const t=i*PI/3+clock
         g.box(q.x+.49*sin(t),q.y+.039,q.z+.49*cos(t),.38,.041,.065,equipment.recall.color,4,t)
       }
     }
     if(p.id===me)continue
     if(p.bubble){
       for(let j=0;j<2;j++){
         const a=clock*2+j*PI/2,pt=t=>[p.x+.66*sin(t)*cos(a),p.y+p.eye*(.64+.66*cos(t)),p.z+.66*sin(t)*sin(a)]
         for(let i=0;i<18;i++)if(i%3)g.bar(pt(i*PI/9),pt((i+1)*PI/9),.026,.024,equipment.bubble.color,4)
       }
     }
     if(p.jet||p.boots||p.armor>0)g.group([p.x,p.y,p.z],p.yaw,0,0,1,()=>{
       if(p.jet)g.group([0,p.slide?.73:1.2,-.28],0,0,0,.88,()=>{
         g.instance('gear-jet',m=>item(m,'jet'))
         if(p.thrust)for(const s of [-1,1]){
           const f=.42+.14*sin(clock*94+4*s)
           g.cyl(s*.165,-.3-f/2,0,.002,.094,f,7,'#ff9d32',7)
         }
       })
       if(p.armor>0)for(const s of [-1,1])g.box(.33*s,p.slide?.98:1.385,0,.251,.099,.258,'#60cfff',4)
       if(p.boots)for(const s of [-1,1])g.box(s*.18,.095,(p.walk||0)*s*.34-(p.slide?.27:0),.237,.062,.375,'#92ffa8',4)
     })
     if(p.burn>0||p.frost>0)for(let i=0;i<8;i++){
       const a=i*2.4+clock*3,u=(i/8+clock*1.84)%1
       const pos=[p.x+.338*sin(a),p.y+.06+u*(p.burn>0?1.51:.45),p.z+.34*cos(a)]
       g.cyl(...pos,.051,.003,p.burn>0?.235:.31,4,p.burn>0?'#f76528':'#7bd4ff',p.burn>0?7:4,0,.23*sin(a))
     }
   }
   spells=spells.filter(w=>clock-w.at<w.life).slice(-16)
   for(const w of spells){
     const {point,end,area,tint,mod}=w,u=(clock-w.at)/w.life,v=1-u
     if(area){
       const r=(mod==='quake'||mod==='nova'?4:1.4)*(1-v*v)+.09
       const pt=i=>[end[0]+r*sin(i*PI/10),end[1]+.09+.2*v*cos(i*PI/5),end[2]+r*cos(i*PI/10)]
       for(let i=0;i<20;i++)if(i%5)g.bar(pt(i),pt(i+1),.058*v,.076*v,tint,4)
     }else{
       const axis=sub(end,point),side=unit(cross(axis,abs(axis[0])<abs(axis[2])?[1,0,0]:[0,0,1])),up=unit(cross(side,axis))
       const zap=mod==='arc'||mod==='storm'
       let last=point
       for(let i=1;i<=13;i++){
         const f=i/13,r=sin(f*PI)*v*(zap?.24:.159),a=f*10+u*8
         const next=add(add(add(point,mul(axis,f)),mul(up,r*sin(zap?i*8+Math.floor(u*5):a))),mul(side,r*cos(zap?i*5:a)))
         g.bar(last,next,.053*v,.039*v,i%4===2?'#fffced':tint,4)
         last=next
       }
     }
   }
 }
 function hud(p,W,H,X,Y){
   if(!p.hp)return
   const mod=Sim.modInfo[p.mod]
   if(mod){
     const y=H-(p.backup&&p.backup!=='fists'?161:136)
     rect(W-309,y,277,28,dark);rect(W-35,y,3,28,mod.color)
     txt(mod.desc.toUpperCase(),W-293,y+14,12,mod.color,'left')
   }
   let y=H-146
   function status(label,amount,c){
     rect(32,y,208,24,dark)
     rect(32,y,3,24,c)
     txt(label,42,y+12,12,c,'left')
     if(amount!=null){
       rect(151,y+9,78,6,'#434952')
       rect(151,y+9,78*clamp(amount,0,1),6,c)
     }
     y-=28
   }
   if(p.armor>0)status('ARMOUR +'+Math.ceil(p.armor),p.armor/40,equipment.armor.color)
   if(p.jet)status('SPACE  /  JET',p.fuel??1,equipment.jet.color)
   if(p.boots)status(equipment.boots.name,null,equipment.boots.color)
   for(const key of ['bubble','recall'])if(p[key])status(equipment[key].name,null,equipment[key].color)
   if(p.frost>0)status('FROZEN',p.frost/1.5,'#95ebff')
   if(p.burn>0)status('BURNING',p.burn/2,'#ff7b47')
 }
 return {event,draw,hud,rangeMod,reset,name,color}
})()
