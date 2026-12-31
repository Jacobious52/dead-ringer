// The Codex: a menu journal of every weapon and piece of gear,
// with a tally of the kills this browser has landed with each weapon.
// Weapons are photographed with the game's own renderer.
const Codex=(()=>{
 // Each weapon lists its attack and, where it has one, its right click.
 // Groups and order come from Sim.weaponKinds, as in the Arsenal picker.
 const weapons=[
   ['sword','A three-cut combo.','Guard. Block as a swing lands to parry, then strike back.'],
   ['axe','Hold to chain a sweep, backhand and overhead chop.','Leap into a slam.'],
   ['rapier','Quick, narrow lunges.','Parry on contact, then thrust for a lethal riposte.'],
   ['flail','A spiked ball on a chain that hits hardest at full reach.','Guard.'],
   ['hammer','Slow, crushing swings that throw a shockwave past the head.','Guard.'],
   ['fish','Slap rivals off their feet and send them flying.','Guard.'],
   ['pan','Clobber anyone close.','Guard to bounce gunfire back. Time a parry to return more.'],
   ['trident','Skewer at full reach to drag a rival in.','Erupt a geyser.'],
   ['fan','Flick it open for a wide steel sweep.','Gust upward, then hold to glide down.'],
   ['drill','Rapid thrusts that bore through cover.','Rush forward, auger spinning.'],
   ['whip','Cracks hardest at the tip of its long reach.','Hook a rival or a wall.'],
   ['guitar','Chop to bank charge.','Play a ranged power chord.'],
   ['rings','A punch combo with a rising finisher.','Repel fighters and return missiles.'],
   ['pistol','A heavy revolver that rewards headshots.','Aim down the sights.'],
   ['shotgun','A wide spread of pellets. Fire at the floor in midair to blast yourself up.','Aim to tighten the spread.'],
   ['rocket','Rockets that splash on impact. A direct hit hurts most.','Aim down the sights.'],
   ['smg','Full auto up close. Tap the trigger to keep it accurate.','Aim down the sights.'],
   ['rifle','Three-round bursts. Land the whole burst to overload the target.','Aim down the sights.'],
   ['sniper','A bolt action. Huge hits, slow to cycle.','Scope in.'],
   ['elephant','One punishing round that pierces a whole line of targets.','Brace.'],
   ['minigun','Hold to spin up and shred.','Spin the barrels early.'],
   ['microwave','Cooks a target with heat.','Detonate the heat.'],
   ['mortar','Lobs a heavy arcing shell.','Airburst it after a short fuse.'],
   ['crossbow','Bolts stick to whatever they hit, then explode.','Aim down the sights.'],
   ['bass','A sonic cone that shatters frost, smashes cover and reflects missiles.','Bass jump.'],
   ['camera','Photograph a rival to mark their spot.','Rewind them to it.'],
   ['coin','Shoot a tossed coin to explode it. The farther it flew, the bigger the blast.','Toss a coin up to 18 m.'],
   ['balloon','Stick balloons on a rival to float them.','Pop them and slam the rival down.'],
   ['duo','Twin pistols that take turns.','Fan every round at once.'],
   ['prism','A beam that banks off walls and hits harder on the way back.','Split it five ways.'],
   ['gravity','Blast rivals away and slam them into walls.','Pull them in.'],
   ['tome','Fires wisps that seek out rivals.','Cast an ice nova.'],
   ['wand','Hexes rivals.','Turn enemy missiles into your own wisps.'],
   ['scroll','Trade places with whoever you hit.','Blink forward.'],
   ['staff','Freezes rivals solid.','Shatter the ice. A blade or bullet does too.'],
   ['storm','Lightning that chains through water and fields.','Pulse around you.'],
   ['orbit','Casts a zero-gravity field. Shoot against where you want to drift.','Cast it on yourself.'],
   ['chrono','Freezes missiles and fuses in mid air.','Cast it around you.'],
   ['pearl','Throw a heavy pearl.','Blink to it in flight.'],
   ['hive','Honey shots mark and slow a target.','Send bees after them.'],
   ['rod','Calls down a delayed lightning strike.','Strike around you.'],
   ['star','A throwing star that cuts on the way out and back. Catch it to keep the throw.','Recall it early.'],
   ['bomb','A bouncing bomb that bursts into bomblets.','Lob it short.'],
   ['shuriken','Hold to flick five stars a second. They fly straight and disappear on impact.'],
   ['claymore','Plants a mine where you aim. Once armed, anyone who walks up sets it off, you and teammates too.'],
   ['tnt','Sticks TNT where you aim and hands you the detonator. Fire again to blow it from anywhere.'],
   ['knife','Hold to wind up a throw, release to let fly.','Fan three blades.'],
   ['disc','A saw blade that banks off walls.','Throw a triple fan.'],
   ['flask','Shatters into a burning pool.','Toss it short.'],
   ['tar','Lays an oil slick. Shoot the slick to set it ablaze.'],
   ['spring','Places a spring that tosses players and low missiles.','Launch yourself.'],
   ['tow','Reels a rival in on a cable.','Grapple to a surface.'],
   ['blower','Blows rivals and rockets away.','Reverse it into a vacuum.'],
   ['bloom','One charge. After a wind-up, a strike no guard, armour or shield can stop.'],
   ['arcdriver','Each shot arcs lightning on to a nearby enemy.','Aim down the sights.'],
   ['trickshot','Shots ricochet off walls and hit harder after the bounce.','Aim down the sights.'],
   ['dracula','Hits drain life and reel the wounded in.','Aim down the sights.'],
   ['tripletap','Fires three shots in a fan.','Aim to focus them.'],
   ['coldfront','Freezes what it hits. Switch weapons to shatter the ice.','Aim to tighten the spread.'],
   ['piledriver','A single slug that pins a rival to the wall.','Aim down the sights.'],
   ['dragonfire','Sets targets and the floor alight.','Aim to tighten the spread.'],
   ['cyclone','Each blast leaves a vortex at your feet that drags rivals in.','Aim to tighten the spread.'],
   ['locust','Splits into three mini rockets.','Aim down the sights.'],
   ['bloodhound','A slow rocket that homes in hard.','Aim down the sights.'],
   ['limpet','Plants proximity mines.','Aim down the sights.'],
   ['blackhole','Leaves a black hole that traps survivors.','Aim down the sights.'],
   ['phasedagger','Quick, short stabs that each lunge forward.','Guard. Block as a swing lands to parry, then strike back.'],
   ['stormcaller','Throws lightning arcs. A full combo reaches further.','Guard. Block as a swing lands to parry, then strike back.'],
   ['souleater','Drains life, harder the lower your health.','Guard. Block as a swing lands to parry, then strike back.'],
   ['quakemaul','Sends waves along the ground. The third swing erupts.','Guard. Block as a swing lands to parry, then strike back.'],
   ['supernova','A blast in every direction that clears fields.','Pull them in.'],
   ['gossamer','Every push lays a frost trap.','Pull them in.'],
   ['nullfield','Every push leaves a vacuum that draws enemies in.','Pull them in.'],
   ['riftwalker','Blast rivals away.','Blink forward.'],
   ['rime','Freeze up to three in a line. A teammate who shatters your ice heals both of you.','Aim down the sights.'],
   ['knell','One sonic slug. Hit a target to blast nearby bodies. Shatter ice for extra damage.','Aim down the sights.']
 ]
 // Relics and gear list their controls as [key, what it does] rows.
 const relics={
   godhammer:[['LMB','Slam for an 11 m shockwave.'],['RMB','Hold under open sky to call lightning.']],
   eclipse:[['LMB','Throw to drag in enemies and bend rockets.'],['RMB','Detonate early.']],
   gorgon:[['LMB','Petrify foes who meet your gaze. Hit them within 2.8 seconds to shatter them.']]
 }
 // Gear uses its HUD tile glyph and colour from Wild.
 const gear=[
   ['arms','ARMS','Four Arms · General Kenobi','Hold fire to cycle through four independent magazines at 4× speed for nine seconds.'],
   ['plug','PLUG','Magic Plug','Saves you from one fall. Or crouch and jump to blast off.'],
   ['socks','SOCKS','Socks','Silent steps, longer slides and grip on ice, oil, jam and belts.'],
   ['jet','JET','Jetpack','',[['Space','Hold in the air to fly. Empty, it glides you down.']]],
   ['armor','ARMOUR','Armour','A steel vest that soaks up damage until it breaks.'],
   ['bubble','BUBBLE','Bubble','Blocks the next hit.'],
   ['recall','RECALL','Recall','On a lethal hit, brings you back to the pickup.'],
   ['shield','SHIELD','Shield','',[['R','Hold to block attacks from the front.']]],
   ['spikes','SPIKES','Spikes','',[['R','Tap to drop a spike trap.']]],
   ['boots','SPRINT','Sprint boots','Run faster.'],
   ['air','AIR','Double jump','',[['Space','Tap again in the air for a second jump.']]],
   ['grow','GIANT','Giant','Bigger, slower and much harder in melee for a while.'],
   ['shrink','MINI','Mini','Smaller and faster for a while.'],
   ['stealth','CLOAK','Cloak','Turns you invisible. Attacking breaks it.'],
   ['leash','LEASH','Leash','Your next hit reels the rival in.'],
   ['mirror','MIRROR','Mirror','Reflects the next projectile.'],
   ['ember','EMBER','Cinder boots','Fireproof, with a burst of speed in flames.'],
   ['dynamo','DYNAMO','Dynamo','Faster firing while airborne.']
 ]
 // The Arsenal picker's sections, with Horde's own guns before the gear.
 const groups=Sim.lootGroups(),filters=Sim.lootFilters()
 groups.splice(groups.findIndex(g=>g.filter==='gear'),0,{key:'horde',title:'Horde',filter:'horde'})
 filters.splice(filters.findIndex(([f])=>f==='gear'),0,['horde','Horde'])
 const order=k=>Sim.lootOrder().indexOf(k)
 const entries=[
   ...[...Object.entries(relics).map(([key,moves])=>({id:'r:'+key,kind:'relic',group:Sim.weaponKind(key),key,desc:'',
     moves,...Sim.relics[key],uses:Sim.stats[key].ammo})),
   ...weapons.map(([key,attack,special])=>
     ({id:'w:'+key,kind:'weapon',group:Sim.weaponKind(key)||'horde',key,desc:'',moves:[['LMB',attack],...special?[['RMB',special]]:[]],
       name:Models.names[key],color:Models.tones[key]}))].sort((a,b)=>order(a.key)-order(b.key)),
   ...gear.map(([key,glyph,name,desc,moves=[]])=>({id:'g:'+key,kind:'gear',group:Sim.gearKind(key),key,glyph,name,desc,moves,
     color:Wild.equipment[key]?.color||'#ffffff'})).sort((a,b)=>order(a.key)-order(b.key))
 ]
 const byId=new Map(entries.map(e=>[e.id,e]))
 // Kills are saved as {entry id: count}. Spin-offs of the classics were once
 // rolled modifiers saved as 'v:<modifier>', so carry those tallies over.
 const kills=(()=>{try{return JSON.parse(localStorage.getItem('dr.kills'))||{}}catch{return {}}})()
 for(const [w,v] of Object.entries(Sim.variants)){
   const old='v:'+v.style
   if(kills[old]){kills['w:'+w]=(kills['w:'+w]||0)+kills[old];delete kills[old]}
 }
 let changed=true
 // Called for each rival the local fighter kills in a match.
 function kill(weapon){
   const ids=['w:'+weapon,'r:'+weapon].filter(id=>byId.has(id))
   if(!ids.length)return
   for(const id of ids)kills[id]=(kills[id]||0)+1
   try{localStorage.setItem('dr.kills',JSON.stringify(kills))}catch{}
   changed=true
 }
 const killsOf=id=>kills[id]||0

 // Photography. Each weapon is drawn twice by the viewmodel pass, over black
 // and over white, so the difference gives exact coverage for the matte. One mesh is reused, and shots are kept for the session.
 const W=320,H=240,shots=new Map(),mesh=new Graphics.Mesh()
 // Relics get bigger cards, so they are shot at twice the size.
 const scale=e=>e.group==='relic'?2:1
 let scratch=null
 // Face the sun, as the menu fighter does, with the muzzle to the right.
 const SUN=2.2,FOV=24,DIST=2.4
 // Blades and discs lie flat in their models, so roll them to show the face.
 const flat=['sword','axe','rapier','knife','shuriken','star','fan','drill','trident','guitar','pan']
 function pose(g,e){
   if(e.kind==='relic')return Models.relicPose(g,e.key)
   const roll=flat.includes(Sim.base(e.key))?Math.PI/2:0
   g.group([0,0,0],Math.PI/2+.42,-.12,0,1,()=>g.group([0,0,0],0,0,roll,1,()=>Models.weapon(g,e.key)))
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
   const sx=(canvas.width-sw)/2,sy=(canvas.height-sh)/2,w=W*scale(e),h=H*scale(e)
   const view={x:0,y:0,z:0,yaw:SUN,pitch:0}
   scratch.width=w;scratch.height=h*2
   const c=scratch.getContext('2d',{willReadFrequently:true})
   for(const [i,backdrop] of [0,1].entries()){
     // A backdrop skips the sky and arena, leaving a flat colour behind the view pass.
     render({...view,backdrop},null,model,t,[],[0,0,0,0],FOV,FOV,view)
     c.drawImage(canvas,sx,sy,sw,sh,0,i*h,w,h)
   }
   const dark=c.getImageData(0,0,w,h),light=c.getImageData(0,h,w,h)
   const out=new ImageData(w,h),a=dark.data,b=light.data,o=out.data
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
 const plural=n=>n+(n===1?' kill':' kills')
 function text(e){
   // Rarity in its tier colour, then the item's themes, flavours first.
   const tier=Sim.rarities[Sim.rarityOf(e.key)],uses=e.uses&&e.uses+(e.uses===1?' use':' uses')
   const tags=Sim.themesOf(e.key).map(t=>Sim.themes[t]).sort((a,b)=>(a.kind>b.kind)-(a.kind<b.kind)).map(t=>t.name)
   const detail=[tier&&'<em style="color:'+tier.color+'">'+tier.name+'</em>',uses,...tags].filter(Boolean).join(' · ')
   const moves=e.moves.map(([key,what])=>'<dt><kbd>'+key+'</kbd></dt><dd>'+what+'</dd>').join('')
   return '<b>'+e.name+'</b>'+(detail?'<i>'+detail+'</i>':'')+(e.desc?'<p>'+e.desc+'</p>':'')+(moves?'<dl>'+moves+'</dl>':'')
 }
 function build(){
   if(built)return
   built=true
   const body=$('codexBody')
   $('codexFilter').replaceChildren(...[['all','All'],...filters].map(([value,title])=>{
     const b=document.createElement('button');b.value=value;b.textContent=title;return b
   }))
   for(const g of groups){
     const section=document.createElement('div'),head=document.createElement('h3'),grid=document.createElement('div')
     section.className='codexGroup';section.dataset.group=g.key;section.dataset.filter=g.filter
     head.className='micro';head.textContent=g.title
     grid.className='codexGrid'
     for(const e of entries.filter(e=>e.group===g.key)){
       const card=document.createElement('article'),art=document.createElement('canvas'),info=document.createElement('div')
       card.className='codexCard'+(g.key==='relic'?' relic':'')
       card.style.setProperty('--tone',e.color)
       card.style.setProperty('--rarity',Sim.rarities[Sim.rarityOf(e.key)].color)
       art.width=W*scale(e);art.height=H*scale(e)
       info.className='codexText';info.innerHTML=text(e)
       card.append(art,info)
       let tally=null
       if(e.kind!=='gear'){tally=document.createElement('span');tally.className='codexKills';card.append(tally)}
       grid.append(card)
       cards.set(e.id,{card,art,tally,painted:false})
     }
     section.append(head,grid)
     body.append(section)
   }
   for(const b of $('codexFilter').children)b.onclick=()=>{filter=b.value;refresh()}
 }
 function paint(e,view){
   const c=view.art.getContext('2d')
   c.clearRect(0,0,view.art.width,view.art.height)
   if(e.kind==='gear'){
     const glyph=Wild.statusIcons[e.glyph],size=150,x=(W-size)/2,y=(H-size)/2
     c.save()
     c.fillStyle=e.color+'26';c.strokeStyle=e.color+'80';c.lineWidth=3
     c.beginPath();c.roundRect(x,y,size,size,14);c.fill();c.stroke()
     if(glyph){
       c.translate(W/2,H/2);c.scale(5.4,5.4)
       c.lineCap=c.lineJoin='round';c.lineWidth=2;c.strokeStyle=e.color
       c.shadowColor=e.color;c.shadowBlur=8
       c.stroke(glyph)
     }
     c.restore()
     return true
   }
   const shot=shots.get(e.id)
   if(!shot)return false
   c.putImageData(shot,0,0)
   return true
 }
 function refresh(){
   if(!built)return
   for(const b of $('codexFilter').children)b.classList.toggle('active',b.value===filter)
   for(const section of $('codexBody').children)section.hidden=filter!=='all'&&section.dataset.filter!==filter
   let total=0
   for(const e of entries){
     const view=cards.get(e.id)
     if(!view.painted)view.painted=paint(e,view)
     if(view.tally){
       const n=killsOf(e.id)
       view.tally.textContent=plural(n);view.tally.classList.toggle('none',!n)
       total+=n
     }
   }
   $('codexCount').textContent=plural(total)
   changed=false
 }
 function open(){
   build()
   $('codex').hidden=false
   refresh()
   $('codexBody').scrollTop=0
 }
 function close(){
   if(built)$('codex').hidden=true
 }
 // While open, photograph up to two missing weapons per menu frame. The
 // menu repaints its backdrop straight after, before the frame is shown.
 function photograph(render,canvas,t){
   if(!isOpen()||!canvas.width)return
   scratch??=document.createElement('canvas')
   if(changed)refresh()
   let taken=0
   // The tab on show first, then everything else.
   const shown=new Set(groups.filter(g=>g.filter===filter).map(g=>g.key))
   const order=filter==='all'?entries:[...entries.filter(e=>shown.has(e.group)),...entries]
   for(const e of order){
     if(taken>=2)break
     if(e.kind==='gear'||shots.has(e.id))continue
     const shot=capture(render,canvas,e,t)
     shots.set(e.id,shot||new ImageData(W*scale(e),H*scale(e)))
     taken++
   }
   if(taken)refresh()
 }
 return {entries,groups,kill,killsOf,open,close,isOpen,photograph}
})()
