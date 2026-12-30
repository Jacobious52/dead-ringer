'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {Sim,createLobby,handler,poseBuffer}=require('../server.cjs');
const eye=p=>({x:p.x,y:p.y+p.eye,z:p.z});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
function aim(p,at){
  const x=at.x-p.x,z=at.z-p.z;
  return {yaw:Math.atan2(x,z),pitch:Math.atan2(at.y-p.y-p.eye,Math.hypot(x,z)),aim:true,fire:true};
}
function step(s,n=1,inputs=[]){
  const events=[];
  while(n--)events.push(...Sim.step(s,inputs));
  return events;
}
// Use the clear centre aisle of the Belfry. Hold the next pack while
// exercising real projectiles, attacks, visibility, gear and revives.
function lane(n=2){
  const s=Sim.create(n,{horde:true,seed:21});
  s.round=3;Sim.reset(s);
  Object.assign(s.horde,{started:true,spawn:100,left:1,total:2});
  s.pickups=[];
  s.players.forEach((p,i)=>Object.assign(p,{x:i*1.6,y:0,z:-10,yaw:0,pitch:0}));
  return s;
}
function enemy(s,kind,x,z){
  const h=s.horde;
  h.rifts.push({x,y:0,z,kind,life:0,serial:++h.serial});
  step(s);
  const g=s.grunts.at(-1);
  g.stun=5;g.yaw=Math.PI;
  return g;
}

test('Horde owns its rules, spawn formation, ammo and nine-wave route',()=>{
  const s=Sim.create(4,{horde:true,teams:true,solo:true,shuffle:true,loot:'magic',time:60,extras:'chaos',grunts:false});
  assert.equal(s.teams,false);assert.equal(s.limit,0);assert.ok(!s.solo&&!s.rotate&&!s.extras);
  for(const [i,map] of Sim.horde.route.entries()){
    s.round=i+1;Sim.reset(s);
    assert.equal(s.map,map);assert.equal(s.horde.wave,1+i*3);
    const from=s.players.map(eye);
    step(s,12);
    for(const p of s.players){
      assert.equal(p.hp,100);assert.equal(p.mod,'rime');assert.equal(p.backupMod,'knell');
      assert.equal(p.spikes,2);assert.ok(dist(eye(p),from[p.id])<.01);
      assert.ok(s.players.every(q=>q===p||dist(p,q)>=1));
      const face=eye(p);face.x+=Math.sin(p.yaw)*4;face.z+=Math.cos(p.yaw)*4;
      assert.ok(Sim.visible(eye(p),face),'clear sightline '+map+'/'+p.id);
    }
    assert.equal(s.horde.rifts.length,1);
  }
  const p=s.players[0];p.ammo=1;
  step(s,1,[{fire:true}]);assert.equal(p.ammo,0);
  const refill=step(s,115);
  assert.ok(refill.some(e=>e.type==='reload'));assert.equal(p.ammo,18);
  assert.equal(p.mod,'rime');
});

test('player fire is lethal at 35%, never a kill. Revive beats a pickup and needs continuous contact',()=>{
  const s=lane(),[p,q]=s.players;
  Object.assign(q,{x:0,z:-8});
  const cmd=aim(p,{x:0,y:1,z:-8});
  const hit=step(s,1,[cmd]).find(e=>e.type==='hit');
  assert.equal(hit.damage,6);assert.equal(hit.friendly,true);
  q.hp=3;p.cd=0;step(s,1,[cmd]);
  assert.equal(p.kills,0);assert.equal(q.hp,0);assert.equal(q.down,18);assert.equal(s.phase,'live');
  s.pickups.push({...eye(p),y:0,type:'smg',ammo:48});
  step(s,69,[{use:true}]);assert.ok(q.rescue>1);assert.equal(p.mod,'rime');
  step(s);assert.equal(q.rescue,0);
  p.x=6;step(s,100,[{use:true}]);assert.equal(q.hp,0);
  p.x=0;step(s,100,[{use:true}]);
  assert.equal(q.hp,55);assert.equal(q.death,null);assert.equal(p.score,1);assert.equal(p.mod,'rime');
  assert.ok(q.grace>1);
  p.cd=0;step(s,1,[cmd]);assert.equal(q.hp,55);
  assert.equal(Sim.horde.patient(s,p),undefined);
});

