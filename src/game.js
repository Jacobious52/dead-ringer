const $=id=>document.getElementById(id)
const canvas=$('scene'),hud=$('overlay'),ctx=hud.getContext('2d'),render=Graphics.init(canvas),lobbyBar=$('lobbyActions'),matchBar=$('matchActions')
const {sin,cos,abs,max,min,hypot,PI}=Math,clamp=(n,a,b)=>max(a,min(b,n))
const {teams,names,tones}=Models
names.lava='Molten vent'
names.void='Ring out'
names.plug='Magic Plug'
names.puck='Slapshot'
names.surge='Current surge'
const colors=teams.slice()
function setWorld(s){
 Arena.select(s.map,s.integrity)
 for(let i=0;i<4;i++)teams[i]=colors[s.teams?i%2:i]
}
const faction=id=>id%2?'EMBER':'FROST'
const won=id=>state.horde?state.outcome==='survived':id===me||state.teams&&id>=0&&id%2===me%2
// One mesh per role, reset each frame. Each keeps its storage, so drawing
// allocates almost nothing. A mesh's packed() view is valid until its next use.
const meshes={menu:new Graphics.Mesh(),figure:new Graphics.Mesh(),world:new Graphics.Mesh(),view:new Graphics.Mesh()}
let w,h,dpr
// The HUD stays sharp. Only the 3D scene drops resolution under GPU load.
const resolution={scale:1,refresh:0,slow:0,fast:0,settle:0,upDelay:8,raisedAt:-Infinity}
function sizeScene(){
 const k=dpr*resolution.scale,width=Math.round(w*k),height=Math.round(h*k)
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
}
function resize(){
 w=innerWidth;h=innerHeight;dpr=min(devicePixelRatio||1,2,2100/w)
 hud.width=Math.round(w*dpr);hud.height=Math.round(h*dpr)
 sizeScene()
 ctx.setTransform(dpr,0,0,dpr,0,0)
}
// Step render scale down after 1.5 s well below the display's rate and back
// up after sustained headroom. Each change reallocates the drawing buffer, so
// steps are coarse, settle for a second, and back off if they oscillate.
function adaptResolution(dt,active){
 const r=resolution
 if(dt<=0)return
 r.refresh=min(240,max(r.refresh,fps))
 if(!active||(r.settle-=dt)>0){r.slow=r.fast=0;return}
 if(fps<r.refresh*.86){r.slow+=dt;r.fast=0}
 else if(fps>r.refresh*.96){r.fast+=dt;r.slow=0}
 else r.slow=r.fast=0
 if(r.slow>1.5&&r.scale>.6){
   if(clock-r.raisedAt<15)r.upDelay=min(120,r.upDelay*2)
   r.scale=Math.round(max(.6,r.scale-.1)*10)/10
 }else if(r.fast>r.upDelay&&r.scale<1){
   r.scale=Math.round(min(1,r.scale+.1)*10)/10;r.raisedAt=clock
 }else return
 r.slow=r.fast=0;r.settle=1
 sizeScene()
}
addEventListener('resize',resize);resize()
let distress=''
for(let i=0;i<890;i++)distress+='<rect x="'+Math.random()*524+'" y="'+Math.random()*210+'" width="'+(.4+Math.random()**6*11)+'" height="'+(.35+Math.random()*.95)+'"/>'
$('scratch').innerHTML=distress
let t=0
// The menu shows the selected arena from its preview camera.
function showcase(time,model=null){
 const cam={x:-6.2,y:(Arena.index?4.7:3)+.09*sin(time*.45),z:-12.8,yaw:.095+.025*sin(time*.19),pitch:Arena.index?-.085:.145}
 const map=Arena.current,preview=map.preview
 if(preview)Object.assign(cam,preview,{y:preview.y+.09*sin(time*.45),yaw:preview.yaw+.036*sin(time*.19)})
 const scene=meshes.menu.reset()
 map.animate?.(scene,time)
 if(map.floors||map.features||map.gates)Arena.scenery(scene,map.features||map.gates?map.props.map(b=>b.hp):undefined)
 if(map.machine)hordeMachine(scene,map.machine)
 if(map.encore||map.features)Arena.weather(scene,{map:Arena.index,destructible:true,cycleTime:time,puck:map.puck})
 cam.bloom=$('bloom').checked
 render(cam,scene,model,time,[],[0,0,0,0],paused?baseFov:55,figureFov,figureCam)
}
const routePhotos=new Set()
let stagePreview=0,previewing=false
// While a picker is open, photograph one missing card per menu frame. The
// copy is taken before the frame is presented, then the menu repaints.
function photograph(){
 if(!canvas.width||!canvas.height)return
 if(!$('menu').hidden&&!$('setup').hidden&&!$('matchSettings').hidden&&!$('hordeBrief').hidden){
   const id=Arena.hordeRoute.find(k=>!routePhotos.has(k))
   if(id==null)return
   photoMap(id,$('card'+Arena.hordeRoute.indexOf(id)))
   routePhotos.add(id)
 }else for(const p of pickers)p.photograph()
}
function photoMap(id,thumb){
 const keep=Arena.index
 Arena.select(id);showcase(4);snap(thumb)
 Arena.select(keep)
}
// Copy the middle of the scene canvas into a card thumbnail.
function snap(thumb){
 const aspect=thumb.width/thumb.height
 let sw=canvas.width,sh=canvas.height
 if(sw/sh>aspect)sw=sh*aspect;else sh=sw/aspect
 thumb.getContext('2d').drawImage(canvas,(canvas.width-sw)/2,(canvas.height-sh)/2,sw,sh,0,0,thumb.width,thumb.height)
}
// Weapon and gear cards show the Codex's photo of the item, fitted to the
// card over its flat background, so the item looks the same in both places.
const ITEM_BACK='#1c2838',ITEM_FILL=.84
function photoItem(key,thumb){
 const shot=Codex.photo(render,canvas,key,t),c=thumb.getContext('2d')
 c.fillStyle=ITEM_BACK;c.fillRect(0,0,thumb.width,thumb.height)
 if(!shot)return
 const [x,y,w,h]=shot.box,k=ITEM_FILL*min(thumb.width/w,thumb.height/h)
 c.drawImage(shot,x,y,w,h,(thumb.width-w*k)/2,(thumb.height-h*k)/2,w*k,h*k)
}
// The menu fighter hides while the map grid covers the right of the menu.
function backdrop(dressing=false){
 photograph()
 Codex.photograph(render,canvas,t)
 showcase(t,dressing&&!previewing&&!pickers.some(p=>p.open())&&!Codex.isOpen()?mannequin():null)
 ctx.clearRect(0,0,w,h)
 for(let i=1;i<97;i++){
    const x=w*((i*.61803399+.005*t+.018*sin(t*.4+i))%1),y=h*(1-((t*(.022+i%5*.006)+i*.389)%1))
    ctx.fillStyle='rgba('+['255,165,55','144,224,255','170,255,173','255,98,24','184,242,255','255,81,172','92,255,221','255,184,94','192,156,255','255,220,154','255,160,63','133,255,209','137,220,255','255,166,195','165,255,65','255,89,31','255,188,94','249,159,255','231,255,118','143,255,229','255,196,66','88,255,220','200,241,255','170,255,83','255,138,50','255,88,214','255,84,183','92,255,228','255,166,187','255,214,98','255,195,61','124,252,255'][(Arena.current.theme??Arena.index)%32]+','+(.45+.39*sin(t*2+i))+')'
    ctx.fillRect(x,y,1+i%3,1+i%4)
 }
}
// Wardrobe. The fighter stands to the right of the menu in the overlay pass
// and wears exactly what the arena draws. The overlay camera faces the sun
// so the front of the outfit is lit on every map.
let wearing=Looks.classic.slice()
try{wearing=Looks.decode(localStorage.getItem('dr.look'))?.slice()||wearing}catch{}
Looks.source=id=>id===me?wearing:state?.looks?.[id]
const figureFov=30,figureCam={x:0,y:0,z:0,yaw:2.2,pitch:0}
let spin=0,drag=null,changedAt=-9
const wardrobe=Looks.slots.map((slot,i)=>({slot,i,prev:$(slot.key+'Prev'),next:$(slot.key+'Next'),pick:$(slot.key+'Pick'),name:$(slot.key+'Name')}))
// Anchor heights on the unscaled fighter: hat, head, outfit and shoes.
const anchors=[1.98,1.65,1.2,.14]
function figureFrame(){
 const aspect=w/h,s=1/Math.tan(figureFov*PI/360),Z=3.4,k=.52
 // Sits high enough to leave room for Randomise and the callsign underneath.
 const X=.43*aspect*Z/s,Y=-.5*Z/s
 const screen=(x,y)=>[(x*s/aspect/Z+1)/2*w,(1-y*s/Z)/2*h]
 return {X,Y,Z,k,screen}
}
function pin(el,left,top,right){
 const css=[left,top,right].map(v=>v==null?'':Math.round(v)+'px')
 if(el.pinned===css.join())return
 el.pinned=css.join()
 el.style.left=css[0];el.style.top=css[1];el.style.right=css[2]
}
function mannequin(){
 if(w/h<1.2)return null
 let {X,Y,Z,k,screen}=figureFrame()
 const side=.7*k
 // Slide right, as far as the screen allows, to clear the menu panel.
 const home=$('home').getBoundingClientRect?.().right
 if(home>0){
   const cardLeft=screen(X-side,0)[0]-h*.25,cardRight=screen(X+side,0)[0]+h*.06
   const push=max(0,min(home+h*.03-cardLeft,w-h*.02-cardRight))
   X+=push*2/w*(w/h)*Z/(1/Math.tan(figureFov*PI/360))
 }
 for(const {prev,next,pick,i} of wardrobe){
   const y=Y+anchors[i]*k,[left]=screen(X-side,y),[right,top]=screen(X+side,y)
   pin(prev,left,top);pin(next,right,top);pin(pick,null,top,w-left+h*.035)
 }
 const [x0,y0]=screen(X-.36*k,Y+2.15*k),[x1,y1]=screen(X+.36*k,Y)
 const box=$('mannequin')
 pin(box,x0,y0);box.style.width=Math.round(x1-x0)+'px';box.style.height=Math.round(y1-y0)+'px'
 // Under the plinth: Randomise, then the callsign as a name tag.
 const shuffle=$('shuffleLook'),below=y1+h*.04
 pin(shuffle,(x0+x1)/2,below)
 pin($('nameplate'),(x0+x1)/2,below+(shuffle.offsetHeight||40)+h*.014)
 const hop=max(0,1-(t-changedAt)/.22)
 const g=meshes.figure.reset()
 g.group([0,0,0],figureCam.yaw,0,0,1,()=>stage(g,{X,Y,Z,k}))
 const p={id:0,look:wearing,x:X,y:Y+.05*sin(PI*hop),z:Z,yaw:PI+.3+spin+.1*sin(t*.6),scale:k,vx:0,vz:0,walk:0,wall:0,weapon:'fists'}
 g.group([0,0,0],figureCam.yaw,0,0,1,()=>Models.enemy(g,p,t,false,false,{}))
 return g
}
// A soft dark glow behind the fighter lifts it off the arena without hiding
// the map: opaque-ish at the chest, fading to nothing at the rim. It sits
// behind the fighter and scales with distance to keep the same screen size.
// A plinth with a team-colour rim grounds the feet.
function stage(g,{X,Y,Z,k}){
 const D=Z+.7,f=D/Z,cx=X*f,cy=(Y+1.02*k)*f,rx=1.3*k*f,ry=1.5*k*f
 const rings=[[0,.7],[.5,.64],[.7,.5],[.84,.3],[.94,.11],[1,0]],n=48
 const at=(r,a)=>[cx+rx*r*cos(a),cy+ry*r*sin(a),D]
 for(let i=0;i<n;i++){
   const u=i*2*PI/n,v=(i+1)*2*PI/n
   for(let j=1;j<rings.length;j++){
     const [r0,a0]=rings[j-1],[r1,a1]=rings[j]
     if(!r0){g.shadeTri([cx,cy,D],at(r1,u),at(r1,v),[a0,a1,a1]);continue}
     g.shadeTri(at(r0,u),at(r1,u),at(r1,v),[a0,a1,a1])
     g.shadeTri(at(r0,u),at(r1,v),at(r0,v),[a0,a1,a0])
   }
 }
 g.cyl(X,Y-.045,Z,.5*k,.5*k,.09,24,'#1f2c3c',2)
 g.cyl(X,Y-.002,Z,.52*k,.52*k,.012,24,teams[0],4)
 g.cyl(X,Y+.002,Z,.47*k,.47*k,.012,24,'#2a3a4e',2)
}
function showLook(){
 for(const {slot,i,name} of wardrobe)name.textContent=slot.items[wearing[i]].name
}
function dress(next){
 wearing=next;changedAt=t
 try{localStorage.setItem('dr.look',Looks.encode(wearing))}catch{}
 showLook();SFX.play('click',null,.3)
}
for(const {slot,i,prev,next} of wardrobe){
 const step=d=>()=>dress(wearing.map((n,j)=>j===i?(n+d+slot.items.length)%slot.items.length:n))
 prev.onclick=step(-1);next.onclick=step(1)
}
$('shuffleLook').onclick=()=>dress(Looks.random())
$('mannequin').onpointerdown=e=>{drag={x:e.clientX,spin};e.target.setPointerCapture?.(e.pointerId)}
$('mannequin').onpointermove=e=>{if(drag)spin=drag.spin+(e.clientX-drag.x)*.012}
$('mannequin').onpointerup=$('mannequin').onpointercancel=()=>{drag=null}
showLook()
const hosted=location.protocol.startsWith('http')
const url=hosted?new URL(location.href):null
const codeOf=value=>value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,12)
const roomCode=codeOf(url?.searchParams.get('room')||'')
const fromInvite=!!roomCode||url?.searchParams.has('open')
let screen=null,netMode=false,editing=false
// Match settings. Each control's first option is its default unless listed in
// defaults. Your last choices are kept in
// local storage. A room holds its own settings, so invite links carry only
// the room code.
// Mutators: every Sim.tweaks setting is a field named by its key. Grunts is
// one of them and keeps its old field name.
const tweakKeys=Object.keys(Sim.tweaks)
const fields=['level','rules','count','arena','loot','extras','time',...tweakKeys]
// Defaults other than a control's first option.
const defaults={time:'90',...Object.fromEntries(tweakKeys.map(k=>[k,Sim.tweaks[k].def]))}
// Older invite links also carried the settings. Drop them on arrival.
const legacyKeys=['skill','mode','map','grunts','loot','extras','time']
const choices=id=>id==='arena'?['shuffle']:id==='loot'?['wild']:id==='extras'?Object.keys(Sim.extras):
 Sim.tweaks[id]?Sim.tweaks[id].values.map(v=>v[0]):Array.from($(id).children,option=>option.value)
// Maps and weapons are free-form values. Read them back in their tidy form.
const tidy={extras:v=>{const e=Sim.extrasAlias[v]||v;return Object.hasOwn(Sim.extras,e)&&e},arena:v=>Sim.mapValue(Sim.mapChoice(v)),loot:v=>{const c=Sim.lootChoice(v);return c.loot&&Sim.lootValue(c)},grunts:v=>Sim.gruntLevel(v)}
function renderChoices(group,disabled=false,value=group.value){
 group.setAttribute('aria-disabled',disabled)
 for(const button of group.children){
   button.disabled=disabled
   const selected=button.value===value
   button.classList.toggle('active',selected)
   button.setAttribute('aria-pressed',selected)
 }
}
// Offline, a match without bots is the Practice tab, so Bots Off is
// not offered there and a saved Off reads as Normal. Online, Off means a
// room of humans only, and there is no solo tab.
const botLevel=()=>!netMode&&$('level').value==='off'?'1':$('level').value
function options(){
 const extras=$('extras').value,solo=$('rules').value==='solo',skill=solo?'off':botLevel()
 // Practice is a free-for-all with no bots.
 return {...(Object.hasOwn(Sim.extras,extras)?{extras}:{}),mode:solo?'ffa':$('rules').value,time:$('time').value,map:$('arena').value,loot:$('loot').value,skill:skill==='off'?'off':Number(skill),...Object.fromEntries(tweakKeys.map(k=>[k,$(k).value]))}
}
const stageTips=[
 'Lead a pack onto the striped rails. Shoot the amber target to drop the crusher.',
 'Ride the green vents to the walkways. Shoot the steam valve to scald the lane and ignite tar.',
 'Trap the chapel doors before the pack breaks through. Shoot the blue bell to stop the Bellkeeper.'
]
function previewStage(on){
 if(previewing===on)return
 previewing=on
 $('menu').classList.toggle('previewStage',on)
}
function stageBackdrop(i){
 stagePreview=i
 for(const j of Arena.hordeRoute.keys())$('route'+j).setAttribute('aria-pressed',j===i)
 $('routeHint').textContent=stageTips[i]
 Arena.select(Arena.hordeRoute[i])
 $('mapName').textContent=Arena.current.name
}
for(const [i,id] of Arena.hordeRoute.entries()){
 const card=$('route'+i)
 card.setAttribute('aria-label','Preview '+Arena.at(id).name+', waves '+(i*3+1)+' to '+(i*3+3))
 card.onclick=card.onmouseenter=card.onfocus=()=>{previewStage(true);stageBackdrop(i)}
 card.onmouseleave=card.onblur=()=>previewStage(false)
}
function renderMenu(){
 if(netMode&&$('rules').value==='solo')$('rules').value='ffa'
 renderMaps()
 renderWeapons()
 const horde=$('rules').value==='horde'
 $('arenaRules').hidden=horde
 $('hordeBrief').hidden=!horde
 if(screen==='practice'&&!editing)$('playLabel').textContent=horde?'Start wave 1':'Enter arena'
 $('hordeSize').textContent=netMode?'Co-op · 1–4':'Solo · Practice'
 $('comboBonus').textContent=netMode?'Split the combo to heal both shooters.':'Each solo shatter heals 4 HP.'
 if(horde){
   closePickers()
   $('play').disabled=false
   stageBackdrop(stagePreview)
 }else{
   stagePreview=0;previewStage(false)
   if(screen==='practice'||screen==='host'||editing)$('play').disabled=!mapPool().length||!lootReady()
   Arena.select(mapHover??mapPool()[0]??Sim.mapChoice($('arena').value).map)
   $('mapName').textContent=Arena.current.name
 }
 const off=botLevel()==='off'
 const solo=!netMode&&$('rules').value==='solo'
 const teams=$('rules').value==='teams'
 const fixedSize=netMode||teams
 // Teams is always two against two, so there is no size to pick.
 // The PvP banner names the mode, who plays it and how a match is won.
 const banner=solo?['Solo · No bots','Free play','Solo practice','No opponents and no clock. Learn the maps and weapons.']:
   teams?['PvP · 2v2','First to 5 rounds','Teams 2v2','Pair up. The last team standing takes the round.']:
   ['PvP · 2–4','First to 5 rounds','Free for all','Every fighter for themselves. Last one standing takes the round.']
 for(const [i,id] of ['pvpSize','pvpGoal','pvpTitle','pvpPitch'].entries())$(id).textContent=banner[i]
 renderChoices($('level'),false,botLevel())
 for(const b of $('rules').children)if(b.value==='solo')b.hidden=netMode
 for(const b of $('level').children)if(b.value==='off')b.hidden=!netMode
 $('level').parentElement.hidden=$('time').parentElement.hidden=solo
 renderChoices($('gruntToggle'),false,$('grunts').value==='none'?'off':'on')
 renderMutators()
 renderChoices($('time'))
 renderChoices($('rules'))
 renderChoices($('count'),fixedSize,fixedSize?'4':$('count').value)
 $('countRow').hidden=teams||solo
 $('botHint').textContent=horde?'Invite friends in the lobby. Late arrivals join on the next wave.':(off?'At least two players must join.':'Bots fill empty seats.')+' You can change any of this from the lobby.'
}
// Your own choices, kept between visits. A room's settings are copied into
// the same controls, so leaving a room puts these back.
let prefs={}
try{prefs=JSON.parse(localStorage.getItem('dr.match'))||{}}catch{}
function applyPrefs(){
 for(const id of fields){
   const control=$(id),values=choices(id)
   const want=[prefs[id],control.value].map(v=>typeof v==='string'&&v&&(tidy[id]?tidy[id](v):values.includes(v)&&v)).find(Boolean)
   control.value=want||defaults[id]||values[0]
 }
 prefs=Object.fromEntries(fields.map(id=>[id,$(id).value]))
}
// A user change saves your choices and, for an online host, applies to the
// room at once. Practice applies them at the next match.
function menuChanged(){
 renderMenu()
 prefs=Object.fromEntries(fields.map(id=>[id,$(id).value]))
 try{localStorage.setItem('dr.match',JSON.stringify(prefs))}catch{}
 if(editing&&net&&($('rules').value==='horde'||mapPool().length&&lootReady()))net.settings(options())
}
// Pickers. Maps and weapons open the same panel on the right of the menu:
// a search box, a tag filter where each tag shows how many of its items are
// on, Select all / Clear / Only for whatever is shown, then a grid of cards
// to turn on or off. Clicking the active tag again shows everything.
const pickers=[]
function picker(key,o){
 const el=suffix=>$(key+suffix),cards=new Map(),thumbs=new Map(),photos=new Set()
 const p={filter:'all',search:'',cards}
 const tagged=(k,tag)=>tag==='all'||o.tags(k).includes(tag)
 const words=k=>[k,o.name(k),...o.tags(k).map(t=>o.tagNames[t])].join(' ').toLowerCase()
 p.shown=()=>o.items().filter(k=>tagged(k,p.filter)&&(!p.search||words(k).includes(p.search)))
 p.render=()=>{
   const pool=o.pool(),shown=p.shown(),on=shown.filter(k=>pool.includes(k)).length
   renderChoices(el('Filter'),false,p.filter)
   for(const button of el('Filter').children){
     if(!button.value)continue
     const group=o.items().filter(k=>tagged(k,button.value)),n=group.filter(k=>pool.includes(k)).length
     button.setAttribute('data-count',n+'/'+group.length)
     button.classList.toggle('full',n===group.length)
   }
   el('sAll').disabled=on===shown.length
   el('sNone').disabled=!on
   el('sOnly').hidden=p.filter==='all'&&!p.search
   el('sOnly').textContent=p.search?'Only these':'Only '+(o.filterNames?.[p.filter]||o.tagNames[p.filter]||'').replace('↓ ','').toLowerCase()
   el('sOnly').disabled=on===shown.length&&on===pool.length
   el('Grid').setAttribute('data-empty',!shown.length)
   for(const {head,list} of heads)head.hidden=!list.some(k=>shown.includes(k))
   for(const [k,card] of cards){
     card.setAttribute('aria-pressed',pool.includes(k))
     card.classList.toggle('off',!pool.includes(k))
     card.hidden=!shown.includes(k)
   }
 }
 // Optional section headings, one per group of items, as in the Codex.
 const heads=[]
 function build(){
   const groups=o.groups?.()||[]
   for(const k of o.items()){
     const g=groups.find(g=>g.list[0]===k)
     if(g){
       const head=document.createElement('h3')
       head.className='micro pickGroup';head.textContent=g.title
       el('Grid').append(head);heads.push({head,list:g.list})
     }
     const card=document.createElement('button'),name=document.createElement('span'),mark=document.createElement('span')
     card.type='button';card.className='pickCard '+(o.cardClass?.(k)||'')
     name.className='pickLabel';name.textContent=o.name(k)
     mark.className='pickMark';mark.setAttribute('aria-hidden','true')
     const thumb=document.createElement('canvas')
     thumb.width=320;thumb.height=180;thumbs.set(k,thumb)
     card.append(thumb,name,mark)
     if(o.tags(k).length){
       const tags=document.createElement('span')
       tags.className='pickTags'
       for(const tag of o.tags(k)){
         const chip=document.createElement('span')
         chip.className='pickTag '+(o.tagClass?.(tag)||tag);chip.textContent=o.tagNames[tag]||tag
         tags.append(chip)
       }
       card.append(tags)
     }
     o.decorate?.(k,card)
     card.onclick=()=>{const pool=o.pool();o.set(pool.includes(k)?pool.filter(x=>x!==k):[...pool,k]);click()}
     card.onmouseenter=card.onfocus=()=>o.hover?.(k)
     card.onblur=()=>o.hover?.(null,k)
     el('Grid').append(card);cards.set(k,card)
   }
   el('Grid').onmouseleave=()=>o.hover?.(null)
 }
 p.open=()=>!$(key+'s').hidden
 // Chosen items first, then the rest in grid order.
 p.photograph=()=>{
   if(!cards.size||!p.open()||photos.size===cards.size)return
   const missing=k=>!photos.has(k)
   const k=o.pool().find(missing)??o.items().find(missing)
   o.photo(k,thumbs.get(k))
   photos.add(k);cards.get(k).classList.add('shot')
 }
 p.show=open=>{
   const panel=$(key+'s')
   if(panel.hidden===!open)return
   if(open){
     for(const other of pickers)if(other!==p)other.show(false)
     if(!cards.size)build()
     p.render()
   }
   panel.hidden=!open
   $(key+'Pick').setAttribute('aria-expanded',open)
   o.hover?.(null)
   if(open)el('Grid').firstElementChild?.focus?.()
   else if(panel.contains?.(document.activeElement))$(key+'Pick').focus?.()
 }
 const click=()=>SFX.play('click',null,.3)
 const top=()=>{el('Grid').scrollTop=0}
 $(key+'Pick').onclick=()=>p.show(!p.open())
 el('sDone').onclick=()=>{p.show(false);renderMenu()}
 el('sAll').onclick=()=>{o.set([...o.pool(),...p.shown()]);click()}
 el('sNone').onclick=()=>{const shown=p.shown();o.set(o.pool().filter(k=>!shown.includes(k)));click()}
 el('sOnly').onclick=()=>{o.set(p.shown());click()}
 el('Search').oninput=()=>{p.search=el('Search').value.trim().toLowerCase();p.render();top()}
 for(const button of el('Filter').children)if(button.value)button.onclick=()=>{
   p.filter=button.value===p.filter?'all':button.value
   p.render();top();click()
 }
 pickers.push(p)
 return p
}
const closePickers=()=>{for(const p of pickers)p.show(false)}

// Maps. Any set of maps can be on: one plays every round, two or more rotate
// one per round, shuffled or in menu order. The hidden #arena input holds the
// room setting. Tags are new, mini and void.
let mapHover=null,mapOrderPref='shuffle'
const mapTips={
 20:'Match the portal colours to skip the stairs. Watch the glass above the clock court.',
 21:'Shoot the sundae when its sprinkles glow. Frosted rivals shatter on the next physical hit.',
 22:'Shoot the puck to bank a hit. Jump a fast red puck or slide into it to steal it.',
 23:'Stay on the branches. Use the updrafts to clear the nest or hook rivals off the walks.',
 24:'Shoot out the high bridge. Crouch to brace against the crosswind on the lower crossings.',
 25:'Use the matching portals. Jump when the drum flashes amber or wear socks to grip it.',
 26:'Bounce off the pinball bumpers to launch across a lane. The lit rings show where they kick.',
 27:'Ride a bubble jet out of the pool. Water puts out fire and makes lightning hit harder.',
 28:'Cross a petal swirl for a short cloak. Watch your footing on the glass above the void.',
 29:'Ride the pop-up toasters onto the stacks. Socks keep you steady on jam.',
 30:'Smash a gold crate for armour. Ride the conveyor belts or wear socks to stand your ground.',
 31:'When the tower charges up, jump over the electric ring or climb to higher ground.',
 32:'Cut through the arcades or climb the ramp to the upper rooms. The clock tower blocks the square.',
 33:'Hold the pump rooms, run the grate walkway or climb the second ramp to the gantry.',
 34:'Walk through the open containers or take the ramp onto the roofs and cross the bridges.',
 35:'Cross the glass to the obelisk or climb to the terrace. The lawn ends at the drop.',
 36:'Race the catwalks over open space between modules, or take the ramp onto the roofs.'
}
function mapPool(){
 const value=$('arena').value
 if(value==='none')return []
 const choice=Sim.mapChoice(value)
 return choice.rotate?choice.pool||Sim.mapOrder():[choice.map]
}
function setPool(pool,order=mapOrderPref){
 mapOrderPref=order
 const on=Sim.mapOrder().filter(i=>pool.includes(i)),all=on.length===Arena.maps.length
 $('arena').value=!on.length?'none':on.length===1?String(on[0]):Sim.mapValue({rotate:true,shuffle:order==='shuffle',pool:all?null:on})
 menuChanged()
}
const mapPicker=picker('map',{
 items:Sim.mapOrder,tags:i=>Arena.maps[i].tags,name:i=>Arena.maps[i].name,
 tagNames:{new:'New',mini:'Mini',void:'↓ Void'},
 pool:mapPool,set:pool=>setPool(pool),
 cardClass:i=>'mapCard'+(Arena.maps[i].features?' newMap':Arena.maps[i].encore?' encoreMap':'')+(Arena.maps[i].mini?' miniMap':''),
 photo:photoMap,
 hover:(i,left)=>{if(left==null||mapHover===left){mapHover=i;renderMenu()}}
})
function renderMaps(){
 const pool=mapPool(),n=pool.length,choice=Sim.mapChoice($('arena').value)
 if(choice.rotate&&n)mapOrderPref=choice.shuffle?'shuffle':'rotate'
 const order=mapOrderPref==='shuffle'?'Shuffle':'In order'
 $('mapSummary').textContent=!n?'No maps':n===1?Arena.maps[pool[0]].name:(n===Arena.maps.length?'All '+n:n+' maps')+' · '+order
 $('mapsCount').textContent=n+' of '+Arena.maps.length+' on'
 const tip=mapTips[mapHover??(n===1?pool[0]:null)]
 $('mapsHint').textContent=!n?'Turn on at least one map to play.':tip||
   (n===1?'One map plays every round. Turn on more to rotate.':
   pool.every(i=>Arena.maps[i].encore||Arena.maps[i].features)&&pool.some(i=>Arena.maps[i].voidY!=null)?n+' maps in rotation. On maps marked ↓ VOID, a fall can cost you the round.':
   pool.every(i=>Arena.maps[i].mini)?n+' mini maps in rotation. Tight streets and quick fights.'+
     (pool.some(i=>Arena.maps[i].voidY!=null)?' On maps marked ↓ VOID, a fall can cost you the round.':''):
   'Moves to the next map each round and carries on through rematches.')
 renderChoices($('mapOrder'),n<2,n<2?null:mapOrderPref)
 mapPicker.render()
}
for(const button of $('mapOrder').children)button.onclick=()=>{setPool(mapPool(),button.value);SFX.play('click',null,.3)}

