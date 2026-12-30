// Horde presentation only. Rifts, lure radii and shock fronts use the same
// world coordinates and clocks as their authoritative simulation objects.
function callName(call,foe){
 if(foe?.frost)return 'Shatter'
 if(call.kind==='weapon')return Wild.name(call.type,call.mod)
 return Sim.horde.types[call.kind]?.name||({bell:'Bell',steam:'Steam valve',crusher:'Crusher',hatch:'Hatch',here:'Here'})[call.kind]||'Here'
}
// The spike owner is immune. Everyone else sees danger if they are in
// reach. Check the same sightline and placement as the actual trap.
function lureCue(p){
 const h=state.horde
 if(!p.hp||!h.lures.length)return null
 const spikes=state.traps.filter(b=>b.linked!=null&&!b.sprung)
 const nearby=b=>abs(b.y-p.y)<.49&&hypot(b.x-p.x,b.y-p.y,b.z-p.z)<Sim.horde.spikeRadius
 const danger=spikes.find(b=>b.id!==p.id&&nearby(b)&&Sim.visible(b,{...p,y:p.y+p.eye*.7}))
 const eligible=p.spikes&&p.ground&&!p.stun&&!spikes.some(nearby)&&Sim.horde.linkAt(state,{x:p.x,y:p.y+.03,z:p.z})
 const source=danger?.linked??spikes.find(b=>b.id===p.id)?.linked??p.id
 const lure=h.lures.find(b=>b.id===source)||eligible
 if(!lure)return null
 const linked=spikes.some(b=>b.linked===lure.id)
 return {life:lure.life,label:danger?'CLEAR SPIKES':linked?'LINKED':'FREEZE IN',danger,eligible}
}
function squadStatus(p,cue){
 if(state.phase==='over')return ' '+state.horde.cleared+' of 9 waves cleared.'
 if(state.phase!=='live')return ''
 const h=state.horde,remaining=h.left+h.rifts.length+state.grunts.filter(g=>g.hp).length
 const info=p.waiting?' Joining next wave.':p.down?' Down. '+Math.ceil(p.down)+' seconds to revive.':p.reload?' Reloading.':''
 const wave=h.lift?' Lift to '+Arena.at(Arena.hordeRoute[state.round]).name+' in '+Math.ceil(h.break)+' seconds.'+(p.boarded?' Ward ready.':' Board for a ward.'):h.break?' Next wave in '+Math.ceil(h.break)+' seconds.':h.started?' '+remaining+' enemies left.':''
 const calls=h.calls.map(c=>' '+humanName(c.id)+' marked '+callName(c)+'.').join('')
 const frost=cue?' '+(cue.danger?'Move off the spikes. ':cue.eligible?'Press R to link spikes. ':'')+'Freeze in '+Math.ceil(cue.life)+(cue.life>1?' seconds.':' second.'):''
 return wave+info+calls+frost+(crossfire?.until>clock?' '+crossfire.label+'.':'')
}
function hordeWorld(g){
 const h=state.horde,ice='#74faff',red='#ff5836'
 if(h.machine)hordeMachine(g,h.machine)
 if(h.lift)hordeLift(g,h.lift)
 // A lit hatch is in play. During the breather, pulse the new approach
 // before the first spawn so players can leave a trap on it.
 const wave=1+(h.wave-1)%3+(h.break?1:0)
 for(const b of Arena.at(state.map).gates){
   if(b.open>wave||h.lift)continue
   const pulse=h.break&&b.open===wave
   for(let i=-1;i<=1;i++)g.box(b.x+i*.31,b.y+.11,b.z,.12,.018,1.08,pulse&&sin(7*clock)>0?'#ffe881':red,4,.37)
   if(pulse)ring(b,1.3,.17+.45*((clock*1.42)%1),gold,16,.047,true)
 }
 function ring(b,r,y,c,n=32,weight=.04,dashed=false){
   const pt=i=>[b.x+r*sin(2*PI*i/n),b.y+y,b.z+r*cos(2*PI*i/n)]
   for(let i=0;i<n;i+=dashed?2:1)g.bar(pt(i),pt(i+1),weight,weight,c,4)
 }
 for(const b of h.rifts){
   const def=Sim.horde.types[b.kind],boss=b.kind==='keeper',r=boss?1.49:1.08
   ring(b,r,.147,red,16,.082)
   ring(b,r*(.14+.8*min(1,b.life)),.169,def.color,16)
   ring(b,r*.91,.23+(.9-min(.9,b.life))*1.2,def.color,16,.054,true)
   for(let i=0;i<(boss?12:6);i++){
     const a=i*PI/(boss?6:3)+clock*2,y=(clock*1.71+i*.32)%1
     g.box(b.x+sin(a)*r,b.y+.16+y*(boss?3:1.28),b.z+cos(a)*r,.063,boss?1.43:.39,.063,i%2?red:def.color,4,a)
   }
 }
 for(const b of h.lures){
   ring(b,Sim.horde.radius,0,ice,40,.046,true)
   ring(b,Sim.horde.radius*b.life/Sim.horde.fuseTime,.035,ice,24)
   for(const spike of state.traps)if(spike.linked===b.id){
     g.bar([b.x,b.y+.31,b.z],[spike.x,spike.y+.18,spike.z],.044,.044,ice,4)
   }
   g.group([b.x,b.y,b.z],clock*3,0,0,1,()=>{
     g.cyl(0,0,0,.37,.25,.19,8,'#254863',2)
     g.cyl(0,.2,0,.23,.12,.34,8,ice,4)
     for(const s of [-1,1])g.cyl(.21*s,.37,0,.083,0,.59,5,ice,4,0,-s*.33)
     g.box(0,.62+.065*sin(clock*9),0,.215,.215,.215,'#efffff',4,.32,.785)
   })
 }
 for(const b of state.traps)if(b.charged||b.linked!=null){
   ring(b,Sim.horde.spikeRadius,.04,b.sprung?'#ffffff':b.id===me?ice:red,24,.047,true)
 }
 for(const b of h.pulses){
   ring(b,b.r,.31,'#ffad22',56,.145)
   ring(b,b.r,.46,'#fff5af',56,.044)
 }
 for(const a of state.grunts){
   if(!a.hp)continue
   if(a.kind==='fuse'&&a.wind)ring(a,4.6,.09,red,32,.075,true)
   if(a.kind==='keeper'&&a.slam<Sim.horde.counterTime){
     ring(a,1+3*a.slam,.09,gold,20,.07)
     ring(a,1.2,.07,red,20,.058)
     if(state.bell<=0){
       ring(Arena.bell,2.4,-1.9,ice,36,.11)
       ring(Arena.bell,1.81,.85+sin(clock*7)*.63,ice,36,.085)
     }
   }
 }
 for(const a of state.players)if(!a.absent&&a.down){
   const y=a.y+.91+sin(clock*5)*.065
   ring(a,.85,.06,'#78ffc1',20,.054,true)
   g.box(a.x,y,a.z,.49,.137,.125,'#78ffc1',4,clock)
   g.box(a.x,y,a.z,.137,.49,.125,'#78ffc1',4,clock)
 }
}