test('the chapel door blocks both a close rescue and a Rime Lance shot',()=>{
  const s=lane(),[p,q]=s.players;
  Object.assign(p,{x:8.9,z:0});
  Object.assign(q,{x:11.1,z:0,hp:0,down:12});
  assert.ok(dist(p,q)<2.55);
  assert.equal(Sim.horde.patient(s,p),undefined);
  step(s,15,[{use:true}]);assert.equal(q.rescue,0);
  q.hp=100;q.down=0;
  step(s,1,[aim(p,eye(q))]);assert.equal(q.hp,100);assert.ok(!q.frost);
});

test('a stranded Bastion re-enters through a marked rift with the same injuries and no free kill',()=>{
  const s=lane(1),p=s.players[0];
  Object.assign(p,{x:-17.64,z:-17.64});
  const g=enemy(s,'bastion',-13.4816,-10);
  // The heavy has jumped, seen the player and started a fallback throw.
  Object.assign(g,{stun:0,hp:56,yaw:-Math.PI,roam:7.5,wind:.13,ranged:true});
  step(s,64);
  const r=s.horde.rifts.find(b=>b.slot===0);
  assert.ok(r&&r.life>0&&r.serial!==g.serial);
  assert.equal(r.hp,56);assert.equal(s.horde.kills,0);
  step(s,76);
  assert.equal(s.grunts.length,1);
  assert.equal(s.grunts[0].serial,r.serial);assert.equal(s.grunts[0].hp,56);
});

test('bleed-out closes the revive window, clearing the wave picks up survivors and restores both slots',()=>{
  const s=lane(),[p,q]=s.players;
  q.hp=0;q.down=.1;q.death={at:0};
  step(s,8);assert.equal(q.down,0);assert.equal(Sim.horde.patient(s,p),undefined);
  p.hp=46;p.ammo=3;p.backupAmmo=1;p.spikes=0;p.lure=4;
  s.horde.left=0;
  step(s);
  assert.equal(q.hp,75);assert.equal(p.hp,81);assert.equal(p.ammo,18);assert.equal(p.backupAmmo,10);
  assert.equal(p.spikes,2);assert.equal(p.lure,0);assert.equal(s.horde.break,8);
  step(s,482);assert.equal(s.horde.wave,8);assert.equal(s.horde.break,0);
});

test('a new seat joins on the next wave with its own kit and a returning survivor retains their loadout',()=>{
  const s=lane(3),[,slot,away]=s.players;
  Object.assign(slot,{hp:0,absent:true,kills:13,weapon:'axe',mod:''});
  s.builds[slot.id]=['trapper'];
  Object.assign(away,{weapon:'smg',ammo:3,mod:'',hp:31});
  s.players[2]={...away,hp:0,absent:true};
  Sim.horde.join(s,slot);
  const late=s.players[1];
  assert.ok(late.waiting&&!late.hp&&!late.down);
  assert.equal(late.kills,0);assert.equal(late.mod,'rime');assert.deepEqual(s.builds[1],[]);
  s.horde.left=0;step(s);
  assert.ok(!late.waiting&&late.hp>0);
  Sim.horde.resume(s,away,6);
  assert.equal(s.players[2].hp,66);assert.equal(s.players[2].ammo,Sim.stats.smg.ammo);
  assert.equal(s.players[2].weapon,'smg');
  step(s,482);
  assert.equal(s.horde.total,41); // Wave eight with three participants.
});

test('Field Medic speeds up the rescue, wards both players and keeps the rescued player in place',()=>{
  const s=lane(),[p,q]=s.players;
  p.medic=true;q.hp=0;q.down=16;
  const at=eye(q);
  step(s,48,[{use:true}]);assert.equal(q.hp,0);
  step(s,3,[{use:true}]);assert.equal(q.hp,55);
  assert.ok(p.bubble&&q.bubble);assert.equal(p.score,1);
  assert.ok(dist(eye(q),at)<.001);
});

