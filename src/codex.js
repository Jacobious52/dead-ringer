// The Codex: a menu journal of every weapon and piece of gear,
// with a tally of the kills this browser has landed with each weapon.
// Weapons are photographed with the game's own renderer.
const Codex=(()=>{
 // Every entry comes from Sim.catalog, in the Arsenal picker's order: its
 // name, colour, Codex lines and, for gear, its HUD icon. Weapons list their
 // attack and right click, relics and gear their own [key, what it does] rows.
 const groups=Sim.lootGroups(),filters=Sim.lootFilters()
 const entries=Sim.lootOrder().map(key=>{
   const c=Sim.catalog[key],kind=Sim.gearKind(key)?'gear':Object.hasOwn(Sim.relics,key)?'relic':'weapon'
   const moves=c.moves||(c.attack?[['LMB',c.attack],...c.special?[['RMB',c.special]]:[]]:[])
   return {id:kind[0]+':'+key,kind,group:Sim.gearKind(key)||Sim.weaponKind(key),key,name:c.name,color:c.tone,desc:c.desc||'',moves,
     ...kind==='gear'?{glyph:c.glyph}:{},...kind==='relic'?{uses:Sim.stats[key].ammo}:{}}
 })
 const byId=new Map(entries.map(e=>[e.id,e]))
 // Kills are saved as {entry id: count}. Some weapons were once rolled
 // modifiers saved as 'v:<effect>', so carry those tallies over.
 const kills=(()=>{try{return JSON.parse(localStorage.getItem('dr.kills'))||{}}catch{return {}}})()
 for(const w of Sim.weaponOrder().filter(Sim.effect)){
   const old='v:'+Sim.effect(w)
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
 // Every item sits in its photo the same way in the Codex and the pickers.
 // Guns show their profile, muzzle right, and gear stands as its pickup
 // does. The catalog's `pose` can roll a flat blade to show its face, stand
 // an item tip up or turn it end for end. A rigged weapon takes its rig's.
 function pose(g,e){
   if(e.kind==='relic')return Models.relicPose(g,e.key)
   const c=Sim.catalog[e.key],look=(c.pose??Sim.catalog[Sim.rig(e.key)]?.pose??'').split(' ')
   // `spin` swings the item further round, in radians, after any turn.
   const turn=(look.includes('turned')?Math.PI:0)+(c.spin||0)
   if(e.kind==='gear')return g.group([0,0,0],.62+turn,.32,0,1,()=>Wild.item(g,e.key))
   const roll=look.includes('face')?Math.PI/2:0
   // The pose is built in camera space, so the outer roll tilts the picture.
   const tilt=look.includes('upright')?Math.PI/2:0
   g.group([0,0,0],0,0,tilt,1,()=>g.group([0,0,0],Math.PI/2+.42,-.12,0,1,
     ()=>g.group([0,0,0],turn,0,roll,1,()=>Models.weapon(g,e.key))))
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
 // A shot as a canvas, with the box its pixels cover, so a card of any shape
 // can fit the item rather than the frame.
 function still(data){
   const c=document.createElement('canvas');c.width=data.width;c.height=data.height
   c.getContext('2d').putImageData(data,0,0)
   const a=data.data,w=data.width
   let x0=w,y0=data.height,x1=-1,y1=-1
   for(let i=3;i<a.length;i+=4)if(a[i]>8){const p=(i-3)/4,x=p%w,y=(p-x)/w;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
   c.box=x1<0?[0,0,w,data.height]:[x0,y0,x1-x0+1,y1-y0+1]
   return c
 }
 function shoot(render,canvas,e,t){
   if(!shots.has(e.id)){
     scratch??=document.createElement('canvas')
     shots.set(e.id,still(capture(render,canvas,e,t)||new ImageData(W*scale(e),H*scale(e))))
   }
   return shots.get(e.id)
 }
 // The pickers show the same photo as the Codex, so an item looks the same
 // wherever it appears.
 const byKey=new Map(entries.map(e=>[e.key,e]))
 const photo=(render,canvas,key,t)=>byKey.has(key)&&canvas.width?shoot(render,canvas,byKey.get(key),t):null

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
   const shot=shots.get(e.id)
   if(!shot)return false
   const c=view.art.getContext('2d')
   c.clearRect(0,0,view.art.width,view.art.height)
   c.drawImage(shot,0,0)
   // Gear keeps its HUD tile in the corner, so the icon reads in a match.
   if(e.kind==='gear'){
     const glyph=Wild.statusIcons[e.glyph],size=54,x=12,y=12
     c.save()
     c.fillStyle='#0b1018cc';c.strokeStyle=e.color+'99';c.lineWidth=2
     c.beginPath();c.roundRect(x,y,size,size,9);c.fill();c.stroke()
     if(glyph){
       c.translate(x+size/2,y+size/2);c.scale(1.9,1.9)
       c.lineCap=c.lineJoin='round';c.lineWidth=2;c.strokeStyle=e.color
       c.shadowColor=e.color;c.shadowBlur=6
       c.stroke(glyph)
     }
     c.restore()
   }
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
   if(changed)refresh()
   let taken=0
   // The tab on show first, then everything else.
   const shown=new Set(groups.filter(g=>g.filter===filter).map(g=>g.key))
   const order=filter==='all'?entries:[...entries.filter(e=>shown.has(e.group)),...entries]
   for(const e of order){
     if(taken>=2)break
     if(shots.has(e.id))continue
     shoot(render,canvas,e,t)
     taken++
   }
   if(taken)refresh()
 }
 return {entries,groups,kill,killsOf,open,close,isOpen,photograph,photo}
})()