// The temporary light curtain covers the shutter at the end of the tracks.
// The floor outline is the exact area where a survivor earns the next ward.
function hordeLift(g,b){
 const c='#6dffdd',steel='#174258',white='#eefff3'
 g.group([b.x,b.y,b.z],0,0,0,1,()=>{
   g.box(0,2.49,b.d-.41,2*b.w,5,.085,steel,2)
   for(const s of [-1,1]){
     g.box(s*b.w,.075,0,.1,.045,2*b.d,c,4)
     g.box(0,.075,s*(b.d-.04),2*b.w,.045,.092,c,4)
     g.box(s*(b.w-.09),2.48,b.d-.51,.11,4.97,.082,c,4)
     for(let i=0;i<7;i++){
       const z=(clock*3%1.6)-i*1.6-2.3
       g.bar([s*.88,.066,z-.4],[0,.066,z],.154,.043,c,4)
     }
   }
   for(let i=0;i<3;i++){
     const y=.44+(clock*2+i*1.28)%3.84
     for(const s of [-1,1])g.bar([s*1.23,y-.33,b.d-.56],[0,y+.22,b.d-.56],.17,.16,i===0?white:c,4)
   }
 })
}

// The amber switch, striped floor and warning pulse are shared by both traps.
// The moving press and jets are cosmetic. The marked footprint deals damage.
function hordeMachine(g,b){
 const press=b.kind==='crusher',iron='#283342',steel='#788b94',yellow='#ffaf28'
 const firing=b.wind||b.active,lit=firing?(sin(clock*29)>0?'#ff341c':'#ff825e'):b.cd?'#54616c':'#ffe381'
 const lift=press?b.wind?min(1,b.wind/.42)**2:b.active?clamp(1-b.active/.69,0,1):1:1
 g.group([b.x,b.y,b.z],0,0,0,1,()=>{
   for(const s of [-1,1]){
     g.box(s*b.w,.035,0,.075,.036,b.d*2,lit,4)
     g.box(0,.035,s*b.d,b.w*2,.036,.075,lit,4)
     for(let i=-3;i<=3;i++)g.box(i*.52,.035,s*(b.d-.22),.26,.038,.12,lit,4,s*.61)
   }
   const y=press?4*lift-.5:3.5
   if(press){
     const w=b.w*2,d=b.d*2
     for(const dx of [-1,1])for(const dz of [-1,1]){
       const z=dz*1.72,x=dx*1.72
       g.cyl(x,(y+1.9+8)/2,z,.05,.05,8-y-1.9,6,iron,2)
       g.box(x,y+1.35,z,.27,1.55,.27,steel,2)
     }
     g.box(0,y+1.27,0,w-.22,1.22,d-.22,iron,2)
     g.box(0,y+.69,0,w,.32,d,yellow,2)
     g.box(0,y+1.94,0,w,.16,d,steel,2)
     for(let i=0;i<4;i++)g.group([0,0,0],i*PI/2,0,0,1,()=>{
       const edge=(i%2?w:d)/2
       for(let j=-4;j<=4;j++){
         g.box(.445*j,y+1.36,edge-.095,.122,.84,.065,steel,2)
         g.box(.45*j,y+.69,edge+.012,.231,.322,.04,iron,2,0,.54)
       }
       g.box(0,y+1.79,edge-.061,(i%2?d:w)-.39,.066,.04,lit,4)
     })
   }else{
     g.cyl(0,5.85,0,.118,.118,4.36,9,iron,2)
     for(let i=0;i<4;i++)g.cyl(0,4.05+i*.67,0,.165,.165,.14,9,yellow,2)
     for(const s of [-1,1])for(const z of [-1.91,0,1.91]){
       const x=s*1.12
       g.box(x,.048,z,1.21,.085,.91,iron,2)
       for(let i=-2;i<=2;i++)g.box(x+.214*i,.108,z,.098,.04,.8,firing?lit:steel,firing?4:2)
       if(b.active)for(let i=0;i<6;i++){
         const a=(clock*1.9+i/6+x+z+8)%1,r=.09+.16*a
         g.box(x+.25*sin(i*4+clock*11),.15+a*2.45,z+.22*cos(i+clock*5),r,.32+r,r,
           i%2?'#ffce83':'#fff2dc',4,clock*2,a)
       }
     }
   }
   if(press&&lift<.27)return
   g.box(0,y,0,.75,.75,.75,iron,2)
   for(let j=0;j<4;j++)g.group([0,y,0],j*PI/2,0,0,1,()=>{
     g.cyl(0,0,.401,.52,.52,.078,12,lit,4,PI/2)
     g.cyl(0,0,.446,.38,.38,.03,12,iron,2,PI/2)
     g.cyl(0,0,.468,.205,.205,.03,10,lit,4,PI/2)
     if(!press)for(let i=0;i<3;i++)g.box(0,0,.48,.9,.058,.038,lit,4,0,i*PI/3+(firing?clock*5:0))
   })
 })
}

