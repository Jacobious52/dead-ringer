'use strict';
// Playability analysis for arena layouts. Every map ends up as a list of box
// colliders, so each rule reads that list and nothing else: it works on any
// map whichever generator built it. check(map) returns findings, each with
// a rule, a place, the measured value and the limit it missed.
//
// Lives in tests/support so `node --test tests/*.cjs` does not run it.
// tools/mapcheck.cjs prints the findings and tests/playability.cjs holds
// every map to them.

// The fighter, as src/sim.js collides it.
const R=.36,H=1.8,STEP=.47,EPS=1e-5;

// All in metres.
const limits={
  landing:1.2,   // clear floor past the foot and the head of a flight
  lane:.9,       // width of that floor, or the flight's own width if less
  headroom:2.2,  // lowest collider above any tread
  spacing:.5,    // solid wall between two openings
  gap:.75,       // narrowest slot a fighter is offered; below it, close it
  crack:.25,     // slots thinner than this read as closed
  hole:2         // narrowest fall-to-death hole, measured across
};

const top=b=>b.y+b.h/2,bottom=b=>b.y-b.h/2;
const isStep=b=>b.kind==='step'||b.part==='step';
const round=n=>Math.round(n*100)/100;

// Colliders in 4 m buckets. map.whole leaves out breakable cover, which
// comes and goes during a round, but keeps the glass floors to stand on.
function scene(map){
  const boxes=map.whole||map.boxes,cell=4,buckets=new Map();
  const key=(i,j)=>i*4096+j;
  boxes.forEach((b,n)=>{
    for(let i=Math.floor((b.x-b.w/2)/cell);i<=Math.floor((b.x+b.w/2)/cell);i++)
      for(let j=Math.floor((b.z-b.d/2)/cell);j<=Math.floor((b.z+b.d/2)/cell);j++){
        const k=key(i,j);
        if(!buckets.has(k))buckets.set(k,[]);
        buckets.get(k).push(n);
      }
  });
  // Every collider whose bounding square comes within pad of the rectangle.
  function near(x0,x1,z0,z1,pad=0){
    const seen=new Set(),out=[];
    for(let i=Math.floor((x0-pad)/cell);i<=Math.floor((x1+pad)/cell);i++)
      for(let j=Math.floor((z0-pad)/cell);j<=Math.floor((z1+pad)/cell);j++)
        for(const n of buckets.get(key(i,j))||[]){
          if(seen.has(n))continue;
          seen.add(n);
          const b=boxes[n];
          if(b.x+b.w/2>=x0-pad&&b.x-b.w/2<=x1+pad&&b.z+b.d/2>=z0-pad&&b.z-b.d/2<=z1+pad)out.push(b);
        }
    return out;
  }
  // Whether a point lies over a collider. A collider with r is a drum.
  const covers=(b,x,z)=>b.r?Math.hypot(x-b.x,z-b.z)<=b.r:Math.abs(x-b.x)<=b.w/2+EPS&&Math.abs(z-b.z)<=b.d/2+EPS;
  // The same footprint test the simulation uses to place a fighter.
  const touches=(b,x,z)=>{
    if(b.r)return Math.hypot(x-b.x,z-b.z)<b.r+R-EPS;
    return Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w/2),Math.max(0,Math.abs(z-b.z)-b.d/2))<R-EPS;
  };
  // Whether a fighter stands at x, z with feet at y.
  const fits=(x,y,z,h=H)=>Math.abs(x)<=map.extentOr-R+EPS&&Math.abs(z)<=map.extentOr-R+EPS&&
    !near(x,x,z,z,R).some(b=>top(b)>y+EPS&&bottom(b)<y+h-EPS&&touches(b,x,z));
  // The surface under a point: the highest top at or below y, within a step.
  function floor(x,z,y){
    let best=null;
    for(const b of near(x,x,z,z))if(covers(b,x,z)&&top(b)<=y+STEP+EPS&&(best==null||top(b)>best))best=top(b);
    return best;
  }
  // Whether a bare point is inside a collider.
  const inside=(x,y,z)=>near(x,x,z,z).some(b=>covers(b,x,z)&&top(b)>y+EPS&&bottom(b)<y-EPS);
  // Somewhere to stand: floor within a step of y and room for a fighter on it.
  function stand(x,z,y){
    const f=floor(x,z,y);
    return f!=null&&Math.abs(f-y)<=STEP+EPS&&fits(x,f,z)?f:null;
  }
  return {boxes,near,covers,fits,floor,inside,stand};
}