test('Rime stops at three bodies and Knell detonates a pack, healing both shooters only on a shared shatter',()=>{
  const s=lane(),[p,q]=s.players;
  p.hp=q.hp=60;
  const pack=[-5,-3.7,-2.4,-1.1].map(z=>enemy(s,'hollow',0,z));
  const events=step(s,1,[aim(p,{x:0,y:1,z:-5})]);
  assert.equal(events.filter(e=>e.type==='gruntHit').length,3);
  assert.deepEqual(pack.map(g=>!!g.frost),[true,true,true,false]);
  Object.assign(q,{weapon:'shotgun',mod:'knell',ammo:5});
  const kills=step(s,1,[{},aim(q,{x:0,y:1,z:-5})]);
  assert.ok(kills.some(e=>e.type==='assist'&&e.primer===0));
  assert.ok(pack.slice(0,3).every(g=>!g.hp));
  assert.ok(q.hp>60&&p.hp>60);assert.ok(p.assists>0);
  assert.equal(q.kills,kills.filter(e=>e.type==='gruntDeath').length);
  assert.equal(s.horde.combos,p.assists);
});

test('a solo swap and shatter heals four. A co-op player needs a partner for the bonus',()=>{
  for(const n of [1,2]){
    const s=lane(n),p=s.players[0],g=enemy(s,'hollow',0,-4);
    p.hp=51;
    step(s,1,[aim(p,{x:0,y:1,z:-4})]);
    assert.ok(g.frost&&g.hp);
    step(s,1,[{swap:true}]);step(s,24);
    step(s,1,[aim(p,eye(g))]);
    assert.equal(g.hp,0);
    assert.equal(s.horde.combos,1);
    assert.equal(p.hp,n===1?55:51);
    assert.equal(p.assists,0);
  }
});

test('a mark spends no ammo, respects cover, follows one enemy life and cannot be spammed',()=>{
  const s=lane(),[p,q]=s.players;
  const g=enemy(s,'hollow',0,-4);
  const call=(who,what)=>({...aim(who,what),fire:false,spot:true});
  const tag=call(p,eye(g));
  const ev=step(s,1,[tag]);
  assert.ok(ev.some(e=>e.type==='spot'));
  assert.equal(p.ammo,18);
  assert.equal(s.horde.calls[0].serial,g.serial);
  step(s);step(s,1,[call(p,{x:0,y:4.9,z:0})]);
  assert.equal(s.horde.calls[0].kind,'hollow');
  step(s,1,[{},call(q,eye(g))]);
  assert.equal(s.horde.calls.length,1);
  assert.equal(s.horde.calls[0].id,q.id);
  g.serial++;
  step(s);
  assert.equal(s.horde.calls.length,0);
  step(s,70);
  const bell=call(p,{x:0,y:4.9,z:0});
  const hold=step(s,275,[bell]);
  assert.equal(hold.filter(e=>e.type==='spot').length,1);
  assert.equal(s.bell,0);
  assert.equal(s.horde.calls.length,0);
  Object.assign(p,{x:8,z:0});
  Object.assign(g,{x:12,z:0,stun:3});
  step(s);step(s,1,[call(p,eye(g))]);
  assert.equal(s.horde.calls[0].kind,'here');
  assert.ok(s.horde.calls[0].x<10);
});

test('marks identify switches, weapons and hatches without activating them',()=>{
  const s=Sim.create(1,{horde:true,seed:3}),p=s.players[0],h=s.horde;
  Object.assign(h,{started:true,spawn:100,left:1,total:2});
  const call=target=>step(s,1,[{...aim(p,target),fire:false,spot:true}]);
  call(h.machine.target);
  assert.equal(h.calls[0].kind,'crusher');assert.equal(h.machine.cd,0);
  step(s,67);
  const item=s.pickups.find(b=>b.mod==='rime');
  call({...item,y:.72});
  assert.equal(h.calls[0].kind,'weapon');assert.equal(h.calls[0].mod,'rime');
  Object.assign(p,{x:item.x,z:item.z});
  step(s,1,[{use:true}]);
  assert.equal(h.calls.length,0);
  step(s,67);
  Object.assign(p,{x:0,z:4});
  call({x:0,y:0,z:9.25});
  assert.equal(h.calls[0].kind,'hatch');
});