function hordeEvent(e,r,pan){
 const at=[e.x,e.y+.22,e.z],local=e.id===me,gain=min(.85,5/(r+1))
 switch(e.type){
 case 'waveStart':
   if(e.wave%3!==1)SFX.play('go',null,.57)
   break
 case 'spot':
   SFX.play('signal',null,.44,pan)
   break
 case 'board':
   if(local)SFX.play('gear',null,.62)
   break
 case 'waveClear':
   SFX.play('bell',null,.58)
   break
 case 'emerge':
   burst(at,10,'#ff6448',3)
   SFX.play('portal',null,gain*.57,pan)
   break
 case 'lure':
   SFX.play('signal',null,gain*.59,pan)
   break
 case 'link':
   if(local||e.primer===me)toast('SPIKES LINKED',1.1)
   SFX.play('spark',null,gain*.56,pan)
   break
 case 'switch':
   SFX.play('signal',null,gain,pan)
   burst(at,10,gold,4)
   break
 case 'machine':
   burst(at,32,e.kind==='crusher'?gold:'#fff3d9',11)
   SFX.play(e.kind==='crusher'?'slam':'spark',null,gain,pan)
   if(r<8)shake=max(shake,.035)
   break
 case 'freeze':
   burst(at,30,'#85ffff',9)
   SFX.play('spark',null,gain,pan)
   break
 case 'rupture':
   burst(at,28,'#ff4525',10);burst(at,11,'#ffdc6c',8)
   SFX.play('boom','rocket',gain,pan)
   if(r<6)shake=.035
   break
 case 'interrupt':
   burst(at,32,'#ffca54',8)
   toast('BELLKEEPER STUNNED   /   150 DAMAGE',1.45)
   SFX.play('slam',null,.7,pan)
   break
 case 'toll':
   SFX.play('bell',null,.86,pan)
   break
 case 'assist':
   if(local||e.primer===me)toast('TEAM SHATTER',.95)
   break
 case 'reload':
   if(local)SFX.play('draw',e.weapon,.58)
   break
 case 'revive':
   fall[e.id]=null
   burst(at,18,'#7cffac',5);SFX.play('siphon',null,gain,pan)
   if(local){clearInput();damage=0;toast('BACK IN THE FIGHT',1)}
   else if(e.medic===me)toast(humanName(e.id)+' REVIVED',1)
   break
 default:return false
 }
 return true
}

