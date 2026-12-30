// Drive the same event listeners and fixed-step client loop as the standalone page.
// This exercises browser game logic; WebGL, pointer capture and audio are stand-ins here.
const test=require('node:test'),assert=require('node:assert/strict')
const {read}=require('./support/load.cjs')
function session(botInput,host){
 const listeners={},elements={},tones=[],draws=[]
 const noop=()=>{},on=(key,fn)=>listeners[key]=fn
 const labels=[]
 const ctx=new Proxy({fillText:text=>labels.push(text),createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop})},{get:(x,y)=>x[y]||noop})
 function element(){
   let active=false
   return {parentElement:{},firstElementChild:{},hidden:true,classList:{toggle:(key,v)=>active=v,contains:()=>active},style:{},children:[],value:'10',setAttribute(k,v){this[k]=v},removeAttribute:noop,addEventListener:on,getContext:()=>ctx,requestPointerLock(){doc.pointerLockElement=this;listeners.pointerlockchange()}}
 }
 const doc={getElementById:id=>elements[id]??=element(),addEventListener:on,exitPointerLock(){this.pointerLockElement=null;listeners.pointerlockchange()}}
 // Tests start in Bell Foundry with the classic arsenal unless they pick otherwise.
 doc.getElementById('arena').value='0'
 doc.getElementById('loot').value='classic'
 const html=read('shell.html')
 for(const [,id,buttons] of html.matchAll(/<div class="choices" id="(\w+)"[^>]*>(.*?)<\/div>/g)){
   doc.getElementById(id).children=Array.from(buttons.matchAll(/<button value="([^"]+)"/g),([,value])=>({...element(),value}))
 }
 for(const [,id,options] of html.matchAll(/<select id="(\w+)">(.*?)<\/select>/g)){
   doc.getElementById(id).children=Array.from(options.matchAll(/<option value="([^"]*)"/g),([,value])=>({value}))
 }
 doc.getElementById('fov').value=html.match(/id="fov"[^>]*value="(\d+)"/)[1]
 const code='const Path2D=class {};\n'+['horde-maps','arena','horde','sim','bots','render','looks','models','ragdoll','kit','wild','codex','horde-art','horde-view','curtain'].map(read).join('\n;\n')+`
 if(botInput)Bots.think=botInput
 if(host)host.create=Sim.create
 const history=host?.history,Online=host?.online,document=doc,localStorage=host?.storage||{getItem:()=>null},innerWidth=1600,innerHeight=900,devicePixelRatio=1,location=host?.url||{protocol:'file:'},requestAnimationFrame=()=>{},performance={now:()=>time()}
 const SFX={init(){},volume(){},music(map,level){this.track={map,level}},play(...a){recordings.push(a)}}
 Graphics.init=()=> (cam,g,gun,t,players,flash,fov)=>{
   for(const mesh of [g,gun])if(mesh){
     const p=mesh.packed()
     check(p.length%30===0&&p.every(Number.isFinite))
   }
   check([cam.x,cam.y,cam.z,cam.yaw,cam.pitch,fov].every(Number.isFinite))
   draws.push({cam,fov,gun:gun&&{emitter:!!gun.emitter,size:gun.packed().length}})
 }
 `+read('game')+`
 return {loop,events,Sim,get gore(){return gore},get feed(){return feed},get roundKills(){return roundKills},get bearings(){return hitBearings},get claw(){return motion.claw},get track(){return SFX.track},get swingTime(){return motion.swing?.t},get s(){return state},get ads(){return motion.ads},get range(){return range},get mode(){return mode},get paused(){return paused},get label(){return hud['aria-label']}}
 `
 let i=0
 const api=new Function('doc','addEventListener','recordings','draws','check','botInput','host','time',code)(doc,on,tones,draws,assert.ok,botInput,host,()=>i*1000/60)
 const press=(code,action='keydown')=>listeners[action]({code,preventDefault:noop})
 const tap=code=>{press(code);press(code,'keyup')}
 function run(n){while(n--)api.loop(++i*1000/60)}
 function click(button,down=true){listeners[down?'mousedown':'mouseup']({button})}
 return {api,run,tones,draws,labels,click,tap,press,elements,move:(movementX,movementY)=>listeners.mousemove({movementX,movementY})}
}
function botMatch(input){
 const client=session(input)
 client.elements.practice.onclick()
 client.elements.level.children[1].onclick()
 client.elements.grunts.value='none';client.elements.grunts.onchange()
 return client
}
test('Practice starts solo by default and lobby size counts the player',()=>{
 const {elements,api}=session()
 elements.practice.onclick()
 assert.equal(elements.level.children[0]['aria-pressed'],true)
 for(const group of [elements.count,elements.rules]){
   assert.ok(!group.parentElement.hidden)
   for(const button of group.children)assert.equal(button.disabled,button.value!=='horde')
 }
 elements.play.onclick()
 assert.equal(api.s.solo,true)
 for(const size of [2,3,4]){
   const {elements,api}=botMatch()
   assert.ok(elements.count.children.every(button=>!button.disabled))
   elements.count.children[size-2].onclick()
   elements.play.onclick()
   assert.equal(api.s.players.length,size)
 }
})
test('fixed team size and solo practice preserve the free-for-all selection',()=>{
 const {elements}=botMatch()
 const {rules,count,level}=elements
 count.children[1].onclick()
 rules.children[1].onclick()
 assert.ok(count.children.every(button=>button.disabled))
 assert.equal(count.children[2]['aria-pressed'],true)
 level.children[0].onclick()
 assert.ok(count.children.every(button=>!button['aria-pressed']))
 level.children[1].onclick()
 rules.children[0].onclick()
 assert.equal(count.children[1]['aria-pressed'],true)
 assert.equal(count.children[1].disabled,false)
})
test('Horde Practice hides versus settings and plays with live traps, swaps, perks and rematches',()=>{
 const {elements,api,run,tap,press,labels,click}=session()
 elements.practice.onclick()
 elements.rules.children.find(b=>b.value==='horde').onclick()
 elements.route2.onclick()
 assert.equal(elements.route2['aria-pressed'],true)
 assert.equal(elements.mapName.textContent,'Crown Belfry')
 assert.match(elements.routeHint.textContent,/chapel doors/)
 assert.ok(elements.arenaRules.hidden&&!elements.hordeBrief.hidden)
 assert.equal(elements.play.disabled,false)
 elements.play.onclick()
 const s=api.s
 assert.equal(s.players.length,1)
 assert.equal(s.phase,'countdown')
 s.time=.01;run(3)
 assert.match(api.label,/Horde. Wave 1 of 9, live/)
 assert.equal(s.map,'freight')
 tap('KeyT');run(2)
 assert.equal(s.horde.calls.length,1)
 assert.match(api.label,/marked/)
 run(67)
 const life=s.horde.calls[0].life
 click(1);click(1,false);run(2)
 assert.ok(s.horde.calls[0].life>life)
 assert.equal(s.players[0].ammo,18)
 tap('KeyG');tap('KeyR');tap('KeyQ');run(2)
 assert.equal(s.horde.lures.length,1);assert.equal(s.traps[0].linked,0)
 assert.equal(s.players[0].mod,'knell')
 press('Tab');run(2);press('Tab','keyup')
 assert.ok(labels.includes('REVIVES')&&labels.includes('SETUPS'))
 tap('KeyP');assert.ok(api.paused&&!elements.hordeHelp.hidden&&elements.normalKeys.hidden)
 tap('KeyP')
 Object.assign(s.horde,{wave:3,left:0,rifts:[]})
 s.grunts=[]
 run(2)
 assert.ok(s.horde.lift)
 press('KeyW');run(249);press('KeyW','keyup')
 assert.ok(s.players[0].boarded)
 assert.equal(s.phase,'draft')
 assert.ok(s.offers[0].includes('spring')&&!s.offers[0].includes('medic'))
 const slot=s.offers[0].indexOf('trapper')
 tap('Digit'+(slot+1));run(34)
 assert.equal(s.phase,'countdown');assert.equal(s.map,api.Sim.horde.route[1])
 assert.ok(s.players[0].bubble)
 assert.equal(s.players[0].spikes,3);assert.equal(s.players[0].mod,'knell')
 s.time=.01;run(3)
 s.players[0].hp=0;run(3)
 assert.equal(s.outcome,'wipe');assert.ok(labels.includes('SQUAD WIPED'))
 run(60);assert.equal(elements.matchActions.hidden,false)
 elements.rematchMatch.onclick();run(2)
 assert.equal(api.s.horde.wave,1);assert.deepEqual(api.s.builds,[[]])
})
// A stand-in for the online client that records the room request and edits.
function onlineHost(href,extra={}){
 const host={url:new URL(href),sent:[],history:{replaceState(_,__,url){host.link=url.href}},...extra,
   online:{connect(receive,fail,room,opts){
     Object.assign(host,{receive,fail,code:room,opts})
     return {tick(){},close(){host.closed=true},status:()=>({phase:'live',rtt:15,humans:2}),settings:o=>host.sent.push(o),after:c=>(host.after??=[]).push(c),ready(){},begin(){}}
   }}}
 return host
}
function lobbyState(host,patch={}){
 const s=host.create(4,{loot:'classic',grunts:false,map:0})
 return Object.assign(s,{phase:'lobby',host:0,level:1,names:['HOST','GUEST','',''],ready:[false,false,null,null]},patch)
}
test('Horde hosts send the mode, guests see the friendly fire rules and the lobby can return to versus',()=>{
 const host=onlineHost('https://game.example/')
 const {elements,api,run,labels}=session(null,host)
 elements.hostGame.onclick()
 elements.rules.children.find(b=>b.value==='horde').onclick()
 elements.play.onclick()
 assert.equal(host.opts.mode,'horde')
 const s=Object.assign(host.create(4,{horde:true}),{noBots:true,phase:'lobby',host:1,names:['GUEST','HOST','',''],ready:[false,false,null,null]})
 host.receive(s,[],0,[0,1]);run(3)
 assert.match(api.label,/Horde · Last Bell/)
 assert.ok(labels.some(x=>x.includes('FRIENDLY FIRE 35%')))
 host.receive(lobbyState(host,{host:1}),[],0,[0,1]);run(3)
 assert.match(api.label,/Free for all/)
 assert.ok(elements.hordeBrief.hidden&&!elements.arenaRules.hidden)
})
test('Horde credits local weapon and variant kills to the Codex, never friendly fire or partner kills',()=>{
 const saved={}
 const storage={getItem:k=>saved[k]??null,setItem:(k,v)=>saved[k]=v}
 const host=onlineHost('https://game.example/',{storage})
 const {elements,api}=session(null,host)
 elements.hostGame.onclick();elements.play.onclick()
 const s=host.create(2,{horde:true})
 s.players[1].hp=2
 host.receive(s,api.Sim.step(s,[{fire:true,yaw:Math.PI/2,pitch:.04}]),0,[0,1],true)
 assert.equal(s.players[1].hp,0)
 assert.equal(saved['dr.kills'],undefined)
 const kill={type:'gruntDeath',target:9,kind:'runner',x:0,y:1,z:0,weapon:'shotgun',mod:'knell'}
 api.events([{...kill,id:1},{...kill,id:0}])
 assert.deepEqual(JSON.parse(saved['dr.kills']),{'w:shotgun':1,'v:knell':1})
})
test('Horde shows link timing to a teammate, then distinguishes the spike owner from anyone in danger',()=>{
 for(const me of [0,1]){
   const host=onlineHost('https://game.example/')
   const {api,run,elements,labels}=session(null,host)
   elements.hostGame.onclick();elements.play.onclick()
   const s=Object.assign(host.create(2,{horde:true}),{names:['SPARKS','ANVIL'],host:0})
   host.receive(s,api.Sim.step(s,[{possess:true},{}]),me,[0,1],true);run(2)
   assert.match(api.label,/Press R to link spikes/)
   assert.ok(labels.some(x=>String(x).includes('LINK SPIKES')))
   labels.length=0
   host.receive(s,api.Sim.step(s,[{},{gear:true}]),me,[0,1],false);run(2)
   assert.equal(api.label.includes('Move off the spikes'),me===0)
   assert.ok(labels.some(x=>String(x).startsWith(me?'LINKED  ':'CLEAR SPIKES  ')))
   assert.ok(!labels.some(x=>String(x).includes('LINK SPIKES')))
 }
})
test('friendly fire warns both screens without the rewarding hit marker and keeps the rescue visible',()=>{
 for(const me of [0,1]){
   const host=onlineHost('https://game.example/')
   const {api,run,elements,labels,tones}=session(null,host)
   elements.hostGame.onclick();elements.play.onclick()
   const s=Object.assign(host.create(2,{horde:true}),{names:['SPARKS','ANVIL'],host:0})
   const [p,q]=s.players
   q.hp=2
   const ev=api.Sim.step(s,[{fire:true,yaw:Math.PI/2,pitch:.04}])
   assert.equal(q.hp,0)
   host.receive(s,ev,me,[0,1],true);run(2)
   const warning=me?'FRIENDLY FIRE   /   FROM SPARKS':'FRIENDLY FIRE   /   HIT ANVIL'
   assert.ok(labels.includes(warning))
   assert.ok(api.label.includes(warning))
   assert.ok(!tones.some(([kind])=>kind==='confirm'))
   assert.ok(labels.some(x=>String(x).includes(me?'TO REVIVE':'REVIVE ANVIL')))
 }
})
test('Create room makes a fresh room with the chosen settings and links only its code',()=>{
 const host=onlineHost('https://game.example/')
 const {elements}=session(null,host)
 elements.hostGame.onclick()
 assert.equal(elements.codeRow.hidden,true)
 assert.equal(host.link,'https://game.example/')
 elements.rules.children[1].onclick()
 elements.grunts.value='normal';elements.grunts.onchange()
 elements.level.children[3].onclick()
 assert.equal(host.link,'https://game.example/')
 elements.play.onclick()
 assert.match(host.code,/^[A-Z2-9]{6}$/)
 assert.deepEqual({mode:host.opts.mode,grunts:host.opts.grunts,skill:host.opts.skill,lobby:host.opts.lobby},{mode:'teams',grunts:'normal',skill:2,lobby:1})
 assert.deepEqual({speed:host.opts.speed,gravity:host.opts.gravity,wallrun:host.opts.wallrun},{speed:'normal',gravity:'normal',wallrun:'on'})
 assert.equal(host.link,'https://game.example/?room='+host.code)
 // Leaving clears the address bar and the next room gets a new code.
 const first=host.code
 elements.quit.onclick()
 assert.equal(host.link,'https://game.example/')
 elements.play.onclick()
 assert.notEqual(host.code,first)
})
test('old invite links drop their settings and keep your own',()=>{
 const host=onlineHost('https://game.example/?room=TEST&mode=teams&skill=2&grunts=on&map=99&loot=lasers&extras=__proto__')
 const {elements}=session(null,host)
 assert.equal(elements.code.value,'TEST')
 assert.equal(elements.rules.value,'ffa')
 assert.equal(elements.level.value,'off')
 assert.equal(elements.grunts.value,'none')
 assert.equal(elements.loot.value,'classic')
 assert.equal(host.link,'https://game.example/?room=TEST')
})
test('match settings are remembered between visits',()=>{
 const saved={}
 const storage={getItem:k=>saved[k]??null,setItem:(k,v)=>saved[k]=v}
 const first=session(null,onlineHost('https://game.example/',{storage}))
 first.elements.practice.onclick()
 first.elements.level.children[2].onclick()
 first.elements.rules.children[1].onclick()
 const {elements}=session(null,onlineHost('https://game.example/',{storage}))
 assert.equal(elements.level.value,'1')
 assert.equal(elements.rules.value,'teams')
 saved['dr.match']='{"level":"9","loot":"lasers"}'
 const fresh=session(null,onlineHost('https://game.example/',{storage}))
 assert.equal(fresh.elements.level.value,'off')
 assert.equal(fresh.elements.loot.value,'classic')
})
test('guests see the room settings, hear about changes and get their own back on leaving',()=>{
 const host=onlineHost('https://game.example/?room=PLAY')
 const {elements,run,labels}=session(null,host)
 elements.play.onclick()
 assert.equal(host.code,'PLAY')
 host.receive(lobbyState(host,{host:1}),[],0,[0,1],true)
 run(1)
 assert.equal(elements.level.value,'1')
 assert.equal(elements.roomSettings.hidden,true)
 // The host switches to teams with no bots. The room restarts in place.
 labels.length=0
 host.receive(lobbyState(host,{host:1,teams:true,noBots:true,gruntsEnabled:true}),[],0,[0,1],true)
 run(2)
 assert.equal(elements.rules.value,'teams')
 assert.equal(elements.level.value,'off')
 assert.equal(elements.grunts.value,'normal')
 assert.ok(labels.includes('HOST CHANGED THE ROOM SETTINGS'))
 elements.quit.onclick()
 assert.equal(elements.rules.value,'ffa')
 assert.equal(elements.level.value,'off')
 assert.equal(elements.grunts.value,'none')
 assert.equal(host.link,'https://game.example/')
})
test('the host edits room settings from the lobby and each change applies at once',()=>{
 const host=onlineHost('https://game.example/')
 const {elements,run,tap,press}=session(null,host)
 elements.hostGame.onclick()
 elements.level.children[2].onclick()
 elements.play.onclick()
 host.receive(lobbyState(host),[],0,[0],true)
 run(1)
 assert.equal(elements.roomSettings.hidden,false)
 assert.equal(elements.menu.hidden,true)
 tap('KeyS')
 assert.equal(elements.menu.hidden,false)
 assert.equal(elements.setupTitle.textContent,'Match settings')
 assert.equal(elements.playLabel.textContent,'Back to lobby')
 assert.equal(elements.matchSettings.hidden,false)
 assert.equal(elements.rooms.hidden,true)
 assert.equal(elements.lobbyActions.hidden,true)
 elements.grunts.value='normal';elements.grunts.onchange()
 elements.rules.children[1].onclick()
 assert.equal(host.sent.length,2)
 assert.deepEqual({grunts:host.sent[1].grunts,mode:host.sent[1].mode,skill:host.sent[1].skill},{grunts:'normal',mode:'teams',skill:1})
 // A snapshot sent before the server applied the edit does not undo it.
 host.receive(lobbyState(host),[],0,[0],true)
 assert.equal(elements.rules.value,'teams')
 // Keys belong to the menu while it is open. Enter must not start the match.
 press('Enter')
 assert.equal(elements.menu.hidden,false)
 tap('Escape')
 assert.equal(elements.menu.hidden,true)
 run(1)
 assert.equal(elements.lobbyActions.hidden,false)
 elements.roomSettings.onclick()
 assert.equal(elements.menu.hidden,false)
 elements.play.onclick()
 assert.equal(elements.menu.hidden,true)
 assert.equal(host.sent.length,2)
 // Losing the host seat closes the editor.
 elements.roomSettings.onclick()
 host.receive(lobbyState(host,{host:1,teams:true,gruntsEnabled:true}),[],0,[0,1],true)
 assert.equal(elements.menu.hidden,true)
 tap('KeyS')
 assert.equal(elements.menu.hidden,true)
})
test('after match point the host picks a rematch or the lobby with buttons, and guests can only leave',()=>{
 for(const seat of [0,1]){
   const host=onlineHost('https://game.example/?room=AGAIN')
   const {elements,run,labels}=session(null,host)
   elements.play.onclick()
   host.receive(lobbyState(host,{phase:'over',winner:0,host:seat,players:lobbyState(host).players.map((p,i)=>({...p,score:i?2:5}))}),[],0,[0,1],true)
   labels.length=0;run(80)
   assert.equal(elements.matchActions.hidden,false)
   assert.equal(elements.rematchMatch.hidden,seat!==0)
   assert.equal(elements.lobbyMatch.hidden,seat!==0)
   assert.equal(elements.lobbyMatch.textContent,'Lobby')
   assert.ok(!labels.includes('NEXT MATCH SOON'))
   if(seat){
     assert.ok(labels.includes('THE HOST PICKS A REMATCH OR THE LOBBY'))
     elements.exitMatch.onclick()
     assert.equal(host.closed,true)
     assert.equal(elements.menu.hidden,false)
     continue
   }
   elements.rematchMatch.onclick()
   elements.lobbyMatch.onclick()
   assert.deepEqual(host.after,['rematch','lobby'])
   // Back in the lobby, the results buttons give way to the lobby bar.
   host.receive(lobbyState(host),[],0,[0,1],true)
   run(1)
   assert.equal(elements.matchActions.hidden,true)
   assert.equal(elements.lobbyActions.hidden,false)
 }
})
test('practice uses the same settings menu between matches and plays again with the changes',()=>{
 const {elements,api,run,tap,labels}=botMatch()
 elements.play.onclick();run(5)
 // Not mid-match.
 assert.equal(elements.matchActions.hidden,true)
 elements.lobbyMatch.onclick()
 assert.equal(elements.menu.hidden,true)
 const finished=api.s
 labels.length=0
 finished.phase='over';finished.winner=0;run(60)
 // Match point frees the mouse for the buttons without opening the pause menu.
 assert.equal(api.paused,false)
 assert.equal(elements.help.hidden,true)
 assert.equal(elements.matchActions.hidden,false)
 assert.equal(elements.rematchMatch.hidden,false)
 assert.equal(elements.lobbyMatch.textContent,'Settings')
 assert.ok(!labels.some(l=>/ENTER|REMATCH/.test(l)))
 elements.lobbyMatch.onclick()
 assert.equal(elements.menu.hidden,false)
 run(1)
 assert.equal(elements.matchActions.hidden,true)
 assert.equal(elements.setupTitle.textContent,'Match settings')
 assert.equal(elements.playLabel.textContent,'Play again')
 assert.equal(elements.matchSettings.hidden,false)
 assert.equal(elements.rooms.hidden,true)
 // Back returns to the results without starting.
 tap('Escape')
 assert.equal(elements.menu.hidden,true)
 assert.equal(api.s,finished)
 assert.equal(api.paused,false)
 run(1)
 assert.equal(elements.matchActions.hidden,false)
 elements.lobbyMatch.onclick()
 elements.count.children[0].onclick()
 elements.grunts.value='normal';elements.grunts.onchange()
 assert.equal(elements.mutatorSummary.textContent,'Grunts')
 // The Grunts toggle and the Grunts card share one value, and On restores the last count.
 assert.equal(elements.gruntToggle.children[1]['aria-pressed'],true)
 elements.grunts.value='more';elements.grunts.onchange()
 elements.gruntToggle.children[0].onclick()
 assert.equal(elements.grunts.value,'none')
 assert.equal(elements.gruntToggle.children[0]['aria-pressed'],true)
 elements.gruntToggle.children[1].onclick()
 assert.equal(elements.grunts.value,'more')
 elements.grunts.value='normal';elements.grunts.onchange()
 // Mutator values live in hidden inputs and reach the next match.
 for(const [k,v] of [['gravity','crushing'],['wallrun','off'],['extras','mutations']]){elements[k].value=v;elements[k].onchange()}
 assert.equal(elements.mutatorSummary.textContent,'Round mutations · Crushing gravity +2')
 assert.equal(elements.mutatorsCount.textContent,'4 changed')
 elements.play.onclick()
 assert.equal(elements.menu.hidden,true)
 assert.notEqual(api.s,finished)
 assert.equal(api.s.players.length,2)
 assert.equal(api.s.gruntsEnabled,true)
 assert.deepEqual(api.s.tweaks,{gravity:'crushing',wallrun:'off'})
 assert.equal(api.s.extras,'mutations')
 assert.ok(api.s.players.every(p=>p.weight===2.2&&p.noWallRun))
 // Leaving the match returns to the practice setup.
 tap('KeyP');elements.quit.onclick()
 assert.equal(elements.setupTitle.textContent,'Practice')
 assert.equal(elements.playLabel.textContent,'Enter arena')
})
test('Join, Host and Practice open setup while Firing Range starts immediately',()=>{
 const host={url:new URL('https://game.example/'),history:{replaceState(_,__,url){host.link=url.href}}}
 const {elements,api}=session(null,host)
 assert.equal(elements.modes.hidden,false)
 assert.equal(elements.setup.hidden,true)
 elements.hostGame.onclick()
 assert.equal(elements.matchSettings.hidden,false)
 assert.equal(elements.rooms.hidden,false)
 assert.equal(elements.codeRow.hidden,true)
 elements.modeBack.onclick()
 assert.equal(host.link,'https://game.example/')
 elements.joinGame.onclick()
 assert.equal(elements.code.value,'')
 assert.equal(elements.codeRow.hidden,false)
 assert.equal(elements.matchSettings.hidden,true)
 assert.equal(elements.rooms.hidden,false)
 elements.modeBack.onclick()
 elements.practice.onclick()
 assert.equal(elements.setupTitle.textContent,'Practice')
 assert.equal(elements.rooms.hidden,true)
 assert.equal(elements.matchSettings.hidden,false)
 elements.modeBack.onclick()
 assert.equal(api.s,null)
 elements.range.onclick()
 assert.equal(elements.setup.hidden,true)
 assert.equal(api.s.training,true)
 assert.equal(api.s.players[0].weapon,'pistol')
})
test('field of view changes the resting camera and keeps pistol zoom fixed',()=>{
 const {elements,run,draws,click}=session()
 elements.range.onclick();run(13)
 assert.equal(draws.at(-1).fov,78)
 for(const value of [60,74,100]){
   elements.fov.value=String(value)
   elements.fov.oninput()
   run(1)
   assert.equal(elements.fovValue.textContent,value+'°')
   assert.equal(draws.at(-1).fov,value)
 }
 click(2);run(14)
 assert.equal(draws.at(-1).fov,48)
})
test('FOV input redraws the paused scene without ticking the match',()=>{
 const {api,elements,run,draws,tap}=botMatch()
 elements.play.onclick();run(90)
 tap('KeyP')
 const before=JSON.stringify(api.s),cam=draws.at(-1).cam
 for(const value of [95,70]){
   elements.fov.value=String(value)
   elements.fov.oninput()
   run(3)
   assert.equal(draws.at(-1).fov,value)
   assert.deepEqual(draws.at(-1).cam,cam)
   assert.ok(api.paused)
   assert.equal(JSON.stringify(api.s),before)
 }
 elements.back.onclick();run(1)
 assert.equal(draws.at(-1).fov,70)
})
test('range ADS stays up across target respawns and the pause panel still works',()=>{
 const {api,run,tones,draws,click,elements,press}=session()
 elements.range.onclick();run(13)
 click(2);run(14);assert.equal(api.ads,1);assert.equal(draws.at(-1).fov,48)
 click(0);run(3);click(0,false)
 assert.match(api.label,/HEADSHOT 50/);assert.equal(api.s.players[1].hp,50)
 assert.ok(tones.some(a=>a[0]==='hit'&&a[4].headshot))
 run(19);click(0);run(2);click(0,false);assert.equal(api.s.players[1].hp,0)
 const s=api.s,p=s.players[0],ammo=p.ammo
 assert.equal(s.phase,'live')
 press('KeyD');run(12);press('KeyD','keyup')
 assert.ok(p.x>.1);assert.equal(s.players[1].hp,0)
 run(23);assert.equal(s.players[1].hp,100)
 run(40);assert.equal(api.s,s);assert.equal(api.s.players[0],p)
 assert.equal(p.ammo,ammo);assert.equal(api.ads,1);assert.ok(p.x>.1)
 assert.equal(p.score,0);assert.equal(p.kills,1)
 press('KeyP');assert.ok(api.paused);elements.back.onclick();assert.ok(!api.paused)
})
test('range keeps the loadout and counts each kill once beyond five, then allows a manual reset',()=>{
 const {api,run,tap,click,labels,elements}=session()
 elements.range.onclick();run(16)
 const s=api.s,p=s.players[0]
 tap('KeyJ');p.hp=72
 for(let i=1;i<=6;i++){
   const target=s.players[1]
   target.hp=1
   click(0);run(2);click(0,false);run(35)
   assert.equal(target.hp,0);assert.equal(s.players[1].hp,100)
   assert.equal(s.players[1].death,null);assert.equal(p.kills,i)
   assert.equal(p.hp,72);assert.ok(p.jet);assert.equal(s.phase,'live')
   assert.ok(labels.includes('RANGE   /   STILL   /   '+i+' KILLS'))
 }
 tap('Backspace');run(2);assert.equal(api.s.players[0].hp,100);assert.ok(api.s.elapsed<.1)
})
test('range lets held automatic fire continue during a target death and restarts on player death',()=>{
 const {api,run,tap,click,elements}=session()
 elements.range.onclick();tap('Minus');run(16)
 const [p,q]=api.s.players
 q.hp=1;click(0);run(3);assert.equal(q.hp,0)
 const ammo=p.ammo
 run(16);assert.ok(p.ammo<ammo);assert.equal(api.s.players[1].hp,0)
 click(0,false);run(20);assert.equal(api.s.players[1].hp,100)
 p.hp=0;run(75);assert.equal(api.s.players[0].hp,100)
 assert.equal(api.s.players[0].weapon,'smg')
})
test('all five range weapons fire; target movement and blade drill work',()=>{
 const {api,run,click,tap,tones,elements}=session()
 elements.range.onclick()
 for(let digit=1;digit<=5;digit++){
   tap('KeyR');tap('Digit'+digit);run(14)
   click(0);run(2);click(0,false)
   if(digit===2)assert.equal(api.s.players[0].ammo,9)
   run(34)
 }
 assert.equal(new Set(tones.filter(a=>a[0]==='shoot').map(a=>a[1])).size,5)
 tap('KeyT');run(25);assert.notEqual(api.s.players[1].x,0)
 tap('KeyT');run(99);click(2);run(13)
 assert.equal(api.s.players[0].hp,100)
 assert.ok(tones.some(a=>a[0]==='parry'))
 click(0);run(12);assert.ok(tones.some(a=>a[0]==='slash'&&a[4].counter))
})
test('duel controls auto-equip and hold right for aiming; release and fire',()=>{
 const {api,run,press,click,elements}=botMatch()
 elements.play.onclick();run(182);press('KeyW');run(25);press('KeyW','keyup')
 assert.equal(api.s.players[0].weapon,'pistol')
 click(2);run(11);assert.equal(api.ads,1);click(2,false);run(10)
 assert.equal(api.ads,0)
 click(0);run(2);click(0,false);assert.equal(api.s.players[0].ammo,17)
})
test('pressing R on the round result readies up and skips the wait in a local match',()=>{
 const {api,run,labels,elements,tap}=botMatch(()=>({}))
 elements.play.onclick();run(130)
 assert.equal(api.s.phase,'live')
 tap('KeyR');run(2)
 assert.equal(api.s.phase,'live')
 api.s.players[0].hp=0;run(2)
 assert.equal(api.s.phase,'end')
 run(140)
 assert.ok(labels.includes('ROUND LOST'))
 assert.ok(labels.includes('   READY UP'))
 tap('KeyR');run(2)
 assert.equal(api.s.round,2)
 assert.equal(api.s.phase,'countdown')
})
test('a lethal bot hit renders the countdown and starts the next round',()=>{
 const {api,run,labels,elements,draws,tones}=botMatch(()=>({yaw:Math.PI,pitch:0,fire:true}))
 elements.play.onclick()
 // The match opens frozen on 3, 2, 1, then GO.
 assert.equal(api.s.phase,'countdown')
 run(75)
 assert.equal(api.s.phase,'countdown')
 assert.ok(labels.includes('ROUND  1'))
 assert.deepEqual(labels.filter(x=>['3','2','1'].includes(x)).filter((x,i,a)=>a[i-1]!==x),['3','2'])
 // Three quick beats: the whole countdown is about two seconds.
 run(50)
 assert.equal(api.s.phase,'live')
 assert.ok(labels.includes('GO!'))
 // Each beat names its step so the tones climb 3, 2, 1, GO.
 assert.deepEqual(tones.filter(t=>t[0]==='count'||t[0]==='go').map(t=>t[0]==='go'?'go':t[4].beat),[3,2,1,'go'])
 const [player,bot]=api.s.players
 Object.assign(player,{x:0,z:-10,hp:1})
 Object.assign(bot,{x:0,z:-1.5,weapon:'pistol',ammo:18,cd:0})
 run(2)
 assert.equal(player.hp,0)
 assert.equal(api.s.phase,'end')
 // The death screen repeats the lethal kill feed row under the corner feed.
 labels.length=0;run(1)
 for(const name of [api.s.bots[1],'YOU'])assert.equal(labels.filter(l=>l===name||name==='YOU'&&l==='YOUR').length,2)
 assert.ok(!labels.some(l=>String(l).startsWith('ELIMINATED BY')))
 assert.ok(!labels.includes('ROUND LOST'))
 run(71)
 assert.match(api.label,/Killer focus/)
 assert.ok(draws.at(-1).fov<35)
 assert.ok(draws.at(-1).cam.portrait)
 assert.ok(!labels.includes('ROUND LOST'))
 run(31)
 assert.ok(labels.includes('ROUND LOST'))
 assert.ok(labels.includes(api.s.bots[1]+' WINS THE ROUND'))
 // Round over stays lean: no reason line or next-arena line.
 assert.ok(!labels.includes('LAST ONE STANDING'))
 assert.ok(labels.includes('1 / 5')&&labels.includes('0 / 5'))
 // The result holds for fifteen seconds.
 run(830)
 assert.deepEqual([...new Set(labels.filter(s=>String(s).startsWith('NEXT ROUND IN')))],
   Array.from({length:15},(_,i)=>'NEXT ROUND IN  '+(15-i)))
 assert.equal(api.s.round,2)
 // Each new round counts down again before play resumes.
 assert.equal(api.s.phase,'countdown')
 labels.length=0;run(10)
 assert.ok(labels.includes('ROUND  2')&&labels.includes('3'))
 assert.ok(labels.includes('YOU  0      '+api.s.bots[1]+'  1'))
 run(180)
 assert.equal(api.s.phase,'live')
 assert.equal(api.s.players[0].hp,100)
 assert.equal(api.s.players[1].score,1)
})
test('confirmed damage follows the player’s shots, including the winning shot before the scoreboard',()=>{
 const {api,run,click,elements,tones,labels,move}=botMatch(()=>({yaw:Math.PI}))
 elements.play.onclick();run(183)
 const [p,q]=api.s.players
 move(-p.yaw/.0022,0)
 Object.assign(p,{x:0,z:-10,weapon:'pistol',ammo:18})
 Object.assign(q,{x:0,z:-1.5})
 const fire=()=>{click(0);run(2);click(0,false)}
 const cues=()=>tones.filter(a=>a[0]==='confirm')
 fire()
 assert.equal(cues().length,1)
 assert.ok(cues()[0][4].headshot)
 assert.equal(cues()[0][4].damage,50)
 assert.ok(!labels.includes('HEADSHOT'))
 assert.match(api.label,/HEADSHOT 50/)
 run(21);labels.length=0;fire()
 assert.equal(api.s.phase,'end')
 assert.ok(labels.includes('ELIMINATED  '+api.s.bots[1]))
 assert.equal(cues().length,2)
 assert.ok(cues()[1][4].kill)
 assert.ok(!labels.includes('ROUND WON'))
 run(37);assert.ok(labels.includes('ROUND WON'))
 assert.ok(labels.includes('YOU WIN THE ROUND'))
})
test('shotgun contact plays a single marker for actual damage, while misses play none',()=>{
 const {api,run,click,elements,tones,tap}=session()
 elements.range.onclick();tap('Digit2');run(13)
 const target=api.s.players[1]
 target.z=-7.5
 click(0);run(1);click(0,false)
 const cues=()=>tones.filter(a=>a[0]==='confirm')
 assert.equal(cues().length,1)
 assert.equal(cues()[0][4].damage,100-target.hp)
 assert.ok(cues()[0][4].damage>18)
 tap('KeyR');tap('Digit1');run(15)
 api.s.players[1].x=6
 click(0);run(1)
 assert.equal(cues().length,1)
})
test('ordinary hits are distinct from headshots, and incoming fire never confirms an outgoing hit',()=>{
 const {api,run,click,elements,tones,move,tap}=session()
 elements.range.onclick();run(15);move(0,17)
 click(0);run(3);click(0,false)
 const markers=()=>tones.filter(a=>a[0]==='confirm')
 assert.equal(markers().length,1)
 assert.equal(markers()[0][4].headshot,false)
 assert.equal(markers()[0][4].kill,false)
 assert.match(api.label,/BODY 22/)
 tap('KeyT');tap('KeyT');run(125)
 assert.ok(api.s.players[0].hp<100)
 assert.equal(markers().length,1)
 assert.doesNotMatch(api.label,/BODY 22/)
})
test('hosted menu normalises the invite, joins the named room and shows connected humans',()=>{
 const host={
   url:new URL('http://localhost:8080/?online&room=abcd'),
   history:{replaceState(_,__,url){host.link=url.href}},
   online:{connect(onFrame,onError,code){
      host.code=code
      host.receive=onFrame
      return {tick(){},close(){host.closed=true},status:()=>({phase:'live',rtt:15,humans:2})}
   }}
 }
 const {elements,api,run,labels,press}=session(null,host)
 assert.equal(elements.code.value,'ABCD')
 elements.code.value='mech-3'
 elements.code.oninput()
 assert.equal(elements.code.value,'MECH3')
 elements.play.onclick()
 assert.equal(host.code,'MECH3')
 assert.equal(new URL(host.link).searchParams.get('room'),'MECH3')
 const live=host.create(4)
 host.receive(live,[],1,[0,1],true)
 run(4)
 assert.ok(labels.includes('4 ALIVE'))
 press('Backquote');run(1)
 assert.ok(labels.includes('ROOM MECH3   2/4 PLAYERS   15 MS'))
 assert.match(api.label,/PLAYER 1 0, YOU 0/)
 press('KeyP')
 elements.quit.onclick()
 assert.ok(host.closed)
})
test('kill feed shows killer, weapon, headshot skull and victim, tinted by your involvement',()=>{
 const {api,run,click,elements,labels,move}=botMatch(()=>({yaw:Math.PI}))
 elements.count.children[1].onclick()
 elements.play.onclick();run(183)
 const [p,q]=api.s.players
 move(-p.yaw/.0022,0)
 Object.assign(p,{x:0,z:-10,weapon:'pistol',ammo:18})
 Object.assign(q,{x:0,z:-1.5})
 const fire=()=>{click(0);run(2);click(0,false)}
 fire();run(21);labels.length=0;fire()
 assert.equal(q.hp,0)
 const [,cinder,anvil]=api.s.bots
 const {verb,...row}=api.feed[0]
 assert.deepEqual({...row,time:0},{killer:'YOU',victim:cinder,weapon:'pistol',label:'MAGNUM',head:true,self:false,tone:'kill',time:0})
 assert.ok(api.gore.head.includes(verb),'a headshot reads as one')
 const [pre,post='']=verb.split('~').map(t=>t.trim()),own=post.match(/^'\S*/)?.[0]||''
 for(const name of ['YOU',cinder+own,pre,post.slice(own.length).trim()].filter(Boolean))assert.ok(labels.includes(name),name+' in '+labels.join('|'))
 const death=(id,target,weapon,zone='body')=>api.events([{type:'death',id,target,weapon,zone,x:0,y:1,z:0}])
 death(2,0,'rocket');death(2,1,'smg');death(2,2,'lava')
 assert.deepEqual(api.feed.slice(0,3).map(f=>[f.tone,f.head,f.self]),[['other',false,true],['other',false,false],['death',false,false]])
 assert.ok(api.gore.lava.self.includes(api.feed[0].verb),'lava has its own self-inflicted lines')
 assert.ok(api.gore.blast.includes(api.feed[2].verb),'rockets gib')
 labels.length=0;run(1)
 assert.ok(labels.includes(anvil),'self-inflicted rows still name the victim')
 assert.equal(labels.filter(l=>l===anvil).length,3,'the third bot kills twice, then the lava row names it once as victim only')
 for(const f of api.feed.slice(0,3))for(const part of f.verb.split('~').map(t=>t.trim().replace(/^'\S*\s*/,'')).filter(Boolean))assert.ok(labels.includes(part),'every row prints its verb')
 run(60*5+30)
 assert.equal(api.feed.length,0,'rows expire')
})
test('every client in a room reads the same kill line, even with different local state',()=>{
 const clients=[botMatch(()=>({})),botMatch(()=>({}))]
 for(const c of clients){c.elements.count.children[2].onclick();c.elements.play.onclick();c.run(183)}
 // One client lags a round behind and has a stale death count for everyone.
 Object.assign(clients[1].api.s,{round:clients[0].api.s.round+3})
 for(const p of clients[1].api.s.players)p.deaths=(p.deaths|0)+5
 const kills=[]
 for(const weapon of ['pistol','sword','hammer','rocket','shotgun','microwave','sniper','lava','spikes','void','bass','rings','rapier'])
   for(const [id,target] of [[1,2],[2,1],[2,2]])for(const zone of ['head','body'])for(const tally of [0,1,4])
     kills.push({type:'death',id,target,weapon,zone,tally,x:0,y:1,z:0})
 const lines=clients.map(c=>kills.map(k=>{c.api.events([k]);return c.api.feed[0].verb}))
 assert.deepEqual(lines[0],lines[1])
 assert.ok(new Set(lines[0]).size>20,'kills draw a spread of lines')
})
test('Abracadabra and legendary kills keep their own lines even on headshots and stone finishers',()=>{
 const {api,elements,run,labels}=botMatch(()=>({}))
 elements.play.onclick();run(183)
 const kill=(weapon,tally,stoneShatter=false)=>{
   api.events([{type:'death',id:1,target:0,weapon,tally,stoneShatter,zone:'head',x:0,y:1,z:0}])
   return api.feed[0]
 }
 const first=kill('bloom',1)
 assert.equal(first.verb,'TURNED ~ INTO A HORCRUX')
 labels.length=0;run(1)
 const i=labels.indexOf('TURNED')
 assert.deepEqual(labels.slice(i,i+3),['TURNED','YOU','INTO A HORCRUX'])
 for(const kind of ['bloom',...Object.keys(api.Sim.relics)]){
   const weapon=kind==='gorgon'?'pistol':kind
   for(let tally=1;tally<=12;tally++){
     const f=kill(weapon,tally,kind==='gorgon')
     assert.equal(f.weapon,weapon)
     assert.ok(api.gore[kind].includes(f.verb))
     assert.equal(f.verb,api.roundKills.at(-1).verb)
   }
 }
})
test('every gore line fits the feed and places the victim at most once',()=>{
 const {api}=session()
 const pools=Object.entries(api.gore).flatMap(([k,v])=>Array.isArray(v)?[[k,v]]:[[k+'.by',v.by],[k+'.self',v.self]])
 for(const [kind,lines] of pools){
   assert.ok(lines.length>=5,kind+' has variety')
   assert.equal(new Set(lines).size,lines.length,kind+' has no repeats')
   for(const line of lines){
     assert.match(line,/^[A-ZÉ0-9 '~-]+$/,line)
     assert.ok(line.length<=26,line+' is too long for the feed')
     const marks=line.split('~').length-1
     assert.ok(kind.endsWith('self')?marks===0:marks<=1,line)
     if(marks)assert.ok(!line.startsWith('~'),line)
   }
 }
})
test('the round results card lists every kill of that round and clears for the next',()=>{
 const {api,run,click,elements,labels,move}=botMatch(()=>({yaw:Math.PI}))
 elements.play.onclick();run(183)
 const [p,q]=api.s.players
 move(-p.yaw/.0022,0)
 Object.assign(p,{x:0,z:-10,weapon:'pistol',ammo:18})
 Object.assign(q,{x:0,z:-1.5})
 const fire=()=>{click(0);run(2);click(0,false)}
 fire();run(21);fire()
 assert.equal(api.s.phase,'end')
 assert.deepEqual(api.roundKills.map(f=>[f.killer,f.victim,f.head,f.tone]),[['YOU',api.s.bots[1],true,'kill']])
 run(60);labels.length=0;run(1)
 assert.ok(labels.includes('ROUND KILLS'))
 assert.equal(labels.filter(l=>l==='YOU').length,2,'the score row and the recap row; no corner feed underneath')
 run(60*21+200)
 assert.equal(api.s.round,2)
 assert.equal(api.roundKills.length,0)
 labels.length=0;run(1)
 assert.ok(!labels.includes('ROUND KILLS'))
})
test('in 2 vs 2 a teammate’s kills and deaths use duller shades of green and red',()=>{
 const {api,run,elements}=botMatch(()=>({}))
 elements.rules.children[1].onclick()
 elements.play.onclick();run(183)
 assert.equal(api.s.teams,true)
 // You are seat 0; seat 2 is your teammate, seats 1 and 3 the other side.
 const death=(id,target,weapon='smg')=>api.events([{type:'death',id,target,weapon,zone:'body',x:0,y:1,z:0}])
 death(2,1);death(1,2);death(2,2,'lava');death(1,1,'lava');death(0,3);death(3,0)
 assert.deepEqual(api.feed.map(f=>f.tone).reverse(),['allyKill','allyDeath','allyDeath','other','kill','death'])
})
test('movement drill starts beside a wall and renders sided audio, kick and dash feedback',()=>{
 const {api,run,tap,press,elements,labels,tones,draws}=session()
 elements.hints.checked=true;elements.motion.value='70';elements.range.onclick()
 for(let i=0;i<3;i++)tap('KeyT')
 assert.equal(api.s.players[0].weapon,'fists')
 press('KeyW');run(10);tap('Space');run(17)
 assert.match(api.label,/Wall running left/)
 assert.ok(labels.includes('WALL RUN'))
 assert.ok(tones.some(a=>a[0]==='wallStep'&&a[3]<0))
 assert.ok(draws.at(-1).cam.roll<-.10)
 tap('Space');run(3);assert.ok(tones.some(a=>a[0]==='jump'&&a[4].kick))
 press('KeyW','keyup')
 tap('KeyT')
 for(const [key,name] of [['KeyA','left'],['KeyD','right'],['KeyS','back'],['KeyW','slide']]){
   tap('KeyR');press(key);tap('KeyC');run(6)
   assert.equal(api.s.players[0].evade,name)
   assert.match(api.label,name==='slide'?/Sliding/:new RegExp('Dashing '+name))
   assert.ok(draws.at(-1).fov>78)
   press(key,'keyup')
 }
})
test('rocket drill returns a missile, shows credit, then allows a dodge with a panned pass and nearby blast',()=>{
 const {api,run,tones,elements,tap,click,press,labels}=session()
 elements.hints.checked=true;elements.range.onclick();tap('KeyG');run(84)
 // Key hints draw the key as its own keycap label beside the action text.
 assert.ok(labels.includes('RMB')&&labels.includes(' RETURN NOW'))
 assert.ok(!labels.some(s=>/[[\]]/.test(s)),'no raw [KEY] token reaches the screen')
 click(2);run(2);click(2,false);run(17)
 assert.match(api.label,/REFLECT 100/)
 assert.ok(tones.some(a=>a[0]==='return'))
 tap('KeyR');run(77);press('KeyD');run(12);press('KeyD','keyup');run(29)
 assert.ok(tones.some(a=>a[0]==='flyby'&&a[3]<-.4))
 assert.ok(tones.some(a=>a[0]==='boom'&&a[4].distance<6))
 assert.ok(api.s.players[0].hp>0&&api.s.players[0].hp<100)
 tap('KeyG');run(12);tap('KeyX');run(28)
 assert.match(api.label,/PULL 14/)
 assert.ok(api.s.players[1].z<-7)
})
test('HTTPS room invites show the room settings through lobby, countdown and live play',()=>{
 const host={
   url:new URL('https://game.example/?room=clash'),
   history:{replaceState(_,__,url){host.link=url.href}},
   online:{connect(onFrame,onError,code,options){
     host.code=code;host.options=options;host.receive=onFrame
     return {tick(){},begin(){host.started=true},close(){},status:()=>({phase:'live',humans:2})}
   }}
 }
 const {elements,api,run,tap,labels}=session(null,host)
 elements.callsign.value='Ace'
 elements.play.onclick()
 assert.deepEqual({name:host.options.name,lobby:host.options.lobby},{name:'Ace',lobby:1})
 assert.equal(host.code,'CLASH')
 assert.equal(host.link,'https://game.example/?room=CLASH')
 const state=host.create(4,{teams:true,wild:true,map:3,time:'unlimited'})
 Object.assign(state,{host:0,names:['ACE','PIXEL','',''],phase:'lobby',level:2})
 host.receive(state,[],0,[0,1],true);run(3)
 assert.match(api.label,/Lobby CLASH.*2 vs 2.*Enter/)
 assert.deepEqual([elements.rules.value,elements.level.value,elements.loot.value,elements.arena.value],['teams','2','wild','3'])
 assert.ok(labels.includes('PIXEL'))
 assert.ok(labels.some(s=>s.includes('NO TIME LIMIT')))
 assert.equal(elements.lobbyActions.hidden,false)
 assert.ok(!elements.beginMatch.disabled)
 elements.beginMatch.onclick();assert.ok(host.started)
 host.started=false;tap('Enter');assert.ok(host.started)
 // Starting the match leaves the lobby card for the arena and its countdown.
 state.phase='countdown';state.time=1.9;run(2)
 assert.ok(labels.includes('ROUND  1')&&labels.includes('3'))
 assert.ok(elements.lobbyActions.hidden)
 state.phase='live';state.time=75
 host.receive(state,[],0,[0,1],true);run(5)
 assert.match(api.label,/PIXEL 0/)
 // Unlimited rounds count up instead of down.
 assert.ok(labels.includes('1:15'))
})
test('range cycles modifiers for all five weapon families',()=>{
 const {elements,api,tap,run,click}=session()
 elements.range.onclick()
 for(let i=1;i<=5;i++){
   tap('KeyR');tap('Digit'+i)
   const seen=new Set(),mods=api.Sim.mods[api.s.players[0].weapon]
   for(let j=0;j<mods.length;j++){
     tap('KeyM');run(5);seen.add(api.s.players[0].mod)
     click(0);run(2);click(0,false)
   }
   assert.deepEqual([...seen],mods)
   tap('KeyM');assert.equal(api.s.players[0].mod,'')
 }
})
test('all seven Wild weapons fire through the range controller, including scope and secondary casts',()=>{
 const {api,run,tones,draws,click,elements,tap}=session()
 elements.range.onclick()
 for(const [key,type] of Object.entries({Digit7:'bomb',Digit8:'tome',Digit9:'axe',Digit0:'knife',Minus:'smg',Equal:'rifle',Backslash:'sniper'})){
   tap('KeyR');tap(key);run(16)
   assert.equal(api.s.players[0].weapon,type)
   if(type==='sniper'){click(2);run(24);assert.equal(draws.at(-1).fov,17)}
   const button=['tome','knife','axe'].includes(type)?2:0
   // Knives wind up while the button is held and throw on release.
   click(button);run(type==='knife'?Math.round(api.Sim.stats.knife.windup*60)+6:6);click(button,false);click(2,false)
   run(90)
   assert.ok(tones.some(a=>a[0]==='shoot'&&a[1]===type),type)
 }
})
test('impact frames require contact, decay quickly, and respect the camera effects setting',()=>{
 for(const [effect,miss] of [[100,false],[0,false],[100,true]]){
   const {api,run,draws,elements,tap,click}=session()
   elements.motion.value=String(effect)
   elements.range.onclick();tap('Digit2');run(16)
   Object.assign(api.s.players[1],{x:miss?6:0,z:-7.5})
   click(0);run(2);click(0,false)
   assert.equal(draws.some(d=>d.cam.contact>.3),!!effect&&!miss)
   assert.ok(api.s.players[0].vz<0)
   run(8)
   assert.equal(draws.at(-1).cam.contact,0)
 }
})
test('impact pause holds only the sword pose then carries through to recovery',()=>{
 const {api,run,elements,tap,click}=session()
 elements.range.onclick();tap('Digit5');run(16)
 const [p,q]=api.s.players
 p.z=-3.8
 click(0);run(1);click(0,false)
 for(let t=0;t<20&&q.hp===100;t++)run(1)
 assert.ok(q.hp<100)
 const impact=api.swingTime,elapsed=api.s.elapsed
 run(2)
 assert.equal(api.swingTime,impact)
 assert.ok(api.s.elapsed>elapsed)
 let maxStep=0,prev=impact
 for(let t=0;t<22&&p.swing;t++){
   run(1)
   if(api.swingTime==null)break
   maxStep=Math.max(maxStep,api.swingTime-prev)
   prev=api.swingTime
 }
 assert.ok(prev>.38&&maxStep<.031,JSON.stringify({prev,maxStep,impact,weapon:p.weapon}))
 assert.equal(api.swingTime,undefined)
})
test('music switches between menu and arena, ducks on pause and stops in practice',()=>{
 const {api,run,elements,press}=botMatch()
 elements.music.value='40';run(1)
 assert.deepEqual(api.track,{map:'menu',level:.4})
 elements.play.onclick();run(183)
 assert.deepEqual(api.track,{map:api.s.map,level:.4})
 press('KeyP');run(1);assert.equal(api.track.level,.06)
 elements.music.value='0';run(1);assert.equal(api.track.level,0)
 elements.quit.onclick();run(1)
 assert.deepEqual(api.track,{map:'menu',level:0})
 elements.music.value='40';run(1)
 assert.deepEqual(api.track,{map:'menu',level:.4})
 elements.range.onclick();run(2);assert.equal(api.track.map,null)
})
test('late hits never wind a running axe backwards during the same sweep',()=>{
 const host={url:new URL('https://game.example/?room=AXE'),history:{replaceState(){}},
  online:{connect(receive){host.receive=receive;return {tick(){},status:()=>({phase:'live',rtt:30,humans:2})}}}}
 const {api,elements,run}=session(null,host)
 elements.play.onclick()
 const s=host.create(2),p=s.players[0]
 Object.assign(p,{weapon:'axe',vz:8.5,swing:{weapon:'axe',index:1,side:1,t:.34,windup:.19,active:.22,total:.67}})
 host.receive(s,[],0,[0,1],true);run(3)
 const before=api.swingTime
 p.swing.t=.39
 host.receive(s,[{type:'hit',id:0,target:1,x:0,y:1,z:0,weapon:'axe',damage:61}],0,[0,1])
 run(1)
 assert.ok(api.swingTime>=before)
})
test('Tab shows human pings, scores and round without debug counters',()=>{
 const host={url:new URL('https://game.example/?room=GROUP'),history:{replaceState(){}},
 online:{connect(receive){host.receive=receive;return {tick(){},status:()=>({phase:'live',rtt:27,humans:2,reconnects:1,lastDrop:'stream closed'})}}}}
 const {elements,labels,press,run}=session(null,host)
 elements.play.onclick()
 const s=host.create(4,{teams:true})
 s.pings=[26,43,null,null];s.names=['ACE','RIVAL','','']
 s.players[1].kills=9
 host.receive(s,[],0,[0,1],true)
 press('Tab');run(2)
 for(const value of ['SCOREBOARD','ACE  (YOU)','RIVAL','27 ms','43 ms','BOT','WINS','KILLS',9,'DEATHS','ROUND 1'])
   assert.ok(labels.includes(value),value)
 assert.ok(!labels.some(x=>/RECONNECTS|DELAYS/.test(x)))
 labels.length=0;press('Tab','keyup');run(2)
 assert.ok(!labels.includes('SCOREBOARD'))
})
test('winning at running speed stops footsteps and view bob while W is held',()=>{
 for(const score of [0,4]){
   const {api,press,elements,run,tones,draws}=botMatch(()=>({}))
   elements.play.onclick();run(184);press('KeyW');run(25)
   const p=api.s.players[0]
   p.score=score
   api.s.players[1].hp=0
   run(2)
   assert.ok(Math.hypot(p.vx,p.vz)>3)
   assert.equal(api.s.phase,score?'over':'end')
   tones.length=0;run(60)
   assert.equal(tones.some(t=>t[0]==='step'),false)
   assert.ok(Math.abs(draws.at(-1).cam.y-draws.at(-9).cam.y)<.0001)
 }
})
test('Off is sent in the room request, not the share URL, and hides vacant seats from Tab',()=>{
 const host={url:new URL('https://game.example/?room=PLAY&mode=ffa&map=rotate&loot=wild'),history:{replaceState(_,__,url){host.link=url.href}},
   online:{connect(receive,fail,room,opts){host.receive=receive;host.opts=opts;return {tick(){},status:()=>({phase:'live',humans:2})}}}}
 const {elements,api,labels,press,run}=session(null,host)
 elements.level.children[0].onclick()
 elements.play.onclick()
 assert.equal(host.opts.skill,'off')
 assert.equal(host.link,'https://game.example/?room=PLAY')
 const s=host.create(4)
 Object.assign(s,{noBots:true,phase:'lobby',host:0,names:['RED','BLUE','','']})
 host.receive(s,[],0,[0,1],true)
 run(2)
 assert.ok(labels.includes('OPEN'))
 assert.match(api.label,/Bots off/)
 labels.length=0
 s.phase='live'
 for(const p of s.players.slice(2))Object.assign(p,{absent:true,hp:0})
 host.receive(s,[],0,[0,1],true)
 press('Tab');run(2)
 assert.ok(labels.includes('SCOREBOARD'))
 const crew=[...s.bots.slice(2),'ANVIL','HEX']
 assert.ok(!labels.some(x=>['BOT','OPEN',...crew].includes(x)))
 for(const name of ['OPEN',...crew])assert.ok(!api.label.includes(name))
})
test('Off in local play allows untimed solo exploration with respawn',()=>{
 const {elements,api,run}=session(()=>assert.fail('bot should never act'))
 elements.rules.children[1].onclick()
 elements.level.children[0].onclick()
 assert.ok(elements.count.children.every(button=>button.disabled))
 elements.play.onclick();run(80)
 assert.equal(api.s.players.length,1)
 assert.equal(api.s.phase,'live')
 assert.equal(api.s.time,Infinity)
 api.s.players[0].hp=0;run(100)
 assert.equal(api.s.phase,'live')
 assert.equal(api.s.players[0].hp,100)
 assert.equal(api.s.players[0].score,0)
})
test('sprint is separate from slide, hints can be hidden and P toggles options',()=>{
 const {api,run,press,tap,elements,labels}=session()
 elements.range.onclick();press('KeyW');press('ShiftLeft');run(20)
 const p=api.s.players[0]
 assert.ok(p.sprinting&&!p.slide)
 assert.ok(p.stamina<1&&!labels.includes('SPRINT'))
 assert.match(api.label,/Sprinting/)
 const before=p.stamina
 tap('KeyP');assert.ok(api.paused)
 run(10);assert.equal(p.stamina,before)
 elements.hints.checked=false;elements.hints.onchange()
 tap('KeyP');assert.ok(!api.paused)
 labels.length=0
 press('KeyW');tap('KeyC');run(3)
 assert.ok(p.slide)
 assert.ok(!labels.includes('SLIDE')&&!labels.some(x=>/RMB|SCROLL/.test(x)))
 tap('KeyP');tap('Escape');assert.ok(!api.paused)
})
test('stamina is visible while winded and clears on a full refill, even with hints off',()=>{
 const {api,run,labels,elements}=session()
 elements.range.onclick()
 Object.assign(api.s.players[0],{winded:true,stamina:0,sprintDelay:.55})
 run(3);assert.ok(labels.includes('WINDED'));assert.match(api.label,/Winded/)
 labels.length=0;run(95);assert.match(api.label,/Stamina/)
 run(115);labels.length=0;run(2)
 assert.doesNotMatch(api.label,/Stamina/)
})
test('both carried weapons are visible and switch places with Q',()=>{
 const {api,run,tap,elements,labels}=botMatch(()=>({}))
 elements.play.onclick();run(185)
 const p=api.s.players[0]
 Object.assign(p,{weapon:'rifle',ammo:20,backup:'knife',backupAmmo:5})
 run(2)
 for(const s of ['OVERLOAD AR',20])assert.ok(labels.includes(s))
 // The reserve weapon is an unlabelled silhouette.
 assert.ok(!labels.includes('THROWING KNIVES')&&!labels.includes('2 OF 2'))
 labels.length=0;tap('KeyQ');run(3);assert.equal(p.weapon,'knife');assert.equal(p.backup,'rifle')
 assert.ok(labels.includes('THROWING KNIVES'))
 api.s.time=.01;p.hp=99;run(3)
 assert.ok(labels.includes('ROUND LOST')&&labels.includes(api.s.bots[1]+' WINS THE ROUND'))
})
test('hints default to off, firing range equips all new tools, empty jetpack glides then disappears',()=>{
 const {api,run,click,press,tap,labels,elements}=session()
 elements.range.onclick()
 assert.equal(elements.hints.checked,false)
 for(const [key,type] of [['BracketRight','disc'],['Semicolon','flask'],['BracketLeft','orbit']]){
   tap('KeyR');tap(key);run(15);click(0);run(2);click(0,false);run(18)
   assert.equal(api.s.players[0].weapon,type)
 }
 assert.ok(api.s.fields.some(b=>b.weapon==='orbit'))
 assert.ok(api.s.players[1].y>.1)
 tap('KeyR');tap('KeyJ');press('Space');run(45)
 assert.ok(api.s.players[0].thrust)
 const p=api.s.players[0]
 run(200);assert.ok(p.jet&&p.thrust)
 for(let i=0;i<100&&p.fuel;i++)run(1)
 assert.equal(p.fuel,0);assert.ok(p.jet);assert.equal(p.thrust,false)
 for(let i=0;i<120&&!p.glide;i++)run(1)
 assert.ok(p.glide);run(21);assert.ok(p.vy>=-5.21)
 for(let i=0;i<600&&!p.ground;i++)run(1)
 assert.ok(p.ground);assert.equal(p.jet,false);assert.equal(p.glide,false)
 assert.ok(!labels.some(s=>/WALL RUN|RMB|SCROLL/.test(s)))
})
test('the local camera can possess and release a living grunt during a fight',()=>{
 const {api,run,tap,press,elements}=botMatch(()=>({}))
 elements.grunts.value='normal';elements.grunts.onchange();elements.count.children[2].onclick();elements.play.onclick();run(186)
 api.s.players[0].hp=0;tap('KeyG');run(4)
 const p=api.s.players[0],g=api.s.grunts.find(g=>g.id===p.possessing)
 assert.equal(g.owner,0);assert.match(api.label,/Possessing grunt/)
 const x=g.x,z=g.z
 press('KeyW');run(15)
 assert.ok(Math.hypot(g.x-x,g.z-z)>.4)
 tap('KeyG');run(3);assert.equal(p.possessing,undefined)
})
test('range cycles all field gear and fires the six new weapons, including a stasis release',()=>{
 const {api,run,tap,click,elements,draws}=session()
 elements.range.onclick();run(3)
 const p=api.s.players[0]
 for(const gear of ['mirror','ember','dynamo',null]){
    tap('KeyK');run(2)
    assert.deepEqual(['mirror','ember','dynamo'].filter(k=>p[k]),gear?[gear]:[])
 }
 for(const [key,w] of [['Z','chrono'],['N','storm'],['B','tow'],['H','mortar'],['Y','tar'],['U','spring']]){
    if(key!=='N')tap('KeyR')
    tap('Key'+key);run(11)
    const a=api.s.players[0],ammo=a.ammo
    assert.equal(a.weapon,w)
    click(0);run(4);click(0,false)
    assert.ok(a.ammo<ammo)
    if(w==='chrono')assert.ok(api.s.fields.some(b=>b.weapon==='chrono'))
    if(w==='storm')assert.ok(!api.s.fields.some(b=>b.weapon==='chrono'))
 }
 assert.ok(draws.at(-1).cam.bloom)
 elements.bloom.checked=false;run(1)
 assert.equal(draws.at(-1).cam.bloom,false)
})
test('death camera can be skipped without delaying the round',()=>{
 const {api,run,labels,elements,draws}=botMatch(()=>({yaw:Math.PI,pitch:0,fire:true}))
 elements.killcam.checked=false
 elements.play.onclick();run(183)
 Object.assign(api.s.players[0],{x:0,z:-10,hp:1})
 Object.assign(api.s.players[1],{x:0,z:-1.5,weapon:'pistol',ammo:18,cd:0})
 run(3)
 assert.ok(labels.includes('ROUND LOST'))
 assert.doesNotMatch(api.label,/Death camera/)
 assert.ok(!draws.at(-1).cam.portrait)
})
test('new biome previews and solo play draw finite geometry with animated traversal cues',()=>{
 for(const map of [6,7,8]){
   const {api,run,elements,draws}=session()
   elements.arena.value=String(map);elements.grunts.value='normal';elements.grunts.onchange();elements.loot.value='wild'
   elements.level.children[0].onclick();run(4);elements.play.onclick();run(85)
   assert.equal(api.s.map,map)
   assert.ok(api.s.grunts.length>0)
   assert.ok(draws.at(-1).cam.bloom)
 }
})

test('range loadout opens from pause and R operates gear without restarting',()=>{
 const {elements,api,run,tap,press}=session()
 elements.range.onclick();run(3)
 tap('KeyP');assert.ok(!elements.rangePicker.hidden)
 elements.rangeGun.value='hammer';elements.rangeGun.onchange()
 elements.rangeKit.value='shield';elements.rangeKit.onchange()
 press('KeyR');run(4)
 assert.equal(api.s.players[0].weapon,'hammer')
 assert.ok(api.s.players[0].shieldUp)
 press('KeyR','keyup');run(2)
 tap('KeyP');elements.rangeKit.value='spikes';elements.rangeKit.onchange()
 tap('KeyR');run(3);assert.equal(api.s.traps[0].mod,'spikes')
})

test('raising the held shield stows the current weapon until it drops',()=>{
 const {elements,api,run,tap,press,draws}=session()
 elements.range.onclick();run(3)
 tap('KeyP');elements.rangeGun.value='gravity';elements.rangeGun.onchange()
 elements.rangeKit.value='shield';elements.rangeKit.onchange()
 tap('KeyR');run(30)
 assert.ok(!api.paused&&!api.s.players[0].shieldUp)
 const armed=draws.at(-1).gun
 assert.ok(armed.emitter)
 press('KeyR');run(4)
 assert.ok(api.s.players[0].shieldUp)
 assert.ok(!draws.at(-1).gun.emitter)
 assert.ok(draws.at(-1).gun.size<armed.size)
 press('KeyR','keyup');run(20)
 assert.ok(!api.s.players[0].shieldUp)
 assert.ok(draws.at(-1).gun.emitter)
})

test('two distinct taps use the C movement, including arrows and a held cross direction',()=>{
 const {elements,api,run,tap,press}=session()
 elements.range.onclick()
 for(const [key,expected] of Object.entries({KeyA:'left',KeyD:'right',KeyW:'slide',KeyS:'back',
   ArrowUp:'slide',ArrowLeft:'left',ArrowRight:'right',ArrowDown:'back'})){
   tap('KeyR')
   const p=api.s.players[0]
   tap(key);run(7)
   assert.equal(p.evade,'')
   if(expected==='left')press('KeyW')
   tap(key);run(2)
   assert.equal(p.evade,expected,key)
   assert.equal(p.yaw,0);assert.equal(p.pitch,0)
   press('KeyW','keyup')
 }
})
test('holding arrows looks, long gaps and menu transitions cancel taps, disabling leaves C usable',()=>{
 const {elements,api,run,tap,press}=session()
 elements.range.onclick()
 const p=api.s.players[0]
 press('ArrowRight');run(11);press('ArrowRight','keyup')
 assert.ok(p.yaw>.05&&!p.evade)
 tap('KeyD');run(18);tap('KeyD');run(1);assert.equal(p.evade,'')
 tap('KeyP');elements.back.onclick();tap('KeyD');run(1);assert.equal(p.evade,'')
 elements.doubleTap.checked=false
 tap('KeyA');run(4);tap('KeyA');run(1);assert.equal(p.evade,'')
 press('KeyA');tap('KeyC');run(1);assert.equal(p.evade,'left')
})

test('guard drill shows the opponent blocking, with axe leap and unarmed shove preserved',()=>{
 const {api,run,tap,click,elements}=session()
 elements.range.onclick();tap('KeyL')
 for(const weapon of ['fish','flail','sword','hammer','axe','fists']){
   elements.rangeGun.value=weapon;elements.rangeGun.onchange();run(10)
   click(2);run(3)
   const [p,q]=api.s.players
   assert.ok(q.guard)
   if(weapon==='axe')assert.ok(p.swing.leap&&!p.guard)
   else if(weapon==='fists')assert.ok(p.swing.shove&&!p.guard)
   else assert.ok(p.guard&&q.weapon===weapon)
   click(2,false);tap('Backspace')
 }
})
test('local rematches advance the current shuffle instead of starting over',()=>{
 const {api,run,click,elements}=botMatch(()=>({}))
 elements.arena.value='shuffle';elements.play.onclick();run(186)
 const next=api.s.route[1]
 api.s.players[0].score=4;api.s.players[1].hp=0;run(2)
 assert.equal(api.s.phase,'over')
 // Clicking the arena never starts a rematch, even after the card settles.
 run(120);click(0);click(0,false);run(2)
 assert.equal(api.s.phase,'over')
 elements.rematchMatch.onclick();run(2)
 assert.equal(api.s.map,next)
 assert.equal(api.s.stop,1)
 assert.equal(api.s.round,1)
})

test('the map grid toggles maps, selects all or none and rotates only the chosen pool',()=>{
 const {api,run,elements}=botMatch(()=>({}))
 assert.equal(elements.mapSummary.textContent,'Bell Foundry')
 assert.equal(elements.mapsOnly.hidden,true)
 // Clear works straight away, without selecting everything first.
 assert.equal(elements.mapsNone.disabled,false)
 elements.mapsAll.onclick()
 assert.equal(elements.arena.value,'shuffle')
 assert.equal(elements.mapSummary.textContent,'All 38 · Shuffle')
 assert.equal(elements.mapsAll.disabled,true)
 elements.mapOrder.children[1].onclick()
 assert.equal(elements.arena.value,'rotate')
 elements.mapsNone.onclick()
 assert.equal(elements.mapsNone.disabled,true)
 assert.equal(elements.arena.value,'none')
 assert.equal(elements.play.disabled,true)
 assert.equal(elements.mapSummary.textContent,'No maps')
 assert.ok(elements.mapOrder.children.every(button=>button.disabled))
 elements.arena.value='rotate.9.3';elements.arena.onchange()
 assert.equal(elements.play.disabled,false)
 assert.equal(elements.mapSummary.textContent,'2 maps · In order')
 elements.play.onclick();run(186)
 assert.deepEqual(api.s.route,[3,9])
 assert.equal(api.s.map,3)
})

test('the New filter plays the seven newest maps in either order with a local cue',()=>{
 const {api,run,elements}=botMatch(()=>({}))
 const filter=value=>elements.mapFilter.children.find(b=>b.value===value)
 assert.equal(filter('new')['data-count'],'0/7')
 filter('new').onclick()
 assert.equal(elements.mapsOnly.textContent,'Only new')
 elements.mapsOnly.onclick()
 assert.equal(elements.arena.value,'shuffle.26.27.28.29.30.31.37')
 assert.match(elements.mapsHint.textContent,/7 maps in rotation/)
 elements.arena.value='shuffle.23.24'
 elements.arena.onchange()
 assert.match(elements.mapsHint.textContent,/2 maps in rotation.*VOID/)
 elements.arena.value='shuffle.21.22'
 elements.arena.onchange()
 assert.doesNotMatch(elements.mapsHint.textContent,/VOID/)
 elements.mapsOnly.onclick()
 elements.mapOrder.children[1].onclick()
 assert.equal(elements.arena.value,'rotate.26.27.28.29.30.31.37')
 assert.equal(elements.mapsCount.textContent,'7 of 38 on')
 elements.play.onclick();run(3)
 assert.deepEqual(api.s.route,[26,27,28,29,30,31,37])
 assert.equal(api.s.map,26)
 assert.equal(api.track.map,5)
})

test('the Mini filter shows the five mini maps, selects them alone and tags the void ones',()=>{
 const {api,run,elements}=botMatch(()=>({}))
 const filter=value=>elements.mapFilter.children.find(b=>b.value===value)
 assert.equal(filter('mini')['data-count'],'0/5')
 filter('mini').onclick()
 assert.equal(filter('mini')['aria-pressed'],true)
 assert.equal(elements.mapsOnly.textContent,'Only mini')
 assert.equal(elements.mapsNone.disabled,true)
 // Only swaps the whole pool for the maps shown.
 elements.mapsOnly.onclick()
 assert.equal(elements.arena.value,'shuffle.32.33.34.35.36')
 assert.equal(elements.mapsOnly.disabled,true)
 assert.equal(filter('mini')['data-count'],'5/5')
 assert.equal(filter('void')['data-count'],'2/7')
 assert.equal(elements.mapsCount.textContent,'5 of 38 on')
 assert.match(elements.mapsHint.textContent,/5 mini maps in rotation.*VOID/)
 // Select all and Clear touch only what the filter shows.
 elements.arena.value='shuffle.3.32.33';elements.arena.onchange()
 assert.equal(elements.mapsAll.disabled,false)
 assert.equal(elements.mapsNone.disabled,false)
 elements.mapsAll.onclick()
 assert.equal(elements.arena.value,'shuffle.3.32.33.34.35.36')
 elements.mapsNone.onclick()
 assert.equal(elements.arena.value,'3')
 // Clicking the active filter again shows every map.
 filter('mini').onclick()
 assert.equal(filter('all')['aria-pressed'],true)
 assert.equal(elements.mapsOnly.hidden,true)
 elements.arena.value='shuffle.32.33';elements.arena.onchange()
 assert.doesNotMatch(elements.mapsHint.textContent,/VOID/)
 filter('mini').onclick();elements.mapsOnly.onclick()
 elements.play.onclick();run(3)
 assert.ok(api.s.route.every(i=>i>=32))
})

test('search narrows the map grid and Only keeps what matches',()=>{
 const {elements}=botMatch(()=>({}))
 elements.mapSearch.value='  Rat ';elements.mapSearch.oninput()
 assert.equal(elements.mapsOnly.hidden,false)
 assert.equal(elements.mapsOnly.textContent,'Only these')
 elements.mapsOnly.onclick()
 assert.equal(elements.arena.value,'32')
 // Search also matches tag names, inside the active filter.
 elements.mapSearch.value='void';elements.mapSearch.oninput()
 elements.mapFilter.children.find(b=>b.value==='mini').onclick()
 elements.mapsAll.onclick()
 assert.equal(elements.arena.value,'shuffle.32.35.36')
 elements.mapSearch.value='zzz';elements.mapSearch.oninput()
 assert.equal(elements.mapGrid['data-empty'],true)
 assert.equal(elements.mapsAll.disabled,true)
})

test('the arsenal grid picks weapons and gear by tag or search, switches deal modes and blocks an unarmed deck',()=>{
 const {api,run,elements}=botMatch(()=>({}))
 const filter=value=>elements.weaponFilter.children.find(b=>b.value===value)
 const mode=value=>elements.lootMode.children.find(b=>b.value===value)
 const gear=api.Sim.gearOrder()
 assert.equal(elements.weaponSummary.textContent,'Classic')
 assert.equal(mode('classic')['aria-pressed'],true)
 assert.equal(elements.weaponGrid['data-idle'],true)
 assert.equal(filter('melee')['data-count'],'13/13')
 assert.equal(filter('gear')['data-count'],'18/18')
 assert.equal(filter('all')['data-count'],'75/75')
 assert.equal(filter('legendary')['data-count'],'4/4')
 // Touching the grid switches to a chosen deck, starting from everything.
 filter('melee').onclick()
 assert.equal(elements.weaponsOnly.textContent,'Only melee')
 elements.weaponsOnly.onclick()
 assert.equal(mode('all')['aria-pressed'],true)
 assert.equal(elements.weaponGrid['data-idle'],false)
 assert.equal(elements.loot.value,'all.'+api.Sim.decks.melee.join('.'))
 assert.equal(elements.weaponSummary.textContent,'13 weapons · 0 gear')
 assert.equal(elements.weaponsCount.textContent,'13 of 75 on')
 assert.match(elements.weaponsHint.textContent,/No gear/)
 // Add the jetpack and the shield by searching for them.
 filter('melee').onclick()
 for(const word of ['jet','shield']){
   elements.weaponSearch.value=word;elements.weaponSearch.oninput()
   elements.weaponsAll.onclick()
 }
 assert.equal(elements.loot.value,'all.'+api.Sim.decks.melee.join('.')+'.shield.jet')
 assert.equal(elements.weaponSummary.textContent,'13 weapons · 2 gear')
 assert.match(elements.weaponsHint.textContent,/gear from your 2 picks/)
 // Map weapons keeps the picks for later.
 mode('wild').onclick()
 assert.equal(elements.loot.value,'wild')
 assert.equal(elements.weaponSummary.textContent,'Map weapons')
 mode('all').onclick()
 assert.ok(elements.loot.value.endsWith('.shield.jet'))
 // A deck of only harmless weapons cannot start.
 elements.weaponSearch.value='pump';elements.weaponSearch.oninput()
 elements.weaponsOnly.onclick()
 assert.equal(elements.loot.value,'all.tar')
 assert.equal(elements.play.disabled,true)
 assert.match(elements.weaponsHint.textContent,/deals damage/)
 elements.weaponSearch.value='';elements.weaponSearch.oninput()
 elements.weaponsNone.onclick()
 assert.equal(elements.loot.value,'none')
 assert.equal(elements.weaponSummary.textContent,'Nothing chosen')
 elements.weaponSearch.value='rail hammer';elements.weaponSearch.oninput()
 elements.weaponsAll.onclick()
 elements.weaponSearch.value='';elements.weaponSearch.oninput()
 filter('gear').onclick();elements.weaponsAll.onclick()
 assert.equal(elements.play.disabled,false)
 assert.equal(elements.weaponSummary.textContent,'Rail Hammer')
 elements.play.onclick();run(3)
 assert.equal(api.s.loot,'all')
 assert.deepEqual(api.s.weapons,['hammer'])
 assert.equal(api.s.kit,undefined)
 assert.ok(api.s.pickups.every(q=>q.type==='hammer'))
 assert.deepEqual(api.s.gear.map(g=>g.type),api.Sim.gearThemes[api.s.map])
 assert.equal(gear.length,18)
})

test('the range picker grants Four Arms and holds the new kit through a target respawn',()=>{
 const {elements,api,tap,run,click}=session()
 elements.range.onclick();run(14);tap('KeyP')
 for(const name of ['coin','balloon','trident','pearl','fan','star','pan','hive','drill','duo','rod','prism','bass','whip','rapier','guitar','rings','camera']){
   assert.ok(elements.rangeGun.innerHTML.includes('value="'+name+'"'))
   elements.rangeGun.value=name;elements.rangeGun.onchange()
   assert.equal(api.s.players[0].weapon,name)
 }
 elements.rangeKit.value='arms';elements.rangeKit.onchange()
 const p=api.s.players[0]
 assert.ok(!api.paused&&p.arms===9)
 run(13)
 click(0);run(2)
 assert.ok(api.s.players[1].hp>0)
 assert.deepEqual([...p.hands.ammo],[11,12,12,12])
 run(25);click(0,false)
 assert.equal(api.s.players[1].hp,0)
 run(35)
 assert.ok(p.arms>7&&p.weapon==='camera'&&!p.photo)
 assert.equal(api.s.players[1].hp,100)
})

test('a possessed swipe starts on input and is never restarted by network snapshots',()=>{
 const host={url:new URL('https://game.example/?room=TEST&grunts=on'),history:{replaceState(){}},
   online:{connect(receive){host.receive=receive;return {tick(){},status:()=>({phase:'live',humans:3})}}}}
 const {api,run,press,elements,tones}=session(null,host)
 elements.play.onclick()
 const s=host.create(3,{grunts:true}),p=s.players[0],g=s.grunts[0]
 Object.assign(p,{hp:0,possessing:g.id})
 Object.assign(g,{owner:0,cd:0,swipeId:0})
 host.receive(s,[],0,[0,1,2],true);run(3)
 press('KeyF');run(2);press('KeyF','keyup')
 const first=api.claw
 assert.equal(first.id,1)
 run(5)
 for(const wind of [.14,.09,.04,0]){
   Object.assign(g,{swipeId:1,wind,cd:wind?0:.54})
   host.receive(s,[],0,[0,1,2],false);run(3)
   assert.equal(api.claw,first)
 }
 assert.equal(tones.filter(a=>a[0]==='slash').length,1)
})
test('owned leash is a textless gear icon; being pulled still shows a status even without hints',()=>{
 const {api,labels,elements,run,click}=session()
 elements.range.onclick();run(13)
 elements.rangeKit.value='leash';elements.rangeKit.onchange();run(2)
 assert.ok(api.s.players[0].leash)
 click(0);run(2);click(0,false)
 assert.ok(api.s.players[0].tether)
 assert.ok(!labels.some(x=>/LEASH \/|REELING/.test(x)))
 api.s.players[1].tether={id:0,life:2}
 run(2)
 assert.ok(labels.includes('LEASHED'))
})
function feedbackSession(){
 const host={url:new URL('https://game.example/?room=TEST'),history:{replaceState(){}},
   online:{connect(receive){host.receive=receive;return {tick(){},status:()=>({phase:'live',humans:3})}}}}
 const client=session(null,host)
 client.elements.play.onclick()
 const s=host.create(3)
 Object.assign(s.players[0],{x:0,z:-10,yaw:0})
 const send=(events=[],reset=false)=>host.receive(s,events,0,[0,1,2],reset)
 send([],true)
 return {...client,s,send}
}
test('explosive indicators follow threatening trajectories, ignore cover, stasis and allies, and prioritise a stuck bolt',()=>{
 const {api,s,run,tones,labels}=feedbackSession()
 const r={x:3,y:1,z:-10,vx:18,vy:0,vz:0,id:1,life:1.3}
 s.rockets=[r];run(5)
 assert.doesNotMatch(api.label,/Incoming explosive/)
 r.vx=-18;r.suspended=true;run(5)
 assert.doesNotMatch(api.label,/Incoming explosive/)
 r.suspended=false;s.players[0].team=s.players[1].team=1;run(5)
 assert.doesNotMatch(api.label,/Incoming explosive/)
 s.players[1].team=0
 Object.assign(r,{x:14,z:-8.6,vx:-32});run(5)
 assert.doesNotMatch(api.label,/Incoming explosive/)
 Object.assign(r,{x:3,z:-10,vx:-18});run(12)
 assert.match(api.label,/Incoming explosive/)
 const alarms=tones.filter(a=>a[0]==='danger')
 assert.equal(alarms.length,1);assert.ok(alarms[0][3]>.7)
 s.fields.push({weapon:'crossbow',id:1,x:0,y:1,z:-10,target:0,radius:.2,life:.6});run(5)
 assert.ok(labels.includes('BOLT ATTACHED'));assert.match(api.label,/Explosive bolt attached/)
 s.fields=[];s.rockets=[];run(5);assert.doesNotMatch(api.label,/Explosive|Incoming/)
})
test('concurrent incoming shots retain their original bearings and merge same-shot pellets',()=>{
 const {s,api,send,run}=feedbackSession()
 Object.assign(s.players[1],{x:-3,z:-10});Object.assign(s.players[2],{x:3,z:-10})
 const hit={type:'hit',id:1,target:0,x:0,y:1,z:-10,damage:9,weapon:'shotgun'}
 send([hit,hit,{...hit,id:2}]);run(2)
 assert.equal(api.bearings.length,2);assert.equal(api.bearings[0].amount,18)
 s.players[1].x=4;run(2);assert.ok(api.bearings[0].angle<0&&api.bearings[1].angle>0)
 send([{...hit,type:'pressure',x:-4,id:2,weapon:'rocket',strength:.4},{...hit,id:2,weapon:'rocket'}])
 assert.ok(api.bearings.at(-1).angle<0&&api.bearings.at(-1).kind==='blast')
 run(53);assert.equal(api.bearings.length,0)
})
test('remote sprint footfalls use distance, side, floor and cover and never reveal a cloaked rival',()=>{
 const {s,run,tones}=feedbackSession(),actor=s.players[1]
 function cross(x,z){
   Object.assign(actor,{x,z,vx:12,sprinting:true})
   for(let i=0;i<17;i++){actor.x+=.2;run(1)}
 }
 const steps=()=>tones.filter(a=>a[0]==='step')
 cross(-6,-10)
 assert.equal(steps().length,1)
 const left=steps()[0];assert.ok(left[3]<-.7&&left[4].sprinting&&!left[4].occluded)
 assert.equal(left[4].material,'stone')
 cross(11,-8.6)
 const right=steps().at(-1);assert.ok(right[3]>.7&&right[4].occluded&&right[2]<left[2])
 const n=steps().length
 actor.stealth=1;cross(-6,-10);assert.equal(steps().length,n)
})
test('microwave stacks, stuns, burning, frost and pull cues clear on expiry',()=>{
 const {s,run,labels}=feedbackSession(),p=s.players[0]
 Object.assign(p,{stun:.6,frost:1,burn:1,cookUntil:1.5,cooked:5,drawTime:.2})
 run(1)
 const cues=['HEAT   ×5','BURNING','FROZEN','STUNNED','PULLED']
 for(const c of cues)assert.ok(labels.includes(c))
 Object.assign(p,{stun:0,frost:0,burn:0,drawTime:0});s.elapsed=1.55
 labels.length=0;run(1)
 for(const c of cues)assert.ok(!labels.includes(c))
})

test('Abracadabra in the range shows its charge, fires once, and reforms after crumbling',()=>{
 const {api,elements,click,run,draws}=session()
 elements.range.onclick()
 elements.rangeGun.value='bloom';elements.rangeGun.onchange()
 run(15);click(0);run(1);click(0,false);run(50)
 const p=api.s.players[0]
 assert.ok(p.bloom&&!p.bloom.at)
 assert.equal(p.ammo,0)
 run(50)
 assert.ok(p.bloom.at)
 assert.ok(draws.at(-1).cam.emitter.every(Number.isFinite))
 run(73)
 assert.equal(p.bloom.at,undefined)
 run(30)
 assert.equal(p.kills,1)
 assert.equal(p.bloom,undefined)
 assert.equal(p.ammo,1)
})

test('the range offers respawning variants, switches back to a normal target, and always voices Gimp deaths',()=>{
 const {api,elements,run,tap,tones,click}=session()
 elements.range.onclick();run(10);tap('KeyP')
 for(const [i,kind] of ['grunt','imp','gimp'].entries()){
   elements.rangeTarget.value=String(6+i);elements.rangeTarget.onchange()
   assert.equal(api.s.grunts[0].kind,kind)
 }
 elements.rangeGun.value='elephant';elements.rangeGun.onchange()
 elements.back.onclick();run(20)
 const g=api.s.grunts[0]
 click(0);run(2);click(0,false)
 assert.equal(g.hp,0)
 assert.ok(tones.some(a=>a[0]==='wail'&&a[4].scream===false))
 run(35);assert.equal(api.s.grunts[0].kind,'gimp');assert.equal(api.s.grunts[0].hp,25)
 tap('KeyP');elements.rangeTarget.value='0';elements.rangeTarget.onchange()
 assert.equal(api.s.players[1].hp,100)
 assert.ok(!api.s.grunts)
})

test('changing range weapons partway through a summon releases the camera and ends the call',()=>{
  const {api,elements,tap,click,run,draws}=session()
  elements.range.onclick();run(6);tap('KeyP')
  elements.rangeKit.value='godhammer';elements.rangeKit.onchange()
  run(17);click(2);run(36)
  assert.ok(draws.at(-1).cam.pitch>1)
  tap('KeyP');click(2,false)
  elements.rangeGun.value='fan';elements.rangeGun.onchange()
  elements.back.onclick();run(3)
  const p=api.s.players[0]
  assert.ok(!p.relic.drawn&&!p.relic.raise&&!p.relic.charge&&!p.relic.charged)
  assert.ok(Math.abs(draws.at(-1).cam.pitch)<.03)
})
test('range gear offers all three relics and hammer charge overrides aim without losing the held gun',()=>{
  const {api,elements,tap,click,run,draws,tones}=session()
  elements.range.onclick();run(6);tap('KeyP')
  for(const type of ['godhammer','gorgon','eclipse'])assert.ok(elements.rangeKit.children.some(option=>option.value===type))
  elements.rangeKit.value='godhammer';elements.rangeKit.onchange()
  const p=api.s.players[0]
  run(17)
  click(2);run(63)
  assert.equal(api.ads,0)
  assert.ok(draws.at(-1).cam.pitch>1.12&&p.relic.charged)
  assert.ok(tones.some(a=>a[0]==='thunder'))
  click(2,false);run(36)
  assert.ok(Math.abs(draws.at(-1).cam.pitch)<.03)
  tap('KeyV');run(8);assert.ok(!p.relic.drawn&&p.weapon==='pistol')
  tap('KeyV');run(17);assert.ok(p.relic.drawn&&p.relic.charged)
  click(0);run(2);click(0,false);run(18)
  assert.equal(p.relic.uses,2)
  assert.equal(api.s.players[1].hp,0)
  run(35);assert.equal(api.s.players[1].hp,100)
  assert.equal(p.relic.uses,2)
})
