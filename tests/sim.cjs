const assert = require('node:assert/strict');
const test = require('node:test');
const {load}=require('./support/load.cjs');
const {Sim,Arena} = load(['arena','sim']);
const {padItem}=require('./support/pads.cjs');

function ticks(state,count,input=[]){
  const events=[];
  while(count--) events.push(...Sim.step(state,input));
  return events;
}
function duel(weapon='pistol',distance=2){
  const s=Sim.create();
  s.pickups=[];
  Object.assign(s.players[0],{x:0,z:-distance/2,yaw:0,weapon,ammo:Sim.stats[weapon].ammo});
  Object.assign(s.players[1],{x:0,z:distance/2,yaw:Math.PI,weapon:'sword'});
  return s;
}
test('auto-grab, secondary slot, single swap per keydown',()=>{
  const s=Sim.create(),p=s.players[0];
  ticks(s,20,[{forward:1}]);
  const start=p.weapon;
  assert.ok(Sim.stats[start].damage>0);
  padItem(Sim,s,'rocket',p);
  ticks(s,20,[{use:true}]);
  assert.equal(p.weapon,'rocket'); assert.equal(p.backup,start);
  ticks(s,20,[{swap:true}]);
  assert.equal(p.weapon,start); assert.equal(p.backupAmmo,Sim.stats.rocket.ammo);
});
test('step up gallery stairs without jumping',()=>{
  const s=duel(),p=s.players[0];
  Object.assign(p,{x:-16,z:-17,yaw:0});
  ticks(s,70,[{forward:1}]);assert.equal(p.y,3);assert.ok(p.ground);
});
test('slide under gravity, wall-run and jump off an exterior wall',()=>{
  const s=duel(),p=s.players[0];
  Object.assign(p,{x:-17.64,z:-6,yaw:0,y:3});
  ticks(s,15,[{forward:1}]);
  ticks(s,4,[{forward:1,slide:true}]);assert.ok(p.slide&&p.vz>8.5);
  ticks(s,1,[{forward:1,jump:true}]);ticks(s,10,[{forward:1}]);assert.equal(p.wall,-1);
  ticks(s,1,[{forward:1,jump:true}]);assert.ok(p.vx>5&&p.vy>8);
});
test('pistol, reflected shot, simultaneous blades and parry',()=>{
  let s=duel();
  ticks(s,1,[{fire:true}]);assert.ok(s.players[1].hp<100);
  s=duel();ticks(s,1,[{fire:true},{alt:true}]);
  assert.equal(s.players[1].hp,100);assert.ok(s.players[0].hp<100);
  s=duel('sword');let ev=ticks(s,14,[{fire:true},{fire:true}]);
  assert.ok(ev.some(e=>e.type==='guard'));assert.ok(s.players.every(p=>p.hp===100));
  s=duel('sword');ev=ticks(s,14,[{fire:true},{alt:true}]);
  assert.ok(ev.some(e=>e.type==='parry'));assert.ok(s.players[0].stun>0);
});
test('shotgun jump, gravity push and pull',()=>{
  const s=duel('shotgun',6);
  ticks(s,2,[{fire:true,pitch:-1.5}]);assert.ok(s.players[0].vy>10);
  assert.equal(s.players[0].ammo,Sim.stats.shotgun.ammo-1);
  for(const pull of [false,true]){
    const g=duel('gravity',6);ticks(g,1,[{fire:!pull,alt:pull}]);
    assert.ok(pull?g.players[1].vz<-10:g.players[1].vz>10);
  }
});
test('bell hits trigger one shockwave',()=>{
  const s=duel();
  const ev=ticks(s,25,[{fire:true,pitch:1.28}]);
  assert.equal(ev.filter(e=>e.type==='bell').length,1);assert.ok(s.players[1].z>3);
});
test('redirect a live rocket, then advance the round with the score intact',()=>{
  const s=duel('rocket',4);
  const ev=ticks(s,24,[{fire:true},{alt:true}]);
  assert.ok(ev.some(e=>e.type==='parry')); assert.ok(ev.some(e=>e.type==='boom'));
  assert.equal(s.winner,1);assert.equal(s.phase,'end');
  ticks(s,Sim.RESULTS*60+10);assert.equal(s.round,2);assert.equal(s.players[1].score,1);
  assert.equal(s.players[1].x,-s.players[0].x);assert.equal(s.players[0].hp,100);
});
test('score limit, draws, no mutation during game over, and snapshot replay',()=>{
  const s=duel('rocket',4);
  s.players[0].score=4;
  const copy=JSON.parse(JSON.stringify(s));
  ticks(s,18,[{fire:true}]);ticks(copy,64,[{fire:true}]);
  assert.equal(s.phase,'over');assert.deepEqual(s,copy);
  const draw=duel();draw.time=.001;ticks(draw,1);
  assert.equal(draw.winner,-1);
});
test('a solid pillar stops fire and only one player gets a contested weapon',()=>{
  const s=duel('pistol',6);
  Object.assign(s.players[0],{x:9.55,z:5});
  Object.assign(s.players[1],{x:9.55,z:12});
  assert.equal(Sim.visible({...s.players[0],y:1},{...s.players[1],y:1}),false);
  ticks(s,10,[{fire:true}]);assert.equal(s.players[1].hp,100);
  const grab=duel('fists',1.4);
  grab.players[1].weapon='fists';
  padItem(Sim,grab,'rocket',{x:0,y:0,z:0});
  const events=ticks(grab,1,[{use:true},{use:true}]);
  assert.equal(events.filter(e=>e.type==='pickup').length,1);
  assert.equal(grab.players.filter(p=>p.weapon==='rocket').length,1);
  assert.equal(grab.pickups.length,0);
});
test('fast impulses and wall slides do not pass through solid colliders',()=>{
  let seed=89437;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const p=Sim.create().players[0];
  for(let i=0;i<5000;i++){
    if(i%40===0){
      p.yaw+=(random()-.5)*5;p.vx+=(random()-.5)*33;p.vy+=random()*15;p.vz+=(random()-.5)*33;
    }
    Sim.predict(p,{forward:1,strafe:random()-.5,jump:random()<.1,slide:random()<.1});
    assert.ok(Number.isFinite(p.x+p.y+p.z)&&p.y>=0);
    for(const q of Arena.boxes){
      if(q.y+q.h/2<=p.y+1e-4||q.y-q.h/2>=p.y+(p.slide?1.22:1.8)-1e-4) continue;
      const gap=Math.hypot(Math.max(Math.abs(p.x-q.x)-q.w/2,0),Math.max(Math.abs(p.z-q.z)-q.d/2,0));
      assert.ok(gap>=.36-1e-4);
    }
  }
});
test('Hellfire has a single flyby per listener, a damage-free pressure fringe and a directional direct hit',()=>{
  const s=Sim.create(4);s.pickups=[];
  const [p,q,a,b]=s.players;
  Object.assign(p,{x:0,z:-10,weapon:'rocket',ammo:6,yaw:0});
  Object.assign(q,{x:0,z:2});
  Object.assign(a,{x:1.5,z:-4});
  Object.assign(b,{x:-3,z:1});
  const ev=ticks(s,30,[{fire:true}]);
  assert.equal(ev.filter(e=>e.type==='flyby'&&e.target===2).length,1);
  assert.ok(!ev.some(e=>e.type==='flyby'&&e.target===1));
  assert.ok(a.hp===100&&ev.some(e=>e.type==='pressure'&&e.target===2));
  assert.ok(b.hp<100&&b.vx<0);
  assert.ok(q.hp===0&&q.vz>22&&q.vy>5);
});
test('floor explosions launch the shooter, a solid divider blocks splash and pressure',()=>{
  const s=duel('rocket',6),[p,q]=s.players;
  Object.assign(p,{x:7,z:8.5});Object.assign(q,{x:11.45,z:8.5});
  const ev=ticks(s,5,[{fire:true,pitch:-1.55}]);
  assert.ok(p.hp>60&&p.hp<100&&p.vy>16);
  assert.ok(q.hp===100&&q.vx===0&&!ev.some(e=>e.type==='pressure'&&e.target===1));
});
test('gravity wall slam rebounds once, attributes the kill and predicts the same movement',()=>{
  const s=duel('gravity',6),[p,q]=s.players;
  Object.assign(p,{z:4}); Object.assign(q,{z:10,hp:55});
  Sim.step(s,[{fire:true}]);
  const predicted=structuredClone(q);
  const ev=[];
  for(let i=0;i<15&&q.hp;i++){
    Sim.predict(predicted,{});
    ev.push(...Sim.step(s,[]));
    for(const k of ['x','y','z','vx','vy','vz'])assert.equal(q[k],predicted[k]);
  }
  assert.equal(ev.filter(e=>e.type==='slam').length,1);
  assert.ok(q.vz<0&&q.hp===0&&q.death.killer===0&&q.death.weapon==='gravity');
});
test('pull brakes for follow-up, grapple accelerates toward a wall, hidden targets stay put',()=>{
  const s=duel('gravity',8),[p,q]=s.players;
  ticks(s,31,[{alt:true}]);
  assert.ok(q.z>p.z&&q.z<p.z+2.4&&Math.abs(q.vz)<4);
  const g=duel('gravity',8),[a,b]=g.players;
  Object.assign(a,{x:9.55,z:2});Object.assign(b,{x:9.55,z:12});
  const ev=ticks(g,7,[{alt:true}]);
  assert.ok(ev.some(e=>e.type==='grapple')&&a.vz>14);
  assert.equal(b.hp,100);assert.equal(b.vz,0);
});
test('gravity catches an off-axis rocket, credits the new owner and does not also drag the launcher',()=>{
  const s=duel('rocket',12),[p,q]=s.players;
  q.weapon='gravity';
  ticks(s,8,[{fire:true}]);
  const ev=ticks(s,25,[{},{yaw:Math.PI+.25,alt:true}]);
  assert.ok(ev.some(e=>e.type==='return'&&e.id===1));
  assert.equal(ev.filter(e=>e.type==='hit'&&e.weapon==='gravity').length,0);
  assert.ok(p.hp===0&&p.death.killer===1&&q.hp===100);
});
test('2v2 shares points with fallen teammates, rotates the map and wins together',()=>{
 const s=Sim.create(4,{rotate:true,teams:true})
 for(let round=0;round<5;round++){
   assert.equal(s.map,round%Arena.maps.length)
   for(const p of s.players)if(p.id!==2)p.hp=0
   Sim.step(s,[])
   assert.deepEqual(s.players.map(p=>p.score),[round+1,0,round+1,0])
   assert.equal(s.winner,2)
   if(round<4)ticks(s,Math.ceil((Sim.RESULTS+Sim.COUNTDOWN)*60)+3)
 }
 assert.equal(s.phase,'over')
})
test('teammates do not absorb a shot or take blast damage, and team timeouts count total health',()=>{
 const s=Sim.create(4,{teams:true})
 const [a,b,c,d]=s.players
 Object.assign(a,{x:0,z:-9,yaw:0,weapon:'rocket',ammo:6})
 Object.assign(b,{x:0,z:-2})
 Object.assign(c,{x:0,z:-5})
 ticks(s,18,[{fire:true}])
 assert.equal(b.hp,0);assert.equal(c.hp,100);assert.equal(c.vz,0)
 assert.equal(s.phase,'live')
 a.hp=33;c.hp=43;d.hp=75;s.time=.001
 Sim.step(s,[])
 assert.deepEqual(s.players.map(p=>p.score),[1,0,1,0])
})