// Weapons and gear. The hidden #loot input holds the room setting: 'wild'
// deals from everything, leaning on each arena's own weapons and gear, a
// weapon set key such as 'classic' or 'snipers' deals that Sim.presets set,
// and 'all' or 'all.pistol.sword.jet' deals only what is ticked in the grid.
// A weapon set ticks its items in the grid, and ticking exactly a set's items
// shows that set again. The grid remembers your picks while Map weapons is
// on, and touching it switches back to Chosen. Each card is tagged with its
// category, rarity and themes. Cards follow Sim.lootOrder, relics first.
const lootItems=Sim.lootOrder
const isGear=k=>Sim.gearOrder().includes(k)
let weaponMemory=lootItems(),weaponHover=null
const lootMode=()=>$('loot').value==='wild'?'wild':'all'
const presetOf=(value=$('loot').value)=>Object.hasOwn(Sim.presets,value)?value:null
function chosenWeapons(value=$('loot').value){
 if(value==='none')return []
 const [kind,...ids]=value.split('.')
 if(kind==='all')return ids.length?lootItems().filter(k=>ids.includes(k)):lootItems()
 return presetOf(value)?Sim.presetItems(value):null
}
const weaponPool=()=>lootMode()==='all'?chosenWeapons():weaponMemory
// A pick needs a weapon that deals damage so every start is armed.
const lootReady=()=>lootMode()!=='all'||weaponPool().some(k=>Sim.stats[k]?.damage)
function setWeapons(pool){
 const all=lootItems(),on=all.filter(k=>pool.includes(k)),same=key=>String(Sim.presetItems(key))===String(on)
 weaponMemory=on
 $('loot').value=!on.length?'none':on.length===all.length?'all':Object.keys(Sim.presets).find(same)||'all.'+on.join('.')
 menuChanged()
}
const weaponPicker=picker('weapon',{
 items:lootItems,groups:Sim.lootGroups,filterNames:Object.fromEntries(Sim.lootFilters()),name:k=>Sim.catalog[k].name,
 // Category, then rarity, then themes. Search matches all of them.
 tags:k=>[...new Set([...isGear(k)?['gear',Sim.gearKind(k)]:[Sim.weaponKind(k)],Sim.rarityOf(k),...Sim.themesOf(k)])],
 tagNames:Object.fromEntries([...Object.entries({...Sim.weaponKinds,...Sim.gearKinds,...Sim.rarities,...Sim.themes}).map(([k,v])=>[k,v.name]),['gear','Gear']]),
 tagClass:t=>Sim.rarities[t]?'rarity':Sim.themes[t]?'theme':t,
 decorate:(k,card)=>card.style.setProperty('--rarity',Sim.rarities[Sim.rarityOf(k)].color),
 pool:weaponPool,set:setWeapons,
 cardClass:k=>isGear(k)?'itemCard gearCard':Sim.rarityOf(k)==='relic'?'itemCard relicCard':'itemCard',
 photo:(k,thumb)=>photoItem(k,thumb),
 hover:(k,left)=>{if(left==null||weaponHover===left){weaponHover=k;renderWeapons()}}
})
function renderWeapons(){
 const mode=lootMode(),pool=weaponPool(),all=lootItems().length,preset=Sim.presets[presetOf()]
 const arms=pool.filter(k=>Sim.stats[k]),kit=pool.filter(isGear),n=arms.length
 const count=(k,one,many)=>k+' '+(k===1?one:many)
 $('weaponSummary').textContent=mode==='wild'?'Map weapons':preset?preset.name:
   !pool.length?'Nothing chosen':pool.length===all?'Everything · Shuffle':
   (n===1?Models.names[arms[0]]:count(n,'weapon','weapons'))+(kit.length<Sim.gearOrder().length?' · '+count(kit.length,'gear','gear'):'')
 $('weaponsCount').textContent=mode==='all'?pool.length+' of '+all+' on':'Map weapons'
 const hint=k=>Sim.catalog[k].hint.replace(/\s+\/\s+/g,' · ')
 const tip=weaponHover&&Sim.catalog[weaponHover].name+(hint(weaponHover)?' · '+hint(weaponHover).replace(/\s+/g,' '):'')
 const gearNote=!kit.length?' No gear.':kit.length===Sim.gearOrder().length?' Pads deal gear too, up to three a round.':' Pads deal gear from your '+count(kit.length,'pick','picks')+'.'
 $('weaponsHint').textContent=tip||(mode==='wild'?'Pads deal from everything by rarity, leaning on each arena\'s own weapons and gear. Tick items to deal only those instead.':
   !n?'Turn on at least one weapon to play.':!lootReady()?'Add a weapon that deals damage so every start is armed.':
   (preset?preset.desc+' ':'')+(n===1?'Every pad deals this one weapon.':'Pads deal from these '+n+' weapons, rarer ones less often.')+
   (preset&&!kit.length?'':gearNote))
 renderChoices($('lootMode'),false,mode)
 renderChoices($('weaponPresets'),false,presetOf())
 $('weaponGrid').setAttribute('data-idle',mode!=='all')
 weaponPicker.render()
}
for(const button of $('weaponPresets').children){
 button.title=Sim.presets[button.value].desc
 button.onclick=()=>{setWeapons(Sim.presetItems(button.value));SFX.play('click',null,.3)}
}
for(const button of $('lootMode').children)button.onclick=()=>{
 if(button.value==='all')setWeapons(lootMode()==='all'?weaponPool():weaponMemory)
 else{$('loot').value=button.value;menuChanged()}
 SFX.play('click',null,.3)
}
// Mutators. The match tweaks and the two round rules open in a panel on the
// right of the menu, one card each with a line on the chosen value. Party
// mode and the draft share the hidden #extras field.
const partyKeys=Sim.partyKeys
const partyNames=partyKeys.map(k=>Sim.tweaks[k].name).join(', ')
const ruleCards={
 party:{name:'Party mode',desc:'A random mix of the party mutators each round.',values:[['off','Off','Set the party mutators yourself.'],
   ['on','On','Each round deals one to three of: '+partyNames+'.']]},
 draft:{name:'Roguelike draft',desc:'Perks that stack across the match.',values:[['off','Off','Fighters start every round bare.'],
   ['on','On','Pick one of three perks before each round. Builds grow all match.']]}
}
const extrasOf={standard:[0,0],party:[1,0],draft:[0,1],chaos:[1,1]}
const ruleValue=k=>(extrasOf[$('extras').value]||[0,0])[k==='party'?0:1]?'on':'off'
function setRule(k,v){
 const [m,d]=extrasOf[$('extras').value]||[0,0],next=k==='party'?[+(v==='on'),d]:[m,+(v==='on')]
 $('extras').value=Object.keys(extrasOf).find(e=>extrasOf[e][0]===next[0]&&extrasOf[e][1]===next[1])
}
// Party mode takes over its mutators, so their cards rest while it is on.
const partyOwns=k=>partyKeys.includes(k)&&ruleValue('party')==='on'
// Five-choice cards take a row of their own, so they go last to keep the
// two-up cards paired.
const byWidth=keys=>[...keys.filter(k=>Sim.tweaks[k].values.length<=4),...keys.filter(k=>Sim.tweaks[k].values.length>4)]
const mutatorSections=[['Rules',['draft','friendly']],['Party',['party',...byWidth(partyKeys)]],
 ['Combat',['damage','regen']],['Movement',['wallrun']],['Arena',['grunts']]]
