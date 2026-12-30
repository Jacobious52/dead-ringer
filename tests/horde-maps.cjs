'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const source=['horde-maps','arena','horde','sim','bots','render','horde-art']
  .map(file=>readFileSync(join(__dirname,'..','src',file+'.js'),'utf8')).join('\n;\n');
const {Arena,Sim,Bots,Graphics}=new Function(source+'\nreturn {Arena,Sim,Bots,Graphics}')();

function stage(round,n=1){
  const s=Sim.create(n,{horde:true,seed:21});
  s.round=round;Sim.reset(s);
  // Stay in live play with a quiet lane until the next reinforcement.
  Object.assign(s.horde,{started:true,spawn:100,left:1,total:2});
  return s;
}
function step(s,n=1,inputs=[]){
  const events=[];
  while(n--)events.push(...Sim.step(s,inputs));
  return events;
}

test('the three Horde stages have separate keys and never enter the versus rotation',()=>{
  assert.deepEqual(Sim.horde.route,['freight','works','belfry']);
  const order=Sim.mapOrder();
  assert.equal(order.length,Arena.maps.length);
  for(const id of Sim.horde.route){
    assert.ok(!Arena.maps.includes(Arena.at(id)));
    assert.deepEqual(Sim.mapChoice(id),{map:0});
    assert.deepEqual(Sim.mapChoice('shuffle.'+id),Sim.mapChoice('shuffle'));
    assert.ok(!order.includes(id));
  }
  assert.equal(Arena.at('__proto__'),undefined);
  assert.equal(Arena.at('constructor'),undefined);
  assert.equal(Arena.at(0).name,'Bell Foundry');
  assert.equal(Arena.at(0).bell,true);
});

for(const [i,key] of Sim.horde.route.entries()){
  test(Arena.at(key).name+' has reachable hatches, pickups and spawns on real surfaces',()=>{
    const s=stage(i+1,4),map=Arena.current,nav=Bots.navigation();
    assert.equal(s.map,key);
    assert.equal(map.gates.length,9);
    assert.equal(s.pickups.length,12);
    assert.deepEqual(new Set(map.gates.map(b=>b.open)),new Set([1,2,3]));
    assert.ok(s.pickups.some(p=>p.mod==='rime')&&s.pickups.some(p=>p.mod==='knell'));
    const start=s.players[0];
    for(const p of [...s.players,...map.gates,...s.pickups,...(map.exit?[map.exit]:[])]){
      const name=[p.type||key,p.x,p.y,p.z].join('/');
      assert.ok(Arena.boxes.some(a=>Math.abs(a.x-p.x)<=a.w/2&&Math.abs(a.z-p.z)<=a.d/2&&
        Math.abs(a.y+a.h/2-p.y)<.001),name);
      nav.flood(start);
      assert.ok(Number.isFinite(nav.range(p)),name);
      assert.ok(Math.abs(nav.height(p)-p.y)<.31,name);
      nav.flood(p);
      assert.ok(Number.isFinite(nav.range(start)),name);
    }
    const mesh=new Graphics.Mesh();
    Arena.build(mesh);
    assert.ok(mesh.tris>1000&&mesh.packed().every(Number.isFinite));
    assert.equal(mesh.settle(),0);
    const motion=new Graphics.Mesh();
    map.animate(motion,1.5);
    assert.ok(motion.tris>0&&motion.packed().every(Number.isFinite));
  });
}

test('normal movement climbs both cargo roofs and the dais, and both vents reach the galleries',()=>{
  for(const side of [-1,1]){
    for(const [round,x,z,yaw,y] of [[1,side*5.5,-8.5,0,2.4],[2,side*6.8,0,side*Math.PI/2,3.3],[3,0,9,0,1.8]]){
      const s=stage(round),p=s.players[0];
      Object.assign(p,{x,z,yaw});
      const events=step(s,round===2?21:41,[{forward:1}]);
      step(s,36);
      assert.ok(p.ground&&Math.abs(p.y-y)<.001,s.map+' '+side);
      if(round===2){
        assert.ok(events.some(e=>e.type==='jump'&&e.pad));
        assert.ok(Math.abs(p.x-side*10.5)<1.72);
      }
    }
  }
});

test('a squad holding all three starting hatches gets a warning at a reserve hatch',()=>{
  const s=Sim.create(3,{horde:true,seed:17});
  const gates=Arena.current.gates,open=gates.filter(b=>b.open===1);
  s.players.forEach((p,i)=>Object.assign(p,open[i]));
  step(s);
  const r=s.horde.rifts[0];
  assert.ok(r.life>=1);
  assert.ok(gates.some(b=>b.open>1&&b.x===r.x&&b.y===r.y&&b.z===r.z));
  assert.ok(s.players.every(p=>Math.hypot(r.x-p.x,r.z-p.z)>=4));
});

test('chapel boards buy two swings against a Runner and one against a Bastion, then the route opens',()=>{
  for(const kind of ['runner','bastion']){
    const s=stage(3),p=s.players[0],door=Arena.current.props.find(b=>b.kind==='door'&&b.x>0);
    Object.assign(p,{x:6,z:0});
    const target={x:13.4,y:0,z:0};
    const across=()=>Sim.visible({...p,y:1},{...target,y:1});
    assert.ok(!across());
    s.horde.rifts.push({...target,kind,life:0,serial:++s.horde.serial});
    const first=step(s,80);
    assert.equal(p.hp,100);
    assert.equal(across(),kind==='bastion');
    assert.equal(first.some(e=>e.type==='chip'&&e.slot===door.slot),kind==='runner');
    const events=first.concat(step(s,125));
    assert.equal(events.filter(e=>e.type==='breakProp'&&e.slot===door.slot).length,1);
    assert.ok(across()&&p.hp<100);
  }
});

test('each lift rewards individual boarding, departs early for a full squad and takes stragglers on timeout',()=>{
  for(const round of [1,2])for(const count of [1,4]){
    const s=stage(round,4);
    Object.assign(s.horde,{wave:round*3,left:0});
    step(s);
    const b=s.horde.lift;
    assert.deepEqual(b,Arena.current.exit);
    const walk=s.players.map(p=>p.id<count?{yaw:Math.atan2(b.x-p.x,b.z-p.z),forward:1,sprint:true}:{});
    const travel=step(s,120,walk);
    assert.equal(travel.filter(e=>e.type==='board').length,count);
    assert.equal(s.players.filter(p=>p.boarded).length,count);
    assert.equal(s.phase,'live');
    if(count===1){
      step(s,352);
      assert.equal(s.phase,'live');
      step(s,10);
    }else step(s,36);
    assert.equal(s.phase,'draft');
    assert.equal(s.horde.lift,null);
    step(s,33,s.players.map(()=>({autoDraft:true})));
    assert.equal(s.phase,'countdown');
    assert.equal(s.map,Sim.horde.route[round]);
    for(const p of s.players){
      assert.equal(!!p.bubble,p.id<count);
      assert.ok(!p.boarded);
    }
  }
});