// One short counter for the next threat, only during the lull.
const hordeTips={
  1:'FREEZE  →  [Q] SWITCH  →  SHATTER       /       FRIENDLY FIRE 35%',
  2:'CINDERS   /   SIDESTEP FIREBALLS',
  3:'FUSES EXPLODE   /   SHOOT FROM RANGE',
  4:'BASTIONS   /   AIM HIGH, FLANK OR FREEZE THEIR ARMOUR',
  5:'LINK [R] SPIKES TO A [G] LURE',
  6:'IGNITE TAR SLICKS WITH DRAGONFIRE',
  7:'SHOOT THE BRASS BELL TO PUSH THE PACK BACK',
  8:'FUSES CAN TAKE OUT A WHOLE PACK',
  9:'SHOOT THE BLUE BELL OR JUMP THE RING'
}
function hordeDisplay(p,vp,cam,fov,W,H,cue){
 const h=state.horde,X=W/2,Y=H/2,ice='#87fff4',warn='#ff815d'
 const foes=state.grunts.filter(a=>a.hp),remaining=foes.length+h.left+h.rifts.length
 const boss=foes.find(a=>a.kind==='keeper')
 const title=h.break?'WAVE '+h.wave+' CLEAR':'WAVE '+h.wave+' / 9'
 rect(X-155,17,310,58,dark)
 txt(title,X-139,41,24,h.break?ice:cream,'left','impact')
 txt(h.break?(h.lift?'LIFT IN ':'NEXT IN ')+Math.ceil(h.break):remaining+' LEFT',X+139,41,17,h.break?cream:gold,'right')
 for(let i=0;i<9;i++){
   const x=X-139+30*i+6*Math.floor(i/3)
   rect(x,60,26,5,i<h.cleared?ice:i<h.wave?gold:'#465264')
 }
 if(h.break){
   rect(X-155,75,310,27,'#09131cdd')
   if(h.lift){
     const team=roster()
     txt((p.boarded?'WARD READY':'BOARD FOR A WARD')+'   /   '+team.filter(a=>a.boarded).length+' OF '+team.length+' ABOARD',X,88,12,ice)
   }else if(h.break>5.5)txt('REARMED   /   +35 HP   /   TRAPS RESET',X,88,12,ice)
   else hint(hordeTips[h.wave+1],X,88,12,cream)
 }
 if(boss){
   rect(X-155,75,310,33,dark)
   txt('BELLKEEPER',X-139,87,13,gold,'left')
   txt(boss.hp+' HP',X+139,87,12,cream,'right')
   rect(X-139,98,278,5,'#563b35');rect(X-139,98,278*boss.hp/boss.maxHp,5,'#ff5a40')
   if(boss.slam<Sim.horde.counterTime){
     const ready=state.bell<=0
     rect(X-155,109,310,32,dark)
     txt(ready?'SHOOT THE BELL TO INTERRUPT':'SHOCKWAVE   /   GET READY TO JUMP',X,123,14,gold)
     rect(X-155,138,310*boss.slam/Sim.horde.counterTime,3,warn)
   }
 }
 const nearPulse=h.pulses.some(b=>{
   const d=hypot(p.x-b.x,p.z-b.z)
   return d<21&&d>b.r&&d-b.r<4.6&&abs(p.y-b.y)<.8
 })
 if(nearPulse)hint('[SPACE] JUMP',X,Y-89,18,gold)
 let y=showStats?132:34
 txt(Arena.at(state.map).name.toUpperCase()+'   /   '+state.round+' OF 3',31,y,14,cream,'left')
 y+=26
 for(const a of roster()){
   if(a.id===me)continue
   const c=a.hp?ice:a.down?warn:'#98a5af'
   rect(30,y-12,181,25,dark);rect(30,y-12,3,25,teams[a.id])
   txt(humanName(a.id),39,y,12,cream,'left')
   txt(a.hp?a.hp+' HP':a.down?'↓ '+Math.ceil(a.down)+'s':'NEXT WAVE',203,y,12,c,'right')
   if(a.hp)rect(33,y+11,178*a.hp/100,2,c)
   y+=30
 }
 if(p.hp){
   const top=panelTop(H)-50
   rect(W-322,top-13,150,26,cue?.danger?'#4f1517f0':dark)
   if(cue){
     txt(cue.label+'  '+cue.life.toFixed(1)+'s',W-314,top,12,cue.danger?warn:ice,'left')
     rect(W-322,top+10,150*cue.life/Sim.horde.fuseTime,3,cue.danger?warn:ice)
   }else{
     hint('[G] FROST LURE'+(p.lure?' '+Math.ceil(p.lure)+'s':''),W-314,top,11,p.lure?'#c2cbce':ice,'left')
     rect(W-322,top+11,150*(1-p.lure/(p.trapper?8:Sim.horde.lureTime)),2,ice)
   }
   if(p.reload>0){
     txt('RELOADING',X,Y+43,12,cream)
     rect(X-46,Y+55,92,3,dark);rect(X-46,Y+55,92*(1-p.reload/Sim.horde.reloadTime),3,gold)
   }
 }else{
   const label=p.down?'DOWN   /   '+Math.ceil(p.down)+'s TO REVIVE':p.waiting?'JOINING NEXT WAVE':'BACK NEXT WAVE'
   rect(X-165,H-111,330,64,dark)
   txt(label,X,H-89,20,p.down?warn:gold,'center','impact')
   txt('WATCHING  '+humanName(vp.id),X,H-64,13,cream)
   if(p.rescue)rect(X-165,H-51,330*p.rescue/Sim.horde.reviveTime,4,ice)
 }
 // Show a bearing when a squad call or lift leaves the field of view.
 const axes=[[1,0,0],[0,1,0],[0,0,1]].map(v=>Graphics.rotate(v,cam.yaw,-cam.pitch,cam.roll))
 const labels=[]
 const clear=(x,y,half)=>!labels.some(b=>abs(x-b.x)<half+b.half+4&&abs(y-b.y)<56)
 function beacon(a,rise,label,c,who){
   const d=[a.x-cam.x,a.y+rise-cam.y,a.z-cam.z]
   const [dx,dy,z]=axes.map(v=>v[0]*d[0]+v[1]*d[1]+v[2]*d[2])
   const k=H*.5/Math.tan(fov*PI/360)/max(.1,z),angle=Math.atan2(dx,z)
   const front=z>.25&&abs(dx*k)<X-115&&abs(dy*k)<Y-69
   const x=front?X+dx*k:X+sin(angle)*min(315,X*.58)
   const name=label.toUpperCase()+'  /  '+Math.round(hypot(...d))+'m'
   const half=min(112,max(59,name.length*3.96+10))
   const low=boss?174:134,high=H-125
   const y0=clamp(front?Y-dy*k-37:Y-cos(angle)*min(218,Y*.51),low,high)
   // Give nearby calls separate rows and keep the switch prompt behind them.
   let y=y0
   for(let i=1;i<=6&&!clear(x,y,half);i++)y=clamp(y0+(i%2?-1:1)*Math.ceil(i/2)*59,low,high)
   labels.push({x,y,half})
   rect(x-half,y-14,2*half,26,dark);rect(x-half,y-14,3,26,c)
   txt(name,x,y,12,who==null||label==='Shatter'?ice:cream)
   if(who!=null){
     rect(x-half,y-29,2*half,15,dark);rect(x-half,y-29,3,15,c)
     txt(humanName(who),x,y-21,10,cream)
   }
   ctx.save();ctx.translate(x,y+20);ctx.rotate(front?PI:angle)
   ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(-7,3);ctx.lineTo(0,-7);ctx.lineTo(7,3);ctx.fill();ctx.restore()
 }
 if(h.lift&&!p.boarded)beacon(h.lift,2.65,Arena.at(Arena.hordeRoute[state.round]).name,ice)
 for(const a of h.calls){
   const foe=a.serial&&foes.find(g=>g.serial===a.serial)
   if(a.serial&&!foe)continue
   beacon(foe||a,foe?1.67*foe.scale:.28,callName(a,foe),teams[a.id],a.id)
 }
 const b=h.machine
 if(b&&!h.break){
   const name=b.kind==='crusher'?'CRUSHER':'STEAM VALVE'
   if((b.wind||b.active)&&abs(vp.x-b.x)<b.w+.35&&abs(vp.z-b.z)<b.d+.35&&abs(vp.y-b.y)<2.8){
     txt(name+'   /   MOVE!',X,Y-79,18,warn)
   }else if(!b.wind&&!b.active&&!h.calls.some(a=>a.kind===b.kind)){
     const a=b.target,d=[a.x-cam.x,a.y-cam.y,a.z-cam.z]
     const [dx,dy,z]=axes.map(v=>v[0]*d[0]+v[1]*d[1]+v[2]*d[2])
     const k=H*.5/Math.tan(fov*PI/360)/max(.1,z),x=X+dx*k,y=Y-dy*k+.66*k+10
     if(z>1.25&&z<16&&y>103&&y<H-100&&hypot(dx,dy)<z*.29&&clear(x,y,85)&&Sim.visible(cam,a)){
       const label=b.cd?name+'   '+Math.ceil(b.cd)+'s':'SHOOT   /   '+name
       rect(x-85,y-10,170,21,dark)
       txt(label,x,y,12,b.cd?cream:gold)
     }
   }
 }
 function marker(a,ally){
   const d=[a.x-cam.x,a.y+(a.down?1.43:ally?2.16:1.67*a.scale)-cam.y,a.z-cam.z]
   const [dx,dy,z]=axes.map(v=>v[0]*d[0]+v[1]*d[1]+v[2]*d[2])
   const k=H*.5/Math.tan(fov*PI/360)/max(.1,z)
   let x=X+k*dx,y=Y-k*dy
   const close=hypot(...d),marked=!ally&&h.calls.some(t=>t.serial===a.serial),last=!ally&&!marked&&remaining<=2
   const seen=z>.25&&x>50&&x<W-50&&y>90&&y<H-104&&Sim.visible(cam,{x:a.x,y:a.y+(a.down?.6:a.eye),z:a.z})
   const c=ally?(a.down?'#7cffac':ice):a.frost?ice:Sim.horde.types[a.kind].color
   if(!seen){
     if(!a.down&&!last)return
     const angle=Math.atan2(dx,z)
     x=X+sin(angle)*min(345,X*.63);y=Y-cos(angle)*min(207,Y*.55)
     ctx.save();ctx.translate(x,y);ctx.rotate(angle)
     ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(-7,0);ctx.lineTo(0,-10);ctx.lineTo(7,0);ctx.fill();ctx.restore()
     txt((a.down?'+ ':'')+Math.round(close)+'m',x,y+15,12,c)
     return
   }
   if(ally){
     const label=(a.down?'+ ':'')+humanName(a.id)
     txt(label,x,y,13,c)
     rect(x-29,y+10,58,3,dark)
     rect(x-29,y+10,58*(a.down?a.down/18:a.hp/100),3,c)
     return
   }
   if(a.hp<a.maxHp||a.frost||a.kind==='bastion'||a.kind==='fuse'){
     rect(x-23,y,46,4,dark);rect(x-23,y,46*a.hp/a.maxHp,3,c)
   }
   const label=a.frost?'SHATTER':a.kind==='fuse'&&a.wind?'RUN!':
     a.kind==='bastion'||a.kind==='fuse'||a.kind==='imp'&&a.wind?Sim.horde.types[a.kind].name.toUpperCase():''
   if(label&&(!marked||a.wind)&&(close<15||a.wind))txt(label,x,y-10,11,c)
 }
 for(const a of roster())if(a!==vp&&(a.hp||a.down))marker(a,true)
 for(const a of foes)marker(a,false)
 if(crossfire?.until>clock){
   rect(X-135,Y-63,270,25,'#380e11ed')
   rect(X-135,Y-63,3,25,warn)
   txt(crossfire.label,X,Y-52,13,'#ffac83')
 }
}

