const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const test=require('node:test');
const code=['arena','sim'].map(f=>readFileSync(join(__dirname,'..','src',f+'.js'),'utf8')).join('\n');
const Sim=new Function(code+'\nreturn Sim')();

function arena(weapon='pistol',distance=6){
  const s=Sim.create(); s.pickups=[];
  Object.assign(s.players[0],{x:0,z:-distance/2,yaw:0,weapon,ammo:Sim.stats[weapon].ammo});
  Object.assign(s.players[1],{x:0,z:distance/2,yaw:Math.PI,weapon:'sword'});
  return s;
}
function run(s,ticks,a={},b={}){
  const events=[];
  for(let i=0;i<ticks;i++)events.push(...Sim.step(s,[a,b]));
  return events;
}
function attempt(x,y,yaw=Math.PI,slide=false){
  const s=arena();
  s.players[0].x=x;s.players[1].yaw=yaw;
  const pitch=Math.atan2(y-1.55,6);
  return run(s,1,{fire:true,pitch},{slide}).find(e=>e.type==='hit');
}

test('painted head, chest, shoulders and legs resolve distinct damage on the near face',()=>{
  for(const [x,y,zone,damage] of [[0,1.61,'head',50],[.11,1.2,'body',22],[.39,1.3,'arm',18],[.17,.55,'leg',15]]){
    const hit=attempt(x,y);
    assert.equal(hit.zone,zone);assert.equal(hit.damage,damage);
    assert.ok(Math.abs(hit.x-x)<1e-6&&hit.z<3&&hit.z>2.5);
    assert.ok(Math.abs(hit.y-y)<.05);
  }
  assert.equal(attempt(.39,1.61),undefined);
  assert.equal(attempt(0,.35),undefined);
  assert.equal(attempt(.39,1.3,Math.PI/2),undefined);
  assert.equal(attempt(0,1.3,Math.PI/2).zone,'arm');
  assert.equal(attempt(0,1.65,Math.PI,true),undefined);
  assert.equal(attempt(0,1.32,Math.PI,true).zone,'head');
  assert.equal(attempt(.17,.25,Math.PI,true).zone,'leg');
});
test('headshot death and killing trace record the same anatomical contact',()=>{
  const s=arena();
  const events=run(s,19,{fire:true});
  const last=events.filter(e=>e.type==='trace').at(-1), kill=events.find(e=>e.type==='death');
  assert.equal(kill.zone,'head');assert.equal(kill.damage,50);
  assert.deepEqual([kill.x,kill.y,kill.z],[last.tx,last.ty,last.tz]);
});
test('ADS transitions smoothly and narrows the pellet cone in both prediction and simulation',()=>{
  const hip=arena('shotgun',16),ads=arena('shotgun',16),copy={...ads.players[0]};
  for(let i=0;i<10;i++){
    Sim.predict(copy,{aim:true});run(ads,1,{aim:true});
    assert.equal(copy.aim,ads.players[0].aim);
    if(i<8)assert.ok(copy.aim>0&&copy.aim<1);
  }
  function spread(s,aim){
    const shots=run(s,1,{aim,fire:true}).filter(e=>e.type==='trace');
    assert.equal(shots.length,10);
    return Math.max(...shots.map(e=>Math.atan2(Math.hypot(e.tx-e.x,e.ty-e.y),e.tz-e.z)));
  }
  assert.ok(Math.abs(spread(ads,true)-.076)<.0001);
  assert.ok(Math.abs(spread(hip,false)-.14)<.0001);
  run(ads,8);assert.equal(ads.players[0].aim,0);
  const blade=arena('sword');run(blade,9,{aim:true});assert.equal(blade.players[0].aim,0);
});
test('a brief click just before recovery ends queues one shot but an early click expires',()=>{
  for(const [cd,fired] of [[.085,1],[.19,0]]){
    const s=arena();s.players[0].cd=cd;
    const ev=[...run(s,1,{fire:true}),...run(s,40)];
    assert.equal(ev.filter(e=>e.type==='shoot').length,fired);
  }
});
test('sword winds up, alternates two cuts, then commits to a heavier finisher',()=>{
  const s=arena('sword',2),p=s.players[0];
  s.players[1].armor=40;
  const hits=[],swings=[];
  for(let i=0;i<80;i++){
    const ev=run(s,1,{fire:true,swap:i===57});
    if(i===53){p.backup='rocket';p.backupAmmo=2;}
    if(i<7)assert.equal(s.players[1].hp,100);
    if(ev.some(e=>e.type==='shoot'))swings.push([p.swing.index,p.swing.side,p.swing.heavy,p.swing.windup]);
    hits.push(...ev.filter(e=>e.type==='hit'));
  }
  assert.deepEqual(swings,[[1,1,false,.13],[2,-1,false,.11],[3,1,true,.24]]);
  assert.deepEqual(hits.map(e=>e.damage),[18,51,31]);
  assert.ok(hits[2].heavy&&p.z> -1);
  assert.equal(s.players[1].death.heavy,true);
  assert.equal(s.players[1].death.zone,hits[2].zone);
});
test('two sword cuts beat an unarmoured opponent and round results explain the point',()=>{
  const s=arena('sword',2);
  const hits=run(s,45,{fire:true}).filter(e=>e.type==='hit');
  assert.deepEqual(hits.map(e=>e.damage),[53,47]);
  assert.equal(s.winner,0);
  assert.equal(s.outcome,'last');
  assert.equal(s.players[1].death.heavy,false);
  Sim.reset(s);
  assert.equal(s.outcome,'');
  s.time=.01;
  s.players[0].hp=80;
  run(s,1);
  assert.equal(s.winner,1);
  assert.equal(s.outcome,'time');
});
test('an unarmed jab deals damage while a two-hand shove trades damage for distance',()=>{
  const jab=arena('fists',1.8),shove=arena('fists',1.8);
  run(jab,8,{fire:true});
  run(shove,8,{alt:true});
  assert.equal(jab.players[1].hp,71);
  assert.equal(shove.players[1].hp,85);
  assert.ok(shove.players[1].vz>jab.players[1].vz*2);
});
test('guard timing determines whether a block earns a fast counterattack',()=>{
  for(const prior of [0,20]){
    const s=arena('sword',2);
    run(s,prior,{}, {alt:true});
    const ev=run(s,14,{fire:true},{alt:true});
    assert.ok(ev.some(e=>e.type===(prior?'guard':'parry')));
    assert.equal(s.players[1].hp,100);
    assert.equal(s.players[1].counter>0,!prior);
    if(!prior){
      const riposte=run(s,12,{}, {fire:true});
      assert.equal(riposte.find(e=>e.type==='hit').damage,84);
      assert.equal(s.players[1].counter,0);
    }
  }
});
test('cover arrests a slash and emits exactly one wall impact',()=>{
  for(const weapon of ['sword','pistol']){
    const s=arena(weapon);
    Object.assign(s.players[0],{x:9.55,z:5.5});
    Object.assign(s.players[1],{x:9.55,z:11.2});
    const ev=run(s,15,{fire:true});
    const contacts=ev.filter(e=>e.type==='impact');
    assert.equal(contacts.length,1);assert.ok(Math.abs(contacts[0].z-6.35)<.001);
    assert.equal(s.players[1].hp,100);
    if(weapon==='sword')assert.ok(s.players[0].swing.blocked);
  }
});
test('Hellfire direct hits are fatal while near misses splash with falloff',()=>{
  for(const x of [0,1.6]){
    const s=arena('rocket',6);s.players[1].x=x;
    const hit=run(s,24,{fire:true,pitch:x?-.25:0}).find(e=>e.type==='hit'&&e.target===1);
    assert.equal(hit.direct,!x);
    if(x)assert.ok(hit.damage>0&&hit.damage<90);
    else assert.equal(hit.damage,100);
  }
});
test('jump hits clapper, rim or open space as appropriate',()=>{
  for(const [x,ceiling] of [[0,2.165],[1.6,2.84],[3.3,3.6]]){
    const s=arena();const p=s.players[0];
    Object.assign(p,{x,z:0});
    let highest=0;
    for(let i=0;i<40;i++){
      run(s,1,{jump:true});
      highest=Math.max(highest,p.y+1.8);
    }
    assert.ok(Math.abs(highest-ceiling)<.08);
  }
});
test('running beside cover keeps the cutting arc open and hits a visible opponent',()=>{
  for(const weapon of ['axe','sword']){
    const s=arena(weapon),[p,q]=s.players
    // The crate starts at x=8.25, beside the right shoulder.
    Object.assign(p,{x:7.5,z:6,vz:8.5})
    Object.assign(q,{x:7.5,z:10.75})
    const events=run(s,weapon==='axe'?26:18,{forward:1,fire:true})
    assert.ok(q.hp<100,weapon+' missed the opponent ahead')
    assert.equal(p.swing.blocked,false)
    assert.equal(events.filter(e=>e.type==='impact').length,0)
  }
})
test('a downward running cut can finish over the ground',()=>{
  for(const weapon of ['axe','sword']){
    const s=arena(weapon)
    Object.assign(s.players[0],{z:-10,vz:8.5})
    run(s,weapon==='axe'?26:18,{forward:1,fire:true,pitch:-.45})
    assert.equal(s.players[0].swing.blocked,false,weapon)
  }
})
test('a wall beyond the hands still occludes a target without bouncing the weapon',()=>{
  for(const weapon of ['axe','sword']){
    const s=arena(weapon)
    Object.assign(s.players[0],{x:0,z:11.72})
    Object.assign(s.players[1],{x:0,z:14.5})
    run(s,weapon==='axe'?26:18,{fire:true})
    assert.equal(s.players[0].swing.blocked,false)
    assert.equal(s.players[1].hp,100)
  }
})
test('held axe chains sweep, rising backhand, grounded overhead and repeats',()=>{
  const s=arena('axe',20),p=s.players[0],attacks=[]
  for(let i=0;i<143;i++){
    const ev=run(s,1,{fire:true})
    if(ev.some(e=>e.type==='shoot'))attacks.push([p.swing.index,p.swing.side,p.swing.heavy])
    assert.ok(!p.slamAxe&&p.y===0)
  }
  assert.deepEqual(attacks,[[1,1,false],[2,-1,false],[3,1,true],[1,1,false]])
  run(s,80)
  run(s,1,{fire:true})
  assert.equal(p.swing.index,1)
})