test('arsenal rules hold on every layout and keep the four opening pads offensive',()=>{
 const seen=new Set()
 for(const loot of ['melee','magic','guns','snipers','all','wild']){
   const pool=Sim.presets[loot]?Sim.presetItems(loot):Sim.lootOrder()
   for(let map=0;map<Arena.maps.length;map++){
     const s=Sim.create(4,{map,loot,seed:map+694})
     // Pads with a request keep it through the deal, so count them on the layout.
     const asked=Arena.maps[map].pickups.filter(q=>q.want||q.tiers||q.themes||q.kind||q.deny).length
     for(let round=1;round<=(loot==='all'?6:1);round++){
       if(round>1){s.round=round;Sim.reset(s)}
       const weapons=s.pickups.map(q=>q.type),gear=s.gear.map(g=>g.type)
       // Items are unique per round until the pool runs short. A pad with a
       // request may repeat an item when nothing else meets it.
       const armed=pool.filter(k=>Sim.stats[k])
       assert.ok(new Set(weapons).size>=Math.min(armed.length,weapons.length)-asked,loot+' '+map+' '+weapons)
       assert.ok(weapons.slice(0,4).every(w=>Sim.stats[w].damage>0))
       assert.ok([...weapons,...gear].every(k=>pool.includes(k)),loot+' deals only its own items')
       if(loot==='all')for(const type of [...weapons,...gear])seen.add(type)
       if(loot==='wild'&&map>=9&&s.pickups.length>4)assert.ok(s.pickups.some(q=>q.y>1),Arena.maps[map].name)
     }
   }
 }
 // Every weapon and gear item, relics included, turns up somewhere.
 assert.deepEqual(Sim.lootOrder().filter(k=>!seen.has(k)),[])
 assert.equal(Sim.create(2,{loot:'constructor'}).loot,'wild')
})
test('a pad counts down, stays empty while carried and restocks once on release',()=>{
 const s=Sim.create(2,{loot:'melee'}),p=s.players[0],point={...s.pickups[0]}
 Object.assign(p,{x:point.x,y:point.y,z:point.z})
 ticks(s,1)
 assert.equal(s.restock.length,1)
 assert.ok(s.restock[0].left>=16)
 p.backup=p.weapon;p.weapon='fists';p.x=0;p.z=-10
 ticks(s,1350)
 assert.equal(s.restock[0].left,0)
 assert.ok(!s.pickups.some(i=>i.type===point.type))
 p.backup='fists'
 ticks(s,2)
 assert.deepEqual(s.pickups.filter(i=>i.type===point.type),[point])
 assert.equal(s.restock.length,0)
})
test('a grounded blade lock rewards fresh attack presses and breaks on third party death',()=>{
 const s=duel('sword'),[p,q]=s.players
 const hold=[{fire:true},{fire:true}]
 ticks(s,16,hold)
 assert.equal(p.bind.other,1)
 assert.equal(q.bind.taps,0)
 const actions=[]
 for(let i=0;i<5;i++){
   ticks(s,5,[{},{fire:true}])
   actions.push(...ticks(s,1,hold))
 }
 assert.ok(!p.bind&&!q.bind)
 assert.ok(q.stun>0&&p.swing?.counter)
 assert.ok(actions.some(e=>e.type==='breakGuard'&&e.id===0&&e.win))
 const other=duel('sword')
 ticks(other,16,hold)
 other.players[1].hp=0
 ticks(other,1)
 assert.ok(other.players.every(p=>!p.bind))
})