test('a live lure diverts a charging enemy, then freezes it for a teammate’s spike trap',()=>{
  const s=lane(),[p,q]=s.players;
  const g=enemy(s,'hollow',0,-7);g.stun=0;
  step(s,1,[{possess:true}]);
  p.x=-4;q.x=4;
  step(s,181,[{possess:true}]);
  assert.equal(s.horde.lures.length,0);assert.ok(g.frost>2&&g.stun>1);assert.equal(g.primer,0);
  assert.ok(Math.hypot(g.x,g.z+10)<2);
  Object.assign(q,{x:g.x,z:g.z});
  const events=step(s,40,[{},{gear:true}]);
  assert.equal(q.spikes,1);assert.equal(g.hp,0);
  assert.ok(events.some(e=>e.combo==='shatter'&&e.weapon==='spikes'));
  assert.equal(p.assists,1);
});

test('linked spikes wait, expand on the freeze, share credit and still punish a teammate standing on them',()=>{
  const s=lane(),[p,q]=s.players;
  const near=enemy(s,'hollow',1.6,-9.3),far=enemy(s,'hollow',1.6,-8);
  const link=step(s,1,[{possess:true},{gear:true}]).find(e=>e.type==='link');
  assert.equal(link.id,1);assert.equal(link.primer,0);
  step(s,150);
  assert.equal(s.traps[0].linked,0);assert.ok(near.hp&&far.hp);assert.equal(p.hp,100);
  const events=step(s,34);
  assert.ok(events.some(e=>e.weapon==='spikes'&&e.friendly&&e.target===0));
  assert.equal(near.hp+far.hp,0);
  assert.equal(p.assists,2);assert.equal(q.kills,2);assert.equal(s.horde.combos,2);
});

test('shootable traps telegraph and recharge. The press shatters a teammate’s freeze and the steam lights oil',()=>{
  for(const round of [1,2]){
    const s=Sim.create(2,{horde:true,seed:23});
    s.round=round;Sim.reset(s);
    const [p,q]=s.players,b=s.horde.machine,press=round===1;
    Object.assign(s.horde,{started:true,spawn:100,left:1,total:2});
    Object.assign(q,{x:b.x+.5,y:b.y,z:b.z});
    s.horde.rifts.push({x:b.x-.5,y:b.y,z:b.z,kind:'bastion',life:0,serial:++s.horde.serial});
    step(s);
    const g=s.grunts[0];g.stun=4;
    if(press){g.primer=1;g.frost=2.4;}
    else s.fields.push({weapon:'tar',id:1,x:0,y:.075,z:0,radius:2,life:5});
    const shot=aim(p,b.target);
    assert.ok(step(s,1,[shot]).some(e=>e.type==='switch'&&e.kind===b.kind));
    step(s,42);assert.equal(q.hp,100);assert.equal(g.hp,g.maxHp);
    const ev=step(s,14);
    assert.equal(ev.filter(e=>e.type==='machine').length,1);
    assert.ok(ev.some(e=>e.weapon===b.kind&&e.friendly&&e.target===q.id));
    assert.ok(q.hp<100);assert.ok(g.hp<g.maxHp);
    if(press){
      assert.equal(g.hp,0);assert.equal(q.assists,1);
    }else{
      assert.equal(s.fields[0].weapon,'flask');assert.equal(s.fields[0].id,p.id);
    }
    assert.ok(!step(s,1,[shot]).some(e=>e.type==='switch'));
    step(s,680);assert.equal(b.cd,0);
  }
});