function hordeResult(W,H,tab=false,side=false){
 const h=state.horde,win=state.outcome==='survived',rows=roster()
 // At the end the card grows to hold the Rematch, Lobby and Exit buttons.
 const over=!tab&&state.phase==='over',host=!net||state.host===me
 const height=226+rows.length*46+(over?36:0),cx=side?W*.76:W/2
 ctx.save();ctx.translate(cx,H/2)
 const fit=min(1,((side?W*.48:W)-24)/650,(H-28)/height)
 ctx.scale(fit,fit);ctx.translate(-325,-height/2)
 rect(0,0,650,height,'#08111bf5');rect(0,0,650,4,win?'#78ffbb':gold)
 txt('LAST BELL   /   '+Arena.at(state.map).name.toUpperCase(),26,30,14,gold,'left')
 txt(tab?'WAVE '+h.wave+' / 9':win?'HORDE DEFEATED':'SQUAD WIPED',26,72,39,cream,'left','impact')
 txt(h.cleared+' / 9 CLEARED',624,33,15,cream,'right')
 txt(h.kills+(h.kills===1?' KILL':' KILLS')+'   /   '+h.combos+(h.combos===1?' SHATTER':' SHATTERS'),624,73,13,'#81faee','right')
 for(const [text,x] of [['SQUAD',28],['KILLS',291],['SETUPS',401],['REVIVES',512],[tab?'PING':'DOWNS',620]])
   txt(text,x,121,13,'#b4becf',x===28?'left':'right')
 rows.forEach((a,i)=>{
   const y=156+i*46,ms=state.pings?.[a.id]
   rect(15,y-20,620,40,a.id===me?'#26384b':'#152231');rect(15,y-20,4,40,teams[a.id])
   portrait(a.id,25,y-17,34)
   txt(state.names?.[a.id]||humanName(a.id),66,y,16,cream,'left')
   const last=tab?(ms!=null?ms+' ms':net?'—':'LOCAL'):a.deaths
   for(const [v,x] of [[a.kills,291],[a.assists,401],[a.score,512],[last,620]])txt(v,x,y,16,x===512?'#89fddd':cream,'right')
 })
 if(over){
   if(!host)txt('THE HOST PICKS A REMATCH OR THE LOBBY',325,height-82,14,'#c3cfdc')
   if(clock-endTime>.9)matchSpot={x:cx*hudScale,y:(H/2+(height/2-45)*fit)*hudScale,s:hudScale*fit,host}
 }else if(tab)hint('FRIENDLY FIRE 35%     [T] MARK     [G] LURE     [R] SPIKES     HOLD [E] REVIVE',325,height-37,14,gold)
 ctx.restore()
}