// Any tweak not placed above still gets a card.
mutatorSections.at(-1)[1].push(...tweakKeys.filter(k=>!mutatorSections.some(([,keys])=>keys.includes(k))))
const mutatorCard=k=>Sim.tweaks[k]||ruleCards[k]
const mutatorDefault=k=>Sim.tweaks[k]?.def??'off'
const mutatorValue=k=>ruleCards[k]?ruleValue(k):$(k).value
// Each setting keeps its value in a hidden input, like Maps and Weapons. The
// cards are built the first time the panel opens.
const mutatorGroups=new Map(),mutatorHeads=new Map()
function buildMutators(){
 for(const [title,keys] of mutatorSections){
   const head=document.createElement('h3')
   head.className='micro';head.textContent=title
   $('tweakList').append(head);mutatorHeads.set(title,head)
   for(const k of keys){
     const t=mutatorCard(k),card=document.createElement('div'),name=document.createElement('b'),blurb=document.createElement('small')
     const group=document.createElement('div'),note=document.createElement('p')
     // Five choices need the full width to keep their labels whole.
     card.className=k==='party'?'tweak party':t.values.length>4?'tweak wide':'tweak';card.id=k+'Card'
     name.id=k+'Name';name.textContent=t.name
     blurb.textContent=t.desc
     note.id=k+'Note'
     group.className='choices';group.setAttribute('role','group')
     group.setAttribute('aria-labelledby',k+'Name');group.setAttribute('aria-describedby',k+'Note')
     for(const [value,label,desc] of t.values){
       const button=document.createElement('button')
       button.type='button';button.value=value;button.textContent=label;button.title=desc
       button.onclick=()=>setMutator(k,value)
       group.append(button)
     }
     card.append(name,blurb,group,note)
     $('tweakList').append(card)
     mutatorGroups.set(k,{group,card,note,title,text:(t.name+' '+t.desc+' '+title).toLowerCase()})
   }
 }
}
function setMutator(k,value){
 if(ruleCards[k])setRule(k,value)
 else $(k).value=value
 if(k==='grunts'&&value!=='none')gruntMemory=value
 menuChanged()
 SFX.play('click',null,.3)
}
// The rules a match runs beyond the standard ones, for the lobby card.
function matchTwists(s){
 if(s.horde)return []
 const [m,d]=extrasOf[s.extras]||[0,0]
 return [...m?['Party mode']:[],...d?['Roguelike draft']:[],
   ...Object.entries(s.tweaks||{}).filter(([k])=>k!=='friendly'||s.teams).map(([k,v])=>mutatorLabel(k,v))]
}
// "Low gravity", "No wall running", "Party mode".
function mutatorLabel(k,value){
 const t=mutatorCard(k),label=t.values.find(v=>v[0]===value)?.[1]||value
 return value==='on'||value==='normal'?t.name:value==='off'||value==='none'?'No '+t.name.toLowerCase():label+' '+t.name.toLowerCase()
}
function renderMutators(){
 const changed=[],teams=$('rules').value==='teams'
 for(const [,keys] of mutatorSections)for(const k of keys){
   // Friendly fire only applies to Teams.
   const party=partyOwns(k),value=mutatorValue(k),idle=k==='friendly'&&!teams||party
   const on=value!==mutatorDefault(k),built=mutatorGroups.get(k)
   if(on&&!idle)changed.push(mutatorLabel(k,value))
   if(!built)continue
   renderChoices(built.group,idle,party?null:value)
   built.note.textContent=party?'Party mode deals this.':mutatorCard(k).values.find(v=>v[0]===value)?.[2]||''
   built.card.classList.toggle('changed',on&&!party)
 }
 searchMutators()
 $('mutatorSummary').textContent=!changed.length?'Standard':changed.length>2?changed.slice(0,2).join(' · ')+' +'+(changed.length-2):changed.join(' · ')
 $('mutatorPick').title=changed.join(', ')
 $('mutatorsCount').textContent=changed.length?changed.length+' changed':'All standard'
 $('mutatorsReset').disabled=!changed.length
}
// The search box hides cards whose name, line or section doesn't match, and
// any section left empty.
function searchMutators(){
 const words=$('mutatorSearch').value.trim().toLowerCase().split(/\s+/).filter(Boolean)
 let shown=0
 for(const {card,text} of mutatorGroups.values()){
   card.hidden=!words.every(w=>text.includes(w))
   if(!card.hidden)shown++
 }
 for(const [title,head] of mutatorHeads)head.hidden=[...mutatorGroups.values()].every(g=>g.title!==title||g.card.hidden)
 $('tweakList').setAttribute('data-empty',mutatorGroups.size>0&&!shown)
}
$('mutatorSearch').oninput=searchMutators
const mutatorPicker={
 open:()=>!$('mutators').hidden,
 photograph(){},
 show(open){
   if($('mutators').hidden===!open)return
   if(open){
     for(const other of pickers)if(other!==mutatorPicker)other.show(false)
     if(!mutatorGroups.size)buildMutators()
   }
   $('mutators').hidden=!open
   $('mutatorPick').setAttribute('aria-expanded',open)
   if(open){renderMutators();$('tweakList').querySelector('button')?.focus?.()}
   else if($('mutators').contains?.(document.activeElement))$('mutatorPick').focus?.()
 }
}
pickers.push(mutatorPicker)
$('mutatorPick').onclick=()=>mutatorPicker.show(!mutatorPicker.open())
// The Grunts toggle in the game options and the Grunts card share one value.
// Turning grunts back on restores the last count you picked.
let gruntMemory='normal'
for(const button of $('gruntToggle').children)button.onclick=()=>{
 const now=$('grunts').value
 if(button.value==='off'&&now!=='none'){gruntMemory=now;$('grunts').value='none'}
 if(button.value==='on'&&now==='none')$('grunts').value=gruntMemory
 menuChanged()
 SFX.play('click',null,.3)
}
$('mutatorsDone').onclick=()=>{mutatorPicker.show(false);renderMenu()}
$('mutatorsReset').onclick=()=>{
 for(const k of tweakKeys)$(k).value=Sim.tweaks[k].def
 $('extras').value='standard'
 menuChanged()
 SFX.play('click',null,.3)
}
applyPrefs()
for(const id of fields)$(id).onchange=menuChanged
for(const id of ['level','rules','count','time'])for(const button of $(id).children)button.onclick=()=>{
 $(id).value=button.value
 menuChanged()
 SFX.play('click',null,.3)
}
const setupTitles={join:'Join game',host:'Host game',practice:'Practice'}
const playLabels={join:'Join room',host:'Create room'}
// Setup screens. Editing between matches reuses the screen you came from,
// showing only the match settings.
function showSetup(next){
 if(next!==screen){closePickers();previewStage(false);stagePreview=0}
 screen=next
 netMode=screen==='join'||screen==='host'
 $('modes').hidden=!!screen
 $('setup').hidden=!screen
 $('setupTitle').textContent=editing?'Match settings':setupTitles[screen]||''
 $('matchSettings').hidden=!editing&&screen!=='host'&&screen!=='practice'
 $('rooms').hidden=editing||!netMode
 $('codeRow').hidden=screen!=='join'
 $('botHint').hidden=screen!=='host'
 $('roomError').hidden=true
 $('play').disabled=false
 $('playLabel').textContent=editing?(net?'Back to lobby':'Play again'):playLabels[screen]||'Enter arena'
 renderMenu()
}
// The address bar is the invite while you are in a room, and plain otherwise.
// An empty code is the open room.
function setLink(code=null){
 if(!hosted)return
 for(const key of ['room','open',...legacyKeys])url.searchParams.delete(key)
 if(code)url.searchParams.set('room',code)
 else if(code==='')url.searchParams.set('open','1')
 history.replaceState(null,'',url)
}
function newRoomCode(){
 const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
 return Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>chars[x%32]).join('')
}
async function copyInvite(){
 const link=url.href
 try{await navigator.clipboard.writeText(link);return 'Invite link copied'}
 catch{
   const field=$('inviteFallback')
   field.value=link;field.hidden=false;field.select()
   return 'Copy the link below'
 }
}
// Between matches, the online host in the lobby or anyone in practice after
// match point can change the settings. Online, each change applies to the
// room at once and everyone keeps their seat. Practice uses them for the
// next match.
function canEdit(){
 return playing&&!paused&&!range&&(net?state?.phase==='lobby'&&state.host===me:state?.phase==='over')
}
function openSettings(){
 if(editing||!canEdit())return
 editing=true
 lobbyBar.hidden=$('inviteFallback').hidden=true
 if(document.pointerLockElement)document.exitPointerLock()
 showSetup(screen)
 $('wardrobe').hidden=true;$('menu').hidden=false
 SFX.play('click',null,.3)
}
function closeSettings(){
 if(!editing)return
 editing=false
 showSetup(screen)
 $('wardrobe').hidden=false;$('menu').hidden=playing
 // The menu previews maps. Put the match's arena back.
 if(state)Arena.select(state.map,state.integrity)
}
$('joinGame').disabled=$('hostGame').disabled=!hosted
// Only online rooms show names, so offline builds leave the nameplate off.
$('nameplate').hidden=!hosted
$('practice').onclick=()=>showSetup('practice')
$('joinGame').onclick=()=>{showSetup('join');$('code').value=''}
$('hostGame').onclick=()=>showSetup('host')
$('code').oninput=()=>{$('code').value=codeOf($('code').value)}
$('modeBack').onclick=()=>{
 if(editing)return closeSettings()
 showSetup(null)
 if(hosted){
   for(const key of ['online','local'])url.searchParams.delete(key)
   setLink()
 }
}
if(fromInvite){showSetup('join');$('code').value=roomCode}
else showSetup(url?.searchParams.has('local')?'practice':null)
setLink(fromInvite?roomCode:null)
if(hosted){
   try{$('callsign').value=localStorage.getItem('dr.name')||''}catch{}
   $('callsign').onchange=()=>{try{localStorage.setItem('dr.name',$('callsign').value)}catch{}}
   $('benchmark').onclick=async()=>{
     const label=$('latency'),button=$('benchmark')
     button.disabled=true;label.hidden=false
     const samples=[]
     try{
       for(let i=0;i<=20;i++){
         label.textContent=i?'Testing server · '+i+' / 20':'Connecting…'
         const start=performance.now()
         const response=await fetch('/healthz',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(i?3000:12000)})
         if(!response.ok)throw Error('Server unavailable')
         await response.arrayBuffer()
         if(i)samples.push(performance.now()-start)
       }
       samples.sort((a,b)=>a-b)
       const median=Math.round((samples[9]+samples[10])/2)
       label.textContent='20 round trips · '+median+' ms median · '+Math.round(samples[18])+' ms p95 · '+Math.round(samples[0])+' ms best'
     }catch{label.textContent='Server unreachable. Try again.'}
     finally{button.disabled=false}
   }
}
let state=null,brains=[],me=0,humans=[0],net=null
let playing=false,paused=false,locked=false,freeAim=false,muted=false
let practiceCamera=null
let keys={},press={},yaw=0,pitch=0,look=0,acc=0,last=performance.now(),clock=0
let damage=0,shake=0,dip=0,ring=-1,kick=0,switching=0,impact=0,stepPhase=0,shieldRaised=null
let flash=[0,0,0,0],particles=[],beams=[],glint=[],feed=[],roundKills=[],notice='',noticeTime=0
let portals=[],recallCue=null,guardCue=null
let healedAt=-10,healing=0,controlled=null,crossfire=null
let matchSpot=null,hudScale=1,released=-1
let endTime=0,visibleSince=0,uiMessage='',warmup=0,spectating=-1,showStats=false,fps=60
function roster(){return state.noBots?state.players.filter(a=>humans.includes(a.id)):state.players}
function humanName(id){return state?.noBots&&!humans.includes(id)?'OPEN':range&&id!==me?'TARGET':id===me?'YOU':humans.includes(id)?state?.names?.[id]||'PLAYER '+(id+1):state?.bots?.[id]||['SLAG','CINDER','ANVIL','HEX'][id]}
function toast(msg,duration=1.5){notice=msg;noticeTime=duration}
const directions={KeyW:[1,0],KeyS:[-1,0],KeyA:[0,-1],KeyD:[0,1],
  ArrowUp:[1,0],ArrowDown:[-1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}
// A double tap is a short press, a quick release and a second press. Holding
// the first press (stutter steps), pressing the opposite direction in between
// (strafe jiggle) or a switch that bounces on release doesn't count.
const tapHold=170,tapGap=190,tapChatter=30
let lastTap={},heldFrom={},releasedAt={},evadeTap=null,lookAfter={}
function clearTaps(){lastTap={};heldFrom={};releasedAt={};evadeTap=null;lookAfter={}}
function clearInput(){keys={};press={};clearTaps()}
function directionDown(code){
 const now=performance.now(),arrow=code.startsWith('Arrow')
 if(!$('doubleTap').checked)return
 // A keyup and keydown this close together is switch chatter, not a new press.
 if(now-releasedAt[code]<tapChatter&&heldFrom[code]!=null){
   delete lastTap[code]
   if(arrow)lookAfter[code]=heldFrom[code]+105
   return
 }
 const second=now-lastTap[code]<=tapGap
 // A short arrow tap should not turn the camera before the second tap.
 if(arrow)lookAfter[code]=second?Infinity:now+105
 // Any press on the same axis, such as A then D, ends a pending tap. Holding a
 // cross direction, such as W while double-tapping A, leaves it alone.
 const [f,s]=directions[code]
 for(const other in directions){
   const [g,t]=directions[other]
   if(f*g+s*t!==0){delete lastTap[other];delete heldFrom[other]}
 }
 if(second)evadeTap=directions[code]
 else heldFrom[code]=now
}
function directionUp(code){
 const now=performance.now()
 if(heldFrom[code]==null)return
 releasedAt[code]=now
 if(now-heldFrom[code]<=tapHold)lastTap[code]=now
 else delete lastTap[code]
}
function settings(){
 muted=+$('volume').value===0
 SFX.volume(+$('volume').value/100)
 $('wave').setAttribute('d',muted?'M16 9L22 15M22 9L16 15':'M16 9Q19 12 16 15M19 5Q25 12 19 19')
}
$('sound').onclick=()=>{SFX.init();$('volume').value=muted?60:0;settings();SFX.play('click')}
$('volume').oninput=settings
$('full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('full').title='Use your browser’s fullscreen shortcut'}
}
const hintsOn=()=>$('hints').checked!==false
for(const key of ['hints','breakup','bloom','killcam','doubleTap']){
 const toggle=$(key)
 try{const saved=localStorage.getItem('dr.'+key);toggle.checked=key==='hints'?saved==='on':saved!=='off'}catch{}
 toggle.onchange=()=>{try{localStorage.setItem('dr.'+key,toggle.checked?'on':'off')}catch{}}
}
const pref=['sense','aimSense','fov','volume','motion','music']
for(const key of pref){
 const slider=$(key)
 try{const saved=localStorage.getItem('dr.'+key);if(saved!=null)slider.value=saved}catch{}
 slider.addEventListener('change',()=>{try{localStorage.setItem('dr.'+key,slider.value)}catch{}})
}
let baseFov,previewFov
function updateFov(){
 baseFov=+$('fov').value
 $('fovValue').textContent=baseFov+'°'
 if(playing&&paused&&!net)previewFov?.(baseFov)
}
$('fov').oninput=updateFov
updateFov()
settings()
function mouseLock(){
 freeAim=false
 if(locked)return
 const fallback=()=>{if(playing&&!paused&&!locked){freeAim=true;toast('Mouse capture unavailable  /  Move mouse or hold arrow keys',4)}}
 try{canvas.requestPointerLock({unadjustedMovement:true})?.catch(()=>canvas.requestPointerLock())?.catch(fallback)}catch{fallback()}
}
// Connected people who are ready, and how many there are. Online only.
function readiness(){
 const flags=(state?.ready||[]).filter((f,i)=>f!=null&&humans.includes(i))
 return {ready:flags.filter(Boolean).length,total:flags.length,mine:!!state?.ready?.[me]}
}
// The host can start before everyone readies, but the first press only warns.
let startWarned=-9
function launchRoom(){
 if(state?.phase!=='lobby'||state.host!==me||state.waitingForPlayers||paused)return
 const others=(state.ready||[]).some((f,i)=>f===false&&i!==me&&humans.includes(i))
 if(others&&clock-startWarned>4){startWarned=clock;toast('Not everyone is ready  /  Enter again to start anyway',4);return}
 startWarned=-9;mouseLock();net.begin()
}
// Ready up in the lobby or between rounds. Offline, you are the only person
// to wait for, so readying moves straight on.
function toggleReady(){
 if(state?.phase!=='lobby'&&state?.phase!=='end')return
 if(!net){if(state.phase==='end'&&!range&&!state.solo)state.time=0;return}
 net.ready(!readiness().mine)
}
$('beginMatch').onclick=launchRoom
$('readyMatch').onclick=toggleReady
$('inviteMatch').onclick=async()=>toast(await copyInvite(),2.5)
$('roomSettings').onclick=openSettings
$('menuMatch').onclick=panel
function panel(){
 lobbyBar.hidden=true
 $('rangePicker').hidden=!range
 for(const id of ['normalKeys','normalGear','legendKeys','practiceHint','possessHint','brief'])$(id).hidden=!!state?.horde
 for(const id of ['hordeKeys','hordeGear','hordeHelp','areaTip'])$(id).hidden=!state?.horde
 if(state?.horde)$('areaTip').textContent=stageTips[state.round-1]
 if(range){$('rangeTarget').value=String(mode);$('rangeGun').value=chosen;$('rangeKit').value=''}
 clearInput();paused=true
 $('help').hidden=false;$('quit').hidden=!playing
 $('panelTitle').textContent=playing?(net?'Live match':'Paused'):'Controls'
 $('panelMap').textContent=state?Arena.at(state.map).name+(range?'  /  Range':state.horde?'  /  Wave '+state.horde.wave:state.solo?'  /  Solo':'  /  Round '+state.round)+(net?'  •  Match continues':''):'Dead Ringer'
 $('back').textContent=playing?'Resume':'Back'
 $('help').scrollTop=0
 // The unlock event is asynchronous. A fast equipment choice can resume
 // the range before it arrives, so release our local lock immediately.
 if(document.pointerLockElement){locked=false;document.exitPointerLock()}
}
$('controls').onclick=panel
$('back').onclick=()=>{paused=false;$('help').hidden=true;clearInput();if(playing){if(state?.phase!=='lobby'&&state?.phase!=='over')mouseLock();SFX.init();settings()}}
$('quit').onclick=home
function home(){
 lobbyBar.hidden=$('inviteFallback').hidden=true
 closeSettings()
 if(net){applyPrefs();setLink()}
 SFX.music(null)
 previewFov=null
 range=false;playing=paused=false;warmup=0;renderMenu()
 hud.removeAttribute('aria-label');lastLabel='';net?.close();net=null;state=null;me=0;humans=[0];clearInput()
 $('menu').hidden=false;$('help').hidden=true
 if(document.pointerLockElement)document.exitPointerLock()
}
let dislodged=false,range=false,mode=0,respawn=0,rangeKills=0,chosen='pistol',confirmation=null,flashes=[]
let targetSpawn,targetBorn=0
const loadout=['pistol','shotgun','rocket','gravity','sword','fists','bomb','tome','axe','knife','smg','rifle','sniper','orbit','disc','flask','chrono','storm','tow','mortar','tar','spring','flail','hammer','fish','elephant','minigun','blower','microwave','crossbow','scroll','staff','wand','bloom','bass','whip','rapier','guitar','rings','camera','coin','balloon','trident','pearl','fan','star','pan','hive','drill','duo','rod','prism','shuriken','claymore','tnt','godhammer','eclipse','gorgon']
// Every other weapon after these, in picker order.
loadout.push(...Sim.weaponOrder().filter(w=>!loadout.includes(w)))
$('rangeGun').innerHTML=loadout.map(key=>'<option value="'+key+'">'+Wild.name(key)+'</option>').join('')
$('rangeGun').onchange=()=>{if(range)equipRange($('rangeGun').value)}
const drills=['STILL','STRAFE','PARRY','MOVEMENT','ROCKET RETURN','GUARD','GRUNT','IMP','GIMP']
// Melee weapons the guard drill dummy can block with.
const guardDrill=['sword','fish','flail','hammer','rapier','pan']
const rangeTarget=()=>state.grunts?.[0]||state.players[1]
$('rangeTarget').onchange=()=>{
 if(!range)return
 mode=Number($('rangeTarget').value)
 resetRange()
}
$('rangeKit').onchange=()=>{
 const gear=$('rangeKit').value
 if(!range||!gear)return
 // Gear only spawns from a pad: deal one under the fighter that asks for it.
 const p=state.players[0],pad={x:p.x,y:p.y,z:p.z,kind:'gear',want:[gear]}
 const type=Sim.dealPad(state,state.armory,pad,[gear],{taken:[],gear:0})
 state.traps??=[];state.gear=[...state.gear||[],...type?[{x:p.x,y:p.y,z:p.z,type}]:[]]
 $('back').onclick()
}
const reaction=()=>({age:3,drawAge:0,roll:0,raise:0,tilt:0,ads:0,guard:0,clash:0,heavy:false,swing:null})
let motion=reaction(),react=[],punch=0,sideKick=0,impulseY=0,impulseX=0,lean=0,vertical=0,shakeRoll=0,stair=0,stairFoot=null,stairView=null,stairGround=false,marks=[],fall=[],timeAimed=0,knifeDrawn=false
let contact=null,recoilRate=30
let wallLean=0,wallPulse=0,glide=0,burstFov=0,climbView=0
const smooth=n=>n*n*(3-2*n)
// The view follows the feet over a step up to STAIR_RISE high on a
// critically damped spring, never trailing them by more than STAIR_LAG
// metres. Rises no steeper than STAIR_PITCH are ramps and need no easing.
const STAIR_RISE=.5,STAIR_LAG=1,STAIR_SPRING=28,STAIR_PITCH=1
let stairVel=0
function settleStair(dt){
 const e=Math.exp(-STAIR_SPRING*dt),j=stairVel+STAIR_SPRING*stair
 stair=(stair+j*dt)*e;stairVel=(stairVel-STAIR_SPRING*j*dt)*e
}
const adsFov={pistol:48,shotgun:55,rocket:44,smg:57,rifle:41,sniper:17,crossbow:34,elephant:38}
function clearMotion(){
 Wild.reset();portals=[];recallCue=guardCue=null;healedAt=-10;controlled=null
 motion=reaction();punch=sideKick=impulseY=impulseX=lean=vertical=shakeRoll=stair=stairVel=timeAimed=0;stairFoot=stairView=null
 soundTracks.clear();nextProbe=0;hitBearings.length=0;threat=null;nextWarning=nextScan=0
 waves=[];shock=heat=chill=0
 wallLean=wallPulse=glide=burstFov=climbView=0
 contact=null;recoilRate=30
 confirmation=null;crossfire=null;flashes=[];react=[];marks=[];fall=[]
}
function resetCamera(){
 clearTaps()
 clearMotion()
 setWorld(state)
 const p=state.players[me]
 practiceCamera=null
 prevPose=null;yaw=p.yaw;pitch=p.pitch;look=0;stepPhase=0;visibleSince=clock;spectating=-1
 kick=shake=damage=switching=dip=impact=noticeTime=0
 flash=[0,0,0,0];particles=[];beams=[];glint=[];feed=[];roundKills=[];ring=-1
}
function start(training=false,resume=null){
 range=training===true;mode=0;rangeKills=0;chosen='pistol';respawn=0;startWarned=-9
 SFX.init();settings();SFX.play('click');closePickers();playing=true;paused=false;$('menu').hidden=true;$('help').hidden=true
 clearInput();if(!netMode)mouseLock();acc=clock=0;last=performance.now();warmup=0
 if(netMode){
    state=null;uiMessage='JOINING ARENA'
    // Host makes a fresh room and joins it at once, so the host always holds
    // the first seat and the invite link only exists once the room does.
    if(screen==='host')$('code').value=newRoomCode()
    const code=codeOf($('code').value)
    $('code').value=code;setLink(code)
    net=Online.connect((s,ev,id,ids,resetView)=>{
      // Leaving the lobby drops everyone into the arena for the countdown.
      const reset=resetView||!state||state.round!==s.round||me!==id||state.phase==='lobby'&&s.phase!=='lobby'
      const seated=state?.phase==='lobby'&&me===id
      state=s;me=id;humans=ids
      if(s.phase==='lobby'&&locked&&(reset||s.waitingForPlayers||s.host!==me))document.exitPointerLock()
      // Mirror the room's settings in the menu, except while the host edits.
      const room=s.phase==='lobby'&&s.loot&&Object.entries(s.horde?{rules:'horde'}:{arena:Sim.mapValue(s),loot:Sim.lootValue(s),extras:s.extras||'standard',
        level:s.noBots?'off':String(s.level??1),rules:s.teams?'teams':'ffa',time:Sim.timeValue(s),
        ...Object.fromEntries(tweakKeys.map(k=>[k,k==='grunts'?Sim.gruntValue(s):s.tweaks?.[k]??Sim.tweaks[k].def]))})
      const changed=room&&!editing&&room.some(([id,value])=>$(id).value!==value)
      if(changed){
        for(const [id,value] of room)$(id).value=value
        renderMenu();Arena.select(s.map)
      }
      if(editing&&(s.phase!=='lobby'||s.host!==id))closeSettings()
      if(reset){resetCamera();clearInput();if(s.phase==='live')toast(Arena.at(s.map).name,1.35)}
      if(changed&&seated&&s.host!==id)toast('Host changed the room settings',2.5)
      events(ev)
    },msg=>{home();$('roomError').textContent=msg;$('roomError').hidden=false},code,{...options(),name:$('callsign').value,look:Looks.encode(wearing),lobby:1})
 }else{
    if(range){resetRange();return}
    const opts=options()
    const horde=opts.mode==='horde',solo=horde||opts.skill==='off'
    state=Sim.create(solo?1:Number($('count').value),{horde,props:true,extras:opts.extras,time:opts.time,solo,teams:!solo&&opts.mode==='teams',...Sim.mapChoice(opts.map),resume,loot:opts.loot,grunts:opts.grunts,tweaks:opts,seed:Math.random()*4294967296>>>0})
    brains=solo?[null]:state.players.map(()=>Bots.create(opts.skill))
    // Matches open on the 3, 2, 1. Solo exploration only needs a title card.
    Sim.countdown(state);warmup=state.solo?1.2:0;resetCamera()
 }
}
$('play').onclick=()=>{
 if(!editing)return start()
 closeSettings()
 rematch()
}
$('range').onclick=()=>start(true)
// The Codex covers the menu. The arena keeps turning behind it.
function closeCodex(){Codex.close();$('home').hidden=$('tools').hidden=false;$('codexOpen').focus()}
$('codexOpen').onclick=()=>{SFX.init();SFX.play('click');closePickers();$('home').hidden=$('tools').hidden=true;Codex.open();$('codexBack').focus()}
$('codexBack').onclick=closeCodex
function equipRange(type){
 const p=state.players[0]
 const previous=p.weapon!==type?{weapon:p.weapon,ammo:p.ammo}:null
 chosen=type
 delete p.bloom;delete p.hands;delete p.backupHands;delete p.windup
 state.traps??=[]
 Object.assign(p,{weapon:type,burst:0,ammo:Sim.stats[type].ammo,backup:'fists',backupAmmo:-1,swing:null,cd:.13,buffer:0,combo:0,aim:0,guard:false,counter:0})
 motion=reaction();motion.previous=previous;motion.swapping=!!previous;kick=0;switching=1;impact=0;contact=null;SFX.play('draw',type,.6)
}
function resetRange(){
 dislodged=false
 state=Sim.create(2);state.training=true;state.pickups=[];state.gear=[]
 const [p,q]=state.players
 Object.assign(p,{x:0,z:-10,yaw:0,pitch:0})
 if(mode===3)Object.assign(p,{x:-17.5,y:3,z:-8})
 Object.assign(q,{x:0,z:mode===2?-7.4:-1.5,yaw:Math.PI,pitch:0,weapon:mode===2?'sword':'fists',ammo:-1})
 if(mode===5)Object.assign(q,{z:-5.65})
 if(mode===4)Object.assign(q,{z:3.5,weapon:'rocket',ammo:6})
 if(mode>=6){
   state.players.pop()
   state.gruntsEnabled=true
   state.dens=[{x:0,y:0,z:mode===7?-1.8:-4.6}]
   state.grunts=[Sim.gruntAt(state.dens[0],4,drills[mode].toLowerCase())]
   state.grunts[0].yaw=Math.PI
   p.pitch=Math.atan2(state.grunts[0].eye-p.eye,state.grunts[0].z-p.z)
 }
 targetSpawn={...rangeTarget()};targetBorn=0
 resetCamera();equipRange(chosen);respawn=0
}
function practice(input){
 const p=state.players[0]
 if(respawn>0){
    respawn-=1/60
    if(respawn<=0)resetRange()
    return
 }
 const last=rangeTarget()
 if(!last.hp&&state.elapsed-last.death.at>=.5-1e-8){
    if(last.grunt)state.grunts[0]={...targetSpawn}
    else state.players[1]={...targetSpawn,kills:last.kills,deaths:last.deaths}
    targetBorn=state.elapsed
    dislodged=false
    delete p.photo
    fall[last.id]=react[last.id]=prevPose[last.id]=null;glint[last.id]=0
 }
 const q=rangeTarget(),age=state.elapsed-targetBorn
 const u={yaw:Math.atan2(p.x-q.x,p.z-q.z),pitch:0}
 if(mode===5){
    q.weapon=guardDrill.includes(p.weapon)?p.weapon:'sword'
    u.alt=age%2.5<1.76
 }
 if(mode===1)u.strafe=.4*Math.sin(age*1.9)
 if(mode===2){
    u.forward=Math.hypot(q.x-p.x,q.z-p.z)>2.56?.49:0
    u.fire=!u.forward&&age>1&&age%1.65<.12
 }
 if(mode===4){
    const remaining=1.25-age%2.45
    u.fire=remaining<=0&&remaining>-.04
    u.pitch=Math.atan2(p.y+p.eye-q.y-q.eye,hypot(p.x-q.x,p.z-q.z))
    if(!q.ammo)q.ammo=6
 }
 state.time=90
 if(!p.bloom&&p.ammo===0)Sim.refill(p)
 const ev=Sim.step(state,[input,u])
 if(p.tether||ev.some(e=>e.type==='magic'&&e.mod==='warp'||e.type==='deploy'&&['orbit','spring','tar'].includes(e.weapon)||e.target===1&&(e.type==='pressure'||e.type==='field'||e.type==='hit'&&(e.mod||['shotgun','tow','mortar','fish','hammer','blower','scroll','elephant','whip','bass','guitar','rings','plug','trident','balloon','fan','rod','drill','pan'].includes(e.weapon)))))dislodged=true
 events(ev)
 if(ev.some(e=>e.type==='death'&&e.target===1||e.type==='gruntDeath'))rangeKills++
 if(!p.hp)respawn=1.13
 else if(q.hp&&mode===0&&!dislodged&&!q.stun){
   q.vx=q.vy=q.vz=0;q.x=0;q.y=0;q.z=-1.5
 }
}

document.addEventListener('pointerlockchange',()=>{
  const was=locked
  locked=document.pointerLockElement===canvas
  if(was&&!locked&&playing&&!paused&&state?.phase!=='lobby'&&state?.phase!=='over')panel()
})
function rematch(){
 if(state?.phase!=='over')return
 if(net){mouseLock();net.after('rematch')}
 else start(false,state)
}
$('rematchMatch').onclick=rematch
// Online, the whole room returns to the lobby with every seat kept. Offline,
// the settings screen is the lobby: change the rules, then Play again.
$('lobbyMatch').onclick=()=>{
 if(state?.phase!=='over')return
 if(net)net.after('lobby')
 else openSettings()
}
$('exitMatch').onclick=home
function logMapSnapshot(){
 const player=state?.players[me]
 if(net||range||state?.phase!=='live'||!player?.hp||!practiceCamera)return
 const map=Arena.select(state.map,state.integrity)
 const {x,y,z,yaw,pitch}=practiceCamera
 const camera={x,y,z,yaw,pitch}
 const aimRange=120
 const hit=Sim.mapRay(camera,yaw,pitch,aimRange)
 const identify=box=>{
   const {x,y,z,w,h,d,kind,slot}=box
   return slot==null?{index:map.boxes.indexOf(box),kind,x,y,z,w,h,d}:{propSlot:slot,kind,x,y,z,w,h,d}
 }
 const nearby=(items,distanceTo,describe)=>items
   .map(item=>({item,distance:distanceTo(item)}))
   .filter(({distance})=>distance<=8)
   .sort((a,b)=>a.distance-b.distance)
   .slice(0,6)
   .map(({item,distance})=>({...describe(item),distance}))
 const nearbyColliders=nearby(Arena.boxes,b=>hypot(
   max(0,abs(player.x-b.x)-b.w/2),max(0,abs(player.y-b.y)-b.h/2),max(0,abs(player.z-b.z)-b.d/2)
 ),identify)
 const markers=[
   ...map.spawns.map((spawn,index)=>({...spawn,type:'spawn',index})),
   ...state.pickups.filter(pickup=>pickup.pad).map(({x,y,z,type})=>({x,y,z,type:'weaponPad',weapon:type})),
   ...map.hazards.map(hazard=>({...hazard,type:'hazard',hazard:hazard.type}))
 ]
 const snapshot={
   build:$('buildInfo').textContent.trim(),
   arena:{name:map.name,id:state.map},
   practice:{round:state.round,cycleTime:state.cycleTime,solo:state.solo,grunts:Sim.gruntValue(state),tweaks:state.tweaks,arsenal:Sim.lootValue(state),twist:state.extras,time:Sim.timeValue(state)},
   units:'Metres and radians. Player position is at the feet. Box coordinates are centres; w/h/d are full dimensions.',
   player:{
     position:{x:player.x,y:player.y,z:player.z},
     velocity:{x:player.vx,y:player.vy,z:player.vz},
     grounded:player.ground,wallRun:player.wall,sliding:player.slide,sprinting:player.sprinting,
     weapon:player.weapon
   },
   camera,
   aimRange,
   aimHit:hit?.box?{...hit,box:identify(hit.box)}:hit,
   nearbyColliders,
   nearbyMarkers:nearby(markers,m=>hypot(player.x-m.x,player.y-m.y,player.z-m.z),m=>m)
 }
 const json=JSON.stringify(snapshot,(_,value)=>typeof value==='number'?Number(value.toFixed(3)):value,2)
 console.log('Dead Ringer map snapshot\n'+json)
 toast('Map snapshot logged to browser console')
}
// Browsers unlock Web Audio on a user gesture.
addEventListener('click',()=>{if(!playing)SFX.init()})
addEventListener('keydown',e=>{
 if(!playing&&!e.repeat)SFX.init()
 // Room settings use the menu, so leave its keys alone. Escape steps back.
 if(editing){
   if(e.code==='Escape'&&!e.repeat){
     e.preventDefault()
     if(pickers.some(p=>p.open())){closePickers();renderMenu()}
     else closeSettings()
   }
   return
 }
 if(e.code==='Escape'||e.code==='KeyP'&&playing){
   if(e.repeat)return
   if(!$('help').hidden){e.preventDefault();$('back').onclick()}
   else if(!playing&&Codex.isOpen()){e.preventDefault();closeCodex()}
   else if(playing&&(!locked||e.code==='KeyP'))panel()
   else if(!playing&&pickers.some(p=>p.open())){e.preventDefault();closePickers();renderMenu()}
   return
 }
 if(!playing||paused)return
 if(e.code==='KeyO'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey&&!net&&!range){
   if(!e.repeat)logMapSnapshot()
   return
 }
 if(state?.phase==='draft'){
   if(!e.metaKey&&!e.ctrlKey&&!e.altKey&&/^(Digit|Numpad)[123]$/.test(e.code)){
     e.preventDefault()
     if(!e.repeat)draftPick(Number(e.code.at(-1))-1)
   }
   return
 }
 if(e.code==='KeyR'&&state?.phase==='end'){if(!e.repeat)toggleReady();return}
 if(e.code==='Tab'){e.preventDefault();keys.Tab=true;return}
 if(net&&state?.phase==='lobby'){
   if(e.target===$('inviteFallback'))return
   e.preventDefault()
   if(e.code==='Enter'&&!e.repeat)launchRoom()
   if(e.code==='KeyR'&&!e.repeat)toggleReady()
   if(e.code==='KeyI'&&!e.repeat)$('inviteMatch').onclick()
   if(e.code==='KeyS'&&!e.repeat)openSettings()
   return
 }
 if(range&&!e.repeat){
   if(e.code==='KeyK'){
     const p=state.players[me],types=['mirror','ember','dynamo']
     p.kitChoice=((p.kitChoice??-1)+1)%4
     for(let i=0;i<types.length;i++)p[types[i]]=i===p.kitChoice
     if(p.kitChoice<3)Wild.event({type:'gear',gear:types[p.kitChoice],id:p.id,x:p.x,y:p.y+1,z:p.z})
     SFX.play('gear');return
   }
   if(e.code==='KeyJ'){
     const p=state.players[me];p.jet=true;p.fuel=1;SFX.play('gear');return
   }
   if((e.code==='KeyR'&&!state.players[0].shield&&!state.players[0].spikes)||e.code==='Backspace'){resetRange();return}
   if(e.code==='KeyL'){
     mode=mode===5?0:5
     if(mode===5&&!guardDrill.includes(chosen))chosen='sword'
     resetRange();return
   }
   if(e.code==='KeyG'){mode=mode===4?0:4;chosen='gravity';resetRange();return}
   if(e.code==='KeyT'){mode=mode>=4?0:(mode+1)%4;if(mode===2)chosen='sword';if(mode===3)chosen='fists';resetRange();return}
   const index=['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0','Minus','Equal','Backslash','BracketLeft','BracketRight','Semicolon','KeyZ','KeyN','KeyB','KeyH','KeyY','KeyU'].indexOf(e.code)
   if(index>=0){equipRange(loadout[index]);return}
 }
 // A modifier can already be down when the window captures the pointer.
 if(e.shiftKey&&/^Key[WASD]$/.test(e.code)&&!keys.ShiftLeft&&!keys.ShiftRight){
   keys.modifier=true
 }
 if(!e.repeat&&!keys[e.code]&&directions[e.code]&&state?.phase==='live'&&!state.waitingForPlayers&&warmup<=0&&state.players[me]?.hp){
   directionDown(e.code)
 }
 if(e.code==='KeyC')lastTap={}
 if(e.code==='Backquote'&&!e.repeat)showStats=!showStats
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
 if(!e.repeat)press[e.code]=true
 keys[e.code]=true
})
addEventListener('keyup',e=>{
 keys[e.code]=false
 delete lookAfter[e.code]
 if(directions[e.code])directionUp(e.code)
 if(!e.shiftKey||e.code.startsWith('Shift')||!(keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD))keys.modifier=false
})
addEventListener('blur',()=>{if(playing&&!paused&&!editing)panel()})
addEventListener('mousemove',e=>{
 if(state?.phase==='draft'&&!locked&&!paused)draftHover=draftAt(e)
 if(!playing||paused||(!locked&&!freeAim)||(!state?.players[me]?.hp&&state?.players[me]?.possessing==null)||(state.phase!=='live'&&state.phase!=='countdown')||state.waitingForPlayers)return
 const zoom=motion.ads,rel=Math.tan((adsFov[state?.players[me]?.weapon]||baseFov)*PI/360)/Math.tan(baseFov*PI/360)
 const sens=.00022*+$('sense').value*(1+zoom*(rel*+$('aimSense').value/100-1))
 yaw+=e.movementX*sens;pitch=clamp(pitch-e.movementY*sens,-1.52,1.52)
 vertical=clamp(vertical+e.movementY*.00032,-.04,.04)
 look=clamp(look+e.movementX*.00031,-.038,.038)
})
canvas.addEventListener('mousedown',e=>{
 if(!playing||paused)return
 if(state?.phase==='draft'){
   if(!locked&&e.button===0)draftPick(draftAt(e))
   return
 }
 if(state?.phase==='lobby')return
 // The results card has its own buttons. A stray click must not start anything.
 if(state?.phase==='over')return
 if(!locked&&!freeAim){mouseLock();return}
 if(freeAim)mouseLock()
 if(e.button===1&&state?.horde){e.preventDefault?.();press.KeyT=true;return}
 const b=e.button===0?'fire':e.button===2?'right':null
 if(b)keys[b]=press[b]=true
})
addEventListener('mouseup',e=>{if(e.button===0||e.button===2)keys[e.button?'right':'fire']=false})
let scrolled=-500
addEventListener('wheel',e=>{
 if(!playing||paused||state?.phase==='draft'||!state?.players[me]?.hp||performance.now()-scrolled<210||!e.deltaY)return
 scrolled=performance.now()
 if(range)equipRange(loadout[(loadout.indexOf(chosen)+loadout.length+Math.sign(e.deltaY))%loadout.length])
 else press.KeyQ=true
})
addEventListener('contextmenu',e=>e.preventDefault())
function commands(){
 const k=n=>!!(keys[n]||press[n])
 const now=performance.now()
 const arrow=code=>!!keys[code]&&now>=(lookAfter[code]??0)
 yaw+=(arrow('ArrowRight')-arrow('ArrowLeft'))*.046
 pitch=clamp(pitch+(arrow('ArrowUp')-arrow('ArrowDown'))*.031,-1.52,1.52)
 // Send exactly the same press and axes as C + direction. This also lets
 // the network's existing input-edge recovery preserve a one-tick flick.
 const tap=evadeTap
 evadeTap=null
 const local=state.players[me],firearm=!local.relic?.drawn&&!!Sim.stats[local.weapon].ads,right=k('right')||k('KeyX')
 const packet={forward:tap?tap[0]:k('KeyW')-k('KeyS'),strafe:tap?tap[1]:k('KeyD')-k('KeyA'),yaw:yaw+sideKick,pitch:clamp(pitch+punch,-1.55,1.55),aim:firearm&&right,
  fire:k('fire')||k('KeyF'),alt:!firearm&&right,jump:k('Space'),sprint:k('ShiftLeft')||k('ShiftRight')||k('modifier'),slide:!!tap||k('KeyC'),swap:k('KeyQ'),use:k('KeyE'),gear:k('KeyR'),possess:!range&&k('KeyG')}
 if(state.horde)packet.spot=k('KeyT')
 press={}
 return packet
}
// Preserve the last pair of fixed-timestep poses for smooth high-refresh rendering.
let prevPose=null
// Any wider gap between poses is a blink, swap or gate, never motion. Online
// playback draws the same line between snapshots.
const teleport=3.5
function tick(){
 if(!state)return
 if(state.phase==='draft')clearInput()
 if(warmup>0){warmup-=1/60;return}
 const dead=!state.players[me].hp
 const cmd=paused||dead&&state.players[me].possessing==null?
   {yaw,pitch,jump:!paused&&!!(keys.Space||press.Space),possess:!paused&&!range&&!!(keys.KeyG||press.KeyG)}:commands()
 if(dead)press={}
 if(net&&dead&&cmd.fire&&controlled!=null){
   const g=state.grunts.find(a=>a.id===controlled)
   if(g?.owner===me&&!g.wind&&!g.stun&&g.cd<.00001&&(!motion.claw||clock-motion.claw.at>Sim.claws.wind+Sim.claws.cool-.04))
     startClaw((g.swipeId||0)+1)
 }
 if(net){net.tick(cmd);return}
 prevPose=state.players.map(({x,y,z,eye,recalled})=>({x,y,z,eye,recalled}))
 if(dead&&controlled!=null){
   const g=state.grunts.find(q=>q.id===controlled)
   if(g)prevPose[g.id]={x:g.x,y:g.y,z:g.z,eye:g.eye}
 }
 if(range){practice(cmd);return}
 const inputs=brains.map((b,i)=>i===me?cmd:state.phase==='live'?Bots.think(b,state,i,1/60):state.phase==='draft'?{autoDraft:true}:{})
 events(Sim.step(state,inputs,1/60))
 if(!state.players[me].hp&&state.players[me].possessing==null&&cmd.jump){
   for(let j=0;j<4&&state.phase==='live';j++){
     const fast=brains.map((b,i)=>i===me?{}:Bots.think(b,state,i,1/60))
     events(Sim.step(state,fast,1/60).filter(e=>e.type==='death'||e.type==='end'))
   }
 }
}
function burst(pos,count,color,speed){
 for(let i=0;i<count;i++)particles.push({pos:pos.slice(),v:[(Math.random()-.5)*speed,Math.random()*speed*.76,(Math.random()-.5)*speed],color,life:Math.random()*.36+.12,size:.026+Math.random()*.061})
}
// Short held poses and view impulses are client-side only. The world keeps running.
function freezeBlade(p,seconds){
 if(!p.swing)return
 const a=p.swing
 // A 20 Hz snapshot can be several frames past contact. Hold the blade at
 // the actual stop on blocks, then resume the arc without skipping a pose.
 const prior=motion.swing
 const same=prior&&prior.weapon===a.weapon&&prior.index===a.index&&a.t>=prior.t-.09
 const t=a.blocked ? min(a.t,a.windup+a.active*a.stop)
   : max(same?prior.t:0,min(a.t,a.windup+a.active*.65))
 motion.swing={...a,t}
 impact=max(impact,seconds)
}
function advanceSwing(vp,dt){
 const b=motion.swing
 if(state.phase!=='live'){
   if(b&&impact<=0)b.t=min(b.total,b.t+dt)
   return
 }
 const a=vp.swing
 if(!a||!b||a.weapon!==b.weapon||a.index!==b.index||a.counter!==b.counter||a.t<b.t-.09||vp.weapon!==b.weapon){
   motion.swing=a?{...a}:null
   return
 }
 if(impact>0)return
 // Bound extrapolation to one snapshot. Pay back the brief hit pause
 // over recovery rather than jumping to the newest network frame.
 const elapsed=min(a.t+(net ? .05 : 0),b.t+dt*(1+clamp((a.t-b.t-dt)*10,-.28,.72)))
 motion.swing={...a,t:min(a.total,max(b.t,elapsed))}
}
function accent(power,point,cool=false){
 if(contact&&clock-contact.at<.19)return
 contact={power,point,cool,at:clock}
 shake=max(shake,.024*power)
}
function contactFrame(cam,fov,force){
 if(!contact||!force)return 0
 const elapsed=clock-contact.at
 if(elapsed>.135){contact=null;return 0}
 const {point,power}=contact
 contact.x=null
 const d=Graphics.sub(point,[cam.x,cam.y,cam.z])
 const project=v=>Graphics.rotate(v,cam.yaw,-cam.pitch,cam.roll).reduce((n,x,i)=>n+x*d[i],0)
 const depth=project([0,0,1])
 if(depth<=.05)return 0
 const size=h*.5/Math.tan(fov*PI/360)/depth
 const x=w*.5+size*project([1,0,0]),y=h*.5-size*project([0,1,0])
 if(x<0||x>w||y<0||y>h)return 0
 Object.assign(contact,{x,y})
 return power*force*(1-smooth(clamp((elapsed-.019)/.048,0,1)))
}
function drawContact(){
 if(!contact||contact.x==null)return
 const u=clamp((clock-contact.at)/.135,0,1),amp=contact.power*(+$('motion').value/100)
 if(u>=1||!amp)return
 ctx.save();ctx.translate(contact.x,contact.y)
 ctx.globalAlpha=amp*(1-u)**2
 // Broken, tapered rays around the contact point leave the reticle clear.
 for(let i=0;i<13;i++){
   ctx.rotate(2*PI/13+.093*sin(i*43))
   const r=h*(.034+.088*u),end=r+h*(.033+.071*(i*7%13)/13)*(1-u)
   ctx.fillStyle=i%3?'#fffae9':contact.cool?'#65eaff':'#ff8932'
   ctx.beginPath();ctx.moveTo(r,0);ctx.lineTo(end,1);ctx.lineTo(r+4,2+i%4);ctx.fill()
 }
 ctx.restore()
}
// One grunt kill in thirty makes it moan or scream. The roll hashes the death
// event itself, so every client in a room hears the same kill do it.
function gruntWail(e){
 let h=Math.imul((e.target|0)+1,0x9e3779b1)
 for(const v of [e.x,e.y,e.z,e.id])h=Math.imul(h^Math.round((v||0)*1000),0x85ebca6b)^h>>>13
 h=Math.imul(h^h>>>16,0xc2b2ae35);h=(h^h>>>15)>>>0
 if(e.kind==='gimp')return {scream:false,take:h%3}
 return h%30?null:{scream:h%60!==0,take:Math.floor(h/60)%3}
}
// Each local tick or server snapshot contains every pellet of a shot.
// Count only damage the simulation awarded, including overkill clamping.
function recordHit(hits,e,head){
 const {target,zone}=e,weapon=Sim.rig(e.weapon)
 let h=hits.get(target)
 if(!h){
   h={target,weapon,damage:0,kill:false,headshot:false,at:clock}
   hits.set(target,h)
 }
 h.hard||=!!(e.heavy||e.direct||e.counter||e.slam)
 h.damage+=e.damage
 if(!h.zone||head||(!h.headshot&&zone==='body')){
   h.zone=zone;h.headshot=head
   h.label=head?'HEADSHOT':e.reflected?'REFLECT':e.counter?'RIPOSTE':
     weapon==='sword'?e.heavy?'CLEAVE':'SLASH':weapon==='gravity'?e.slam?'SLAM':e.pull?'PULL':'PUSH':
     weapon==='axe'?e.heavy?'SUNDER':'CHOP':weapon==='tome'?'SPELL':weapon==='shuriken'?'SLICED':weapon==='knife'?'PIERCED':
     weapon==='rocket'||weapon==='bomb'?e.direct?'DIRECT':'BLAST':weapon==='claymore'||weapon==='tnt'?'BLAST':(zone||'hit').toUpperCase()
   h.point=[e.x,e.y,e.z]
 }
}
function confirmHits(hits){
 // One audible cue even when a blast catches several fighters.
 const rows=[...hits.values()].sort((a,b)=>b.kill-a.kill||b.headshot-a.headshot||b.damage-a.damage)
 const h=rows[0]
 if(h.kill||h.hard||h.damage>=48||h.weapon==='sword'&&h.damage>=35){
   const weight=h.kill?1:h.hard?.89:clamp(h.damage/100,.48,.85)
   accent(weight,h.point,h.weapon==='gravity'||h.weapon==='tome')
   if(h.weapon==='shotgun'||h.weapon==='sniper')impact=max(impact,.038*weight)
 }
 confirmation={at:clock,rows,duration:range?1.08:h.kill?.88:.64}
 SFX.play('confirm',h.weapon,1,0,{local:true,damage:h.damage,headshot:h.headshot,kill:h.kill})
 for(const row of rows){
   const a=react[row.target]
   a.zone=row.zone
   glint[row.target]=clock+(row.headshot?.124:.09)
   flashes.push(row)
 }
}
// Only sample the floor at shoe contact. A deck overrides the base terrain.
function stepMaterial(a){
 const map=Arena.at(state.map)
 if(map.hazards.some(h=>h.type==='ice'&&abs(h.y-a.y)<.18&&hypot(h.x-a.x,h.z-a.z)<h.r))
   return map.name==='Mirewood'?'water':'ice'
 const support=Arena.boxes.find(b=>abs(b.y+b.h/2-a.y)<.15&&abs(a.x-b.x)<b.w/2+.22&&abs(a.z-b.z)<b.d/2+.22)
 const kind=support?.kind
 if(kind==='planks'||state.map===23)return 'wood'
 if(state.map===21||kind==='sand')return 'earth'
 if(state.map===22||state.map===24)return 'ice'
 if(state.map===25||map.metal)return 'metal'
 if(kind==='kit'&&!['roof','step','wall','sill'].includes(support.part))return 'metal'
 if(kind==='stall'||kind==='timber'||kind==='hut'||kind==='shelf'||kind==='rack'&&map.name==='Crownfall')return 'wood'
 if(map.name==='Hollow House'||map.name==='Night Market'&&a.y>.1)return 'wood'
 if(map.name==='Mirewood'||map.name==='Switchback')return a.y>.1?'wood':map.name==='Switchback'?'earth':'water'
 if(Arena.inFlood(state,a))return 'water'
 if(map.name==='The Pit'&&a.y<.1)return 'earth'
 if(map.name==='Afterburn'||map.name==='Starliner'||map.name==='Cold Storage'||map.name==='The Press'||
    map.name==='Last Train'&&kind!=='floor'||map.name==='Bell Foundry'&&a.y>.1)return 'metal'
 return 'stone'
}
const soundTracks=new Map()
let nextProbe=0
function listener(){
 const p=state.players[me]
 return p.hp?p:state.grunts?.find(g=>g.id===p.possessing&&g.hp)||state.players[spectating]||p
}
function spatialSteps(vp,live,prev,phase,dt){
 if(!live||!vp.hp||paused)return
 const head={x:vp.x,y:vp.y+vp.eye,z:vp.z}
 if(clock>=nextProbe){
   nextProbe=clock+.21
   // Five short rays are enough to distinguish a roofed passage from a plaza.
   let enclosure=Sim.visible(head,{...head,y:head.y+12})?0:.56
   for(const side of [-8,8]){
     if(!Sim.visible(head,{...head,x:head.x+side}))enclosure+=.11
     if(!Sim.visible(head,{...head,z:head.z+side}))enclosure+=.11
   }
   SFX.enclosure?.(enclosure)
 }
 if(!vp.socks&&Math.floor(prev/PI)!==Math.floor(phase/PI))
   SFX.play('step',null,vp.sprinting?.46:.38,0,{material:stepMaterial(vp),local:true,grunt:vp.grunt,sprinting:vp.sprinting})
 const heading=vp.id===me||vp.grunt?yaw:vp.yaw
 function remote(a){
   if(a===vp||!a.hp||!a.ground||a.slide||a.dash||a.stealth||a.socks||a.waiting||a.absent){
     soundTracks.delete(a.id);return
   }
   const x=a.x-vp.x,z=a.z-vp.z,y=a.y-vp.y,d=hypot(x,z,y)
   const limit=a.grunt?8:a.sprinting?22:16
   if(d>=limit||hypot(a.vx,a.vz)<1.4){soundTracks.delete(a.id);return}
   // Integrate rendered distance. Ignore teleports, duplicate snapshots
   // and interpolation pauses instead of playing every missed footfall.
   let track=soundTracks.get(a.id)
   if(!track){soundTracks.set(a.id,{x:a.x,z:a.z,travel:0});return}
   const stride=hypot(a.x-track.x,a.z-track.z)
   track.x=a.x;track.z=a.z
   if(stride>dt*30+.55){track.travel=0;return}
   track.travel+=stride
   const length=a.grunt?.97:a.sprinting?2.45:2.02
   if(track.travel<length)return
   track.travel%=length
   const pan=(x*cos(heading)-z*sin(heading))/(d+.15)
   const opts={material:stepMaterial(a),sprinting:a.sprinting,grunt:a.grunt,distance:d,
     behind:x*sin(heading)+z*cos(heading)<0,occluded:!Sim.visible(head,{x:a.x,y:a.y+.4,z:a.z})}
   const gain=(a.grunt?.37:a.sprinting?.91:.74)*(1-d/limit)**1.25
   SFX.play('step',null,gain,pan,opts)
 }
 for(const a of state.players)remote(a)
 for(const a of state.grunts||[])remote(a)
}
function events(list){
 const p=state.players[me],sounds=new Set(),hits=new Map()
 const ear=listener(),heading=ear===p||ear.grunt?yaw:ear.yaw
 let pressureOrigin=null
 for(const e of list){
   // A weapon fires, flashes and sounds like its rig. Names use e.weapon.
   const {type,id,target,x,y,z}=e,weapon=Sim.rig(e.weapon),local=id===me,blade=!!Sim.stats[weapon]?.blade
   const head=e.zone==='head'&&!e.friendly
   // The thrower already heard their own glint from prediction.
   if(type==='ready'&&local)continue
   let r=hypot(x-ear.x,z-ear.z),pan=((x-ear.x)*cos(heading)-(z-ear.z)*sin(heading))/(r+.1)
   if(state.horde&&hordeEvent(e,r,pan))continue
   if(type==='environment'){
     const impact={bumper:['#fff256','bell'],toast:['#ffbe36','spring'],petals:['#ffa5da','portal'],nugget:['#ffcf34','pickup'],surge:['#5efffa','spark']}[e.kind]
     if(impact){
       burst([x,y+.65,z],16,impact[0],6)
       SFX.play(impact[1],null,.72,pan,{distance:r})
       if(local&&(e.kind==='surge'||e.kind==='bumper'))shake=.026
     }else if(e.kind==='puck'){
       burst([x,y,z],12,'#8aefff',5)
       SFX.play('impact',null,.76,pan,{material:'metal',distance:r})
       if(target===me){shake=.028;chill=.65}
     }else if(e.kind==='train'||e.kind==='tide'){
       burst([x,y+.37,z],10,e.kind==='train'?'#ffeeab':'#68ecff',4)
       SFX.play(e.kind==='train'?'slam':'step',null,.78,pan,{material:'water',distance:r})
       if(local&&e.kind==='train')shake=.032
     }else if(local)SFX.play(e.kind==='signal'?'signal':'jet',null,e.kind==='signal'?.13:.42)
     continue
   }
   if(type==='recall'){
     for(const to of [false,true])portals.push({at:clock,to,x:to?e.tx:x,y:to?e.ty:y,z:to?e.tz:z})
     if(local||e.attacker===me)recallCue={at:clock,local,x:e.tx,z:e.tz}
   }
   if(type==='breakGuard'){
     burst([x,y,z],12,e.loss?'#ff5544':'#ffdf83',5)
     if(local){guardCue={at:clock,color:e.loss?'#ff5544':gold};shake=.032;motion.clash=1
       toast(e.win?'GUARD BROKEN   /   STRIKE':e.loss?'STAGGERED':'BREAK',.61)}
   }
   if(type==='heal'){
     if(local){healedAt=clock;healing=e.amount;SFX.play('siphon',null,.64)}
     burst([x,y,z],12,'#67ff9a',3);continue
   }
   if(type==='gruntSwipe'){
     if(local&&e.damage){damage=max(.14,damage);shake=max(.009,shake);markBearing(p,e,e.grunt,e.damage,e.fireball?'burn':'claw')}
     if(e.cuffed){
       SFX.play('cuff',null,local?1:min(.79,6/(1+r)),pan)
       if(local){shock=-4;switching=0;motion.ads=0}
     }else if(!e.fireball)SFX.play('punch',null,local?.7:min(.55,4/(1+r)),pan)
     continue
   }
   if(type==='spit'||type==='cinder'||type==='swell'||type==='uncuff'){
     burst([x,y,z],type==='cinder'?16:9,type==='swell'?'#ff578a':type==='uncuff'?'#d2f2ff':'#ff8d2b',4)
     if(type==='uncuff'&&local)switching=.53
     SFX.play(type,null,local?1:min(.84,7/(1+r)),pan,{distance:r})
     continue
   }
   if(type==='gruntHit'||type==='gruntDeath'){
     const kill=type==='gruntDeath'
     if(!kill&&target===p.possessing&&ear.grunt)markBearing(ear,state.players[id],id,e.damage,'hit')
     burst([x,y,z],kill?22:6,kill?'#80ffa6':'#ffb05b',kill?6:3)
     glint[target]=clock+.09
     if(local){
       if(!kill){react[target]??={};recordHit(hits,e,head)}
       else if(hits.has(target))hits.get(target).gruntKill=true
     }
     if(kill){
       if(state.horde&&local)Codex.kill(e.weapon)
       SFX.play('fragment',null,min(.62,6/(1+r)),pan)
       const wail=gruntWail(e)
       if(wail)SFX.play('wail',null,min(1,11/(1+r)),pan,{distance:r,...wail})
     }
     continue
   }
   if(type==='deploy'){
     burst([x,y,z],24,Wild.color(weapon),7)
     if(local)shock=weapon==='orbit'?-4:2
   }
   if(type==='field'){
     waves.push({...e,at:clock,life:e.action==='pull'?.42:e.action==='grapple'?.26:.205})
     const b=[e.tx,e.ty,e.tz],pull=e.action==='pull'||e.action==='grapple'
     if(e.action!=='miss'){
       burst(b,14,pull?'#c59cff':'#68efff',5)
       flash=[...b,-2.7]
       for(const s of particles){
         const delta=Graphics.sub(s.pos,b)
         if(hypot(...delta)>2.5)continue
         const dir=Graphics.unit(pull?Graphics.sub([x,y,z],s.pos):Graphics.sub(s.pos,[x,y,z]))
         s.v=Graphics.add(s.v,Graphics.mul(dir,pull?16:12))
       }
     }
     if(target===me||local&&e.action==='grapple'){
       chill=.88;shock=pull?-5:7;shakeRoll=pan*.091
     }
     continue
   }
   if(type==='pressure'||type==='flyby'){
     if(target!==me)continue
     if(type==='pressure')pressureOrigin=e
     const force=e.strength
     if(type==='flyby'){
       SFX.play('flyby',weapon,1,pan,e)
       shakeRoll+=pan*.048*force;heat=max(heat,force*.34)
     }else{
       shock=max(shock,force*11);heat=max(heat,force)
       shakeRoll+=pan*.14*force;dip=max(dip,.128*force);shake=max(shake,force*.058)
     }
     continue
   }
   if(type==='slam'){
     burst([x,y,z],24,'#6bffff',12);flash=[x,y,z,-3.6]
     if(target===me){shock=-7;chill=1;dip=.13}
   }
   if(type==='return'&&local)toast('ROCKET RETURN',.52)
   if(type==='boom'||type==='breakProp')r=hypot(r,y-ear.y-ear.eye)
   const own=type!=='boom'&&type!=='breakProp'&&(local&&type!=='impact'||target===me)
   Wild.event(e,pan,r)
   let key=type+id+(head?'head':'')
   if(!sounds.has(key)&&!['trace','start','end','go'].includes(type)){
     const metal=blade||type==='impact'&&y<2.5&&abs(x)<7&&abs(z)<8
     const source=type==='land'||type==='slide'||type==='dash'||type==='jump'?{x,y:y+.28,z}:e
     const opts={...e,local:own,distance:r,material:e.material||(metal?'metal':'stone'),headshot:head,incoming:target===me,
       behind:!own&&((x-ear.x)*sin(heading)+(z-ear.z)*cos(heading)<0),
       occluded:!own&&!Sim.visible({x:ear.x,y:ear.y+ear.eye,z:ear.z},source)}
     const gain=own||type==='bell'||type==='boom'&&r<6.5?1:clamp(6/(r+5),.12,.8)
     const lateral=local&&(type==='wall'||type==='wallStep'||e.kick)?e.side*.67:0
     if(!e.friendly||!local||type!=='hit')SFX.play(type,weapon,gain,own?lateral:pan,opts)
     sounds.add(key)
   }
   if(type==='end'){
     endTime=clock
     if(!range)SFX.play(won(id)?'victory':'defeat',null,.54)
   }
   // The countdown names the arena. Solo respawns still get the toast.
   if(type==='start'){resetCamera();clearInput();if(state.phase!=='countdown')toast(Arena.at(state.map).name,1.35);continue}
   if(type==='shoot'){
     const melee=blade||weapon==='fists'
     if(weapon==='bloom')flash=[x,y,z,-2]
     else if(!melee&&!['knife','shuriken','bomb','claymore','tnt','spikes'].includes(weapon))flash=[x,y,z,weapon==='tome'?-3:weapon==='smg'?.66:weapon==='sniper'?3.3:weapon==='shotgun'?2.2:weapon==='gravity'?-2:weapon==='rocket'?3:1.3]
     const a=react[id]??={};a.shot=clock
     if(local){
       motion.age=0;motion.heavy=!!e.alt;motion.roll=(Math.random()-.5)*1.35
       if(!melee){
         const power=({bass:2.12,camera:.14,elephant:3.39,microwave:.18,blower:-.19,crossbow:.77,minigun:.27,wand:-.53,staff:1.16,scroll:-.9,chrono:-.64,spring:.5,storm:e.alt?1.37:.37,tow:-1.23,tar:.49,mortar:2.68,smg:.24,rifle:.48,sniper:2.61,bomb:.59,knife:.29,shuriken:.14,claymore:.12,tnt:e.detonate?.3:.12,tome:e.alt?-1.45:-.9,pistol:.72,shotgun:2.46,rocket:2.08,gravity:e.alt?-.55:1.35}[weapon]||1)*(1-.42*(e.brace??motion.ads))*(e.airborne?1.12:1)
         recoilRate=e.recoil?(weapon==='sniper'?24:weapon==='rocket'?21:26):30
         // Integrate an angular spring. The shot and camera use the same axis.
         impulseY+=3.43*power;impulseX+=1.04*motion.roll*power
         shakeRoll+=.024*motion.roll*power;shake=max(shake,.011*abs(power))
         if(e.recoil){
           dip=max(dip,min(.085,e.recoil*.005))
           shakeRoll+=.012*power*(motion.roll>0?1:-1)
         }
         if(weapon==='bloom')shock=4
         if(weapon==='shotgun')shock=6
         if(weapon==='rocket')shock=5.4
         if(weapon==='mortar'){shock=7;shakeRoll+=.04;dip=.083}
         if(weapon==='tow')shock=-4.4
         if(weapon==='chrono')chill=.23
         if(weapon==='sniper')shock=2.6
         if(weapon==='tome'){chill=.42;shock=e.alt?-6:-2}
         if(weapon==='gravity')shock=e.alt?-3:4
         kick=e.recoil?1+min(.16,e.recoil*.012):1
         if(p.ammo===0&&weapon!=='bloom')SFX.play('empty',weapon,.45)
       }
     }
   }
   if(type==='slash'&&local){
     shakeRoll=(e.index===2?-1:1)*(e.heavy?.06:.039)
     dip=e.heavy?.027:.009
   }
   if(type==='trace'){
     const dx=e.tx-x,dy=e.ty-y,dz=e.tz-z
     const u=clamp(((p.x-x)*dx+(p.y+p.eye-y)*dy+(p.z-z)*dz)/(dx*dx+dy*dy+dz*dz+.001),0,1)
     if(!local&&u<.97&&!sounds.has('whiz')&&hypot(x+u*dx-p.x,y+u*dy-p.y-p.eye,z+u*dz-p.z)<1.16){
        SFX.play('whiz',weapon,.88,pan);sounds.add('whiz')
     }
     const prism=weapon==='prism',gold=weapon==='coin'&&e.bounce
     const color=prism?(e.bounce?'#ff67e4':'#86feff'):gold?'#ffdf45':
       Wild.styleTint(e.mod)||(['hive','balloon','duo'].includes(weapon)?Models.tones[weapon]:weapon==='shotgun'?'#ffb465':'#fff2be')
     beams.push({a:[x,y,z],b:[e.tx,e.ty,e.tz],id:e.bounce?-1:id,
       life:prism||gold?.154:weapon==='sniper'?.15:weapon==='shotgun'?.039:.061,color,
       size:prism||gold?.033:weapon==='sniper'?.03:weapon==='shotgun'?.009:.015,
       left:weapon==='duo'&&state.players[id]?.leftGun})
   }
   if(type==='impact'){
     const origin=[x,y,z]
     if(particles.length<95)burst(origin,blade?15:weapon==='shotgun'?3:7,'#ffbd5d',blade?7:4.4)
     if(local&&blade){
       motion.clash=1;freezeBlade(p,.068);shake=.019;toast('Blade stopped',.44)
     }
     const a=state.players[id],n=Graphics.unit([a.x-x,a.y+a.eye-y,a.z-z])
     if(!blade&&weapon!=='fists')marks.push({v:Graphics.add(origin,Graphics.mul(n,.012)),at:clock})
   }
   if(type==='boom'){
     for(const rag of fall)if(rag)Ragdoll.blast(rag.body,e)
     waves.push({...e,at:clock,life:e.child?.35:.57})
     burst([x,y,z],e.child?9:39,weapon==='coin'?'#ffbd21':'#ff7626',e.child?6:10);burst([x,y,z],e.child?4:16,'#fff09e',7)
     if(weapon==='coin'&&r<12){shake=max(shake,.026);shock=4}
     if((weapon==='godhammer'||weapon==='eclipse')&&r<16){
       shake=max(shake,.043);shock=weapon==='godhammer'?11:-6;dip=.088
     }
     flash=[x,y,z,weapon==='godhammer'?-8:5.5]
   }
   if(type==='hit'){
     if(e.friendly&&(local||target===me)){
       const who=humanName(local?target:id)
       crossfire={until:clock+.9,label:'FRIENDLY FIRE   /   '+(local?'HIT ':'FROM ')+who}
     }
     glint[target]=clock+(head?.077:.044)
     const a=react[target]??={}
     a.hit=clock;a.zone=e.zone;a.side=pan<0?-1:1
     if(particles.length<110)burst([x,y,z],head?17:blade?14:6,head?'#ffca48':'#ff4928',head?7:4)
     if(target===me){
       damage=min(.82,damage+.135+e.damage/133);shake=max(shake,.024)
       const splash=pressureOrigin?.id===id&&pressureOrigin.weapon===weapon&&!e.direct
       if(splash||id!==me&&!e.burn&&weapon!=='spikes')
         markBearing(p,splash?pressureOrigin:state.players[id]||state.grunts?.[id-4],id,e.damage,splash?'blast':head?'head':'hit')
       pressureOrigin=null
     }
     if(weapon==='shotgun'&&target===me){
       const shooter=state.players[id]
       if(hypot(shooter.x-x,shooter.z-z)<6)shock=min(6,shock+.72)
     }
     if(local&&target!==me){
       if(!e.friendly)recordHit(hits,e,head)
       if(blade)freezeBlade(p,e.heavy?.075:.041)
       else impact=max(impact,head?.04:.016)
     }
   }
   if(type==='death'){
     burst([x,y,z],33,teams[target],7)
     // Gory deaths spray blood and scraps on top of the usual burst.
     if(e.gib){burst([x,y+.5,z],70,'#c2141c',12);burst([x,y+.5,z],30,'#6e0a10',8)}
     const body=state.players[target]
     fall[target]={at:clock,body:Ragdoll.create(body,e.impulse||body.death?.impulse,$('breakup').checked)}
     if(target===me&&id!==me&&state.players[id]?.hp){
       // Frame a fixed pose from the lethal event, never track a hidden opponent.
       const attacker=state.players[id]
       fall[target].attacker={...attacker,swing:attacker.swing&&{...attacker.swing}}
     }
     if(state.horde){
       if(target!==me)toast(humanName(target)+' DOWN   /   HOLD E NEARBY',2)
       continue
     }
     const entry=feedEntry(id,target,e.weapon,head,e.tally,e.stoneShatter)
     // The Codex tallies each weapon's kills from real matches only.
     if(local&&target!==me&&!range)Codex.kill(e.weapon)
     feed.unshift({...entry,time:clock+feedLife});roundKills.push(entry)
     if(local&&target!==me){
       const h=hits.get(target)
       if(h)h.kill=true
       impact=max(impact,blade?.086:.049)
     }
   }
   if(type==='parry'||type==='guard'){
     if(particles.length<105)burst([x,y,z],19,'#fff4b0',7)
     if(local||target===me){
       accent(type==='parry'?.95:.63,[x,y,z],true)
       guardCue={at:clock,color:type==='parry'?'#80ffec':target===me?gold:'#ff7848'}
       shake=.027;motion.clash=1;freezeBlade(p,.055)
       if(type==='parry'&&target===me)noticeTime=0
       else toast(type==='parry'?'PARRIED':e.clash?'CLASH':'BLOCKED',.34)
     }
   }
   if(type==='jump'&&e.pad){
     burst([x,y,z],24,({boost:'#ffb546',portal:'#d483ff',stream:'#69ffdf'})[e.travel]||'#68efff',9)
     if(local){
       shock=e.travel==='portal'?-8:8
       if(e.travel==='portal'){chill=.64;stair=stairVel=0;stairFoot=null;prevPose=null}
       if(hintsOn())toast(({boost:'Speed strip',portal:'Gate',stream:'Updraft'})[e.travel]||'Launch pad',.56)
     }
   }
   if(local&&type==='hit'&&weapon==='lava'){heat=.72;toast('Molten vent',.46)}
   if(type==='bell'){ring=clock;shake=.036;toast('Bell shockwave',1)}
   if(type==='wall'||type==='wallStep'){
     if(local)wallPulse=1
     if(particles.length<110)burst([x-e.nx*.32,y+.42,z-e.nz*.32],7,'#ffb44c',2.8)
   }
   if(type==='dash'||type==='slide'){
     if(particles.length<110)burst([x,y+.14,z],14,type==='slide'?'#e3a364':'#abced4',3.6)
   }
   if(local&&type==='land')dip=min(.12,(e.force||10)*.0064)
   if(local&&type==='jump'&&e.kick){shakeRoll=-e.side*.205;dip=.059}
   if(local&&type==='slide'){dip=.086;shake=.013}
   if(type==='pickup'||type==='swap'){
     const a=react[id]??={};a.draw=clock;delete a.shot
     if(local){
       switching=1;motion=reaction();kick=0;motion.swapping=type==='swap'
       if(motion.swapping)motion.previous={weapon:p.backup,ammo:p.backupAmmo}
     }
   }
   if(type==='breakProp'||type==='chip'){
     const b=Arena.at(state.map).props[e.slot]
     if(type==='breakProp')marks=marks.filter(m=>abs(m.v[0]-x)>b.w/2+.09||abs(m.v[1]-y)>b.h/2+.09||abs(m.v[2]-z)>b.d/2+.09)
     const color=e.material==='metal'?'#ff8151':e.material==='wood'?'#f0aa68':'#91efff'
     if(particles.length<145)burst([x,y,z],type==='chip'?5:25,color,type==='chip'?3:8)
     if(type==='breakProp')waves.push({...e,at:clock,life:.67,color})
   }
   if(type==='armorBreak'){
     // Plates fly off the vest. The model stops drawing it at zero armour.
     burst([x,y,z],22,'#9fb3dd',6.5);burst([x,y,z],8,'#dc943b',4.5)
     if(target===me)toast('Armour broken',1.1)
   }
   if(e.playerKick||e.mantle||e.chain){
     if(particles.length<108)burst([x,y,z],10,e.playerKick?'#ffaf64':'#6fffe9',4)
     if(local){
       if(e.playerKick){shock=6;shake=.025}
       if(e.mantle)dip=e.climb?.11:.073
       if(e.chain)shock=4
       if(hintsOn())toast(e.playerKick?'Rebound':e.climb?'Climb':e.mantle?'Mantle':'Wall chain',.47)
     }
   }
   // The second jump puffs a ring of air under the feet.
   if(type==='jump'&&e.air){
     if(particles.length<120)burst([x,y+.1,z],14,'#83eeff',5)
     if(local)dip=.05
   }
 }
 if(hits.size)confirmHits(hits)
}
// Effects use the authoritative contact point. Age is visual time only.
let waves=[],shock=0,heat=0,chill=0
function drawWaves(g,cam){
 const {unit,add,mul,sub,cross}=Graphics
 waves=waves.filter(w=>clock-w.at<w.life).slice(-16)
 for(const w of waves){
   const age=clock-w.at,u=age/w.life,v=1-u
   const {x,y,z,action,id,target}=w
   if(w.type==='breakProp'){
     const b=Arena.at(state.map).props[w.slot]
     for(let i=0;i<12;i++){
       const k=i*2.4,drop=y+b.h*.34*sin(i*7)+age*(2.8+i%4)-13*age*age
       if(drop<.04)continue
       g.box(x+cos(k)*(age*3+b.w*.3),drop,z+sin(k)*(age*3+b.d*.3),.14*v,.35*v,.045*v,w.color,2,k,age*11,k-age*5)
     }
     continue
   }
   if(w.type==='boom'){
     // First the pressure front, then incandescent lobes cooling to cinders.
     const t=min(1,age/(w.child?.16:.235)),radius=.25+(w.radius||(w.child?3.15:w.weapon==='bomb'?5.35:6.25))*t*(1.6-.6*t)
     if(t<1){
       const point=(i,r)=>[x+cos(i*PI/20)*r,y+.06+.12*sin(i*PI/10)*t,z+sin(i*PI/20)*r]
       for(let i=0;i<40;i++){
         if(t>.48&&i%4===1)continue
         const thick=(1-t)*.145
         const color=Sim.relics[w.weapon]?.color
         g.bar(point(i,radius),point(i+1,radius),thick,thick*.49,color||(i%3?'#ffb03a':'#ffe789'),4)
       }
     }
     if(w.weapon==='coin'){
       for(let i=0;i<26;i++){
         const a=i*2.4,k=(1-(1-u)**3)*(.36+.35*sin(i*8)),r=w.radius*k
         const v=1-u
         g.group([x+cos(a)*r,y+u*(5+2.3*cos(i*7)-6*u),z+sin(a)*r],a+u*9,u*17,i,v,()=>{
           g.cyl(0,0,0,.158,.158,.05,8,'#ffd242',4)
           g.cyl(0,0,0,.121,.121,.064,8,'#d57a14',2)
         })
       }
       continue
     }
     if(Sim.relics[w.weapon]){
       const hammer=w.weapon==='godhammer',c=Wild.color(w.weapon)
       for(let i=0;i<28;i++){
         const a=i*2.4,dist=radius*(.62+.38*sin(7*i)),v=1-u
         const point=(r,h)=>[x+cos(a)*r,y+h,z+sin(a)*r]
         const high=(3+sin(i*3.7)*2)*Math.sin(PI*u)
         const mid=point(.64*dist,.36+high*.29)
         g.bar(point(dist*.21,0),mid,.08*v,.096*v,hammer?'#e6fcff':'#ffb2fc',4)
         g.bar(mid,point(dist,high),.067*v,.104*v,c,4)
         g.box(...point(dist,high),.153*v,.393*v,.22*v,i%4?c:'#403355',i%4?4:2,a,clock*6,a)
       }
       continue
     }
     for(let i=0;i<(w.child?6:14);i++){
       const angle=i*2.4,k=u*(1+.34*sin(5*i))
       if(k>=1)continue
       const out=(1-(1-k)**6)*(i%3?.98:1.43)
       const size=(w.child?.62:1)*(.5+.29*cos(i*9))*(1-k*k)*min(1,.52+14*k)
       const pos=[x+cos(angle)*out-w.dx*.24,y+out*(.35+sin(i*7)*.56)+k*1.35-w.dy*.22,z+sin(angle)*out-w.dz*.24]
       const color=k<.12?'#fff4a3':k<.26?'#ff9628':k<.44?'#fa4114':k<.55?'#873b26':'#494145'
       g.group(pos,angle,k*3,angle,size,()=>g.instance('blast'+color,m=>{
         const mat=k<.12?4:k<.26?7:k<.44?4:0
         m.cyl(0,-.44,0,.29,1,.88,7,color,mat)
         m.cyl(0,.44,0,1,.25,.88,7,color,mat)
       }))
     }
     continue
   }
   // Keep a tether attached to a moving actor, but leave a shove at its release point.
   const inward=action==='pull'||action==='grapple'||action==='miss'
   const q=state.players[target],p=state.players[id]
   const tip=Graphics.rotate([.16,-.13,.69],cam.yaw,-cam.pitch,0)
   const a=id===me?add([cam.x,cam.y,cam.z],tip):[p.x,p.y+p.eye-.14,p.z]
   const b=q&&inward?[q.x,q.y+q.eye*.78,q.z]:[w.tx,w.ty,w.tz]
   const axis=sub(b,a),n=unit(axis),right=unit(cross(n,abs(n[1])>.97?[1,0,0]:[0,1,0])),up=cross(n,right)
   const color=action==='return'?'#ffe583':inward?'#c19bff':'#54faff'
   const at=(along,r,angle)=>add(add(a,mul(axis,along)),add(mul(right,r*cos(angle)),mul(up,r*sin(angle))))
   if(action==='grapple'||action==='pull')g.bar(a,b,.021*v,.021*v,'#c8fcff',4)
   for(let j=0;j<3;j++){
     const f=clamp(u*1.42-j*.2,0,1)
     if(f===0||f===1)continue
     const along=inward?1-f:f,r=(.055+along*(inward?.58:1.24))*(action==='miss'?.45:1)
     for(let i=0;i<16;i++){
       if(i%4===3)continue
       const angle=i*PI/8+f*(inward?3:-3)+j*.32
       const pt=a=>at(along,r,a),thick=(.022+.042*along)*v
       g.bar(pt(angle),pt(angle+PI/8),thick,thick,i%4?color:'#e8ffff',4)
     }
   }
 }
}
function effects(g,cam,dt){
 // Two gates mark both ends of a recall, with reversed spirals at arrival.
 portals=portals.filter(q=>clock-q.at<1.28).slice(-8)
 for(const q of portals){
   const age=(clock-q.at)/1.28,c=q.to?'#7bfff3':'#e38aff'
   const radius=.14+.63*Math.pow(sin(age*PI),.35),angle=Math.atan2(cam.x-q.x,cam.z-q.z)
   g.group([q.x,q.y,q.z],angle,0,(q.to?1:-1)*age*4,1,()=>{
     const pt=(a,k=1)=>[cos(a)*radius*k,sin(a)*radius*k,.01]
     for(let j=0;j<18;j++){
       const a=j*PI/9
       g.bar(pt(a),pt(a+.321),.041,.048,j%3?c:'#fffad8',4)
       if(j%3===0)g.bar(pt(a,1.29),pt(a+.74,.55),.02,.024,c,4)
     }
   })
 }
 for(const pad of state.restock||[]){
   if(hypot(cam.x-pad.x,cam.z-pad.z)>17)continue
   const n=12*(1-pad.left/Sim.restockTime(pad.type))
   for(let i=0;i<12;i++){
     const a=i*PI/6
     g.box(pad.x+.56*sin(a),pad.y+.034,pad.z+.56*cos(a),.226,.02,.047,i>=n?'#343e51':pad.left?'#ffb34b':'#8b8097',i>=n?0:4,a)
   }
 }
 drawWaves(g,cam)
 Wild.draw(g,cam)
 // A short spray in the plane facing the view, depth-tested against cover.
 flashes=flashes.filter(h=>clock-h.at<.145)
 for(const h of flashes){
   const age=(clock-h.at)/.145, size=(h.headshot?.49:.34)*(h.kill?1.28:1)
   const center=Graphics.add(h.point,Graphics.mul(Graphics.unit([cam.x-h.point[0],cam.y-h.point[1],cam.z-h.point[2]]),.09))
   for(let i=0;i<9;i++){
     const angle=i*2*PI/9+.32, length=size*(1+.23*sin(i*7))
     const axis=Graphics.rotate([cos(angle),sin(angle),0],cam.yaw,-cam.pitch,0)
     const at=t=>Graphics.add(center,Graphics.mul(axis,t*length))
     const width=(1-age)*.032
     g.bar(at(.13+age),at(.68+.46*age),width,width,i%2?'#fffbe5':h.headshot?'#ffbf28':'#ff6c32',4)
   }
 }
 marks=marks.slice(-52).filter(m=>clock-m.at<7)
 for(const m of marks){
   g.box(...m.v,.051,.046,.048,'#1f1b19',0,m.at,m.at)
   if(clock-m.at<.32)g.box(...m.v,.036,.059,.035,'#fd8a22',4,m.at+.8,.11)
 }
 for(const a of beams){
   if(a.id===me){
     const v=Graphics.rotate([(a.left?-.15:.15)*(1-motion.ads),-.124+.091*motion.ads,.66],cam.yaw,-cam.pitch,0)
     a.a=[cam.x+v[0],cam.y+v[1],cam.z+v[2]]
   }
   g.bar(a.a,a.b,a.size,a.size,a.color,4);a.life-=dt
 }
 beams=beams.filter(b=>b.life>0)
 for(const s of particles){
   s.life-=dt;s.v[1]-=15*dt
   for(let i=0;i<3;i++)s.pos[i]+=s.v[i]*dt
   const k=s.size*Math.min(1,s.life*6)
   g.bar(s.pos,Graphics.add(s.pos,Graphics.mul(s.v,-.024)),k*.48,k*.48,s.color,4)
 }
 particles=particles.filter(a=>a.life>0&&a.pos[1]>0).slice(-144)
 if(ring>=0&&clock-ring<.47){
   const r=(clock-ring)*38
   const pt=i=>[r*sin(i*PI/24),1.2,r*cos(i*PI/24)]
   for(let i=0;i<48;i++)g.bar(pt(i),pt(i+1),.08,.094,'#ffbc46',4)
 }
}
const cream='#fff2d9',gold='#ffbd43',dark='#090f19db',glass=Wild.glass
// Bottom HUD panels (health, weapon) share one height and baseline.
const panelTop=H=>H-119,panelHeight=85
const font=(size,style='mono')=>ctx.font=style==='mono'?'bold '+size+'px "SF Mono",Consolas,monospace':'italic 900 '+size+'px Impact,"DIN Condensed",sans-serif'
const textWidth=(text,size,style)=>{font(size,style);return ctx.measureText(text)?.width||0}
function txt(text,x,y,size,color=cream,align='center',style='mono'){
 font(size,style)
 ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color
 ctx.shadowColor='#040910df';ctx.shadowBlur=5;ctx.shadowOffsetY=2
 ctx.fillText(text,x,y);ctx.shadowBlur=ctx.shadowOffsetY=0
}
// Centre the ink itself on x,y. A 'middle' baseline centres the em box, which
// leaves capitals sitting low, and an italic face leans right of its anchor.
function inkTxt(text,x,y,size,color=cream,style='mono'){
 // Bounds are measured against the alignment in force, so set it first.
 font(size,style);ctx.textAlign='left';ctx.textBaseline='alphabetic'
 const m=ctx.measureText(text)
 if(!m||m.actualBoundingBoxAscent==null)return txt(text,x,y,size,color,'center',style)
 ctx.fillStyle=color
 ctx.shadowColor='#040910df';ctx.shadowBlur=5;ctx.shadowOffsetY=2
 ctx.fillText(text,x+(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2,y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2)
 ctx.shadowBlur=ctx.shadowOffsetY=0
}
function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
// Make the visible scoreboard and personal state available to screen readers.
let lastLabel=''
// A silhouette lit at the confirmed hit zone remains legible at a glance.
const hitParts=Object.entries({
 head:'M-4-17H4L6-14V-10L3-7H-3L-6-10V-14Z',
 body:'M-5-6H5L6 0L4 6H-4L-6 0Z',
 arm:'M-7-6L-10-4L-12 4L-9 6L-7 0ZM7-6L10-4L12 4L9 6L7 0Z',
 leg:'M-5 7H-1V17H-6ZM1 7H5L6 17H1Z'
}).map(([zone,path])=>[zone,new Path2D(path)])
function zoneBadge(h,x,y,color){
 ctx.save();ctx.translate(x,y);ctx.shadowBlur=4;ctx.shadowColor='#070b17';ctx.lineJoin='round'
 for(const [part,path] of hitParts){
   const active=(h.zone||'body')===part
   ctx.lineWidth=active?2.6:2;ctx.strokeStyle='#120f1a';ctx.stroke(path)
   ctx.fillStyle=active?color:'#6c7689';ctx.fill(path)
   if(active){
     ctx.lineWidth=1;ctx.strokeStyle=color;ctx.stroke(path)
     if(h.headshot){rect(-2,-13,4,2,'#492008');rect(-1,-14,2,4,'#492008')}
   }
 }
 if(h.gruntKill){
   ctx.fillStyle='#78ffb2';ctx.beginPath();ctx.moveTo(-6,-12);ctx.lineTo(-10,-20);ctx.lineTo(-3,-16)
   ctx.moveTo(6,-12);ctx.lineTo(10,-20);ctx.lineTo(3,-16);ctx.fill()
 }
 ctx.restore()
}
function drawConfirmation(c,X,Y){
 const age=clock-c.at, top=c.rows[0], {headshot,kill}=top
 const pop=(1-clamp(age/.16,0,1))**3
 const markerTime=kill?.41:headshot?.32:.26
 ctx.save()
 ctx.translate(X,Y)
 if(age<markerTime){
   ctx.save()
   ctx.globalAlpha=clamp((markerTime-age)*10,0,1)
   ctx.rotate(PI/4)
   const gap=10+pop*11, len=(kill?19:headshot?16:12)+pop*5
   for(let i=0;i<4;i++){
     ctx.rotate(PI/2)
     rect(-3.4,gap-1.5,6.8,len+3,'#170f15e6')
     rect(-2,gap,4,len,kill?'#ff5537':headshot?'#ffce37':'#ffffff')
     if(headshot||kill)rect(-2,gap,4,6,headshot?'#ffe974':'#fffbee')
   }
   ctx.restore()
 }
 ctx.globalAlpha=clamp((c.duration-age)*6,0,1)
 // Keep the centre clear even in ADS. Stack simultaneous targets only.
 const kills=[]
 for(const [i,h] of c.rows.entries()){
   const y=-40+pop*9-i*39, color=h.headshot?'#ffda55':h.kill?'#ff7854':'#fffbea'
   txt(h.damage,47,y,34+pop*11,color,'left','impact')
   const offset=55+String(h.damage).length*(22+pop*7)
   zoneBadge(h,offset+6,y,h.gruntKill?'#83ffaa':color)
   if(h.kill)kills.push(humanName(h.target))
 }
 if(kills.length){
   const line='ELIMINATED  '+kills.join(' + ')
   const width=line.length*10+32
   rect(-width/2,54,width,31,'#150e18df')
   rect(-width/2,54,4,31,'#ff5138')
   txt(line,0,70,16,'#fff0d6')
 }
 ctx.restore()
}
// Keep direction and timing visible even with camera motion turned off.
function motionHud(p,W,H,X,Y){
 const wall=p.wall,side=p.evade==='left'?-1:p.evade==='right'?1:0
 const elapsed=.72-p.skid
 const moving=p.skid>0&&elapsed<.39
 if(!wall&&!p.skid)return
 const color=wall?'#65faff':gold
 ctx.save()
 if(wall||moving){
   const dir=wall||side,back=p.evade==='back'
   const power=wall?.48+.36*wallPulse:clamp(1-elapsed/.39,0,1)
   ctx.globalAlpha=power*(+$('motion').value/100)
   for(let i=0;i<24;i++){
     const s=dir||((i%2)*2-1)
     const x=s>0?W:0,y=(i*.619%1)*H
     const phase=(clock*3.7+i*.337)%1
     const length=(.025+.085*phase)*W*(wall?.74:1)
     const offset=back?-4:wall?8:0
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-s*length,y+(Y-y)*length/X+offset)
     ctx.strokeStyle=i%4===0?color+'aa':'#ffeddc47';ctx.lineWidth=1.3+phase*1.3;ctx.stroke()
   }
 }
 if(wall){
   ctx.globalAlpha=1
   const x=X+wall*83
   if(hintsOn())txt('WALL RUN',x+wall*15,Y-7,14,color,wall>0?'left':'right')
   if(hintsOn())hint('[SPACE] KICK',x+wall*15,Y+14,11,cream,wall>0?'left':'right')
 }else if(moving&&hintsOn()){
   ctx.globalAlpha=clamp((.39-elapsed)*10,0,1)
   const call=p.evade==='slide'?'SLIDE':p.evade==='back'?'BACKSTEP':side<0?'‹‹  DASH':'DASH  ››'
   txt(call,X+side*93,Y+47,14,color)
 }
 ctx.restore()
}
const lootLabel=()=>(Sim.presets[state.loot]?.name||(state.weapons?state.weapons.length+' weapons':{wild:'map weapons',all:'all weapons'}[state.loot]||state.loot)).toUpperCase()
// Silhouettes share a 72 x 40 view box. Keep their alpha independent of the scene.
const glyphs=Object.fromEntries(Object.entries({
 ...Kit.glyphs,
 godhammer:'M9 7H24V3H48V7H63V25H39V37H43V40H29V37H33V25H9ZM3 5H7V27H3ZM65 5H69V27H65ZM39 6L29 16H35L32 23L43 12H37Z',
 eclipse:'M15 20A21 18 0 1 0 57 20A21 18 0 1 0 15 20ZM21 20A15 13 0 1 0 51 20A15 13 0 1 0 21 20ZM3 30L67 7L69 12L5 35Z',
 gorgon:'M2 20Q35-16 70 20Q35 56 2 20ZM10 20Q35-5 62 20Q35 45 10 20ZM24 20A12 12 0 1 0 48 20A12 12 0 1 0 24 20ZM36 10L40 20L36 30L32 20Z',
 orbit:'M5 16L18 6H39L49 12H26V25H49L39 31H29L25 39H14L16 30L5 23ZM42 19L53 8L64 19L53 30ZM47 19L53 25L59 19L53 13Z',
 disc:'M4 15H25L32 8L35 1L42 6L51 3L54 10L64 13L60 20L64 28L54 29L50 37L41 32L33 37L30 29L23 24H18L13 35H6L9 24H4ZM36 19A7 7 0 1 0 50 19A7 7 0 1 0 36 19Z',
 flask:'M17 30L25 14L28 12V4H43V12L47 14L55 30L52 36H20ZM24 27H48L43 18H29ZM48 9L57 1L54 10L62 14L52 13Z',
 pistol:'M7 7H61V17H44L40 24H30L26 36H11L17 17H7ZM32 17L31 21H38L40 17ZM15 4H20V7H15ZM54 4H58V7H54Z',
 shotgun:'M1 24L21 13H68V18H36L27 24H21L5 35ZM37 20H68V24H37ZM16 10H29V13H16Z',
 rocket:'M6 10H17V12H48L56 6H64V32H56L48 26H36L34 36H25L26 26H17V28H6ZM20 5H35V10H20ZM41 12V26H44V12Z',
 sword:'M5 33L19 25L12 15L17 12L24 21L59 3L70 3L63 12L28 27L32 36L27 38L22 30L8 39Z',
 axe:'M8 36L45 13L40 6L45 2L52 9L60 5L64 9L56 15L66 20Q61 34 42 35L39 29L45 21L11 40Z',
 claymore:'M8 8Q36 1 64 8V26Q36 19 8 26ZM14 12V22Q36 17 58 22V12Q36 7 14 12ZM12 26L5 39H10L17 27ZM60 26L67 39H62L55 27ZM27 3H32V-1H27ZM40 3H45V-1H40Z',
 tnt:'M6 15H54V21H6ZM6 23H54V29H6ZM6 31H54V37H6ZM14 13H46V7H14ZM18 11H42V9H18ZM56 11L66 1L68 3L58 13ZM3 17H6V35H3ZM54 17H57V35H54Z',
 shuriken:'M35 0L42 13L56 19L42 25L36 40L30 26L15 20L29 14ZM32 20A4 4 0 1 0 40 20A4 4 0 1 0 32 20Z',
 knife:'M7 25L21 16L18 12L22 10L26 13L51 1L62 1L54 9L29 18L30 23L26 25L23 21L10 30ZM20 35L34 26L31 23L35 21L39 23L60 14L71 14L63 21L42 28L43 33L39 35L36 31L23 40Z',
 gravity:'M4 12H33L43 3H63L48 10L39 19L48 28L63 35H43L33 26H21L19 37H10L11 26H4ZM52 19L60 11L68 19L60 27Z',
 bomb:'M36 11A14 14 0 1 1 25 11V6H34Q37 0 45 5L43 8Q39 5 36 9ZM53 8L51 1L57 5L64 2L61 9L66 14L58 13L54 18L53 12L47 10Z',
 tome:'M4 6Q20 3 34 11V37Q18 29 4 32ZM68 6Q52 3 38 11V37Q54 29 68 32ZM46 19L53 10L60 18L53 27ZM10 11L28 15V18L10 14ZM10 18L28 22V25L10 21Z',
 smg:'M3 10H9V14H18V9H53V13H68V20H47L50 35H41L37 21H30L26 34H17L19 20H9V27H3ZM25 5H39V9H25Z',
 rifle:'M1 12H19L22 9H46V11H56V15H71V19H48L43 22L49 34L39 37L33 22H28L25 33H17L20 21L1 28ZM24 4H39V8H24Z',
 sniper:'M1 18H18L23 14H45V17H65V15H71V21H44L41 23H33V30H26V23H21L18 31H12L13 24L1 29ZM19 4H24V6H37V3H44V13H37V11H24V13H19Z',
 fists:'M18 9H25V21H18ZM27 5H34V20H27ZM36 4H43V19H36ZM45 7H52V19H45ZM18 23H34V28H47V25H36V21H54L51 31L45 38H26Z',
 // Hazards that can kill but are never carried.
 lava:'M36 1C40 9 49 14 49 25A13 13 0 0 1 23 25C23 18 28 15 30 9C33 15 34 17 36 18C38 12 37 7 36 1ZM36 34A5 5 0 0 0 41 29C41 26 38 24 36 21C34 24 31 26 31 29A5 5 0 0 0 36 34Z',
 spikes:'M6 35L14 9L22 35ZM24 35L36 3L48 35ZM50 35L58 9L66 35ZM2 36H70V40H2Z',
 // Headshot marker for the kill feed, drawn in a 40 x 40 box.
 skull:'M20 2C9 2 3 9 3 18C3 24 6 28 10 30V37H15V33H18V37H22V33H25V37H30V30C34 28 37 24 37 18C37 9 31 2 20 2ZM9 18A5 5 0 1 0 19 18A5 5 0 1 0 9 18ZM21 18A5 5 0 1 0 31 18A5 5 0 1 0 21 18ZM20 22L17.5 27H22.5Z'
}).map(([key,d])=>[key,new Path2D(d)]))
// A weapon without its own silhouette uses its rig's.
for(const w of Sim.weaponOrder())glyphs[w]??=glyphs[Sim.rig(w)]
const icon=(weapon,x,y,size,tint)=>{
   ctx.save();ctx.translate(x,y);ctx.scale(size,size)
   ctx.fillStyle=tint;ctx.shadowColor='#030610';ctx.shadowBlur=5;ctx.shadowOffsetY=2
   ctx.fill(glyphs[weapon],'evenodd');ctx.restore()
 }
// Kill feed, newest on top in the top-right corner. The results card lists
// every kill of the round, oldest first, in roundKills. Each row reads killer,
// a gory verb, victim, weapon silhouette, then a skull for a headshot. A
// self-inflicted death drops the killer and the verb follows the victim. Your
// kills are green and your deaths red. In 2 vs 2 a teammate's kills and deaths
// use duller shades. The rest are grey.
const feedLife=5,feedRows=5
const feedTint={kill:'#1f8a4ae0',allyKill:'#3d6b50d0',death:'#a32828e0',allyDeath:'#7d4444d0',other:'#3a404ccc'}
function feedTone(killer,victim){
 const ally=id=>state.teams&&id!==me&&state.players[id]?.team===state.players[me]?.team
 return victim===me?'death':killer===me?'kill':ally(victim)?'allyDeath':ally(killer)&&killer!==victim?'allyKill':'other'
}
// Verbs by how the kill landed. Relics get their own lines. Hazards keep
// their own lines for a push (by) and a misstep (self). A ~ marks where the
// victim's name goes mid-line; without one the victim follows the verb.
// Self-inflicted lines follow the victim's name.
const gore={
 bloom:['TURNED ~ INTO A HORCRUX','UNBIRTHED','HEXED','DISAPPEARED','SAWED ~ IN HALF','SENT ~ TO AZKABAN','PULLED ~ OUT OF A HAT','MISCAST ~ AS A CORPSE'],
 godhammer:['SMOTE','NAILED ~ TO EARTH','MADE ~ TWO-DIMENSIONAL','SENT ~ TO VALHALLA','GAVE ~ A GOD COMPLEX'],
 eclipse:['SPAGHETTIFIED','STRETCHED','FOLDED ~ INTO A DOT','SUCKED ~ INSIDE OUT','SENT ~ PAST THE HORIZON'],
 gorgon:['GOT ~ STONED','GRAVELLED','MADE ~ A BIRDBATH','CHIPPED ~ TO BITS','MADE ~ CAT LITTER'],
 plug:['UNPLUGGED','REAR-ENDED','BUTT-LAUNCHED','BLEW ~ A NEW ONE','PLUGGED ~ UP'],
 claymore:['TOE-POPPED','SENT ~ HOME IN A BAG','DEMINED','REPLANTED','MADE ~ WATCH THEIR STEP','LEFT ~ LEGLESS'],
 tnt:['DEMOLISHED','PRESSED THE BUTTON ON','BLEW ~ TO KINGDOM COME','WIRED ~ FOR SOUND','DETONATED','SPREAD ~ OVER TWO SUBURBS'],
 shuriken:['GAVE ~ FIVE STARS','GARNISHED','DICED','GAVE ~ A PAPER CUT',"STARRED IN ~'S AUTOPSY"],
 knife:['PINNED','SHANKED','GAVE ~ A BELLY RING','OPENED ~ LIKE MAIL','MADE ~ A PINCUSHION'],
 fists:['FINGERED','NIPPLE TWISTED','FISTED','BITCH SLAPPED','KNUCKLE-FUCKED','FOLDED','MADE ~ SHIT TEETH'],
 fish:['BITCH SLAPPED','BATTERED','TROUTED','MADE ~ SUSHI','SENT ~ TO COD'],
 pan:['PANCAKED','SKILLETED','SCRAMBLED','SEASONED','BANGED ~ LIKE A GONG'],
 whip:['STRETCHED','TOPPED','LASHED','CRACKED','SPANKED ~ INTO ORBIT'],
 microwave:['REHEATED','DEFROSTED','NUKED','LEFT ~ COLD IN THE MIDDLE','MADE ~ GO DING'],
 camera:['SHOT ~ IN RAW','CAUGHT ~ IN 4K','CROPPED ~ OUT','OVEREXPOSED','FRAMED'],
 coin:['CASHED OUT','SHORTCHANGED','MINTED','TIPPED ~ TO DEATH','MADE CHANGE FOR'],
 hive:['GAVE ~ HIVES','POLLINATED','SWARMED','SENT ~ THE BEES','STUNG ~ IN THE DICK'],
 guitar:['SHREDDED','FRETTED','UNPLUGGED','DROPPED ~ TO D','SPLIT ~ IN STEREO'],
 drill:['BORED ~ TO DEATH','SCREWED','REBORED','STRIPPED ~ BARE','DRILLED'],
 star:['SENT ~ BACK','DOUBLE-DIPPED','BOOMERANGED','HIT ~ ON REPEAT','GOT BACK AT'],
 balloon:['POPPED','INFLATED',"RUINED ~'S PARTY",'SENT ~ UP',"BURST ~'S BUBBLE"],
 gravity:['STRETCHED','COMPRESSED','FOLDED ~ INTO A CUBE','INVERTED','CRUSHED'],
 surge:{by:['FRIED','ELECTROCUTED','OVERLOADED','SHORTED','POWERED DOWN'],
   self:['GOT FRIED','BLEW A FUSE','GROUNDED OUT','TOOK THE FULL VOLTAGE','SHORTED OUT']},
 void:{by:['SENT ~ INTO ORBIT','DROPPED ~ INTO THE VOID','EJECTED','GAVE ~ FLYING LESSONS','PUNTED ~ OFF THE MAP'],
   self:['MISSED THE BRIDGE','WALKED OFF THE MAP','FOUND THE VOID','FORGOT TO LAND','FELL OUT OF THE WORLD','COMMIT DIE','LOST TO GRAVITY']},
 head:['SKULLFUCKED',"POPPED ~'S MELON",'LOBOTOMISED',"EVICTED ~'S BRAIN","DELETED ~'S FACE",
   "SPLATTERED ~'S THOUGHTS",'UNBRAINED','TOPPED','OPENED ~ UPSTAIRS',"BLEW ~'S MIND"],
 blade:['GUTTED','UNZIPPED','FILLETED','CIRCUMCISED','PEELED','DEBONED','GELDED','MADE ~ LEAK','SPLIT','PORTIONED','GAVE ~ A SIDE PART'],
 blunt:['FISTED','TENDERISED','PULPED','FOLDED','LIQUEFIED',"REARRANGED ~'S FACE",'MADE ~ SHIT TEETH','BEAT ~ MOIST','BALLBUSTED','FUCKED','FOLDED ~ IN HALF'],
 blast:['AEROSOLISED','REDISTRIBUTED','CONFETTIED','SCATTERED','FERTILISED WITH','ATOMISED','MISTED','MADE ~ EVERYWHERE','REDECORATED WITH','TURNED ~ INTO WEATHER'],
 spray:['MINCED','MULCHED','HOLLOWED OUT','SHREDDED','PERFORATED','PURÉED','UNLOADED INTO','MADE ~ POROUS','MADE ~ A COLANDER','FUCKED'],
 burn:['CREMATED','FLAMBÉED','RENDERED','BLISTERED','SPIT-ROASTED','CRISPED','CARAMELISED','MADE ~ SIZZLE','SERVED ~ WELL DONE','CRACKLED'],
 shot:['PENETRATED','DRILLED','VENTILATED','PLUGGED','PUMPED ~ FULL','PUNCTURED','GAVE ~ HOLES','EUTHANISED','TOOK ~ OUT BACK',"POPPED ~'S CHERRY"],
 self:['SELF-DELETED','FUCKED UP',"DARWIN'D THEMSELVES",'EXPIRED PREMATURELY','FAILED BIOLOGY','BECAME EVIDENCE',
   'MISCALCULATED','VOIDED THEIR WARRANTY','COMMIT DIE','FAILED THE TUTORIAL'],
 lava:{by:['MADE ~ SOUP','BOILED ~ ALIVE','MELTED','MADE GRAVY OF','SLOW-COOKED','FONDUED','MADE SLUDGE OF','STOPPED ~ BUBBLING'],
   self:['BECAME SOUP','BOILED ALIVE','MELTED','BECAME GRAVY','SLOW-COOKED','WENT FONDUE','BECAME SLUDGE','STOPPED BUBBLING']},
 spikes:{by:['MOUNTED','MADE ~ TAKE IT DEEP','KEBABBED','SHAFTED','SPLIT ~ VERTICALLY','SEATED','SPIT-ROASTED','BOTTOMED ~ OUT'],
   self:['GOT MOUNTED','TOOK IT DEEP','BECAME A KEBAB','GOT SHAFTED','SPLIT VERTICALLY','FOUND A SEAT','GOT SPIT-ROASTED','BOTTOMED OUT']}
}
const goreKind={
 trident:'blade',fan:'blade',rapier:'blade',sword:'blade',axe:'blade',scroll:'blade',disc:'blade',
 rings:'blunt',puck:'blunt',hammer:'blunt',flail:'blunt',elephant:'blunt',staff:'blunt',spring:'blunt',tow:'blunt',
 rocket:'blast',bomb:'blast',mortar:'blast',orbit:'blast',storm:'blast',pearl:'blast',bass:'blast',
 shotgun:'spray',smg:'spray',minigun:'spray',blower:'spray',
 flask:'burn',tar:'burn',rod:'burn',prism:'burn'
}
// Seeded only by facts the server stamps on the kill (killer, victim, weapon
// and the victim's death tally), so the corner feed, death screen and recap
// agree, and every client in a room reads the same line for the same kill.
function goreVerb(killer,victim,weapon,head,tally){
 const specific=gore[weapon]
 let pool
 if(specific&&!Array.isArray(specific))pool=specific[killer===victim?'self':'by']
 else if(killer===victim)pool=gore.self
 else if(weapon==='bloom'||Sim.relics[weapon])pool=specific
 else if(head)pool=gore.head
 else pool=specific||gore[goreKind[weapon]]||gore.shot
 let h=2166136261
 for(const c of [killer,victim,weapon,tally|0].join('|'))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0
 return pool[h%pool.length]
}
// The shot that breaks a statue keeps its weapon icon and kill credit.
function feedEntry(killer,victim,weapon,head,tally,stoneShatter){
 return {killer:humanName(killer),victim:humanName(victim),verb:goreVerb(killer,victim,stoneShatter?'gorgon':weapon,head,tally),weapon,
   label:Wild.name(weapon).toUpperCase(),head,self:killer===victim,tone:feedTone(killer,victim)}
}
// Draws one row with its top edge at y. Align 'right' anchors x to the right
// edge, 'center' to the middle. Scale enlarges the whole row.
// Blood red verbs, paled on the red rows so they still read.
const blood=tone=>tone==='death'||tone==='allyDeath'?'#ffc4b4':'#ff6a5a'
function feedRow(f,x,y,align='right',scale=1){
 const size=13,verbSize=11,gap=8,pad=10,h=24,art=72*.42,mark=40*.42,glyph=!!glyphs[f.weapon]
 // The verb splits around ~ so the victim can sit mid-line.
 // A possessive right after ~ ("~'S MELON") sticks to the victim's name.
 let [pre,post='']=(f.verb||'').split('~').map(t=>t.trim()),victim=f.victim
 const own=post.match(/^'\S*/)?.[0]
 if(own){victim=victim==='YOU'&&own==="'S"?'YOUR':victim+own;post=post.slice(own.length).trim()}
 const name=t=>[t,textWidth(t,size),size,cream]
 const gory=t=>t&&[t,textWidth(t,verbSize),verbSize,blood(f.tone)]
 const words=(f.self?[name(f.victim),gory(pre)]:[name(f.killer),gory(pre),name(victim),gory(post)]).filter(Boolean)
 const aw=glyph?art:textWidth(f.label,11)
 const width=pad+words.reduce((sum,w)=>sum+w[1]+gap,0)+aw+(f.head?gap+mark:0)+pad,mid=h/2
 ctx.save()
 ctx.translate(x,y);ctx.scale(scale,scale);ctx.translate(align==='center'?-width/2:-width,0)
 rect(0,0,width,h,feedTint[f.tone])
 let at=pad
 for(const [text,w,px,tint] of words){txt(text,at,mid,px,tint,'left');at+=w+gap}
 if(glyph)icon(f.weapon,at,mid-20*.42,.42,cream)
 else txt(f.label,at,mid,11,cream,'left')
 at+=aw
 if(f.head){at+=gap;icon('skull',at,mid-20*.42,.42,gold)}
 ctx.restore()
}
function killFeed(W){
 feed=feed.filter(f=>f.time>clock)
 feed.slice(0,feedRows).forEach((f,i)=>{
   ctx.save()
   ctx.globalAlpha=clamp((f.time-clock)/.4,0,1)
   feedRow(f,W-29,24+i*28)
   ctx.restore()
 })
}
// Every key hint on the HUD is written as text with [KEY] tokens and drawn by
// hint(), so each key gets the same keycap and sits inline with its action.
const capFont=size=>Math.max(10,Math.round(size*.85))
const capWidth=(label,size)=>{const k=capFont(size);return Math.max(Math.round(k*1.75),Math.round(textWidth(label,k)+k*.95))}
function keycap(label,left,y,size){
 const k=capFont(size),h=Math.round(k*1.75),w=capWidth(label,size),top=y-h/2
 ctx.save()
 ctx.beginPath();ctx.roundRect(left,top,w,h,3)
 ctx.fillStyle='#0b1220e6';ctx.fill()
 ctx.lineWidth=1.3;ctx.strokeStyle=cream;ctx.stroke()
 rect(left+2,top+h-2.5,w-4,1.2,'#fff2d966') // keycap lip
 ctx.restore()
 txt(label,left+w/2,y-.5,k,cream)
}
const hintParts=text=>String(text).split(/\[([^\]]+)\]/) // odd entries are keys
const partWidth=(part,i,size,style)=>i%2?capWidth(part,size):part?textWidth(part,size,style):0
const hintWidth=(text,size=12,style)=>hintParts(text).reduce((sum,part,i)=>sum+partWidth(part,i,size,style),0)
// Draws a line such as 'HOLD [R] BLOCK'.
function hint(text,x,y,size=12,color=cream,align='center',style='mono'){
 const width=hintWidth(text,size,style)
 let left=align==='center'?x-width/2:align==='right'?x-width:x
 hintParts(text).forEach((part,i)=>{
   if(i%2)keycap(part,left,y,size)
   else if(part)txt(part,left,y,size,color,'left',style)
   left+=partWidth(part,i,size,style)
 })
}
// Equipped weapon sits in a panel; the reserve is a small muted silhouette above it.
function inventory(p,W,H){
 const type=p.weapon,backup=p.backup,carry=backup&&backup!=='fists'
 const c=Wild.color(type),name=Wild.name(type).toUpperCase()
 ctx.save()
 ctx.translate(W-32,panelTop(H)+panelHeight+2)
 rect(-290,-87,290,panelHeight,glass)
 if(p.relic){
   const r=p.relic,info=Sim.relics[r.type]
   if(r.drawn){
     const sky=r.type==='godhammer',active=state.eclipses?.some(b=>b.id===p.id)
     const open=!sky||r.charged||Sim.openSky(p)
     const tint=open?info.color:'#ff9780'
     icon(r.type,-276,-71,.95,tint)
     txt(info.name.toUpperCase(),-14,-58,22,cream,'right','impact')
     const uses=Sim.stats[r.type].ammo,size=254/uses
     for(let i=0;i<uses;i++){
       rect(-272+i*size,-29,size-4,7,i<p.ammo?tint:'#393854')
       if(i===p.ammo-1&&sky&&!r.charged){
         rect(-272+i*size,-29,(size-4)*min(1,r.charge/.92),7,'#fff')
       }
     }
     const action=sky?r.charged?'[LMB] THUNDER SMASH':open?'HOLD [RMB] CHARGE':'FIND OPEN SKY':
       r.type==='gorgon'?'[LMB] PETRIFY':active?'[RMB] COLLAPSE':'[LMB] THROW'
     if(p.cuffed||p.stone)ctx.globalAlpha=.39
     hint(action,-284,9,12,tint,'left')
     if(p.backup!=='fists')hint('[Q] SWAP',-5,9,12,cream,'right')
     ctx.restore();return
   }
 }
 if(!range){
   ctx.globalAlpha=carry?.55:.3
   if(carry){if(glyphs[backup])icon(backup,-52,-117,.62,'#9aa3b1')}
   else{
     ctx.strokeStyle='#9aa3b1';ctx.lineWidth=1.5;ctx.setLineDash([4,3]);ctx.strokeRect(-46,-112,36,18);ctx.setLineDash([])
   }
   ctx.globalAlpha=1
   // Swap key sits beside the stowed weapon whenever there is one to swap to.
   if(carry&&!p.bloom)hint('[Q]',-60,-104,13,cream,'right')
 }
 if(glyphs[type])icon(type,-277,-67,1.12,c)
 const armed=type!=='fists'
 txt(name,-16,armed?-27:-44,clamp(Math.floor(330/name.length),12,20),cream,'right','impact')
 if(p.bloom){
   const {windup,stream}=Sim.stats.bloom,t=p.bloom.age
   const fraction=t<windup?t/windup:max(0,1-(t-windup)/stream)
   rect(-174,-65,150,8,'#213f34')
   rect(-174,-65,150*fraction,8,c)
 }else if(type==='knife'&&p.windup){
   // The throw charges like Abracadabra, so show the same bar. Once the
   // blade is drawn the full bar flashes white, then glows: release to throw.
   const over=p.windup.t-Sim.stats.knife.windup
   rect(-174,-65,150,8,'#213f34')
   rect(-174,-65,150*min(1,p.windup.t/Sim.stats.knife.windup),8,over<0?c:over<.12?'#ffffff':c)
   if(over>=0)hint('RELEASE',-174,-74,11,over<.12?'#ffffff':cream,'left')
 }else if(p.hands&&armed){
   p.hands.ammo.forEach((ammo,i)=>{
     const x=-175+i*42,ready=i===p.hands.next,fired=p.hands.ages[i]<.085
     rect(x,-74,36,26,fired?cream:ready?c:'#263344')
     txt(ammo<0?'∞':ammo,x+18,-60,18,fired||ready?'#101622':ammo?cream:'#768292','center','impact')
   })
 }else if(armed)txt(p.ammo<0?'∞':p.ammo,-16,-60,32,c,'right','impact')
 if(hintsOn()){
   hint(Sim.catalog[type].hint.toUpperCase(),-4,10,12,cream,'right')
 }
 ctx.restore()
}
// Pickup prompt under the crosshair: the weapon, then a small key line saying
// what E does. Mirrors Sim's pickup: same weapon tops up ammo, a free slot
// stows the current one, otherwise the current weapon drops.
function pickupPrompt(p,q,X,y){
 const same=p.weapon===q.type&&p.ammo>=0
 const verb=same?'AMMO':p.backup==='fists'||p.backupAmmo===0?'TAKE':'SWAP'
 const c=Wild.color(q.type),name=Wild.name(q.type).toUpperCase(),art=!!glyphs[q.type]
 const artW=art?36+8:0,top=artW+textWidth(name,18,'impact')
 // The key line also names the dropped weapon when hints are on.
 const action='[E] '+(verb==='SWAP'&&hintsOn()?verb+'  ·  DROPS '+Wild.name(p.weapon).toUpperCase():verb)
 const width=Math.max(top,hintWidth(action,10))
 rect(X-width/2-10,y-16,width+20,52,glass)
 hint(action,X,y+22,10)
 let x=X-top/2
 if(art){icon(q.type,x,y-10,.5,c);x+=artW}
 txt(name,x,y,18,c,'left','impact')
}
// Permanent stamina strip. Chevrons past the bar's end show what it is doing:
// one to three solid left chevrons for the drain rate (sprint, wall run, wall
// climb or an evasion's chunk), a sweeping trio while refilling, and none
// during the pause after spending.
function staminaBar(p,x,y,width){
 const amount=clamp(p.stamina??1,0,1),bar=width-24
 const tier=Math.max(p.drain||0,p.strain>0?3:0)
 const dir=tier?-1:amount<1&&!(p.sprintDelay>0)?1:0
 const color=p.winded?'#ff8862':tier>2?'#3fd8ff':dir<0?'#59f1ff':'#99f4c8'
 rect(x,y,bar,6,'#43495299')
 ctx.save()
 if(p.winded)ctx.globalAlpha=.65+.35*sin(clock*10)
 rect(x,y,bar*amount,6,amount<1?color:color+'8c')
 ctx.restore()
 if(p.winded){
   rect(x+bar*Sim.sprint.resume-1,y-3,2,12,cream)
   txt('WINDED',x+width,y-50,11,color,'right')
 }
 if(!dir)return
 ctx.save();ctx.strokeStyle=color;ctx.lineWidth=2.2;ctx.lineJoin=ctx.lineCap='round'
 const mid=y+3,step=Math.floor(clock*7)%3
 for(let i=0;i<3;i++){
   const at=x+bar+7+i*7
   // Draining lights one chevron per tier from the bar outward; refilling sweeps.
   ctx.globalAlpha=dir<0?(i<tier?1:0):i===step?1:.35
   if(!ctx.globalAlpha)continue
   ctx.beginPath();ctx.moveTo(at-dir*3,mid-5);ctx.lineTo(at+dir*3,mid);ctx.lineTo(at-dir*3,mid+5);ctx.stroke()
 }
 ctx.restore()
}
// Above 250 ms the shooter's view is older than the server keeps hit
// history, so shots can miss what was on screen. Warn the player and flag
// the seat on the scoreboard. Hysteresis keeps a borderline ping from flickering.
const HIGH_PING=250,PING_CLEAR=225
const highPing=[],pingNotice={since:null,shown:-Infinity}
function seatPing(id){return id===me?net?.status().rtt:state?.pings?.[id]}
function trackPings(){
 if(!net||!state){highPing.length=0;pingNotice.since=null;return}
 for(let id=0;id<state.players.length;id++){
   const ms=humans.includes(id)?seatPing(id):null
   highPing[id]=Number.isFinite(ms)&&(ms>HIGH_PING||highPing[id]&&ms>PING_CLEAR)
 }
 // Only warn after two seconds of sustained lag, then hold the banner for five.
 if(!highPing[me])pingNotice.since=null
 else if(pingNotice.since==null)pingNotice.since=clock
 else if(clock-pingNotice.since>2&&pingNotice.shown<pingNotice.since)pingNotice.shown=clock
}
function lagIcon(x,y,s=1){
 // One lit bar of three: a weak connection.
 for(let i=0;i<3;i++)rect(x+i*6*s,y-(4+i*4)*s,4*s,(4+i*4)*s,i?'#ff6a3d40':'#ff6a3d')
}
function pingWarning(W,X){
 if(!highPing[me]||pingNotice.shown<pingNotice.since)return
 const ms=Math.round(net.status().rtt),age=clock-pingNotice.shown
 if(age<5){
   const a=clamp(min(age/.2,(5-age)/.4),0,1)
   ctx.save();ctx.globalAlpha=a
   rect(X-235,118,470,52,'#1a0b0af0');rect(X-235,166,470,4,'#ff6a3d')
   lagIcon(X-210,151,1.4)
   txt('HIGH PING  '+ms+' MS',X+14,135,19,'#ff8a5c','center','impact')
   txt('HITS MAY NOT REGISTER WHERE YOU SEE THEM',X+14,157,11,cream)
   ctx.restore()
 }else{
   lagIcon(W-140,128,1)
   txt('HIGH PING  '+ms+' MS',W-29,123,12,'#ff8a5c','right')
 }
}
// A seat's head and hat. Draws nothing until the portrait has developed.
function portrait(id,x,y,size){
 const a=state.players[id]
 const shot=a&&Curtain.head(Looks.of(a),teams[id])
 if(shot)ctx.drawImage(shot,x,y,size,size)
}
function scoreboard(W,H){
 if(!keys.Tab||range)return
 if(state.horde)return hordeResult(W,H,true)
 const status=net?.status(),rows=roster().slice()
 rows.sort((a,b)=>(state.teams?a.team-b.team:0)||b.score-a.score||b.kills-a.kills||a.id-b.id)
 const height=152+52*rows.length
 ctx.save()
 ctx.translate(W/2,H/2)
 const fit=min(1,(W-28)/660,(H-28)/height)
 ctx.scale(fit,fit);ctx.translate(-330,-height/2)
 rect(0,0,660,height,'#090f19fa');rect(0,0,660,4,gold)
 txt('SCOREBOARD',24,34,27,cream,'left','impact')
 if(!state.solo)txt('ROUND '+state.round,279,34,24,gold,'center','impact')
 txt(state.solo?'SOLO PRACTICE':(state.teams?'2 VS 2':'FREE FOR ALL')+'   /   FIRST TO 5',636,34,14,gold,'right')
 for(const [title,x] of [['PLAYER',25],['WINS',339],['KILLS',425],['DEATHS',524],['PING',636]])
   txt(title,x,78,13,'#acb8ca',x===25?'left':'right')
 rows.forEach((p,i)=>{
   const id=p.id,self=id===me,human=humans.includes(id),y=98+52*i
   const ping=self?status?.rtt:state.pings?.[id]
   const latency=!human?'BOT':!net?'LOCAL':Number.isFinite(ping)?Math.round(ping)+' ms':'—'
   const lagging=human&&net&&highPing[id]
   const name=state.names?.[id]||humanName(id)
   rect(12,y,636,48,self?'#29384c':'#15202f');rect(12,y,4,48,teams[id])
   portrait(id,20,y+2,44)
   txt(name+(self&&name!=='YOU'?'  (YOU)':''),70,y+17,16,self?gold:cream,'left')
   txt((state.teams?faction(id)+'  /  ':'')+(p.waiting?'NEXT ROUND':p.hp?'ALIVE':'OUT'),70,y+35,11,teams[id],'left')
   txt(p.score,339,y+24,23,gold,'right','impact')
   txt(p.kills,425,y+24,18,cream,'right');txt(p.deaths,524,y+24,18,cream,'right')
   if(lagging)lagIcon(548,y+31,1.1)
   txt(latency,636,y+24,15,lagging?'#ff8a5c':human?cream:'#93a6b3','right')
 })
 txt(arenaLabel()+'  /  '+lootLabel(),24,height-24,14,cream,'left')
 if(!state.solo)txt(state.teams?'LAST TEAM STANDING  /  MOST TOTAL HP AT TIME':'LAST ALIVE  /  MOST HP AT TIME',636,height-24,12,'#bac8d7','right')
 ctx.restore()
}
// Bearings are fixed at the moment of contact. Turning changes the reading,
// but these marks never track a concealed attacker after a hit.
const hitBearings=[]
let threat=null,nextScan=0,nextWarning=0,scannedActor=-1
function markBearing(p,source,id,amount,kind){
 if(!source||!amount||hypot(source.x-p.x,source.z-p.z)<.05)return
 const angle=Math.atan2(source.x-p.x,source.z-p.z)
 let b=hitBearings.find(a=>a.id===id&&a.victim===p.id&&clock-a.at<.19&&cos(a.angle-angle)>.94)
 if(!b){
   if(hitBearings.length>=6)hitBearings.shift()
   hitBearings.push(b={id,victim:p.id,amount:0,kind})
 }
 b.at=clock;b.angle=angle;b.amount+=amount
 b.high=source.y-p.y>2.1?1:p.y-source.y>2.1?-1:0
 if(kind==='head')b.kind=kind
}
function nearestDanger(p){
 let best=null
 const body={x:p.x,y:p.y+p.eye*.65,z:p.z}
 function check(r,type,eta,attached=false){
   if(eta<0||eta>.8||best&&best.eta<=eta&&!attached)return
   const owner=state.players[r.id]
   if(!p.grunt&&p!==owner&&p.team!=null&&owner?.team===p.team)return
   if(!attached&&!Sim.visible(body,r))return
   best={id:p.id,type,eta,attached,x:r.x,z:r.z}
 }
 for(const b of state.fields||[]){
   if(b.weapon!=='crossbow')continue
   const stuck=b.target===p.id
   if(stuck||hypot(b.x-body.x,b.y-body.y,b.z-body.z)<4)check(b,'fuse',b.life,stuck)
   if(stuck)return best
 }
 // A tripped claymore hurts teammates too, so warn everyone in its blast.
 for(const m of state.mines||[]){
   if(m.fuse==null||hypot(m.x-body.x,m.y-body.y,m.z-body.z)>Sim.stats.claymore.blast)continue
   if((!best||m.fuse<best.eta)&&Sim.visible(body,{x:m.x,y:m.y+.3,z:m.z}))best={id:p.id,type:'claymore',eta:m.fuse,attached:false,x:m.x,z:m.z}
 }
 for(const r of state.rockets||[]){
   const type=Sim.rig(r.weapon||'rocket')
   if(r.suspended||type!=='bomb'&&type!=='rocket'&&type!=='mortar')continue
   const x=r.x-body.x,y=r.y-body.y,z=r.z-body.z
   if(abs(x)>40||abs(z)>40)continue
   const vx=r.vx-p.vx,vy=r.vy-p.vy,vz=r.vz-p.vz
   const approach=-(x*vx+y*vy+z*vz)
   // A shot travelling away from its shooter isn't a threat. A short
   // grenade fuse, however, can still catch its owner after a bounce.
   if(type==='bomb'&&r.life<=.65&&hypot(x,y,z)<(r.child?3.4:5.6)){
     check(r,type,r.life);continue
   }
   if(approach<=0||r.id===p.id)continue
   const t=approach/max(.01,vx*vx+vy*vy+vz*vz)
   if(t>min(.65,r.life))continue
   const gravity=type==='rocket'?0:12*t*t
   if(hypot(x+t*vx,y+t*vy-gravity,z+t*vz)<(type==='rocket'?1.9:2.6))
     check(r,type,t)
 }
 return best
}
function updateDanger(p){
 if(!p.hp||state.phase!=='live'||state.waitingForPlayers){threat=null;return}
 if(clock<nextScan&&scannedActor===p.id)return
 nextScan=clock+.05;scannedActor=p.id
 const prior=threat
 threat=nearestDanger(p)
 if(!threat)return
 const dx=threat.x-p.x,dz=threat.z-p.z
 if((!prior||threat.attached&&!prior.attached)&&clock>=nextWarning){
   nextWarning=clock+.6
   const pan=(dx*cos(yaw)-dz*sin(yaw))/(hypot(dx,dz)+.1)
   SFX.play('danger',null,threat.attached?.92:.68,threat.attached?0:pan,{local:true})
 }
}
function drawBearings(p){
 for(let i=hitBearings.length-1;i>=0;i--){
   const b=hitBearings[i],age=clock-b.at
   if(age>.83){hitBearings.splice(i,1);continue}
   if(b.victim!==p.id)continue
   const strength=min(1,b.amount/58),r=96+max(0,1-age*7)*13
   const half=.121+.17*strength,c=b.kind==='head'?'#ff496b':b.kind==='blast'?'#ff9d39':b.kind==='claw'?'#ffbf6e':'#ff5533'
   ctx.save();ctx.rotate(b.angle-yaw);ctx.globalAlpha=min(1,(.83-age)*2.8)
   ctx.lineWidth=6+4*strength;ctx.strokeStyle='#1c0c18b8'
   ctx.beginPath();ctx.arc(0,0,r,-PI/2-half,-PI/2+half);ctx.stroke()
   ctx.lineWidth-=3;ctx.strokeStyle=c;ctx.stroke()
   ctx.beginPath();ctx.moveTo(-7,-r-4);ctx.lineTo(0,-r-12);ctx.lineTo(7,-r-4)
   ctx.fillStyle=cream;ctx.fill()
   if(b.high){
     ctx.translate(0,-r-22);ctx.rotate(yaw-b.angle)
     ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-4,b.high*2);ctx.lineTo(0,-b.high*3);ctx.lineTo(4,b.high*2);ctx.stroke()
   }
   ctx.restore()
 }
 if(!threat||threat.id!==p.id)return
 const {x,z,type,eta,attached}=threat
 const angle=attached?0:Math.atan2(x-p.x,z-p.z)-yaw
 const c=eta<.23?'#ff5b39':'#ffcb54'
 ctx.save();ctx.rotate(angle);ctx.translate(0,-168)
 if(!attached){
   ctx.beginPath();ctx.moveTo(-6,-19);ctx.lineTo(0,-27);ctx.lineTo(6,-19);ctx.fillStyle=c;ctx.fill()
 }
 ctx.rotate(-angle);ctx.beginPath();ctx.arc(0,0,16,0,PI*2)
 ctx.fillStyle=dark;ctx.fill();ctx.strokeStyle=c;ctx.lineWidth=3
 ctx.beginPath();ctx.arc(0,0,15,-PI/2,PI*(1.5-2*eta/.8));ctx.stroke()
 if(type==='bomb'||type==='fuse'){
   ctx.strokeStyle=cream;ctx.lineWidth=2
   ctx.beginPath();ctx.arc(0,2,6,0,2*PI);ctx.moveTo(0,-4);ctx.lineTo(0,-8);ctx.lineTo(5,-8);ctx.stroke()
   rect(6,-9,3,3,c)
 }else{
   ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(5,6);ctx.lineTo(0,3);ctx.lineTo(-5,6);ctx.fillStyle=cream;ctx.fill()
   rect(-1.5,6,3,4,c)
 }
 ctx.restore()
}
function combatCues(p,X,Y){
 if(recallCue&&clock-recallCue.at<1.55){
   const q=recallCue,u=clock-q.at
   ctx.save();ctx.globalAlpha=min(1,(1.55-u)*3)
   const color=q.local?'#7bfff3':'#e38aff'
   rect(X-149,Y-149,298,39,dark)
   txt(q.local?'↻   RECALL   /   25 HP':'↻   TARGET RECALLED',X,Y-129,18,color)
   ctx.translate(X,Y)
   if(!q.local)ctx.rotate(Math.atan2(q.x-p.x,q.z-p.z)-yaw)
   ctx.lineWidth=3;ctx.strokeStyle=color
   for(let j=0;j<6;j++){
     const a=j*PI/3+u*3
     ctx.beginPath();ctx.arc(0,0,62+min(1,u*3)*19,a,a+.69);ctx.stroke()
   }
   if(!q.local){ctx.beginPath();ctx.moveTo(-10,-85);ctx.lineTo(0,-96);ctx.lineTo(10,-85);ctx.stroke()}
   ctx.restore()
 }
 if(!p.hp||state.phase!=='live')return
 const bind=p.bind,age=clock-(guardCue?.at??-1),flash=age<.34
 if(p.guard||flash||bind){
   const c=flash?guardCue.color:p.guardTime<=.22?'#7bfff3':gold
   ctx.save();ctx.translate(X,Y);ctx.strokeStyle=c;ctx.lineWidth=flash?4:2
   for(const side of [-1,1]){
     const d=side*(flash?28+age*68:32)
     ctx.beginPath();ctx.moveTo(d*.64,-20);ctx.lineTo(d,-12);ctx.lineTo(d,12);ctx.lineTo(d*.64,20);ctx.stroke()
     if(flash||bind){
       ctx.beginPath();ctx.moveTo(side*13,36);ctx.lineTo(-side*13,59);ctx.stroke()
       rect(-side*9-5,54,10,3,c)
     }
   }
   if(p.guard&&!flash)rect(-18,24,36*max(0,1-p.guardTime/.22),3,c)
   ctx.restore()
 }
 if(p.counter>0&&!bind&&p.weapon!=='axe'&&!p.shieldUp&&!p.stun){
   const cyan='#80ffec'
   rect(X-89,Y+67,178,29,dark)
   hint('[LMB] COUNTER',X,Y+81,15,cyan)
   rect(X-89,Y+96,178*min(1,p.counter/Sim.counterWindow),3,cyan)
 }
 if(bind){
   rect(X-151,Y+72,302,68,dark)
   hint('TAP [LMB] BREAK GUARD',X,Y+91,16,gold)
   for(let j=0;j<5;j++){
     rect(X-133+j*25,Y+109,21,10,j<bind.taps?'#78ffde':'#344351')
     rect(X+112-j*25,Y+109,21,10,j<state.players[bind.other].bind?.taps?'#ff6557':'#344351')
   }
   rect(X-151,Y+137,302*bind.left/1.4,3,gold)
 }else if(!p.counter&&!range&&noticeTime<=0){
   const pad=state.restock?.find(q=>hypot(p.x-q.x,p.y-q.y,p.z-q.z)<2.24)
   if(pad&&!state.pickups.some(q=>hypot(p.x-q.x,p.y-q.y,p.z-q.z)<1.55)){
     rect(X-73,Y+83,146,39,dark)
     icon(pad.type,X-61,Y+89,.66,Wild.color(pad.type))
     txt(pad.left?Math.ceil(pad.left)+'s':'IN USE',X+22,Y+103,15,gold)
   }
 }
}
function coinSight(cam,fov){
 if(!cam||!state.coins?.length)return
 for(const c of state.coins){
   if(!Sim.visible(cam,c))continue
   const d=[c.x-cam.x,c.y-cam.y,c.z-cam.z]
   const project=v=>Graphics.rotate(v,cam.yaw,-cam.pitch,cam.roll).reduce((n,x,i)=>n+x*d[i],0)
   const z=project([0,0,1])
   if(z<.52)continue
   const size=h*.5/Math.tan(fov*PI/360)/z,dx=project([1,0,0]),dy=project([0,1,0])
   const x=w*.5+size*dx,y=h*.5-size*dy,aligned=hypot(dx,dy)<.73+.014*z
   if(x<0||x>w||y<0||y>h)continue
   ctx.save();ctx.translate(x,y)
   const r=clamp(size*.46,14,55),fraction=c.life/2.75
   ctx.lineWidth=4;ctx.strokeStyle='#140e19ba'
   ctx.beginPath();ctx.arc(0,0,r,-PI/2,-PI/2+2*PI*fraction);ctx.stroke()
   ctx.lineWidth=2;ctx.strokeStyle=aligned?'#fff6be':'#ffc136';ctx.stroke()
   if(hintsOn()&&c.life<2.58)txt('SHOOT',0,-r-13,13,'#ffdf57','center','impact')
   ctx.rotate(clock*1.34)
   for(let i=0;i<4;i++){
     rect(-2,-r-6,4,9,aligned?'#fff6be':'#ffc136')
     ctx.rotate(PI/2)
   }
   ctx.restore()
 }
}
function display(p,vp,viewAngle,cam,spectator){
 const seconds=Math.ceil(state.time)
 if(confirmation&&clock-confirmation.at>confirmation.duration)confirmation=null
 const lastHit=confirmation?.rows[0]
 const finishing=lastHit?.kill&&clock-confirmation.at<.52
 const watching=watchDeath(p)
 const status=net?.status()
 trackPings()
 const pingLabel=(status?.transport?' '+status.transport.toUpperCase()+'.':'')+(status?.rtt!=null?' '+status.rtt+' ms RTT.':'')+(highPing[me]?' High ping. Hits may not register.':'')+(status?.reconnects?' '+status.reconnects+' reconnects.':'')+(status?.delays?' '+status.delays+' delays.':'')
 const pilot=vp.grunt?vp:p
 const cue=state.horde&&state.phase==='live'?lureCue(pilot):null
 const relic=pilot.relic?.drawn?pilot.relic:null
 const held=relic?Sim.relics[relic.type].name+', '+pilot.ammo+(pilot.ammo===1?' use.':' uses.')+(relic.charged?' Charged.':''):
   pilot.grunt?(pilot.kind==='imp'?'Fireballs.':'Claws.'):
   Wild.name(pilot.weapon)+(pilot.ammo>=0?', '+pilot.ammo+' shots.':'.')
 const label=(range?'Firing range. ':state.horde?'Horde. Wave '+state.horde.wave+' of 9'+(state.outcome?'. '+state.outcome:''):'Round '+state.round)+', '+state.phase+'. '+roster().map(a=>humanName(a.id)+' '+(state.horde?a.kills+(a.kills===1?' kill':' kills'):a.score)).join(', ')+'. '+pilot.hp+' health. '+held+(motion.ads>.88?' Aiming.':'')+(lastHit?' '+lastHit.label+' '+lastHit.damage+(lastHit.kill?' Eliminated '+humanName(lastHit.target):''):'')+(range?' Target health '+rangeTarget().hp:'')+(watching?fall[p.id].portrait?' Death camera. Killer focus.':' Death camera.':'')+(p.wall?' Wall running '+(p.wall<0?'left.':'right.'):p.skid>.33&&p.evade!=='slide'?' Dashing '+p.evade+'.':p.slide||p.skid>.33?' Sliding.':'')
 const extra=(pilot.counter&&pilot.weapon!=='axe'?' Counter ready.':'')+(pilot.guard?' Guarding.':'')+(p.bind?' Blade lock. Tap attack.':'')+(vp.grunt?' Possessing grunt.':'')+(vp.zeroG?' Zero gravity.':'')+(vp.thrust?' Jet thrust.':vp.glide?' Gliding.':'')+(state.horde?squadStatus(pilot,cue):state.gruntsEnabled?' Grunts active.':'')
 const stamina=pilot.hp&&state.phase==='live'&&pilot.stamina<1?
   (pilot.winded?' Winded.':pilot.sprinting?' Sprinting.':'')+' Stamina '+Math.round(pilot.stamina*10)*10+'%.':''
 updateDanger(pilot)
 const danger=threat?.attached?' Explosive bolt attached.':threat?' Incoming explosive.':''
 const effects=(p.cuffed?' Handcuffed for '+Math.ceil(p.cuffed)+' seconds.':'')+(p.stone?' Petrified.':'')+
   (p.arms?' Four Arms.':'')+(range&&mode>=6?' Target '+drills[mode]+'.':'')
 const description=label+pingLabel+extra+stamina+danger+effects
 if(description!==lastLabel){lastLabel=description;hud.setAttribute('aria-label',lastLabel)}
 ctx.clearRect(0,0,w,h)
 drawContact()
 if(!watching&&!spectator&&vp.hp&&state.phase==='live')coinSight(cam,viewAngle)
 const scale=clamp(min(w/1190,h/760),.65,1.75),W=w/scale,H=h/scale,X=W/2,Y=H/2
 hudScale=scale
 ctx.save();ctx.scale(scale,scale)
 const fade=ctx.createRadialGradient(X,Y,H*.35,X,Y,hypot(X,Y))
 fade.addColorStop(0,'#0b111800')
 fade.addColorStop(1,damage>0?'rgba(240,26,6,'+(.22+damage)+')':'#02071272')
 rect(0,0,W,H,fade)
 if(max(heat,chill)>.01){
   const edge=ctx.createRadialGradient(X,Y,H*.12,X,Y,hypot(X,Y))
   edge.addColorStop(0,'#00000000')
   edge.addColorStop(1,heat>chill?'#ff8025':'#70ecff')
   ctx.globalAlpha=.76*max(heat,chill);rect(0,0,W,H,edge);ctx.globalAlpha=1
 }

 if(!watching&&!spectator&&vp.hp&&(state.phase==='live'||range)){
   ctx.save();ctx.translate(X,Y)
   drawBearings(vp)
   if(vp.relic?.drawn&&vp.relic.type==='godhammer'&&vp.relic.charge){
     ctx.strokeStyle='#87fbff';ctx.lineWidth=3
     ctx.beginPath();ctx.arc(0,0,33,-PI*.5,2*PI*min(1,vp.relic.charge/.92)-PI*.5);ctx.stroke()
   }
   if(vp.stone||vp.relic?.drawn&&vp.relic.flash>.39){
     ctx.globalAlpha=vp.stone?.46:.23*clamp((vp.relic.flash-.39)*5,0,1)
     rect(-X,-Y,W,H,vp.stone?'#526576':'#a3f9ff')
     ctx.globalAlpha=1
   }
   if(state.players.some(a=>a.hp&&a.relic?.drawn&&a.relic.type==='gorgon'&&a.relic.wind&&Sim.meetsGaze(a,vp))){
     rect(-94,-88,188,34,glass);txt('LOOK AWAY',0,-71,23,Models.tones.gorgon,'center','impact')
   }
   if(vp.weapon==='sniper'&&motion.ads>.72){
     const radius=min(X,Y)*.87
     ctx.save()
     ctx.globalAlpha=clamp((motion.ads-.72)/.14,0,1)
     ctx.fillStyle='#03060af5'
     ctx.beginPath();ctx.rect(-X,-Y,W,H);ctx.arc(0,0,radius,0,2*PI);ctx.fill('evenodd')
     ctx.strokeStyle='#89f9e988';ctx.lineWidth=2
     ctx.beginPath();ctx.arc(0,0,radius-4,0,2*PI);ctx.stroke()
     for(let j=0;j<4;j++){
       rect(-.8,5,1.6,radius-6,'#0e1920')
       rect(-2.7,radius*.65,5.4,radius*.35,'#0e1920')
       for(let i=1;i<=8;i++){
         const len=i%4?3:7
         rect(-len,i*radius*.075,len*2,1.5,'#0e1920')
       }
       ctx.rotate(PI/2)
     }
     ctx.restore()
   }
   const gap=5+kick*11
   if(Sim.rig(vp.weapon)==='shotgun'&&vp.weapon!=='knell'){
     ctx.strokeStyle='#fef3dcd0';ctx.lineWidth=1.65
     const radius=(.14-.064*motion.ads)*H/(2*Math.tan(viewAngle*PI/360))
     for(let j=0;j<4;j++){
       ctx.beginPath();ctx.arc(0,0,radius+kick*8,j*PI/2-.23,j*PI/2+.23);ctx.stroke()
     }
   }
   if((Sim.rig(vp.weapon)!=='shotgun'||vp.weapon==='knell')&&motion.ads<.99){
     ctx.globalAlpha=1-motion.ads
     for(let i=0;i<4;i++){
       ctx.rotate(PI/2);rect(-2,gap-1,4,9,'#0009');rect(-1,gap,2,7,cream)
     }
     ctx.globalAlpha=1
   }
   rect(-1.9,-1.9,3.8,3.8,'#111b');rect(-1.2,-1.2,2.4,2.4,motion.ads>.5?'#65ffff':cream)
   ctx.restore()
 }
 if(confirmation&&(state.phase==='live'||range||finishing))drawConfirmation(confirmation,X,Y)
 if(range){
   const q=rangeTarget()
   rect(X-183,20,366,62,dark)
   if(mode===5)hint('[L] EXIT GUARD DRILL   [P] LOADOUT',X,100,13,gold)
   else if(!hintsOn())hint('[P] LOADOUT   [L] GUARD DRILL',X,100,13,gold)
   txt('RANGE   /   '+drills[mode]+'   /   '+rangeKills+' KILLS',X,39,15,cream)
   rect(X-150,56,300,7,'#555961');rect(X-150,56,q.hp*(q.grunt?12:3),7,'#ed5337')
   if(hintsOn()&&mode===4&&q.hp){
     const wait=1.25-(state.elapsed-targetBorn)%2.45
     hint(state.rockets.some(r=>r.id===1)?'[RMB] RETURN NOW':wait>0?'INCOMING IN  '+wait.toFixed(1):'[G] EXIT DRILL',X,106,16,gold)
   }else if(mode!==5&&hintsOn())hint(mode===3?'[W] + [SPACE] WALL RUN   [SPACE] KICK OFF   [R] RESET   [T] EXIT DRILL':'[P] LOADOUT   [WHEEL] ALL '+loadout.length+'   [K] GEAR   [J] JET   [T] DRILLS   [L] GUARD   [G] RETURN   [R] RESET',X,106,13,gold)
 }else{
   if(state.phase==='live'){
     const party=Object.entries(state.partyRound||{})
     if(party.length){
       txt('◆  '+party.map(([k,v])=>mutatorLabel(k,v)).join('  ·  ').toUpperCase()+'  ◆',X,67,15,'#83f5ea')
       if(Sim.roundAge(state)<5||keys.Tab)party.forEach(([k,v],i)=>txt(Sim.tweaks[k].values.find(x=>x[0]===v)[2].toUpperCase(),X,88+i*17,13,cream))
     }
     if(state.horde)hordeDisplay(p,vp,cam,viewAngle,W,H,cue)
     else if(state.solo)txt('SOLO PRACTICE',X,38,15,cream)
     else{
       const left=roster().filter(f=>f.hp>0).length
       const shown=state.limit?seconds:Math.floor(state.time),timer=Math.floor(shown/60)+':'+String(shown%60).padStart(2,'0')
       txt(timer,X-12,37,27,state.limit&&seconds<11?'#ff9767':cream,'right','impact')
       rect(X,27,2,20,gold)
       txt(left+' ALIVE',X+14,38,15,cream,'left')
     }
   }
 }
 // The curtain call is a third-person shot, so the fighter's own HUD steps aside.
 if(!watching&&!cam.staged){
 let hpColor=vp.hp<30?'#ff583c':cream
 // Health panel: stamina runs underneath; gear, perks and conditions stack above.
 const top=panelTop(H)
 rect(32,top,208,panelHeight,glass)
 rect(49,top+22,27,9,hpColor);rect(58,top+13,9,27,hpColor)
 txt(vp.hp,89,top+27,40,hpColor,'left','impact')
 for(let i=0;i<10;i++)rect(49+i*17.6,top+52,15,6,i<Math.ceil(vp.hp/(vp.grunt?2.5:10))?(vp.hp<30?'#ff583c':gold):'#525660')
 let stack=top-9
 if(!vp.grunt){
   staminaBar(vp,49,top+67,174)
   inventory(vp,W,H)
   Wild.ability(vp,W-322,panelTop(H)-6,cue?.eligible)
   stack=Wild.gear(vp,stack)
   if(state.builds?.[me]?.length&&p.hp&&state.phase==='live'){
     state.builds[me].forEach((k,i)=>perkIcon(k,45+i*24,stack-11,21))
     stack-=26
   }
 }else{
   const ready=vp.cd<.00001&&!vp.wind,imp=vp.kind==='imp',cuffs=vp.kind==='gimp'
   const action=imp?'FIREBALL':cuffs?'CUFFS':'CLAWS'
   rect(W-202,top,170,panelHeight,glass)
   hint(vp.wind?imp?'SPITTING':'SWIPING':ready?'[LMB] '+action:action,W-48,top+32,imp?19:23,ready?'#7bffcb':cream,'right','impact')
   rect(W-185,top+55,137,6,'#303142');rect(W-185,top+55,137*clamp(vp.wind?0:1-vp.cd/Sim.gruntCool(vp),0,1),6,'#7bffcb')
 }
 if(clock-healedAt<.9){
   const u=(clock-healedAt)/.9
   ctx.save();ctx.globalAlpha=1-u*u
   txt('+'+healing,187,panelTop(H)+27-26*u,26,'#78ff9c','left','impact');ctx.restore()
 }
 Wild.indicators(vp,W,H,X,Y)
 combatCues(p,X,Y)
 const near=state.pickups.filter(q=>hypot(p.x-q.x,p.y-q.y,p.z-q.z)<1.55&&Sim.visible({x:p.x,y:p.y+p.eye,z:p.z},{...q,y:q.y+.55})).sort((a,b)=>hypot(a.x-p.x,a.z-p.z)-hypot(b.x-p.x,b.z-p.z))[0]
 if(p.hp&&state.phase==='live'){
    const patient=state.horde&&Sim.horde.patient(state,p)
    if(patient){
      rect(X-131,Y+58,262,44,dark)
      hint('HOLD [E] REVIVE '+humanName(patient.id),X,Y+77,15,'#85ffd0')
      rect(X-131,Y+98,262*(patient.rescue||0)/Sim.horde.reviveTime,4,'#85ffd0')
    }else if(!p.bloom&&!p.relic?.wind&&!p.counter&&near&&p.weapon!=='fists'&&!lastHit?.kill)pickupPrompt(p,near,X,Y+80)
    else if(!p.counter&&noticeTime>0&&!lastHit?.kill&&!p.bind)hint(notice.toUpperCase(),X,Y+72,16,gold)
    if(hintsOn()&&!range&&p.weapon==='fists'&&warmup<=0&&clock-visibleSince<7)hint('[WASD] RUN OVER A WEAPON',X,H-74,16,cream)
    if(hintsOn()&&p.swing?.weapon==='axe'){
      txt(['','I   SWEEP','II   RISING CUT','III   SUNDER','LEAP SLAM'][p.swing.index],X,Y+111,13,Wild.color(vp.weapon))
    }else if(!p.counter&&hintsOn()&&!p.bind&&(p.guard||Sim.stats[p.swing?.weapon]?.blade)){
      const call=p.guard?'GUARD':p.swing.counter?'RIPOSTE':p.weapon==='rapier'?'THRUST':
        p.weapon==='whip'?'CRACK':p.weapon==='rings'?['','I   JAB','II   CROSS','III   UPPERCUT'][p.swing.index]:
        p.weapon==='guitar'?'CHOP':p.swing.heavy?'III   CLEAVE':p.swing.index===2?'II   BACKHAND':'I   CUT'
      txt(call,X,Y+111,13,Wild.color(vp.weapon))
    }
    motionHud(p,W,H,X,Y)
 }
 Wild.hud(vp,W,H,X,Y,hintsOn(),stack)
 }
 if(showStats&&status)txt((status.transport||'').toUpperCase()+'   BUFFER '+Math.round(status.bufferMs||0)+' MS   JITTER '+Math.round(status.jitterMs||0)+' MS   RECONNECTS '+(status.reconnects||0)+'   DELAYS '+(status.delays||0)+(status.lastDrop?'   '+status.lastDrop.toUpperCase():''),24,103,12,cream,'left')
 if(showStats)txt(Math.round(fps)+' FPS    '+Math.round(state.phase==='live'?hypot(p.vx,p.vz):0)+' M/S',24,31,13,cream,'left')
 if(warmup>0){
    txt(state.solo?'PRACTICE':'ROUND  '+state.round,X,Y-95,48,cream,'center','impact')
    txt(Arena.at(state.map).name.toUpperCase()+(state.solo?'':'   /   FIRST TO 5'),X,Y-55,15,gold)
 }
 if(net){
   const status=net.status(), code=$('code').value||'OPEN'
   const ping=status.rtt==null?'':('   '+Math.round(status.rtt)+' MS')
   if(showStats)txt('ROOM '+code+'   '+status.humans+'/4 PLAYERS'+ping,24,54,13,cream,'left')
   if(status.phase==='reconnecting')txt('RECONNECTING…',X,Y-80,19,gold)
   else if(status.delayed)txt('INPUT DELAY',X,Y-80,16,gold)
   if(status.phase!=='reconnecting')pingWarning(W,X)
 }
 if(net&&!locked&&!freeAim&&!paused&&state.phase==='live'&&p.hp&&!state.waitingForPlayers){
   rect(X-145,Y-168,290,40,dark);txt('CLICK TO CAPTURE MOUSE',X,Y-148,17,gold)
 }
 if(state.teams&&!cam.staged)txt(faction(me)+'   /   2V2',24,showStats?78:56,15,teams[me],'left')
 if(watching){
   const shot=fall[p.id],age=clock-shot.at
   const bars=smooth(clamp(age/.22,0,1))*H*.079
   rect(0,0,W,bars,'#070c14eb');rect(0,H-bars,W,bars,'#070c14eb')
   if(shot.portrait){
     const u=smooth(clamp((age-.61)/.42,0,1))
     const reach=H*(.31-.11*u)
     for(const a of [-1,1])for(const b of [-1,1]){
       rect(X+a*reach,Y+b*reach,-a*16,2,gold)
       rect(X+a*reach,Y+b*reach,2,-b*16,gold)
     }
   }
   // The lethal hit, as its kill feed row.
   const d=p.death
   if(state.phase==='end')txt((state.builds?'DRAFT IN  ':'NEXT ROUND IN  ')+seconds,X,H-25,15,cream)
   feedRow(feedEntry(d.killer,me,d.weapon,d.zone==='head',d.tally,d.stoneShatter),X,Y+H*.29-21,'center',1.75)
 }else if(!state.horde&&p.hp<=0&&state.phase==='live'){
   if(vp.grunt)hint((vp.kind==='imp'?'IMP   [SPACE] RISE   [C] DIVE':vp.kind==='gimp'?'GIMP':'GRUNT')+'   [G] RELEASE',X,H-83,15,'#81ffac')

   if(!vp.grunt)txt((p.waiting?'JOINING NEXT ROUND    /    ':'SPECTATING    ')+humanName(vp.id),X,H-83,17,gold)
   if(!net&&!state.solo&&!vp.grunt&&hintsOn())hint('HOLD [SPACE] FAST FORWARD',X,H-57,13)
 }
 // The results card shows the whole round's feed in place of the corner.
 const recap=!range&&!state.solo&&(state.phase==='end'||state.phase==='over')&&!finishing&&!watching
 if(!recap)killFeed(W)
 if(!state.horde&&!p.hp&&!vp.grunt&&state.phase==='live'&&state.gruntsEnabled&&!p.waiting&&state.grunts.some(g=>g.hp&&g.owner==null)){
   const y=watching?H-45:H-137
   rect(X-157,y-25,314,50,'#06191cf2');rect(X-157,y+23,314,3,'#71fbc6')
   hint('[G] POSSESS GRUNT',X,y,24,'#84ffcc','center','impact')
   for(const k of [-1,1]){
     rect(X+126+k*8,y-13,5,10,'#ff9e56');rect(X+128+k*4,y-3,6,5,'#71fbc6')
   }
 }
 if(state.solo&&state.phase==='end'){txt('RESPAWNING…',X,Y+55,18,gold)}
 else if(recap&&state.horde)hordeResult(W,H,false,!!cam.staged&&Curtain.wide(w/h))
 else if(recap)results(W,H,X,Y,seconds,!!cam.staged&&Curtain.wide(w/h))
 if(!range&&!state.solo)roundStart(X,Y,W,H)
 if(state.waitingForPlayers&&state.phase==='live'){
   rect(X-220,Y-27,440,54,dark);txt('WAITING FOR AN OPPONENT',X,Y,21,gold)
 }
 scoreboard(W,H)
 ctx.restore()
}
// Each side in the current match: one row per team, or one per player.
function sides(){
 if(state.teams)return [0,1].map(team=>({id:team,name:faction(team),score:max(0,...state.players.filter(a=>a.team===team).map(a=>a.score)),
   kills:state.players.filter(a=>a.team===team).reduce((n,a)=>n+(a.kills||0),0),mine:me%2===team}))
 return roster().map(a=>({id:a.id,name:state.names?.[a.id]||humanName(a.id),score:a.score,kills:a.kills||0,mine:a.id===me}))
}
// Round and match results: a colour band that says won, lost or draw at a
// glance, who took it, every side's progress to five and the round's kills.
// A card too tall for the window shrinks to fit, as the scoreboard does.
// With the curtain call on a wide screen the card moves right, clear of the
// staged fighters on the left, and only that side of the arena dims.
function results(W,H,X,Y,seconds,side=false){
 const over=state.phase==='over',win=won(state.winner),draw=state.winner<0
 const age=clamp(clock-endTime,0,9),pop=smooth(clamp(age/.24,0,1))
 const tone=draw?{band:'#26303ee8',edge:'#9fb0c4',text:cream}:win?{band:'#6b4a08ec',edge:gold,text:'#fff4d6'}:{band:'#5a1414ec',edge:'#ff5a4a',text:'#ffe7e2'}
 if(side){
   X=W*.7
   const shade=ctx.createLinearGradient(W*.36,0,W*.56,0)
   shade.addColorStop(0,'#04091700');shade.addColorStop(1,'#040917b8')
   ctx.fillStyle=shade;ctx.fillRect(W*.36,0,W*.64,H)
 }else rect(0,0,W,H,'#040917b0')
 const rows=sides().sort((a,b)=>b.score-a.score||b.kills-a.kills||a.id-b.id)
 const tall=over?150:124,top=Y-60-tall/2,listed=top+tall+74+rows.length*30+18
 const host=!net||state.host===me
 const bottom=listed+(roundKills.length?30+roundKills.length*28+10:0)+(over?(host?58:88):42)
 // Centre the entire card, including the last keycap, slightly above mid-screen.
 const height=bottom-top,fit=min(1,H*.88/height)
 ctx.save()
 const lift=(H-height*fit)*.43
 ctx.translate(X,lift);ctx.scale(fit,fit);ctx.translate(-X,-top)
 const span=(side?W*.6:W)*pop/fit
 rect(X-span/2,top,span,tall,tone.band)
 rect(X-span/2,top,span,4,tone.edge);rect(X-span/2,top+tall-4,span,4,tone.edge)
 const headline=draw?'DRAW':win?(over?'VICTORY':'ROUND WON'):(over?'DEFEAT':'ROUND LOST')
 ctx.save();ctx.translate(X,Y-60);const grow=1+.35*(1-pop);ctx.scale(grow,grow)
 // At match end the title centres in the space above the MATCH OVER line.
 ctx.globalAlpha=pop;inkTxt(headline,0,over?-10:0,over?110:98,tone.text,'impact');ctx.globalAlpha=1
 ctx.restore()
 if(over)txt(draw?'MATCH DRAWN':'MATCH OVER',X,top+tall-17,15,tone.edge)
 // Who took it, in plain words.
 const who=state.teams?faction(state.winner):state.winner===me?'YOU':state.names?.[state.winner]||humanName(state.winner)
 const plural=state.teams||state.winner===me
 const claim=draw?'NO POINT AWARDED':who+(plural?' WIN':' WINS')+(over?' THE MATCH':' THE ROUND')
 txt(claim,X,top+tall+30,24,draw?cream:win?gold:'#ff8a7a','center','impact')
 // Progress to five. The point just earned flashes in.
 const winnerSide=draw?-1:state.teams?state.winner%2:state.winner
 rows.forEach((r,i)=>{
   const y=top+tall+74+i*30,fresh=r.id===winnerSide,c=teams[r.id]
   rect(X-210,y-12,420,24,r.mine?'#1f2c3dd9':'#0b1220c4');rect(X-210,y-12,4,24,c)
   // One head per player, both teammates on a team's row.
   const faces=state.teams?roster().filter(a=>a.team===r.id&&!a.absent).slice(0,2).map(a=>a.id):[r.id]
   faces.forEach((id,j)=>portrait(id,X-205+j*19,y-16,30))
   txt(r.name+(r.mine&&r.name!=='YOU'&&!state.teams?'  (YOU)':''),X-170+(faces.length-1)*19,y,14,r.mine?gold:cream,'left')
   for(let k=0;k<5;k++){
     const filled=k<r.score,flash=fresh&&k===r.score-1&&age<1.2&&Math.floor(age*8)%2===0
     rect(X-14+k*28,y-7,22,14,flash?'#ffffff':filled?(fresh?gold:'#c99a3c'):'#2b3646')
   }
   txt(r.score+' / 5',X+202,y,13,r.score>=5?gold:'#8a99aa','right')
 })
 // Every kill of the round, oldest first.
 let foot=listed
 if(roundKills.length){
   txt('ROUND KILLS',X,foot+4,12,'#8a99aa')
   roundKills.forEach((f,i)=>feedRow(f,X,foot+18+i*28,'center'))
   foot+=30+roundKills.length*28+10
 }
 if(over){
   // Buttons sit under the card, in screen pixels. Guests wait for the host.
   if(!host)txt('THE HOST PICKS A REMATCH OR THE LOBBY',X,foot,14,'#c3cfdc')
   const y=foot+(host?18:48),s=hudScale*fit
   if(age>.9)matchSpot={x:X*hudScale,y:(lift+(y-top)*fit)*hudScale,s,host}
 }else{
   // Between rounds everyone can ready up to skip the wait. Nobody, host
   // included, can skip it alone while others are still reading.
   const {ready,total,mine}=readiness()
   txt((state.builds?'DRAFT IN  ':'NEXT ROUND IN  ')+seconds+(net?'      •      '+ready+' OF '+total+' READY':''),X,foot,14,'#c3cfdc')
   hint(mine?'READY   /   [R] NOT READY':'[R]   READY UP',X,foot+30,15,mine?'#7dffa8':gold)
 }
 ctx.restore()
}
// 3, 2, 1 while the round is frozen, then GO as play opens.
let countAt=-9,countShown=0,goAt=-9,phaseSeen=''
function roundCues(){
 if(!state||range){phaseSeen=state?.phase||'';return}
 const n=state.phase==='countdown'?Math.ceil(state.time/Sim.BEAT):0
 if(n&&n!==countShown){countAt=clock;SFX.play('count',null,.7,0,{beat:n})}
 countShown=n
 if(state.phase==='live'&&phaseSeen==='countdown'){goAt=clock;SFX.play('go',null,.8)}
 phaseSeen=state.phase
}
function roundStart(X,Y,W,H){
 if(state.phase==='countdown'&&state.time>0){
   const n=Math.ceil(state.time/Sim.BEAT),age=clamp(clock-countAt,0,1)
   rect(0,0,W,H,'#04091766')
   txt(state.horde?'LAST BELL   /   AREA '+state.round+' OF 3':'ROUND  '+state.round,X,Y-170,40,cream,'center','impact')
   txt(Arena.at(state.map).name.toUpperCase()+(state.horde?'   /   WAVES '+state.horde.wave+' – '+(state.horde.wave+2):'   /   FIRST TO 5')+(state.party?'   /   PARTY MODE':''),X,Y-132,15,gold)
   const punch=smooth(clamp(age/.16,0,1)),size=210*(1.45-.45*punch)
   ctx.globalAlpha=clamp((Sim.BEAT-age)*5,0,1)*punch
   txt(String(n),X,Y-6,size,n===1?gold:cream,'center','impact')
   ctx.globalAlpha=1
   const tally=state.horde?hordeTips[state.horde.wave]:sides().map(r=>r.name+'  '+r.score).join('      ')
   hint(tally,X,Y+120,15,cream)
   hint(net&&!locked&&!freeAim?'CLICK TO CAPTURE MOUSE':'GET READY',X,Y+152,14,net&&!locked&&!freeAim?gold:'#c3cfdc')
 }else if(state.phase==='live'&&clock-goAt<.9){
   const age=clock-goAt,punch=smooth(clamp(age/.14,0,1)),size=200*(1.5-.5*punch)
   ctx.globalAlpha=clamp((.9-age)*4,0,1)
   txt('GO!',X,Y-6,size,'#7dffa8','center','impact')
   ctx.globalAlpha=1
 }
}
function spring(dt){
   // Exact damped return, independent of display refresh. Aiming remains under direct mouse control.
   const k=recoilRate,decay=Math.exp(-k*dt)
   let a=impulseY+k*punch,b=impulseX+k*sideKick
   punch=(punch+dt*a)*decay;impulseY=(impulseY-k*a*dt)*decay
   sideKick=(sideKick+dt*b)*decay;impulseX=(impulseX-k*b*dt)*decay
 }