test('a Fuse caught in a pack chains kills and can down players. A wipe beats a simultaneous final clear',()=>{
  const s=lane(1),p=s.players[0];
  const fuse=enemy(s,'fuse',0,-8),other=enemy(s,'hollow',1,-8);
  p.hp=18;s.horde.wave=9;s.horde.left=0;
  Object.assign(p,{weapon:'shotgun',mod:'knell'});
  const ev=step(s,1,[aim(p,eye(fuse))]);
  assert.ok(ev.some(e=>e.type==='rupture'));
  assert.ok(ev.some(e=>e.type==='death'&&e.weapon==='fuse'));
  assert.equal(other.hp,0);assert.equal(s.phase,'over');assert.equal(s.outcome,'wipe');
  assert.equal(s.horde.kills,2);assert.equal(p.deaths,1);
});

test('Bastion plating protects the front. A headshot, a flank and frost beat the plate',()=>{
  function shot(y,yaw,frost=0){
    const s=lane(1),p=s.players[0],g=enemy(s,'bastion',0,-5);
    Object.assign(g,{yaw,frost});p.mod='';
    return step(s,1,[aim(p,{x:0,y,z:-5})]).find(e=>e.type==='gruntHit');
  }
  const front=shot(1,Math.PI),back=shot(1,0),head=shot(1.67,Math.PI);
  assert.equal(front.damage,7);assert.equal(back.damage,22);assert.equal(head.zone,'head');
  assert.ok(head.damage>back.damage&&shot(1,Math.PI,1).damage>head.damage);
});

test('the Keeper telegraphs a jumpable ring. A timed shot into the real bell interrupts it',()=>{
  for(const counter of [true,false]){
    const s=lane(),[p,q]=s.players,g=enemy(s,'keeper',0,-4);
    g.stun=0;g.slam=.16;
    const before=g.hp;
    if(counter){
      const events=step(s,1,[aim(p,{x:0,y:4.9,z:0})]);
      assert.ok(events.some(e=>e.type==='interrupt'));
      assert.equal(g.hp,before-150);assert.ok(g.stun>1&&g.slam>5);
      step(s,24);assert.equal(s.horde.pulses.length,0);
    }else{
      assert.ok(step(s,15).some(e=>e.type==='toll'));
      g.stun=3;
      step(s,17);step(s,1,[{jump:true}]);step(s,26);
      assert.equal(p.hp,100);assert.equal(q.hp,75);
    }
  }
});

test('the same seeded wave survives a JSON round trip and an idle party always loses',()=>{
  const a=Sim.create(3,{horde:true,seed:10});step(a,179);
  const b=JSON.parse(JSON.stringify(a));
  for(let i=0;i<120&&a.phase==='live';i++){
    assert.deepEqual(step(a,30),step(b,30));
  }
  assert.equal(a.outcome,'wipe');assert.equal(b.phase,'over');
  assert.equal(a.horde.wave,1);assert.ok(a.players.every(p=>!p.hp&&!p.possessing));
});

test('enemy rewind records hitbox motion with unique spawn identities',()=>{
  const s=lane(1),g=enemy(s,'runner',0,-5),p=s.players[0],buffer=poseBuffer();
  buffer.record(5,s.players,s.grunts);
  const cmd={...aim(p,eye(g)),hitPoses:buffer.get(10,5)};
  g.x=3;
  assert.ok(step(s,1,[cmd]).some(e=>e.type==='gruntHit'));
  g.serial++;p.cd=0;
  assert.ok(!step(s,1,[cmd]).some(e=>e.type==='gruntHit'));
});