test('holding guard and tapping attack counters at the outer edge, even late or just before contact',()=>{
 for(const weapon of ['sword','fish','flail','hammer']){
   for(const delay of [-4,2,18,34,41]){
     const s=arena('sword',3.35),[a,b]=s.players
     Object.assign(a,{z:-10})
     Object.assign(b,{z:-6.65,weapon})
     const events=[]
     let parry
     for(let tick=0;tick<70;tick++){
       const fire=delay<0?tick===7:tick===parry+delay
       const step=run(s,1,{fire:tick===0},{alt:true,fire})
       if(step.some(e=>e.type==='parry'))parry=tick
       events.push(...step)
     }
     assert.ok(parry,weapon)
     const hits=events.filter(e=>e.type==='hit'&&e.counter)
     assert.equal(hits.length,delay>37?0:1,weapon+' delay '+delay)
     assert.equal(b.hp,100)
     assert.equal(b.counter,0)
   }
 }
})
test('blink does not teleport through a parried opponent during a counter',()=>{
 const s=arena('sword',2)
 s.players[1].mod='blink'
 run(s,14,{fire:true},{alt:true})
 assert.ok(run(s,14,{}, {fire:true,alt:true}).some(e=>e.type==='hit'&&e.counter))
})
test('draining the last armour point breaks the vest once',()=>{
  const s=Sim.create(2),[p,q]=s.players
  s.pickups=[]
  Object.assign(p,{x:0,z:-10,yaw:0,pitch:0,weapon:'pistol',ammo:18})
  Object.assign(q,{x:0,z:-4,yaw:Math.PI,armor:12})
  const breaks=[]
  for(let i=0;i<120&&q.hp>0;i++)breaks.push(...Sim.step(s,[{fire:i%20===0,pitch:-.03}]).filter(e=>e.type==='armorBreak'))
  assert.equal(q.armor,0)
  assert.equal(breaks.length,1)
  assert.equal(breaks[0].target,1)
})