test('blades clash anywhere in the other swing, not just its contact frames',()=>{
 // Online each fighter sees the other late, so a late answer must still lock.
 for(const gap of [-9,-7,7,9]){
   const s=duel('sword'),[p,q]=s.players
   for(let t=0;t<40&&!p.bind;t++)Sim.step(s,[{fire:t===Math.max(0,-gap)},{fire:t===Math.max(0,gap)}])
   assert.equal(p.bind?.other,1,'gap '+gap+' ticks locks blades')
 }
 // A swing that already landed on the attacker cannot be clashed.
 const s=duel('sword'),[p,q]=s.players
 for(let t=0;t<40;t++)Sim.step(s,[{fire:t===14},{fire:t===0}])
 assert.ok(!p.bind&&p.hp<100)
})
test('map settings parse to one map, every map or a pool, and round-trip to the same link value',()=>{
 const all=Sim.mapOrder()
 assert.equal(all.length,Arena.maps.length)
 assert.deepEqual([all[0],all.at(-1)],[1,0])
 assert.deepEqual(Sim.mapChoice('5'),{map:5})
 assert.deepEqual(Sim.mapChoice(null),{map:0})
 assert.deepEqual(Sim.mapChoice('99'),{map:0})
 assert.deepEqual(Sim.mapChoice('rotate'),{map:1,rotate:true,shuffle:false})
 assert.deepEqual(Sim.mapChoice('shuffle.9.0.3.3.x.77'),{map:3,rotate:true,shuffle:true,pool:[3,9,0]})
 assert.deepEqual(Sim.mapChoice('rotate.7'),{map:7})
 assert.deepEqual(Sim.mapChoice('shuffle.'+all.join('.')),{map:1,rotate:true,shuffle:true})
 assert.deepEqual(Sim.mapChoice('rotate.x'),Sim.mapChoice('rotate'))
 for(const value of ['4','shuffle','rotate','rotate.2.5.0','shuffle.11.12'])
   assert.equal(Sim.mapValue(Sim.create(2,Sim.mapChoice(value))),value)
})