test('a squad can play all nine waves using normal inputs and carry its weapons and perks to the end',()=>{
  const s=Sim.create(2,{horde:true,seed:23}),waves=[],maps=new Set(),foes=new Set();
  let boarded=0,interrupted=0;
  // One player holds the Cannon, the other primes with the Lance. No health,
  // spawn, damage or timing overrides. Use the normal draft timeout choice.
  function play(p,t){
    if(!p.hp)return {};
    const cmd={autoDraft:true,aim:true};
    if(s.horde.lift&&!p.boarded){
      const b=s.horde.lift;
      return {yaw:Math.atan2(b.x-p.x,b.z-p.z),forward:1,sprint:true};
    }
    if(s.phase!=='live'||s.horde.break)return cmd;
    cmd.use=!!Sim.horde.patient(s,p);
    if(p.id===1&&!s.bell&&s.grunts.some(g=>g.hp&&g.kind==='keeper'&&g.slam<1.5))
      return {...cmd,...aim(p,{x:0,y:4.9,z:0})};
    const pack=s.grunts.filter(g=>g.hp&&Sim.visible(eye(p),eye(g))).sort((a,b)=>dist(p,a)-dist(p,b));
    const g=pack[0];
    if(g){
      Object.assign(cmd,aim(p,{x:g.x,y:g.y+g.eye*.97,z:g.z}));
      cmd.swap=p.id===0&&p.mod==='rime';
      cmd.fire=!cmd.swap;
      cmd.possess=pack.length>=2&&!p.lure;
      cmd.gear=pack.length>=2&&!!p.spikes&&t%90===0;
    }
    cmd.jump=s.horde.pulses.some(b=>Math.abs(Math.hypot(b.x-p.x,b.z-p.z)-b.r-2)<.45);
    return cmd;
  }
  for(let t=0;t<60*360&&s.phase!=='over';t++){
    const events=Sim.step(s,s.players.map(p=>play(p,t)));
    if(events.some(e=>e.type==='waveStart')){
      waves.push(s.horde.wave);maps.add(s.map);
      if(s.round>1)assert.deepEqual(s.players.map(p=>p.mod),['knell','rime']);
    }
    for(const e of events){
      if(e.type==='gruntDeath')foes.add(e.kind);
      if(e.type==='board')boarded++;
      if(e.type==='interrupt')interrupted++;
    }
  }
  assert.deepEqual([...maps],Sim.horde.route);
  assert.deepEqual(waves,[1,2,3,4,5,6,7,8,9]);
  assert.deepEqual(foes,new Set(Object.keys(Sim.horde.types)));
  assert.ok(boarded>=2&&interrupted>=1);
  assert.equal(s.outcome,'survived');assert.equal(s.horde.cleared,9);
  assert.ok(s.horde.combos>0&&s.builds.every(b=>b.length===2));
});

function hordeLobby(){
  const lobby=createLobby(),http=handler(lobby);
  function join(query=''){
    const res=Object.assign(new EventEmitter(),{writeHead(){},write(data){this.frame=JSON.parse(data.slice(6));return true;}});
    http({headers:{host:'localhost'},method:'GET',url:'/events?room=TEST&lobby=1&'+query},res);
    return res;
  }
  let seq=0;
  const send=(peer,more)=>lobby.update({seq:++seq,token:peer.frame.token,input:{},...more},'TEST');
  const run=n=>{while(n--)lobby.advance();};
  return {join,run,send};
}

test('a lost connection across the lift preserves the ward, the draft and the loadout only for the returning seat',t=>{
  const original=Sim.step;
  let started=false;
  t.mock.method(Sim,'step',(s,...args)=>{
    if(!started){
      // End the first area with the squad standing on the lift.
      started=true;
      Object.assign(s.horde,{wave:3,started:true,left:0,cleared:2});
      for(const p of s.players)p.z=14;
      Object.assign(s.players[1],{weapon:'smg',mod:'',kills:11,assists:4});
      Object.assign(s.players[2],{weapon:'axe',mod:'',kills:9,assists:3});
    }
    return original(s,...args);
  });
  const {join,run,send}=hordeLobby();
  const a=join('mode=horde&name=a'),b=join('name=b'),c=join('name=c');
  send(a,{begin:true});run(168);
  assert.equal(b.frame.state.phase,'draft');
  const pick=b.frame.state.offers[1].indexOf('trapper');
  assert.equal(send(b,{pick,epoch:b.frame.epoch,round:1}),204);
  b.emit('close');c.emit('close');
  send(a,{pick:0,epoch:a.frame.epoch,round:1});run(42);
  assert.equal(a.frame.state.phase,'countdown');
  const back=join('seat=1&name=b');
  const fresh=join('name=d');
  const q=back.frame.state.players[1],r=fresh.frame.state.players[2];
  assert.equal(back.frame.state.map,'works');
  assert.equal(q.weapon,'smg');assert.ok(q.bubble&&!q.absent&&!q.away);
  assert.equal(q.kills,11);assert.equal(q.assists,4);assert.equal(q.spikes,3);
  assert.deepEqual(back.frame.state.builds[1],['trapper']);
  assert.equal(r.mod,'rime');assert.ok(!r.bubble&&!r.absent&&!r.away);
  assert.equal(r.kills+r.assists,0);assert.deepEqual(fresh.frame.state.builds[2],[]);
});

