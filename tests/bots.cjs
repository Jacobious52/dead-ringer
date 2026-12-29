// Repeatable soak test with the same game and bot control code as a live match.
// Usage: node tests/bots.cjs [rounds per lobby size] [difficulty 0..2]
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const code = ['arena','sim','bots'].map(f => fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8')).join('\n');
const math = Object.create(Math);
let seed=3011;
math.random=()=> ((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const {Sim,Bots} = new Function('Math',code+'\nreturn {Sim,Bots}')(math);
const rounds=+(process.argv[2]||10);
const level=+(process.argv[3]||1);
const dt=1/60;

function simulate(count) {
  let breaks=0, repositions=0, jumpCount=0, slideCount=0, ticks=0, stalled=0, unarmed=0, draws=0, swapCount=0;
  const durations=[],shots={},picks={},wins=Array(count).fill(0);
  let s=Sim.create(count), brains=s.players.map(()=>Bots.create(level));
  for(let round=0;round<rounds;round++){
    if(s.phase==='over') {
      s=Sim.create(count);
      brains=s.players.map(()=>Bots.create(level));
    }
    while(s.phase!=='live') Sim.step(s,brains.map(()=>({})),dt);
    let t=0;
    const still=brains.map(()=>0), armed=brains.map(()=>false);
    while(s.phase==='live' && t<95){
      const inputs=brains.map((b,id)=>{
        const cover=b.cover, flank=b.flank;
        const i=Bots.think(b,s,id,dt);
        if(!cover && b.cover)breaks++;
        if(!flank && b.flank)repositions++;
        return i;
      });
      for(const i of inputs) {
        assert.ok(Number.isFinite(i.yaw) && Number.isFinite(i.pitch));
        assert.ok(Math.hypot(i.forward,i.strafe)<1.001);
      }
      const events=Sim.step(s,inputs,dt);
      for(const ev of events){
        if(ev.type==='shoot')shots[ev.weapon]=(shots[ev.weapon]||0)+1;
        if(ev.type==='pickup')picks[ev.weapon]=(picks[ev.weapon]||0)+1;
        if(ev.type==='swap')swapCount++;
        if(ev.type==='slide')slideCount++;
        if(ev.type==='jump')jumpCount++;
      }
      for (const p of s.players) {
        if(p.weapon!=='fists') armed[p.id]=true;
        if (p.hp>0 && Math.hypot(p.vx,p.vz)<.5) still[p.id]+=dt;
        else still[p.id]=0;
        if(still[p.id]>2)stalled++;
      }
      if (process.env.TRACE && ticks%30===0) console.log(t.toFixed(1),s.players.map(p=>{
        const b=brains[p.id];
        return [p.id,p.x.toFixed(1),p.y.toFixed(1),p.z.toFixed(1),p.weapon,p.ammo,p.hp,b.target,b.gun?.type,b.goal?.x,b.goal?.z].join(' ');
      }));
      ticks++; t+=dt;
    }
    assert.notEqual(s.phase,'live','Round failed to complete');
    durations.push(Math.round(t*10)/10);
    unarmed+=armed.filter(x=>!x).length;
    if(s.winner<0)draws++;
    else wins[s.winner]++;
  }
  durations.sort((a,b)=>a-b);
  console.log({count,rounds,level,under8:durations.filter(n=>n<8).length,medianSec:durations[Math.floor(rounds/2)],breaks,repositions,jumpCount,slideCount,meanSec:(ticks*dt/rounds).toFixed(1),minSec:Math.min(...durations),maxSec:Math.max(...durations),wins,draws,unarmed,stalledSec:(stalled*dt).toFixed(2),swapCount,shots,picks});
  assert.ok(unarmed<=rounds*count*.1,'Rivals regularly fail to arm');
  assert.ok(draws<=Math.max(1,rounds*.3),'Too many draws');
  assert.ok(stalled<ticks*count*.07,'Rivals routinely get stuck');
  assert.ok(Object.values(shots).reduce((a,b)=>a+b,0)>rounds,'Rivals do not attack');
}

for(const n of [2,3,4])simulate(n);