test('a map pool tours only the chosen maps in menu order or shuffled, across rematches',()=>{
 for(const shuffle of [false,true]){
   const opts={...Sim.mapChoice((shuffle?'shuffle':'rotate')+'.12.0.4'),seed:77}
   let s=Sim.create(2,opts)
   assert.deepEqual(s.pool,[4,12,0])
   if(!shuffle)assert.deepEqual(s.route,[4,12,0])
   const visited=[]
   for(let i=0;i<9;i++){
     if(i)assert.notEqual(s.map,visited.at(-1))
     visited.push(s.map)
     s.players[1].hp=0
     Sim.step(s,[])
     if(s.phase==='over')s=Sim.create(2,{...opts,resume:s})
     else {s.time=0;Sim.step(s,[]);s.time=0;Sim.step(s,[])}
   }
   for(const i of [0,3,6])assert.deepEqual(visited.slice(i,i+3).sort((a,b)=>a-b),[0,4,12])
   if(!shuffle)assert.deepEqual(visited.slice(0,4),[4,12,0,4])
 }
 // A different pool starts a fresh tour instead of resuming the old one.
 const old=Sim.create(2,Sim.mapChoice('rotate.2.3'))
 const fresh=Sim.create(2,{...Sim.mapChoice('rotate.5.6'),resume:old})
 assert.deepEqual(fresh.route,[5,6])
})