test('returning during a breather grants missed refills without extending grace or the revive window',()=>{
  const s=lane(3),[,q,r]=s.players;
  s.builds[1]=['armor'];
  Object.assign(q,{armor:0,hp:25,burn:1.8,ammo:0,spikes:0,lure:10});
  Object.assign(s.horde,{cleared:8,break:3.2});
  Sim.horde.resume(s,q,6);
  assert.equal(q.hp,95);assert.equal(q.armor,40);
  assert.equal(q.ammo,18);assert.equal(q.burn,0);assert.equal(q.grace,3.2);
  assert.ok(!q.lure&&q.spikes===2);
  Object.assign(r,{hp:0,down:5,rescue:.9});
  s.elapsed=11;
  Sim.horde.resume(s,r,8,6.5);
  assert.equal(r.down,.5);assert.equal(r.rescue,0);
  Sim.horde.resume(s,q,8,8);
  assert.ok(q.grace>0&&q.grace<.21);
});

test('Horde lobby enforces human seats, host authority, spectating, reconnect, host migration and rematch',()=>{
  const {join,run,send}=hordeLobby();
  const a=join('mode=horde&skill=2&grunts=off&name=a');
  assert.equal(a.frame.state.waitingForPlayers,false);
  const b=join('name=b');run(6);
  assert.equal(a.frame.state.noBots,true);
  assert.equal(send(b,{settings:{mode:'ffa'}}),403);
  assert.equal(send(a,{settings:{mode:'ffa',skill:'off'}}),204);
  assert.ok(!b.frame.state.horde);
  assert.equal(send(a,{settings:{mode:'horde'}}),204);
  assert.equal(send(a,{begin:true}),204);run(126);
  assert.equal(a.frame.state.phase,'live');
  assert.equal(a.frame.state.horde.total,11);
  // Recover a tap that ended before the next network tick. Only the
  // server's ray can decide the mark, even if the client sent coordinates.
  const signal={yaw:Math.atan2(-.75,10.5),pitch:Math.atan2(1.95,10.5),x:9};
  send(b,{input:{...signal,spot:true}});
  send(b,{input:{...signal,spot:false}});
  run(3);
  const mark=a.frame.state.horde.calls[0];
  assert.equal(mark.id,1);assert.equal(mark.kind,'crusher');assert.equal(mark.x,0);
  assert.deepEqual(a.frame.state.horde.calls,b.frame.state.horde.calls);
  assert.equal(a.frame.state.horde.machine.cd,0);
  const late=join('name=late');
  assert.ok(late.frame.state.players[2].waiting);
  send(b,{input:{swap:true}});run(6);
  b.emit('close');run(9);
  assert.equal(a.frame.state.waitingForPlayers,false);
  const back=join('seat=1&name=b');
  assert.equal(back.frame.state.players[1].mod,'knell');
  a.emit('close');run(6);assert.equal(back.frame.state.host,2);
  const epoch=back.frame.epoch;
  for(let i=0;i<3000&&back.frame.state.phase!=='over';i++)run(1);
  assert.equal(back.frame.state.outcome,'wipe');
  // The room waits at the result until the host picks the lobby.
  run(370);assert.equal(back.frame.state.phase,'over');
  assert.equal(send(late,{after:'lobby'}),204);run(6);
  assert.ok(back.frame.epoch>epoch);
  assert.equal(back.frame.state.phase,'lobby');
  assert.equal(back.frame.state.horde.cleared,0);
});