// Group tagged steps into flights. A step leads to the neighbour it touches
// that rises by no more than a fighter can step up.
function flights(map){
  const steps=map.boxes.filter(isStep),sc=scene({boxes:steps,extentOr:Infinity});
  const next=new Map(),fed=new Set();
  for(const a of steps){
    let best=null,score=Infinity;
    for(const b of sc.near(a.x-a.w/2,a.x+a.w/2,a.z-a.d/2,a.z+a.d/2,.05)){
      const rise=top(b)-top(a);
      if(b===a||rise<.01||rise>STEP+EPS||Math.abs(bottom(b)-bottom(a))>STEP&&bottom(b)>top(a)+EPS)continue;
      const ox=(a.w+b.w)/2-Math.abs(a.x-b.x),oz=(a.d+b.d)/2-Math.abs(a.z-b.z);
      if(ox<-.05||oz<-.05||Math.max(ox,oz)<.3)continue;
      // They meet along the axis on which they overlap least.
      const axis=ox<oz?'x':'z',sign=Math.sign(b[axis]-a[axis]);
      if(!sign)continue;
      const s=rise*10-Math.max(ox,oz);
      if(s<score){score=s;best={to:b,axis,sign};}
    }
    if(best){next.set(a,best);fed.add(best.to);}
  }
  const out=[];
  for(const a of steps){
    if(fed.has(a)||!next.has(a))continue;
    const run=[a],dirs=[];
    for(let s=a;next.has(s)&&run.length<400;s=next.get(s).to){dirs.push(next.get(s));run.push(next.get(s).to);}
    if(run.length<3)continue;
    const first=dirs[0],last=dirs[dirs.length-1];
    out.push({steps:run,foot:run[0],head:run[run.length-1],
      up:{axis:first.axis,sign:first.sign},arrive:{axis:last.axis,sign:last.sign},
      rise:round(top(run[run.length-1])-bottom(run[0]))});
  }
  return out;
}

// How far a fighter can walk straight off the edge of a step: the depth of
// clear floor starting at the edge, over the best band of the step's width
// that is at least a lane wide.
function runway(sc,step,axis,sign,y,lim){
  const other=axis==='x'?'z':'x',wide=axis==='x'?step.d:step.w,deep=axis==='x'?step.w:step.d;
  const half=Math.max(0,wide/2-R),lanes=Math.max(1,Math.ceil(2*half/.2)+1),want=lim.landing;
  const edge=step[axis]+sign*deep/2,reach=[];
  for(let l=0;l<lanes;l++){
    const off=lanes===1?0:-half+2*half*l/(lanes-1);
    let level=y,far=0;
    for(let d=R;d<=want+R+EPS;d+=.12){
      const p={[axis]:edge+sign*d,[other]:step[other]+off};
      const f=sc.stand(p.x,p.z,level);
      if(f==null)break;
      level=f;far=d-R+.12;
    }
    reach.push(Math.min(want,far));
  }
  // Lane centres this far apart leave a band a lane wide.
  const span=Math.max(0,Math.min(wide,lim.lane)-2*R),gap=lanes>1?2*half/(lanes-1):0;
  const need=gap?Math.min(lanes,Math.ceil(span/gap-EPS)+1):1;
  let best=0;
  for(let l=0;l+need<=lanes;l++)best=Math.max(best,Math.min(...reach.slice(l,l+need)));
  return best;
}

