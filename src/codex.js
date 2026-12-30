// The Codex: a menu journal of every weapon, variant and piece of gear.
// Entries stay hidden as a black silhouette until this browser has carried
// one in a match. Weapons are photographed with the game's own renderer.
const Codex=(()=>{
 // Grouped as the Arsenal setting splits the deck. Tools are everything the
 // melee, guns and magic decks leave out.
 const weapons={
   melee:[
     ['sword','A three-cut sword combo. Guard as a swing lands to parry, then strike back.'],
     ['axe','Hold attack to chain a sweep, backhand and overhead chop. Right click leaps into a slam.'],
     ['rapier','Quick, narrow lunges. Parry on contact, then thrust for a lethal riposte.'],
     ['flail','A spiked ball on a chain that hits hardest at full reach. Right click guards.'],
     ['hammer','Slow, crushing swings that throw a shockwave past the head. Right click guards.'],
     ['fish','Slap rivals off their feet and send them flying. Right click guards.'],
     ['pan','Clobber anyone close. Guard to bounce gunfire back, or time a parry to return more.'],
     ['trident','Skewer at full reach to drag a rival in. Right click erupts a geyser.'],
     ['fan','Flick it open for a wide steel sweep. Right click gusts you upward, then hold to glide down.'],
     ['drill','Rapid thrusts that bore through cover. Right click rushes forward, auger spinning.'],
     ['whip','Cracks hardest at the tip of its long reach. Right click hooks a rival or a wall.'],
     ['guitar','Chop with it to bank charge, then right click to play a ranged power chord.'],
     ['rings','A punch combo with a rising finisher. Right click repels fighters and returns missiles.']
   ],
   guns:[
     ['pistol','A heavy revolver that rewards headshots. Aim down the sights for precision.'],
     ['shotgun','A wide spread of pellets. Fire at the floor in midair to blast yourself up.'],
     ['rocket','Rockets that splash on impact. A direct hit hurts most.'],
     ['smg','Full auto up close. Tap the trigger to keep it accurate.'],
     ['rifle','Three-round bursts. Land the whole burst to overload the target.'],
     ['sniper','A scoped bolt action. Huge hits, slow to cycle.'],
     ['elephant','One punishing round that pierces a whole line of targets. Right click braces.'],
     ['minigun','Hold to spin up and shred. Right click spins the barrels early.'],
     ['microwave','Cooks a target with heat. Right click detonates it.'],
     ['mortar','Lobs a heavy arcing shell. Right click airbursts it after a short fuse.'],
     ['crossbow','Bolts stick to whatever they hit, then explode. Right click aims.'],
     ['bass','A sonic cone that shatters frost, smashes cover and reflects missiles. Right click bass jumps.'],
     ['camera','Photograph a rival to mark their spot. Right click rewinds them to it.'],
     ['coin','Right click tosses a coin up to 18 m. Shoot it to explode it. The farther it flies, the bigger the blast.'],
     ['balloon','Stick balloons on a rival to float them. Right click pops them and slams them down.'],
     ['duo','Twin pistols that take turns. Right click fans every round at once.'],
     ['prism','A beam that banks off walls and hits harder on the way back. Right click splits it five ways.']
   ],
   magic:[
     ['gravity','Blast rivals away and slam them into walls. Right click pulls them in.'],
     ['tome','Fires wisps that seek out rivals. Right click casts an ice nova.'],
     ['wand','Hexes rivals. Right click turns enemy missiles into your own wisps.'],
     ['scroll','Trade places with whoever you hit. Right click blinks you forward.'],
     ['staff','Freezes rivals solid. A blade or bullet then shatters the ice.'],
     ['storm','Lightning that chains through water and fields. Right click pulses around you.'],
     ['orbit','Casts a zero-gravity field. Shoot against where you want to drift. Right click casts it on you.'],
     ['chrono','Freezes missiles and fuses in mid air. Right click casts around you.'],
     ['pearl','Throw a heavy pearl. Right click blinks you to it in flight.'],
     ['hive','Honey shots mark and slow a target. Right click sends bees after them.'],
     ['rod','Calls down a delayed lightning strike. Right click strikes around you.'],
     ['star','A throwing star that cuts on the way out and on the way back. Catch it to keep the throw.'],
     ['bloom','One charge. After a wind-up, a strike no guard, armour or shield can stop.']
   ],
   tools:[
     ['bomb','A bouncing bomb that bursts into bomblets. Right click lobs it short.'],
     ['shuriken','Hold fire to flick five stars a second. They fly straight and disappear on impact.'],
     ['knife','Hold to wind up a throw and release to let fly. Right click fans three blades.'],
     ['disc','A saw blade that banks off walls. Right click throws a triple fan.'],
     ['flask','Shatters into a burning pool. Right click tosses it short.'],
     ['tar','Lays an oil slick. Shoot the slick to set it ablaze.'],
     ['spring','Places a spring that tosses players and low missiles. Right click launches you.'],
     ['tow','Reels a rival in on a cable. Right click grapples you to a surface.'],
     ['blower','Blows rivals and rockets away. Right click reverses it into a vacuum.']
   ]
 }
 // Variants are rolled onto the five classics. Names come from Sim.modInfo.
 const variants=[
   ['rime','pistol','Horde · Freeze up to three in a line. A teammate who shatters your ice heals both of you.'],
   ['knell','shotgun','Horde · One sonic slug. Hit a target to blast nearby bodies. Shatter ice for extra damage.'],
   ['arc','pistol','Each shot arcs lightning on to a nearby enemy.'],
   ['bank','pistol','Shots ricochet off walls.'],
   ['leech','pistol','Hits drain life and reel the wounded in.'],
   ['fan','pistol','Fires three shots in a fan. Aim to focus them.'],
   ['frost','shotgun','Freezes what it hits. Switch weapons to shatter the ice.'],
   ['slug','shotgun','A single slug that pins a rival to the wall.'],
   ['dragon','shotgun','Sets targets and the floor alight.'],
   ['cyclone','shotgun','Each blast spins up a vortex that drags rivals in.'],
   ['swarm','rocket','Splits into three mini rockets.'],
   ['seeker','rocket','A slow rocket that homes in hard.'],
   ['mine','rocket','Plants proximity mines.'],
   ['vortex','rocket','Leaves a black hole that traps survivors.'],
   ['blink','sword','Quick, short stabs that each lunge forward.'],
   ['storm','sword','Throws lightning arcs. A full combo reaches further.'],
   ['blood','sword','Drains life, harder the lower your health.'],
   ['quake','sword','Sends waves along the ground. The third swing erupts.'],
   ['nova','gravity','A blast in every direction that clears fields.'],
   ['web','gravity','Every push lays a frost trap.'],
   ['void','gravity','Every push leaves a vacuum that draws enemies in.'],
   ['warp','gravity','Pull to blink forward.']
 ]
 // Gear uses its HUD tile glyph and colour from Wild.
 const relics={
   godhammer:'Hold [RMB] under open sky to call lightning. Slam with [LMB] for an 11 m shockwave.',
   eclipse:'Throw with [LMB] to drag in enemies and bend rockets. Detonate early with [RMB].',
   gorgon:'Use [LMB] to petrify foes who meet your gaze. Hit them within 2.8 seconds to shatter them.'
 }
 const gear=[
   ['arms','ARMS','Four Arms · General Kenobi','Hold fire to cycle through four independent magazines at 4× speed for nine seconds.'],
   ['plug','PLUG','Magic Plug','Saves you from one fall. Or crouch and jump to blast off.'],
   ['socks','SOCKS','Socks','Silent steps, longer slides and grip on ice, oil, jam and belts.'],
   ['jet','JET','Jetpack','Hold [Space] in the air to fly. Empty, it glides you down.'],
   ['armor','ARMOUR','Armour','A steel vest that soaks up damage until it breaks.'],
   ['bubble','BUBBLE','Bubble','Blocks the next hit.'],
   ['recall','RECALL','Recall','On a lethal hit, brings you back to the pickup.'],
   ['shield','SHIELD','Shield','Hold [R] to block attacks from the front.'],
   ['spikes','SPIKES','Spikes','Tap [R] to drop a spike trap.'],
   ['boots','SPRINT','Sprint boots','Run faster.'],
   ['air','AIR','Double jump','Tap [Space] again in the air for a second jump.'],
   ['grow','GIANT','Giant','Bigger, slower and much harder in melee for a while.'],
   ['shrink','MINI','Mini','Smaller and faster for a while.'],
   ['stealth','CLOAK','Cloak','Turns you invisible. Attacking breaks it.'],
   ['leash','LEASH','Leash','Your next hit reels the rival in.'],
   ['mirror','MIRROR','Mirror','Reflects the next projectile.'],
   ['ember','EMBER','Cinder boots','Fireproof, with a burst of speed in flames.'],
   ['dynamo','DYNAMO','Dynamo','Faster firing while airborne.']
 ]
 const groups=[
   {key:'melee',title:'Melee'},{key:'guns',title:'Guns'},{key:'magic',title:'Magic'},
   {key:'tools',title:'Tools & throwables'},{key:'variants',title:'Variants'},{key:'gear',title:'Gear'}
 ]
 const entries=[
   ...Object.entries(weapons).flatMap(([group,list])=>list.map(([key,desc])=>
     ({id:'w:'+key,kind:'weapon',group,key,desc,name:Models.names[key],color:Models.tones[key]}))),
   ...variants.map(([mod,key,desc])=>({id:'v:'+mod,kind:'weapon',group:'variants',key,mod,desc,
     name:Sim.modInfo[mod].name,base:Models.names[key],color:Sim.modInfo[mod].color})),
   ...Object.entries(relics).map(([key,desc])=>({id:'r:'+key,kind:'relic',group:'gear',key,desc,...Sim.relics[key]})),
   ...gear.map(([key,glyph,name,desc])=>({id:'g:'+key,kind:'gear',group:'gear',key,glyph,name,desc,color:Wild.equipment[key]?.color||'#ffffff'}))
 ]
 const byId=new Map(entries.map(e=>[e.id,e]))
 // Saved as a list of entry ids. `seen` marks what the Codex has shown, so
 // fresh finds carry a NEW tag until the player has looked.
 const read=key=>{try{return new Set(JSON.parse(localStorage.getItem(key))||[])}catch{return new Set()}}
 const write=(key,set)=>{try{localStorage.setItem(key,JSON.stringify([...set]))}catch{}}
 const found=read('dr.codex'),seen=read('dr.codexSeen')
 let changed=true
 function unlock(id){
   if(found.has(id)||!byId.has(id))return
   found.add(id);write('dr.codex',found);changed=true
 }
 // Called each frame with the local fighter. Anything carried counts,
 // whether it came from a pad, a dropped weapon or a draft perk.
 function observe(p){
   if(!p||p.grunt||!p.hp)return
   if(p.weapon&&p.weapon!=='fists')unlock('w:'+p.weapon)
   if(p.mod)unlock('v:'+p.mod)
   if(p.relic)unlock('r:'+p.relic.type)
   for(const [key] of gear)if(key==='armor'?p.armor>0:p[key])unlock('g:'+key)
   if(p.tether)unlock('g:leash')
 }
 const count=list=>list.filter(e=>found.has(e.id)).length
 function fresh(){return entries.filter(e=>found.has(e.id)&&!seen.has(e.id)).length}

 // Photography. Each weapon is drawn twice by the viewmodel pass, over black
 // and over white, so the difference gives exact coverage for the matte and
 // the silhouette. One mesh is reused, and shots are kept for the session.
 const W=320,H=240,shots=new Map(),mesh=new Graphics.Mesh()
 let scratch=null
 // Face the sun, as the menu fighter does, with the muzzle to the right.
 const SUN=2.2,FOV=24,DIST=2.4
 // Blades and discs lie flat in their models, so roll them to show the face.
 const flat=['sword','axe','rapier','knife','shuriken','star','fan','drill','trident','guitar','pan']
 function pose(g,e){
   if(e.kind==='relic'){
     const hammer=e.key==='godhammer'
     return g.group([0,0,0],hammer?.46:.28,hammer?-1.29:-.13,hammer?-.33:.12,1,
       ()=>Models.relicMesh(g,e.key,.8,{charged:hammer}))
   }
   const roll=flat.includes(e.key)?Math.PI/2:0
   g.group([0,0,0],Math.PI/2+.42,-.12,0,1,()=>g.group([0,0,0],0,0,roll,1,()=>Models.weapon(g,e.key,e.mod)))
 }
 // `crop` is the share of the frame's height the thumbnail keeps.
 function frame(e,crop){
   mesh.reset();pose(mesh,e)
   const d=mesh.packed()
   let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
   for(let i=0;i<d.length;i+=10){
     const x=d[i],y=d[i+1],z=d[i+2]
     if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z
   }
   if(!(x1>x0))return null
   const half=DIST*Math.tan(FOV*Math.PI/360)*crop
   let k=.74*Math.min(2*half*W/H/(x1-x0),2*half/(y1-y0))
   // Perspective enlarges the near half of a deep model, so pull it back in.
   k*=DIST/(DIST+(z1-z0)*k/2)
   const at=[-(x0+x1)/2*k,-(y0+y1)/2*k,DIST-(z0+z1)/2*k]
   mesh.reset()
   mesh.group([0,0,0],SUN,0,0,1,()=>mesh.group(at,0,0,0,k,()=>pose(mesh,e)))
   return mesh
 }
 function capture(render,canvas,e,t){
   // Crop the middle of the full-height frame at the thumbnail's aspect.
   let sw=canvas.width,sh=canvas.height
   if(sw/sh>W/H)sw=sh*W/H;else sh=sw*H/W
   const model=frame(e,sh/canvas.height)
   if(!model)return null
   const sx=(canvas.width-sw)/2,sy=(canvas.height-sh)/2
   const view={x:0,y:0,z:0,yaw:SUN,pitch:0}
   scratch.width=W;scratch.height=H*2
   const c=scratch.getContext('2d',{willReadFrequently:true})
   for(const [i,backdrop] of [0,1].entries()){
     // A backdrop skips the sky and arena, leaving a flat colour behind the view pass.
     render({...view,backdrop},null,model,t,[],[0,0,0,0],FOV,FOV,undefined,view)
     c.drawImage(canvas,sx,sy,sw,sh,0,i*H,W,H)
   }
   const dark=c.getImageData(0,0,W,H),light=c.getImageData(0,H,W,H)
   const out=new ImageData(W,H),a=dark.data,b=light.data,o=out.data
   for(let i=0;i<a.length;i+=4){
     const alpha=1-((b[i]-a[i])+(b[i+1]-a[i+1])+(b[i+2]-a[i+2]))/765
     if(alpha<.02)continue
     o[i]=a[i]/alpha;o[i+1]=a[i+1]/alpha;o[i+2]=a[i+2]/alpha;o[i+3]=alpha*255
   }
   return out
 }

 // Interface.
 const $=id=>document.getElementById(id)
 let built=false,filter='all',cards=new Map()
 const isOpen=()=>built&&!$('codex').hidden
 function keycaps(text){return text.replace(/\[([^\]]+)\]/g,'<kbd>$1</kbd>')}
 function build(){
   if(built)return
   built=true
   const body=$('codexBody')
   for(const g of groups){
     const section=document.createElement('div'),head=document.createElement('h3'),grid=document.createElement('div')
     section.className='codexGroup';section.dataset.group=g.key
     head.className='micro';head.innerHTML=g.title+' <span></span>'
     grid.className='codexGrid'
     for(const e of entries.filter(e=>e.group===g.key)){
       const card=document.createElement('article'),art=document.createElement('canvas'),text=document.createElement('div')
       card.className='codexCard'+(e.kind==='gear'?' gearCard':'')
       art.width=W;art.height=H
       text.className='codexText'
       card.append(art,text)
       grid.append(card)
       cards.set(e.id,{card,art,text,state:null})
     }
     section.append(head,grid)
     body.append(section)
   }
   for(const b of $('codexFilter').children)b.onclick=()=>{filter=b.value;refresh()}
 }
 // Silhouettes keep only coverage, so a locked entry shows its outline
 // but none of its colour.
 function paint(e,view){
   const c=view.art.getContext('2d'),known=found.has(e.id)
   c.clearRect(0,0,W,H)
   if(e.kind==='gear'){
     const glyph=Wild.statusIcons[e.glyph],size=150,x=(W-size)/2,y=(H-size)/2
     c.save()
     c.fillStyle=known?e.color+'26':'#0003';c.strokeStyle=known?e.color+'80':'#ffffff1a';c.lineWidth=3
     c.beginPath();c.roundRect(x,y,size,size,14);c.fill();c.stroke()
     if(glyph){
       c.translate(W/2,H/2);c.scale(5.4,5.4)
       c.lineCap=c.lineJoin='round';c.lineWidth=known?2:3.2;c.strokeStyle=known?e.color:'#04060a'
       if(known){c.shadowColor=e.color;c.shadowBlur=8}
       c.stroke(glyph)
     }
     c.restore()
     return true
   }
   const shot=shots.get(e.id)
   if(!shot)return false
   if(known)c.putImageData(shot,0,0)
   else{
     const black=new ImageData(W,H),s=shot.data,o=black.data
     for(let i=3;i<s.length;i+=4){o[i-3]=4;o[i-2]=6;o[i-1]=10;o[i]=s[i]}
     const tmp=new OffscreenCanvas(W,H);tmp.getContext('2d').putImageData(black,0,0)
     c.save();c.shadowColor='#9fc4ff55';c.shadowBlur=10;c.drawImage(tmp,0,0);c.restore()
   }
   return true
 }
 function refresh(){
   if(!built)return
   const shown=e=>filter==='all'||e.group===filter
   for(const b of $('codexFilter').children)b.classList.toggle('active',b.value===filter)
   for(const section of $('codexBody').children){
     const list=entries.filter(e=>e.group===section.dataset.group)
     section.hidden=!list.some(shown)
     section.querySelector('h3 span').textContent=count(list)+' / '+list.length
   }
   for(const e of entries){
     const view=cards.get(e.id),known=found.has(e.id),fresh=known&&!seen.has(e.id)
     const state=(known?'k':'l')+(fresh?'n':'')+(e.kind==='gear'||shots.has(e.id)?'s':'')
     if(view.state===state)continue
     view.card.classList.toggle('locked',!known)
     view.card.classList.toggle('fresh',fresh)
     view.card.style.setProperty('--tone',known?e.color:'#5d6878')
     const detail=e.base?e.base+' variant':e.kind==='relic'?'Legendary · '+e.uses+(e.uses===1?' use':' uses')+'<br>[V]&nbsp;stow':''
     view.text.innerHTML=known
       ?'<b>'+e.name+'</b>'+(detail?'<i>'+keycaps(detail)+'</i>':'')+'<p>'+keycaps(e.desc)+'</p>'
       :'<b>???</b>'+(e.base?'<i>??? variant</i>':'')+'<p>???</p>'
     if(paint(e,view))view.state=state
   }
   $('codexCount').textContent=count(entries)+' / '+entries.length+' found'
   changed=false
 }
 function badge(){
   const n=fresh()
   const el=$('codexNew')
   el.textContent=n?n+' new':'';el.hidden=!n
 }
 function open(){
   build();changed=true
   $('codex').hidden=false
   refresh()
   $('codexBody').scrollTop=0
 }
 function close(){
   if(!built)return
   $('codex').hidden=true
   for(const id of found)seen.add(id)
   write('dr.codexSeen',seen)
   for(const view of cards.values())view.state=null
   badge()
 }
 // While open, photograph up to two missing weapons per menu frame. The
 // menu repaints its backdrop straight after, before the frame is shown.
 function photograph(render,canvas,t){
   if(!isOpen()||!canvas.width)return
   scratch??=document.createElement('canvas')
   if(changed)refresh()
   let taken=0
   // The tab on show first, then everything else.
   const order=filter==='all'?entries:[...entries.filter(e=>e.group===filter),...entries]
   for(const e of order){
     if(taken>=2)break
     if(e.kind==='gear'||shots.has(e.id))continue
     const shot=capture(render,canvas,e,t)
     shots.set(e.id,shot||new ImageData(W,H))
     taken++
   }
   if(taken)refresh()
 }
 return {entries,groups,found,observe,open,close,isOpen,photograph,badge,unlock}
})()
