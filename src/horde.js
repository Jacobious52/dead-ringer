// Last Bell. The room owns the entire run, including spawn decisions, traps,
// revives and perks. Only static rules live here. All timers travel with state.
function createHorde({point,eye,unit,distance,fx,visible,room,move,hurt,kick,supply,floorAt,
  cancelAttack,freshPlayer,gruntAt,steerGrunt,steerImp,throwEmber,embers,stats,openDraft,deal,boxRay,ignite,chip,trace,dir}){
  const {sin,cos,hypot,min,max,abs}=Math;
  const route=Arena.hordeRoute;
  const cards={
    trapper:{name:'Trapper',desc:'Get 3 spikes and an 8s lure cooldown.',color:'#ff769b',icon:'trapper'},
    blackIce:{name:'Black Ice',desc:'Wider shatters heal you for 5 HP.',color:'#79fbff',icon:'blackIce'},
    medic:{name:'Field Medic',desc:'Revive twice as fast. Both gain a ward.',color:'#81ffac',icon:'medic'},
    armor:{name:'Plating',desc:'Refill 40 armour every wave.',color:'#a7bdff',icon:'armor'},
    recall:{name:'Second life',desc:'Return to spawn with 25 HP once.',color:'#fc96d5',icon:'recall'}
  };
  const perks=s=>s.round===1?['trapper','blackIce',active(s).length>1?'medic':'spring']:['armor','air','recall'];
  const types={
    hollow: {name:'Hollow',hp:40,size:1.09,speed:.52,hit:15,tell:.47,cool:1.25,color:'#ff6257'},
    runner: {name:'Runner',hp:27,size:.88,speed:.96,hit:10,tell:.27,cool:.93,color:'#b6ff47'},
    imp:    {name:'Cinder',hp:36,size:1,speed:0,hit:13,tell:.57,cool:2.3,color:'#ff8939'},
    fuse:   {name:'Fuse',hp:44,size:1.14,speed:.69,hit:0,tell:.9,cool:1,color:'#ff4432'},
    bastion:{name:'Bastion',hp:107,size:1.44,speed:.45,hit:26,tell:.68,cool:1.43,color:'#8fb9ff'},
    keeper: {name:'Bellkeeper',hp:720,size:1.94,speed:.51,hit:32,tell:.73,cool:1.3,color:'#ffcf54'}
  };
  // Specials enter one at a time. Each area ends with a mixed assault.
  const waves=[
    ['hollow','hollow','runner'],
    ['runner','hollow','imp','hollow'],
    ['fuse','runner','hollow','imp','hollow'],
    ['bastion','hollow','runner','imp','hollow'],
    ['runner','fuse','runner','imp','runner','hollow'],
    ['bastion','imp','runner','fuse','hollow'],
    ['imp','runner','bastion','hollow','imp','runner'],
    ['bastion','fuse','runner','fuse','imp','runner'],
    ['runner','hollow','imp','fuse','bastion','runner']
  ];
  const reviveTime=1.65, lureTime=15, fuseTime=3, radius=5, spikeRadius=2.5, reloadTime=1.85, counterTime=1.65;
  const active=s=>s.players.filter(p=>!p.absent&&!p.waiting);
  function kit(p){
    Object.assign(p,{weapon:'pistol',mod:'rime',backup:'shotgun',backupMod:'knell',
      ammo:18,backupAmmo:10,score:0,kills:0,deaths:0,assists:0});
  }
  function restock(p){
    p.ammo=stats[p.weapon].ammo;p.backupAmmo=stats[p.backup].ammo;
    p.spikes=p.trapper?3:2;p.lure=0;p.reload=0;
  }
  const startPoint=(s,id)=>Arena.at(s.map).spawns[id];
  function area(s,prior){
    const h=s.horde;
    Object.assign(h,{wave:(s.round-1)*3+1,started:false,break:0,left:0,total:0,
      rifts:[],lures:[],pulses:[],calls:[],lift:null});
    const {machine}=Arena.at(s.map);
    h.machine=machine?{...machine,target:point(machine,3.5),cd:0,wind:0,active:0}:null;
    s.grunts=[];s.traps=[];s.gear=[];s.fireballs=[];
    for(const p of s.players){
      const old=prior[p.id];
      Object.assign(p,startPoint(s,p.id),{survivor:true});
      if(old.survivor&&(!old.absent||old.away)){
        for(const k of ['weapon','mod','backup','backupMod','assists'])p[k]=old[k]??'';
        if(old.boarded)p.bubble=true;
      }else kit(p);
      restock(p);
    }
    for(const [i,item] of s.pickups.entries())item.mod=Arena.pickups[i].mod;
  }
  // As with the puck, only the unobstructed part of the shot can trip a switch.
  function switchHit(s,p,o,d,ray,events){
    const h=s.horde,b=h.machine;
    if(!b||b.cd||h.break||!h.started)return;
    const {x,y,z}=b.target;
    if(boxRay(o,d,x,y,z,.52,.52,.52)>=ray.t)return;
    Object.assign(b,{id:p.id,cd:12,wind:.85});
    fx(events,'switch',p,b.target,{kind:b.kind});
  }
  function machineStep(s,dt,events){
    const b=s.horde.machine;
    if(!b?.cd)return;
    b.cd=max(0,b.cd-dt);
    const p=s.players[b.id],press=b.kind==='crusher';
    if(b.wind){
      b.wind=max(0,b.wind-dt);
      if(b.wind)return;
      b.active=press?.85:1.6;
      b.tick=0;
      fx(events,'machine',p,b,{kind:b.kind});
      if(!press)ignite(s,p,point(b,.15),events,2.8);
    }else if(b.active){
      b.active=max(0,b.active-dt);
      b.tick=max(0,b.tick-dt);
    }
    if(!b.active||b.tick)return;
    b.tick=press?1:.4;
    for(const q of [...s.players,...s.grunts]){
      if(!q.hp||q.y<b.y-.2||q.y>b.y+2.65||abs(q.x-b.x)>b.w||abs(q.z-b.z)>b.d)continue;
      const mid=point(q,q.eye*.7);
      if(!visible(point(b,.2),mid))continue;
      const damage=press?(q.grunt?175:75):(q.grunt?36:16);
      hurt(p,q,b.kind,damage,events,mid,'body',{mod:'',splash:!press});
      if(press)kick(q,unit(b,q),6,3);
    }
  }
  // A replacement never inherits a disconnected player's gear or score.
  function join(s,slot){
    const b=startPoint(s,slot.id);
    const p=s.players[slot.id]={...freshPlayer(slot.id,b,false),pitch:b.pitch,survivor:true};
    kit(p);restock(p);s.builds[p.id]=[];
    p.waiting=s.phase==='live'&&s.horde.started&&!s.horde.break&&s.players.some(q=>q!==p&&q.hp);
    p.hp=p.waiting?0:100;
    if(s.phase==='draft')s.votes[p.id]=-1;
    if(!p.waiting&&s.phase==='live'){
      revive(s,p,100);
      p.grace=max(p.grace,s.horde.break);
    }
  }
  function refit(s,p,count,events){
    if(!p.hp){
      revive(s,p,p.waiting?100:75,events);
      count--;
    }
    if(count)supply(p,35*count,'clear',events);
    p.grace=s.horde.break;p.burn=p.frost=0;
    if(s.builds[p.id].includes('armor'))p.armor=40;
    restock(p);
  }
  function resume(s,p,cleared,at=s.elapsed){
    const missed=s.horde.cleared-cleared;
    if(missed>0)refit(s,p,missed);
    else{
      // Offline time counts towards bleed-out and spawn protection.
      if(p.down){p.rescue=0;p.down=max(0,p.down-(s.elapsed-at));}
      if(p.grace)p.grace=max(0,p.grace-(s.elapsed-at));
    }
    s.players[p.id]=p;
  }
  function reload(p,dt,events){
    if(p.ammo!==0){p.reload=0;return;}
    if(!p.reload)p.reload=reloadTime;
    p.reload=max(0,p.reload-dt);
    if(!p.reload){
      p.ammo=stats[p.weapon].ammo;
      fx(events,'reload',p);
    }
  }
  function patient(s,p){
    return s.players.filter(q=>q.down>0&&!q.absent&&distance(q,p)<2.55&&visible(eye(p),point(q,.6)))
      .sort((a,b)=>distance(p,a)-distance(p,b))[0];
  }
  function revive(s,p,hp,events,by){
    if(!by)Object.assign(p,startPoint(s,p.id));
    else if(!room(p,p.y,1.8))Object.assign(p,point(by));
    cancelAttack(p);
    Object.assign(p,{hp,death:null,waiting:false,down:0,rescue:0,grace:2,stun:0,frost:0,
      burn:0,slide:false,slideTime:0,impulse:0,dash:0,vx:0,vy:0,vz:0,cd:.2,eye:1.55});
    if(by){
      by.score++; // rescue column
      if(by.medic)by.bubble=p.bubble=true;
    }
    fx(events,'revive',p,point(p,1),{medic:by?.id});
  }
  // A ping is a button, never client-supplied coordinates. Trace it with
  // the same scenery and rewind as a shot, but don't fire or trip a switch.
  function spot(s,p,input,events){
    const h=s.horde,o=eye(p),d=dir(p.yaw,p.pitch);
    const ray=trace(s,o,d,p.id,55,0,input.hitPoses);
    let mark=ray.victim?.grunt?{serial:ray.victim.serial,kind:ray.victim.kind,...point(ray.victim)}:
      ray.bell?{kind:'bell',...Arena.bell}:{kind:'here',...(ray.wall||ray.victim?ray.at:point(p))};
    let near=ray.t;
    function focus(b,width,height,details){
      const t=boxRay(o,d,b.x,b.y,b.z,width,height,width);
      if(t>=near)return;
      near=t;mark={...point(b),...details};
    }
    for(const item of s.pickups)focus(point(item,.72),.56,.66,{kind:'weapon',type:item.type,mod:item.mod});
    if(h.machine)focus(h.machine.target,.55,.55,{kind:h.machine.kind});
    if(mark.kind==='here'){
      const gate=Arena.current.gates.find(a=>distance(a,mark)<1.4);
      if(gate)mark={...point(gate),kind:'hatch'};
    }
    h.calls=h.calls.filter(a=>a.id!==p.id&&!(mark.serial?mark.serial===a.serial:!a.serial&&distance(mark,a)<1.35));
    h.calls.push({...mark,id:p.id,life:4.5});
    fx(events,'spot',p,mark);
  }
  function linkAt(s,trap){
    return s.horde.lures.find(a=>distance(a,trap)<=radius&&visible(a,point(trap,.12)));
  }
  function support(s,inputs,dt,events){
    const h=s.horde,live=s.players.filter(p=>p.hp);
    h.calls=h.calls.filter(a=>(a.life-=dt)>0&&!s.players[a.id].absent&&
      (!a.serial||s.grunts.some(g=>g.serial===a.serial&&g.hp))&&
      (a.kind!=='weapon'||s.pickups.some(b=>b.type===a.type&&b.mod===a.mod&&distance(point(b,.72),a)<.2)));
    for(const p of live){
      const input=inputs[p.id];
      if(input?.spot&&!p.spotHeld&&!h.lift&&!(p.spotDelay>0)){
        spot(s,p,input,events);p.spotDelay=1.1;
      }
      p.spotHeld=!!input?.spot;
      if(p.spotDelay)p.spotDelay=max(0,p.spotDelay-dt);
      p.grace=max(0,(p.grace||0)-dt);
      p.lure=max(0,p.lure-dt);
      const pressed=!!inputs[p.id]?.possess;
      if(pressed&&!p.possessHeld&&p.ground&&!p.lure&&!p.stun){
        p.lure=p.trapper?8:lureTime;
        h.lures.push({...point(p,.1),id:p.id,life:fuseTime});
        fx(events,'lure',p);
      }
      p.possessHeld=pressed;
    }
    for(const q of s.players){
      if(!q.down||q.absent)continue;
      const by=live.find(p=>!p.stun&&inputs[p.id]?.use&&patient(s,p)===q);
      q.down=max(0,q.down-dt);
      q.rescue=by?(q.rescue||0)+dt*(by.medic?2:1):0;
      if(q.rescue>=reviveTime)revive(s,q,55,events,by);
    }
    // Link the first lure in sight. Release on the same tick as the freeze,
    // before wildStep checks contacts, even when both were set together.
    for(const trap of s.traps){
      if(trap.mod!=='spikes'||trap.sprung)continue;
      if(trap.charged>0){trap.charged=max(0,trap.charged-dt);continue;}
      const b=linkAt(s,trap);
      if(!b)continue;
      if(trap.linked==null){
        trap.linked=b.id;
        fx(events,'link',s.players[trap.id],trap,{primer:b.id});
      }
      if(b.life<=dt){
        delete trap.linked;
        trap.charged=3;
        trap.arm=0;
      }
    }
    for(const b of h.lures)if((b.life-=dt)<=0){
      const owner=s.players[b.id];
      fx(events,'freeze',owner,b);
      for(const g of s.grunts){
        if(!g.hp||distance(g,b)>radius||!visible(b,eye(g)))continue;
        g.frost=3;g.primer=b.id;
        if(g.kind!=='keeper'){g.wind=0;g.ranged=false;g.stun=1.6;}
      }
    }
    h.lures=h.lures.filter(b=>b.life>0);
  }
  function begin(s,events){
    const h=s.horde,n=active(s).length,w=h.wave;
    h.total=5+2*w+(n-1)*(3+Math.ceil(w*.8));
    Object.assign(h,{left:h.total,started:true,break:0,spawn:0,breath:0,bag:[],cap:min(16,(w===1?2:4)+2*n+Math.floor(w*.7))});
    fx(events,'waveStart',s.players[0],s.players[0],{wave:w});
  }
  // Open new approaches on the second and third wave in each stage.
  // A squad pressing a hatch forces the next pack into a different lane.
  function entry(s,live,scale,regroup=false){
    const h=s.horde,map=Arena.at(s.map),stageWave=1+(h.wave-1)%3;
    let best,score=-Infinity;
    const occupied=[...h.rifts,...s.grunts.filter(g=>g.hp)];
    function consider(a,priority){
      if(!room({...point(a),scale},a.y,1.33*scale))return;
      const gap=min(...live.map(p=>distance(a,p)));
      const spread=min(5,...occupied.map(b=>distance(a,b)));
      if(gap<4||spread<1.6)return;
      const exposed=live.some(p=>visible(eye(p),point(a,1)));
      const rank=priority-abs(gap-12)-max(0,7-gap)*10+spread*2+sin(a.x*7+a.z+h.serial*13)*4+
        (exposed?(regroup?40:h.wave===1?7:3):0);
      if(rank>score){best=a;score=rank;}
    }
    for(const [i,g] of map.gates.entries()){
      // Start on the tracks. The Bellkeeper makes an entrance on the dais.
      const lead=i===0&&h.total===h.left&&(h.wave===1||h.wave===9);
      if(g.open<=stageWave)consider(g,lead?30:0);
    }
    // If players hold every active hatch, telegraph the next pack on a
    // reserve hatch. For a traffic jam, wait for the lane to clear instead.
    if(!best&&!regroup&&map.gates.every(g=>g.open>stageWave||live.some(p=>distance(g,p)<4))){
      for(const g of map.gates)if(g.open>stageWave)consider(g,0);
    }
    // Only a stranded enemy can re-enter off a hatch, on visible ground.
    // Keep the warning and safe distance, even on a second attempt.
    if(regroup){
      const target=live[h.serial%live.length];
      for(const r of [9,6])for(let i=0;i<16;i++){
        const angle=i*Math.PI/8+h.serial*.73;
        const x=target.x+sin(angle)*r,z=target.z+cos(angle)*r;
        if(abs(x)>map.extent-1||abs(z)>map.extent-1)continue;
        for(const b of Arena.boxes){
          const y=b.y+b.h/2;
          if(abs(y-target.y)>2.5||abs(b.x-x)>b.w/2-.25||abs(b.z-z)>b.d/2-.25)continue;
          if(y+1.33*scale>map.ceiling)continue;
          consider({x,y,z},-2);
        }
      }
    }
    return best&&point(best);
  }
  function spawn(s,live,dt,events){
    const h=s.horde;
    for(const r of h.rifts){
      r.life-=dt;
      if(r.life>0)continue;
      const def=types[r.kind];
      let i=r.slot??s.grunts.findIndex(g=>!g.hp&&g.death&&s.elapsed-g.death.at>1.65&&
        !s.fireballs.some(b=>b.id===g.id)&&!h.pulses.some(b=>b.id===g.id));
      if(i<0)i=s.grunts.length;
      const g=gruntAt(r,i+4,r.kind),n=active(s).length;
      const hp=r.kind==='keeper'?def.hp+420*(n-1):def.hp+Math.floor((h.wave-1)/3)*7;
      Object.assign(g,{hp:r.hp??hp,maxHp:r.maxHp??hp,serial:r.serial,scale:def.size,swell:def.size,eye:1.155*def.size,
        scan:0,cd:.68,cool:def.cool,tell:def.tell,roam:0});
      if(r.kind==='keeper')g.slam=3.6;
      s.grunts[i]=g;
      fx(events,'emerge',g);
    }
    h.rifts=h.rifts.filter(r=>r.life>0);
    h.spawn=max(0,h.spawn-dt);
    const count=s.grunts.filter(g=>g.hp).length+h.rifts.length;
    if(h.spawn||!h.left||count>=h.cap)return;
    // A wounded squad gets a short gap in the stream of reinforcements.
    if(s.elapsed>h.breath&&count>=3&&live.some(p=>p.hp<30)){
      h.breath=s.elapsed+10;h.spawn=2.5;return;
    }
    const sent=h.total-h.left;
    if(!h.bag.length)h.bag=waves[h.wave-1].slice();
    const special=!sent&&(h.wave===1||h.wave===9);
    const kind=special?(h.wave===9?'keeper':'hollow'):deal(s,h.bag);
    const at=entry(s,live,types[kind].size);
    if(!at){if(!special)h.bag.push(kind);h.spawn=.3;return;}
    h.rifts.push({...at,kind,serial:++h.serial,life:kind==='keeper'?1.9:1.05});
    h.left--;
    const group=2+live.length+Math.floor(h.wave/4);
    h.spawn=h.wave===1?(sent===0?2.35:1.24/live.length**.5):(sent+1)%group===0?max(1.25,2.75-h.wave*.14):max(.26,.68-.06*live.length-.025*h.wave);
  }
  function shockwaves(s,live,dt,events){
    for(const b of s.horde.pulses){
      b.r+=dt*10;
      for(const p of live){
        if(!p.hp||b.hit.includes(p.id)||abs(hypot(p.x-b.x,p.z-b.z)-b.r)>.48||abs(p.y-b.y)>.78)continue;
        b.hit.push(p.id);
        kick(p,unit(b,p),6,4);
        hurt(s.grunts[b.id-4],p,'toll',25,events);
      }
    }
    s.horde.pulses=s.horde.pulses.filter(b=>b.r<21);
  }
  function melee(s,g,live,events){
    const def=types[g.kind];
    if(g.kind==='fuse'){
      hurt(g,g,'fuse',g.hp,events);
      return;
    }
    for(const p of live){
      if(!p.hp||distance(g,p)>2.16*g.scale||!visible(eye(g),point(p,1)))continue;
      const n=unit(g,p);
      if(n.x*sin(g.yaw)+n.z*cos(g.yaw)<.38)continue;
      if(p.guard){
        g.stun=p.guardTime<=.23?1.35:.36;
        kick(g,unit(p,g),8,2);
        fx(events,'guard',p,eye(g),{target:g.id});
      }else{
        hurt(g,p,'claws',def.hit,events);
        if(g.kind==='bastion'||g.kind==='keeper')kick(p,n,8,3);
      }
      break;
    }
  }
  // An intact chapel door buys time. Enemies whose next waypoint is on
  // the other side have to strike the boards before they can cross.
  function breach(s,g){
    if(!Arena.current.bell)return;
    return Arena.current.props.find(b=>b.kind==='door'&&s.integrity[b.slot]&&
      abs(g.x-b.x)<1.36&&abs(g.z-b.z)<b.d/2&&g.y<2.1&&(g.x-b.x)*(g.tx-b.x)<=0);
  }
  function hunt(s,g,live,dt,events){
    const h=s.horde,def=types[g.kind],imp=g.kind==='imp',boss=g.kind==='keeper';
    const closest=(a,b)=>a&&distance(g,a)<=distance(g,b)?a:b;
    const bait=!imp&&!boss&&h.lures.filter(b=>distance(g,b)<12).reduce(closest,null);
    const foe=bait||live.filter(p=>p.hp).reduce(closest,null);
    if(!foe)return;
    const cmd=imp?steerImp(g,foe,dt,s.elapsed):steerGrunt(g,foe,dt);
    g.cd=max(0,g.cd-dt);
    if(boss){
      g.slam-=dt;
      if(g.slam<=0){
        h.pulses.push({...point(g),id:g.id,r:0,hit:[]});
        fx(events,'toll',g);
        g.slam=g.hp<g.maxHp*.5?4.1:6;
      }
    }
    if(g.wind){
      g.wind=max(0,g.wind-dt);
      if(!g.wind){
        if(g.breach!=null){
          const door=Arena.current.props[g.breach];
          if(abs(g.x-door.x)<1.65&&abs(g.z-door.z)<1.6)chip(s,g,door,g.kind==='bastion'?60:29,events);
          g.roam=0;
        }else if(imp||g.ranged)throwEmber(s,g,events);
        else melee(s,g,live,events);
        g.cd=g.breach!=null?.5:g.cool;g.ranged=false;
      }
    }else{
      delete g.breach;
      if(!g.stun&&!g.cd){
        const door=!cmd.fire&&breach(s,g);
        if(door){
          g.breach=door.slot;
          g.yaw=Math.sign(door.x-g.x)*Math.PI/2;
          g.wind=.46;
        }else if(cmd.fire&&!bait)g.wind=g.tell;
      }
    }
    // If a player camps unreachable high ground, throw a telegraphed ember.
    // Behind cover, re-enter through an open lane instead of stalling a wave.
    // A jump can briefly expose an unreachable target. Trying the ranged
    // fallback must not reset pursuit or a heavy can jump in place forever.
    g.roam=cmd.fire||bait||g.stun||g.breach!=null?0:g.roam+dt;
    // The longest detour under the galleries takes more than eight seconds.
    // Allow a moving pack to finish it without teleporting past a defence.
    if(!g.roam)delete g.trail;
    else if(g.roam>=3&&!g.trail)g.trail=point(g);
    if(g.roam>8.5&&(g.roam>14||distance(g,g.trail)<3)&&!g.wind&&(!boss||g.slam>counterTime)){
      const at=entry(s,live,g.scale,true);
      if(!at){g.roam=8;return;}
      h.rifts.push({...at,kind:g.kind,serial:++h.serial,slot:g.id-4,hp:g.hp,maxHp:g.maxHp,life:1.25});
      g.hp=0;
      return;
    }
    if(g.roam>6.5&&!g.cd&&!g.wind&&!imp&&visible(eye(g),point(foe,1))){
      const d=unit(eye(g),point(foe,1));
      g.yaw=Math.atan2(d.x,d.z);g.pitch=Math.asin(d.y);
      g.wind=.68;g.ranged=true;
    }
    if(!g.hp)return;
    let forward=imp?cmd.forward:cmd.forward?def.speed*(h.wave===1?.8:1):0,strafe=cmd.strafe||0;
    // Spread a pack across the lane instead of occupying one hitbox.
    for(const q of s.grunts){
      if(g===q||!q.hp||abs(g.y-q.y)>1.15)continue;
      const dx=g.x-q.x,dz=g.z-q.z,gap=hypot(dx,dz);
      if(gap>.47*(g.scale+q.scale))continue;
      const k=.34/max(.1,gap);
      strafe+=k*(dx*cos(g.yaw)-dz*sin(g.yaw))+(gap<.1?(g.id<q.id?.38:-.38):0);
      forward+=k*(dx*sin(g.yaw)+dz*cos(g.yaw));
    }
    const hold=g.wind||g.stun||boss&&g.slam<.85;
    move(g,{yaw:g.wind?g.yaw:cmd.yaw,pitch:g.wind?g.pitch:cmd.pitch,
      forward:hold?0:forward,strafe:hold?0:strafe,jump:!imp&&!hold&&cmd.jump,
      fly:hold?0:cmd.fly},dt,null,s.fields,null,s.cycleTime);
  }
  function tick(s,inputs,dt,events){
    const h=s.horde;
    support(s,inputs,dt,events);
    if(h.break){
      h.break=max(0,h.break-dt);
      if(h.lift){
        const b=h.lift,team=active(s);
        for(const p of team){
          if(p.boarded||!p.hp||!p.ground||abs(p.y-b.y)>.2||abs(p.x-b.x)>b.w||abs(p.z-b.z)>b.d)continue;
          p.boarded=true;
          fx(events,'board',p);
        }
        // Reaching the lift banks a one-hit ward. The timer also takes
        // looting players along so a missing teammate never holds up a run.
        if(team.every(p=>p.boarded))h.break=min(h.break,.65);
        return;
      }
      if(h.break)return;
      s.grunts=[];
      h.wave++;h.started=false;
    }
    const live=s.players.filter(p=>p.hp);
    if(!live.length)return;
    if(!h.started)begin(s,events);
    spawn(s,live,dt,events);
    machineStep(s,dt,events);
    embers(s,live,dt,events);
    shockwaves(s,live,dt,events);
    for(const g of s.grunts)if(g.hp)hunt(s,g,live,dt,events);
  }
  // Follow events appended by a chain reaction. A Fuse can die only once
  // and a shatter spends its frost, so a chain has a finite length.
  function reactions(s,events){
    const h=s.horde;
    for(const e of events){
      if(e.type==='death'){
        const p=s.players[e.target];
        if(!p.ground){
          const ground=floorAt(point(p,.18));
          if(ground)p.y=ground.y-.075;
        }
        p.down=18;p.rescue=0;
        cancelAttack(p);
      }
      if(e.type==='gruntDeath')h.kills++;
      if(e.type==='bell'){
        const boss=s.grunts.find(g=>g.hp&&g.kind==='keeper'&&g.slam<counterTime);
        if(boss){
          boss.slam=6.5;boss.stun=2.1;boss.wind=0;boss.ranged=false;boss.cd=2.4;
          const player=s.players[e.id];
          hurt(player,boss,'bell',150,events);
          fx(events,'interrupt',player,eye(boss));
        }
      }
      const shatter=e.combo==='shatter',fuse=e.type==='gruntDeath'&&e.kind==='fuse';
      if(!fuse&&!shatter)continue;
      const g=s.grunts[e.target-4];
      if(!g)continue;
      const p=s.players[e.id]||s.grunts[e.id-4],center=point(g,g.eye*.75);
      if(shatter){
        h.combos++;
        if(p.blackIce)supply(p,5,'combo',events);
        const helper=s.players[e.primer];
        if(helper&&p!==helper&&!helper.absent&&!helper.waiting){
          helper.assists++;supply(helper,6,'combo',events);supply(p,6,'combo',events);
          fx(events,'assist',p,center,{primer:helper.id});
        }else if(helper===p&&active(s).length===1)supply(p,4,'combo',events);
      }
      const r=fuse?4.6:p.blackIce?5:3.2;
      if(fuse)fx(events,'rupture',g,center,{radius:r});
      for(const a of [...s.players,...s.grunts]){
        if(!a.hp||a===g||shatter&&!a.grunt)continue;
        const mid=point(a,a.eye*.7),d=distance(center,mid);
        if(d>r||!visible(center,mid))continue;
        const source=a.grunt?p:g;
        const power=shatter?32:a.grunt?94:45;
        hurt(source,a,fuse?'fuse':'shards',power*(1-.6*d/r),events,mid,'body',{splash:true,mod:''});
        if(fuse)kick(a,unit(center,mid),8,3);
      }
    }
  }
  function finish(s,events){
    const h=s.horde;
    const wipe=!s.players.some(p=>p.hp);
    if(h.lift&&!wipe){
      if(!h.break){h.lift=null;openDraft(s);}
      return;
    }
    const clear=h.started&&!h.break&&!h.left&&!h.rifts.length&&!s.grunts.some(g=>g.hp);
    if(!wipe&&!clear)return;
    if(!wipe)h.cleared=h.wave;
    if(wipe||h.wave===waves.length){
      s.phase='over';s.outcome=wipe?'wipe':'survived';s.winner=wipe?-1:0;
      fx(events,'end',s.players[0],s.players[0],{id:s.winner});
      return;
    }
    h.pulses=[];h.lures=[];h.calls=[];s.fireballs=[];s.rockets=[];s.fields=[];s.traps=[];
    if(h.machine)Object.assign(h.machine,{cd:0,wind:0,active:0});
    fx(events,'waveClear',s.players[0]);
    h.break=8;
    for(const p of s.players)if(!p.absent)refit(s,p,1,events);
    if(h.wave%3===0)h.lift=Arena.at(s.map).exit;
  }
  return {area,join,resume,tick,reactions,finish,reload,patient,switchHit,route,types,perks,cards,reviveTime,lureTime,fuseTime,linkAt,radius,spikeRadius,reloadTime,counterTime};
}