test('ordered and shuffled arenas continue through first-to-five rematches without skipping or repeating',()=>{
 for(const shuffle of [true,false]){
   const opts={rotate:true,map:1,shuffle,seed:1095,loot:'wild'}
   let s=Sim.create(2,opts)
   const visited=[]
   const n=Arena.maps.length
   for(let i=0;i<2*n+1;i++){
     assert.equal(s.stop,i%Arena.maps.length)
     if(!shuffle)assert.equal(s.map,(i+1)%Arena.maps.length)
     if(i)assert.notEqual(s.map,visited.at(-1))
     visited.push(s.map)
     Sim.reset(s,false)
     assert.equal(s.map,visited.at(-1))
     s.players[1].hp=0
     Sim.step(s,[])
     if(s.phase==='over')s=Sim.create(2,{...opts,resume:s})
     else {s.time=0;Sim.step(s,[]);s.time=0;Sim.step(s,[])}
   }
   for(const i of [0,n])assert.equal(new Set(visited.slice(i,i+n)).size,n)
 }
})

test('each match draws four distinct bot names from an eight-name roster and keeps them all match',()=>{
  const crews=new Set();
  for(let seed=1;seed<=40;seed++){
    const s=Sim.create(4,{botSeed:seed});
    assert.equal(s.bots.length,4);
    assert.equal(new Set(s.bots).size,4);
    assert.ok(s.bots.every(n=>Sim.botRoster.includes(n)));
    crews.add(s.bots.join());
    const before=s.bots.join();Sim.reset(s);assert.equal(s.bots.join(),before);
  }
  assert.ok(crews.size>20,'different seeds draw different crews');
  assert.deepEqual(Sim.create(4,{botSeed:7}).bots,Sim.create(4,{botSeed:7}).bots);
});

test('a death stamps the victim tally on the event and the death record',()=>{
  const s=duel();
  const q=s.players[1];q.hp=1;
  const events=ticks(s,1,[{fire:true}]);
  const death=events.find(e=>e.type==='death');
  assert.ok(death,'the shot kills');
  assert.equal(death.tally,q.deaths);
  assert.equal(q.death.tally,q.deaths);
});
