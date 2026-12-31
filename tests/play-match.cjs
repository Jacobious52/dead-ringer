// Local and online matches through the real page code: camera, hits, kill feed and round flow.
// See tests/support/session.cjs for the browser stand-ins.
const test=require('node:test'),assert=require('node:assert/strict')
const {session,botMatch,onlineHost,lobbyState,feedbackSession}=require('./support/session.cjs')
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
 const state=host.create(4,{teams:true,loot:'wild',map:3,time:'unlimited'})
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
