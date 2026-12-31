// Rivals produce exactly the same input packet as a human. No changes to player
// state, ammunition, movement rules, damage, cooldowns or hit registration.
const Bots = (() => {
  const hypot = Math.hypot;
  const clamp = (value, limit = 1) => Math.max(-limit, Math.min(limit, value));
  const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
  const distance = (a,b) => hypot(a.x-b.x,a.z-b.z);
  const eye = p => ({x:p.x,y:p.y+p.eye,z:p.z});
  // Turn toward a heading at no more than `turn` radians this tick.
  const aim = (out,p,yaw,pitch,turn) => {
    out.yaw=p.yaw+clamp(wrap(yaw-p.yaw),turn);
    out.pitch=p.pitch+clamp(pitch-p.pitch,turn);
  };

  // Every walkable surface is a node: the floor, a catwalk over it, a roof
  // or a bridge above that. Each cell keeps its stack of solids, and a
  // surface counts only with standing headroom up to the next solid above.
  // A fighter changes level by an edge, a stair or by dropping off.
  function bake(boxes,radius=.43,tall=1.8,props=[]) {
    const size = .5, step = .47;
    const extent = Math.ceil(Math.max(...boxes.map(b => Math.max(Math.abs(b.x)+b.w/2, Math.abs(b.z)+b.d/2))) / size) + 2;
    const width = extent*2+1, plane = width*width;
    const spans = Array.from({length:plane}, () => []);
    const index = p => Math.round(p.x/size)+extent+width*(Math.round(p.z/size)+extent);
    for (const b of boxes) {
      const rx = b.w/2+radius, rz = b.d/2+radius;
      for (let z=Math.ceil((b.z-rz)/size); z<=(b.z+rz)/size; ++z)
        for (let x=Math.ceil((b.x-rx)/size); x<=(b.x+rx)/size; ++x) {
          if(b.r && hypot(x*size-b.x,z*size-b.z)>b.r+radius) continue;
          spans[x+extent + (z+extent)*width]?.push([b.y-b.h/2,b.y+b.h/2]);
        }
    }
    // Merge touching solids, then keep each top with room to stand on it.
    // Surfaces are already emitted in cell order. Store offsets into flat
    // arrays instead of retaining a JS array for every cell and every node.
    const cellList=[], tops=[], ceilings=[], first=new Uint32Array(plane+1);
    for (let c=0; c<plane; ++c) {
      first[c]=cellList.length;
      const list=spans[c].sort((a,b)=>a[0]-b[0]), merged=[];
      for (const [lo,hi] of list) {
        const last=merged[merged.length-1];
        if(last && lo<=last[1]+.001) last[1]=Math.max(last[1],hi);
        else merged.push([lo,hi]);
      }
      for (let k=0; k<merged.length; ++k) {
        const top=merged[k][1], head=k+1<merged.length?merged[k+1][0]:Infinity;
        if(head-top<tall) continue;
        cellList.push(c);tops.push(top);ceilings.push(head);
      }
    }
    const n=cellList.length;
    first[plane]=n;
    const cells=new Uint32Array(cellList),heights=new Float64Array(tops),heads=new Float64Array(ceilings);
    const X = i => (cells[i]%width-extent)*size;
    const Z = i => (Math.floor(cells[i]/width)-extent)*size;
    // Horde rooms can share a grid even when different crates are intact.
    // Instead of baking every combination, mark the affected cells once.
    // Doors are deliberate breach points. An approaching pack can bash one.
    let intact=0;
    const blocked=props.length?new Uint32Array(n):null;
    for(const b of props){
      if(b.kind==='door')continue;
      for(let i=0;i<n;i++)if(heights[i]<b.y+b.h/2&&heights[i]+tall>b.y-b.h/2&&
        Math.abs(X(i)-b.x)<b.w/2+radius&&Math.abs(Z(i)-b.z)<b.d/2+radius)
        blocked[i]|=1<<b.slot;
    }
    function obstacles(mask){intact=mask;}
    // The highest surface in a cell a fighter at height y can step or drop
    // to, with standing room through the move. A roof cannot be dropped through.
    function landing(c,y,head=Infinity) {
      if(c<0||c>=plane)return -1;
      for (let j=first[c+1]-1; j>=first[c]; --j) {
        if(heights[j]>y+step) continue;
        if(intact&&(blocked[j]&intact))return -1;
        return Math.max(y,heights[j])+tall<=Math.min(head,heads[j]) ? j : -1;
      }
      return -1;
    }
    // At most one landing per compass direction, even on layered maps.
    const edge=new Uint32Array(n*8),degree=new Uint8Array(n);
    for (let i=0; i<n; ++i) {
      const y=heights[i],cell=cells[i],head=heads[i];
      for (const dz of [-width,0,width]) for (const dx of [-1,0,1]) {
        if (!dx&&!dz) continue;
        const j=landing(cell+dx+dz,y,head);
        if(j<0 || (dx&&dz&&(landing(cell+dx,y,head)<0||landing(cell+dz,y,head)<0)))continue;
        edge[i*8+degree[i]++]=j;
      }
    }
    function nearest(p) {
      const base = index(p), y = p.y||0;
      let best = -1, min = Infinity;
      for (let z=-2; z<=2; ++z) for (let x=-2; x<=2; ++x) {
        const c=base+z*width+x;
        if(c<0||c>=plane)continue;
        for(let j=first[c];j<first[c+1];j++){
          if (!degree[j]||intact&&(blocked[j]&intact)) continue;
          // Prefer the surface underfoot to one overhead at the same spot.
          const d = (X(j)-p.x)**2+(Z(j)-p.z)**2 + (heights[j]-y)**2*(heights[j]>y+step?8:2);
          if (d<min) { best=j; min=d; }
        }
      }
      return best;
    }

    // One bounded flood for all targets. Reuse storage across bots.
    const queue = new Int32Array(n), cost = new Int32Array(n), parent = new Int32Array(n);
    function flood(p) {
      const start=nearest(p);
      cost.fill(-1);
      if(start<0)return;
      cost[start]=0;
      queue[0]=start;
      let end=1;
      for(let k=0; k<end; ++k) {
        const i=queue[k];
        for(let e=i*8,endEdge=e+degree[i];e<endEdge;e++){
          const j=edge[e];
          if(cost[j]>=0||intact&&(blocked[j]&intact))continue;
          cost[j]=cost[i]+1;
          parent[j]=i;
          queue[end++]=j;
        }
      }
    }
    function range(p) {
      const i = nearest(p), c = i<0 ? -1 : cost[i];
      return c>=0 ? c*size : Infinity;
    }
    function clear(p,dx,dz) {
      const steps = Math.max(1,Math.ceil(hypot(dx,dz)/.19));
      let y=p.y, head=Infinity;
      for(let i=1; i<=steps; ++i) {
        const j=landing(index({x:p.x+dx*i/steps,z:p.z+dz*i/steps}),y,head);
        if(j<0)return false;
        y=heights[j];head=heads[j];
      }
      return true;
    }
    function steer(p,dest) {
      const start=nearest(p);
      let i=nearest(dest);
      if (start<0 || i<0 || cost[i]<=0) return dest;
      while(cost[i]>7) i=parent[i];
      while(cost[i]>1 && !clear({x:X(start),y:heights[start],z:Z(start)},X(i)-X(start),Z(i)-Z(start))) i=parent[i];
      return props.length?{x:X(i),y:heights[i],z:Z(i)}:{x:X(i),z:Z(i)};
    }
    // Build approach points on both sides of solid cover, using the same
    // clearance grid as the route finder. The flood filters unreachable ones.
    const corners=[], used=new Set();
    for(const box of boxes) {
      if(box.h<1.35 || box.h>5 || box.w<1 || box.d<1)continue;
      for(const side of [-1,1]) for(const end of [-1,1]) for(const front of [true,false]) {
        const x=box.x+side*(box.w/2+(front?-.57:.92));
        const z=box.z+end*(box.d/2+(front?.92:-.57));
        const i=landing(index({x,z}),box.y-box.h/2);
        if(i<0||used.has(i)||!degree[i]||heights[i]>=box.y+box.h/2-1.26)continue;
        used.add(i);
        corners.push({x:X(i),y:heights[i],z:Z(i),index:i});
      }
    }
    function cover(p,foe,reach) {
      let best=Infinity, dest=null;
      const from=eye(foe);
      for(const point of corners) {
        const path=cost[point.index]*size;
        if(path<1.5||path>10)continue;
        const range=distance(foe,point);
        if(range<5)continue;
        const score=path+.38*Math.abs(range-reach)+Math.max(0,distance(foe,p)-range);
        if(score>=best || Sim.visible(from,{...point,y:point.y+1.5}))continue;
        dest=point; best=score;
      }
      return dest;
    }
    function flank(p,focus,reach,sign) {
      // Peek from a new angle. Only use the last position we observed.
      const from={...focus,y:focus.y+1.35}, yaw=Math.atan2(p.x-focus.x,p.z-focus.z);
      let best=Infinity,dest=null;
      for(const angle of [.55,-.55,.92,-.92,.28,-.28]){
        const a=yaw+angle*sign;
        const range=Math.max(5,Math.min(distance(p,focus),reach+2));
        const i=nearest({x:focus.x+range*Math.sin(a),y:p.y,z:focus.z+range*Math.cos(a)});
        const path=i<0?-1:cost[i]*size;
        if(path<2||path>10)continue;
        const candidate={x:X(i),z:Z(i),y:heights[i]};
        const score=path+Math.abs(Math.abs(angle)-.65)*5;
        if(score>=best||!Sim.visible(from,{...candidate,y:candidate.y+1.5}))continue;
        dest=candidate;best=score;
      }
      return dest;
    }
    // The surface a point resolves to, or -Infinity off the grid.
    function height(p) {
      const i = nearest(p);
      return i<0 ? -Infinity : heights[i];
    }
    return {flood,range,clear,steer,cover,flank,height,obstacles};
  }

  const levels = [
    {turn:3.3, reaction:.83, spread:.154, lead:.28, rest:.83, dodge:.6, lag:.19, opening:3.1},
    {turn:5.3, reaction:.52, spread:.095, lead:.65, rest:.40, dodge:.92, lag:.145, opening:2.65},
    {turn:8.8, reaction:.31, spread:.049, lead:.87, rest:.15, dodge:1, lag:.084, opening:2.10}
  ];
  let nav,lastKey;
  const paths=new Map();
  // A server shares these across ten rooms. Allow extra sizes for Horde,
  // but never keep every past arena and broken-bridge combination forever.
  const gridLimit=globalThis.document?3:16;
  function route(actor){
    const map=Arena.current;
    // A broken sky bridge can cut a route in two. Rooms can be playing
    // different rounds at once, so keep the intact and broken grids apart.
    let key=Arena.index;
    const size=map.gates?(actor?.scale>1.6?2:actor?.scale>1.2?1:0):0;
    if(size)key+=':'+size;
    if(map.voidY!=null&&map.floors){
      const open=map.props.filter(b=>b.floor&&!Arena.boxes.includes(b));
      if(open.length)key+=':'+open.map(b=>b.slot).join(',');
    }
    if(!paths.has(key)){
      if(paths.size>=gridLimit)paths.delete(paths.keys().next().value);
      let terrain=map.whole||map.boxes;
      if(map.gates){
        // Only the Bellkeeper is too tall to pass under the clapper.
        if(size===2&&map.bell)terrain=terrain.concat({x:0,y:2.5,z:0,w:.6,h:.67,d:.6,r:.3});
        paths.set(key,bake(terrain,[.46,.6,.77][size],[1.8,1.95,2.6][size],map.props));
      }else paths.set(key,bake(key===Arena.index?terrain:terrain.filter(b=>!b.floor||Arena.boxes.includes(b))));
    }else if(key!==lastKey){
      // Keep active rooms hot as other rooms rotate to new arenas.
      const grid=paths.get(key);
      paths.delete(key);
      paths.set(key,grid);
    }
    lastKey=key;
    nav=paths.get(key);
    if(map.gates){
      let mask=0;
      for(const b of map.props)if(Arena.boxes.includes(b))mask|=1<<b.slot;
      nav.obstacles(mask);
    }
  }
  function create(difficulty=1) {
    // Online seats can all be human by kickoff. Only think() needs a grid.
    if(globalThis.document)route();
    return {skill:levels[difficulty] ?? levels[1], round:0};
  }
  function reset(b,s,id) {
    Object.assign(b,{round:s.round,id,scan:0,target:-1,seen:-1,focus:null,goal:null,
      memory:0,patrolTime:0,patrol:null,gun:null,cover:null,retreat:0,health:100,regroup:0,flank:null,flankTime:0,peek:0,burst:0,pressure:0,
      favorite:['rocket','shotgun','gravity','sword','pistol'][Math.floor(Math.random()*5)],
      sign:id%2?1:-1,strafeTime:0,attackTime:b.skill.opening,evadeTime:1.5,slideTime:0,
      grabTime:0,noiseTime:0,yawError:0,pitchError:0,stuck:0,swapTime:0,escape:0});
  }

  // Perception samples opponents at intervals. Hear nearby footsteps through
  // cover, keep a short last-seen memory and otherwise search pickup locations.
  function senses(b,s,p) {
    let target=null, best=Infinity, heard=null, earshot=22;
    const head=eye(p);
    b.pressure=0;
    for (const q of s.players) {
      if (q.id===p.id || q.hp<=0 || q.stealth || (s.teams&&q.team===p.team)) continue;
      const dx=q.x-p.x,dz=q.z-p.z, d=hypot(dx,dz);
      if (d<earshot && (!q.socks&&hypot(q.vx,q.vz)>2 || q.cd>.05 || d<5)) {
        heard={x:Math.round(q.x/2)*2,z:Math.round(q.z/2)*2,y:q.y};
        earshot=d;
      }
      if (d>4 && q.id!==b.target && dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw)<d*.15) continue;
      if (!Sim.visible(head,eye(q))) continue;
      b.pressure++;
      const score=d+(q.id===b.target?-4:0)+q.hp*.016;
      if (score<best) {target=q; best=score;}
    }
    if (target) {
      if (b.seen!==target.id) b.attackTime=Math.max(b.attackTime,b.skill.reaction*(.85+Math.random()*.3));
      b.seen=b.target=target.id;
      b.focus={x:target.x,y:target.y,z:target.z};
      b.memory=2.4;
    } else {
      b.target=-1;
      if (b.memory<2.1) b.seen=-1;
      if (heard && !(b.memory>2)) {b.focus=heard; b.memory=1.4;}
      if (b.memory<=0 || (b.focus && distance(p,b.focus)<1.5)) b.focus=null;
    }
    return target;
  }

  function decide(b,s,p) {
    const foe = senses(b,s,p);
    const unarmed = p.weapon==='fists' || p.ammo===0 || !Sim.stats[p.weapon].damage&&p.backup==='fists';
    nav.flood(p);
    let gun=null, best=Infinity;
    for (const g of s.pickups) {
      if (g.ammo===0 || unarmed&&!Sim.stats[g.type].damage || (!unarmed && (g.type===p.weapon || g.type===p.backup))) continue;
      const d = nav.range(g);
      const score=d - (g.type===b.favorite && !unarmed ? 14 : 0) - (g===b.gun ? 2 : 0);
      if (score<best) {gun=g; best=score;}
    }
    const needsGun = unarmed && (p.backup==='fists' || p.backupAmmo===0);
    const upgrade = p.backup==='fists' || (p.ammo>0 && p.ammo<=2);
    const space = !foe || distance(p,foe)>6;
    b.gun = !p.bloom && gun && (needsGun || (upgrade && space && best<9 && b.favorite!==Sim.base(p.weapon))) ? gun : null;
    if(s.relic&&!p.bloom&&!p.relic&&nav.range(s.relic)<(needsGun?best+3:space?12:4))b.gun=s.relic;
    if(p.relic?.drawn)b.gun=null;
    if (!b.patrol || distance(p,b.patrol)<2 || b.patrolTime<=0) {
      const locations = [...Arena.pickups,...Arena.spawns].filter(q=>nav.range(q)<Infinity && distance(p,q)>6);
      b.patrol=locations[Math.floor(Math.random()*locations.length)] || Arena.spawns[0];
      b.patrolTime=4;
    }
    // When wounded, outnumbered or between bursts, break line of sight
    // and peek from another angle. Do not abandon a close blade engagement.
    const reach=spacing[Sim.base(p.weapon)];
    if(b.flank && (b.flankTime<=0 || distance(p,b.flank)<1)) b.flank=null;
    if(needsGun||reach<3){
      b.cover=null;b.flank=null;b.peek=0;
    }
    if(b.cover && (distance(p,b.cover)<.93 || b.retreat<=0)){
      b.cover=null;
      b.peek=.24+Math.random()*.17;
      b.flank=b.focus&&nav.flank(p,b.focus,reach,b.sign);
      b.flankTime=1.6;
      b.slideTime=0;
    }
    const hurt=p.hp<b.health;
    // Avoid running away from a finishing shot or abandoning a chosen
    // pickup on the first sighting of two opponents.
    const pressured=b.pressure>=2 && !b.gun && b.burst>0;
    if(foe && reach>=3 && !needsGun && b.regroup<=0 && foe.hp>22 &&
        (hurt||pressured||b.burst>=3)){
      b.cover=nav.cover(p,foe,reach);
      b.flank=null;
      b.regroup=b.cover?2.7:.7;
      b.burst=0;
      if(b.cover){
        b.retreat=1.52;
        b.slideTime=.34;
        b.evadeTime=1.1;
      }else if(hurt) b.evadeTime=0;
    }
    b.health=p.hp;
    const goal = b.cover || b.flank || b.gun || b.focus || b.patrol;
    b.goal=nav.steer(p,goal);
    b.clear=!!foe && nav.clear(p,foe.x-p.x,foe.z-p.z);
  }

  const spacing = {coin:12,balloon:8,trident:3.9,pearl:13,fan:2.6,star:11,pan:2.2,hive:12,drill:2,duo:7,rod:9,prism:11,
    bass:8,whip:6.1,rapier:3,guitar:2.5,rings:1.8,camera:12,flail:3.6,hammer:3.1,fish:1.7,elephant:15,crossbow:13,blower:6,microwave:10,minigun:11,scroll:9,bloom:16,wand:10,staff:14,fists:1.15,sword:1.85,pistol:12,shotgun:6.5,rocket:12,gravity:7.3,axe:2,knife:8,shuriken:10,claymore:7,tnt:8,bomb:11,tome:10,smg:7,rifle:15,sniper:24,disc:9,orbit:11,flask:9,chrono:12,storm:9,spring:8,mortar:14,tow:10,tar:10};
  function suitability(type,range,foe,favorite) {
    // A spin-off is judged as its classic.
    const weapon=Sim.base(type),preferred=weapon===favorite;
    switch(weapon){
      case 'trident': return range<5?10:range<16?6:2;
      case 'drill': case 'pan': case 'fan': return range<Sim.stats[weapon].range?10:range<7?6:2;
      case 'prism': case 'coin': return range>5?8:6;
      case 'hive': case 'balloon': return range<22?8:3;
      case 'duo': return range<12?9:range<22?6:4;
      case 'shuriken': case 'star': case 'pearl': case 'rod': return range<18?8:range<27?6:2;
      case 'whip': case 'rapier': case 'guitar': case 'rings': case 'bass': case 'camera':
      case 'fish': case 'flail': case 'hammer': return range<Sim.stats[weapon].range?10:2;
      case 'elephant': case 'crossbow': return range>9?9:6;
      case 'minigun': case 'microwave': case 'staff': return range<Sim.stats[weapon].range?8:2;
      case 'blower': case 'scroll': case 'wand': return range<Sim.stats[weapon].range?6:1;
      case 'bloom': return range<70?12:0;
      case 'mortar': return range>6&&range<31?8:0;
      case 'storm': return range<23?8:1;
      case 'tow': return range>6&&range<24?7:3;
      case 'chrono': case 'tar': case 'spring': return range<16?4:0;
      case 'disc': return range<15?7:3;
      case 'flask': return range<5?0:range<19?7:2;
      case 'orbit': return range>5&&range<17&&!foe.zeroG?4:0;
      case 'smg': return range<11?8:range<19?5:2;
      case 'rifle': return range>8?8:6;
      case 'sniper': return range>15?10:range>7?6:2;
      case 'knife': return range<8?8:range<15?6:3;
      case 'bomb': return range<5?0:range<17?8:2;
      case 'claymore': return range<9?6:2;
      case 'tnt': return range<12?7:2;
      case 'tome': return range<20?8:4;
      case 'axe':
      case 'sword': return range<4?10:range<8?7:range<15?(preferred?6:5):1;
      case 'shotgun': return range<5?9:range<9?7:range<14?(preferred?6:5):1;
      case 'rocket': return range<5?0:foe.guard?2:range<18?8:4;
      case 'gravity': return range>14.9?1:foe.guard||Sim.base(foe.weapon)==='sword'?9:range<10?7:5;
      case 'pistol': return range<5?4:range<10?5:6;
      default: return 0;
    }
  }
  function duel(b,p,q,d,out,turn,s) {
    const w=Sim.base(p.weapon), skill=b.skill;
    const close = Sim.stats[w].blade || w==='fists';
    const ready = b.attackTime<=0 && (close || (!b.cover && b.peek<=0 && !p.slide));
    // Track a little behind a moving target, compensate for rocket flight time.
    const coin=w==='coin'&&s.coins?.find(r=>r.id===p.id&&Sim.visible(eye(p),r));
    const lead = w==='rod'?.49*skill.lead:w==='hive'?0:Sim.stats[w].speed?Math.min(d/Sim.stats[w].speed,.8)*skill.lead : close ? 0 : -skill.lag;
    const dx=coin?coin.x-p.x:q.x-p.x+q.vx*lead,dz=coin?coin.z-p.z:q.z-p.z+q.vz*lead;
    // Skilled rivals occasionally line up a helmet shot. They still miss due
    // to turn limits, tracking lag and aim error, just as for a body shot.
    const helmet=['pistol','knife','shuriken','rifle','sniper'].includes(w)&&skill.lead>.8&&d<11&&b.sign>0;
    const height=helmet?(q.slide?1.3:1.62)*(q.scale||1):q.eye*(w==='rocket'&&d>5?.19:.72);
    const dy=coin?coin.y-p.y-p.eye:q.y+height-p.y-p.eye-clamp(q.vy*skill.lag,.6);
    const precision=coin?.44:w==='sniper'?.32:w==='rifle'?.67:1;
    const yaw = Math.atan2(dx,dz)+b.yawError*precision;
    const pitch = Math.atan2(dy,hypot(dx,dz))+b.pitchError*precision+
      (w==='mortar'?Math.min(.6,d*.018-.234):w==='bomb'?Math.min(.37,d*.015):w==='flask'?Math.min(.55,d*.036-.185):0);
    aim(out,p,yaw,pitch,turn);
    const lined = Math.abs(wrap(yaw-out.yaw))<(close?.54:.12) && Math.abs(pitch-out.pitch)<.25;
    const canSwap = p.backup!=='fists' && p.backupAmmo!==0;
    // Prefer a new weapon only when the advantage is decisive to avoid
    // oscillating between slots near the boundary of two effective ranges.
    if(!p.bloom && canSwap && (p.ammo===0 || (!Sim.stats[w].damage?(w==='orbit'&&q.zeroG)||d<5||d>17||p.cd>0:
       Sim.stats[p.backup].damage&&suitability(p.backup,d,q,b.favorite)>suitability(w,d,q,b.favorite)+1)))out.swap=true;
    if (w==='sword' && d>3.3 && d<12 && b.sign>0 && q.weapon!=='fists') out.alt=true;
    out.aim=skill.lead>.5&&d>6&&lined&&!b.cover&&Sim.stats[w].ads===true && w!=='rocket';
    if(w==='minigun')out.alt=true;
    // Commit to the second half of a combo while its target is still live.
    if(w==='balloon'&&q.inflator===p.id&&q.inflated&&p.cd<=0&&
        (q.balloons>1||q.inflated<1.55||q.hp<36||!p.ammo)){
      out.swap=false;out.alt=true;return;
    }
    if(w==='star'||w==='pearl'){
      const r=s.rockets.find(r=>r.weapon===w&&r.id===p.id&&!r.inbound);
      if(r&&p.cd<=Sim.stats[w].cd-.12){
        const recall=w==='star'&&(r.cuts&(1<<q.id));
        const blink=w==='pearl'&&d>12&&distance(r,q)<6&&b.sign>0&&
          r.y>0&&Arena.at(s.map).voidY==null&&skill.lead>.5;
        if(recall||blink){out.swap=false;out.alt=true;return;}
      }
    }
    if(w==='pan'&&lined&&b.sign>0&&!p.counter&&!q.swing&&d>3.1&&d<15&&q.cd<.19&&
       Sim.stats[q.weapon]?.zones&&Math.abs(wrap(q.yaw-yaw-Math.PI))<.38){
      out.alt=true;return;
    }
    if(Sim.stats[w].blade&&!Sim.stats[w].special&&lined&&d<3.6&&skill.lead>.5&&b.sign>0&&!p.counter&&
       q.swing&&!q.swing.blocked&&q.swing.t>=skill.lag&&q.swing.t<q.swing.windup+q.swing.active){
      out.alt=true;
      return;
    }
    if(w==='claymore'||w==='tnt'){
      // Hold on to the detonator. Blow the charge once a rival is close to
      // it and the bot is clear of the blast.
      const charge=w==='tnt'&&s.mines?.find(m=>m.weapon==='tnt'&&m.id===p.id);
      if(charge||p.ammo===0&&w==='tnt'){
        out.swap=false;
        if(charge&&p.cd<=0&&distance(charge,q)<4.2&&distance(charge,p)>4.6)out.fire=true;
        return;
      }
      // Drop a charge in the rival's path, then give it time to work.
      if(ready&&p.cd<=0&&!out.swap&&d<(w==='tnt'?12:9)){
        out.fire=true;
        b.attackTime=(w==='tnt'?.8:1.4)+skill.rest*(.7+Math.random());
      }
      return;
    }
    if (!ready || !lined || p.cd>0 || out.swap) return;
    if(coin?.flight&&distance(coin,q)>2.4)return;
    if ((w==='rocket'||w==='mortar'||w==='bomb'||w==='flask') && d<4.8) return;
    const power=(w==='trident'&&d>4.65&&d<17)||
      ((w==='fan'&&d>3&&d<4.8&&p.ground||w==='drill'&&d>2.55&&d<8.5)&&
       Arena.at(s.map).voidY==null&&b.clear);
    if(power){out.alt=true;b.attackTime=.37;return;}
    const range = w==='trident'?4.65:w==='pan'||w==='drill'?Sim.stats[w].range:w==='whip'?8:w==='hammer'?7.6:w==='flail'?4.7:w==='flask'||w==='orbit'?17:w==='bomb'?20:w==='axe'?4.2:w==='sniper'?75:close ? (w==='fists'?2:3.28) : (w==='gravity'?14.9:w==='shotgun'?14:50);
    if (d>Math.min(range,w==='hammer'?8:Sim.stats[w].range+1)) return;
    b.burst++;
    if ((w==='coin'&&!coin&&d>6&&d<21&&p.ammo>1&&b.burst%3===1)||
        (w==='hive'&&p.ammo>=3&&q.keeper===p.id&&q.honey)||(w==='duo'&&d<6&&p.ammo>=3)||
        (w==='rod'&&d<4.7)||(w==='prism'&&d<4.9)||
        (w==='bass'&&d<4)||(w==='guitar'&&p.amp)||(w==='camera'&&p.photo?.id===q.id)||
        (w==='whip'&&d>6&&b.sign>0)||(w==='rings'&&b.burst%4===0)||(w==='staff'&&q.frost>0)||(w==='microwave'&&q.cooked>4)||(w==='storm'&&d<5)||(w==='mortar'&&d>10&&d<13)||(w==='tome' && d<4.7)||(w==='axe' && (d>3 || b.burst%3===0))||
        ((w==='knife'||w==='disc') && d<6 && p.ammo>=3)||
        (w==='gravity' && d>9 && b.sign>0)) out.alt=true;
    else {out.alt=false; out.fire=true;}
    const rest=skill.rest*(.7+Math.random());
    b.attackTime=w==='coin'&&out.alt?.2+skill.lag:['microwave','minigun','blower','drill'].includes(w)?0:!Sim.stats[w].damage&&canSwap?.21:(w==='smg'||w==='shuriken')&&b.burst%6!==0?0:Sim.stats[w].cd+(w==='sword' ? Math.min(.38,rest) : rest);
    if(p.arms)b.attackTime*=.25;
  }

  function think(b,s,id,dt=1/60) {
    Arena.select(s.map,s.integrity);route();
    const p=s.players[id];
    const out={forward:0,strafe:0,yaw:p.yaw,pitch:p.pitch,jump:false,slide:false,fire:false,alt:false,use:false,swap:false};
    if (s.phase!=='live' || p.hp<=0) return out;
    if(p.bind)return {...out,fire:Math.floor(s.elapsed*10)%2===1};
    if (b.round!==s.round || b.id!==id) reset(b,s,id);
    for (const key of timers) b[key]-=dt;
    if (b.strafeTime<=0) {
      b.strafeTime=.55+Math.random()*.83;
      b.sign*=-1;
    }
    if (b.noiseTime<=0) {
      b.noiseTime=.12+Math.random()*.18;
      b.yawError=(Math.random()*2-1)*b.skill.spread;
      b.pitchError=(Math.random()*2-1)*b.skill.spread*.7;
    }
    if (b.scan<=0) {
      b.scan=.095+Math.random()*.04;
      decide(b,s,p);
    }
    const q=s.players[b.target];
    const d=q?distance(p,q):Infinity;
    const turn = b.skill.turn*dt;
    let dx=b.goal.x-p.x, dz=b.goal.z-p.z;
    if (b.gun && distance(p,b.gun)<1.27 && Math.abs(p.y-b.gun.y)<1.25 && b.grabTime<=0) {
      out.use=true;
      b.grabTime=.6;
    }
    if (!p.bloom && (p.ammo===0 || p.weapon==='fists') && p.backupAmmo!==0 && p.backup!=='fists') out.swap=true;
    if (q && q.hp>0 && !q.stealth && Sim.visible(eye(p),eye(q))) {
      duel(b,p,q,d,out,turn,s);
      // Circle strafe in lanes, route around walls or up stairs when needed.
      if (!b.gun && !b.cover && !b.flank && (b.clear || (d<14 && ['pistol','rocket','shotgun'].includes(Sim.base(p.weapon))))) {
        const reach=p.relic?.drawn?(p.relic.type==='godhammer'?5:10):spacing[Sim.base(p.weapon)]||4;
        const push=clamp((d-reach)/Math.min(2,reach));
        let side=b.sign*b.skill.dodge*(Math.abs(push)>.8?.23:1);
        const x=(q.x-p.x)/Math.max(d,.01),z=(q.z-p.z)/Math.max(d,.01);
        dx=x*push+z*side; dz=z*push-x*side;
        if (!nav.clear(p,dx*1.4,dz*1.4)) {
          dx=x*Math.max(0,push)-z*side; dz=z*Math.max(0,push)+x*side;
          if(nav.clear(p,dx*1.4,dz*1.4)) {
            b.sign*=-1;
            b.strafeTime=.6;
          } else {dx=b.goal.x-p.x; dz=b.goal.z-p.z;}
        }
      }
      if (p.ground && b.evadeTime<=0 && d>3 && !b.gun && !b.cover) {
        if (Math.random()<.48) out.jump=true;
        else b.slideTime=.35;
        b.evadeTime=1.2+Math.random()*2.4;
      }
    } else {
      const facing=b.focus && (b.cover||b.flank||b.peek>0) ? b.focus : b.goal;
      const yaw=Math.atan2(facing.x-p.x,facing.z-p.z);
      aim(out,p,yaw,0,turn);
    }
    if(b.peek>0 && !q && !b.gun)dx=dz=0;
    if (out.swap && b.swapTime>0) out.swap=false;
    if (out.swap) b.swapTime=.88;
    if (hypot(p.vx,p.vz)<1.2 && hypot(dx,dz)>.3) b.stuck+=dt;
    else b.stuck=0;
    if (b.stuck>.33) {
      b.escape=.22;
      b.stuck=0;
      out.jump=true;
      b.scan=0;
    }
    if (b.escape>0) [dx,dz]=[dx+dz*b.sign,dz-dx*b.sign];
    // Walk into a crosswind. Reverse the drift in world space before
    // converting to the fighter's yaw-relative controls.
    if(s.map===24&&Math.abs(p.x)<11.4){
      const cross=s.cycleTime?Arena.crosswind(s.cycleTime):0;
      const lane=Math.abs(p.z)<7?0:Math.sign(p.z)*15;
      const n=Math.max(.5,hypot(dx,dz));
      dx=dx/n*.88;
      dz=clamp(dz/n*.24+(lane-p.z)*.55-p.vz*.034-cross/Sim.sprint.base);
      out.jump=false;b.slideTime=0;
    }
    if(p.ground&&s.map===31&&s.cycleTime&&p.y<.3){
      const wave=Arena.pulse(s.cycleTime+.21),gap=hypot(p.x,p.z)-wave;
      if(wave&&Math.abs(gap)<1.33){out.jump=true;b.slideTime=0;}
    }
    // Run out of a telegraphed strike, unless the exit is a pit or wall.
    if(s.strikes?.length&&b.skill.lead>.5){
      const storm=s.strikes.find(r=>r.id!==p.id&&(!s.teams||s.players[r.id].team!==p.team)&&
        Math.abs(p.y-r.y)<r.r&&distance(r,p)<r.r+.52);
      if(storm){
        const n=Math.max(.1,distance(storm,p)),x=(p.x-storm.x)/n,z=(p.z-storm.z)/n;
        if(n>.19&&nav.clear(p,x*3,z*3)){dx=x;dz=z;}
        else out.jump=true;
      }
    }
    // Claymores trip on anyone. Bots know where their own side's are and
    // skilled bots spot a rival's armed one, so they walk around them.
    for(const m of s.mines||[]){
      if(m.weapon!=='claymore'||m.fuse!=null||Math.abs(p.y-m.y)>1.5)continue
      const mine=m.id===p.id||s.teams&&s.players[m.id].team===p.team
      if(!mine&&(b.skill.lead<=.5||m.arm>0))continue
      const n=distance(m,p),reach=Sim.stats.claymore.range+1.2
      if(n>=reach)continue
      const k=(reach-n)/reach*3,x=(p.x-m.x)/Math.max(n,.1),z=(p.z-m.z)/Math.max(n,.1)
      dx+=x*k*Math.max(1,hypot(dx,dz));dz+=z*k*Math.max(1,hypot(dx,dz))
    }
    // Stay near the middle of a conveyor. Crossing against its direction
    // works at walking speed if the bot gives up lateral strafing.
    if(s.map===30&&Math.abs(p.z)<8.3&&Math.abs(p.x)>7&&Math.abs(p.x)<13){
      // Aim past the seam, where the belt releases the fighter.
      const end=Math.abs(b.goal.z)>=8?Math.sign(b.goal.z)*9.3:b.goal.z;
      const side=Math.sign(p.x),cross=end-p.z;
      dx=clamp((side*10-p.x)*.64-p.vx*.035,.82);
      dz=Math.abs(cross)>.55?Math.sign(cross):clamp(cross-.68*side);
      out.jump=false;b.slideTime=0;
    }
    const len=Math.max(.5,hypot(dx,dz));
    const cos=Math.cos(out.yaw),sin=Math.sin(out.yaw);
    out.forward=(dx*sin+dz*cos)/len;
    out.strafe=(dx*cos-dz*sin)/len;
    out.slide=b.slideTime>0;
    // Route across the static floor plan. Breach an obstructing panel
    // rather than regenerating every bot's navigation graph on each hit.
    if(s.integrity&&out.forward>.4&&p.ground&&!out.fire){
      const ahead=Arena.at(s.map).props.find(v=>s.integrity[v.slot]&&!v.floor&&Math.abs(p.y-v.y)<1.6&&
        Math.abs(p.x+sin*1.15-v.x)<v.w/2+.8&&Math.abs(p.z+cos*1.15-v.z)<v.d/2+.8);
      if(ahead){
        out.jump=ahead.h<1.6;
        if(!out.jump){out.yaw=Math.atan2(ahead.x-p.x,ahead.z-p.z);out.pitch=-.16;out.alt=false;out.fire=true;}
      }
    }
    // Close open ground, but save a reserve for the next chase.
    out.sprint=out.forward>.8&&!out.slide&&!out.jump&&!out.alt&&!out.fire&&
      (len>4||d>8&&d<Infinity&&b.clear)&&p.stamina>(p.sprinting?.3:.65);
    if(Arena.at(s.map).voidY!=null){
      // Brake before an exposed edge. Leave forced movement to the sim.
      const ux=dx/len,uz=dz/len;
      if(p.ground&&!nav.clear(p,ux*6,uz*6))out.slide=out.jump=out.sprint=false;
      // A blocked route can just be a stair or a prop. Brake only at a
      // real drop, and route around it instead of waiting at the lip.
      const supported=(x,z)=>Arena.boxes.some(v=>v.y+v.h/2<=p.y+.48&&
        Math.abs(x-v.x)<=v.w/2&&Math.abs(z-v.z)<=v.d/2);
      // Momentum and a sideways dash can point somewhere other than the
      // next waypoint. Check the actual takeoff and the likely landing.
      if(!p.ground){
        const t=clamp((p.vy+Math.sqrt(Math.max(0,p.vy*p.vy+64*p.y)))/32,.48);
        if(t>.02&&!supported(p.x+p.vx*t,p.z+p.vz*t)){
          const n=Math.max(1,hypot(p.vx,p.vz));
          out.forward=-(p.vx*sin+p.vz*cos)/n;
          out.strafe=-(p.vx*cos-p.vz*sin)/n;
          out.sprint=out.slide=false;
        }
        return out;
      }
      if(out.jump&&(!supported(p.x+p.vx*.57,p.z+p.vz*.57)||
          !supported(p.x+.28*p.vx+ux*3,p.z+.28*p.vz+uz*3)))out.jump=false;
      if(out.slide){
        const f=out.forward,r=out.strafe;
        const a=out.yaw+(f>=Math.abs(r)?Math.atan2(r,f)*.45:-f>=Math.abs(r)?Math.PI:Math.sign(r)*Math.PI/2);
        const range=f>=Math.abs(r)?p.socks?11:7.5:5.5;
        if(!nav.clear(p,Math.sin(a)*range,Math.cos(a)*range))out.slide=false;
      }
      if(p.weapon==='axe'&&out.alt&&!nav.clear(p,sin*7,cos*7)){
        out.alt=false;out.fire=d<3;
      }
      const drifting=s.map===24&&Math.abs(p.x)<11&&s.cycleTime&&Arena.crosswind(s.cycleTime);
      if(!supported(p.x+ux*1.1+p.vx*.085,p.z+uz*1.1+p.vz*.085+(drifting||0)*.13)){
        b.scan=0;out.sprint=out.jump=out.slide=false;
        const ax=b.goal.x-p.x,az=b.goal.z-p.z,n=Math.max(.5,hypot(ax,az));
        const x=ax/n,z=az/n;
        if(supported(p.x+x,p.z+z)){
          out.forward=.66*(x*sin+z*cos);out.strafe=.66*(x*cos-z*sin);
        }else{
          out.forward=out.strafe=0;
        }
      }
      if(out.fire&&['shotgun','sniper','elephant','rocket','bass','mortar'].includes(Sim.base(p.weapon))&&
          !supported(p.x-sin*2.5,p.z-cos*2.5)){
        if(Sim.stats[p.weapon].ads)out.aim=true;
        if(nav.clear(p,sin*1.3,cos*1.3)){
          out.forward=Math.max(.79,out.forward);
          if(p.vx*sin+p.vz*cos<3&&!p.plug&&d>2.8)out.fire=false;
        }
      }
    }
    return out;
  }
  const timers=['scan','memory','attackTime','strafeTime','patrolTime','evadeTime','slideTime','grabTime','noiseTime','swapTime','escape','regroup','retreat','flankTime','peek'];
  // Grunts share the cost grid, but have no gun, loadout or PvP brain.
  function waypoint(p,target){
    route(p);
    if(Math.abs(p.y-target.y)<.4&&nav.clear(p,target.x-p.x,target.z-p.z))return target;
    nav.flood(p);
    return nav.steer(p,target);
  }
  // The route grid a bot uses on the current map, for tests and tools.
  function navigation(){route();return nav;}
  // Knives throw on release. Keep the button that started the windup held
  // until the blade is drawn, then let go so the throw leaves.
  function hold(p,out){
    const w=p.weapon==='knife'&&p.hp>0&&p.windup;
    if(!w||out.swap)return out;
    const keep=!w.ready;
    return {...out,fire:w.alt?false:keep,alt:w.alt?keep:false};
  }
  function drive(b,s,id,dt=1/60){
    const p=s.players[id],out=hold(p,think(b,s,id,dt)),r=p.relic;
    if(s.phase!=='live'||!p.hp||p.bind||p.stone||p.cuffed)return out;
    if(!r){
      if(Sim.nearRelic(s,p))out.use=true;
      return out;
    }
    const foe=s.players[b.target],hammer=r.type==='godhammer',eyeItem=r.type==='gorgon';
    const seen=foe?.hp&&!foe.stealth&&Sim.visible(eye(p),eye(foe));
    const gap=seen?distance(p,foe):Infinity;
    const useNow=hammer?!r.charged?Sim.openSky(p):gap<13:
      eyeItem?gap<18&&Sim.meetsGaze(p,foe):gap<25;
    if(!r.drawn){
      if(useNow&&!p.relicHeld&&!p.bloom&&!p.swing)out.relic=true;
      return out;
    }
    out.fire=out.alt=out.aim=out.swap=out.use=false;
    if(r.wind||r.delay||r.flash||!r.uses)return out;
    const star=s.eclipses?.find(x=>x.id===id);
    if(star){
      if(gap<25&&distance(foe,star)<1.6)out.alt=true;
      return out;
    }
    if(!useNow){out.relic=!p.relicHeld;return out;}
    if(hammer&&!r.charged){out.alt=true;return out;}
    const turn=b.skill.turn*dt,angle=Math.atan2(foe.x-p.x,foe.z-p.z);
    const pitch=Math.atan2(foe.y+foe.eye*.65-p.y-p.eye,gap);
    aim(out,p,angle,pitch,turn);
    out.fire=!r.held&&Math.abs(wrap(angle-out.yaw))<.16&&Math.abs(pitch-out.pitch)<.15;
    return out;
  }
  return {create,think:drive,waypoint,navigation,get gridCount(){return paths.size;}};
})();