function watchDeath(p){
 const shot=fall[p.id]
 return !state.horde&&$('killcam').checked&&!p.hp&&p.possessing==null&&p.death&&shot&&!shot.done&&
   clock-shot.at<(range?1.10:shot.attacker?1.64:.83)
}
// Spectating follows the watched player from over their shoulder. The rig
// eases after them, so a 30 Hz snapshot stream or a sharp flick reads as a
// glide, and the boom pulls in at once when a wall or ceiling gets between.
let chase=null
function chaseCamera(cam,a,dt){
 const ease=rate=>1-Math.exp(-dt*rate)
 const scale=a.scale||1,length=3.3*scale,eye={x:a.x,y:a.y+a.eye,z:a.z}
 const lift=min(.34*scale,(Sim.mapRay(eye,0,PI/2,.6*scale)?.distance??9)-.25)
 const pivot={x:eye.x,y:eye.y+max(0,lift),z:eye.z}
 const aim=clamp(a.pitch*.6-.14,-.8,.75)
 // Cut, rather than swoop, to a new player or across a teleport.
 if(!chase||chase.id!==a.id||hypot(pivot.x-chase.x,pivot.y-chase.y,pivot.z-chase.z)>teleport)
   chase={id:a.id,x:pivot.x,y:pivot.y,z:pivot.z,yaw:a.yaw,pitch:aim,boom:length}
 const glide=ease(22)
 chase.x+=(pivot.x-chase.x)*glide;chase.z+=(pivot.z-chase.z)*glide;chase.y+=(pivot.y-chase.y)*ease(16)
 chase.yaw+=Math.atan2(sin(a.yaw-chase.yaw),cos(a.yaw-chase.yaw))*ease(9)
 chase.pitch+=(aim-chase.pitch)*ease(7)
 // Sit over the right shoulder, tucking in when a wall is beside them.
 const right=chase.yaw+PI/2,reach=.46*scale
 const side=clamp((Sim.mapRay(chase,right,0,reach+.3)?.distance??9)-.3,0,reach)
 const shoulder={x:chase.x+side*sin(right),y:chase.y,z:chase.z+side*cos(right)}
 const hit=Sim.mapRay(shoulder,chase.yaw+PI,-chase.pitch,length+.3)
 const room=clamp((hit?.distance??9)-.25,0,length)
 chase.boom=room<chase.boom?room:chase.boom+(room-chase.boom)*ease(3.5)
 const back=chase.yaw+PI,flat=cos(chase.pitch)*chase.boom
 Object.assign(cam,{x:shoulder.x+flat*sin(back),y:shoulder.y-sin(chase.pitch)*chase.boom,z:shoulder.z+flat*cos(back),
   yaw:chase.yaw,pitch:chase.pitch,roll:0})
}
// Hold the camera near the point of death so the victim sees the launch.
// Choose an unobstructed view. Never move the camera through a solid wall.
function deathCamera(cam,p,body){
 const eye={x:p.x,y:p.y+p.eye,z:p.z},focus=body.chest
 const angle=Math.atan2(p.death.impulse.x+p.vx,p.death.impulse.z+p.vz)
 const view=fall[p.id],age=clock-view.at
 // Cut from the slow ragdoll to a lens push on the kill-time pose.
 // Pick a visible angle outside the killer, even for point-blank hits.
 if(view.attacker&&age>.61){
   const a=view.attacker
   const centre={x:a.x,y:a.y+a.eye*.72,z:a.z}
   if(!view.tried){
     view.tried=true
     const bearing=Math.atan2(p.x-a.x,p.z-a.z)
     const dist=clamp(hypot(a.x-p.x,a.z-p.z),3.8,8)
     for(const offset of [.25,-.25,0,.9,-.9,1.7,-1.7,PI]){
       for(const r of [dist,3.4,2.3]){
         const pos={x:a.x+r*sin(bearing+offset),y:centre.y+.27,z:a.z+r*cos(bearing+offset)}
         if(!Sim.visible(centre,pos)||!Sim.visible({...centre,y:a.y+a.eye},pos))continue
         view.portrait={pos,r};break
       }
       if(view.portrait)break
     }
   }
   if(view.portrait){
     const {pos,r}=view.portrait
     const u=smooth(clamp((age-.61)/.49,0,1))
     const target=clamp(360/PI*Math.atan(1.48/r),19,64)
     Object.assign(cam,pos,{yaw:Math.atan2(a.x-pos.x,a.z-pos.z),pitch:Math.atan2(centre.y-pos.y,r),roll:0,
       portrait:true,zoom:target+(78-target)*(1-u)})
     return
   }
 }
 let best=view.anchor||eye
 if(!view.anchor)for(const a of [0,.94,-.94,1.7,-1.7,Math.PI]){
   const next={x:p.x-3.25*sin(angle+a),y:min(9.6,eye.y+1.12),z:p.z-3.25*cos(angle+a)}
   if(Sim.visible(eye,next)&&Sim.visible(next,focus)){best=next;break}
 }
 view.anchor=best
 if(!Sim.visible(best,focus)){
   // A fast launch can go round a pillar. Stay near the victim.
   const close={x:focus.x,y:min(9.6,focus.y+2.1),z:focus.z}
   if(Sim.visible(focus,close))best=close
 }
 const dx=focus.x-best.x,dz=focus.z-best.z
 Object.assign(cam,best,{yaw:Math.atan2(dx,dz),pitch:Math.atan2(focus.y-best.y,hypot(dx,dz)),roll:0})
}
// The map name alone. A bare rotation count such as 15/20 read as a score.
function arenaLabel(){
 return Arena.at(state.map).name.toUpperCase()
}
const perkInfo=id=>state?.horde&&Sim.horde.cards[id]||Sim.perks[id]
const perkPaths=Object.fromEntries(Object.entries({
 trapper:'M-16 12L-12 -9L-6 5L0 -16L6 5L12 -9L16 12ZM-16 16H16',
 blackIce:'M0 -17V17M-15 -9L15 9M-15 9L15 -9M-6 -13L0 -8L6 -13M-6 13L0 8L6 13',
 medic:'M-6 -16H6V-6H16V6H6V16H-6V6H-16V-6H-6Z',
 air:'M-15 -2L0 -15L15 -2M-15 12L0 -1L15 12M0 10V16',
 siphon:'M0 -17Q13 -2 13 4A13 13 0 1 1 -13 4Q-13 -2 0 -17ZM-5 5H5M0 0V10',
 spring:'M0 0C-6 -9 -17 -13 -17 0S-6 9 0 0S17 -13 17 0S6 9 0 0Z',
 jet:'M-15 6V-10L-10 -15L-5 -10V6ZM5 6V-10L10 -15L15 -10V6ZM-5 -5H5M-5 1H5M-10 11V16M10 11V16',
 armor:'M-6 -15Q0 -7 6 -15L15 -11L12 0L9 13L0 16L-9 13L-12 0L-15 -11ZM-8 -4L0 0L8 -4M-6 4L0 7L6 4',
 bubble:'M0 -16A16 16 0 1 0 0 16A16 16 0 0 0 0 -16ZM0 -9L8 -6Q8 4 0 9Q-8 4 -8 -6Z',
 mirror:'M-8 15L9 -15M-17 0H0L-7 -13M-14 -11L-7 -13L-5 -6M9 5H17M13 1V9',
 dynamo:'M4 -17L-13 3H-2L-5 17L13 -4H1Z',
 boots:'M-3 -14H9L6 -2L15 5V12H-9L-5 1M-16 -8H1M-17 -1H-9M-8 6H14',
 leash:'M-8 -1L-13 4A7 7 0 0 0 -3 14L2 9M8 1L13 -4A7 7 0 0 0 3 -14L-2 -9M-6 6L6 -6',
 stealth:'M-15 0Q-2 -16 11 -6M-11 6Q2 16 15 0M-4 1A4 4 0 0 1 1 -4M4 -1A4 4 0 0 1 -1 4M-13 14L13 -14',
 recall:'M-14 -5A15 15 0 1 1 -14 6M-15 -14V-4H-6M-4 0H6M1 -5V5'
}).map(([key,path])=>[key,new Path2D(path)]))
function perkIcon(id,x,y,size,color=perkInfo(id).color){
 ctx.save();ctx.translate(x,y);ctx.scale(size/40,size/40)
 ctx.lineWidth=3.2;ctx.lineJoin=ctx.lineCap='round';ctx.strokeStyle=color
 ctx.stroke(perkPaths[id]);ctx.restore()
}
let draftHover=-1
const draftScale=()=>min(w/1050,h/620,1.65)
const draftX=(i,n)=>(i-(n-1)/2)*328
function draftAt(e){
 const z=draftScale(),x=(e.clientX-w/2)/z,y=(e.clientY-h/2)/z
 const cards=state.offers[me]
 return cards.findIndex((_,i)=>abs(x-draftX(i,cards.length))<=152&&y>=-130&&y<=150)
}
function draftPick(i){
 if(state.votes[me]!==-1||!state.offers[me][i])return
 if(net)net.pick(i)
 else Sim.choose(state,me,i)
 SFX.play('click',null,.55)
}
const draftPanel=new Path2D('M-152 -130H131L152 -109V150H-131L-152 129Z')
const draftBadge=new Path2D('M0 -55L48 -27V27L0 55L-48 27V-27Z')
function draftCard(id,i,n,vote){
 const p=perkInfo(id),c=p.color,selected=i===vote,hot=selected||(!locked&&vote<0&&i===draftHover)
 ctx.save();ctx.translate(draftX(i,n),0)
 if(vote>=0&&!selected)ctx.globalAlpha=.48
 ctx.fillStyle='#091221f7';ctx.fill(draftPanel)
 ctx.fillStyle=c+(hot?'22':'0a');ctx.fill(draftPanel)
 ctx.strokeStyle=c+(hot?'ff':'66');ctx.lineWidth=hot?3:1;ctx.stroke(draftPanel)
 rect(-152,-130,283,5,c)
 rect(-132,-108,34,34,c)
 if(selected){
   ctx.strokeStyle='#0a1121';ctx.lineWidth=4
   ctx.beginPath();ctx.moveTo(-125,-92);ctx.lineTo(-118,-85);ctx.lineTo(-105,-98);ctx.stroke()
 }else txt(i+1,-115,-90,22,'#081322')
 if(selected||!i&&vote<0)txt(selected?'LOCKED IN':'AUTO',129,-92,14,c,'right')
 ctx.save();ctx.translate(0,-41)
 const glow=ctx.createRadialGradient(0,0,0,0,0,88)
 glow.addColorStop(0,c+'3b');glow.addColorStop(1,c+'00')
 rect(-88,-88,176,176,glow)
 ctx.lineWidth=2;ctx.strokeStyle=c+'6b';ctx.stroke(draftBadge)
 ctx.scale(.88,.88);ctx.fillStyle=c+'12';ctx.fill(draftBadge);ctx.restore()
 perkIcon(p.icon,0,-41,hot?76:68,c)
 txt(p.name.toUpperCase(),0,48,30,cream,'center','impact')
 const mid=p.desc.length/2,left=p.desc.lastIndexOf(' ',mid),right=p.desc.indexOf(' ',mid)
 const cut=mid-left<right-mid?left:right
 const lines=p.desc.length>26&&cut>0?[p.desc.slice(0,cut),p.desc.slice(cut+1)]:[p.desc]
 lines.forEach((line,k)=>txt(line,0,103+23*(k-(lines.length-1)/2),16,'#d0dfec'))
 ctx.restore()
}
function draftScreen(){
 const s=state,cards=s.offers[me],vote=s.votes[me],owned=s.builds[me]
 const done=vote>=0||!cards.length,remaining=max(0,s.time),accent=remaining<=2?'#ff8665':gold
 const buttons=cards.map((_,i)=>'['+(i+1)+']').join(' ')
 const prompt=done?(remaining<=.5?'NEXT ROUND':'WAITING FOR OTHER PLAYERS'):('PRESS  '+buttons+(locked?'':'   OR CLICK A CARD')+'     ·     AUTO-PICK 1 AT TIMEOUT')
 const waiting=s.waitingForPlayers?'TIMER PAUSED  /  WAITING FOR OPPONENT':''
 const label='Perk draft. '+(waiting?'Timer paused. Waiting for opponent. ':'')+(vote>=0?perkInfo(cards[vote]).name+' locked in. ':cards.map((id,i)=>'Press '+(i+1)+' for '+perkInfo(id).name+'. '+perkInfo(id).desc).join(' '))+
   (owned.length?' Active perks include '+owned.map(id=>perkInfo(id).name).join(', '):'')
 if(label!==lastLabel){hud.setAttribute('aria-label',label);lastLabel=label}
 rect(0,0,w,h,'#030916c9')
 const z=draftScale()
 ctx.save();ctx.translate(w/2,h/2);ctx.scale(z,z)
 txt(s.horde?'AREA CLEAR    /    NEXT    '+Arena.at(Arena.hordeRoute[s.round]).name.toUpperCase():'ROUND  '+String(s.round).padStart(2,'0')+'    /    ROGUELIKE DRAFT',-480,-265,16,gold,'left')
 txt(done?'PERK LOCKED IN':'CHOOSE A PERK',-480,-217,53,cream,'left','impact')
 txt(Math.ceil(remaining)+'s',480,-216,47,accent,'right','impact')
 rect(-480,-162,960,5,'#415064');rect(-480,-162,960*min(1,remaining/8),5,accent)
 cards.forEach((id,i)=>draftCard(id,i,cards.length,vote))
 if(!cards.length)txt('ALL PERKS ACTIVE',0,0,28,gold)
 const connecting=net?.status().phase==='reconnecting'
 hint(connecting?'RECONNECTING…':waiting||prompt,0,188,17,gold)
 rect(-480,220,960,54,'#07111eac')
 txt('PERKS LAST ALL MATCH',-458,247,15,'#bacbdd','left')
 owned.forEach((id,i)=>perkIcon(id,436-48*(owned.length-i-1),247,32))
 if(!owned.length)txt('FIRST PICK',458,247,15,'#bacbdd','right')
 ctx.restore()
}
function lobbyScreen(){
 const scale=min(w/780,h/590),X=w/scale/2,Y=h/scale/2
 ctx.save();ctx.scale(scale,scale)
 rect(0,0,X*2,Y*2,'#030a16a8')
 rect(X-316,Y-243,632,485,'#08101bed');rect(X-316,Y-243,632,4,gold)
 const host=state.host===me
 const room=$('code').value||'OPEN',{ready,total,mine}=readiness()
 const label='Lobby '+room+' · '+humans.length+' of 4 · '+(state.horde?'Horde · Last Bell':state.teams?'2 vs 2':'Free for all')+(state.noBots?' · Bots off':'')+' · '+(state.waitingForPlayers?'Waiting for opponent':host?'Enter to start':'Waiting for host')+
   ' · '+ready+' of '+total+' ready · '+(mine?'You are ready':'Press R to ready up')
 if(lastLabel!==label){hud.setAttribute('aria-label',label);lastLabel=label}
 txt('DEAD RINGER    /    '+(state.horde?'HORDE · LAST BELL':state.teams?'2 VS 2':'FREE FOR ALL')+'    /    '+humans.length+' OF 4',X,Y-203,16,gold)
 txt(room,X,Y-151,51,cream,'center','impact')
 const twists=matchTwists(state).join('   /   ').toUpperCase()
 if(twists)txt(twists,X,Y-226,twists.length>70?11:twists.length>50?13:15,'#83f5ea')
 txt(state.horde?'9 WAVES   /   3 AREAS   /   FRIENDLY FIRE 35%   /   HOLD E TO REVIVE':arenaLabel()+'    /    '+lootLabel()+(state.gruntsEnabled?'  /  '+(state.gruntCount?mutatorLabel('grunts',state.gruntCount).toUpperCase():'GRUNTS'):'  /  MEDKITS')+'    /    '+(state.noBots?'BOTS OFF':['EASY','NORMAL','HARD'][state.level]+' BOTS')+'    /    '+(state.limit?Sim.roundTimes[state.limit]+' ROUNDS':'NO TIME LIMIT'),X,Y-106,12,cream)
 state.players.forEach((a,i)=>{
   const y=Y-59+i*48,c=teams[i],human=humans.includes(i)
   rect(X-270,y-21,540,42,i===me?'#2c3b4d':'#182331')
   rect(X-270,y-21,5,42,c)
   txt(state.teams?faction(i):'0'+(i+1),X-246,y,15,c,'left')
   txt(!human&&state.noBots?'—':state.names[i]||humanName(i),X-154,y,17,cream,'left')
   txt((i===me?'YOU   ':'')+(state.host===i?'HOST':human?'ONLINE':state.noBots?'OPEN':'BOT'),X+247,y,14,human?gold:'#93a6b3','right')
   if(human&&state.ready)txt(state.ready[i]?'READY':'NOT READY',X+60,y,14,state.ready[i]?'#7dffa8':'#93a6b3')
   if(human&&highPing[i])lagIcon(X+104,y+7)
 })
 const link=net.status()
 const hide=paused||!!keys.Tab||locked
 if(lobbyBar.hidden!==hide)lobbyBar.hidden=hide
 if(!hide){
    if($('roomSettings').hidden===host)$('roomSettings').hidden=!host
    lobbyBar.style.top=(h/2+scale*152)+'px'
    lobbyBar.style.transform='translate(-50%,-50%) scale('+scale+')'
    $('beginMatch').disabled=!host||state.waitingForPlayers||link.phase==='reconnecting'
    const warned=clock-startWarned<=4
    $('beginLabel').textContent=warned?'Start anyway':'Start match'
    $('readyLabel').textContent=mine?'Not ready':'Ready'
    $('readyMatch').classList.toggle('on',mine)
 }
 const count=ready+' OF '+total+' READY'
 const status=link.phase==='reconnecting'?'RECONNECTING…':link.delayed?'NETWORK DELAY':state.waitingForPlayers?'WAITING FOR OPPONENT   /   '+count:host?count+'   /   [R] READY   [S] SETTINGS':count+'   /   [R] READY   /   WAITING FOR HOST'
 if(locked)txt('STARTING…',X,Y+156,27,gold,'center','impact')
 hint(noticeTime>0?notice.toUpperCase():status,X,Y+210,14,cream)
 trackPings()
 scoreboard(X*2,Y*2)
 ctx.restore()
}
// Start on local input. The matching server swipe number confirms it
// without restarting the motion at each 20 Hz snapshot.
function startClaw(id,elapsed=0){
 const side=id%2?1:-1
 motion.claw={id,side,at:clock-elapsed}
 if(elapsed<Sim.claws.wind)SFX.play('slash',null,.42,side*.24)
}
function gruntHands(vp,walk){
 const {wind,recovery}=Sim.claws,cool=Sim.gruntCool(vp)
 const skin=Wild.creatureSkin(state.map,vp.kind)
 const id=vp.swipeId||0
 const age=vp.wind?wind-vp.wind:wind+cool-vp.cd
 if(id>(motion.claw?.id||0)&&age<wind+recovery)startClaw(id,age)
 const time=motion.claw?clock-motion.claw.at:2
 const easeIn=u=>smooth(clamp(u,0,1))
 const ready=easeIn(time/.072),strike=easeIn((time-.059)/(wind-.021))
 const settle=easeIn((time-wind-.038)/(recovery-.038))
 const pull=ready*(1-strike),rake=strike*(1-settle)
 const g=meshes.view.reset()
 for(const side of [-1,1]){
   const active=motion.claw?.side===side
   const swing=active?rake:0,lift=active?pull:.25*pull
   const x=side*(.283+.093*lift-.45*swing+(active?0:.06*rake))
   const y=-.27+.014*walk*sin(stepPhase)*side+.146*lift+.095*Math.sin(strike*PI)*(active?1:0)-.035*rake+.006*sin(clock*4+side)
   const fire=pull+rake>.18?'#ffdf6b':vp.kind==='imp'?'#ff6a29':'#64ffce'
   g.group([x,y,.53-.052*lift+.23*swing],-side*(.38+swing*.72),-.26+lift*.19,side*(.25+lift*.64-.77*swing),1,()=>{
     g.bar([.034*side,-.21,-.32],[0,0,0],.121,.112,skin.shade)
     g.box(0,-.048,-.079,.151,.129,.093,skin.shell,2,0,0,-.41)
     g.box(0,-.029,-.042,.153,.132,.018,fire,4,0,0,-.41)
     g.box(0,0,.022,.143,.11,.115,skin.hide,0)
     if(vp.kind==='gimp')g.cyl(0,-.054,-.112,.104,.104,.04,10,skin.bone,2,PI*.5)
     if(vp.kind==='imp'&&active&&pull>.04)g.box(0,.13,.227,.153*pull,.153*pull,.153*pull,fire,4,clock*13,clock*7)
     for(const i of [-1,0,1]){
       const a=[i*.052,.013,.044],b=[i*.071,.1-.017*abs(i),.134],d=[i*.06,.097,.214],tip=[i*.043,.028,.25]
       g.bar(a,b,.048,.051,skin.hide);g.bar(b,d,.039,.042,skin.shell,2)
       const left=[d[0]-.021,d[1],d[2]],right=[d[0]+.021,d[1],d[2]],top=[d[0],d[1]+.021,d[2]+.016]
       g.tri(left,top,tip,skin.bone);g.tri(top,right,tip,'#fff5df');g.tri(right,left,tip,skin.fallen.bone)
     }
     g.bar([-side*.05,0,.01],[-side*.128,.02,.09],.056,.046,skin.shade)
     g.bar([-side*.128,.02,.09],[-side*.098,.052,.159],.025,.026,skin.bone)
   })
 }
 return g
}
function frame(dt){
 // Match point frees the mouse for the results buttons, once, so a rematch
 // can capture it again before the room moves on.
 if(state?.phase==='over'&&released!==endTime){released=endTime;if(locked)document.exitPointerLock()}
 if((editing||state?.phase!=='lobby')&&!lobbyBar.hidden)lobbyBar.hidden=true
 // The settings menu shows the map preview, as it does from the main menu.
 if(editing){backdrop();return}
 if(!state){backdrop();txt(net?.status().phase==='reconnecting'?'RECONNECTING…':uiMessage,w/2,h/2,30);return}
 roundCues()
 // Portraits develop before this frame's render paints over the scratch
 // work: every seat between rounds, and only what the scoreboard asks for live.
 if(state.phase!=='live')for(const a of roster())Curtain.head(Looks.of(a),teams[a.id])
 Curtain.develop(render,canvas,t,state.phase==='live'?1:2)
 const p=state.players[me]
 let vp=p
 if(p.possessing!=null&&fall[p.id])fall[p.id].done=true
 const watching=watchDeath(p)
 const replay=watching?fall[p.id]:null
 const fxStep=dt*(replay?.at!=null&&clock-replay.at<.63?.24:1)
 if(net&&state.phase==='lobby'){
   backdrop();lobbyScreen();noticeTime=max(0,noticeTime-dt);return
 }
 if(state.phase==='draft'){backdrop();draftScreen();return}
 draftHover=-1
 if(!p.hp&&!watching&&(state.phase==='live'||!range)){
   if(!state.players[spectating]?.hp)spectating=state.players.findIndex(a=>a.hp>0)
   const proxy=state.grunts?.find(g=>g.hp&&g.owner===me&&g.id===p.possessing)
   vp=proxy||state.players[spectating]||p
   if(proxy&&controlled!==proxy.id){
      yaw=proxy.yaw;pitch=proxy.pitch;controlled=proxy.id;motion=reaction();punch=sideKick=impulseY=impulseX=0
   }
   if(!proxy)controlled=null
   look=vertical=0
 }
 function pose(a){
    if(!prevPose||net||state.phase!=='live'||!a.hp)return a
    const q=prevPose[a.id],blend=clamp(1-acc*60,0,1)
    if(!q||q.recalled!==a.recalled||hypot(q.x-a.x,q.y-a.y,q.z-a.z)>teleport)return a
    return {...a,x:a.x+(q.x-a.x)*blend,y:a.y+(q.y-a.y)*blend,z:a.z+(q.z-a.z)*blend,eye:a.eye+(q.eye-a.eye)*blend}
 }
 // End snapshots still contain the last tick's velocity.
 // Settle the view, footsteps and movement effects once scoring locks.
 const live=state.phase==='live'&&!state.waitingForPlayers
 const cameraPose=pose(vp)
 // Flights walk as ramps in the sim, so the eye follows them exactly. A
 // lone step or kerb still lifts or drops the feet in one go: ease the eye
 // over whatever rise is steeper than a ramp. Any bigger move (a jump,
 // fall, blink or a new fighter) is followed exactly.
 const foot=cameraPose.y,rise=stairFoot==null?0:foot-stairFoot.y
 const snap=stairFoot==null?0:Math.sign(rise)*max(0,abs(rise)-STAIR_PITCH*hypot(cameraPose.x-stairFoot.x,cameraPose.z-stairFoot.z))
 if(stairView===vp.id&&stairGround&&vp.ground&&abs(rise)<STAIR_RISE)stair=clamp(stair+snap,-STAIR_LAG,STAIR_LAG)
 else stair=stairVel=0
 stairFoot={x:cameraPose.x,y:foot,z:cameraPose.z};stairView=vp.id;stairGround=!!vp.ground
 const speed=live?hypot(vp.vx,vp.vz):0,walk=vp.hp&&vp.ground&&!vp.slide&&!vp.dash?min(1,speed/8):0
 const prev=stepPhase
 const sprint=live&&vp.sprinting?clamp((speed/(Sim.sprint.base*(vp.pace||1))-1)/(Sim.sprint.boost-1),0,1):0
 stepPhase+=dt*walk*(13+3*sprint)
 spatialSteps(vp,live&&!watching,prev,stepPhase,dt)
 const force=+$('motion').value/100
 const aimed=smooth(vp.aim||0)
 if(aimed>.3&&timeAimed<=.3&&vp===p)SFX.play('aim',vp.weapon,.58)
 timeAimed=aimed
 // Ring the knife's ready glint from the local, predicted windup so the
 // "shing" lands on the frame the bar fills, not a round trip later.
 const drawn=vp===p&&vp.weapon==='knife'&&!!vp.windup&&vp.windup.t+1e-6>=Sim.stats.knife.windup
 if(drawn&&!knifeDrawn)SFX.play('ready','knife',.92)
 knifeDrawn=drawn
 motion.ads=aimed
 const sideways=live?vp.vx*cos(vp.yaw)-vp.vz*sin(vp.yaw):0
 const age=.72-vp.skid
 const rush=live&&vp.skid>0?Math.sin(PI*clamp(age/.255,0,1)):0
 const side=vp.evade==='left'?-1:vp.evade==='right'?1:0
 const back=vp.evade==='back'?rush:0,sliding=vp.slideTime>0&&vp.slide
 const skid=live&&sliding?Math.min(1,vp.slideTime*9):0
 wallPulse*=Math.exp(-dt*20)
 wallLean+=((live?vp.wall:0)-wallLean)*(1-Math.exp(-dt*16))
 glide+=(skid-glide)*(1-Math.exp(-dt*23))
 burstFov+=((rush*(side?6:back?5:3.5)+glide*3+abs(wallLean)*4+sprint*2)-burstFov)*(1-Math.exp(-dt*20))
 lean+=((wallLean*(.252+wallPulse*.032)+glide*.088+side*rush*.127+sideways*.002)*(1-aimed*.75)-lean)*(1-Math.exp(-dt*24))
 motion.clock=clock;motion.wall=wallLean
 motion.sprint=(motion.sprint||0)+(sprint*force-(motion.sprint||0))*(1-Math.exp(-dt*13))
 motion.rotor=(motion.rotor||0)+dt*22*(vp.spin||0)
 motion.shift=(-side*rush*.078-wallLean*.033-glide*.032)*force
 motion.bind=((motion.bind||0)+((vp.bind?1:0)-(motion.bind||0))*(1-Math.exp(-dt*22)))
 motion.guard+=((vp.guard?1:0)-motion.guard)*(1-Math.exp(-dt*29))
 motion.raise=vertical+(live?clamp(-vp.vy*.0031,-.038,.042):0)+force*(-dip*.48+back*.049-glide*.056+wallPulse*.021+glide*.005*sin(clock*93))
 motion.tilt=-look*1.62+force*(sideways*.005+side*rush*.19-wallLean*.145+glide*.36)
 if(live&&vp.mantle){motion.raise-=force*.108*sin(PI*vp.mantle/.28);motion.tilt+=force*vp.mantle*.61}
 // Lower the weapon out of the way while both hands haul up a ledge.
 climbView+=((live&&vp.climbing?1:0)-climbView)*(1-Math.exp(-dt*18))
 if(climbView>.001){motion.raise-=force*.3*climbView;motion.tilt+=force*.5*climbView}
 if(live&&vp.kickTime)motion.tilt-=force*vp.kickTime*.7
 motion.clash=max(0,motion.clash-dt*5)
 if(!vp.grunt)advanceSwing(vp,dt)
 const cam={x:cameraPose.x,y:cameraPose.y+cameraPose.eye+(.018*walk*sin(stepPhase*2)*(1-aimed)-dip+wallPulse*.046+glide*.008*sin(clock*96)-back*.065)*force-stair,z:cameraPose.z,
   yaw:yaw+sideKick,pitch:pitch+punch,roll:force*(lean+shakeRoll+shake*sin(clock*155))}
 if(vp.hp&&vp.relic?.drawn&&vp.relic.raise&&!watching)cam.pitch+=(1.168-cam.pitch)*smooth(vp.relic.raise)
 // Spectators watch from behind the player, not through their eyes.
 const spectator=vp!==p&&!vp.grunt&&!watching
 if(spectator)chaseCamera(cam,cameraPose,dt)
 else chase=null
 if(watching)deathCamera(cam,p,replay.body)
 const call=curtainCall(watching),stage=call?.stage
 if(stage)Curtain.camera(stage,cam,clock-call.at,w/h)
 practiceCamera=!net&&!range&&live&&p.hp&&vp===p?cam:null
 const g=meshes.world.reset()
 Arena.scenery(g,state.integrity)
 Arena.weather(g,state,!net&&live?acc:0)
 Arena.at(state.map).animate?.(g,clock)
 if(!stage||!state.horde){
   Models.items(g,state,t)
   Wild.encounters(g,vp,glint,fall,dt,$('breakup').checked)
   if(state.horde)hordeWorld(g)
 }
 const shadows=state.players.slice()
 if(stage?.kind==='finale')finaleScene(g,call,shadows)
 else for(const a of state.players){
    if(state.horde&&a.hp)fall[a.id]=null
    if(a.absent||a.waiting){shadows[a.id]=null;continue}
    if(a.id===stage?.id){heroPose(g,a,stage);continue}
    if(cam.portrait&&a.id===replay.attacker.id){
       Models.enemy(g,replay.attacker,t,false,false,{age:4,shotAge:.1})
       shadows[a.id]=replay.attacker
       continue
    }
    if(!a.hp&&a.death){
       // Late joiners can reconstruct a corpse even if the kill event predates their stream.
       if(!fall[a.id]){
          const body=Ragdoll.create(a,a.death.impulse,$('breakup').checked)
          Ragdoll.step(body,Math.min(2,Math.max(0,state.elapsed-a.death.at)))
          fall[a.id]={at:clock-2,body}
       }
       const body=fall[a.id].body
       const speedBefore=body.pelvis.vy
       Ragdoll.draw(g,body,a===p?fxStep:dt)
       const hip=body.pelvis
       if(speedBefore<-4&&hip.vy>-1&&clock-(fall[a.id].soundAt??-1)>.26){
          const distance=hypot(hip.x-cam.x,hip.y-cam.y,hip.z-cam.z)
          SFX.play('land',null,clamp(5/(distance+3),.14,.88),0,{distance,force:-speedBefore})
          fall[a.id].soundAt=clock
       }
       shadows[a.id]=body.pelvis

       continue
    }
    if(a===vp&&!stage&&!spectator)continue
    const r=react[a.id]??={}
    r.brace=(r.brace||0)+((a.guard?1:0)-(r.brace||0))*(1-Math.exp(-dt*24))
    const sample={brace:r.brace,drawAge:clock-(r.draw??-1),age:clock-(r.hit??-1),zone:r.zone,side:r.side,shotAge:clock-(r.shot??-1)}
    if(a.stealth>0&&!(glint[a.id]>clock)){
      shadows[a.id]=null
      if(hypot(a.x-cam.x,a.z-cam.z)>14)continue
      // Brief glints at the shoulders give a moving cloak away up close.
      for(let j=0;j<4;j++){
        const f=(clock*1.4+j*.25)%1
        g.box(a.x+.235*cos(j*PI+a.yaw),a.y+(.6+f)*(a.scale||1),a.z-.235*sin(j*PI+a.yaw),.058,.013,.04,'#84b2cc',2)
      }
      continue
    }
    Models.enemy(g,live?pose(a):{...a,walk:0,wall:0},t,glint[a.id]>clock,!a.hp,sample)
 }
 // A raised shield stows the weapon, which cannot fire behind it, and the
 // weapon draws back up once the shield drops.
 const shielded=!!vp.shieldUp&&!vp.grunt
 if(shieldRaised===vp.id&&!shielded)switching=1
 shieldRaised=shielded?vp.id:null
 const gun=stage||spectator?null:vp.hp?vp.grunt?gruntHands(vp,walk):shielded?meshes.view.reset():Models.view(vp,stepPhase,walk,kick,switching,look,motion,meshes.view):null
 if(gun&&shielded)Wild.shieldView(gun,vp)
 const fov=baseFov+min(13,max(0,speed-8)*.65+burstFov)*force
 const viewAngle=watching||stage?(cam.zoom||72):spectator?fov:shock*force+fov+((adsFov[vp.weapon]||baseFov)-fov)*aimed
 // View models render with a narrower lens. Match the projected muzzle
 // on the world pass, including the actual swing, recoil, sway and roll.
 if(gun?.emitter&&!watching){
   const [x,y,z]=gun.emitter
   const scale=Math.tan(viewAngle*PI/360)/Math.tan((64-4*aimed)*PI/360)
   cam.emitter=Graphics.add([cam.x,cam.y,cam.z],Graphics.rotate([x*scale,y*scale,z],cam.yaw,-cam.pitch,cam.roll))
   cam.shooter=vp.id;cam.weapon=vp.relic?.drawn?vp.relic.type:vp.weapon
 }
 effects(g,cam,fxStep)
 cam.bloom=$('bloom').checked
 cam.contact=contactFrame(cam,viewAngle,force)
 // Reuse the last local scene so previewing never advances physics or effects.
 if(!net)previewFov=angle=>render(cam,g,gun,t,shadows,flash,angle,64-4*aimed)
 render(cam,g,gun,t,shadows,flash,viewAngle,64-4*aimed)
 display(p,vp,viewAngle,cam,spectator)
 impact=max(0,impact-dt)
 if(!impact)kick*=Math.exp(-dt*(recoilRate<30?14:19))
 motion.age+=dt;motion.drawAge+=dt
 shakeRoll*=Math.exp(-dt*16);vertical*=Math.exp(-dt*15);settleStair(dt)
 shock*=Math.exp(-dt*12);heat*=Math.exp(-dt*8);chill*=Math.exp(-dt*9)
 flash[3]*=Math.exp(-dt*16);switching=max(0,switching-dt*6);damage=max(0,damage-dt*1.65)
 shake*=Math.exp(-dt*17);dip*=Math.exp(-dt*14);look*=Math.exp(-dt*10)
 noticeTime=max(0,noticeTime-dt)
}
// Curtain call. Once the results card is up, cut to the round winner in a
// hero pose holding their last weapon, or at match point to the winners
// standing over everyone they beat. Staging is chosen once per result.
let curtain=null
function curtainCall(watching){
 if(range||state.solo||(state.phase!=='end'&&state.phase!=='over')||!(state.winner>=0)){curtain=null;return null}
 if(curtain?.endTime!==endTime){
   const stage=state.phase==='over'?Curtain.finale(state):Curtain.hero(state,state.winner)
   curtain={endTime,stage,bodies:stage?.kind==='finale'?Curtain.fallen(stage):null,at:null}
 }
 // Let the death camera and the finishing blow play out first.
 if(!curtain.stage||watching||clock-endTime<.55)return null
 curtain.at??=clock
 return curtain
}
function heroPose(g,a,stage){
 const hero={...a,x:stage.x,y:stage.y,z:stage.z,yaw:stage.yaw,pitch:0,pose:a.relic?.drawn?null:'hero',arms:0,walk:0,wall:0,vx:0,vz:0,swing:null,guard:false,bind:null,
   sprinting:false,slide:false,climbing:false,mantle:0,stealth:0,windup:null,spin:0,thrust:false,glide:false}
 Models.enemy(g,hero,t,false,false,{drawAge:9,shotAge:9,age:9})
}
function finaleScene(g,{stage,bodies},shadows){
 shadows.fill(null)
 for(const w of stage.winners){
   Models.enemy(g,{id:w.id,look:w.look,scale:w.scale,x:w.x,y:w.y,z:w.z,yaw:w.yaw,pitch:0,vx:0,vz:0,walk:0,wall:0,weapon:'fists',pose:'proud'},t,false,false,{})
   shadows[w.id]=w
 }
 bodies.forEach((body,i)=>{Ragdoll.draw(g,body,0);shadows[stage.losers[i].id]=body.pelvis})
}
// The arena that plays next. Its music downloads and its static geometry
// builds while players read results or draft, not when the countdown starts.
function nextArena(){
 if(!playing||range||!state)return null
 // Never during a live round: a download competes with snapshots and a
 // build can take 80 ms. Lobby, results and the draft are quiet moments.
 if(state.phase==='lobby')return state.map
 if(state.horde&&state.phase==='draft')return Arena.hordeRoute[state.round]
 if((state.phase==='end'||state.phase==='draft')&&state.rotate&&state.route)return state.route[state.stop+1]??null
 return null
}
function upcoming(){
 const map=nextArena()
 if(map==null)return
 SFX.prefetch?.(Arena.at(map)?.track??map)
 render.prepare?.(map,state.integrity)
}
let lastMenu=-100
// The Rematch, Lobby and Exit buttons under the match results. Guests only
// get Exit, since the host decides what the room does next.
function placeMatchBar(){
 const spot=playing&&!paused&&!editing&&!keys.Tab&&state?.phase==='over'?matchSpot:null
 if(matchBar.hidden!==!spot)matchBar.hidden=!spot
 if(!spot)return
 $('rematchMatch').hidden=$('lobbyMatch').hidden=!spot.host
 $('lobbyMatch').textContent=net?'Lobby':'Settings'
 matchBar.classList.toggle('guest',!spot.host)
 matchBar.style.left=spot.x+'px'
 matchBar.style.top=spot.y+'px'
 matchBar.style.transform='translate(-50%,-50%) scale('+spot.s+')'
}
function loop(now){
 const dt=min(.1,max(0,(now-last)/1000));last=now
 matchSpot=null
 if(dt>0)fps+=((1/dt)-fps)*.04
 if(!playing){t+=dt;if(now-lastMenu>32){backdrop(true);lastMenu=now}}
 else if(!paused||net){
   t+=dt;clock+=dt;acc+=dt
   while(acc>=1/60){spring(1/60);tick();acc-=1/60}
   net?.render?.(acc*60)
   frame(dt)
 }
 adaptResolution(dt,playing&&!paused)
 placeMatchBar()
 const pilot=state?.players[me]
 const flying=playing&&!paused&&state?.phase==='live'&&!state.waitingForPlayers&&pilot?.hp
 SFX.flight?.(flying?(pilot.thrust?2:pilot.glide?1:0):0,pilot?.vy)
 const match=playing&&!range&&state&&(state.phase==='live'||state.phase==='end'||state.phase==='countdown')
 const mix=paused ? .15 : state?.phase==='end'||state?.phase==='countdown' ? .32 : 1
 const cue=!playing ? 'menu' : match ? Arena.at(state.map).track??state.map : null
 SFX.music(cue,+$('music').value/100*mix)
 upcoming()
 requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