// The top two steps as one piece. A fighter leaves a flight sideways from
// either of them, since the lower is still within a step of the landing.
const joined=(a,b)=>{
  const x0=Math.min(a.x-a.w/2,b.x-b.w/2),x1=Math.max(a.x+a.w/2,b.x+b.w/2);
  const z0=Math.min(a.z-a.d/2,b.z-b.d/2),z1=Math.max(a.z+a.d/2,b.z+b.d/2);
  return {x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0};
};
function stairRules(map,sc,lim,out){
  for(const f of flights(map)){
    const {foot,head,up,arrive}=f,n=f.steps.length;
    const where=s=>({x:round(s.x),y:round(top(s)),z:round(s.z)});
    // Foot: floor to step up from, straight out or from either side when
    // the flight starts against a wall or off the side of a gallery.
    const fa=up.axis,fo=fa==='x'?'z':'x',low=joined(foot,f.steps[1]);
    let clear=-1,drop=null;
    for(const [piece,axis,sign] of [[foot,fa,-up.sign],[low,fo,1],[low,fo,-1]]){
      const other=axis==='x'?'z':'x',deep=axis==='x'?piece.w:piece.d;
      const p={[axis]:piece[axis]+sign*(deep/2+R),[other]:foot[other]};
      const ground=sc.floor(p.x,p.z,top(foot)-STEP);
      if(ground==null)continue;
      if(top(foot)-ground>STEP+EPS){drop=Math.min(drop??Infinity,top(foot)-ground);continue;}
      clear=Math.max(clear,runway(sc,piece,axis,sign,ground,lim));
    }
    if(clear<0)out.push({rule:'stair-foot',...where(foot),measured:drop==null?null:round(drop),limit:STEP,
      note:drop==null?'no floor at the foot of the flight':'first step is too high to walk onto'});
    else if(clear<lim.landing-.05)out.push({rule:'stair-foot',...where(foot),measured:round(clear),limit:lim.landing,
      note:'blocked or unsupported floor at the foot of the flight'});
    // Head: straight on, or off either side for a flight that hugs a wall.
    const ha=arrive.axis,side=ha==='x'?'z':'x',y=top(head),high=joined(head,f.steps[n-2]);
    const best=Math.max(runway(sc,head,ha,arrive.sign,y,lim),
      runway(sc,high,side,1,y,lim),runway(sc,high,side,-1,y,lim));
    if(best<lim.landing-.05)out.push({rule:'stair-head',...where(head),measured:round(best),limit:lim.landing,
      note:'no clear landing ahead of or beside the top step'});
    // Headroom over every tread.
    let room=Infinity,at=null;
    for(const s of f.steps)for(const b of sc.near(s.x-s.w/2,s.x+s.w/2,s.z-s.d/2,s.z+s.d/2)){
      // Anything within a step up is the next thing to stand on, not a ceiling.
      if(b===s||bottom(b)<top(s)-EPS||top(b)-top(s)<=STEP+EPS)continue;
      const ox=(s.w+b.w)/2-Math.abs(s.x-b.x),oz=(s.d+b.d)/2-Math.abs(s.z-b.z);
      if(Math.min(ox,oz)<.2)continue;
      if(b.r&&Math.hypot(Math.max(0,Math.abs(s.x-b.x)-s.w/2),Math.max(0,Math.abs(s.z-b.z)-s.d/2))>b.r-.2)continue;
      if(bottom(b)-top(s)<room){room=bottom(b)-top(s);at=s;}
    }
    if(room<lim.headroom-EPS)out.push({rule:'stair-headroom',...where(at),measured:round(room),limit:lim.headroom,
      note:room<H?'a standing fighter does not fit on this tread':'low ceiling over the flight'});
  }
}

