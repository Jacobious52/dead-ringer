// Client-only weapon presentation. Modifiers, gear and spell contacts are server data.
const Wild=(()=>{
 const equipment={
   grow:{name:'GIANT',hint:'GIANT   /   STRONGER MELEE',color:'#ff7c53'},
   shrink:{name:'MINI',hint:'MINI   /   SMALLER + FASTER',color:'#96ed42'},
   shield:{name:'BULWARK',hint:'HOLD [R] FACE ATTACKER TO BLOCK',color:'#5acbff'},
   leash:{name:'LEASH',hint:'LEASH   /   NEXT HIT PULLS A RIVAL IN',color:'#ffd256'},
   spikes:{name:'SPIKES',hint:'[R] SET A SPIKE TRAP',color:'#ff5682'},
   stealth:{name:'CLOAK',hint:'CLOAK   /   BREAKS ON ATTACK OR DAMAGE',color:'#b589ff'},
   ...(typeof Kit!=='undefined'?Kit.equipment:{}),
   bubble:{name:'BUBBLE  /  BLOCK 1 HIT',hint:'BUBBLE   /   BLOCKS THE NEXT HIT',color:'#5bffec'},
   recall:{name:'RECALL  /  REVIVE 25 HP',hint:'RECALL   /   RETURN HERE ON DEATH',color:'#f19aff'},
   armor:{name:'ARMOUR',hint:'+40 ARMOUR',color:'#60cfff'},
   boots:{name:'SPRINT BOOTS',hint:'SPRINT BOOTS',color:'#92ffa8'},
   jet:{name:'JETPACK',hint:'JETPACK   HOLD [SPACE] IN THE AIR',color:'#ffbb39'},
   air:{name:'DOUBLE JUMP',hint:'DOUBLE JUMP   TAP [SPACE] IN THE AIR',color:'#83eeff'}
 }
 const iron='#293144',goldTrim='#ed9f44'
 const {add,mul,sub,unit,cross}=Graphics
 const name=(type,mod)=>type==='spikes'?'Spike trap':Sim.modInfo[mod]?.name||Models.names[type]||type
 const color=(type,mod)=>type==='spikes'?equipment.spikes.color:Sim.modInfo[mod]?.color||Models.tones[type]||'#ffffff'
 let spells=[],reaction
 const reactions={
   shatter:['ICE SHATTER','#91e5ff','FROZEN'],
   conduct:['LIVE WATER','#75fff4','DYNAMO'],
   rupture:['ZERO-G BURST','#ffd15c','ORBIT']
 }
 function reset(){spells=[];reaction=null}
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
   if(e.type==='relicPickup'||e.type==='relicSwap'||e.type==='relicBreak'){
     if(e.type!=='relicSwap')burst(point,25,tint,6)
     if(local){
       switching=0;motion.age=3
       if(e.type!=='relicSwap')toast(e.type==='relicPickup'?name(e.weapon).toUpperCase():name(e.weapon).toUpperCase()+' BROKE',1.2)
     }
     return
   }
   if(e.type==='roof'||e.type==='unlit'){
     if(local)toast(e.type==='roof'?'MOVE UNDER OPEN SKY':'HOLD [RMB] TO CHARGE',.96)
     return
   }
   if(e.type==='thunder'||e.type==='gaze'||e.type==='petrify'||e.type==='shatter'){
     const bolt=e.type==='thunder'
     if(bolt){flash=[e.x,e.y+1,e.z,-6];if(local){shock=-5;shake=.029}}
     if(e.type==='gaze')spells.push({point,end:point,area:true,tint,mod:'flare',radius:13,at:clock,life:.43})
     // Keep near-eye particles off the lens during the skyward shot.
     if(!local||e.type==='petrify'||e.type==='shatter')burst(point,e.type==='petrify'?11:23,tint,bolt?9:5)
     return
   }
   if(e.type==='catch'){
     burst(point,5,tint,2)
     return
   }
   if(e.type==='flare'){
     const strike=e.weapon==='rod',pop=e.weapon==='balloon'
     if(strike&&distance<7)shake=.036
     if(particles.length<140)burst(point,strike||pop?21:10,tint,strike?11:6)
     if(pop)for(const c of ['#ffcb42','#6affec'])burst(point,6,c,7)
     spells.push({point,end:point,area:true,tint,mod:'flare',radius:e.radius,at:clock,life:strike?.42:.27})
     return
   }
   if(e.type==='wave'){
     if(local){shock=e.radial?7:4;shake=.028}
     spells.push({point,end:[e.tx,e.ty,e.tz],area:e.radial,tint,mod:'wave',radius:e.reach,at:clock,life:.36})
     return
   }
   if(e.type==='gearPulse'){
     if(e.gear==='plug'&&local){shock=8;toast(e.rescue?'PLUG SAVED YOU':'POP!',.82)}
     const c=equipment[e.gear].color
     burst(point,e.broken||e.sprung?24:8,c,6)
     SFX.play(e.broken?'fragment':e.sprung?'chop':e.gear==='leash'?'grapple':'guard',null,local?.8:4/(4+distance),local?0:pan)
     if(e.gear==='shield'&&(local||e.attacker===me)){
       if(local)shock=e.broken?5:1.5
       if(e.broken)toast(local?'SHIELD BROKEN':'RIVAL SHIELD BROKEN',.75)
     }
     return
   }
   if(e.type==='gear'&&equipment[e.gear]){
     burst(point,15,equipment[e.gear].color,4)
     if(local)toast(equipment[e.gear].hint,2.2)
   }
   if(e.type==='shield'||e.type==='recall'){
     const warp=e.type==='recall',mirror=e.gear==='mirror',c=equipment[warp?'recall':mirror?'mirror':'bubble'].color
     SFX.play(warp?'portal':'crystal',null,local?1:5/(5+distance),local?0:pan)
     const pulse=at=>{
       burst(at,18,c,8)
       spells.push({point:at,end:at,area:true,tint:c,mod:e.type,at:clock,life:.37})
     }
     pulse(point)
     if(warp)pulse([e.tx,e.ty,e.tz])
     if(local){chill=.52;shock=warp?-8:3;if(!warp)toast(mirror?'PROJECTILE REFLECTED':'BUBBLE BROKEN',1.3)}
     else if(!warp&&e.attacker===me)toast('SHIELD BROKEN',.9)
   }
   if(e.type==='jet'){
     burst(point,10,'#ffc752',3)
     if(local)shock=3.4
   }
   if(e.type!=='magic'||!Sim.modInfo[e.mod])return
   const end=Number.isFinite(e.tx)?[e.tx,e.ty,e.tz]:point
   if(e.combo==='sundae'){
     burst([0,5,0],25,'#ff729d',8)
     spells.push({point,end,area:true,tint,mod:'frost',radius:e.radius,at:clock,life:.55})
     return
   }
   if(reactions[e.combo]){
     if(local||e.target===me||e.affected?.includes(me))reaction={data:reactions[e.combo],at:clock}
     if(e.combo==='shatter'||e.combo==='rupture'){
       const ice=e.combo==='shatter',c=reactions[e.combo][1]
       if(particles.length<125)burst(point,ice?17:24,c,ice?9:14)
       spells.push({point,end,area:true,tint:c,mod:e.combo,radius:e.radius,at:clock,life:ice?.29:.42})
       if(ice&&e.target===me)chill=.5
       return
     }
   }
   if(particles.length<125)burst(end,7,tint,4)
   if(local&&(e.mod==='warp'||e.mod==='blink')){shock=7;chill=.47}
   const area=hypot(...sub(end,point))<.1
   spells.push({point,end,area,tint,mod:e.mod,weapon:e.weapon,id:e.id,emit:e.emit,
     at:clock,life:area?.35:e.weapon==='microwave'?.14:.22})
 }
 function buckler(g,hp){
   const c=hp>48?'#5acbff':hp>22?'#ffbf47':'#ff574c'
   const pt=(i,r)=>[sin(i*PI/4)*r,cos(i*PI/4)*r*1.23,.034]
   g.cyl(0,0,0,.314,.314,.061,8,iron,2,PI/2)
   for(let i=0;i<8;i++){
     g.bar(pt(i,.317),pt(i+1,.317),.048,.062,goldTrim,2)
     if(i<Math.ceil(hp/90*8))g.bar(pt(i,.261),pt(i+1,.261),.024,.034,c,4)
   }
   for(const s of [-1,1]){
     g.box(0,0,s*.065,.175,.175,.055,c,4,0,PI/4)
     g.box(0,0,s*.094,.105,.105,.018,iron,2,0,PI/4)
   }
 }
 function shieldView(g,p){
   if(!p.shield||!g)return
   const raised=p.shieldUp
   const dip=raised?-.282:-.439
   g.group([raised?-.25:-.375,dip+.005*sin(clock*5),.593],-.22,raised?.07:-.31,-.17,raised?.724:.53,()=>{
     buckler(g,p.shield)
     for(let i=0;i<8;i++)if(i<Math.ceil(p.shield/90*8)){
       const a=i*PI/4
       g.box(.256*sin(a),.256*cos(a),-.038,.098,.023,.025,equipment.shield.color,4,0,-a)
     }
   })
 }
 function item(m,type){
   if(typeof Kit!=='undefined'&&Kit.item(m,type))return
   const c=equipment[type].color
   if(type==='shield')buckler(m,90)
   else if(type==='grow'||type==='shrink'){
     const s=type==='grow'?1:-1
     m.cyl(0,0,0,.23,.23,.47,8,iron,2)
     for(const i of [-1,1]){
       m.cyl(0,i*.239,0,.267,.267,.064,8,c,4)
       m.box(0,0,i*.25,.06,.258,.037,c,4)
       for(const j of [-1,1])m.bar([0,.14*s,i*.25],[.128*j,.018*s,i*.25],.056,.046,c,4)
     }
   }else if(type==='stealth'){
     m.cyl(0,0,0,.218,.302,.431,6,iron,2)
     m.cyl(0,.229,0,.297,0,.184,6,c,4)
     for(const s of [-1,1]){
       m.box(0,0,s*.221,.315,.089,.057,c,4)
       m.box(0,0,s*.256,.049,.115,.04,iron,2)
     }
   }else if(type==='leash'){
     for(let i=-1;i<=1;i++)m.group([0,.185*i,0],i*PI/2,0,0,1,()=>{
       for(const j of [-1,1]){
         m.box(.094*j,0,0,.043,.294,.056,c,4)
         m.box(0,.131*j,0,.199,.041,.059,goldTrim,2)
       }
     })
   }else if(type==='spikes'){
     m.box(0,-.124,0,.55,.103,.3,iron,2)
     for(let j=-1;j<=1;j++)m.cyl(.176*j,.053,0,.091,0,j?.323:.441,5,c,4)
   }else if(type==='bubble'){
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
   }else if(type==='air'){
     // Two swept wings either side of a hub, three feathers each.
     m.cyl(0,0,0,.11,.11,.2,8,iron,2,PI/2)
     m.cyl(0,0,0,.125,.125,.05,8,goldTrim,2,PI/2)
     for(const s of [-1,1])for(let j=0;j<3;j++)
       m.box(s*(.16+j*.07),.05+j*.045,0,.26-j*.05,.055,.05,j?c:goldTrim,j?4:2,0,0,s*(.5+j*.22))
     // Twin chevrons underneath point up.
     for(const y of [-.16,-.27])for(const s of [-1,1])m.bar([.12*s,y,0],[0,y+.08,0],.045,.04,c,4)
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
   if(mod==='spikes'){
     const k=q.sprung?Math.sin(PI*clamp(q.life/.45,0,1)):.09
     const lit=armed?equipment.spikes.color:'#f4a74d'
     g.cyl(x,y+.035,z,.73,.674,.076,8,iron,2)
     for(let i=0;i<8;i++){
       const a=i*PI/4
       g.bar(pt(a,.73,0),pt(a+PI/4,.73,0),.039,.04,lit,4)
       g.cyl(...pt(a,.439,.49*k),.098,0,k,5,lit,4)
     }
     g.cyl(x,y+.08+.62*k,z,.156,0,1.24*k,6,'#ffedd4',4)
   }else if(mod==='mine'){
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
 // Match the visible boundary to the server radius.
 function fields(g){
   if(typeof Kit!=='undefined')Kit.fields(g,state,clock)
   for(const {x,y,z,radius:r,weapon,life} of state.fields||[]){
     if(weapon!=='orbit'&&weapon!=='flask')continue
     const zero=weapon==='orbit',edge=zero?'#71edff':'#ff6c2b',w=min(1,life*3)
     if(zero){
       g.group([x,y,z],clock*.37,0,0,r,()=>g.instance('drift-shell',m=>{
         for(let j=-1;j<=1;j++){
           const pt=i=>[sin(i*PI/24)*Math.sqrt(1-j*j*.32),j*.565,cos(i*PI/24)*Math.sqrt(1-j*j*.32)]
           for(let i=0;i<48;i++)if(i%4)m.bar(pt(i),pt(i+1),.004,.006,i%3?edge:'#c6acff',4)
         }
         for(let a=0;a<4;a++){
           const pt=i=>[cos(a*PI/2)*cos(i*PI/30),sin(i*PI/30),sin(a*PI/2)*cos(i*PI/30)]
           for(let i=-14;i<14;i++)if(i%3)m.bar(pt(i),pt(i+1),.005,.004,'#5992ff',4)
         }
       }))
     }else{
       const at=i=>[x+r*sin(i*PI/16),y+.055,z+r*cos(i*PI/16)]
       for(let i=0;i<32;i++)if(i%4)g.bar(at(i),at(i+1),.052*w,.037,edge,4)
     }
     for(let i=0;i<(zero?28:20);i++){
       const a=i*2.4+clock*(zero?.29:.94),u=(clock*(zero?.25:1.6)+i*.387)%1
       const d=r*(zero?(.38+.58*(i%7)/6)*Math.sqrt(4*u*(1-u)):(.29+.7*(i%5)/4))
       const px=x+sin(a)*d,pz=z+cos(a)*d
       if(zero)g.box(px,y+(2*u-1)*r,pz,.052*w,.079*w,.052*w,i%3?edge:'#efe3ff',4,a,a*2)
       else g.cyl(px,y+.06+.39*u,pz,.21*(1-u)*w,.013,.16+.65*u*w,5,edge,7,.15*sin(a))
     }
   }
 }
 function indicators(p,W,H,X,Y){
   if(!p.hp)return
   const zero=p.zeroG
   // Status cues stay in the periphery. Different shapes are readable
   // against bright and dark maps and without relying on colour alone.
   if(p.frost>0||p.burn>0||p.stealth>0||p.stun>0||p.cookUntil>state.elapsed){
     ctx.save()
     for(const side of [-1,1]){
       ctx.save();ctx.translate(side<0?0:W,Y);ctx.scale(-side,1)
       if(p.frost>0){
         ctx.globalAlpha=.77*min(1,p.frost*4)
         for(let j=-4;j<=4;j++){
           const y=j*H*.064,k=12+(j*j*7)%31
           ctx.beginPath();ctx.moveTo(0,y-17);ctx.lineTo(k,y-7);ctx.lineTo(0,y+13)
           ctx.fillStyle=j%2?'#62ceff':'#acf2ff';ctx.fill()
           ctx.beginPath();ctx.moveTo(0,y+4);ctx.lineTo(k*.54,y-5);ctx.lineTo(k,y-7)
           ctx.strokeStyle='#e6f9ff';ctx.lineWidth=2;ctx.stroke()
         }
       }
       if(p.stealth>0){
         ctx.globalAlpha=.7*min(1,p.stealth*2)
         for(let j=-6;j<=6;j++)rect(8+sin(clock*4+j)*5,j*H*.05,18+j%3*5,2,equipment.stealth.color)
       }
       if(p.burn>0){
         ctx.globalAlpha=.86*min(1,p.burn*3)
         for(let j=0;j<11;j++){
           const t=(clock*.74+j*.37)%1,x=13+(j*13)%38,y=Y*(.74-t*.95)
           ctx.beginPath();ctx.moveTo(x-4,y);ctx.lineTo(x+4,y);ctx.lineTo(x+sin(j)*8,y-25*(1-t))
           ctx.fillStyle=j%2?'#ff612d':'#ffbc32';ctx.fill()
         }
       }
       if(p.cookUntil>state.elapsed){
         ctx.globalAlpha=min(1,(p.cookUntil-state.elapsed)*3)
         for(let j=0;j<8;j++)rect(19,j*10-38,18,6,j<p.cooked?'#cbff38':'#14222bb8')
       }
       ctx.restore()
     }
     if(p.stun>0){
       ctx.globalAlpha=min(1,p.stun*11);ctx.translate(X,Y)
       ctx.strokeStyle='#ffe58b';ctx.lineWidth=3
       for(let j=0;j<3;j++){
         const a=clock*7+j*2*PI/3
         ctx.save();ctx.translate(38*cos(a),-47+6*sin(a));ctx.rotate(a)
         ctx.beginPath();ctx.moveTo(-6,0);ctx.lineTo(6,0);ctx.moveTo(0,-6);ctx.lineTo(0,6);ctx.stroke()
         ctx.restore()
       }
     }
     ctx.restore()
   }
   if(p.jet&&(p.thrust||p.glide)||zero){
     const c=zero?'#79ecff':p.glide?'#b9e5ff':'#ffbe55'
     ctx.save()
     for(const side of [-1,1]){
       ctx.save();ctx.translate(X+side*54,Y+9)
       ctx.lineWidth=2.5;ctx.strokeStyle=c;ctx.shadowBlur=4;ctx.shadowColor='#00112b'
       if(zero){
         ctx.beginPath();ctx.arc(0,-6,11,0,2*PI);ctx.stroke()
         rect(11*cos(clock*2)-2,11*sin(clock*2)-8,4,4,c)
       }else{
         const sign=p.glide?1:-1
         for(let i=0;i<3;i++){
           const u=(i/3+clock*.84)%1
           ctx.globalAlpha=1-u*.75
           ctx.beginPath();ctx.moveTo(-6,sign*24*u-14);ctx.lineTo(0,sign*(24*u+5)-14);ctx.lineTo(6,sign*24*u-14);ctx.stroke()
         }
       }
       ctx.restore()
       ctx.globalAlpha=.29
       for(let j=0;j<12;j++){
         const u=(j*.39+clock*(zero?.16:p.glide?.42:.86))%1
         rect(X+side*(X-18-j*3.8),H*(p.glide?1-u:u),1.6,zero?4:18,c)
       }
       ctx.globalAlpha=1
     }
     ctx.restore()
   }
   if(p.grunt&&p.wind>0){
     ctx.beginPath();ctx.arc(X,Y,31,-PI/2,-PI/2+2*PI*clamp(1-p.wind/Sim.claws.wind,0,1));ctx.strokeStyle='#ff904d';ctx.lineWidth=3;ctx.stroke()
   }
 }
 const statusIcons=typeof Path2D==='undefined'?{}:Object.fromEntries(Object.entries({
   GIANT:'M0-9V10M-8-1L0-9L8-1',
   MINI:'M0 9V-10M-8 1L0 9L8 1',
   SHIELD:'M0-9L8-6V0Q6 7 0 10Q-6 7-8 0V-6ZM0-5V5',
   LEASH:'M-5 1H-8V-7H1V-3M5-1H8V7H-1V3M-4-4L4 4',
   CUFFS:'M-9-3H-2V5H-9ZM2-3H9V5H2ZM-2 1H2',
   CLOAK:'M-9 0Q0-10 9 0Q0 10-9 0M-8 8L8-8',
   SPIKES:'M-9 6L-6-4L-3 6L0-9L3 6L6-4L9 6Z',
   MIRROR:'M0-10L8 0L0 10L-8 0ZM-3 0L0-4M0 4L3 0',
   EMBER:'M-1-9L-5-2L-9 2L-6 8H6L9 0L3 2ZM-4 6L0 2L3 6',
   ARMS:'M-9-9V-4L0 1L9-4V-9M-9 0V5L0 10L9 5V0M0-5V10',
   SOCKS:'M-6-9H3V1L9 5Q9 11 3 9L-6 4ZM-6-5H3',
   PLUG:'M0-10C-2-10-6-3-6 0Q-6 3-2 4V6L-7 8V9H7V8L2 6V4Q6 3 6 0C6-3 2-10 0-10ZM-2-1L-1-4',
   AMP:'M-8-3V3M-4-7V7M0-4V4M4-9V9M8-3V3',
   PHOTO:'M-9-3V-8H-4M4-8H9V-3M9 3V8H4M-4 8H-9V3M-4 0A4 4 0 1 0 4 0A4 4 0 1 0-4 0Z',
   DYNAMO:'M2-10L-7 2H-1L-3 10L8-3H2Z',
   JET:'M-7 7V-4L0-10L7-4V7L0 1ZM0 5V10',
   BUBBLE:'M0-9L8-6V0Q6 7 0 10Q-6 7-8 0V-6ZM-4-3H4',
   RECALL:'M-8 0A8 8 0 1 1-5 6M-9-6L-8 1L-2-2M0-4V4M-4 0H4',
   ARMOUR:'M-9-6L-4-9Q0-2 4-9L9-6L6 8H-6ZM-4 1H4',
   SPRINT:'M-9-6L-3 0L-9 6M-2-6L4 0L-2 6M5-6L11 0L5 6',
   AIR:'M-8 1L0-7L8 1M-8 9L0 1L8 9',
   FUSE:'M0-5A7 7 0 1 0 .1-5ZM0-5V-9H6M8-7L10-5',
   HEAT:'M-8 8Q-12 3-8 0Q-4-3-8-8M0 8Q-4 3 0 0Q4-3 0-8M8 8Q4 3 8 0Q12-3 8-8',
   STUN:'M0-10L3-3L10 0L3 3L0 10L-3 3L-10 0L-3-3Z',
   ORBIT:'M-9 0A9 9 0 1 0 9 0A9 9 0 1 0-9 0ZM-10 6L10-6',
   PULL:'M-10 0H10M-6-5L-1 0L-6 5M6-5L1 0L6 5',
   TAR:'M-10-5Q-5-9 0-5Q5-1 10-5M-10 1Q-5-3 0 1Q5 5 10 1M-10 7Q-5 3 0 7Q5 11 10 7',
   FROZEN:'M0-10V10M-9-5L9 5M-9 5L9-5',
   BURNING:'M-1-10Q9-1 6 5Q0 14-7 5L-6-4L-3 0Z'
 }).map(([k,v])=>[k,new Path2D(v)]))
 // Open, tapered strips avoid the square end caps of solid beams.
 // Face the observer even when the shot is nearly parallel to the lens.
 function ribbon(g,cam,start,end,w,u){
   const eye=[cam.x||0,cam.y||0,cam.z||0],axis=sub(end,start),length=hypot(...axis)
   if(length<.025)return
   const dir=unit(axis),right=unit(cross(dir,abs(dir[1])>.94?[0,0,1]:[0,1,0])),up=cross(right,dir)
   const bloom=w.weapon==='bloom'&&w.aim
   const zap=bloom||w.mod==='arc'||w.mod==='storm',heat=w.weapon==='microwave',fade=1-u
   const tint=heat?(w.mod==='nova'?'#ff9528':'#baff32'):w.tint
   const radial=(p,r,a)=>add(p,add(mul(right,r*cos(a)),mul(up,r*sin(a))))
   // Quadratic Bézier leaves along the current aim and returns to the locked hit.
   const control=bloom?mul(w.aim,min(9,length*.55)):null
   const at=f=>control?add(start,add(mul(control,2*f*(1-f)),mul(axis,f*f))):add(start,mul(axis,f))
   function strip(a,b,wa,wb,c){
     const n=cross(sub(b,a),sub(eye,a))
     const side=hypot(...n)>.000001?unit(n):right
     const l=mul(side,wa),r=mul(side,wb)
     g.quad(sub(a,l),add(a,l),add(b,r),sub(b,r),c,4)
   }
   const span=min(1,length/4),phase=bloom?Math.floor(clock*23)+w.strand:Math.floor(u*5),count=bloom?24:zap?16:13
   let last=start
   for(let i=1;i<=count;i++){
     // Put more detail near the muzzle, where the eye sees the widest arc.
     const t=i/count,f=t*(.32+.68*t)
     const a=zap?i*8.57+phase*1.72:w.emit===-1?f*12-u*9:f*12+u*9
     const bend=span*sin(t*PI)*(.55+.45*fade)
     const r=bloom?(w.strand?.36:.15)*(.7+.35*cos(i*13+phase)):heat?.054:zap?.265+.103*cos(i*4+phase):.176
     const next=i===count?end:radial(at(f),r*bend,a)
     const width=(bloom?(w.strand?.024:.084):heat?.032:zap?.024:.019)*fade*(.58+f)
     const wa=i===1?0:width,wb=i===count?0:width
     strip(last,next,wa,wb,tint)
     // The inner filament sits slightly closer to the eye to avoid z-fighting.
     const front=p=>add(p,mul(unit(sub(eye,p)),.006))
     strip(front(last),front(next),wa*.39,wb*.39,'#fffdeb')
     if(zap&&i%4===3&&i<count-1){
       const branch=radial(at(f+.035),bend*.47,a+.63)
       strip(next,branch,width*.72,width*.47,tint)
       strip(branch,radial(at(f+.094),bend*.65,a+.32),width*.47,0,tint)
     }
     last=next
   }
   if(heat||w.weapon==='blower'){
     // Broken wavefronts give depth even with a stationary target dead ahead.
     for(let j=0;j<3;j++){
       const t=(u*.92+j/3)%1,f=w.emit===-1?1-t:t
       const center=at(f*f),size=span*(.105+.53*f)*(heat?1:1.48)
       for(let k=0;k<18;k++){
         if(k%6===5)continue
         const a=k*PI/9+u*4+j
         strip(radial(center,size,a),radial(center,size,a+PI/9),.013*fade,.009*fade,k%6?tint:'#fffdeb')
       }
     }
   }
 }
 // A live bolt is anchored to the raised hammer in both lenses. Forks
 // grow off the main channel and decay before the last white-hot pulse.
 function lightning(g,start,life,p){
   const seed=p.id,sy=sin(p.yaw),cy=cos(p.yaw)
   const beat=Math.floor(clock*24)+seed
   const flash=life>.24?1:life/.24
   const at=(h,x,z)=>[start[0]+cy*x+sy*z,start[1]+h,start[2]-sy*x+cy*z]
   let from=start
   for(let i=1;i<=22;i++){
     const u=i/22,h=26*u*u,a=beat*.87+2.47*i
     const jag=(.046+.064*h)*sin(a*1.83)-h*.076
     const forward=h*(-.31+.036*cos(a))
     const to=at(h,jag,forward)
     const w=(.042+.016*h)*flash
     g.bar(from,to,w,w,'#50cfff',4)
     g.bar(from,to,w*.52,w*1.23,'#f1ffff',4)
     if(i%3===0&&life>.106){
       let branch=to
       for(let k=1;k<=9;k++){
         const reach=k*(.2+h*.183),side=i%2?1:-1
         const end=at(h+.56*reach,jag+side*reach*(.69+.21*sin(a+2*k)),forward+reach*(.09+.23*cos(a+3*k)))
         g.bar(branch,end,w*(10-k)*.063,w*(10-k)*.054,'#91e9ff',4);branch=end
       }
     }
     from=to
   }
 }
 function relicEffects(g,cam){
   const q=state.relic
   if(q){
     const c=color(q.type),t=clock*1.47
     g.group([q.x,q.y,q.z],t,0,0,1,()=>{
       g.cyl(0,.073,0,.68,.56,.14,8,'#222336',2)
       g.cyl(0,.139,0,.575,.575,.028,8,c,4)
       g.cyl(0,.187,0,.53,.434,.08,8,'#aa6e36',2)
       for(let i=0;i<8;i++){
         const a=i*PI/4,u=(.56*clock+i*.3125)%1
         g.box(.61*sin(a),.167,.61*cos(a),.083,.095,.083,'#ffde83',4,a,.785,.785)
         g.box(.536*cos(a),.16+u*1.84,.536*sin(a),.027,.193,.027,c,4,a,0,.14)
       }
       const hammer=q.type==='godhammer'
       g.group([0,hammer?.79:1.13+.069*sin(t*2),0],.08,hammer?-1.23:0,.27*sin(t),hammer?1.18:1.69,()=>{
         Models.relicMesh(g,q.type,clock,{charged:true})
       })
     })
   }
   for(const p of state.players){
     const r=p.relic
     if(!p.hp||!r?.drawn)continue
     if(r.type==='godhammer'&&(r.charge||r.flash)){
       const tip=cam.shooter===p.id&&cam.emitter||g.hammerTips?.[p.id]||[p.x,p.y+p.eye+.62,p.z]
       if(r.flash)lightning(g,tip,r.flash,p)
       const energy=r.flash||r.charge
       for(let i=0;i<19;i++){
         const a=clock*6+i*2.4,u=(i/19+clock*.93)%1,rad=(.12+u*u*1.6)*energy
         g.box(tip[0]+sin(a)*rad,tip[1]+2.6*u,tip[2]+cos(a)*rad,.036,.13,.039,Models.tones.godhammer,4,a,.18,.28)
       }
     }else if(r.type==='gorgon'&&r.wind&&p.id!==me){
       const at=[p.x+.52*sin(p.yaw),p.y+p.eye,p.z+.52*cos(p.yaw)]
       for(let j=0;j<12;j++){
         const a=j*PI/6+clock,radius=.18+.96*r.wind
         g.box(at[0]+sin(a)*radius,at[1]+cos(a)*radius,at[2],.044,.19,.037,Models.tones.gorgon,4,0,0,-a)
       }
     }
   }
   for(const b of state.eclipses||[]){
     const n=b.flight?.19:.72+.18*sin(b.life*4)
     g.group([b.x,b.y,b.z],0,0,0,n,()=>{
       for(let j=0;j<6;j++){
         const a=(j-3)*PI/6,f=a+PI/6
         g.cyl(0,(sin(a)+sin(f))*.5,0,cos(a),cos(f),sin(f)-sin(a),14,'#090417')
       }
       for(let i=0;i<4;i++)g.group([0,0,0],clock*(i%2?-.76:.52),i*.4,.39+sin(i)*.8,1,()=>{
         const at=j=>{
           const a=j*.26+clock*5+i*1.91,r=1.05+j*.021
           return [r*cos(a),0,r*sin(a)]
         }
         for(let j=0;j<19;j++){
           const width=.11-j*.0048
           g.bar(at(j),at(j+1),width,width,i%2?'#ae5aff':'#ffc1ff',4)
         }
       })
     })
     if(!b.flight)for(let i=0;i<44;i++){
       const u=(i*.61+clock*1.09)%1,a=clock*3+i*2.4,r=.69+(1-u)**2*5
       g.box(b.x+r*sin(a),b.y+r*.41*sin(7*i+clock),b.z+r*cos(a),.068,.081,.291,i%3?'#bc73ff':'#ffb8f7',4,a,.65*sin(i),i)
     }
   }
 }
 function draw(g,cam){
   fields(g)
   relicEffects(g,cam)
   // Follow the rendered tip but terminate exactly at the server's contact.
   for(const p of state.players){
     const hit=p.bloom?.at
     if(!hit||!p.hp)continue
     const start=cam.shooter===p.id&&cam.weapon==='bloom'?cam.emitter:g.bloomTips?.[p.id]
     if(!start)continue
     const end=[hit.x,hit.y,hit.z]
     const view=cam.shooter===p.id&&cam.weapon==='bloom'?cam:p
     const aim=Graphics.rotate([0,0,1],view.yaw,-view.pitch,0)
     for(let strand=0;strand<3;strand++)
       ribbon(g,cam,start,end,{weapon:'bloom',aim,strand,tint:strand?'#13ed60':'#57ff82'},0)
     for(let i=0;i<12;i++){
       const u=(clock*4+i/12)%1,a=i*2.4+clock
       g.box(hit.x+.48*u*cos(a),hit.y+.4*u*sin(i*9)-u*u*.18,hit.z+.48*u*sin(a),
         .031,.031,.144,i%3?'#31ff69':'#deffcb',4,a,0,sin(i*9))
     }
   }
   // The cyan frame shows exactly where a marked rival will rewind.
   const photo=state.players[me]?.photo
   if(photo&&state.players[me].hp&&state.players[photo.id]?.hp){
     const {x,y,z}=photo
     const pt=i=>[x+.63*sin(i*PI/8),y+.04,z+.63*cos(i*PI/8)]
     for(let i=0;i<16;i++)if(i%4!==3)g.bar(pt(i),pt(i+1),.038,.038,Models.tones.camera,4)
     for(const s of [-1,1])g.box(x+s*.54,y+.41,z,.046,.64,.046,Models.tones.camera,4)
   }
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
     if(p.tether&&state.players[p.tether.id]?.hp){
       const q=state.players[p.tether.id]
       const a=[p.x,p.y+p.eye*.61,p.z],b=[q.x,q.y+q.eye*.61,q.z],delta=sub(b,a)
       const count=Math.max(4,Math.ceil(hypot(...delta)*3))
       const seg=i=>add(add(a,mul(delta,i/count)),[0,-.12*sin(i*PI/count),0])
       for(let i=0;i<count;i++)g.bar(seg(i),seg(i+1),.052,.045,i%2?equipment.leash.color:goldTrim,4)
     }
     if(p.id===me||p.stealth)continue
     if(p.cookUntil>state.elapsed||p.stun>0){
       const stunned=p.stun>0,n=stunned?3:p.cooked
       for(let i=0;i<n;i++){
         const a=2*PI*i/(stunned?3:8)+clock*(stunned?5:2)
         const y=p.y+p.eye+(stunned?.52:.3)+.037*sin(a*2)
         g.box(p.x+.38*sin(a),y,p.z+.38*cos(a),.135,.055,.06,stunned?'#ffe58b':'#cbff38',4,a,0,stunned?.78:0)
       }
     }
     if(p.shield)g.group([p.x,p.y,p.z],p.yaw,0,0,p.scale||1,()=>{
       g.group([p.shieldUp?-.061:-.476,(p.slide?.64:1.04),p.shieldUp?.59:.19],p.shieldUp?0:-.64,0,0,p.shieldUp?1.83:1.04,()=>buckler(g,p.shield))
     })
     if(p.bubble){
       for(let j=0;j<2;j++){
         const a=clock*2+j*PI/2,pt=t=>[p.x+.66*sin(t)*cos(a),p.y+p.eye*(.64+.66*cos(t)),p.z+.66*sin(t)*sin(a)]
         for(let i=0;i<18;i++)if(i%3)g.bar(pt(i*PI/9),pt((i+1)*PI/9),.026,.024,equipment.bubble.color,4)
       }
     }
     if(p.jet||p.boots||p.air||p.armor>0)g.group([p.x,p.y,p.z],p.yaw,0,0,p.scale||1,()=>{
       if(p.jet)g.group([0,p.slide?.73:1.2,-.28],0,0,0,.88,()=>{
         g.instance('gear-jet',m=>item(m,'jet'))
         if(p.thrust||p.glide)for(const s of [-1,1]){
           const f=p.glide?.18:.65+.14*sin(clock*86+4*s)
           g.cyl(s*.165,-.3-f/2,0,.002,.094,f,7,p.glide?'#94faff':'#ff9d32',p.glide?4:7)
         }
       })
       if(p.armor>0)for(const s of [-1,1])g.box(.33*s,p.slide?.98:1.385,0,.251,.099,.258,'#60cfff',4)
       if(p.boots)for(const s of [-1,1])g.box(s*.18,.095,(p.walk||0)*s*.34-(p.slide?.27:0),.237,.062,.375,'#92ffa8',4)
       // Ankle fins, lit while the extra jump is ready.
       if(p.air)for(const s of [-1,1])g.box(s*.31,.2,(p.walk||0)*s*.34-(p.slide?.27:0)-.08,.035,.15,.3,p.airUsed?'#3f6d78':equipment.air.color,p.airUsed?2:4,0,-.5,s*.35)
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
     if(mod==='wave'&&!area){
       const dir=unit(sub(end,point)),side=unit(cross(dir,[0,1,0])),up=cross(side,dir)
       for(let j=0;j<3;j++){
         const f=clamp(1-v*v-j*.14,0,1)
         if(f<=0)continue
         const r=.24+f*2.9,center=add(point,mul(sub(end,point),f))
         const pt=i=>add(center,add(mul(side,r*sin(i*PI/10)),mul(up,r*cos(i*PI/10))))
         for(let i=0;i<20;i++)if((i+j)%5)g.bar(pt(i),pt(i+1),.055*v,.062*v,j===1?'#8afcff':tint,4)
       }
       continue
     }
     if(area){
       if(mod==='shatter'){
         for(let i=0;i<10;i++){
           const a=i*2.4,r=(.93+.2*(i%3))*(1-v*v)
           g.cyl(end[0]+r*sin(a),end[1]+u*(i%4)-3*u*u,end[2]+r*cos(a),.087*v,.005,.39*v,4,i%2?tint:'#d2faff',4,a-u*4,i+u*6)
         }
         continue
       }
       const r=(w.radius||(mod==='quake'||mod==='nova'?4:1.4))*(1-v*v)+.09
       const pt=i=>[end[0]+r*sin(i*PI/10),end[1]+.09+.2*v*cos(i*PI/5),end[2]+r*cos(i*PI/10)]
       for(let i=0;i<20;i++)if(i%5)g.bar(pt(i),pt(i+1),.058*v,.076*v,tint,4)
       if(mod==='rupture'){
         const arc=i=>[end[0]+r*cos(i*PI/10),end[1]+r*sin(i*PI/10),end[2]]
         for(let i=0;i<20;i++)if(i%5)g.bar(arc(i),arc(i+1),.081*v,.081*v,'#93faff',4)
       }
     }else{
       const attached=w.emit&&cam.emitter&&cam.shooter===w.id&&cam.weapon===w.weapon
       const start=attached&&w.emit===1?cam.emitter:point
       const finish=attached&&w.emit===-1?cam.emitter:end
       ribbon(g,cam,start,finish,w,u)
     }
   }
 }
 // Hide, armour, eyes and horn tips borrow the arena's accent colours.
 // Keep a dark outline around the face on both light and dark backdrops.
 // Only the client needs these. Selecting a preview must never recolour a match.
 const gruntSkins=[
   ['#d45424','#512639','#ffac2e','#ffe3a1'], // Bell Foundry
   ['#3685ae','#0f2947','#ffcb38','#caf5ff'], // Last Train
   ['#47a77b','#263445','#ffce42','#ffebac'], // Crownfall
   ['#e33f35','#33334d','#ffcc39','#ffd6af'], // Afterburn
   ['#63cbeb','#223673','#ff9d41','#e0fbff'], // Frostline
   ['#e83b91','#422069','#53faff','#fcc2ed'], // Night Market
   ['#0f9a99','#222653','#d9ff6b','#91ffff'], // Sunken Choir
   ['#d55039','#4f2546','#62eeff','#ffe6aa'], // Switchback
   ['#8251df','#211647','#59fff5','#ff9fd7'], // Parallax
   ['#e9b246','#663447','#61ffff','#fff6d1'], // Sky Temple
   ['#ca822a','#113c48','#56ffe0','#fff4b1'], // Tomb of the Sun
   ['#5ec897','#301c4a','#cbff6d','#e1f6d7'], // Hollow House
   ['#a9c6e9','#11284e','#33eafa','#ff8659'], // Starliner
   ['#f57682','#671e50','#68ffcb','#fff0d3'], // Open Wide
   ['#27a990','#203556','#bdff4f','#d4f6ff'], // Cold Storage
   ['#bd2724','#231c36','#ffcd25','#ff9642'], // Inferno
   ['#b77843','#51212d','#ffcb51','#ffefca'], // The Pit
   ['#a044d7','#271354','#ff6dbc','#ffe188'], // Hexspire
   ['#8aa433','#20363b','#faff63','#ffe9a3'], // Mirewood
   ['#438987','#23283a','#ff8645','#aafff6'], // The Press
   ['#efe4c8','#282341','#ffae2c','#6ceaff'], // Etcher's Staircase
   ['#ea6570','#6c2745','#48fff1','#ffe099'], // Sugar Badlands
   ['#77bbdf','#782238','#ffcb3e','#f4feff'], // Powder Keg
   ['#9cc934','#5d302d','#fff15b','#fff8d8'], // Bird's Nest
   ['#ee6942','#313756','#8aefff','#ecf3ff'], // Knife Edge
   ['#50dad8','#571979','#ff55ae','#ffe4fe'], // Spin Cycle
   ['#fc3b76','#31125e','#ffef44','#5afff1'], // Tilt City
   ['#368be3','#13274b','#49ffcc','#fb955f'], // Pressure Dome
   ['#ee7098','#51183e','#ffd049','#fff2da'], // Petal Shrine
   ['#ffb629','#8b3726','#87ffce','#fff8d2'], // Sunny Side Up
   ['#bc6a38','#26323f','#ffcf32','#ffe39e'], // Gold Rush
   ['#7164ed','#191c46','#71fbff','#ffc753'], // Thunderhead
   ['#c0603f','#3a2a26','#ffb347','#f6dfb0'], // Rat Run
   ['#8f9aa3','#2b2622','#ff7a2e','#ffe2b8'], // Boiler Room
   ['#2f8fc4','#3b2a1d','#ffd23a','#e9f2ff'], // Stack Yard
   ['#6fbf5a','#1f3a33','#ffe86b','#f4ffe0'], // Sky Garden
   ['#d9e3f0','#1a2142','#5ee8ff','#ff8fb8'], // Orbit Lab
   ['#d6a35a','#1f3f7a','#ffb23a','#fff1cf']  // Pharaoh's Crypt
 ].map(([hide,shell,hot,bone])=>{
   const dim=c=>c.replace(/[0-9a-f]{2}/g,x=>Math.round(parseInt(x,16)*.65).toString(16).padStart(2,'0'))
   return {hide,shell,hot,bone,shade:dim(hide),fallen:{hide:dim(hide),shell:dim(shell),hot:dim(shell),bone:dim(bone)}}
 })
 const gruntSkin=map=>gruntSkins[map]||gruntSkins[0]
 function creatureSkin(map,kind,fallen=false){
   const palette=gruntSkin(map),s=fallen?palette.fallen:palette
   if(kind==='gimp')return {...s,hide:fallen?'#14131d':'#24212e',shade:'#100f19',
     shell:fallen?'#272533':'#403b51',bone:fallen?'#797589':'#ced4e3'}
   return s
 }
 // The leading edge and fingers fold with the wing. Scallops between
 // the fingers keep the silhouette readable even against a dark wall.
 function wings(g,skin,phase,dead){
   const flap=dead?-.84:sin(phase)*.64
   for(const s of [-1,1]){
     const root=[.18*s,0,-.2],joint=[s*.56,.34+flap*.36,-.31]
     const outer=[s*(1.04-.13*abs(flap)),.47+flap*.78,-.44]
     const fingers=[[1.52,.16],[1.24,-.22],[.8,-.39],[.39,-.48],[.16,-.24]]
     const tips=fingers.map(([x,y],i)=>[s*(x-flap*flap*.23),y+flap*x*.67,-.56-.17*sin(i*.8-phase)])
     g.bar(root,joint,.115,.096,skin.shell)
     g.bar(joint,outer,.081,.067,skin.bone)
     g.bar(outer,[outer[0]+.12*s,outer[1]+.14,outer[2]-.03],.061,.043,skin.bone)
     g.tri(root,joint,outer,skin.hide)
     g.tri(root,outer,tips[4],skin.shell)
     for(let i=0;i<tips.length;i++){
       const a=tips[i],b=tips[i+1]
       g.bar(outer,a,.032,.031,i?skin.shell:skin.bone)
       if(!b)continue
       const fold=[(a[0]+b[0])*.5,(a[1]+b[1])*.5+.135,(a[2]+b[2])*.5-.04]
       g.tri(outer,a,fold,skin.hide)
       g.tri(outer,fold,b,skin.shell)
       g.bar(a,fold,.018,.019,skin.hot,dead?0:4)
     }
   }
 }
 // The same articulated mesh covers the live stance and the ragdoll.
 // Its rigid pieces have independent pivots, so severed joints fly freely.
 function gruntMesh(g,pose,skin,orient){
   const {hot,hide,shell,owned,wind,bone}=skin,joint='#1a1429'
   const leather=pose.kind==='gimp',winged=pose.kind==='imp'
   const key=pose.kind+hot+hide+shell+bone+Number(!!owned)+Number(!!wind)
   const {head,chest,pelvis,limbs}=pose
   const right=sub(limbs[1].shoulder,limbs[0].shoulder),up=sub(chest,pelvis)
   function piece(name,origin,axis,make){
     const draw=()=>g.instance('imp-'+name+key,make)
     if(orient)orient(g,origin,right,axis,()=>g.group([0,0,0],0,0,0,pose.size,draw))
     else g.group(origin,0,0,0,1,draw)
   }
   const k=orient?pose.size:1
   if(winged){
     const draw=()=>wings(g,skin,pose.phase||0,!!orient)
     if(orient)orient(g,chest,right,up,()=>g.group([0,0,0],0,0,0,k,draw))
     else g.group(chest,0,0,0,1,draw)
   }
   piece('chest',chest,up,m=>{
     m.cyl(0,-.172,-.023,.192,.327,.521,7,hide)
     m.cyl(0,.066,-.036,.349,.241,.269,7,shell)
     m.box(0,-.077,.237,.19,.19,.066,joint,0,0,PI/4)
     m.box(0,-.077,.279,.118,.118,.028,hot,4,0,PI/4)
     m.cyl(0,-.322,-.023,.22,.239,.082,7,shell)
     if(leather){
       for(const s of [-1,1]){
         m.bar([s*.242,.173,.14],[-s*.162,-.29,.203],.083,.055,'#0c0a12',2)
         m.box(s*.161,.081,.201,.058,.073,.024,bone,2,0,0,.67*s)
         m.box(s*.126,-.248,.244,.032,.034,.014,bone,2)
       }
       m.cyl(0,.182,0,.235,.235,.092,9,'#0a0810',2)
       m.box(0,-.32,.219,.152,.103,.034,bone,2)
       m.box(0,-.32,.24,.103,.061,.017,'#100e1a')
     }
     for(const s of [-1,1]){
       m.box(.307*s,.064,-.02,.237,.191,.337,shell,0,0,-s*.2)
       m.bar([.068*s,-.111,-.259],[.196*s,.08,-.291],.046,.042,hot,4)
       m.cyl(.351*s,.213,-.067,.079,0,.203,5,bone,0,0,-.53*s)
     }
   })
   piece('head',head,pose.helmetOff?up:sub(head,chest),m=>{
     m.cyl(0,.005,0,.204,.264,.397,8,hide)
     m.box(0,.002,.202,.384,.202,.114,joint)
     m.box(0,.002,.263,.292,.137,.029,hot,4)
     m.box(0,.002,.281,.041,.128,.017,joint)
     m.box(0,-.149,.174,.266,.079,.125,shell)
     if(leather){
       m.cyl(0,-.126,0,.233,.244,.079,9,'#0a0810',2)
       m.box(0,-.128,.248,.448,.067,.063,'#0a0810',2)
       for(const s of [-1,1])m.box(.165*s,-.126,.284,.049,.043,.021,bone,2)
       const red=orient?'#852234':'#eb2346'
       m.cyl(0,-.124,.295,.085,.101,.084,10,red,2)
       m.cyl(0,-.056,.295,.102,.048,.053,10,red,2)
       m.cyl(0,-.188,.295,.048,.086,.051,10,red,2)
       m.box(-.027,-.077,.388,.037,.02,.014,'#ffbaba',2)
     }
     for(const s of [-1,1]){
       m.bar([.17*s,.1,-.05],[.304*s,.211,-.105],.101,.112,bone)
       m.cyl(.322*s,.277,-.1,.074,0,.204,5,owned?'#67ffd5':bone,owned?4:0,0,-.23*s)
       if(!leather)m.cyl(.101*s,-.144,.246,0,.049,.135,5,bone)
       m.bar([.005*s,.076,.252],[.22*s,.154,.198],.062,.071,shell)
       m.bar([.18*s,-.018,-.039],[.371*s,.034,-.169],.103,.079,hide)
     }
   })
   for(const {hip,knee,foot,shoulder,elbow,hand,armOff,legOff} of limbs){
     if(!legOff)g.bar(hip,knee,.197*k,.214*k,hide)
     g.bar(knee,foot,.154*k,.164*k,joint)
     piece('foot',foot,sub(knee,foot),m=>{
       m.box(0,0,0,.21,.197,.31,shell)
       for(const s of [-1,1])m.cyl(.054*s,-.042,.17,.052,0,.145,5,bone,0,PI/2)
     })
     if(!armOff)g.bar(shoulder,elbow,.158*k,.168*k,joint)
     g.bar(elbow,hand,.176*k,.188*k,hide)
     piece('hand',hand,sub(elbow,hand),m=>{
       m.box(0,0,0,.217,.192,.189,wind?hot:shell,wind?4:0)
       if(leather){
         m.cyl(0,.068,0,.158,.158,.07,10,bone,2)
         m.cyl(0,.07,0,.163,.163,.033,10,joint,2)
       }
       for(const s of [-1,0,1])m.cyl(s*.067,-.086,.105,0,.041,.186,5,bone,0,-.71)
     })
   }
 }
 function fallenGrunt(g,body,orient){
   const pos=p=>[p.x,p.y,p.z],limbs=body.arms.map((arm,i)=>{
     const leg=body.legs[i]
     return {armOff:arm.detached,legOff:leg.detached,
       hip:pos(leg.hip),knee:pos(leg.knee),foot:pos(leg.foot),
       shoulder:pos(arm.shoulder),elbow:pos(arm.elbow),hand:pos(arm.hand)}
   })
   gruntMesh(g,{limbs,head:pos(body.head),chest:pos(body.chest),pelvis:pos(body.pelvis),
     helmetOff:body.helmetOff,kind:body.kind,size:body.size},creatureSkin(body.map??state.map,body.kind,true),orient)
 }
 function grunt(g,q,flash){
   if(q.stone)return Models.statue(g,q,m=>grunt(m,{...q,stone:0},false))
   Models.marks(g,q,clock)
   const wind=q.wind>0,owned=q.owner!=null
   const skin=creatureSkin(state.map,q.kind),hide=flash?'#fff5d5':skin.hide,shell=flash?'#fffdf2':skin.shell
   const hot=wind?'#fff692':owned?'#67ffd5':skin.hot,pose=Sim.gruntPose(q)
   pose.kind=q.kind;pose.phase=clock*16+q.id
   g.group([q.x,q.y,q.z],q.yaw,0,0,Sim.gruntScale*(q.scale||1),()=>{
     gruntMesh(g,pose,{wind,owned,hide,shell,hot,bone:skin.bone})
     if(wind&&q.kind==='imp')ember(g,pose.head[0],pose.head[1]-.101,pose.head[2]+.42,.08+.18*pose.load)
     if(owned){
       const ring=i=>[.248*sin(i*PI/5),pose.head[1]+.533+.026*sin(clock*5),.248*cos(i*PI/5)+pose.head[2]]
       for(let i=0;i<10;i++)g.bar(ring(i),ring(i+1),.031,.034,'#67ffd5',4)
     }
   })
 }
 function ember(g,x,y,z,r){
   g.group([x,y,z],clock*11,clock*7,.46,r,()=>{
     g.box(0,0,0,1.46,1.46,1.46,'#ff6119',4)
     g.box(0,0,0,1.32,1.44,1.32,'#ffea74',4,.7,.7)
     for(let i=0;i<3;i++)g.box(0,0,0,.22,.23,2.53,'#ffae2b',4,i*1.06,i*.4)
   })
 }
 function encounters(g,vp,glint,fall,dt=0,breakup=false){
   for(const b of state.fireballs||[]){
     ember(g,b.x,b.y,b.z,.155)
     for(let j=1;j<7;j++){
       const u=j*.012,r=.122-.015*j
       g.box(b.x-u*b.vx,b.y-u*b.vy+u*1.12,b.z-u*b.vz,r,r,r,j<3?'#ffa521':'#ed4220',4,clock*7+j,clock*4)
     }
   }
   for(const q of state.grunts||[]){
     if(q.hp){
       if(fall&&fall[q.id])fall[q.id]=null
       if(q.id!==vp.id)grunt(g,q,glint[q.id]>clock)
     }else if(q.death&&fall){
       if(fall[q.id]?.deathAt!==q.death.at){
         const body=Ragdoll.create(q,q.death.impulse,breakup)
         body.map=state.map
         Ragdoll.step(body,Math.min(2,Math.max(0,state.elapsed-q.death.at)))
         fall[q.id]={body,at:clock,deathAt:q.death.at}
       }
       Ragdoll.draw(g,fall[q.id].body,dt)
     }
   }
   for(const a of state.packs||[]){
     g.group([a.x,a.y,a.z],0,0,0,1,()=>{
       g.instance('kit-pad',m=>m.cyl(0,.029,0,.462,.462,.056,12,iron,2))
       const lit=12*(1-a.respawn/30)
       for(let j=0;j<12;j++){
         const t=j*PI/6
         g.box(.379*sin(t),.065,.379*cos(t),.154,.023,.052,j<lit?'#62ffa9':'#31493e',4,t)
       }
       if(a.respawn)return
       g.group([0,.59+.069*sin(clock*2.8+a.x),0],clock*1.65,0,0,1,()=>g.instance('kit',m=>{
         m.box(0,0,0,.544,.416,.276,'#165e50',2)
         m.box(0,.237,0,.216,.052,.098,iron,2)
         for(const s of [-1,1]){
           m.box(.25*s,0,0,.062,.436,.297,'#62ffa9',4)
           m.box(0,0,s*.149,.288,.095,.031,'#efffea',4)
           m.box(0,0,s*.15,.098,.283,.036,'#efffea',4)
         }
       }))
     })
   }
 }
 // Timed pickups hold seconds left; perks and range gear hold `true`.
 const timeLeft=(v,key='leash')=>v===true?1:v/(Sim.gearTimers?.[key]||40)
 // Owned gear, as [glyph, fraction left, colour, active, short label].
 function gearList(p){
   const list=[],add=(glyph,amount,c,active=false,label=glyph)=>list.push([glyph,clamp(amount??1,0,1),c,active,label])
   if(p.arms)add('ARMS',timeLeft(p.arms,'arms'),equipment.arms.color,true,'×4')
   if(p.socks)add('SOCKS',timeLeft(p.socks,'socks'),equipment.socks.color)
   if(p.plug)add('PLUG',1,equipment.plug.color)
   if(p.amp&&p.weapon==='guitar')add('AMP',p.amp/3,Models.tones.guitar,true)
   if(p.photo&&p.weapon==='camera')add('PHOTO',p.photo.life/4,Models.tones.camera,true)
   if(p.jet)add('JET',p.fuel??1,p.glide?'#b9e5ff':equipment.jet.color,!!(p.thrust||p.glide),p.glide?'GLIDE':'JET')
   if(p.armor>0)add('ARMOUR',p.armor/40,equipment.armor.color)
   if(p.tether)add('LEASH',p.tether.life/3.6,equipment.leash.color,true,'REEL')
   else if(p.leash)add('LEASH',timeLeft(p.leash),equipment.leash.color)
   if(p.grow)add(equipment.grow.name,p.grow/12,equipment.grow.color)
   if(p.shrink)add(equipment.shrink.name,p.shrink/12,equipment.shrink.color)
   if(p.stealth)add(equipment.stealth.name,p.stealth/7,equipment.stealth.color)
   if(p.boots)add('SPRINT',1,equipment.boots.color,false,'BOOTS')
   // Drains over the pickup's 60 s. Pulses in midair while the extra jump is ready.
   if(p.air)add('AIR',timeLeft(p.air,'air'),equipment.air.color,!p.ground&&!p.airUsed)
   for(const key of ['bubble','recall'])if(p[key])add(key.toUpperCase(),1,equipment[key].color)
   if(p.mirror)add('MIRROR',timeLeft(p.mirror),equipment.mirror.color)
   if(p.ember)add('EMBER',p.hotStride>0?p.hotStride/1.7:timeLeft(p.ember),equipment.ember.color,p.hotStride>0,'CINDER')
   if(p.dynamo)add('DYNAMO',1,equipment.dynamo.color,!p.ground)
   return list
 }
 const glass='#090f1973'
 // One square gear glyph. The lit part rises from the bottom with what's
 // left; the rest stays faint.
 function tile(key,amount,c,active,x,top,size){
   const level=top+size*(1-amount)
   rect(x,top,size,size,glass)
   rect(x,level,size,size*amount,c+'2e')
   if(typeof ctx==='undefined')return
   const glyph=statusIcons[key]
   ctx.save();ctx.lineWidth=2;ctx.strokeStyle=c
   if(active){ctx.globalAlpha=.6+.4*sin(clock*9);ctx.strokeRect(x+1,top+1,size-2,size-2)}
   ctx.translate(x+size/2,top+size/2);ctx.scale(.95,.95)
   if(amount<1){
     ctx.globalAlpha=.28;ctx.stroke(glyph)
     ctx.beginPath();ctx.rect(-size,(level-top-size/2)/.95,size*2,size*2);ctx.clip()
   }
   ctx.globalAlpha=1;ctx.stroke(glyph)
   ctx.restore()
 }
 // Passive gear tiles above the health panel, each with a tiny name underneath.
 // Returns the y above the row so callers can keep stacking.
 function gear(p,bottom){
   if(!p.hp||p.grunt)return bottom
   const list=gearList(p),size=26,top=bottom-12-size
   if(!list.length)return bottom
   list.forEach(([key,amount,c,active,label],i)=>{
     const x=32+i*(size+12)
     tile(key,amount,c,active,x,top,size)
     txt(label,x+size/2,bottom-4,9,c)
   })
   return top-6
 }
 // Gear used with R sits above the top-left of the weapon panel, with its key
 // and what it does spelled out, whether or not hints are on.
 function ability(p,x,bottom){
   if(!p.hp||p.grunt||p.relic?.drawn||!(p.spikes||p.shield))return
   const size=26,top=bottom-size,spikes=!!p.spikes
   const c=equipment[spikes?'spikes':'shield'].color
   const amount=spikes?p.spikes/2:p.shield/90
   const action=spikes?'DROP TRAP  ×'+p.spikes:p.shieldUp?'BLOCKING':'HOLD TO BLOCK'
   tile(spikes?'SPIKES':'SHIELD',amount,c,!!p.shieldUp,x,top,size)
   const text='[R] '+action,left=x+size+6
   rect(left,top,hintWidth(text,11)+12,size,glass)
   hint(text,left+6,top+size/2,11,c,'left')
 }
 // Brief descriptions for the field guide, in the order shown there.
 const guide=[
   ['godhammer','God Hammer · Legendary','Hold [RMB] under open sky, then smash with [LMB]. Three strikes.'],
   ['eclipse','Pocket Eclipse · Legendary','Throw with [LMB]. Pull in rivals and rockets, then explode. [RMB] detonates early. Two uses.'],
   ['gorgon',"Gorgon’s Eye · Legendary",'[LMB] petrifies enemies who look at you. Shatter them with your next hit. One use.'],
   ['arms','Four Arms · General Kenobi','Hold fire to cycle four hands at 4× speed for 9 s. Each has its own ammo.'],
   ['plug','Magic Plug','Rescues one fall. Or crouch and jump with [C] + [Space] to blast off.'],
   ['socks','Socks','Silent steps, longer slides and grip on ice, oil, jam, conveyors and the spin drum for 35 s.'],
   ['jet','Jetpack','Hold [Space] in the air for 5 seconds of thrust. Empty, it glides you down, then it is gone.'],
   ['armor','Armour','Absorbs 40 damage.'],
   ['bubble','Bubble','Blocks the next hit.'],
   ['recall','Recall','On death, revive here with 25 HP.'],
   ['shield','Shield','Hold [R] to block from the front.'],
   ['spikes','Spikes','Tap [R] to drop a trap. Two uses.'],
   ['boots','Sprint boots','Run 32% faster.'],
   ['air','Double jump','Tap [Space] again in the air for a second jump. 60 s.'],
   ['grow','Giant','Bigger, slower, harder melee. 12 s.'],
   ['shrink','Mini','Smaller and faster. 12 s.'],
   ['stealth','Cloak','Invisible for 7 s. Attacking breaks it.'],
   ['leash','Leash','Your next hit reels the rival in. 40 s.'],
   ['mirror','Mirror','Reflects the next projectile. 40 s.'],
   ['ember','Cinder boots','Fireproof. Speed burst in flames. 40 s.'],
   ['dynamo','Dynamo','Faster firing while airborne.']
 ].map(([key,name,desc])=>({key,name,desc,color:equipment[key]?.color||(typeof Sim!=='undefined'&&Sim.relics?.[key]?.color)||'#ffffff'}))
 function hud(p,W,H,X,Y,hints=true,top=H-150){
   if(!p.hp)return
   const mod=Sim.modInfo[p.mod]
   if(mod&&hints)txt(mod.desc.toUpperCase(),W-36,H-10,11,mod.color,'right')
   // Short-lived conditions: compact chips, stacked upward from top.
   let y=top
   function status(label,amount,c,key){
     const width=34+label.length*6.8
     rect(32,y-20,width,20,glass)
     if(typeof ctx!=='undefined'){
       ctx.save();ctx.translate(44,y-10);ctx.scale(.62,.62);ctx.strokeStyle=c;ctx.lineWidth=2.6
       const glyph=statusIcons[key||label.split(' ')[0]]
       if(glyph)ctx.stroke(glyph)
       ctx.restore()
     }
     txt(label,56,y-10,11,c,'left')
     if(amount!=null)rect(32,y-2,width*clamp(amount,0,1),2,c)
     y-=24
   }
   if(reaction&&clock-reaction.at<1.1){
     const [label,c,glyph]=reaction.data
     status(label,null,c,glyph)
   }
   if(typeof Arena!=='undefined'&&Arena.inFlood?.(state,p))status('WET  /  CONDUCTIVE',null,'#75fff4','TAR')
   const attached=state.fields?.find(b=>b.weapon==='crossbow'&&b.target===p.id)
   if(attached)status('BOLT ATTACHED',attached.life/.75,'#ff815a','FUSE')
   const strike=state.strikes?.find(b=>b.id!==p.id&&hypot(p.x-b.x,p.y-b.y,p.z-b.z)<b.r&&
     !(state.teams&&state.players[b.id]?.team===p.team))
   if(strike)status('LIGHTNING',strike.life/(strike.burst?.31:.72),'#e7afff','DYNAMO')
   if(p.inflated)status('LIFT   ×'+p.balloons,p.inflated/2.7,Models.tones.balloon,'ORBIT')
   if(p.honey)status('HONEY MARK',p.honey/3.6,Models.tones.hive,'TAR')
   if(p.fanned&&!p.ground&&p.weapon==='fan')status('GLIDE',null,Models.tones.fan,'ORBIT')
   if(p.cuffed)status('CUFFED   '+p.cuffed.toFixed(1)+'s',p.cuffed/5,'#ff7994','CUFFS')
   if(p.stone)status('PETRIFIED   '+p.stone.toFixed(1)+'s',p.stone/2.8,Models.tones.gorgon,'STUN')
   else if(p.stun>0)status('STUNNED',p.stun/.68,'#ffe58b','STUN')
   if(p.cookUntil>state.elapsed)status('HEAT   ×'+p.cooked,(p.cookUntil-state.elapsed)/1.6,'#cbff38','HEAT')
   if(p.zeroG)status(hints?'SHOOT TO MOVE':'ZERO GRAVITY',null,'#79ecff','ORBIT')
   if(p.drawTime>0)status(p.grapple?'GRAPPLING':'PULLED',null,'#c59bff','PULL')
   if(p.ground&&state.fields?.some(b=>b.weapon==='tar'&&abs(p.y-b.y)<.45&&
     hypot(p.x-b.x,p.y-b.y,p.z-b.z)<b.radius&&Sim.visible(b,{x:p.x,y:p.y+.28,z:p.z})))status('SLICK',null,'#c799ff','TAR')
   const owner=state.players.find(a=>a.hp&&a.tether?.id===p.id)
   if(owner)status(hints?'LEASHED  /  BREAK SIGHT':'LEASHED',owner.tether.life/3.6,'#ff9164','LEASH')
   if(p.frost>0)status('FROZEN',p.frost/1.5,'#95ebff')
   if(p.burn>0)status('BURNING',p.burn/2,'#ff7b47')
 }
 return {shieldView,event,encounters,fallenGrunt,gruntSkin,creatureSkin,draw,indicators,hud,gear,ability,guide,glass,rangeMod,reset,name,color}
})()
