// Firing range, controls, impact feedback and HUD cues through the real page code.
// See tests/support/session.cjs for the browser stand-ins.
const test=require('node:test'),assert=require('node:assert/strict')
const {session,botMatch,onlineHost,lobbyState,feedbackSession}=require('./support/session.cjs')
test('the range picker equips every weapon and fires every one but the relics',()=>{
 const {elements,api,tap,run,click}=session()
 elements.range.onclick();run(14)
 for(const weapon of api.Sim.weaponOrder()){
   assert.ok(elements.rangeGun.innerHTML.includes('value="'+weapon+'"'),weapon)
   tap('KeyR');elements.rangeGun.value=weapon;elements.rangeGun.onchange();run(12)
   const p=api.s.players[0]
   assert.equal(p.weapon,weapon)
   // Relics charge and cast through wield(). Their own tests cover that.
   if(Object.hasOwn(api.Sim.relics,weapon))continue
   // Hold long enough for wind-ups and spin-ups.
   click(0);run(30);click(0,false);run(10)
   assert.ok(p.ammo<api.Sim.stats[weapon].ammo||p.ammo<0,weapon+' fired')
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
test('the Solo practice tab allows untimed solo exploration with respawn',()=>{
 const {elements,api,run}=session(()=>assert.fail('bot should never act'))
 elements.practice.onclick()
 elements.rules.children[1].onclick()
 elements.rules.children.find(b=>b.value==='solo').onclick()
 assert.ok(elements.countRow.hidden)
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
 // Gear is dealt onto a pad underfoot and collected on the next step.
 elements.rangeKit.value='shield';elements.rangeKit.onchange();run(1)
 press('KeyR');run(4)
 assert.equal(api.s.players[0].weapon,'hammer')
 assert.ok(api.s.players[0].shieldUp)
 press('KeyR','keyup');run(2)
})

test('raising the held shield stows the current weapon until it drops',()=>{
 const {elements,api,run,tap,press,draws}=session()
 elements.range.onclick();run(3)
 tap('KeyP');elements.rangeGun.value='gravity';elements.rangeGun.onchange()
 elements.rangeKit.value='shield';elements.rangeKit.onchange();run(1)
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

test('held first presses, strafe jiggles and switch chatter do not read as a double tap',()=>{
 const {elements,api,run,tap,press}=session()
 elements.range.onclick()
 const cases={
   'held first press':()=>{press('KeyD');run(12);press('KeyD','keyup');run(1);tap('KeyD')},
   'other direction between':()=>{tap('KeyA');run(2);tap('KeyD');run(2);tap('KeyA')},
   'chatter on release':()=>{press('KeyD');run(3);press('KeyD','keyup');press('KeyD')},
 }
 for(const [name,keys] of Object.entries(cases)){
   tap('KeyR');run(50)
   keys();run(1)
   assert.equal(api.s.players[0].evade,'',name)
   press('KeyD','keyup');run(20)
 }
 tap('KeyR');run(50)
 const p=api.s.players[0]
 press('KeyD');run(3);press('KeyD','keyup');press('KeyD');run(3);press('KeyD','keyup');run(4);tap('KeyD');run(1)
 assert.equal(p.evade,'right','a bounced tap still counts as the first of two')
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
test('the range picker grants Four Arms and holds the new kit through a target respawn',()=>{
 const {elements,api,tap,run,click}=session()
 elements.range.onclick();run(14);tap('KeyP')
 for(const name of ['coin','balloon','trident','pearl','fan','star','pan','hive','drill','duo','rod','prism','bass','whip','rapier','guitar','rings','camera']){
   assert.ok(elements.rangeGun.innerHTML.includes('value="'+name+'"'))
   elements.rangeGun.value=name;elements.rangeGun.onchange()
   assert.equal(api.s.players[0].weapon,name)
 }
 elements.rangeKit.value='arms';elements.rangeKit.onchange();run(1)
 const p=api.s.players[0]
 assert.ok(!api.paused&&p.arms===9)
 run(12)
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

test('the range offers respawning target types, switches back to a normal target, and always voices Gimp deaths',()=>{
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
  elements.rangeGun.value='godhammer';elements.rangeGun.onchange()
  elements.back.onclick()
  run(17);click(2);run(36)
  assert.ok(draws.at(-1).cam.pitch>1)
  tap('KeyP');click(2,false)
  elements.rangeGun.value='fan';elements.rangeGun.onchange()
  elements.back.onclick();run(3)
  const p=api.s.players[0]
  assert.equal(p.weapon,'fan')
  assert.equal(p.relic,undefined)
  assert.ok(Math.abs(draws.at(-1).cam.pitch)<.03)
})
test('the range weapons offer all three relics and hammer charge overrides aim, and the hammer survives a swap to the held gun and back',()=>{
  const {api,elements,tap,click,run,draws,tones}=session()
  elements.range.onclick();run(6);tap('KeyP')
  for(const type of Object.keys(api.Sim.relics))assert.ok(elements.rangeGun.innerHTML.includes('value="'+type+'"'),type)
  elements.rangeGun.value='godhammer';elements.rangeGun.onchange()
  elements.back.onclick()
  const p=api.s.players[0],uses=api.Sim.stats.godhammer.ammo
  // The range stows fists, which Q never swaps to, so stow a pistol by hand.
  Object.assign(p,{backup:'pistol',backupAmmo:7})
  run(17)
  click(2);run(63)
  assert.equal(api.ads,0)
  assert.ok(draws.at(-1).cam.pitch>1.12&&p.relic.charged)
  assert.ok(tones.some(a=>a[0]==='thunder'))
  click(2,false);run(36)
  assert.ok(Math.abs(draws.at(-1).cam.pitch)<.03)
  // Q stows the relic like any weapon and keeps its uses. Drawing it again
  // starts a fresh draw that needs a new charge.
  tap('KeyQ');run(8);assert.ok(p.relic===undefined&&p.weapon==='pistol'&&p.backup==='godhammer')
  tap('KeyQ');run(17);assert.ok(p.weapon==='godhammer'&&p.relic.drawn&&!p.relic.charged)
  assert.equal(p.ammo,uses)
  click(2);run(63);click(2,false);run(36)
  assert.ok(p.relic.charged)
  click(0);run(2);click(0,false);run(18)
  assert.equal(p.ammo,uses-1)
  assert.equal(api.s.players[1].hp,0)
  run(35);assert.equal(api.s.players[1].hp,100)
  assert.equal(p.ammo,uses-1)
})

test('the camera glides up and down a flight of stairs at a steady rate, walking or sprinting',()=>{
 const mc=require('./support/mapcheck.cjs'),{Arena,Sim}=require('./support/load.cjs').load(['arena','sim'])
 const top=b=>b.y+b.h/2
 // The first long straight flight, on any map, that a fighter can climb.
 const climb=Arena.maps.flatMap((m,map)=>mc.flights(m).filter(f=>f.steps.length>=8&&f.up.axis===f.arrive.axis&&f.up.sign===f.arrive.sign)
   .map(f=>({map,f}))).find(({map,f})=>{
   const s=Sim.create(1,{map}),p=s.players[0],{axis,sign}=f.up,side=axis==='x'?'z':'x'
   Object.assign(p,{[axis]:f.foot[axis]-sign*1.2,[side]:f.foot[side],y:top(f.foot)-f.foot.h,ground:true})
   for(let i=0;i<120;i++)Sim.step(s,[{forward:1,yaw:axis==='x'?sign*Math.PI/2:sign>0?0:Math.PI}])
   return Math.abs(p.y-top(f.head))<.01
 })
 assert.ok(climb,'a climbable flight exists')
 const {map,f}=climb,{axis,sign}=f.up,side=axis==='x'?'z':'x'
 for(const sprint of [false,true])for(const up of [true,false]){
   const {elements,api,run,press,draws}=session()
   elements.arena.value=String(map)
   elements.practice.onclick();elements.rules.children.find(b=>b.value==='solo').onclick()
   elements.play.onclick();run(90)
   const p=api.s.players[0],from=up?f.foot:f.head,dir=up?sign:-sign
   Object.assign(p,{[axis]:up?f.foot[axis]-sign*1.2:f.head[axis],[side]:f.foot[side],y:up?top(f.foot)-f.foot.h:top(f.head),vx:0,vy:0,vz:0,ground:true})
   api.yaw=axis==='x'?dir*Math.PI/2:dir>0?0:Math.PI
   press('KeyW');if(sprint)press('ShiftLeft')
   const start=draws.length,end=up?top(f.head):top(f.foot)-f.foot.h
   for(let i=0;i<150&&Math.abs(p.y-end)>.01;i++)run(1)
   assert.ok(Math.abs(p.y-end)<.01,'reached the end of the flight')
   // Skip the first steps while the fighter speeds up and the view picks up the climb.
   const ys=draws.slice(start+14,draws.length-2).map(d=>d.cam.y),steps=ys.slice(1).map((y,i)=>(y-ys[i])*(up?1:-1))
   const mean=steps.reduce((a,b)=>a+b)/steps.length
   assert.ok(mean>.03,'the view climbs')
   assert.ok(steps.every(d=>d>0&&d<1.5*mean),(sprint?'sprint ':'walk ')+(up?'up':'down')+' steps '+Math.min(...steps).toFixed(3)+'..'+Math.max(...steps).toFixed(3)+' mean '+mean.toFixed(3))
 }
})