// Openings come from the shared kit: a lintel over a door or window, or a
// shutter. Two on one wall, or either side of a corner, need wall between.
function openings(map){
  return map.boxes.filter(b=>b.kind==='kit'&&(b.part==='lintel'||b.part==='shutter')&&b.side).map(b=>{
    const sill=map.boxes.some(s=>s.part==='sill'&&s.side===b.side&&Math.abs(s.x-b.x)<.01&&Math.abs(s.z-b.z)<.01&&top(s)<bottom(b));
    return {box:b,type:b.part==='shutter'?'shutter':sill?'window':'door',along:b.side==='n'||b.side==='s'?'x':'z'};
  });
}
function openingRules(map,sc,lim,out){
  const list=openings(map);
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const a=list[i],b=list[j],p=a.box,q=b.box;
    if(Math.abs(bottom(p)-bottom(q))>1.6)continue;
    const dx=Math.abs(p.x-q.x)-(p.w+q.w)/2,dz=Math.abs(p.z-q.z)-(p.d+q.d)/2;
    // Two parallel walls facing each other are separate rooms, not one wall.
    if(a.along===b.along&&(a.along==='x'?dz:dx)>-.05)continue;
    const apart=Math.hypot(Math.max(0,dx),Math.max(0,dz));
    if(apart<lim.spacing-EPS)out.push({rule:'opening-spacing',x:round((p.x+q.x)/2),y:round(bottom(p)),z:round((p.z+q.z)/2),
      measured:round(apart),limit:lim.spacing,note:a.type+' and '+b.type+(a.along===b.along?' on one wall':' round a corner')});
  }
}

// A slot between two colliders that both stop a fighter, open enough to
// look like a way through but too narrow to take. Closed slots are fine.
function gapRules(map,sc,lim,out){
  const boxes=sc.boxes;
  const seen=new Set();
  for(const a of boxes){
    for(const b of sc.near(a.x-a.w/2,a.x+a.w/2,a.z-a.d/2,a.z+a.d/2,lim.gap)){
      if(a===b)continue;
      for(const axis of ['x','z']){
        const other=axis==='x'?'z':'x',wide=axis==='x'?'w':'d',long=axis==='x'?'d':'w';
        if(b[axis]<=a[axis])continue;
        let lo=a[axis]+a[wide]/2,hi=b[axis]-b[wide]/2,gap=hi-lo,pinch=null;
        if(a.r&&b.r){
          // Two drums are apart by their curved faces, not their bounding
          // squares, and pinch on the line between their centres.
          const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
          if(Math.abs(axis==='x'?dx:dz)<Math.abs(axis==='x'?dz:dx))continue;
          gap=len-a.r-b.r;
          const t=(a.r+gap/2)/len;
          lo=hi=a[axis]+(b[axis]-a[axis])*t;pinch=a[other]+(b[other]-a[other])*t;
        }
        if(gap<lim.crack-.005||gap>=lim.gap-.005)continue;
        const s0=Math.max(a[other]-a[long]/2,b[other]-b[long]/2),s1=Math.min(a[other]+a[long]/2,b[other]+b[long]/2);
        // Drums pinch at a point; boxes need a face in common.
        if(s1-s0<(a.r||b.r?-.5:.02))continue;
        const mid=(lo+hi)/2,centre=pinch??(a.r?a[other]:b.r?b[other]:(s0+s1)/2);
        const y0=Math.max(bottom(a),bottom(b)),y1=Math.min(top(a),top(b));
        if(y1-y0<.3)continue;
        const at=t=>axis==='x'?{x:mid,z:t}:{x:t,z:mid};
        // Each floor under the slot is a level a fighter might try it from.
        const c=at(centre),levels=new Set();
        for(const f of sc.near(c.x,c.x,c.z,c.z))if(sc.covers(f,c.x,c.z)&&top(f)<y1-STEP)levels.add(round(top(f)));
        for(const level of levels){
          if(![a,b].every(k=>top(k)>level+STEP+EPS&&bottom(k)<level+H-EPS))continue;
          if(sc.inside(c.x,level+.6,c.z)||sc.inside(c.x,level+1.1,c.z))continue;
          // Walk outward along the slot to each mouth and look for standing
          // room there, on the line of the slot or just to either side of it.
          let mouths=0;
          for(const dir of [-1,1]){
            scan:for(let d=(dir<0?centre-s0:s1-centre)+R+.05,n=0;n<4;n++,d+=.3){
              const m=at(centre+dir*d);
              if(sc.inside(m.x,level+.9,m.z))break;
              for(const off of [0,-.25,.25,-.5,.5]){
                const p={...m,[axis]:mid+off};
                if(sc.stand(p.x,p.z,level)!=null){mouths++;break scan;}
              }
            }
          }
          if(!mouths)continue;
          const k=[axis,round(mid),round(centre),level].join();
          if(seen.has(k))continue;
          seen.add(k);
          out.push({rule:'gap',x:round(c.x),y:level,z:round(c.z),measured:round(gap),limit:lim.gap,
            note:(mouths>1?'slot open at both ends':'slot open at one end')+' between '+label(a)+' and '+label(b)+(gap<2*R?', too narrow for a fighter':', a tight squeeze')});
        }
      }
    }
  }
}
const label=b=>b.part||b.kind||'box';

// On a void map anything not over a collider is a drop. Each separate hole
// has to be wide enough to read as one, and to fall into cleanly.
function holeRules(map,sc,lim,out){
  if(map.voidY==null)return;
  const E=map.extentOr,cell=.25,N=Math.round(2*E/cell);
  const open=new Uint8Array(N*N),at=i=>-E+(i+.5)*cell;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const x=at(i),z=at(j);
    open[j*N+i]=sc.near(x,x,z,z).some(b=>sc.covers(b,x,z))?0:1;
  }
  // The side of the largest open square with its far corner on each cell.
  const dist=new Int32Array(N*N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const k=j*N+i;
    if(open[k])dist[k]=i&&j?1+Math.min(dist[k-1],dist[k-N],dist[k-N-1]):1;
  }
  const label=new Int32Array(N*N),stack=[];
  let id=0;
  for(let k=0;k<N*N;k++){
    if(!open[k]||label[k])continue;
    id++;stack.push(k);label[k]=id;
    let area=0,deep=0,spot=k;
    while(stack.length){
      const c=stack.pop(),i=c%N,j=(c-i)/N;
      area++;
      if(dist[c]>deep){deep=dist[c];spot=c;}
      for(const [a,b] of [[i-1,j],[i+1,j],[i,j-1],[i,j+1]]){
        if(a<0||b<0||a>=N||b>=N)continue;
        const n=b*N+a;
        if(open[n]&&!label[n]){label[n]=id;stack.push(n);}
      }
    }
    // The largest square that fits inside the hole.
    const across=deep*cell;
    if(across<lim.hole-EPS)out.push({rule:'hole',x:round(at(spot%N)),y:0,z:round(at((spot-spot%N)/N)),
      measured:round(across),limit:lim.hole,note:'drop of '+round(area*cell*cell)+' m² is '+(across<2*R?'too narrow to fall through':'too small to read')});
  }
}

const rules={stairs:stairRules,openings:openingRules,gaps:gapRules,holes:holeRules};

// Fold findings of one rule that sit together into one, keeping the worst.
function cluster(list,reach=1.5){
  const out=[];
  for(const f of list){
    const near=out.find(g=>g.rule===f.rule&&Math.abs(g.y-f.y)<1&&Math.hypot(g.x-f.x,g.z-f.z)<reach);
    if(!near){out.push({...f,count:1});continue;}
    near.count++;
    if((f.measured??-1)<(near.measured??-1))Object.assign(near,f,{count:near.count});
  }
  return out;
}

function check(map,options={}){
  const lim={...limits,...options.limits},only=options.rules||Object.keys(rules);
  const world={...map,extentOr:map.extent||18},sc=scene(world),out=[];
  for(const name of only)rules[name](world,sc,lim,out);
  const kept=cluster(out);
  kept.sort((a,b)=>a.rule.localeCompare(b.rule)||a.x-b.x||a.z-b.z);
  return kept;
}

// A top-down plan with every finding marked, for a designer to read.
function plan(map,findings){
  const E=(map.extent||18)+2,S=16,px=v=>round((v+E)*S),size=2*E*S;
  const hues={'stair-foot':'#ff5a4e','stair-head':'#ff9d2e','stair-headroom':'#e14bd0','opening-spacing':'#35c7ff',gap:'#ffe14a',hole:'#7cff6b'};
  const boxes=[...map.boxes].sort((a,b)=>top(a)-top(b));
  const peak=Math.max(4,...boxes.map(top).filter(t=>t<12));
  const parts=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size+360} ${size}" font-family="monospace" font-size="12">`,
    `<rect width="${size+360}" height="${size}" fill="#11141a"/>`,
    `<rect width="${size}" height="${size}" fill="${map.voidY!=null?'#000':'#1b2029'}"/>`,
    `<clipPath id="map"><rect width="${size}" height="${size}"/></clipPath>`,'<g clip-path="url(#map)">'];
  for(const b of boxes){
    // Ceilings and canopies would hide the floor plan under them.
    if(bottom(b)>3.4&&!isStep(b)&&b.part!=='roof'&&b.part!=='deck')continue;
    const t=Math.max(0,Math.min(1,top(b)/peak)),g=Math.round(50+t*130);
    const fill=isStep(b)?`rgb(${g-20},${g+10},${g+60})`:top(b)<=.05?'#262c37':`rgb(${g},${g},${g+8})`;
    const alpha=b.part==='roof'||b.part==='deck'||b.sieve?.35:1;
    parts.push(b.r?`<circle cx="${px(b.x)}" cy="${px(-b.z)}" r="${round(b.r*S)}" fill="${fill}" fill-opacity="${alpha}"/>`:
      `<rect x="${px(b.x-b.w/2)}" y="${px(-b.z-b.d/2)}" width="${round(b.w*S)}" height="${round(b.d*S)}" fill="${fill}" fill-opacity="${alpha}" stroke="#0008" stroke-width=".5"/>`);
  }
  for(const s of map.spawns||[])parts.push(`<circle cx="${px(s.x)}" cy="${px(-s.z)}" r="5" fill="none" stroke="#fff" stroke-width="1.5"/>`);
  findings.forEach((f,i)=>{
    const c=hues[f.rule]||'#fff';
    parts.push(`<circle cx="${px(f.x)}" cy="${px(-f.z)}" r="11" fill="${c}" fill-opacity=".25" stroke="${c}" stroke-width="2"/>`,
      `<text x="${px(f.x)}" y="${px(-f.z)+4}" text-anchor="middle" fill="#fff" font-weight="bold">${i+1}</text>`);
  });
  parts.push('</g>',`<text x="${size+12}" y="22" fill="#fff" font-size="15">${map.name} · ${findings.length} findings</text>`,
    `<text x="${size+12}" y="40" fill="#8a93a3">north (+z) is up · rings are spawns</text>`);
  findings.slice(0,Math.floor((size-60)/15)).forEach((f,i)=>parts.push(
    `<text x="${size+12}" y="${62+i*15}" fill="${hues[f.rule]||'#fff'}">${i+1} ${f.rule} ${f.measured??'-'}/${f.limit} @${f.x},${f.z} y${f.y}</text>`));
  parts.push('</svg>');
  return parts.join('\n');
}

// Findings already on record for a map: the backlog, and the ones a
// designer has kept on purpose with a reason. split() sorts a fresh run
// into new findings, known ones, and records that no longer occur.
const same=(k,f)=>k.rule===f.rule&&Math.abs((k.y??f.y)-f.y)<1&&Math.hypot(k.x-f.x,k.z-f.z)<.5;
function split(findings,known=[]){
  const used=new Set(),fresh=[],old=[];
  for(const f of findings){
    const i=known.findIndex((k,n)=>!used.has(n)&&same(k,f));
    if(i<0)fresh.push(f);
    else{used.add(i);old.push({...f,why:known[i].why});}
  }
  return {fresh,known:old,stale:known.filter((k,n)=>!used.has(n))};
}

module.exports={check,split,plan,flights,openings,limits,rules:Object.keys(rules),fighter:{R,H,STEP}};
