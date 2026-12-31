// Bell Foundry. Layout in metres; colliders use centre and full extent.
// This module is also loaded by the server. Meshes are generated on the client only.
const Arena = (() => {
  const boxes = [], spawns = [], pickups = [], lights = [];
  const solid = (x,y,z,w,h,d,kind) => boxes.push(kind?{x,y,z,w,h,d,kind}:{x,y,z,w,h,d});
  const pickup = (type,x,y,z) => pickups.push({type,x,y,z});
  // The compass side facing each side, for mirrored layouts.
  const reverse = {n:'s',s:'n',e:'w',w:'e'};
  const bell = {x:0,y:4.9,z:0};
  const sides = [-1,1];
  const corners = [[-1,-1],[1,1],[1,-1],[-1,1]];
  solid(0,-.5,0,36,1,36);
  for (const [a,b] of corners) {
    spawns.push({x:a*13,y:0,z:b*15,yaw:Math.atan2(-a*1.56,-b)});
    pickup('pistol',a*10.48,0,b*13.38);
    solid(a*9.55,1.075,b*8.55,2.6,2.15,4.4); // Break diagonal spawn fire
    for (let j=1; j<=12; j++) {
      solid(16*a,j*.125,(16.25-.5*j)*b,4,j*.25,.5,'step');
    }
    lights.push({x:a*6.9,y:1.95,z:b*16.55,r:7.5});
  }
  for (const s of sides) {
    solid(s*18.5,5,0,1,10,38);
    solid(0,5,s*18.5,36,10,1);
    solid(s*16,1.5,0,4,3,20);
    solid(s*12.8,1.1,0,2.4,2.2,3.6);
    solid(0,1.65,s*15.8,3.6,3.3,4.4);
    solid(-s*4.05,.73,s*5.9,4.1,1.46,1.65);
    solid(s*4.4,.73,s*5.9,1.65,1.46,4.1);
    pickup('shotgun',s*12.4,0,-s*5.25);
    pickup('gravity',s*16,3,s*.5);
    pickup('sword',s*4.3,0,-s*10.9);
    pickup('rocket',-s*3.0,0,s*2.95);
    lights.push({x:s*16.8,y:4.6,z:0,r:5.8});
  }

  lights.push({x:0,y:1.96,z:0,r:4.27}, {x:0,y:4.73,z:-3.31,r:3.42});

  const maps=[{name:'Bell Foundry',bell:true,boxes,spawns,pickups,lights,hazards:[]}];
  // Only the numbered arenas belong to versus, its shuffle pools and links.
  // A campaign uses named stages, with the same collision and scenery code.
  const course=typeof createHordeMaps==='function'?createHordeMaps(castBell):{};
  const at=id=>Number.isInteger(id)?maps[id]:typeof id==='string'&&Object.hasOwn(course,id)?course[id]:undefined;
  let index=0;
  let activeBoxes=boxes,mask=-2;
  function select(n,integrity){
    const prior=index;
    index=at(n)?n:0;
    const world=at(index);
    const bits=integrity?integrity.reduce((k,h,i)=>h?k|(1<<i):k,0):0;
    // Without hit points nothing breaks: the glass floors are always in.
    const key=integrity?bits:-1;
    if(prior!==index||key!==mask){
      mask=key;
      activeBoxes=integrity?world.boxes.concat(world.props.filter(b=>integrity[b.slot])):world.whole;
    }
    return world;
  }

  const expressTrack=31.75, expressMouth=20, expressDark=24, expressHalfLength=2.52;
  // Last Train. A station hall cut into the rock, two parallel side routes,
  // and a north and south service loop behind the end of each track.
  function metro(){
    const E=36, map={name:'Last Train',extent:E,ceiling:11,boxes:[],pickups:[],spawns:[],lights:[],hazards:[],
      preview:{x:-8.3,y:3.02,z:-19.8,yaw:.343,pitch:-.049},draw};
    const {PI,sin,cos,abs}=Math, pair=[-1,1];
    function solid(x,z,w,d,y,h,kind='wall'){map.boxes.push({x,z,w,d,y,h,kind})}
    const pad=(type,x,z,y=0)=>map.pickups.push({type,x,z,y});
    const light=(x,z,y,r)=>map.lights.push({x,z,y,r});
    // Sparse architectural plan. Rectangles cut rooms and offset passageways
    // out of the continuous masonry, with a separate headroom per space.
    const plan=[
      [-11,-23,11,23,10.8],
      [-30,-14,-16,12,7.2],   // ticket concourse
      [-19,-11,-10,-6,4.6],[-19,6,-10,10,4.6],[-25,-1,-10,3,6.6],
      [16,-16,27,15,6.6],     // maintenance spine
      [10,-12,17,-8,4.2],[10,7,17,12,4.2],[10,-2,22,2,6.6],
      [25,-9,32,5,5.5],[29,2,34,20,4.2],[23,17,32,21,4.2],
      [-34,-7,-28,-2,4.2],[-35,-5,-31,17,4.2],[-33,13,-24,18,4.2]
    ];
    for(const s of pair){
      const cut=(a,b,c,d,h=4.2)=>plan.push([a,s<0?-d:b,c,s<0?-b:d,h]);
      cut(-34,23,-17,29,5.2);cut(17,23,34,29,5.2);
      cut(-26,10,-20,24);cut(19,14,25,24);
      cut(-21,17,-10,21);cut(9,17,20,21);
      cut(-20,28,-15,33);cut(15,28,20,33);
      cut(-18,29,18,34);cut(-3,21,3,31,4.8);
      cut(-8,26,8,34,6.3);
      // Let the express travel behind each portal before it leaves view.
      cut(-28,30,-expressMouth,33,2.65);
      cut(expressMouth,30,28,33,2.65);
    }
    // Merge equal rows into slabs. The same plan drives walls, floors,
    // ceiling height, light fixtures and collision.
    let prior=new Map()
    for(let z=-E;z<E;z++){
      const row=Array(2*E).fill(0)
      for(const [a,b,c,d,h] of plan)if(z>=b&&z<d)for(let x=a;x<c;x++)row[x+E]=Math.max(row[x+E],h);
      const next=new Map()
      for(let i=0;i<row.length;){
        let j=i+1;
        while(j<row.length&&row[j]===row[i])j++;
        const key=[i,j,row[i]].join(), span=prior.get(key)||{x:(i+j)/2-E,w:j-i,start:z,h:row[i]};
        next.set(key,span);i=j;
      }
      for(const [key,r] of prior)if(!next.has(key))slab(r,z)
      prior=next
    }
    for(const r of prior.values())slab(r,E)
    function slab({x,w,start,h},end){
      const z=(start+end)/2,d=end-start;
      if(!h){solid(x,z,w,d,5.5,11);return}
      solid(x,z,w,d,-.5,1,'floor');
      solid(x,z,w,d,(11+h)/2,11-h,'canopy')
    }
    // First weapon is tucked behind a dogleg at each exit.
    for(const [a,b] of [[-1,-1],[1,1],[-1,1],[1,-1]]){
      map.spawns.push({x:31*a,z:b*26,y:0,yaw:-a*PI/2});
      pad('pistol',a*28.2,b*26)
    }
    solid(0,0,4.6,28,3.35,.5,'bridge');
    for(const a of pair){
      solid(0,a*13.8,4.56,.4,1.55,3.1,'cab');
      for(const [z,d] of [[4.5,6],[12.3,2.6]])for(const b of pair)
        solid(2.13*a,z*b,.34,d,1.55,3.1,'car');
      solid(5.9*a,0,7.2,4,3.35,.5,'bridge');
      // Two posts carry each bridge end, leaving the side door open beneath it.
      for(const b of pair)solid(9.5*a,1.7*b,.6,.6,1.55,3.1,'pillar');
      // Lockers close the slots between the stair flanks and the hall wall.
      for(const [z,d] of a<0?[[4,4],[-3.7,4.6]]:[[4.5,5],[-5,6]])solid(10.175*a,z,1.65,d,2.1,4.2,'locker');
      for(const b of pair){
        for(let i=0;i<12;i++)solid(a*7.6,b*(2.25+.5*i),3.5,.5,.15*(12-i),.3*(12-i),'step')
        solid(7.6*a,b*14.6,1.3,1.3,5.4,10.8,'pillar')
        pad('shotgun',a*7.6,b*10.8)
      }
      pad('rocket',0,a*10,3.6)
      pad('gravity',a*6,0,3.6)
      pad('sword',0,a*4.7)
      pad('gravity',0,a*30)
      pad('shotgun',a*13,a*31)
      light(0,17*a,4,12)
      light(7*a,0,7.3,10)
      light(0,29*a,4.5,9)
      light(-22,7*a,4,9)
      light(20,9*a,4.1,10)
      light(0,7*a,2.5,5)
      for(const b of pair)solid(a*(expressDark+.5),b*31.5,1,3,1.325,2.65,'tunnelShadow');
    }
    // The western concourse has a two-sided ticket office and fare gates.
    solid(-23,0,5.5,5,2.6,5.2,'office')
    for(const z of [-8,8])for(const x of [-26.5,-23,-19.5])solid(x,z,.53,2.5,.57,1.14,'gate')
    // Industrial service area: wrap the turbine room or take its side door.
    solid(24,-3.5,5,7,3.3,6.6,'plant')
    solid(21,8.5,3.5,5,2.35,4.7,'plant')
    pad('rocket',-33,8);pad('sword',-28,0);pad('rocket',31,12);pad('sword',28,1);
    // Grate catwalks carry the elevated crossing on through both side doors,
    // over the ground route, and stair down into ticketing and maintenance.
    const K=kit(map,{wall:'#748892',trim:'#60798a',dark:'#263446',glow:'#46ffe1',floor:'#445563',mat:2,pipe:'#672741'})
    K.catwalk(15.25,0,11.5,3.2,3.6,'ns',false)
    K.stairs(20,-7.6,'n',12,2)
    K.catwalk(-14.25,.5,9.5,3,3.6,'ns',false)
    K.stairs(-17,-7,'n',12,2)
    for(const [x,z] of [[20.8,1.4],[14,-1.4],[14,1.4],[-18.8,1.85]])
      K.put('post',x,z,.26,.26,0,3.45,{r:.13})
    // Turbine feed pipes in the maintenance spine: the low run spans it wall
    // to wall, so the way through is to duck under it.
    K.pipe(21.5,-13,11,'x',1.8)
    K.pipe(26.6,-13.5,5,'z',.35)
    const ink='#132032',dark='#263446',steel='#60798a',silver='#acc5c2',bone='#fff0c1',
      teal='#46ffe1',gold='#ffb333',red='#f34937',ice='#acfcff',plum='#672741';
    function draw(g){
      const B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g);
      for(const {x,y,z,w,h,d,kind} of map.boxes){
        const top=y+h/2,bottom=y-h/2
        if(kind==='wall'){
          B(x,y,z,w,h,d,'#748892',1)
          B(x,.32,z,w+.032,.64,d+.032,dark,2)
          B(x,2.68,z,w+.076,.34,d+.076,ink,2)
          B(x,2.71,z,w+.087,.141,d+.087,teal,4)
        }else if(kind==='floor')B(x,y,z,w,h,d,'#445563',9)
        else if(kind==='canopy'){
          B(x,y,z,w,h,d,ink,2)
          if(bottom>=3&&bottom<10&&w>=3&&d>=2){
            const n=Math.max(1,Math.round(d/6))
            for(let j=0;j<n;j++){
              const p=z-d*.5+(j+.5)*d/n
              B(x,bottom-.08,p,Math.min(6,w-1),.16,.6,steel,2)
              B(x,bottom-.17,p,Math.min(5.7,w-1.3),.045,.26,x>10?gold:ice,4)
            }
          }
        }else if(kind==='tunnelShadow')B(x,y,z,w,h,d,'#070c15',0)
        else if(kind==='bridge'){
          B(x,y,z,w,h,d,steel,2)
          for(const a of pair){
            if(x)B(x,top+.018,a*1.81,w-.24,.036,.16,gold,4)
            else B(2.03*a,top+.016,0,.113,.032,27.4,ice,4)
          }
        }else if(kind==='step'){
          B(x,y,z,w,h,d,dark,2)
          B(x,top+.018,z+Math.sign(z)*.14,w-.035,.036,.071,gold,4)
        }else if(kind==='pillar'){
          B(x,y,z,w,h,d,ink,2)
          B(x,1.2,z,w+.073,2.4,d+.073,steel,9)
          B(x,2.56,z,w+.13,.25,d+.13,gold,4)
          if(h>9)B(x,6.93,z,w+.1,7.86,d+.1,silver,2)
        }else if(kind==='locker'){
          B(x,y,z,w,h,d,dark,2)
          B(x,top-.1,z,w+.06,.12,d+.06,steel,2)
          const face=x-Math.sign(x)*(w/2+.012),n=Math.round(d/1.1)
          for(let i=0;i<n;i++){
            const p=z-d/2+(i+.5)*d/n
            B(face,1.55,p,.03,2.7,d/n-.14,steel,9)
            B(face-Math.sign(x)*.014,2.5,p,.02,.3,d/n-.4,ink,2)
            B(face-Math.sign(x)*.018,1.5,p+d/n*.3,.02,.26,.06,gold,4)
          }
        }else if(kind==='gate'){
          B(x,y,z,w,h,d,steel,2)
          B(x,1.16,z,w+.03,.09,d+.02,ink,2)
          B(x,1.226,z,w-.08,.052,.71,teal,4)
          C(x,1.29,z,.088,.088,.096,7,ink,2)
        }else if(kind==='plant'){
          B(x,y-.02,z,w,h-.04,d,plum,2)
          for(const a of pair)g.group([x,0,z+a*d/2],a<0?PI:0,0,0,1,()=>{
            C(0,2.1,.023,1.56,1.56,.14,16,steel,2,PI/2)
            C(0,2.1,.114,1.37,1.37,.072,16,ink,0,PI/2)
            for(let i=0;i<9;i++){
              const t=i*PI/4.5;
              B(.82*sin(t),2.1+.82*cos(t),.165,.43,.87,.04,silver,2,0,-t+.24)
            }
            C(0,2.1,.19,.46,.4,.116,12,gold,4,PI/2)
          })
        }else if(kind==='office'){
          B(x,y,z,w,h,d,ink,2)
          B(x,.58,z,w+.11,1.16,d+.11,steel,9)
          B(x,2.79,z,w+.12,.52,d+.12,teal,4)
          for(const a of pair)for(const b of pair){
            B(x+a*2.74,1.79,z+b*1.6,.126,1.21,.11,silver,2)
            B(x+a*1.62,1.79,z+b*2.48,.1,1.21,.18,silver,2)
          }
        }else if(kind==='car'){
          B(x,y,z,w,h,d,'#198589',2)
          B(x,.44,z,w+.048,.79,d+.035,dark,2)
          B(x,1.03,z,w+.084,.2,d+.055,gold,4)
          B(x,2.83,z,w+.09,.28,d+.019,silver,2)
          const n=d>4?3:1
          for(let i=0;i<n;i++){
            const p=z+(i+.5)*d/n-d*.5
            B(x,1.94,p,w+.076,1.22,d/n-.182,silver,2)
            B(x,1.94,p,w+.12,1.08,d/n-.31,ink,2)
            B(x,2.34,p,w+.135,.068,d/n-.41,ice,4)
            B(x,1.94,p,w+.15,1.07,.055,dark,2)
          }
        }else if(kind==='cab'){
          g.group([0,0,Math.sign(z)*14],z<0?PI:0,0,0,1,()=>{
            B(0,1.55,-.2,w,h,d,'#20868b',2)
            B(0,.43,.032,4.58,.83,.14,dark,2)
            B(0,1.97,.058,4.18,1.82,.14,ink,2)
            B(0,2.69,.143,3.78,.24,.045,gold,4)
            B(0,1.86,.147,.123,1.31,.085,steel,2)
            for(const a of pair){
              B(a*1.04,1.82,.139,1.83,1.21,.041,'#264354',2)
              B(a*.984,2.18,.17,1.7,.09,.032,ice,4)
              C(a*1.63,.73,.162,.32,.27,.23,10,ink,2,PI/2)
              C(a*1.63,.73,.287,.209,.21,.045,10,bone,4,PI/2)
              C(a*1.1,.73,.12,.12,.12,.2,9,red,4,PI/2)
            }
            B(0,.28,.25,1.22,.33,.37,ink,2)
          })
        }
      }
      // Steel portal frames, signals and rails continue into the dark throat.
      for(const a of pair)for(const b of pair){
        const x=a*expressMouth,z=b*31.5
        B(x,2.58,z,.34,.14,3,steel,2)
        B(x-a*.18,2.56,z,.045,.066,2.6,gold,4)
        for(const side of pair){
          B(x,1.32,z+side*1.46,.34,2.64,.08,steel,2)
          B(x-a*.21,2.17,z+side*1.38,.075,.22,.14,ink,2)
          B(x-a*.25,2.17,z+side*1.38,.025,.11,.09,red,4)
          B(a*(expressMouth+expressDark)/2,.018,b*expressTrack+side*.72,
            expressDark-expressMouth,.036,.1,dark,2)
        }
      }
      // A vaulted platform with iron ribs and uninterrupted trolley wires.
      for(let j=-4;j<=4;j++){
        const z=5*j
        B(0,10.44,z,22,.5,.23,steel,2)
        for(const a of pair){
          L([10.85*a,6.7,z],[6.6*a,10.26,z],.38,.4,steel,2)
          L([10.78*a,6.4,z],[6.52*a,9.96,z],.072,.1,ice,4)
          B(5.4*a,10.04,z,3.93,.21,.53,bone,4)
        }
      }
      for(const a of pair){
        B(a*1.1,9.02,0,.043,.048,46,dark,2)
        B(a*2.84,.012,0,.36,.024,45.95,gold,4)
        B(a*3.16,.006,0,.093,.012,45.95,ink,2)
        B(a*1.26,.018,0,.14,.036,45.95,steel,2)
        B(a*10.8,5.9,0,.22,.38,45.98,red,2)
        for(const b of pair){
          for(let j=0;j<8;j++)B(a*.59,.011,b*(14.9+j),1.18,.022,.29,ink,2)
          // Backlit station circles and inset destination-map diagrams.
          const z=b*16
          C(a*10.89,3.95,z,1,1,.095,20,red,4,0,PI/2)
          C(a*10.815,3.95,z,.68,.68,.09,20,bone,4,0,PI/2)
          B(a*10.748,3.95,z,.1,.45,2.93,ink,2)
          for(let i=-2;i<=2;i++)B(a*10.676,3.95,z+i*.33,.053,.212,.19,ice,4)
          // The doorway spacing differs on each side of the station.
          const wall=map.boxes.find(w=>w.kind==='wall'&&a*w.x-w.w/2===11&&abs(w.z-b*5)<w.d/2)
          if(wall){
            const width=wall.d-.4
            B(a*10.94,1.59,wall.z,.12,1.82,width,ink,2)
            for(let i=0;i<3;i++){
              const y=1.34+i*.26
              B(a*10.88,y,wall.z,.035,.058,width-.42,[red,gold,teal][i],4)
              for(let j=-2;j<=2;j++)C(a*10.862,y,wall.z+j*width*.18,.088,.088,.04,8,bone,4,0,PI/2)
            }
          }
        }
        // Face clocks both ways along the elevated transfer bridge.
        g.group([0,6.97,a*2.4],a>0?0:PI,0,0,1,()=>{
          B(0,1.94,0,.115,3.5,.13,steel,2)
          C(0,0,0,1.13,1.13,.37,20,dark,2,PI/2)
          C(0,0,.218,1,1,.082,20,bone,4,PI/2)
          for(let i=0;i<12;i++){
            const t=i*PI/6
            B(.83*sin(t),.83*cos(t),.283,.069,.19,.041,ink,2,0,-t)
          }
          B(-.23,.23,.33,.081,.65,.049,ink,2,0,.79)
          B(.16,.27,.37,.063,.71,.047,red,2,0,-.53)
        })
      }
      for(const z of [-9,0,9]){
        B(0,3.06,z,.5,.059,2.54,bone,4)
        for(const a of pair)B(a*2.13,.022,z,.32,.044,2.88,gold,4)
      }
      for(const q of map.pickups){
        C(q.x,q.y+.048,q.z,.69,.65,.038,8,ink,2)
        C(q.x,q.y+.073,q.z,.58,.58,.018,8,teal,4)
        C(q.x,q.y+.09,q.z,.497,.497,.022,8,dark,2)
      }
    }
    return map
  }

  function fort(){
    // The southern armoury, eastern prison, western buttery and northern
    // chapel are linked by a vaulted undercroft and a high siege crossing.
    const m={name:'Crownfall',extent:34,ceiling:12,spawns:[],boxes:[],pickups:[],hazards:[],lights:[],
      preview:{x:-18.8,y:6.54,z:-7.4,yaw:1.056,pitch:-.126}};
    const put=(x,z,w,d,top,kind='stone',base=0)=>m.boxes.push({x,z,w,d,y:(base+top)/2,h:top-base,kind});
    const pad=(type,x,z,y=0)=>m.pickups.push({type,x,y,z});
    const signs=[-1,1],pi=Math.PI;
    // Mark rooms and passageways, then extrude only the exposed boundaries.
    // No perimeter rectangle surrounds the four wings.
    const plan=new Set(),has=(x,z)=>plan.has(x+100*z);
    function room(a,b,c,d,roof){
      put((a+b)/2,(c+d)/2,b-a,d-c,0,'floor',-1);
      if(roof)put((a+b)/2,(c+d)/2,b-a,d-c,roof+.6,'canopy',roof);
      for(let x=a;x<b;x++)for(let z=c;z<d;z++)plan.add(x+100*z);
    }
    room(-8,8,-11,11,11.4); // Great hall
    room(-23,-8,-11,11);room(8,21,-11,11);
    room(-11,11,16,29,9.6); // Chapel
    room(-9,15,-28,-16,7.5); // Armoury
    room(1,6,11,16,4.2);room(-6,-1,-16,-11,4.2);
    room(-33,-27,-12,13,5.4);room(26,33,-14,12,6.2);
    // Cisterns snake around both sides, entirely under stone.
    room(-19,-14,11,23,3.4);room(-14,-11,18,23,3.4);
    room(14,19,11,26,3.4);room(11,14,21,26,3.4);
    room(-21,-16,-25,-11,3.4);room(-16,-9,-25,-20,3.4);
    room(15,20,-22,-11,3.4);
    for(const z of [-9,4]){
      room(-27,-23,z,z+5,3.4);
      room(21,26,z,z+5,3.4);
    }
    for(const dir of signs)for(let k=-33;k<=33;k++){
      for(const alongX of [false,true]){
        let start=null;
        for(let j=-33;j<=34;j++){
          const wall=alongX?has(j,k)&&!has(j,k+dir):has(k,j)&&!has(k+dir,j);
          if(wall&&start==null)start=j;
          if(!wall&&start!=null){
            const u=k+.5+dir,v=(j+start)/2;
            put(alongX?v:u,alongX?u:v,alongX?j-start:1,alongX?1:j-start,12,'outside');
            start=null;
          }
        }
      }
    }
    for(const [x,z,yaw] of [[-30.5,-9,0],[29.5,9,pi],[-8,26,pi/2],[12,-25,-pi/2]]){
      m.spawns.push({x,y:0,z,yaw});pad('pistol',x+Math.sin(yaw)*2.8,z+Math.cos(yaw)*2.8);
    }
    for(const s of signs){
      // Through the gate or around the side? Flint piers split the arcade.
      for(const end of signs){
        put(8*s,5*end,1.2,4.4,11.4,'gate');
        put(8*s,10.6*end,1.2,.8,11.4,'gate');
        put(8*s,8.7*end,1.2,3,11.4,'canopy',3.3);
        put(4.2*s,4.7*end,1.3,1.3,11.4,'column');
      }
      // The same doorway serves the low route and the stone skywalk.
      put(8*s,0,1.2,5.6,11.4,'canopy',8.8);
      // The east court is narrower, so its flight sits clear of the wall.
      const flight=s>0?16.75:-18;
      put((10*s+flight-2*s)/2,0,Math.abs(flight)-12,4,4.8,'bridge',4);
      put(flight,0,4,4,4.8,'bridge',4);
      for(const end of signs)for(let i=0;i<16;i++)
        put(flight,end*(2.25+i*.5),4,.5,.3*(16-i),'step');
      // A deep bottom tread runs back to the wall instead of leaving a slot.
      for(const end of signs)put(flight,end*10.5,4,1,.3,'step');
      // Battlements on the crossing have broken sight lines and jump gaps.
      for(const x of [3.3,12.3])put(x*s,s*1.71,3,.56,6.28,'merlon',4.8);
      pad('rocket',s*14.5,0,4.8);
      pad('sword',s*5.7,0);
      pad('shotgun',s*24,-s*6.7);
      pad('gravity',s*11,-s*7.4);
      m.lights.push({x:5.5*s,z:5.7*s,y:3.8,r:8},{x:14*s,z:-4.4*s,y:4.95,r:8.7});
    }
    put(0,0,20,4,4.8,'bridge',4);
    // Cloister screens shield the side approaches to the altar and the forge.
    put(-4.5,20,5,1.2,5.4,'shrine');
    put(5.4,23.7,5,1.2,5.4,'shrine');
    put(-5,-21,1.2,4.8,4.2,'rack');
    put(8,-19.4,5.5,1.2,4.2,'rack');
    put(-30,1.5,6,1.4,3.4,'rack');
    put(29.5,-1.5,7,1.4,4.4,'shrine');
    pad('gravity',0,0,4.8);pad('rocket',0,-7.5);
    pad('sword',2,28.2,3.6);pad('shotgun',3,-20.6);
    pad('sword',-16.5,17);pad('shotgun',16.5,16);
    pad('gravity',-13,-22.5);pad('sword',17.5,-16);
    pad('rocket',29.4,-11.5);pad('gravity',-30,11);
    for(const [x,z] of [[0,25],[5,-24],[-30,-3],[29,4],[-16.5,20],[16.5,22],[-18.5,-22],[17.5,-17]])
      m.lights.push({x,y:2.8,z,r:7.4});
    const K=kit(m,{wall:'#877786',trim:'#cfac86',dark:'#302438',glow:'#ebb456',floor:'#726375',mat:1});
    // The quartermaster's lodge in the armoury: a door toward the south
    // spawn, a shutter and window on the racks, and a stair up its west wall.
    K.room({x:4,z:-25,w:7,d:6,open:[['n',-1.5,2.4,'shutter'],['n',1.8,2,'window'],['e',0,1.8,'door']]}).stair('w',1);
    // A grate choir loft under the rose window, climbed from the west door.
    K.catwalk(3,28.2,14,1.6,3.6,'s',false);
    K.stairs(-10,28.2,'e',12,1.6);
    m.draw=g=>{
      const B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g);
      const gold='#ebb456',dark='#302438',stone='#877786',plaster='#cfac86',tile='#726375',
        brass='#ba8142',blue='#198691',red='#ad2248',silk='#fff3b0',wood='#764735';
      for(const b of m.boxes){
        const {x,y,z,w,d,h,kind:k}=b,t=y+h/2;
        const col=k==='floor'?tile:k==='rack'?wood:k==='column'?plaster:k==='canopy'?dark:k==='bridge'?plaster:k==='step'?stone:stone;
        B(x,y,z,w,h,d,col,k==='rack'?3:1);
        if(k==='step'){
          B(x,t+.009,z,3.94,.016,.458,brass,2);
          for(const s of signs)B(x+1.79*s,t+.025,z,.093,.016,.416,silk,4);
        }else if(k==='column'){
          for(const hh of [.3,3.38,7.27,10.91])B(x,hh,z,1.5,.27,1.5,brass,2);
          for(const s of signs)for(const a of signs)C(x+.59*s,5.6,z+.59*a,.166,.14,11.19,7,plaster,1);
        }else if(k==='bridge'){
          for(const s of signs){
            B(x,4.47,1.991*s,w,.178,.16,brass,2);
            B(x,4.837,.96*s,w,.021,.092,gold,2);
          }
          B(x,4.813,0,w,.024,1.8,red,5);
        }else if(k==='outside'){
          const span=Math.max(w,d);
          g.group([x,0,z],w>d?0:pi/2,0,0,1,()=>{
            for(let i=1;i<4;i++)B(0,3.02*i,0,span-.013,.18,1.17,dark,2);
            const n=Math.floor(span/2.1);
            for(let i=0;i<n;i++)B((i+.5-n*.5)*span/n,12.55,0,1.06,1.1,.98,stone,1);
            if(span>=5)for(const s of signs){
              for(let u=-span/2+1.7;u<span/2-1;u+=4.1){
                B(u,4.84,s*.57,.45,9.7,.21,plaster,1);
                B(u,9.67,s*.58,.68,.37,.36,brass,2);
              }
            }
          });
        }else if(k==='shrine'||k==='rack'){
          for(const s of signs){
            B(x,t-.23,z+s*d/2,w-.03,.24,.22,gold,2);
            for(let i=-1;i<=1;i++){
              const u=x+i*1.42;
              B(u,t*.56,z+s*(d/2+.04),1.1,t*.58,.12,k==='rack'?red:blue,5);
              B(u,t*.6,z+s*(d/2+.132),.59,.59,.076,gold,2,0,pi/4);
              B(u,t*.6,z+s*(d/2+.186),.35,.35,.06,silk,4,0,pi/4);
            }
          }
        }
      }
      // Ribbed vaults and transverse arches frame the central crossing.
      function arch(x,y,z,yaw,r){
        g.group([x,y,z],yaw,0,0,1,()=>{
          for(let i=0;i<12;i++){
            const pt=n=>[Math.cos(n*pi/12)*r,Math.sin(n*pi/12)*r,0];
            L(pt(i),pt(i+1),.35,.43,i===5||i===6?gold:plaster,1);
          }
        });
      }
      for(const s of signs){
        arch(0,7.18,4.7*s,0,4.25);
        arch(8*s,8.68,0,pi/2,2.72);
        for(const e of signs){
          arch(8*s,2.89,8.7*e,pi/2,1.49);
          // Battle standards hanging against the stone gate.
          const x=8.64*s,z=5.1*e,c=s===1?red:blue;
          B(x,6.1,z,.12,5.6,2.39,c,5);
          B(x+.104*s,7.16,z,.1,1.27,1.27,gold,2,0,0,pi/4);
          B(x+.169*s,7.16,z,.055,.71,.71,silk,4,0,0,pi/4);
          C(x,9,z,.089,.089,3.65,8,brass,2,pi/2);
          for(const u of signs)B(x+.079*s,5.98,z+.98*u,.036,5.33,.09,gold,2);
          g.tri([x,3.3,z-1.18],[x,3.3,z+1.18],[x,2.26,z],c,5);
        }
      }
      // The floating crown is visible from both courts through the gate.
      for(let i=0;i<12;i++){
        const a=i*pi/6,point=(r,y)=>[r*Math.sin(a),y,r*Math.cos(a)];
        L(point(1.55,7.91),point(2.22,i%2?8.95:9.73),.34,.32,gold,2);
        C(...point(2.22,i%2?8.95:9.73),.195,0,.44,6,silk,4);
      }
      C(0,7.87,0,1.49,1.69,.54,12,brass,2);
      C(0,8.04,0,1.68,1.71,.09,12,silk,4);
      C(0,9.77,0,.056,.056,3.43,8,dark,2);
      // Backlit rose window in the chapel. Overlapping rings offset in depth.
      g.group([0,5.5,28.79],0,0,0,1,()=>{
        for(const [r,z,c] of [[3.76,.091,brass],[3.53,.049,dark],[3.32,.007,blue]])
          C(0,0,z,r,r,.06,24,c,2,pi/2);
        for(let i=0;i<12;i++){
          const a=i*pi/6;
          B(1.97*Math.sin(a),1.97*Math.cos(a),-.078,.678,1.98,.068,i%2?gold:silk,4,0,-a);
        }
        C(0,0,-.16,1.01,1.01,.12,12,red,4,pi/2);
      });
      for(const {x,z} of m.lights){
        const ceiling=m.boxes.filter(b=>b.kind==='canopy'&&Math.abs(b.x-x)<b.w/2&&Math.abs(b.z-z)<b.d/2).map(b=>b.y-b.h/2)[0];
        if(!ceiling)continue;
        C(x,(ceiling+3.11)/2,z,.04,.04,ceiling-3.11,6,brass,2);
        C(x,2.87,z,.215,.147,.5,6,gold,7);
        for(const y of [2.59,3.15])C(x,y,z,.245,.245,.09,6,dark,2);
      }
      // Far towers give an exterior skyline to the two courtyards.
      for(const s of signs)for(let i=-2;i<=2;i++){
        const x=39*s,z=i*11,h=19+3*Math.cos(i*3+s);
        C(x,h/2,z,4.14,3.8,h,12,stone,1);
        C(x,h,z,4.3,4.4,1.8,12,plaster,1);
        C(x,h+5,z,4.88,.02,8.35,12,s>0?red:blue,2);
        C(x,h+9.28,z,.21,.05,1.98,8,gold,2);
      }
      for(const p of m.pickups){
        C(p.x,p.y+.067,p.z,.62,.62,.044,8,brass,2);
        C(p.x,p.y+.095,p.z,.53,.53,.021,8,dark,2);
      }
    };
    return m;
  }

  // Afterburn. Walkable space is the union of these rooms and ducts.
  // A boundary sweep builds only the exposed parts of their outer walls.
  function works(){
    const map={name:'Afterburn',extent:39,ceiling:15,boxes:[],pickups:[],lights:[],spawns:[],hazards:[],
      preview:{x:-9.6,y:6.35,z:-12.6,yaw:.42,pitch:-.16},draw};
    const {PI,cos,sin}=Math;
    const solid=(x,z,w,d,h,kind='wall',bot=0)=>map.boxes.push({x,y:(h+bot)/2,z,w,h:h-bot,d,kind});
    const gun=(type,x,z,y=0)=>map.pickups.push({x,y,z,type});
    const light=(x,z,y=2.9,r=8)=>map.lights.push({x,y,z,r});
    const rooms=[],S=[-1,1];
    const K=kit(map,{wall:'#394655',trim:'#88979d',dark:'#1b222d',glow:'#ff9c22',floor:'#485561',mat:2,pipe:'#da6024'});
    function hall(x,z,w,d,roof=0){
      rooms.push([x-w/2,x+w/2,z-d/2,z+d/2]);
      solid(x,z,w,d,0,'floor',-1);
      if(roof)solid(x,z,w,d,15,'canopy',roof);
    }
    hall(0,0,30,34);
    for(const side of S){
      hall(29*side,0,16,20,11.5);       // pump house or furnace
      hall(18*side,0,6,6,8.2);          // double-level access throat
      hall(33*side,14.5,4,9,3.6);
      hall(26*side,-14.5,4,9,3.6);
      hall(0,19*side,10,4,4.5);
      hall(0,26*side,34,10,6.4);        // loading bay
      solid(0,27.5*side,6,3,6.4,'shaft');
      gun('shotgun',0,23.5*side);
      light(0,23.5*side);
      for(const end of S){
        hall(20.5*side,24*end,7,5,3.9);
        hall(30.5*side,24*end,13,10,5.5); // spawn airlock
        light(30*side,23*end,3.65,10);
        gun('sword',11*side,28*end);
        // A short staggered baffle in each loading bay interrupts the crossfire.
        solid(10*side,23*end,2,4,6.4,'bulkhead');
      }
      for(const end of S){
        // Tuck the strut under the gantry, clear of the top riser and
        // its side faces. Ten half-metre treads leave a 2 m bottom landing.
        solid(10.7*side,9.25*end,3.1,1,3.35,'support');
        for(let n=0;n<10;n++)solid(10.7*side,end*(10.25+n*.5),3.4,.5,3.9-.39*n,'step');
      }
      solid(12*side,0,6,20,3.9,'bridge',3.35);
      solid(18*side,0,6,5,3.9,'bridge',3.35);
      gun('gravity',12*side,0);
      gun('rocket',19*side,0,3.9);
      gun('shotgun',11*side,5*side,3.9);
      gun('sword',6*side,-16*side);
      map.hazards.push({type:'jump',x:5.5*side,y:0,z:5*side,r:1.3});
      light(8*side,6*side,4.5,10);
      for(const end of S){
        gun(end===side?'gravity':'shotgun',29*side,7*end);
        solid(29*side,3.9*end,4,3,11.5,side<0?'pump':'kiln');
      }
      light(29*side,0,3.05,10);
    }
    // The high gantry crosses the north approach, the southern hall stays open.
    solid(0,-8,18,3.8,3.9,'bridge',3.35);
    gun('rocket',0,-8,3.9);
    gun('gravity',0,11);
    // A mantle up from the gantry reaches the inspection perch on the stack.
    solid(0,-5,10,2.2,7,'bridge',6.45);
    gun('gravity',0,-5,7);
    // The blast column and its four fins interrupt all diametral sight lines.
    solid(0,0,5.8,5.8,15,'reactor');
    for(const s of S){
      solid(s*3.36,0,.92,2,15,'rib');
      solid(0,s*3.36,2,.92,15,'rib');
      light(0,4.6*s,4,9);
    }
    // Set pieces break the reactor hall's long lanes. A control room with a
    // roof bridge closes the open south half, a pipe gallery and crawl duct
    // fill the north approach, and stairs climb the bridge to the perch.
    const control=K.room({x:0,z:11.5,w:10,d:6,h:3.65,open:[['n',0,1.6,'door'],
      ['s',2.2,2.2,'window'],['s',-2.6,1.4,'door'],['e',-1.8,1.8,'shutter'],['w',1.5,1.4,'door']]});
    for(const s of S){
      // Grate walks join the control room roof to both gantries.
      K.catwalk(s*7,9.5,4,2,control.top,'ns');
      // Flights up the bridge to the inspection perch, a mantle still cuts the corner.
      K.stairs(8*s,-7,s>0?'w':'e',10,1.6,3.9);
    }
    K.duct(5.25,-13.5,7.5,'x');
    K.pipe(-6,-13.25,7.5,'z',1.85,.4);
    K.pipe(-3.2,-13.25,7.5,'z',.42,.42);
    K.put('post',-6,-9.4,.8,.8,0,3.35,{r:.4});
    for(const side of S){
      // A grate walk carries the throat bridge between the furnace columns
      // and down a flight to the floor beside the intake turbine.
      K.catwalk(26.5*side,0,11,2.4,3.9,'ns');
      K.catwalk(33*side,0,2,2.4,3.9,side>0?'ne':'sw');
      K.stairs(33*side,-7.7*side,side>0?'n':'s',13,2);
      for(const end of S){
        // Coolant lines cross each loading bay at duck height.
        K.pipe(6*side*end,27.5*end,7,'z',1.85,.4);
        K.put('post',6*side*end,24.4*end,.8,.8,0,6.4,{r:.4});
      }
    }
    for(const [a,b] of [[-1,-1],[1,1],[-1,1],[1,-1]]){
      map.spawns.push({x:a*34,y:0,z:b*24,yaw:-a*PI/2});
      gun('pistol',a*31.4,b*24);
    }
    const edges=axis=>[...new Set(rooms.flatMap(r=>r.slice(axis,axis+2)))].sort((a,b)=>a-b);
    const inside=(x,z)=>rooms.some(([l,r,b,t])=>x>l&&x<r&&z>b&&z<t);
    for(const alongX of [true,false]){
      const cuts=edges(alongX?0:2);
      for(const c of edges(alongX?2:0)){
        const at=(u,v)=>alongX?inside(u,c+v):inside(c+v,u);
        let from,side=0;
        for(let j=0;j<cuts.length;j++){
          const u=(cuts[j]+cuts[j+1])/2, next=Number(at(u,-.05))-Number(at(u,.05));
          if(next===side)continue;
          if(side){
            const len=cuts[j]-from,mid=(from+cuts[j])/2;
            if(alongX)solid(mid,c+side*.5,len,1,15,'shell');
            else solid(c+side*.5,mid,1,len,15,'shell');
          }
          from=cuts[j];side=next;
        }
      }
    }
    return map;
    function draw(g){
      const B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g),G=g.group.bind(g);
      const dark='#1b222d',metal='#485561',panel='#394655',steel='#88979d',cream='#ffe9ba',
        amber='#ff9c22',hot='#ff4923',cold='#53ffec',rail='#da6024',yellow='#fcb440';
      const ship=x=>x<0?cold:amber;
      const pt=(i,n,r,y)=>[cos(i*2*PI/n)*r,y,sin(i*2*PI/n)*r];
      function ring(y,r,t,c,m,n=20){
        for(let i=0;i<n;i++)g.quad(pt(i,n,r,y),pt(i,n,r-t,y),pt(i+1,n,r-t,y),pt(i+1,n,r,y),c,m);
      }
      for(const {x,y,z,w,d,h,kind} of map.boxes){
        const top=y+h/2,bot=y-h/2;
        if(kind==='floor'){B(x,y,z,w,h,d,metal,9);continue}
        if(kind==='step'){
          B(x,y,z,w,h,d,steel,2);
          B(x,top+.012,z+.183*Math.sign(z),w-.12,.019,.082,yellow,4);
          continue;
        }
        if(kind==='canopy'){
          B(x,y,z,w,h,d,panel,9);
          const wide=w>d;
          for(const s of S){
            B(x+(wide?0:s*(w/2-.51)),bot-.055,z+(wide?s*(d/2-.51):0),wide?w-.55:.11,.084,wide?.11:d-.55,ship(x),4);
          }
          continue;
        }
        if(kind==='bridge'){
          B(x,y,z,w,h,d,metal,2);
          const wide=w>d;
          for(const s of S){
            const a=x+(wide?0:s*(w/2-.235)),b=z+(wide?s*(d/2-.235):0);
            B(a,top+.012,b,wide?w-.68:.128,.018,wide?.128:d-.68,yellow,4);
            B(a,bot-.061,b,wide?w-.42:.22,.105,wide?.22:d-.42,rail,2);
          }
          continue;
        }
        if(kind==='reactor'||kind==='pump'||kind==='kiln'){
          const reactor=kind==='reactor',kiln=kind==='kiln',color=reactor?amber:ship(x);
          B(x,y,z,w,h,d,dark,2);
          // Reinforced glass chambers with a luminous molten column behind steel louvers.
          for(let i=0;i<4;i++)G([x,0,z],i*PI/2,0,0,1,()=>{
            const span=i%2?d:w,face=(i%2?w:d)*.5;
            B(0,4.8,face+.022,span-.54,7.95,.056,reactor||kiln?hot:cold,reactor||kiln?7:4);
            for(const s of S)B(s*(span/2-.19),h/2,face+.08,.33,h-.11,.213,steel,2);
            for(let j=0;j<10;j++){
              const v=1.05+j*.831;
              B(0,v,face+.09,span-.44,.19,.107,dark,2);
              B(0,v+.08,face+.155,span-.47,.049,.046,cream,4);
            }
            if(reactor)for(const s of S)B(s*1.83,4.91,face+.117,.38,8.67,.21,metal,2);
          });
          if(reactor){
            for(const [base,r] of [[.57,4.1],[9.28,5.47],[12.15,4.45],[14.09,4.93]]){
              const ringR=base<1?3:r;
              C(x,base,z,ringR,ringR,.65,24,metal,2);
              C(x,base+.03,z,ringR+.045,ringR+.045,.21,24,color,4);
            }
            for(let j=0;j<16;j++){
              const a=pt(j,16,5.2,9.48),b=pt(j,16,4.02,12.15);
              L(a,b,.5,.52,j%2?rail:steel,2);
              L(pt(j,16,4.3,13.1),pt(j,16,22,16.7),.24,.31,dark,2);
            }
            ring(.013,4.7,.17,hot,4,32);
            ring(.016,4.43,.096,amber,4,32);
          }
          continue;
        }
        const wall=kind==='shell',rib=kind==='rib';
        B(x,y,z,w,h,d,wall?panel:rib?rail:dark,9);
        if(wall){
          const wide=w>d,span=wide?w:d;
          if(span<2)continue;
          // Bands and ribs use the same material at joined corners.
          for(const v of [.32,3.11,8.34,13.9]){
            B(x,v,z,w+.051,.34,d+.051,dark,2);
            B(x,v+.041,z,w+.073,.068,d+.073,amber,4);
          }
          const count=Math.ceil(span/5);
          for(let i=0;i<count;i++){
            const offset=(i+.5)*span/count-span*.5;
            B(x+(wide?offset:0),7.5,z+(wide?0:offset),wide?.28:1.26,14.92,wide?1.26:.28,metal,2);
          }
        }else if(!rib){
          for(let i=0;i<4;i++)G([x,0,z],i*PI/2,0,0,1,()=>{
            const span=i%2?d:w,face=(i%2?w:d)*.5;
            for(let k=0;k<3;k++)B(0,1.45+.41*k,face+.04,span*.62,.19,.085,amber,4,0,.29);
          });
        }
      }
      // Intake turbines on the two dead-end wing walls. Blade tips remain
      // flush with the surrounding intake to keep sight lines trustworthy.
      for(const side of S)G([36.99*side,5.8,0],-side*PI/2,0,0,1,()=>{
        C(0,0,.058,4.86,4.86,.16,36,steel,2,PI/2);
        C(0,0,.12,4.51,4.51,.1,36,dark,2,PI/2);
        C(0,0,.173,4.14,4.14,.035,36,ship(side),4,PI/2);
        for(let i=0;i<14;i++)G([0,0,0],0,0,PI*i/7,1,()=>{
          g.quad([-.42,.61,.21],[.35,.6,.21],[1.43,3.95,.21],[-.2,4.1,.21],metal,2);
          B(0,4.57,.152,.21,.34,.069,yellow,4);
        });
        C(0,0,.218,1.11,.65,.24,12,rail,2,PI/2);
      });
      // Conduit bundles lead from the turbine intakes to the upper core.
      for(const s of S){
        for(let i=0;i<3;i++){
          const z=s*(13.62+i*.86);
          C(0,9.77,z,.33,.33,30,10,i===1?rail:steel,2,0,PI/2);
          for(const x of [-10,-5,0,5,10])C(x,9.77,z,.381,.381,.24,10,dark,2,0,PI/2);
        }
        for(const end of S){
          G([34.93*s,0,24*end],-s*PI/2,0,0,1,()=>{
            B(0,2.18,-1.96,7,4.35,.19,dark,2);
            B(0,3.94,-1.82,6.7,.27,.12,ship(end),4);
            for(let i=0;i<9;i++)B(0,.31+i*.4,-1.85,6.62,.294,.148,metal,2);
          });
          for(let i=0;i<4;i++)B((30-i*2)*s,.012,24*end,.54,.022,.54,ship(end),4,PI/4);
        }
      }
      for(const q of map.hazards)G([q.x,q.y,q.z],0,0,0,1,()=>{
        C(0,.017,0,q.r,q.r,.031,16,dark,2);
        ring(.043,q.r-.04,.11,cold,4);
        for(let k=-1;k<=1;k++)for(const s of S)
          L([k*.42-.177*Math.sign(q.x),.057,s*.49],[k*.42+.16*Math.sign(q.x),.057,0],.12,.055,cold,4);
      });
      for(const q of map.pickups)G([q.x,q.y,q.z],0,0,0,1,()=>{
        C(0,.021,0,.72,.72,.033,8,dark,2);
        ring(.046,.68,.08,cream,4,8);
      });
    }
  }

  // Frostline: a processional walk above frozen baths. A wide, exposed
  // crossing bisects two cloisters, each with four sheltered exits.
  // Night Market: a rooftop bazaar. Shortcut over the billboards, or
  // duck into the parallel shopping lanes below the food courts.
  function district(night){
    const E=32, {PI,cos,sin}=Math
    const map={name:night?'Night Market':'Frostline',extent:E,ceiling:14,boxes:[],pickups:[],spawns:[],lights:[],hazards:[],draw,
      preview:night?{x:-8.6,y:5.97,z:-12,yaw:.51,pitch:.075}:{x:-10,y:5.3,z:-12.5,yaw:.69,pitch:.08}}
    const add=(x,z,w,d,h,y=0,kind='wall')=>map.boxes.push({x,y:y+h/2,z,w,h,d,kind})
    const pad=(type,x,z,y=0)=>map.pickups.push({type,x,y,z})
    const glow=(x,z,y=2.5,r=7)=>map.lights.push({x,y,z,r})
    const launch=(x,z)=>map.hazards.push({type:'jump',x,z,y:0,r:1.05})
    const drum=(x,z,r,h,kind='pillar',y=0)=>map.boxes.push({x,z,r,w:2*r,d:2*r,h,y:y+h/2,kind})
    function stairs(x,z,axis,sign,w){
      for(let i=0;i<14;i++){
        const t=sign*(i+.5)*.55
        add(x+(axis?t:0),z+(axis?0:t),axis?.55:w,axis?w:.55,(i+1)*.3,0,'step')
      }
    }
    add(0,0,64,64,1,-1,'floor')
    for(const s of sides){
      add(s*32.5,0,1,66,14,0,'rim');add(0,s*32.5,64,1,14,0,'rim')
      add(0,s*27,4,10,7,0,'gate')
      add(s*(night?27:28.25),0,night?10:7.5,4,7,0,'gate')
    }
    for(const [a,b] of corners){
      const x=a*24,z=b*28
      map.spawns.push({x,y:0,z,yaw:-a*PI/2})
      pad('pistol',x-a*3,z)
      // Shallow spawn bays with a three-metre exit.
      add(a*24.5,b*24,15,2,6,0,'gate')
      add(a*13,b*27.5,2,9,6,0,'gate')
      add(a*22,b*13.5,2,9,6,0,'gate')
      pad('gravity',a*28,b*11)
      glow(a*15,b*20)
    }
    if(!night){
      for(const s of sides){
        // Two staircases ascend to a common viaduct running east-west.
        stairs(s*21.7,0,true,-s,5)
        add(s*12,0,4,5,4.2,0,'base')
        pad('shotgun',s*12,0,4.2)
        drum(s*6,0,.9,3.6)
        add(0,s*15,11,2,6.7,0,'gate')
        pad('sword',0,s*19)
        pad('rocket',0,s*7)
        glow(0,s*8,1.6,10)
        launch(s*9,-s*5.5)
        for(const b of sides){
          // Low wall, plinth, roof: each shrine is a two-mantle climb.
          add(s*15,b*14,5,7,5.6,0,'shrine')
          add(s*15,b*8.625,5,3.75,3,0,'base')
          pad(b===s?'rocket':'gravity',s*15,b*12,5.6)
          drum(s*7,b*10,1.2,3.8)
          add(s*19,b*6,7,1.5,3,0,'low')
          pad('sword',s*18.8,b*13)
          map.hazards.push({type:'ice',x:s*2.9,z:b*8.8,y:0,r:2.72})
          glow(s*11,b*7)
        }
      }
      add(0,0,20,5,.6,3.6,'bridge')
      add(0,0,2.6,2.6,3.9,4.2,'obelisk')
      // The drawn spires are solid too.
      for(const b of map.boxes.filter(b=>['shrine','gate','obelisk'].includes(b.kind)))
        drum(b.x,b.z,.42,2.7,'cap',b.y+b.h/2)
    }else{
      for(const s of sides){
        // Opposing roof lanes with diagonally alternating access stairs.
        stairs(s*9,-s*20.7,false,s,4)
        add(s*9,0,4,26,.5,3.7,'roof')
        add(s*9,s*15,4,4,4.2,0,'stall')
        pad('rocket',s*9,s*9,4.2)
        pad('sword',s*9,-s*8,4.2)
        add(s*2.8,-s*8.25,1.4,10.5,4.5,0,'sign')
        add(s*16,-s*5,3,11,6.7,0,'gate')
        add(s*16,s*9,3,8,5.2,0,'gate')
        // Rooftop water tanks: a running jump from the roof lane reaches them.
        add(s*12.75,s*9,3.5,3,.4,4.5,'roof')
        pad('sword',s*16,s*7,5.2)
        drum(s*16,s*11,1.15,2,'tank',5.2)
        drum(s*16,s*11,.6,.7,'cap',7.2)
        launch(s*5.2,s*9)
        pad('gravity',s*6,-s*16)
        pad('shotgun',s*5.4,0)
        glow(0,s*7,3,9)
        for(const b of sides){
          add(s*9,b*5,4,4,3.7,0,'stall')
          add(s*3.2,b*18,2,4,2.8,0,'stall')
          pad('shotgun',s*19,b*6)
          glow(s*12,b*5)
        }
      }
      add(0,0,14,3.5,.5,3.7,'roof')
      drum(0,0,1,3.7,'kiosk')
      pad('gravity',0,0,4.2)
    }
    const K=kit(map,night?{wall:'#41304c',trim:'#1d6a80',dark:'#241833',glow:'#ff3e82',floor:'#155264',mat:9}:
      {wall:'#627b95',trim:'#94faff',dark:'#223154',glow:'#fdfaff',floor:'#c2e8ff',mat:1})
    if(!night){
      for(const s of sides){
        // Glass galleries run out from the viaduct over each pair of frozen
        // baths, and grate catwalks climb from their corners to the shrine roofs.
        K.glass(0,s*7.25,11,9.5,4.2)
        for(const a of sides){
          K.put('post',a*5.3,s*11.8,.26,.26,0,4.1,{r:.13})
          K.catwalk(a*9,s*11.2,7,1.6,4.2,'ns',false)
          K.stairs(a*10.5,s*11.2,a>0?'e':'w',4,1.6,4.2)
          // A warming hut in each outer court: door and window on the lane,
          // a shutter and window facing the gate, and a stair to its roof.
          const inner=a>0?'w':'e',front=s>0?'s':'n'
          K.room({x:a*29,z:s*13,w:6,d:10,open:[[inner,s*2.5,1.6,'door'],[inner,-s*2,2,'window'],
            [front,-a*1.2,2.4,'shutter'],[front,a*1.6,1.4,'window']]}).stair(s>0?'n':'s',-a)
          // A bathhouse fills each pocket beside the north and south gates,
          // with a stair climbing straight up to its roof.
          K.room({x:a*6.9,z:s*28.5,w:9.8,d:7,open:[[front,-a*2.9,1.6,'door'],[front,a*.1,1.8,'window']]})
          K.stairs(a*10.4,s*19,s>0?'n':'s',12,1.8)
        }
      }
    }else{
      for(const s of sides){
        // A shophouse behind each roof lane, its roof joined to the lane by a
        // glass skybridge over the passage between the gates.
        const inner=s>0?'w':'e',lane=s>0?'n':'s'
        K.room({x:s*27.5,z:s*7,w:9,d:10,h:3.95,open:[[inner,-s*3.2,1.8,'door'],[inner,0,2.2,'window'],
          [lane,-s*1.5,2.6,'shutter'],[lane,s*2.5,1.6,'window']]})
        K.glass(s*17,s*3.2,12,2.4,4.2)
        // A glass-roofed parlour in the opposite court: watch the counter
        // through its roof, or shoot the roof out from under whoever is on it.
        K.room({x:s*29,z:-s*13,w:6,d:10,roof:false,open:[[inner,s*3,1.6,'door'],[inner,-s*2,2,'window'],
          [s>0?'s':'n',-s*1,2.4,'shutter'],[s>0?'s':'n',s*1.6,1.4,'window']]}).stair(s>0?'n':'s',-s)
        K.glass(s*29,-s*13,6,10,3.6)
        // A noodle bar fills the pocket behind the food court, its roof reached
        // over a grate walkway from the corner stall.
        K.room({x:s*6.9,z:s*27.5,w:9.8,d:9,h:3.95,open:[[lane==='n'?'s':'n',-s*3.4,1.6,'door'],[lane==='n'?'s':'n',-s*.5,2.2,'window'],
          [lane==='n'?'s':'n',s*3,2.4,'shutter']]})
        K.catwalk(s*9,s*20,2.4,6,4.2,'ew',false)
      }
    }
    return map
    function draw(g){
      const B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g)
      const dark=night?'#241833':'#223154',wall=night?'#41304c':'#627b95',trim=night?'#ff3e82':'#94faff',glint=night?'#ffbf52':'#fdfaff',cap=night?'#155264':'#c2e8ff'
      for(const b of map.boxes){
        const {x,y,z,w,d,h,kind:k}=b,top=y+h/2
        if(k==='floor'){B(x,y,z,w,h,d,night?'#323049':'#899fb6',night?9:1);continue}
        if(k==='cap')continue
        if(b.r){
          const r=b.r,hue=x*z<0?glint:trim
          C(x,y,z,r,r,h,16,k==='tank'?dark:wall,night?9:1)
          C(x,top-.12,z,r+.09,r+.09,.2,16,cap,2)
          C(x,top-.34,z,r+.05,r+.05,.1,16,hue,4)
          C(x,y-h/2+.19,z,r+.05,r+.05,.38,16,dark,2)
          if(k==='tank'){
            C(x,top+.35,z,r+.12,.05,.7,16,cap,2)
            for(let i=0;i<4;i++)B(x+(r+.03)*sin(i*PI/2+.785),y,z+(r+.03)*cos(i*PI/2+.785),.1,h,.1,glint,4,i*PI/2+.785)
          }else if(night)for(let i=0;i<6;i++)B(x+(r+.02)*sin(i*PI/3),top*.55,z+(r+.02)*cos(i*PI/3),.42,.9,.05,i%2?glint:trim,4,i*PI/3)
          else C(x,top*.5,z,r+.03,r+.03,.09,16,glint,4)
          continue
        }
        if(k==='rim'){
          B(x,1,z,w,2,d,dark,1)
          B(x,2.06,z,w+.09,.13,d+.09,cap,2)
          // Luminous boundary grid above the parapet.
          for(let i=-30;i<=30;i+=4)B(x||i,7.95,z||i,.075,12,.075,trim,4)
          for(let i=3;i<14;i+=3)B(x,i,z,w,.034,d,trim,4)
          continue
        }
        const inset=['step','roof','bridge','base'].includes(k)?0:.07
        B(x,y-inset,z,w,h-2*inset,d,k==='step'||k==='roof'?cap:k==='sign'?dark:wall,night?9:1)
        if(k==='step'){
          B(x,top-.06,z,w+.018,.066,d+.018,trim,4);continue
        }
        if(k==='roof'||k==='bridge'||k==='base'){
          B(x,top-.18,z,w+.047,.093,d+.047,trim,4)
          B(x,top-.045,z,w+.071,.08,d+.071,dark,2)
          continue
        }
        const tint=x*z<0?glint:trim
        B(x,top-.28,z,w+.12,.12,d+.12,tint,4)
        B(x,top-.103,z,w+.18,.194,d+.18,cap,2)
        B(x,.19,z,w+.072,.38,d+.072,dark,2)
        if(night){
          if(k==='stall'){
            // The narrow stalls face up and down the lane, with lanterns outside the gap.
            const turned=d>w
            const width=turned?d:w,depth=turned?w:d
            g.group([x,0,z],turned?Math.sign(x)*PI/2:0,0,0,1,()=>{
              for(const a of sides){
                B(a*(width/2+.041),1.46,0,.095,1.6,depth*.85,dark)
                for(let i=0;i<7;i++){
                  const dz=(i-3)*depth/7
                  B(a*(width/2+.15),2.54,dz,.32,.15,depth/7,i%2?tint:cap,2,0,.13*a)
                  B(a*(width/2+.11),1.1,dz,.11,.45+.35*sin(i*5),.14,i%3?glint:trim,4)
                }
                B(a*(width/2+.08),.75,0,.22,.12,depth*.94,'#b47456',3)
                C(a*.31*width,2,depth/2+.12,.16,.16,.55,8,glint,4)
              }
            })
          }else{
            for(const a of sides)for(let i=-1;i<=1;i++){
              const px=x+a*(w/2+.064),py=top*.6+i*.74
              B(px,py,z,.08,.5,.5,tint,4,0,0,.785)
              B(px+a*.045,py,z,.04,.25,.25,dark,2,0,0,.785)
            }
          }
        }else{
          for(const u of sides)for(const v of sides){
            const px=x+u*(w/2-.13),pz=z+v*(d/2-.13)
            B(px,y,pz,.4,h+.014,.4,dark,2)
            B(px,top-.53,pz,.44,.18,.44,'#c79867',2)
          }
          if(k==='low')continue
          if(k==='shrine'||k==='gate'||k==='obelisk'){
            C(x,top+1.5,z,.49,0,3,6,cap,8)
            C(x,top+.28,z,.75,.57,.51,8,dark,2)
            if(k!=='gate')for(const a of sides){
              B(x,top-1.7,z+a*(d/2+.052),1.31,1.31,.12,tint,4,0,.785)
              B(x,top-1.7,z+a*(d/2+.119),.82,.82,.042,dark,2,0,.785)
            }
          }
        }
      }
      for(const h of map.hazards){
        if(h.type==='ice'){C(h.x,.016,h.z,h.r,h.r,.03,20,'#9ceaff',8);continue}
        C(h.x,.04,h.z,h.r,.9,.07,12,dark,2)
        for(const a of sides)for(const i of [-1,0,1])L([h.x+.56*a,.085,h.z+i*.42-.15],[h.x,.085,h.z+i*.42+.15],.1,.035,glint,4)
      }
      // Skyline kept beyond playable edges, with suspended lanterns across the market.
      for(let j=0;j<36;j++){
        const t=j*PI/18,r=(40+j%4*3)/Math.max(Math.abs(sin(t)),Math.abs(cos(t))),x=sin(t)*r,z=cos(t)*r,h=11+16*(.5+.5*cos(j*11))
        if(night){
          B(x,h/2-2,z,5,h+4,5,dark,9)
          for(let i=2;i<h;i+=1.75)B(x,i,z,5.05,.29,5.05,(i+j)%4<2?trim:'#40ddea',4)
        }else{
          C(x,h*.5-3,z,11,.1,h+6,6,wall,1)
          C(x,h*.872,z,11*(.256*h)/(h+6)+.14,0,h*.256+.12,6,cap,8)
        }
      }
      if(night)for(const s of sides)for(let i=-8;i<=8;i++){
        const y=8.4+i*i*.035,x=i*1.9,z=s*6.25
        if(i<8)L([x,y,z],[x+1.9,8.4+(i+1)**2*.035,z],.037,.037,dark)
        C(x,y-.53,z,.28,.26,.81,8,i%2?glint:trim,4)
        for(const dy of [-.94,-.13])C(x,y+dy,z,.31,.31,.084,8,dark,2)
      }
    }
  }

  // Every route and pad uses metres. The server runs traverse() on the
  // same geometry as the prediction client, including the exit latch.
  function travel(map){
    const {hypot}=Math
    let kinds
    return function traverse(p,pad,dt,events){
      if(p.zeroG)return
      kinds??=Object.fromEntries(map.hazards.map(h=>[h.type,true]))
      const flash=travel=>events?.push({type:'jump',id:p.id,weapon:p.weapon,pad:true,travel,x:p.x,y:p.y,z:p.z})
      // An arena may mix pad types. Each kind keeps its own latch.
      if(kinds.stream){
        // Continuous jets support a fighter who enters sideways mid-flight.
        const h=map.hazards.find(h=>h.type==='stream'&&p.y>=h.y&&p.y<h.y+(h.top||6)&&hypot(p.x-h.x,p.z-h.z)<h.r)
        if(h){
          if(p.ground)flash('stream')
          p.vy=Math.max(p.ground?4:1,p.vy,Math.min(11,p.vy+105*dt))
          p.ground=false;p.airTime=.15
          p.wallDelay=.14;p.jumpQueue=0
          return
        }
      }
      if(kinds.boost){
        if(pad?.type!=='boost')p.boostPad=false
        else if(!p.boostPad){
          p.boostPad=true;p.vx=pad.dx*25;p.vz=pad.dz*25
          p.impulse=.53;p.slideTime=p.dash=0
          flash('boost')
        }
      }
      if(kinds.portal){
        if(p.gateLock){
          if(!map.hazards.some(h=>h.type==='portal'&&hypot(h.x-p.x,h.z-p.z)<h.r+.4))p.gateLock=false
          return
        }
        if(pad?.type!=='portal')return
        const exit=map.hazards[pad.to]
        p.x=exit.x;p.z=exit.z;p.y=exit.y;p.gateLock=true
        p.grapple=false;p.drawTime=0
        flash('portal')
      }
    }
  }
  function expedition(id){
    const {sin,cos,PI,abs,hypot}=Math
    const choir=id===6,canyon=id===7
    const map={name:['Sunken Choir','Switchback','Parallax'][id-6],extent:32,ceiling:16,
      boxes:[],pickups:[],spawns:[],lights:[],hazards:[],draw,animate}
    map.traverse=travel(map)
    const K=kit(map,choir?{wall:'#4f8584',trim:'#d9ad60',dark:'#123b45',glow:'#66f5de',floor:'#7b988a',mat:1}:
      canyon?{wall:'#a0653f',trim:'#eba165',dark:'#563126',glow:'#ffcf59',floor:'#b77a4e',mat:3,pipe:'#7d8c8f'}:
      {wall:'#4b5078',trim:'#ffce80',dark:'#191833',glow:'#ae9bff',floor:'#a0a8c7',mat:9,pipe:'#8fb4ff'})
    // Kit openings are listed for the +x or +z half and mirrored through the
    // centre for the other half, so both halves stay point symmetric.
    const mirror=(s,open)=>s>0?open:open.map(([side,at,span,type])=>[reverse[side],-at,span,type])
    const add=(x,z,w,d,h,kind='wall',base=0)=>map.boxes.push({x,z,w,d,h,y:base+h/2,kind})
    const pad=(type,x,z,y=0)=>map.pickups.push({x,z,y,type})
    const lamp=(x,z,y=2.8,r=9)=>map.lights.push({x,z,y,r})
    const span=(x,z,w,d,y=4.8)=>add(x,z,w,d,.56,'bridge',y-.56)
    const drum=(x,z,r,h,kind='pillar',base=0)=>map.boxes.push({x,z,r,w:2*r,d:2*r,h,y:base+h/2,kind})
    const opening=(x,z,dx,dz)=>{
      map.spawns.push({x,z,y:0,yaw:Math.atan2(dx,dz)})
      pad('pistol',x+dx*3,z+dz*3)
    }
    const stairs=(x,z,dx,dz,n=16)=>{
      for(let i=0;i<n;i++){
        const t=(i+.5)*.5
        add(x+t*dx,z+t*dz,dx?.5:4,dz?.5:4,.3*(i+1),'step')
      }
    }
    add(0,0,64,64,1,'floor',-1)
    if(choir){
      // A flooded nave flanked by two high galleries. Each side entrance
      // bifurcates into an undercroft and a stair up to the choir.
      map.preview={x:-4,y:3.35,z:-12,yaw:.083,pitch:.093}
      for(const s of sides){
        add(s*26.5,0,13,64,16,'aisle')
        add(0,s*32.5,40,1,16,'organ')
        span(s*10,0,4,26)
        span(0,s*11,16,4)
        add(0,s*20,5,4,2.4,'altar')
        pad('gravity',0,s*11,4.8)
        pad('sword',0,s*25)
        lamp(0,s*26,5,13)
        drum(s*13,0,1,14)
        pad('shotgun',s*16,0)
        // A flight off each gallery climbs to a triforium under the windows.
        for(let i=0;i<12;i++)add(s*13,s*(1.25+.5*i),2,.5,4.8+.3*(i+1),'step')
        span(s*17,0,6,14,8.4)
        pad('gravity',s*17.5,-s*3,8.4)
        add(0,s*20,5,1.2,2.7,'cap',2.4)
        lamp(s*5,0,3,12)
        for(const b of sides){
          opening(s*16,b*28,0,-b)
          add(s*12.75,b*25,1.5,14,8,'screen')
          add(s*17.25,b*14,5.5,2,7,'screen')
          stairs(s*10,b*21,0,-b)
          drum(s*7,b*14.5,.9,14)
          drum(s*6.5,b*7,1,14)
          pad('rocket',s*10,b*6,4.8)
          pad('sword',s*16,b*8)
          lamp(s*15,b*20)
          lamp(s*3,b*7,2.5,8)
          map.hazards.push({x:s*3.1,z:b*6.3,y:0,r:1.83,type:'stream'})
        }
      }
      pad('rocket',0,0)
      for(const s of sides){
        // A rood screen walls in the space under each cross gallery: a
        // corridor with a door and two windows to the nave, a door and a
        // shutter to the apse, and doors at both ends.
        const nave=s>0?'s':'n',apse=s>0?'n':'s'
        K.room({x:0,z:s*11,w:16,d:4,h:4.24,roof:false,open:[
          [nave,0,2,'door'],[nave,-4.5,2,'window'],[nave,4.5,2,'window'],
          [apse,-s*4.5,1.8,'door'],[apse,s*4.5,1.6,'shutter'],['e',0,1.8,'door'],['w',0,1.8,'door']]})
        // A side chapel fills each bay under the triforium. Its roof is a
        // balcony level with the gallery, joined by a short grate bridge.
        K.room({x:s*17,z:0,w:6,d:12,h:4.55,open:mirror(s,[
          ['w',3.5,1.8,'door'],['n',-1,1.8,'door'],['s',-1.6,1.6,'shutter'],['s',1.2,2,'window']])})
        K.catwalk(s*13,-s*3.5,2,3.4,4.8,'ns',false)
        // An organ loft over the back of each apse, climbed from the
        // aisle end, looks down on the sword and the altar.
        K.stairs(-s*11,s*29.35,s>0?'e':'w',12,1.8)
        K.catwalk(s*3,s*29.35,16,2.7,3.6,s>0?'se':'nw')
        // A fallen wind trunk from the organ is low cover in the apse.
        K.pipe(s*5.5,s*23.5,4,'x',.45,.45)
      }
      // A glass aisle crosses the nave between the galleries, over the fight.
      K.glass(0,0,16,2.4,4.8)
    }else if(canyon){
      // Follow the dry river through an S bend or cut back along the
      // sandstone shelves and boardwalk, above the two slot canyons.
      map.preview={x:-6,y:5.97,z:-9,yaw:.33,pitch:.021}
      for(const s of sides){
        add(s*32.5,0,1,64,16,'rim')
        add(0,s*32.5,64,1,16,'rim')
        add(0,s*27,6,10,11,'mesa')
        add(s*24,0,16,5,8,'mesa')
        add(s*11,s*9,23,8,4.8,'shelf')
        add(-s*16,s*12,9,12,7,'mesa')
        add(-s*8,s*5,3,5,3.6,'shelf')
        add(s*18,s*10,4,4,6,'mesa',4.8)
        // A rock arch over the slot canyon steps up to the long mesa.
        add(s*20,s*3.75,4,2.5,1.2,'shelf',5.2)
        pad('rocket',s*18.5,0,8)
        drum(-s*26.5,s*11,1.8,9,'hoodoo')
        drum(-s*26.5,s*11,1.2,2.4,'hoodoo',9)
        span(s*6.5,s*3.5,4,3)
        if(s===1)span(0,0,17,4)
        for(const a of sides)add(s*6.5+1.78*a,s*2.3,.31,.31,4.24,'timber')
        stairs(s*12,s*21,0,-s)
        pad('gravity',s*6.5,0,4.8)
        pad('sword',s*13,s*8,4.8)
        pad('rocket',s*6,s*18)
        pad('shotgun',s*27,s*7)
        pad('shotgun',s*11,-s*2)
        pad('gravity',s*2,s*3)
        lamp(s*11,0)
        lamp(s*23,-s*13)
        // An assay shack on the river bank. A plank grate runs from its roof
        // over the river path to the low shelf, and four steps climb from
        // there to the boardwalk.
        const shack=K.room({x:-4*s,z:17*s,w:8,d:6,open:mirror(s,[
          ['e',-1,1.8,'door'],['s',2,1.8,'window'],['s',-2,1.6,'shutter'],['w',0,2,'window']])})
        shack.stair(s>0?'n':'s',s)
        K.catwalk(-7.5*s,10.75*s,2,6.5,3.6,'ew')
        K.stairs(-8*s,4*s,s>0?'s':'n',4,2,3.6)
        // A mine timber to duck under, spanning the lane from the shelf to
        // the mesa. The long way round is past the stair.
        K.girder(-6*s,10*s,11,'x')
        map.hazards.push({x:s*14,z:s*1.5,y:0,r:1.3,type:'boost',dx:-s,dz:0})
        map.hazards.push({x:s*26,z:s*18,y:0,r:1.48,type:'boost',dx:0,dz:-s})
        for(const b of sides){
          opening(s*28,b*27,-s,0)
          add(s*22.5,b*22,19,2,7,'mesa')
          // A boulder narrows each camp to a three-metre gate.
          add(s*15,b*29,2,6,7,'mesa')
          pad('sword',s*9,b*27)
          lamp(s*14,b*25)
        }
      }
      for(const b of map.boxes.filter(b=>b.kind==='mesa'&&!b.r&&b.y+b.h/2>=7))
        drum(b.x,b.z,Math.min(b.w,b.d)*.4,4.4,'cap',b.y+b.h/2)
    }else{
      // Four swept wings enclosing a diamond-shaped observatory. The
      // opposing upper and lower gates preserve heading and momentum.
      map.preview={x:-8,y:5.82,z:-9,yaw:.47,pitch:.105}
      for(const s of sides){
        add(s*32.5,0,1,64,16,'rim')
        add(0,s*32.5,64,1,16,'rim')
      }
      for(const i of [0,1,2,3]){
        const a=[1,0,-1,0][i],b=[0,1,0,-1][i]
        const xy=(u,v)=>[u*a-v*b,v*a+u*b]
        const wall=(u,v,w,d,h,k='wall')=>add(...xy(u,v),a?w:d,a?d:w,h,k)
        const deck=(u,v,w,d)=>span(...xy(u,v),a?w:d,a?d:w)
        opening(...xy(-6,28),a,b)
        wall(-1.5,22,23,2,8)
        wall(-14,29,2,6,7)
        wall(6,29.5,2,5,7)
        wall(16,25,3,14,10)
        wall(13,30,3,4,7)
        wall(26,26,12,12,13,'dish')
        // Low block, then tall: a two-step climb to the lookout.
        wall(19,9,4,9,6)
        wall(-10.25,13.375,3.5,7.25,3)
        pad('shotgun',...xy(19,9),6)
        drum(...xy(26,26),2.4,2.6,'cap',13)
        wall(8,5,2,4,3)
        deck(0,10,4,12)
        stairs(...xy(10,14),-a,-b)
        // An instrument lab along the back wall. Its roof meets the stair
        // part way up, a door at each end and a window onto the lookout.
        const side=(du,dv)=>{const [x,z]=xy(du,dv);return x>.5?'e':x<-.5?'w':z>.5?'n':'s'}
        const lab=(u,v,w,d,open)=>K.room({x:xy(u,v)[0],z:xy(u,v)[1],w:a?w:d,d:a?d:w,
          open:open.map(([s,at,span,type])=>{
            const n={n:[0,1],s:[0,-1],e:[1,0],w:[-1,0]}[s],ws=side(...n),o=xy(...(n[0]?[0,at]:[at,0]))
            return [ws,ws==='n'||ws==='s'?o[0]:o[1],span,type]
          })})
        lab(8.75,18.5,11.5,5,[['w',-1.3,1.4,'shutter'],['e',-1.4,1.6,'door'],['s',3.5,2,'window']])

        pad('gravity',...xy(0,7),4.8)
        pad('sword',...xy(-15,17))
        pad('shotgun',...xy(11,26))
        pad('rocket',...xy(-5,5))
        lamp(...xy(1,24))
        lamp(...xy(-6,5))
        lamp(...xy(5,15))
        map.hazards.push({type:'portal',x:xy(-5,15)[0],z:xy(-5,15)[1],y:0,r:1.38,to:(i^2)*2+1,hue:i})
        map.hazards.push({type:'portal',x:xy(0,13)[0],z:xy(0,13)[1],y:4.8,r:1.38,to:(i^2)*2,hue:i^2})
      }
      // The crossing under the orrery is glass: watch the floor below.
      K.glass(0,0,8,8,4.8)
      pad('rocket',0,0)
    }
    // Keep the first two seats on opposite sides in a duel.
    const opposite=choir||canyon?3:2
    const swap=map.spawns[1]
    map.spawns[1]=map.spawns[opposite]
    map.spawns[opposite]=swap
    const portalHue=['#ffac48','#4cffcb','#ff5587','#44baff']
    return map
    function ring(g,x,y,z,r,w,c,mat,segments=16,phase=0,tilt=0){
      const at=i=>{
        const a=phase+i*2*PI/segments
        return [x+r*cos(a),y+r*sin(a)*sin(tilt),z+r*sin(a)*cos(tilt)]
      }
      for(let i=0;i<segments;i++)g.bar(at(i),at(i+1),w,w,c,mat)
    }
    function animate(g,t){
      for(const h of map.hazards){
        const {x,y,z}=h
        if(choir){
          for(let j=0;j<17;j++){
            const u=(t*1.14+j*.161)%1,a=j*2.4+t+u,sz=.002+.083*sin(PI*u)
            g.box(x+1.47*cos(a),6.2*u,z+1.47*sin(a),sz,sz*4,sz,'#61fcff',4,a)
          }
        }else if(canyon){
          for(let j=0;j<7;j++){
            const u=(t*1.68+j/7)%1,d=4*u-.8,l=.8*sin(t+j*4)
            g.box(x+h.dx*d+h.dz*l,.12+.23*u,z+h.dz*d-h.dx*l,.04+.55*abs(h.dx),.03,.04+.55*abs(h.dz),'#fff184',4)
          }
        }else{
          for(let j=0;j<10;j++){
            const a=t*2.3+j*.628,u=(j*.1+t*.52)%1
            g.box(x+1.3*sin(a),y+u*2.3,z+1.3*cos(a),.11,.11,.11,portalHue[h.hue],4,a,.785)
          }
        }
      }
      if(!choir&&!canyon)for(const s of sides){
        const a=t*.6*s
        g.group([0,12.8,0],a,.34*s,.58,1,()=>{
          ring(g,0,0,0,4.65,.085,'#ffefbd',4,32)
          g.cyl(4.65,0,0,.39,0,.69,6,'#ffd66d',4)
          g.cyl(4.65,-.69,0,0,.39,.69,6,'#ff8d42',4)
        })
      }
    }
    function draw(g){
      const B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g)
      const dark=choir?'#123b45':canyon?'#563126':'#191833'
      const edge=choir?'#b98b4c':canyon?'#bb5a36':'#6f70a0'
      const light=choir?'#66f5de':canyon?'#ffcf59':'#ae9bff'
      const stone=choir?'#3c7577':canyon?'#d56843':'#424766'
      for(const b of map.boxes){
        const {x,y,z,w,d,h,kind:k}=b,H=y+h*.5
        if(k==='cap'||k==='kit')continue
        if(b.r){round(b);continue}
        if(k==='floor'){
          B(x,y,z,w,h,d,choir?'#305155':canyon?'#df975e':'#48446e',choir?1:canyon?0:9)
        }else if(k==='step'||k==='bridge'){
          B(x,y,z,w,h,d,choir?'#7b988a':canyon?'#b77a4e':'#a0a8c7',choir?1:canyon?3:9)
          B(x,H-(k==='step'?.157:.108),z,w+.036,.096,d+.036,k==='step'?edge:light,k==='step'?2:4)
          if(k==='bridge'){
            B(x,H-.442,z,w+.094,.164,d+.094,dark,2)
            const long=w>d,l=long?w:d
            for(const s of sides)for(let i=-l/2+.7;i<l/2;i+=1.2){
              B(x+(long?i:s*(w/2-.15)),H+.012,z+(long?s*(d/2-.15):i),long?.76:.11,.022,long?.11:.76,edge,2)
            }
          }
        }else if(k==='rim'){
          B(x,1.05,z,w,2.1,d,dark,2)
          B(x,2.11,z,w+.12,.116,d+.12,edge,2)
          for(const i of [-30,-18,-6,6,18,30]){
            B(x||i,8,z||i,.26,16,.26,dark,2)
            B(x||i,16.15,z||i,.28,.37,.28,light,4)
          }
          for(let j=3;j<=15;j+=3)B(x,j,z,w,.033,d,light,4)
        }else if(k==='timber'){
          B(x,y,z,w,h,d,dark,3)
        }else if(choir){
          B(x,y,z,w,h,d,k==='altar'?'#bfac7e':stone,1)
          if(k==='aisle'||k==='organ')continue
          B(x,.26,z,w+.115,.52,d+.115,dark,2)
          B(x,.548,z,w+.168,.066,d+.168,edge,2)
          B(x,H-.28,z,w+.3,.37,d+.3,edge,2)
          B(x,H-.66,z,w+.09,.13,d+.09,light,4)
          if(k==='pillar'){
            for(const a of sides)for(const b of sides){
              const xx=x+a*w*.46,zz=z+b*d*.46
              C(xx,6.93,zz,.229,.136,12.83,8,dark,2)
              C(xx,2.67,zz,.216,.208,3.8,8,edge,2)
            }
          }
        }else if(canyon){
          // Faceted layers break up the silhouette of the slot canyon.
          B(x,y,z,w,h,d,stone)
          for(let i=1;i<7;i++){
            const lip=.035+i*.016
            B(x,H-h*i/7,z,w+lip,h*(i%2?.043:.089),d+lip,['#a63e31','#ce6044','#f7a956'][i%3])
          }
          B(x,H-.15,z,w+.16,.223,d+.16,'#eba165')
          if(k==='mesa'&&H>=7){
            const sign=x*z<0?1:-1
            C(x,H+1.04,z,Math.min(w,d)*.45,Math.min(w,d)*.32,2.26,6,'#b54d3c')
            cactus(x+.48*sign,H+2.09,z,sign)
          }
        }else{
          B(x,y,z,w,h,d,stone,9)
          B(x,.539,z,w+.07,1.07,d+.07,dark,2)
          B(x,1.09,z,w+.084,.074,d+.084,light,4)
          B(x,H-.322,z,w+.098,.362,d+.098,edge,2)
          B(x,H-.156,z,w+.124,.075,d+.124,'#ffce80',4)
          if(h>4)for(const u of sides)for(const v of sides){
            const xx=x+u*(w*.5-.21),zz=z+v*(d*.5-.21)
            B(xx,y,zz,.59,h+.084,.59,dark,2)
            B(xx,H*.73,zz,.613,.83,.613,edge,2)
          }
          if(k==='dish')dish(x,H,z)
        }
      }
      function round({x,y,z,r,h}){
        const H=y+h/2,low=y-h/2
        if(choir){
          C(x,y,z,r,r,h,16,stone,1)
          C(x,.26,z,r+.1,r+.1,.52,16,dark,2)
          C(x,.548,z,r+.14,r+.14,.066,16,edge,2)
          C(x,H-.28,z,r+.26,r+.12,.37,16,edge,2)
          C(x,H-.66,z,r+.05,r+.05,.13,16,light,4)
          for(let i=0;i<8;i++)C(x+(r+.02)*sin(i*PI/4),6.93,z+(r+.02)*cos(i*PI/4),.12,.09,12.83,6,dark,2)
        }else{
          // Wind-cut hoodoo: stacked, slightly offset bands of sandstone.
          const n=Math.max(2,Math.round(h/1.5))
          for(let i=0;i<n;i++){
            const t=h/n,wob=.12*sin(i*2.3+x)
            C(x,low+(i+.5)*t,z,r-(i%2?.02:.14),r-(i%2?.14:.02)+wob*.3,t+.01,10,['#d56843','#ce6044','#a63e31'][i%3])
          }
          C(x,H-.1,z,r+.08,r+.03,.2,10,'#eba165')
        }
      }
      if(choir)cathedral()
      else if(canyon)desert()
      else orrery()
      for(const h of map.hazards){
        const {x,y,z,r}=h
        const col=choir?light:canyon?'#ffe261':portalHue[h.hue]
        if(canyon){
          g.group([x,.04,z],Math.atan2(h.dx,h.dz),0,0,1,()=>{
            B(0,0,0,2.72,.06,3.2,dark,2)
            for(const a of sides){
              B(1.25*a,.035,0,.095,.05,3.08,col,4)
              for(const q of [-1,0,1])L([a*.84,.083,q-.34],[0,.083,q+.24],.23,.045,col,4)
            }
          })
          continue
        }
        C(x,y+.042,z,r,r,.072,20,dark,2)
        C(x,y+.084,z,r*.81,r*.81,.034,20,choir?'#118887':'#252249',8)
        ring(g,x,y+.11,z,r*.94,.082,col,4,20)
        ring(g,x,y+.133,z,r*.57,.047,col,4,12)
        if(choir)for(let j=0;j<8;j++){
          const a=j*PI/4
          C(x+r*.84*cos(a),y+.31,z+r*.84*sin(a),.115,0,.486,6,col,4)
        }
        if(!choir)for(let j=0;j<=h.hue;j++)B(x+(j-h.hue/2)*.285,y+.138,z,.152,.045,.621,col,4)
      }
      function cathedral(){
        const gold='#d9ad60',ivory='#fff6be'
        // Twin pipe organs frame a radial stained-glass window.
        for(const s of sides)g.group([0,0,32*s],s<0?PI:0,0,0,1,()=>{
          C(0,8,-.08,5.7,5.7,.14,24,dark,2,PI/2)
          for(let j=0;j<12;j++){
            const a=PI*j/6
            const P=(u,r)=>[sin(u)*r,8+cos(u)*r,-.21]
            const c=['#36c8d1','#f8974a','#30a29f','#6ddbca'][j%4]
            for(const b of sides){
              const q=P(a,.94),r=P(a+b*.235,3),t=P(a,5.16)
              g.tri(q,r,t,c,4);g.tri(q,t,r,c,4)
              L(r,t,.095,.086,gold,2)
            }
          }
          ring(g,0,8,-.26,5.38,.19,gold,2,24,0,PI/2)
          ring(g,0,8,-.31,1.15,.14,ivory,4,12,0,PI/2)
          C(0,8,-.246,.8,.8,.18,12,ivory,4,PI/2)
          for(const a of sides)for(let j=0;j<16;j++){
            const x=a*(6.2+j*.846),h=9+4*cos(j*.53)
            C(x,h*.5,-.47,.39,.39,h,10,gold,2)
            C(x,h,-.47,.41,.41,.188,10,dark,2)
            B(x,2.2,-.855,.355,1.03,.045,dark)
            B(x,2.65,-.905,.37,.063,.06,light,4)
          }
        })
        for(const s of sides){
          for(let j=-4;j<=4;j++){
            const z=j*7
            B(19.95*s,7.51,z,.28,15.12,1.16,dark,1)
            B(19.73*s,7.24,z,.216,13.82,.27,gold,2)
            if(j===4)continue
            for(const a of [-1,0,1]){
              B(19.944*s,7.5,z+3.5+a*1.24,.17,8.5-abs(a)*2,1.08,a?light:ivory,4)
              B(19.766*s,7.5,z+3.5+a*1.24,.117,8.86-abs(a)*2,.075,dark,2)
            }
          }
        }
        for(const z of [-14.5,-7,7,14.5]){
          // Clustered vault ribs sit overhead, beyond combat reach.
          for(const s of sides){
            const p=i=>[s*6.88*cos(i*PI/14),13.66+5.6*sin(i*PI/14),z]
            for(let i=0;i<7;i++)L(p(i),p(i+1),.49,.47,gold,2)
            L([s*6.93,13.72,z],[s*20,17.3,z],.69,.65,dark,2)
          }
          C(0,17.58,z,.12,.12,3.74,6,gold,2)
          C(0,15.38,z,.49,.1,.94,8,ivory,4)
          C(0,14.53,z,.09,.49,.76,8,light,4)
        }
        for(const z of [-20,20]){
          for(const s of sides)C(1.96*s,3.76,z,.55,.072,2.63,6,gold,2)
          C(0,3.35,z,.6,0,1.95,8,light,4)
        }
      }
      function cactus(x,y,z,s){
        g.group([x,y,z],s*.67,0,0,.96,()=>{
          const green='#477653'
          C(0,1.43,0,.237,.159,2.86,6,green)
          for(const a of sides){
            const v=1.23+.37*s*a
            L([0,v,0],[a*.73,v+.24,0],.235,.24,green)
            C(a*.73,v+.63,0,.15,.097,.96,7,green)
          }
        })
      }
      function desert(){
        for(let j=0;j<28;j++){
          const a=PI*j/14,r=(45+j%3*4)/Math.max(abs(cos(a)),abs(sin(a)))
          const x=r*cos(a),z=r*sin(a),h=12+7*cos(5*j)+6*sin(2*j)
          C(x,h/2-4,z,11,4.8,h+8,7,'#9b4335')
          C(x,h+.91,z,5.15,5.53,2,7,'#c45b36')
          C(x,h+2.3,z,5.6,5.12,.95,7,'#f5a267')
        }
        for(const s of sides){
          // Wind pumps on the mesas turn the riverbank into a mining town.
          const x=s*24,z=0
          for(const a of sides)for(const b of sides){
            L([x+1.76*a,8,z+1.48*b],[x+.45*a,16,z+.45*b],.3,.3,dark,3)
            L([x+1.27*a,10,z+1.18*b],[x-.74*a,14,z+.74*b],.15,.15,edge,3)
          }
          C(x,16,-.98,.55,.55,2.42,8,dark,2,PI/2)
          for(let i=0;i<12;i++)g.group([x,16,-1.84],0,0,i*PI/6,1,()=>{
            B(0,2,0,.095,4,.115,dark,2)
            B(.04,3.77,.064,1.14,2.17,.116,i%2?'#e0d6b4':'#932e21',2,0,0,-.19)
          })
          for(const a of sides){
            const x=s*8,z=a*9
            L([x,10,z],[s*18,14,z+a*7],.055,.055,dark)
            for(let j=1;j<9;j++){
              const c=j%2?'#e53a31':'#ffca57',v=j/10
              C(x+s*10*v,9.54+4*v,z+a*7*v,0,.48,.96,3,c,4)
            }
          }
        }
      }
      function dish(x,y,z){
        C(x,y+1.89,z,2.6,1,4.02,8,dark,2)
        g.group([x,y+3.92,z],Math.atan2(x,z),-.78,0,1,()=>{
          C(0,1.15,0,1.18,5.4,2.35,16,'#d6e2ef',2)
          C(0,2.43,0,5.38,5.38,.191,16,light,4)
          C(0,2.55,0,4.83,4.83,.112,16,edge,9)
          for(const s of sides)L([s*4.5,2.6,0],[0,6.32,0],.135,.135,dark,2)
          C(0,6.3,0,.348,.348,.41,8,'#ffa455',4)
        })
      }
      function orrery(){
        // A hollow orrery above the central cruciform walkway.
        for(let j=-5;j<=5;j++){
          const a=j*PI/12,r=2.42*cos(a)
          C(0,12.8+2.42*sin(a),0,r,r,.083,24,'#ffbf69',4)
        }
        ring(g,0,12.8,0,3.81,.118,edge,2,36,0,PI/2)
        ring(g,0,12.8,0,3.22,.081,light,4,36,0,.68)
        for(const a of sides){
          const x=34*a,z=38*a
          C(x,22,z,0,11,11,20,'#584693')
          C(x,33,z,11,0,11,20,'#9865d7')
          g.group([x,27.5,z],0,.13,.29,1,()=>ring(g,0,0,0,16,.34,'#ffad78',4,36))
        }
      }
    }
  }
  // Atlas arenas use an architectural plan per map, with lighting, navigation
  // and combat all referring to the same walkable surfaces. No room generator.
  function atlas(id){
    const {PI,sin,cos,abs,hypot,min,max}=Math
    const themes=[
      // Name, floor, wall, shadow, metal, glow, viewer x/y/z and yaw/pitch.
      ['Sky Temple','#e6d3a8','#ebd9b7','#685342','#c78231','#93ffff',-10.6,6.97,-15,.347,.069],
      ['Tomb of the Sun','#826142','#af7543','#422629','#db9635','#ffbc52',19.5,3.2,-15,-.98,-.05],
      ['Hollow House','#624135','#8b404c','#2e1726','#ba8344','#6affbf',-7,2.2,-13,.29,.12],
      ['Starliner','#34465a','#7c95ad','#192233','#f6ac4d','#71e4ff',-8.7,8.58,-16,.28,-.141],
      ['Open Wide','#c0dede','#f5eeea','#386076','#119dab','#ff67a4',-7,4.67,-7.8,.36,.103],
      ['Cold Storage','#273954','#192540','#111520','#445678','#61ff9b',-11.4,6.12,-3.44,.91,.052],
      ['Inferno','#4b373a','#452934','#251522','#9b4934','#ff5121',-9,6.33,-18,.28,.078],
      ['The Pit','#d99a5e','#a75436','#572625','#be8742','#ffcd72',-9,5.9,-15,.38,.08],
      ['Hexspire','#6d648f','#51457c','#271b3c','#bb834f','#fc72ff',-10,5.5,-15,.42,.08],
      ['Mirewood','#36544c','#755644','#302e26','#96835a','#dfff66',-8,4.18,-10,.47,.04],
      ['The Press','#475466','#23616a','#17212f','#f08236','#8fffe5',-5,6.9,-18,.25,-.18]
    ]
    const [name,floor,wall,dark,trim,glow,x,y,z,yaw,pitch]=themes[id-9]
    // Footprint and headroom differ per arena: cramped tombs and server
    // aisles, open trays and courts, and tall keeps and temples.
    const indoor=[10,11,12,13,14,19].includes(id)
    const E=[36,30,32,36,40,32,40,38,36,38,34][id-9],H=[22,9,12,15,14,12,20,20,22,18,14][id-9]
    const map={name,preview:{x,y,z,yaw,pitch},extent:E,ceiling:H,boxes:[],pickups:[],spawns:[],lights:[],hazards:[],draw,animate}
    const surface=[9,10,15,16,17].includes(id)?1:[11,18].includes(id)?3:9
    const K=kit(map,{wall,trim,dark,glow,floor,mat:surface})
    const A=(x,z,w,d,h,k='wall',base=0)=>map.boxes.push({x,z,w,d,h,y:base+h/2,kind:k})
    // Upright drums give round towers, columns and platforms.
    const D=(x,z,r,h,k='column',base=0)=>map.boxes.push({x,z,w:2*r,d:2*r,r,h,y:base+h/2,kind:k})
    // A curved wall is a row of overlapping posts. Angles turn clockwise from north.
    const arc=(cx,cz,R,from,to,h,k='post',r=1,base=0)=>{
      const n=max(1,Math.ceil(abs(to-from)*R/(1.2*r)))
      for(let i=0;i<=n;i++){
        const a=from+(to-from)*i/n
        D(cx+R*sin(a),cz+R*cos(a),r,h,k,base)
      }
    }
    const pad=(type,x,z,y=0)=>map.pickups.push({x,z,y,type})
    const lamp=(x,z,y=3,r=11)=>map.lights.push({x,z,y,r})
    const bridge=(x,z,w,d,h=4.8)=>A(x,z,w,d,.58,'bridge',h-.58)
    const stair=(x,z,u,v,n=16,w=5,base=0)=>{
      for(let i=0;i<n;i++){
        const l=(i+.5)*.5
        A(x+l*u,z+l*v,u?.5:w,v?.5:w,base+(i+1)*.3,'step')
      }
    }
    // Stacked rings under a tree canopy or a conical roof: radius, from, to.
    const crown=b=>{
      const top=b.y+b.h/2,r=b.r
      if(top>=H-.5)return []
      if(b.kind==='tree')return [[4.4,top-.75,top+.95],[3,top+.95,top+2.75]]
      if(b.kind==='turret')return [[r*1.2,top-.3,top+r*.8],[r*.72,top+r*.8,top+r*1.7],[r*.3,top+r*1.7,top+r*2.5]]
      if(b.kind==='spire')return [[r*.7,top,top+r*.8],[r*.36,top+r*.8,top+r*1.7]]
      return []
    }
    const hazard=(type,x,z,r,y=0,other={})=>map.hazards.push({type,x,z,r,y,...other})
    const pair=(x,z,xx,zz,color,y=0)=>{
      const i=map.hazards.length
      hazard('portal',x,z,1.6,0,{to:i+1,color})
      hazard('portal',xx,zz,1.6,y,{to:i,color})
    }
    // Gates, updrafts and conveyors share their exact player prediction
    // with the small arenas. Jump springs, ice and lava are engine hazards.
    map.traverse=travel(map)
    const spawn=(x,z,u,v)=>{
      map.spawns.push({x,z,y:0,yaw:Math.atan2(u,v)})
      pad('pistol',x+u*3,z+v*3)
    }
    // Quarter turns about the centre: a metres outward, b metres to the left.
    const turns=[0,2,1,3].map(i=>{
      const u=[1,0,-1,0][i],v=[0,1,0,-1][i]
      return {u,v,at:(a,b)=>[a*u-b*v,a*v+b*u],
        wall:(a,b,la,lb,h,k,base)=>A(a*u-b*v,a*v+b*u,u?la:lb,u?lb:la,h,k,base)}
    })
    A(0,0,2*E,2*E,1,'floor',-1)
    if(indoor)A(0,0,2*E,2*E,1,'canopy',H)
    for(const s of sides){
      A((E+.5)*s,0,1,2*E+2,H,'rim')
      A(0,(E+.5)*s,2*E,1,H,'rim')
    }
    // The first two seats always enter from opposite entrances. Each seat
    // starts in a short bay that shows one lane and the first weapon only.
    if(id===9){
      // A stepped ziggurat under open sky. Stairs wind up three terraces to
      // the summit and thermals at the corners lift to the pavilion roofs.
      A(0,0,28,28,3,'terrace');A(0,0,18,18,6,'terrace');A(0,0,9,9,9,'terrace')
      for(const {u,v,at,wall} of turns){
        spawn(...at(32,8),v,-u)
        wall(28.25,5,1.5,12,6,'screen')
        wall(31.75,11.75,8.5,1.5,6,'screen')
        wall(32.25,-8,7.5,1.5,6,'screen')
        lamp(...at(26,-4),4)
      }
      for(const s of sides){
        stair(0,19*s,0,-s,10,6)
        stair(10.25*s,-1*s,0,s,10,2.5,3)
        stair(-6*s,5.6*s,s,0,10,2.2,6)
        pad('gravity',6.5*s,6.5*s,6)
        pad('sword',-11.5*s,11.5*s,3)
        pad('shotgun',25*s,-25*s,6)
        pad('rocket',25*s,25*s)
        pad('sword',25*s,-25*s)
        D(-20*s,31*s,1.5,2.4,'urn')
        // Openings are written for the +x and +z quarters and turned
        // half way round for the opposite pair.
        const R=o=>o.map(([side,at,w,t])=>[s>0?side:reverse[side],at*s,w,t])
        // A gatehouse is built against each flank of the lowest terrace,
        // its roof level with the terrace. The ring walk passes through its
        // offset doors or around the outside past a stair to the roof.
        const gate=K.room({x:18.5*s,z:0,w:9,d:10,h:2.75,open:R([
          ['n',-2.5,1.8,'door'],['n',2,2,'shutter'],['s',2,1.8,'door'],
          ['s',-2.5,2,'window'],['e',2.5,2,'window']])})
        gate.stair(s>0?'e':'w',-s)
        A(18.5*s,0,1.6,3,1.1,'altar')
        // Two shrines flank the great stair, each with an altar inside and
        // a grate walk from its roof back onto the terrace. The ring walk
        // squeezes under the walks between the shrines and the terrace.
        const west=K.room({x:-9.5*s,z:20.5*s,w:9,d:7,h:2.75,open:R([
          ['s',2,1.8,'door'],['s',-2.5,2,'window'],['n',2.5,1.8,'door'],
          ['e',0,2,'shutter'],['w',0,2,'window']])})
        west.stair(s>0?'n':'s',-s)
        A(-10*s,21*s,3,1.2,1.1,'altar')
        K.catwalk(-11*s,15.5*s,2,3,3,'ew',false)
        const east=K.room({x:12*s,z:22.5*s,w:6,d:6,h:2.75,open:R([
          ['w',0,1.8,'door'],['s',-1.5,2,'window'],['e',1.2,2,'shutter']])})
        east.stair(s>0?'n':'s',s)
        A(12*s,23.2*s,1.2,2.2,1.1,'altar')
        K.catwalk(12*s,16.75*s,2,5.5,3,'ew',false)
        lamp(0,s*16,7,13)
        for(const t of sides){
          hazard('stream',17*s,17*t,1.9,0,{top:7.5})
          bridge(25*s,25*t,9,9,6)
          for(const a of sides)for(const b of sides)D(25*s+3.2*a,25*t+3.2*b,1.1,5.42,'column')
          D(18.5*s,11*t,1.3,11,'column')
          D(23.5*s,11*t,1.3,11,'column')
          A(21*s,11*t,8.6,3.4,2.9,'cap',11)
          pad('sword',21*s,11*t)
          // Sky bridges at the height of the second terrace run from every
          // pavilion roof, so the roofs are reached on foot as well as on the
          // thermals. Glass spans cross the shrine sides and grate spans
          // thread between the colonnade columns on the gatehouse sides.
          if(s===t){
            K.glass(14.25*s,22*s,12.5,2,6)
            K.glass(7*s,16*s,2,14,6)
            for(const [x,z] of [[19.5,22],[16.5,22],[7,22],[7,16.5]])K.put('post',x*s,z*s,.3,.3,0,5.9,{r:.15})
          }else{
            K.catwalk(21*s,-14.25*s,2,12.5,6,'ew')
            K.catwalk(21*s,-7*s,2,2,6,s>0?'en':'ws',false)
            K.catwalk(14.5*s,-7*s,11,2,6,'ns',false)
            for(const x of [19.6,14.5])K.put('post',x*s,-7.8*s,.3,.3,0,5.85,{r:.15})
          }
        }
      }
      pad('rocket',0,0,9)
      lamp(0,0,12,14)
    }else if(id===10){
      // A round sun vault ringed by a fire moat, an ambulatory and four
      // doglegged burial galleries. Low ceilings and short sight lines.
      for(let i=0;i<4;i++)arc(0,0,10,PI/4+i*PI/2+.23,PI/4+(i+1)*PI/2-.23,H,'post',1)
      for(let i=0;i<6;i++){
        const w=9-i,h=.3*(i+1)
        for(const s of sides){
          A(s*(w/2-.25),0,.5,w,h,'step')
          A(0,s*(w/2-.25),w-1,.5,h,'step')
        }
      }
      A(0,0,3,3,2.1,'altar')
      pad('gravity',0,0,2.1)
      lamp(0,0,5,12)
      for(const s of sides){
        hazard('lava',s*6.9,0,1.9)
        hazard('lava',0,s*6.9,1.9)
      }
      for(const {u,v,at,wall} of turns){
        spawn(...at(26,-25),-v,u)
        wall(22.25,-23.5,1.5,13,H,'cartouche')
        wall(26.5,-11,7,1.5,H,'cartouche')
        wall(15,0,1.5,23,H,'wall')
        wall(22.25,-1.5,1.5,7,H,'wall')
        wall(22.25,9.5,1.5,11,H,'wall')
        wall(26.5,10,2.6,1.6,1.4,'tomb')
        wall(18.6,-12,1.6,3.4,1.4,'tomb')
        D(...at(19,17.8),.95,H,'column')
        // A gate closes each gallery: climb through the window or crawl
        // under the half-dropped portcullis beside it.
        const gate=(a,la,part,base=0,top=H)=>K.put(part,...at(a,9),u?la:.3,u?.3:la,base,top-base,{side:u?'n':'e'})
        gate(16.025,.55,'wall');gate(17.4,2.2,'sill',0,pane.sill);gate(17.4,2.2,'lintel',pane.top);gate(18.9,.8,'wall')
        gate(20.3,2,'shutter',duck,pane.top);gate(20.3,2,'wall',pane.top);gate(21.4,.2,'wall')
        pad('shotgun',...at(26.5,4))
        pad('sword',...at(18.6,-3))
        pad('rocket',...at(12.6,0))
        lamp(...at(25,-18),3,10)
        lamp(...at(19,8),3,10)
      }
    }else if(id===11){
      // Rooms open off a galleried ballroom. A ring of columns fills the
      // entrance hall and each study hides a gate to the far balcony.
      bridge(0,13,28,6)
      A(0,17,34,2,H,'clock')
      A(0,25,8,14,H,'shelf')
      for(let i=0;i<8;i++)D(6.5*sin(i*PI/4+PI/8),-23+6.5*cos(i*PI/4+PI/8),.9,H,'column')
      D(0,-23,2.6,1.2,'dais')
      pad('gravity',0,-23,1.2)
      pad('rocket',0,3)
      lamp(0,3,5,13)
      lamp(0,-23,5,12)
      for(const s of sides){
        bridge(s*11,2,6,16)
        stair(s*11,-14,0,1,16,6)
        A(s*15,-25,2,14,H,'shelf')
        A(s*15,-5.5,2,17,H,'shelf')
        A(s*15,11,2,10,H,'shelf')
        // North library, east gallery with a mezzanine and the south study.
        spawn(s*28,27,-s,0)
        A(s*26,23.25,12,1.5,H,'shelf')
        A(s*26,31,12,2,H,'shelf')
        A(s*11,24,2,6,3,'shelf')
        spawn(s*28,-28,0,1)
        A(s*24.25,-26.5,1.5,11,H,'shelf')
        A(s*26,-12,12,2,H,'shelf')
        A(s*18.5,-21,5,2,3,'shelf')
        bridge(s*29,-.75,6,20.5)
        stair(s*29,17.5,0,-1,16,6)
        D(s*26.6,8.4,.6,4.22,'column')
        D(s*8.6,-5.4,.6,4.22,'column')
        D(s*8.6,9.4,.6,4.22,'column')
        A(s*21,9,2,6,9,'shelf')
        A(s*5,-12,2,2,2.9,'clock')
        pad('rocket',s*11,2,4.8)
        pad('shotgun',s*29,2,4.8)
        pad('sword',s*21,3)
        pad('shotgun',s*8,21)
        pad('sword',s*9,13,4.8)
        lamp(s*23,8)
        lamp(s*22,-16)
        lamp(s*16,26)
        pair(s*19,-26,-s*4,13,s>0?'#5fffc6':'#ff69a9',4.8)
        // A glass-roofed conservatory under the east gallery: anyone crossing
        // its skylight from the mezzanine is in view of the room below.
        K.room({x:s*22,z:-4,w:8,d:7,h:4.7,roof:false,open:[[s>0?'w':'e',0,2.4,'window'],
          ['n',-1*s,1.6,'door'],[s>0?'e':'w',1.5,2,'shutter']]})
        K.glass(s*22,-4,8,7,4.8)
        // Glass walks from the card room roof to each ballroom mezzanine.
        K.glass(s*6,-4,4,3,4.8)
      }
      // A card room stands in the middle of the ballroom. Its roof is a
      // landing between the mezzanines, high over the dance floor.
      K.room({x:0,z:-4,w:8,d:8,h:4.55,open:[['n',0,3,'window'],['s',0,1.8,'door'],
        ['e',2,1.6,'door'],['w',-2,1.8,'shutter']]})
    }else if(id===12){
      // A long hull with a rounded bow. Hangar floor, flight deck and the
      // tops of the engine cores and bridge stack three levels of fighting.
      arc(0,14,22.4,-PI/2,PI/2,H,'hull',1.3)
      for(const s of sides){
        A(s*29.5,22.5,15,27,H,'rim');A(s*29.5,-10,15,26,H,'rim');A(s*29.5,-32.5,15,7,H,'rim')
        A(s*34,6,6,6,H,'rim');A(s*34,-26,6,6,H,'rim')
        spawn(s*27,6,-s,0)
        spawn(s*27,-26,-s,0)
        A(s*13,7,2,10,7,'bulkhead')
        A(s*12,-26,2,9,7,'bulkhead')
        // Side catwalks, cross decks and the engine cores between them.
        bridge(s*19,-7,6,34,4.5)
        stair(s*19,17.5,0,-1,15,6)
        bridge(s*10.5,-12,11,4,4.5)
        bridge(s*10.5,2,11,4,4.5)
        A(s*11,-5,6,10,9,'core')
        hazard('jump',s*11,-12.4,1.2,4.5)
        hazard('boost',s*19,-19,1.6,0,{dx:0,dz:1})
        A(s*19,-21.75,6,1.5,3.92,'bulkhead')
        A(s*8,-19,3,5,2.6,'cargo')
        D(s*9,14,1.6,3,'tank')
        D(s*15,-33,2.4,6,'tank')
        pad('shotgun',s*11,-5,9)
        pad('sword',s*19,-7,4.5)
        pad('gravity',s*8,9)
        pad('sword',s*9,-27)
        lamp(s*17,6,3,12)
        lamp(s*17,-24,3,12)
        lamp(s*8,-6,7,12)
      }
      map.spawns.splice(0,4,...[0,3,2,1].map(i=>map.spawns[i]))
      // The keel walk has a glass deck over the hangar office: fighters on
      // it are seen from the office below and can be dropped into it by
      // shooting the glass out.
      bridge(0,-14,10,16,4.5)
      bridge(0,11.5,10,15,4.5)
      K.glass(0,-1,10,10,4.5)
      K.room({x:0,z:-1,w:10,d:10,h:4.4,roof:false,open:[['n',-2,1.6,'door'],['s',-2.5,1.6,'door'],
        ['e',-2.5,2.4,'shutter'],['w',-1.5,1.6,'door'],['w',2.5,2.4,'window']]})
      for(const s of sides){
        // Crew cabins in the bow. The roof is a landing off the keel walk,
        // with a stair down the outboard wall.
        const cabin=K.room({x:11*s,z:21,w:6,d:7.5,h:4.25,open:[[s>0?'w':'e',-1,1.6,'door'],
          ['s',1*s,2,'window'],['n',-1*s,2,'window']]})
        cabin.stair(s>0?'e':'w',-1,1.8)
        K.catwalk(6.5*s,18,3,2,4.5,'ns')
        // A crawl duct beside the stern stair and coolant runs under the cross decks.
        K.duct(7*s,-29,6,'z')
        K.pipe(10.5*s,-12,8,'x',.42,.42)
      }
      stair(0,-29.5,0,1,15,8)
      A(0,23,12,8,9,'core')
      hazard('jump',0,17.4,1.2,4.5)
      pad('rocket',0,23,9)
      pad('gravity',0,7,4.5)
      pad('shotgun',0,-12)
      pad('rocket',0,10)
      lamp(0,24,11,12)
      lamp(0,0,7,14)
    }else if(id===13){
      // Tiny players on an oversized dental tray. Two molar arcs enclose
      // an open bite, crossed by a toothbrush and a pair of slick spills.
      for(const [s,t] of corners){
        spawn(34*s,33*t,-s,0)
        A(33*s,29*t,14,2,6.7,'screen')
        A(20.5*s,33*t,3,6,5,'case')
        A(27*s,38*t,26,4,6.7,'case')
        lamp(17*s,33*t)
      }
      for(const s of sides){
        A(0,s*34.5,6,11,8,'screen')
        A(s*35,0,10,4,7,'screen')
        for(let j=-2;j<=2;j++){
          const z=s*(j===0&&s<0?24:17-j*j*2.15)
          A(j*9,z,5.6,5.6,6+(j%2?2:0),'tooth')
          A(j*9,z,5.2,5.2,.48,'cap',6+(j%2?2:0))
        }
        // Pill bottles, cotton rolls and a rinse cup stand around the tray.
        D(29*s,7*s,2.4,3.2,'bottle')
        D(28*s,-15.5*s,1.5,2.4,'roll');D(29*s,-18.2*s,1.5,2.4,'roll');D(27.8*s,-20.9*s,1.5,2.4,'roll')
        D(-19*s,9*s,3.4,1.2,'tray')
        hazard('ice',s*10,0,4.7)
        pad('rocket',s*19,-s*20)
        pad('gravity',s*5,s*22)
        lamp(0,s*12)
        lamp(s*24,s*6)
      }
      bridge(0,0,4,26,3.6)
      stair(0,-19,0,1,12,4)
      A(0,9.5,3.7,5,3.02,'brush')
      A(0,4,8,8,2,'cap',9)
      pad('shotgun',0,6,3.6)
      pad('shotgun',0,-8,3.6)
      for(const s of sides){
        // A sterilizer room in each open quarter: a door and a window to
        // the middle, a shutter to duck under and a stair to the roof.
        const room=K.room({x:19*s,z:-20*s,w:9,d:8,open:[
          [s>0?'n':'s',-2*s,1.8,'door'],[s>0?'n':'s',2.5*s,2,'window'],
          [s>0?'w':'e',0,2,'shutter'],[s>0?'e':'w',1*s,2,'window']]})
        room.stair(s>0?'s':'n',s,1.8)
        // A grate walk from the roof to the brush bridge. The lane under it
        // stays open, and anyone on it can be shot through the floor.
        K.catwalk(8.25*s,-11*s,12.5,2,3.6,s>0?'n':'s')
        K.catwalk(13.5*s,-15*s,2,6,3.6,s>0?'w':'e')
        // A suction hose to crawl through or hop, and floss pipes for low cover.
        K.duct(24*s,0,12,'z')
        K.pipe(8*s,6*s,6,'x',.45,.45)
        K.pipe(-26*s,-9*s,6,'z',.45,.45)
        K.girder(-7*s,26*s,8,'x')
        // An X-ray room in the other two quarters, under a glass roof that
        // can be walked and seen through, and shot out.
        const f=side=>s>0?side:reverse[side]
        K.room({x:-21*s,z:-20*s,w:10,d:8,h:3.5,roof:false,open:[
          [f('n'),-2.5*s,1.8,'door'],[f('n'),2*s,2,'window'],
          [f('e'),0,2,'shutter'],[f('w'),0,2,'window'],[f('s'),2.5*s,1.8,'door']]})
        K.glass(-21*s,-20*s,10,8,3.6)
        K.stairs(-26*s,-24.9*s,f('e'),12,1.8)
        // A rinse tunnel between the side molars: shutters to crawl through
        // east and west, and open sides into the alleys by the teeth.
        K.room({x:18*s,z:0,w:5.6,d:7,roof:false,open:[
          ['e',0,2,'shutter'],['w',0,2,'shutter'],['n',0,2.4,'gap'],['s',0,2.4,'gap']]})
      }
      // The four opening pads and six route pickups are the complete layout.
      return map
    }else if(id===14){
      // Tight server aisles under a fibre tray. Low racks beside the tray
      // are a second floor, with coolant tanks sealing the corners.
      bridge(0,0,44,5)
      for(const {u,v,at,wall} of turns){
        spawn(...at(28,14),v,-u)
        wall(24.25,11,1.5,12,8,'rack')
        wall(28,17.75,9,1.5,8,'rack')
        D(...at(29.2,29.2),3.6,8,'tank')
        lamp(...at(27,6),3,10)
      }
      for(const s of sides){
        stair(s*30,0,-s,0)
        hazard('boost',s*12,s*18,1.47,0,{dx:0,dz:-s})
        A(0,s*26,3,11,8,'rack')
        for(const t of sides){
          A(s*3,t*(s===t?10:12),3,s===t?15:12,8,'rack')
          A(s*9,t*7.5,3,10,4.8,'rack')
          A(s*9,t*19.25,3,8.5,8,'rack')
          A(s*15,t*(s===t?12:9),3,s===t?12:13,8,'rack')
          A(s*20.5,t*24,8,3,8,'rack')
          if(s===t)A(s*20,t*11,2.6,6,4.8,'rack')
          else{
            A(s*21,t*9.25,3,13.5,8,'rack')
            A(s*27,t*12,3,8,8,'rack')
          }
          lamp(s*12,t*10,3,10)
          pad('shotgun',s*6,t*9)
          pad('sword',s*9,t*9,4.8)
        }
        pad('rocket',s*15,0,4.8)
        pad('gravity',s*6,s*21)
        // A third level: a flight up the tray reaches the tall rack tops,
        // and grate bridges over the aisles link them into a high road.
        K.stairs(8.5*s,1.5*s,s>0?'w':'e',11,1.8,4.8)
        K.catwalk(0,11*s,3,2.4,8,'ns')
        K.catwalk(6*s,16.25*s,3,2.5,8,'ns')
        K.catwalk(-6*s,16.5*s,3,3,8,'ns')
        // A grate spur off the tray carries on to the short rack by the spawn.
        K.catwalk(20*s,5.25*s,2.6,5.5,4.8,'ew')
        // A coolant line across the aisle by the shotgun, crept under or skirted.
        K.pipe(6*s,8*s,3,'x',1.85,.4)
      }
      pad('gravity',0,0)
    }else if(id===15){
      // A square causeway circles the volcanic spire above a broken river
      // of lava. Basalt columns climb from the causeway to two high crags.
      D(0,0,4,17,'spire')
      for(const {u,v,at,wall} of turns){
        spawn(...at(36,10),v,-u)
        wall(32.25,7,1.5,12,6,'screen')
        wall(36.25,13.75,9.5,1.5,6,'screen')
        wall(36.25,-8.5,7.5,1.5,6,'screen')
        D(...at(27,25),2.6,9,'spire')
        // The river quarters give their small spire up to the smelters.
        if(u)D(...at(24.5,-20),1.9,6,'spire')
        lamp(...at(29,-3),3.5,12)
      }
      // The undercroft: walls under the causeway close the ground ring round
      // the spire. Doors, windows and a shutter on each side lead in.
      K.room({x:0,z:0,w:26,d:26,h:4.22,roof:false,open:[
        ['n',-7,2.2,'door'],['n',3,2.4,'window'],['n',-1,2,'shutter'],['e',9,2.2,'door'],['e',-5.7,2,'window'],
        ['s',7,2.2,'door'],['s',-3,2.4,'window'],['s',1,2,'shutter'],['w',-9,2.2,'door'],['w',5.7,2,'window']]})
      for(const s of sides){
        bridge(0,s*10,26,6)
        bridge(s*10,0,6,14)
        stair(-s*21,s*10,s,0,16,6)
        // Each column is a 1.2 m hop above the last.
        D(s*15.2,s*4.6,1.9,6,'basalt')
        D(s*16.6,s*1.1,1.9,7.2,'basalt')
        D(s*15.4,-s*2.5,1.9,8.4,'basalt')
        D(s*18,-s*5.2,2.4,9.6,'basalt')
        D(s*22.8,s*1.8,1.7,1.2,'basalt');D(s*20.6,s*.4,1.7,2.4,'basalt')
        D(s*19.6,s*3.2,1.6,3.6,'basalt');D(s*18.2,s*5.6,1.5,4.8,'basalt')
        // The river bends through opposite quarters, leaving fords between.
        for(let i=0;i<5;i++){
          const a=.15+i*.2
          hazard('lava',s*22*sin(a),s*22*cos(a),2.3)
        }
        A(s*11,-s*26,7,3,5,'crag')
        A(-s*26,s*18,3,8,4,'crag')
        A(-s*16,s*21,8,8,2.4,'crag');A(-s*18,s*23,4,4,3.6,'crag')
        D(-s*11.4,s*21,1.4,1.2,'basalt')
        // A smelter hall stands beyond the river, its roof level with the
        // causeway. A grate walk crosses over the lava from the causeway.
        const hall=K.room({x:18.5*s,z:22.5*s,w:9,d:7,h:4.55,open:[
          [s>0?'w':'e',-1*s,2,'door'],[s>0?'s':'n',2*s,2,'door'],[s>0?'s':'n',-2.5*s,1.8,'window'],
          [s>0?'n':'s',-1*s,2,'window'],[s>0?'e':'w',1*s,2,'shutter']]})
        hall.stair(s>0?'n':'s',-s)
        // Its posts stand clear of the lava.
        K.catwalk(11*s,16.25*s,2,6.5,4.8,'ew',false)
        K.catwalk(12*s,20.75*s,4,2.5,4.8,s>0?'nw':'se',false)
        for(const [a,b] of [[10.2,21.8],[13.8,21.8]])K.put('post',a*s,b*s,.26,.26,0,4.65,{r:.13})
        // A pump house beside it, a grate hop over the alley between them.
        const pump=K.room({x:28*s,z:18*s,w:6,d:6,open:[
          [s>0?'w':'e',-1*s,1.8,'door'],[s>0?'n':'s',0,1.6,'window'],[s>0?'s':'n',1*s,2,'shutter']]})
        pump.stair(s>0?'s':'n',-s)
        K.stairs(27*s,20*s,s>0?'w':'e',4,2,3.6)
        K.catwalk(24*s,20*s,2,2,4.8,'ns')
        // A gatehouse at the ford, open to the sky, and a magma main to duck under.
        K.room({x:1*s,z:27*s,w:8,d:5,roof:false,open:[
          [s>0?'n':'s',1*s,1.8,'door'],[s>0?'s':'n',2*s,1.8,'door'],[s>0?'e':'w',0,1.8,'window'],[s>0?'w':'e',0,1.6,'shutter']]})
        K.pipe(-.5*s,16.5*s,12,'x',1.85,.4)
        for(const e of [-6.3,5.3])K.put('post',e*s,16.5*s,.26,.26,0,1.45,{r:.13})
        // A glass bridge over the lava: watch the ford beneath your feet.
        K.glass(7.5*s,20.7*s,2.5,5.4,2.1)
        K.stairs(7.5*s,14.5*s,s>0?'n':'s',7,2.5)
        K.stairs(7.5*s,26.9*s,s>0?'s':'n',7,2.5)
        pad('shotgun',20.5*s,23*s,4.8)
        pad('gravity',s*10,0,4.8)
        pad('rocket',s*18,-s*5.2,9.6)
        pad('sword',-s*10,s*10,4.8)
        pad('shotgun',s*5.6,s*5.6)
        pad('shotgun',s*27,-s*9)
        lamp(s*8,s*8,3,12)
        lamp(s*20,-s*4,10,12)
      }
    }else if(id===16){
      // A round fighting floor inside a curved parapet. The spectator
      // circuit runs overhead and the stands climb in jumps on every side.
      for(let i=0;i<4;i++)arc(0,0,14,i*PI/2+.17,(i+1)*PI/2-.17,2.6,'post',.8)
      D(0,0,3,.9,'dais')
      pad('gravity',0,0,.9)
      for(const {u,v,at,wall} of turns){
        spawn(...at(33,12),v,-u)
        wall(29.25,10,1.5,10,6,'screen')
        wall(33,15.75,9,1.5,6,'screen')
        wall(34,-14,8,1.5,6,'screen')
        // The stands rise 1.5 m per row on every side of the bowl. A
        // stepped aisle climbs from the circuit to the top row, and a
        // doglegged tunnel runs under the seats from the pit to the
        // concourse, so it never gives a straight look through.
        // [a from, a to, b from, b to, height, tunnel]
        for(const [a0,a1,b0,b1,h,tunnel] of [
          [21,24,-11,3,6],[21,24,3,5.5,6,1],[21,24,5.5,9,6],
          [24,27,-11,-5.5,7.5],[24,27,-5.5,5.5,7.5,1],[24,27,5.5,9,7.5],
          [27,30,-9,-5.5,9],[27,30,-5.5,-3,9,1],[27,30,-3,9,9]]){
          if(tunnel)K.put('wall',...at((a0+a1)/2,(b0+b1)/2),u?a1-a0:b1-b0,u?b1-b0:a1-a0,2.6,h-2.6)
          else wall((a0+a1)/2,(b0+b1)/2,a1-a0,b1-b0,h,'tier')
        }
        stair(...at(21,10),u,v,15,2,4.5)
        for(let i=0;i<15;i++)wall(18,28.25-i*.5,6,.5,(i+1)*.3,'step')
        pad('rocket',...at(28.5,0),9)
        lamp(...at(27,-3),3.5,12)
        // A holding pen in each corner of the concourse, its roof level with
        // the circuit and joined to it by a short grate walk. Portcullis
        // shutters are crept under; the doors and windows face the stands.
        const face=(f,off,w,t)=>{
          const sg=f[0]==='+'?1:-1,[dx,dz]=f[1]==='a'?[sg*u,sg*v]:[-sg*v,sg*u],[ex,ez]=f[1]==='a'?[-v,u]:[u,v]
          const side=dx>0?'e':dx<0?'w':dz>0?'n':'s'
          return [side,(side==='n'||side==='s'?ex:ez)*off,w,t]
        }
        K.room({x:at(27,24)[0],z:at(27,24)[1],w:8,d:8,h:4.25,open:[
          face('-a',1.5,1.8,'window'),face('-a',-2,2,'shutter'),face('+a',0,2,'window'),
          face('-b',1.5,1.8,'door'),face('+b',0,2,'shutter')]})
        K.catwalk(...at(22,20.5),3,3,4.5,'',false)
        pad('shotgun',...at(27,24))
      }
      for(const s of sides){
        bridge(s*18,0,6,42,4.5)
        bridge(0,s*18,30,6,4.5)
        pad('shotgun',0,s*18,4.5)
        pad('sword',s*9,0)
        lamp(s*6,s*6,3,12)
        for(const t of sides){
          A(s*18,t*18,6,6,3.92,'arch')
          hazard('jump',s*10.8,t*4.6,1.2)
          pad('sword',s*18,t*14,4.5)
        }
        // Feed pipes along the inner lip of the circuit are cover from the
        // bowl, with gaps to drop in.
        K.pipe(s*15.5,s*8,9,'z',4.9,.4)
        K.pipe(-s*8,s*15.5,9,'x',4.9,.4)
      }
    }else if(id===17){
      // Round towers and a curtain wall around a central keep. Take the
      // wall walk, spring to a tower top or blink from the outer gardens.
      D(0,0,7,7.5,'keep')
      pad('gravity',0,0,7.5)
      lamp(0,0,10,14)
      for(const {u,v,at,wall} of turns){
        spawn(...at(32,-9),-v,u)
        wall(28.75,-7,1.5,12,6,'screen')
        wall(32.25,-13.75,8.5,1.5,6,'screen')
        wall(32.5,3.5,7,1.5,6,'screen')
        // Curtain wall with a gate under its walk.
        wall(18,7.75,3,10.5,6,'wall')
        wall(18,-7.75,3,10.5,6,'wall')
        A(...at(18,0),u?3:5,u?5:3,.58,'bridge',5.42)
        for(let i=0;i<20;i++)wall(15.25,-11.75+i*.5,2.5,.5,(i+1)*.3,'step')
        wall(11.75,0,9.5,3,.58,'bridge',5.42)
        lamp(...at(24,2),3.5,12)
        // Openings by the face of a piece: outward (+a), inward (-a), left
        // (+b) or right (-b) of this quarter, offset along that face.
        const face=(f,off,w,t)=>{
          const sg=f[0]==='+'?1:-1,[dx,dz]=f[1]==='a'?[sg*u,sg*v]:[-sg*v,sg*u],[ex,ez]=f[1]==='a'?[-v,u]:[u,v]
          const side=dx>0?'e':dx<0?'w':dz>0?'n':'s'
          return [side,(side==='n'||side==='s'?ex:ez)*off,w,t]
        }
        const room=(a,b,la,lb,o)=>{
          const [x,z]=at(a,b)
          return K.room({x,z,w:u?la:lb,d:u?lb:la,...o})
        }
        // A cloister cell leans on each wall stair, its roof a landing
        // halfway up. Two keep the old wells, two keep a sword.
        room(11,-8,6,6,{open:[face('-a',0,2,'window'),face('+b',-1.2,1.8,'door'),face('-b',0,2,'shutter')]})
        // A glasshouse in each outer garden. Its glass roof is reached by a
        // stair and looks straight down on whoever is inside.
        const glass=room(25.5,8.5,7,7,{h:3,roof:false,open:[
          face('-a',-1.5,1.8,'door'),face('-b',1.5,2,'window'),face('+a',-1,2,'shutter'),face('-b',-1.8,2,'window')]})
        K.glass(...at(25.5,8.5),7,7,3.25)
        glass.stair(...(f=>[f[0],f[1]])(face('+b',1,0,'')))
        A(...at(25.5,9.5),u?2.4:1.2,u?1.2:2.4,1,'hedge')
        // A clipped yew wall splits the garden by the gate into two lanes.
        if(u)wall(24,-8,1.2,7,2.2,'hedge')
      }
      for(const s of sides){
        for(const t of sides){
          D(18*s,18*t,5,s===t?10.5:13.5,'tower')
          D(29*s*(s===t?1:.93),28*t,2.8,9,'turret')
        }
        hazard('jump',18*s,10.6*s,1.2,6)
        pair(0,25*s,-18*s,18*s,s>0?'#ffc460':'#69edff',13.5)
        pad('rocket',18*s,18*s,10.5)
        // Stand the tower-top shotgun at the parapet, clear of the gate's arrival point.
        pad('shotgun',-20.2*s,20.2*s,13.5)
        pad('sword',18*s,-6*s,6)
        pad('sword',10*s,-8*s)
        pad('shotgun',27*s,3*s)
        A(8*s,24*s,6,1.5,1.5,'hedge')
        D(-8*s,-11*s,1.4,1.3,'well')
        // A grate walk joins two cloister roofs, passing under the keep
        // bridge between the courtyard floor and the wall walk.
        K.catwalk(9*s,1.5*s,2,13,3.6,'ew')
        lamp(s*12,s*12,3.5,12)
        lamp(0,s*24,3.5,12)
      }
    }else if(id===19){
      // Two print lines bracket the loading floor. Cross above the paper
      // feed or ride the belts in opposite directions along the outside.
      for(const {u,v,at,wall} of turns){
        spawn(...at(30,8),v,-u)
        wall(26,5,1.5,14,6,'screen')
        wall(30,12,8,1.5,6,'screen')
        wall(30,-8,8,1.5,6,'screen')
        D(...at(21,19),2.3,3,'roll')
        D(...at(17,23),1.7,1.7,'roll')
        lamp(...at(24,0),4)
      }
      for(const s of sides){
        bridge(14*s,0,5,32)
        bridge(0,14*s,23,4)
        stair(14*s,-24*s,0,s)
        stair(14*s,24*s,0,-s)
        hazard('boost',21*s,10*s,1.5,0,{dx:0,dz:-s})
        for(const j of sides){
          A(8*s,6*j,6,8,6.6,'press')
          D(14*s,10*j,.65,4.22,'column')
          lamp(5*s,12*j,6)
          pad('shotgun',14*s,7*j,4.8)
          pad('sword',21*s,-8*j)
        }
        A(0,22*s,9,2,3,'screen')
        // An open-topped proof office on each end lane, beside the screen:
        // a door and a window to the floor, and a shutter by the stair.
        const f=side=>s>0?side:reverse[side]
        K.room({x:8*s,z:23*s,w:7,d:6,roof:false,open:[
          [f('s'),1.5*s,1.8,'door'],[f('s'),-1.5*s,1.6,'window'],[f('e'),2*s,1.8,'shutter']]})
        D(2*s,4*s,1.45,2,'roll')
        pad('rocket',0,14*s,4.8)
        pad('gravity',-6*s,17*s)
        pad('shotgun',-9*s,24*s)
      }
      pad('gravity',0,0)
    }else{
      // A curved boardwalk winds between cypresses to two tree houses.
      // The bog keeps slide momentum and leaves the runner exposed.
      const curve=z=>13*sin(z*PI/27)
      for(let z=-22.5;z<=22.5;z+=2.5)D(curve(z),z,2.7,.58,'bridge',2.42)
      for(const {u,v,at,wall} of turns){
        spawn(...at(32.4,12),v,-u)
        const [cx,cz]=at(32.4,12),turn=Math.atan2(v,-u)
        // A log stockade round each start. Logs that would leave a slot too
        // narrow to use against the outer wall stand flush against it.
        const flush=v=>abs(v)>E-1.55?Math.sign(v)*(E-.75):v
        for(let i=0;i<=32;i++){
          const a=turn+.55+(2*PI-1.1)*i/32
          D(flush(cx+4.5*sin(a)),flush(cz+4.5*cos(a)),.75,5,'log')
        }
        D(...at(32.4,1.5),1.6,11,'tree')
        arc(...at(32.4,2),6.5,turn-.8,turn+.8,3.2,'log',.8)
        lamp(...at(28,0),3.5,12)
      }
      for(const s of sides){
        A(curve(22.5)*s,25.75*s,5,4,.58,'bridge',2.42)
        stair(curve(22.5)*s-7.5*s,25.75*s,s,0,10,4)
        // Tree houses sit two flights above the walk.
        D(-15*s,-6*s,1.7,12,'tree');D(-15*s,-6*s,4.6,.58,'bridge',5.42)
        stair(-14.2*s,-15.5*s,0,s,10,2,3)
        A(-14*s,13*s,9,7,5,'hut')
        A(22*s,2*s,7,7,5,'hut')
        D(-6*s,22.8*s,1.5,11,'tree')
        D(19*s,22*s,1.6,13,'tree')
        D(-25*s,6*s,1.4,10,'tree')
        D(4*s,-12*s,1.3,11,'tree')
        // Curved thickets bend the ground routes around the bog.
        arc(17*s,-21*s,6.5,s>0?-1.5:PI-1.5,s>0?.4:PI+.4,3.2,'log',.8)
        arc(-27*s,-8*s,6,s>0?.2:PI+.2,s>0?1.9:PI+1.9,3.2,'log',.8)
        A(8*s,-24*s,6,1.3,1.2,'trunk')
        A(-9*s,-27*s,1.3,6,1.2,'trunk')
        D(-27*s,-22*s,1.5,12,'tree')
        hazard('ice',s*9,-s*4,4.6)
        pad('rocket',-17.5*s,-4*s,6)
        pad('sword',s*22,-s*17)
        pad('shotgun',curve(12)*s,12*s,3)
        pad('sword',-s*7,s*12)
        pad('gravity',curve(5)*s,5*s,3)
        pad('shotgun',-s*23,-s*20)
        // A sawmill and a trapper's cabin break up the open bog. Doors face
        // the walk, windows look over the water, and both roofs have stairs.
        const mill=K.room({x:1*s,z:-18*s,w:9,d:7,open:[
          [s>0?'n':'s',-1.5*s,2,'door'],[s>0?'n':'s',2.5*s,1.8,'window'],[s>0?'w':'e',1*s,2,'window'],
          [s>0?'s':'n',1*s,2,'shutter'],[s>0?'e':'w',-1.5*s,1.8,'door']]})
        mill.stair(s>0?'e':'w',s)
        const cabin=K.room({x:-18.2*s,z:-14.5*s,w:6,d:6,open:[
          [s>0?'e':'w',1.5*s,1.8,'door'],[s>0?'n':'s',0,1.8,'window'],[s>0?'s':'n',0,1.6,'shutter']]})
        cabin.stair(s>0?'w':'e',-s)
        // A smokehouse whose stair tops out level with the boardwalk, clear
        // of the peat store wall, and a fallen cypress to duck under between
        // it and the next tree.
        const smoke=K.room({x:-6*s,z:-12.25*s,w:5,d:4.5,h:2.75,open:[
          [s>0?'e':'w',0,1.8,'door'],[s>0?'w':'e',0,1.6,'window'],[s>0?'s':'n',-1*s,1.6,'window']]})
        smoke.stair(s>0?'n':'s',s,1.2)
        K.pipe(-.4*s,-12*s,6.2,'x',1.9,.45)
        // A boat shed on the far bank with a lookout roof.
        const shed=K.room({x:-16.5*s,z:-27.5*s,w:7,d:5,open:[
          [s>0?'n':'s',1.5*s,1.8,'door'],[s>0?'e':'w',0,1.6,'window'],[s>0?'w':'e',0,1.8,'door']]})
        shed.stair(s>0?'s':'n',s)
        // A low-walled peat store tucked under the boardwalk.
        K.room({x:-7.5*s,z:-5.3*s,w:7,d:5,h:2.17,roof:false,open:[
          [s>0?'n':'s',-1.5*s,1.8,'door'],[s>0?'e':'w',0,1.8,'door'],[s>0?'s':'n',1.5*s,2,'window'],[s>0?'w':'e',.5*s,1.6,'window']]})
        // An iron gantry runs from the tree house over the boardwalk to a
        // lookout ringing the great cypress.
        K.catwalk(-7*s,-3.5*s,11,2,6,'ns',false)
        lamp(s*9,-s*4)
        lamp(-s*14,-s*8,7,12)
      }
      // The great cypress grows through the walk and hides the far bank.
      D(0,0,1.2,13,'tree')
      D(0,0,3.2,.58,'bridge',5.42)
    }
    // Everything drawn above a wall top is solid: canopies, cones and roofs
    // use the same numbers here and in draw().
    for(const b of map.boxes.slice()){
      const top=b.y+b.h/2
      for(const [r,from,to] of crown(b))D(b.x,b.z,r,min(to,H)-from,'cap',from)
      if(b.kind==='hut')for(const [k,from,to] of [[1,0,.7],[.62,.7,1.4],[.26,1.4,2.05]])
        A(b.x,b.z,b.w+.9,(b.d+.6)*k,to-from,'cap',top+from)
    }
    // Cap the lamp count for the shader, nearest the centre first.
    map.lights.sort((a,b)=>hypot(a.x,a.z)-hypot(b.x,b.z)).splice(12)
    // Fill gaps furthest from other pickups, distributing types by map.
    // Never place a gun in the launch lane, an effect zone or a sealed room.
    const cell=2,span=Math.floor((E-2)/cell),side=2*span+1,open=new Uint8Array(side*side)
    const clear=(x,z,m)=>map.boxes.every(b=>b.y<0||b.y+b.h/2<=.47||b.y-b.h/2>=2.5||
      abs(x-b.x)>b.w/2+m||abs(z-b.z)>b.d/2+m)
    for(let i=0;i<side*side;i++)open[i]=clear((i%side-span)*cell,(Math.floor(i/side)-span)*cell,.55)?1:0
    const queue=map.spawns.map(a=>Math.round(a.x/cell)+span+side*(Math.round(a.z/cell)+span))
    for(const i of queue)open[i]=2
    for(let k=0;k<queue.length;k++){
      const i=queue[k],col=i%side
      for(const j of [i-side,i+side,col?i-1:-1,col<side-1?i+1:-1])if(open[j]===1){open[j]=2;queue.push(j)}
    }
    const sites=[]
    for(const i of queue){
      const u=(i%side-span)*cell,v=(Math.floor(i/side)-span)*cell
      if(map.hazards.some(a=>hypot(a.x-u,a.z-v)<a.r+1.5)||map.spawns.some(a=>hypot(a.x-u,a.z-v)<10))continue
      if(max(abs(u),abs(v))<=E-5&&clear(u,v,1.25))sites.push([u,v])
    }
    while(map.pickups.length<18&&sites.length){
      // Favour the widest gap, then the site nearer the middle of the map.
      let best,spread=-Infinity
      for(const [u,v] of sites){
        const d=min(16,...map.pickups.map(a=>hypot(a.x-u,a.z-v,2*a.y)))-.1*hypot(u,v)
        if(d>spread){spread=d;best=[u,v]}
      }
      pad(['rocket','sword','shotgun','gravity'][(id+map.pickups.length)%4],...best)
    }
    return map
    function animate(g,t){
      // Rollers turn inside the machine housing. The paper travels over
      // the top so the animated print never changes the collision volume.
      if(id===19)for(const s of sides)for(const j of sides){
        const x=8*s,z=6*j
        for(let i=0;i<4;i++){
          const u=(i+t*1.6+4)%4
          g.box(x,6.63,z+j*(u-2)*1.7,3.2,.035,1.5,'#fff3d1',2)
          g.box(x-.55,6.66,z+j*(u-2)*1.7,1.55,.025,.82,'#273541',2)
        }
        for(const side of sides)g.group([x+side*3.04,3.35,z],0,0,PI/2,1,()=>{
          for(let i=0;i<3;i++){
            const a=t*j*2+i*PI/3
            g.bar([-1.52*cos(a),0,-1.52*sin(a)],[1.52*cos(a),0,1.52*sin(a)],.18,.14,trim,2)
          }
        })
      }
      for(const h of map.hazards)for(let i=0;i<6;i++){
        const a=i*PI/3+t,u=(i/6+t*(h.type==='stream'?1.18:.62))%1
        const l=h.r*.76,x=h.x+l*cos(a),z=h.z+l*sin(a)
        if(h.type==='boost')g.box(h.x+sin(i*2)*1.23,.112,h.z+u*3*h.dz,.11,.09,.76,glow,4)
        else if(h.type==='jump'||h.type==='stream')g.box(x,h.y+u*(h.type==='jump'?1.2:h.top||6),z,.078,.34,.078,glow,4,a)
        else if(h.type==='portal')g.box(x,h.y+u*2.55,z,.114,.114,.114,h.color,4,a,.79)
        else if(h.type==='lava')g.box(x,u*1.57,z,.071,.167,.071,'#ffac30',4,a)
        else g.box(x,.062,z,.126,.024,.126,glow,4,a)
      }
      if(id===18)for(let i=0;i<34;i++){
        const a=i*2.4+t*.15,r=7+i%17
        g.box(r*sin(a),1.65+sin(i+t),r*cos(a),.083,.083,.083,glow,4,a,.73)
      }
      if(id===17||id===9)g.group([0,15+sin(t)*.36,0],t*.65,0,0,1,()=>{
        g.cyl(0,1.25,0,1.45,0,2.5,5,glow,4)
        g.cyl(0,-1.25,0,0,1.45,2.5,5,'#ffbb5e',4)
        g.group([0,0,0],0,.38,.52,1,()=>halo(g,3.16,.126,trim,2,18))
      })
    }
    function halo(g,r,w,c,m,n=20){
      const pt=i=>[r*cos(i*2*PI/n),0,r*sin(i*2*PI/n)]
      for(let i=0;i<n;i++)g.bar(pt(i),pt(i+1),w,w,c,m)
    }
    function draw(g){
      const B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g)
      const pale='#fff2ce',black='#17171f',mat=surface
      const group=(x,y,z,a,fn)=>g.group([x,y,z],a,0,0,1,fn)
      const ring=(x,y,z,r,w,c,m=4,tilt=0)=>g.group([x,y,z],0,tilt,0,1,()=>halo(g,r,w,c,m))
      // Drums are drawn at their collision radius. Trim sits inside it.
      function round(b){
        const {x,y,z,r,h,kind:k}=b,top=y+h/2,base=y-h/2,n=k==='log'?6:r>3?20:r>1.2?14:r>.85?10:8
        if(k==='bridge'){
          C(x,y,z,r,r,h,n,id===18?wall:floor,mat)
          C(x,top-.2,z,r+.02,r+.02,.12,n,glow,4)
          return
        }
        if(k==='tree'){
          C(x,y,z,r*.8,r,h,8,'#4c3b2c',3)
          const [[a,low,mid],[c,,high]]=[[4.4,top-.75,top+.95],[3,top+.95,top+2.75]]
          C(x,(low+mid)/2,z,a,a*.8,mid-low,9,'#254e39')
          C(x,(mid+high)/2,z,c,c*.55,high-mid,8,'#527a42')
          for(let i=0;i<7;i++){
            const t=i*.9
            B(x+(a-.25)*sin(t),low-1.6,z+(a-.25)*cos(t),.16,3.2+sin(4*t),.16,'#688249',3)
          }
          return
        }
        const body=k==='post'||k==='hull'||k==='log'?(k==='log'?'#6b4a33':wall):
          ['spire','basalt','tank','drum'].includes(k)?dark:wall
        C(x,y,z,r,r,h,n,body,k==='log'?3:mat)
        if(k==='log')return
        if(k==='post'||k==='hull'){
          C(x,top-.24,z,r+.04,r+.04,.3,n,trim,2)
          C(x,base+.24,z,r+.04,r+.04,.48,n,dark,2)
          if(h>4)C(x,base+h*.62,z,r+.03,r+.03,.1,n,glow,4)
          return
        }
        C(x,base+.2,z,r+.06,r+.06,.4,n,dark,2)
        C(x,top-.14,z,r+.07,r+.07,.26,n,trim,2)
        if(k==='column'){
          C(x,top-.6,z,r+.05,r+.05,.14,n,glow,4)
          for(let i=0;i<8;i++){
            const t=i*PI/4
            B(x+r*sin(t),y,z+r*cos(t),.16,h-.9,.16,trim,2,t)
          }
        }else if(k==='tank'||k==='bottle'||k==='roll'){
          for(const v of [.3,.7])C(x,base+h*v,z,r+.04,r+.04,.14,n,k==='tank'?glow:trim,k==='tank'?4:2)
          if(k==='bottle')C(x,top+.5,z,r*.55,r*.5,1,n,glow,2)
        }else if(k==='basalt'||k==='keep'||k==='tower'||k==='dais'||k==='tray'||k==='well'){
          C(x,top-.03,z,r*.82,r*.82,.08,n,k==='basalt'?'#3a2a33':floor,mat)
          if(k!=='basalt')C(x,top-.5,z,r+.05,r+.05,.1,n,glow,4)
          if(k==='tower'||k==='keep')for(let i=0;i<8;i++){
            const t=i*PI/4+.2
            B(x+(r+.02)*sin(t),base+h*.55,z+(r+.02)*cos(t),.5,1.5,.12,glow,4,t)
          }
        }
        const tiers=crown(b)
        for(const [i,[rad,from,to]] of tiers.entries()){
          const next=tiers[i+1]?.[0]??0
          C(x,(from+min(to,H))/2,z,rad,next,min(to,H)-from,k==='spire'?7:8,k==='spire'?black:dark,2)
        }
        if(k==='turret')C(x,tiers[2][2]+.5,z,.3,0,1.2,5,glow,4)
      }
      for(const b of map.boxes){
        const {x,y,z,w,h,d,kind:k}=b,top=y+h*.5
        if(k==='cap')continue
        if(b.r){round(b);continue}
        if(k==='floor'||k==='canopy'){
          B(x,y,z,w,h,d,k==='floor'?floor:dark,k==='floor'?mat:9)
          if(k==='canopy')for(let i=-3;i<=3;i++){
            B(i*11,H-.104,0,.362,.274,2*E-1,trim,2)
            for(const s of sides)B(i*11,H-.28,s*17,.178,.081,19,glow,4)
          }
          continue
        }
        if(k==='rim'&&!indoor){
          const h=id===16?10:id===15?4:1.44
          B(x,h/2,z,w,h,d,dark,mat)
          B(x,h-.188,z,w+.088,.214,d+.088,trim,2)
          for(let j=-36;j<=36;j+=9){
            B(x||j,H*.5,z||j,.23,H,.23,dark,2)
            B(x||j,H-.65,z||j,.328,1.27,.328,glow,4)
          }
          for(let j=h+1;j<H;j+=4)B(x,j,z,w,.026,d,glow,4)
          continue
        }
        if(k==='step'||k==='bridge'){
          B(x,y,z,w,h,d,id===18||id===11?wall:floor,mat)
          const deck=k==='bridge'
          B(x,top-(deck?.25:.084),z,w+.037,deck?.15:.066,d+.037,deck?glow:trim,deck?4:2)
          if(deck)B(x,top-.476,z,w+.13,.14,d+.13,dark,2)
          continue
        }
        if(k==='press'){
          B(x,y,z,w,h,d,wall,9)
          for(const s of sides){
            B(x,1.1,z+s*3.99,5.9,2,.12,dark,2)
            B(x,5.9,z+s*3.99,5.9,.25,.12,glow,4)
            for(let i=0;i<4;i++)B(x-1.8+i*1.2,3.7,z+s*4,.96,2.4,.08,['#26d6e7','#fb5393','#ffdb43',black][i],2)
            g.group([x+s*3,y,z],0,0,PI/2,1,()=>{
              C(0,0,0,1.74,1.74,.06,16,dark,2)
              halo(g,1.65,.13,trim,2)
            })
            B(x+s*2.5,top,z,.68,.1,d,trim,2)
          }
          continue
        }
        if(k==='stand'||k==='engine'){
          B(x,y,z,w,h,d,k==='stand'?trim:dark,2)
          continue
        }
        const col=['shelf','crag','rack','hut','screen','hedge','core'].includes(k)?dark:wall
        B(x,y,z,w,h,d,col,k==='tooth'?2:mat)
        B(x,top-.236,z,w+.136,.236,d+.136,trim,2)
        B(x,.244,z,w+.112,.472,d+.112,dark,2)
        if(k==='hedge'){
          B(x,top+.14,z,w+.3,.5,d+.3,'#3f7a4a',3)
          continue
        }
        if(k==='tier'||k==='terrace'){
          // Every drop edge of a terrace or grandstand gets a lit nosing.
          B(x,top-.08,z,w+.07,.1,d+.07,glow,4)
          B(x,top-.6,z,w+.05,.16,d+.05,dark,2)
        }
        if(k==='tomb'){
          B(x,top+.1,z,w*.82,.2,d*.82,trim,2)
          B(x,top+.24,z,w*.5,.1,d*.5,glow,4)
        }
        if(k==='screen'||k==='wall'||k==='rim'||k==='bulkhead'||k==='case'||k==='cargo'||k==='core'){
          B(x,top*.69,z,w+.058,.124,d+.058,glow,4)
          const long=w>d,span=long?w:d,n=Math.ceil(span/8)
          for(let i=0;i<n;i++){
            const u=span*((i+.5)/n-.5)
            B(x+(long?u:0),y,z+(long?0:u),long?.24:w+.104,h+.042,long?d+.104:.24,trim,2)
          }
        }
        if(k==='cartouche'){
          for(const s of sides)group(x,y,z,(w>d?0:PI/2)+(s<0?PI:0),()=>{
            const depth=min(w,d)*.5+.084
            for(let j=-3;j<=3;j++){
              B(j*1.1,0,depth,.79,h*.81,.131,dark)
              for(let u=-2;u<=2;u++)B(j*1.1,u*1.15,depth+.076,.44,.36,.061,(u+j)%3?trim:glow,4,0,(u+j)*.79)
            }
          })
        }
        if(k==='shelf'){
          const a=w>d?w:d
          // A face pressed against the outer wall is never seen.
          for(const s of sides)if(!(w>d&&abs(z+s*d/2)>=E-.01))group(x,0,z,(w>d?0:PI/2)+(s<0?PI:0),()=>{
            const depth=min(w,d)*.5+.048
            // Only the rows that fit: low cases hold two.
            for(let j=0;j<3&&1.73+1.18*j<=b.h;j++){
              B(0,.71+1.18*j,depth,a,.13,.22,trim,3)
              const n=Math.floor(a/.8)
              for(let i=0;i<n;i+=2){
                const h=.42+.52*abs(sin(i*4+j))
                B((i+.5-n/2)*.8,.79+1.18*j+h/2,depth,.73,h,.125,[wall,'#314643','#b56043','#733147'][(i+j)%4],3)
              }
            }
          })
          if(h>6.6)B(x,6.54,z,w+.044,.12,d+.044,glow,4)
        }
        if(k==='tooth'){
          B(x,1.27,z,5.88,1.55,5.88,'#f78199')
          for(const a of sides)for(const c of sides)
            C(x+a*1.38,top+.19,z+c*1.38,1.48,1.05,.584,8,'#fffce6',2)
          for(const s of sides){
            B(x,4,z+2.94*s,1.91,1.38,.36,trim,2)
            B(x,4,z+3.175*s,5.66,.175,.138,dark,2)
          }
        }
        if(k==='brush')for(let i=-2;i<=2;i++)for(const a of sides)
          B(x+a*1.88,1.5,z+i*d*.19,.197,2.86,d*.15,i%2?'#88e3ed':'#f8fcf2',2)
        if(k==='rack'){
          const turned=w>d,face=(turned?d:w)/2,run=turned?w:d,rows=h>5?4:2
          for(const s of sides)for(let j=0;j<rows;j++){
            const y=.9+j*(h-1.7)/(rows-1)
            B(x+(turned?0:s*(face+.022)),y,z+(turned?s*(face+.022):0),turned?run-.27:.104,.585,turned?.104:run-.27,j%2?wall:dark,2)
            for(let i=-1;i<2;i++)
              B(x+(turned?i*run*.3:s*(face+.12)),y,z+(turned?s*(face+.12):i*run*.3),turned?.72:.119,.104,turned?.119:.72,(i*3+j)%5?glow:'#ffba55',4)
          }
        }
        if(k==='hut'){
          for(const [i,[k,from,to]] of [[1,0,.7],[.62,.7,1.4],[.26,1.4,2.05]].entries())
            B(x,top+(from+to)/2,z,w+.9,to-from,(d+.6)*k,i%2?'#a1603f':'#914a39',3)
          for(const s of sides){
            B(x,2.88,z+s*(d/2+.026),w*.65,1.75,.157,'#ffbf4c',4)
            for(let j=-2;j<3;j++)B(x+j*w*.14,2.88,z+s*(d/2+.119),.162,2,.088,dark)
          }
        }
      }
      for(const {type,x,y,z,r,color,dx,dz} of map.hazards){
        const wet=type==='ice'||type==='lava',c=color||glow
        C(x,y+.022,z,r,r,.036,20,wet?(id===18?'#618368':glow):dark,type==='lava'?7:wet?8:2)
        if(type==='boost'){
          group(x,y+.08,z,Math.atan2(dx,dz),()=>{
            for(const s of sides)for(let j=-1;j<=1;j++)L([s*.93,0,j-.27],[0,0,j+.41],.21,.04,c,4)
          })
        }else if(!wet){
          ring(x,y+.085,z,r*.92,.081,c)
          ring(x,y+.079,z,r*.57,.056,c)
          if(type==='portal')for(const s of sides)for(let i=-2;i<3;i++){
            const a=(i+3)*PI/6
            B(x+1.56*cos(a),y+.082,z+s*1.56*sin(a),.108,.112,.116,c,4)
          }
        }
      }
      // Distinct landmarks are either mounted on solid walls or suspended
      // overhead, keeping silhouettes clear at player eye height.
      if(id===9){
        for(const b of map.boxes)if(b.kind==='cap'&&!b.r){
          // A stepped pediment inside the solid cap over each colonnade.
          const base=b.y-b.h/2
          B(b.x,base+.25,b.z,b.w,.5,b.d,trim,2)
          for(let j=0;j<4;j++)B(b.x,base+.8+j*.6,b.z,b.w-.4-j*1.9,.6,b.d-.2-j*.5,j%2?trim:wall,j%2?2:1)
        }
        for(const s of sides)for(const t of sides){
          const x=s*23,z=t*14
          C(x*2,4,z*3,0,11,13,7,'#8b7f6c')
          C(x*2,11,z*3,11,10,.91,7,floor)
          C(x*2,18,z*3,6,0,14,4,trim,2)
        }
        ring(0,15.4,0,4.48,.26,trim,2,PI/2)
        ring(0,15.4,0,4.86,.082,glow,4,PI/2)
      }
      if(id===10){
        for(const s of sides){
          group(0,4.6,s*29.76,s<0?PI:0,()=>{
            C(0,0,0,3.85,3.85,.32,24,dark,2,PI/2)
            C(0,0,-.23,1.77,1.77,.26,20,glow,4,PI/2)
            ring(0,0,-.29,3.48,.19,trim,2,PI/2)
            for(let j=0;j<16;j++){
              const a=j*PI/8
              B(2.69*cos(a),2.69*sin(a),-.258,1.11,.274,.106,trim,2,0,a)
            }
          })
        }
      }
      if(id===11){
        for(const b of map.boxes.filter(b=>b.kind==='clock')){
          const large=b.h>6,r=large?3.5:.74,y=b.h*.65,z=b.z-b.d*.5-.105
          C(b.x,y,z,r,r,.14,20,glow,4,PI/2)
          for(let i=0;i<12;i++){
            const a=i*PI/6
            B(b.x+r*.83*sin(a),y+r*.83*cos(a),z-.146,.043*r,.168*r,.082,dark,2,0,-a)
          }
          L([b.x,y,z-.21],[b.x+r*.19,y+r*.68,z-.21],.077*r,.092,dark)
          L([b.x,y,z-.21],[b.x-r*.58,y-r*.22,z-.21],.077*r,.092,dark)
        }
        C(0,12.2,0,.066,.066,3.6,6,trim,2)
        ring(0,10.5,0,3.48,.258,trim,2)
        for(let i=0;i<12;i++)C(3.48*sin(i*PI/6),11.05,3.48*cos(i*PI/6),.19,.036,1.33,6,glow,4)
      }
      if(id===12){
        // A stern window looks back at the planet the ship is leaving.
        const z=-35.71
        B(0,7,z,27,11,.43,black)
        for(let j=0;j<60;j++)B(12.27*sin(j*127.3),7+4.81*cos(23*j),z+.245,.07,.07,.026,pale,4)
        C(-4,7,z+.32,4.15,4.15,.096,24,'#348abe',4,PI/2)
        C(-4.88,7.58,z+.39,3.34,3.34,.031,24,'#22344a',4,PI/2)
        for(let j=-3;j<=3;j++)B(j*4.28,7,z+.52,.27,11.32,.25,trim,2)
      }
      if(id===13){
        // Articulated dental lamp with a honeycomb of bulbs and handles.
        L([8,14,4],[0,10.7,4],.49,.49,trim,2)
        g.group([0,10,4],0,.72,0,1,()=>{
          C(0,0,0,4.72,4.1,1.91,12,wall,2)
          C(0,-1,0,4.27,4.27,.214,12,dark,2)
          for(let i=0;i<7;i++){
            const r=i===6?0:2.5,a=i*PI/3
            C(r*sin(a),-1.18,r*cos(a),1.01,.93,.217,8,pale,4)
          }
          for(const s of sides)B(s*5.18,-.5,0,.44,.43,4.6,glow,2)
        })
      }
      if(id===14)for(const s of sides){
        for(let i=0;i<7;i++){
          const z=s*(4.85+i*.32)
          for(let j=0;j<12;j++){
            const p=j=>[-18+3*j,12.7-2.4*sin(j*PI/12),z]
            L(p(j),p(j+1),.112,.112,[glow,'#24c4ff','#ffc43b',trim][i%4],i%4===3?2:4)
          }
        }
      }
      if(id===15){
        for(let i=0;i<12;i++){
          const a=i*PI/6,r=45/max(abs(cos(a)),abs(sin(a)))
          C(r*cos(a),16,r*sin(a),3,0,28,6,dark)
        }
        for(const s of sides){
          for(let i=0;i<11;i++){
            const x=s*(i+1)*2.71
            // Twelve-sided hoops keep the mesh budget for the smelters.
            g.group([x,13+i*i*.079,0],0,i%2?1.57:0,0,1,()=>halo(g,1.46,.178,trim,2,12))
          }
        }
        ring(0,17,0,6,.36,glow,4,1.57)
      }
      if(id===16){
        for(let i=0;i<4;i++)group(0,0,0,i*PI/2,()=>{
          for(let j=0;j<5;j++){
            B(0,8.2+j*1.56,42+j*1.46,79,2.5,3.2,wall,1)
            B(0,9.33+j*1.56,41.27+j*1.46,78,.31,.48,trim,2)
          }
          for(let j=-5;j<=5;j++){
            const x=j*6.8
            B(x,16,45,.158,10,.158,dark,2)
            B(x+1.73,19.41,45,3.27,2.48,.093,j%2?'#bb2639':'#ffb846',5)
            B(x,13,43.25,2.73,5,.175,dark)
          }
        })
        ring(0,.046,0,8.47,.071,pale,2)
        ring(0,.062,0,7.88,.081,pale,2)
      }
      if(id===17)for(const s of sides){
        ring(0,12,s*23,6.7,.26,trim,2,PI/2)
        for(let j=0;j<10;j++){
          const a=j*PI/5
          B(5.72*cos(a),12+5.72*sin(a),s*23,.76,.76,.54,glow,4,0,a+.79)
        }
      }
      if(id===18)for(let i=0;i<28;i++){
        const a=i*PI/14,r=(45+4*sin(5*a))/max(abs(sin(a)),abs(cos(a))),x=sin(a)*r,z=cos(a)*r
        C(x,6,z,1.33,.72,17.84,7,dark)
        C(x,15.088,z,8,2.36,7+3*cos(6*a),7,'#36644b')
      }
    }
  }
  // Set pieces shared by the large arenas: buildings with doorways and
  // windows, roofs reached by stairs, grate catwalks that sight and shots
  // pass through, breakable glass floors, pipe runs, crawl ducts and low
  // girders. Nothing to duck under has a doorway or way round beside it.
  // drawKit draws every piece at its collision bounds in the arena palette.
  // A raised piece always gets stairs, so a vault, ledge climb or wall run
  // is a shortcut and never the only way up.
  const doorway=2.5,pane={sill:.9,top:2.9},duck=1.45
  function kit(map,palette){
    map.palette=palette
    const axes={n:[0,1],s:[0,-1],e:[1,0],w:[-1,0]}
    const put=(part,x,z,w,d,base,h,extra)=>{
      const b={x,z,w,d,h,y:base+h/2,kind:'kit',part,...extra}
      map.boxes.push(b)
      return b
    }
    // Steps rise 0.3 m and run 0.5 m from a foot edge centred on x, z
    // toward dir. Each step is solid down to the floor it stands on.
    function stairs(x,z,dir,n,width=2,floor=0){
      const [u,v]=axes[dir]
      for(let i=0;i<n;i++){
        const l=(i+.5)*.5
        put('step',x+l*u,z+l*v,u?.5:width,v?.5:width,floor,(i+1)*.3)
      }
      return floor+n*.3
    }
    // A building. Each entry of open is [side, offset along it, width, type].
    // A door is 2.5 m tall, a window has a 0.9 m sill and a 2 m opening,
    // a shutter leaves 1.45 m to duck under, and a gap is open to the roof.
    function room({x,z,w,d,h=3.35,base=0,t=.3,open=[],roof=true}){
      for(const side of ['n','s','e','w']){
        const [u,v]=axes[side],run=u?d-2*t:w,cx=x+u*(w-t)/2,cz=z+v*(d-t)/2
        const gaps=open.filter(o=>o[0]===side).map(([,at,span,type])=>({from:at-span/2,to:at+span/2,type})).sort((a,b)=>a.from-b.from)
        const segment=(from,to,low,high,part='wall')=>{
          if(to-from<.01||high-low<.01)return
          const mid=(from+to)/2,len=to-from
          put(part,u?cx:x+mid,u?z+mid:cz,u?t:len,u?len:t,base+low,high-low,{side})
        }
        let at=-run/2
        for(const g of gaps){
          segment(at,g.from,0,h)
          if(g.type==='door')segment(g.from,g.to,doorway,h,'lintel')
          else if(g.type==='window'){segment(g.from,g.to,0,pane.sill,'sill');segment(g.from,g.to,pane.top,h,'lintel')}
          else if(g.type==='shutter')segment(g.from,g.to,duck,h,'shutter')
          at=g.to
        }
        segment(at,run/2,0,h)
      }
      const top=base+h+.25
      if(roof)put('roof',x,z,w,d,base+h,.25)
      // An outside stair hugging a wall. from is the end of the wall, -1 or
      // 1 along it, where the foot of the flight stands.
      const stair=(side,from,width=1.8)=>{
        const [u,v]=axes[side],n=Math.round((top-base)/.3),run=n*.5
        const dir=u?(from<0?'n':'s'):(from<0?'e':'w'),len=u?d:w
        const ox=u?x+u*(w/2+width/2):x+from*len/2,oz=u?z+from*len/2:z+v*(d/2+width/2)
        stairs(ox,oz,dir,n,width,base)
        return run
      }
      return {x,z,w,d,top,stair}
    }
    // A grate deck with optional rails along the named sides.
    function catwalk(x,z,w,d,y,rails=w>d?'ns':'ew',posts=true){
      put('deck',x,z,w,d,y-.15,.15,{sieve:true})
      for(const side of rails){
        const [u,v]=axes[side]
        put('rail',x+u*(w/2-.04),z+v*(d/2-.04),u?.08:w,u?d:.08,y,1.05,{sieve:true})
      }
      if(posts&&y>2.2)for(const a of [-1,1])for(const b of [-1,1])
        put('post',x+a*(w/2-.2),z+b*(d/2-.2),.26,.26,0,y-.15,{r:.13})
    }
    // A glass floor, its top at y. It carries fighters and stops sight and
    // shots like any wall, but enough fire shatters it. See the props below.
    const glass=(x,z,w,d,y)=>{
      const b={x,z,w,d,h:.1,y:y-.05,kind:'floor',part:'glass',floor:true}
      ;(map.floors||=[]).push(b)
      return b
    }
    // A horizontal pipe, square in collision and drawn round inside it.
    const pipe=(x,z,len,axis,y,radius=.35)=>
      put('pipe',x,z,axis==='x'?len:2*radius,axis==='x'?2*radius:len,y-radius,2*radius,{axis,radius})
    // A crawl duct: two walls and a lid, 1.45 m clear inside and walkable on top.
    function duct(x,z,len,axis,width=1.7){
      const along=axis==='x'
      for(const s of [-1,1])put('duct',x+(along?0:s*(width/2-.08)),z+(along?s*(width/2-.08):0),along?len:.16,along?.16:len,0,duck,{axis})
      put('lid',x,z,along?len:width,along?width:len,duck,.2,{axis})
    }
    // A girder to duck under, propped on two posts at its ends.
    function girder(x,z,len,axis,low=duck){
      const along=axis==='x'
      put('girder',x,z,along?len:.45,along?.45:len,low,.45,{axis})
      for(const s of [-1,1])put('post',x+(along?s*(len/2-.2):0),z+(along?0:s*(len/2-.2)),.32,.32,0,low,{r:.16})
    }
    return {stairs,room,catwalk,glass,pipe,duct,girder,put}
  }
  // Draw the shared set pieces. Material numbers follow the arena shader:
  // 2 trim metal, 4 emissive, 11 screen-door transmission.
  function drawKit(g,map){
    const pal=map.palette
    if(!pal)return
    const {wall,trim,dark,glow,floor,mat=9}=pal,B=g.box.bind(g),C=g.cyl.bind(g)
    const steel='#3b4650',hazard='#f2b632'
    for(const b of map.boxes){
      if(b.kind!=='kit')continue
      const {x,y,z,w,h,d,part}=b,top=y+h/2,base=y-h/2,long=w>=d
      if(part==='wall'||part==='lintel'||part==='sill'){
        B(x,y,z,w,h,d,wall,mat)
        if(part!=='sill')B(x,top-.12,z,w+.05,.12,d+.05,trim,2)
        if(part!=='lintel')B(x,base+.16,z,w+.04,.32,d+.04,dark,2)
        // Frames around each opening, on the face of the lintel or sill.
        if(part==='lintel')B(x,base+.04,z,w+.06,.08,d+.06,glow,4)
        if(part==='sill')B(x,top-.04,z,w+.08,.08,d+.08,trim,2)
      }else if(part==='shutter'){
        // Striped roller shutter: the stripes say duck.
        B(x,y,z,w,h,d,steel,2)
        B(x,base+.13,z,w+.03,.26,d+.03,hazard,4)
        const run=long?w:d,n=Math.max(1,Math.floor(run/.42))
        for(let i=0;i<n;i++){
          const u=run*((i+.5)/n-.5)
          B(x+(long?u:0),base+.13,z+(long?0:u),long?.11:w+.05,.3,long?d+.05:.11,dark,2,0,long?.62:0,long?0:.62)
        }
      }else if(part==='roof'){
        B(x,y,z,w,h,d,floor,mat)
        B(x,top-.06,z,w+.06,.12,d+.06,trim,2)
        B(x,base+.04,z,w+.04,.08,d+.04,dark,2)
      }else if(part==='step'){
        B(x,y,z,w,h,d,floor,mat)
        B(x,top-.04,z,w+.03,.08,d+.03,trim,2)
      }else if(part==='deck'){
        // Solid edge beams frame a mesh you can see and shoot through.
        B(x,y,z,w-.16,h*.6,d-.16,steel,11)
        for(const s of [-1,1]){
          B(x+(long?0:s*(w/2-.06)),y,z+(long?s*(d/2-.06):0),long?w:.12,h,long?.12:d,dark,2)
          B(x+(long?s*(w/2-.06):0),y,z+(long?0:s*(d/2-.06)),long?.12:w,h,long?d:.12,dark,2)
        }
        const span=long?w:d,n=Math.floor(span/1.5)
        for(let i=1;i<n;i++){
          const u=span*(i/n-.5)
          B(x+(long?u:0),y-.02,z+(long?0:u),long?.06:w-.1,h*.8,long?d-.1:.06,dark,2)
        }
        B(x,base-.03,z,long?w:.05,.05,long?.05:d,glow,4)
      }else if(part==='rail'){
        const run=long?w:d,n=Math.max(1,Math.round(run/1.6))
        B(x,top-.03,z,w,.06,d,trim,2)
        B(x,base+.5,z,long?w:.04,.04,long?.04:d,dark,2)
        for(let i=0;i<=n;i++){
          const u=run*(i/n-.5)
          B(x+(long?u:0),y,z+(long?0:u),.06,h,.06,dark,2)
        }
      }else if(part==='pipe'){
        const r=b.radius,along=b.axis==='x',len=along?w:d,rot=along?[0,Math.PI/2]:[Math.PI/2,0]
        C(x,y,z,r*.96,r*.96,len,12,pal.pipe||trim,2,...rot)
        const n=Math.max(1,Math.floor(len/2.5))
        for(let i=0;i<=n;i++){
          const u=len*(i/n-.5)*.96
          C(x+(along?u:0),y,z+(along?0:u),r,r,.14,12,dark,2,...rot)
        }
        C(x+(along?len*.25:0),y,z+(along?0:len*.25),r*.98,r*.98,.05,12,glow,4,...rot)
      }else if(part==='duct'||part==='lid'){
        B(x,y,z,w,h,d,steel,2)
        const along=b.axis==='x',len=along?w:d
        const n=Math.max(1,Math.floor(len/1.2))
        if(part==='duct')for(let i=0;i<=n;i++){
          const u=len*(i/n-.5)*.98
          B(x+(along?u:0),y,z+(along?0:u),along?.06:w+.04,h,along?d+.04:.06,dark,2)
        }else{
          B(x,top-.03,z,w-.1,.06,d-.1,dark,2)
          for(const s of [-1,1])B(x+(along?s*(w/2-.03):0),base-.04,z+(along?0:s*(d/2-.03)),along?.06:w,.08,along?d:.06,hazard,4)
        }
      }else if(part==='girder'){
        B(x,y,z,w,h,d,dark,2)
        const along=b.axis==='x',len=along?w:d,n=Math.max(1,Math.round(len/.6))
        for(let i=0;i<n;i++){
          const u=len*((i+.5)/n-.5)
          if(i%2)B(x+(along?u:0),base+.12,z+(along?0:u),along?len/n:d+.03,.24,along?d+.03:len/n,hazard,4)
        }
      }else if(part==='post'){
        C(x,y,z,b.r,b.r,h,8,dark,2)
        C(x,top-.1,z,b.r+.03,b.r+.03,.2,8,trim,2)
      }
    }
  }
  maps.push(metro(),fort(),works(),district(false),district(true),expedition(6),expedition(7),expedition(8));
  for(let id=9;id<=19;id++)maps.push(atlas(id))
  // Where a flight of steps tops out against a catwalk rail, open the rail
  // the width of the flight so the stair always lands on the deck.
  for(const map of maps){
    const steps=map.boxes.filter(b=>b.kind==='step'||b.part==='step')
    for(const rail of map.boxes.filter(b=>b.part==='rail')){
      const along=rail.w>rail.d,low=rail.y-rail.h/2
      let spans=[[along?rail.x-rail.w/2:rail.z-rail.d/2,along?rail.x+rail.w/2:rail.z+rail.d/2]]
      for(const s of steps){
        if(Math.abs(s.y+s.h/2-low)>.05)continue
        const gap=along?Math.abs(s.z-rail.z)-(s.d+rail.d)/2:Math.abs(s.x-rail.x)-(s.w+rail.w)/2
        if(gap>.1)continue
        const a=(along?s.x-s.w/2:s.z-s.d/2)-.05,b=(along?s.x+s.w/2:s.z+s.d/2)+.05
        spans=spans.flatMap(([from,to])=>b<=from||a>=to?[[from,to]]:[[from,a],[b,to]].filter(([f,t])=>t-f>.2))
      }
      if(spans.length===1&&spans[0][1]-spans[0][0]>=(along?rail.w:rail.d)-.01)continue
      map.boxes.splice(map.boxes.indexOf(rail),1)
      for(const [from,to] of spans)map.boxes.push({...rail,
        ...(along?{x:(from+to)/2,w:to-from}:{z:(from+to)/2,d:to-from})})
    }
  }

  // The screen masks diagonal fire and the cap hides the opposite start.
  // Meet at the screen face, keeping the far end fixed for the outside exit.
  function spawnCover(block,at,turn,capU,kind,height){
    const screenV=21,depth=2,join=screenV+depth/2,tip=27.5
    block('screen',...at(18,screenV),turn?depth:11,turn?11:depth,3.6)
    block(kind,...at(capU,(join+tip)/2),turn?tip-join:1.5,turn?1.5:tip-join,height)
  }

  // Encore. Only the slabs placed here support a fighter. Scenery below the
  // islands is deliberately outside the playable volume.
  function encore(id){
    const {sin,cos,PI,abs,hypot,min,max}=Math
    const [name,extent,track,wall,trim,dark,glow,floor,preview]=[
      ["Etcher's Staircase",30,8,'#ede4ca','#413d56','#191c35','#ffb82e','#aba7a4',[-10,8.5,-3,1.2,-.13]],
      ['Sugar Badlands',32,7,'#d37242','#611f39','#30233b','#44ffeb','#f0ae5b',[-6,5.5,-8,.62,-.19]],
      ['Powder Keg',31,4,'#933947','#23416c','#151e43','#ffba4b','#d8eeff',[-6,3.1,-7,.74,-.14]],
      ["Bird's Nest",33,18,'#925236','#542b39','#291e35','#abff69','#db9a51',[-11,7,-16,.58,-.29]],
      ['Knife Edge',34,9,'#68718e','#303254','#191b3b','#ff683c','#e5c29e',[-11,7.4,-17,.69,-.25]],
      ['Spin Cycle',32,12,'#55c6cf','#522174','#1b1540','#ff50b4','#a9a0e1',[-7,5,-12,.51,-.23]]
    ][id-20]
    const [x,y,z,yaw,pitch]=preview
    const map={name,extent,track,encore:true,ceiling:17,preview:{x,y,z,yaw,pitch},draw,animate,
      boxes:[],hazards:[],spawns:[],pickups:[],lights:[]}
    const nest=id===23,pass=id===24,wash=id===25,voidMap=nest||pass||wash
    const K=kit(map,{wall,trim,dark,glow,floor,mat:nest?3:2})
    const block=(kind,x,z,w,d,h,base=0,r)=>map.boxes.push({kind,x,z,w,d,h,y:base+h/2,r})
    const drum=(kind,x,z,r,h,base=0)=>block(kind,x,z,r*2,r*2,h,base,r)
    const pad=(type,x,z,y=0)=>map.pickups.push({x,z,y,type})
    const light=(x,z,y=3,r=9)=>map.lights.push({x,z,y,r})
    const field=(type,x,z,r,y=0,extra)=>map.hazards.push({type,x,z,r,y,...extra})
    const gate=(x,z,a,b,h,color)=>{
      const n=map.hazards.length
      field('portal',x,z,1.28,0,{color,to:n+1})
      field('portal',a,b,1.28,h,{color,to:n})
    }
    const slab=(x,z,w,d,kind='land')=>block(kind,x,z,w,d,1,-1)
    if(voidMap)map.voidY=-10
    else{
      slab(0,0,extent*2,extent*2)
      for(const s of sides){
        block('rim',s*(extent+.5),0,1,extent*2,7)
        block('rim',0,s*(extent+.5),extent*2,1,7)
      }
    }
    for(const [a,b] of corners){
      const turn=wash||id===22
      const at=(u,v)=>turn?[b*v,a*u]:[a*u,b*v]
      const [x,z]=at(23,25)
      map.spawns.push({x,z,y:0,yaw:turn?a>0?PI:0:-a*PI/2})
      pad('pistol',...at(20,25))
      // The outer islands start at 11 m. Leave a full passing lane on
      // their inside edge so two fighters can get around this wall.
      spawnCover(block,at,turn,nest||wash?14:12.5,'end',4.5)
      light(...at(15,22.5))
      if(nest||wash)slab(...at(20,20),18,18)
    }
    if(id===20){
      // A square spiral made of four offset flights. A second set of
      // stairs climbs in the opposite direction above the narrow alleys.
      for(const s of sides){
        for(const j of sides){
          block('tower',s*9,j*9,3,3,11)
          block('tower',s*15,j*15,3,3,7.2)
          block('wall',s*23,j*12,3,10,6)
          block('wall',s*8,j*23,2,9,6)
          K.stairs(18*s,12*j,j>0?'s':'n',12,2.8)

          pad('shotgun',s*18,j*13)
        }
        K.catwalk(18*s,0,3,12,3.6,'',false)
        K.stairs(7*s,12*s,s>0?'w':'e',12,3)
        K.catwalk(-4*s,12*s,10,3,3.6,'',false)
        K.stairs(-10.5*s,13.5*s,s>0?'s':'n',12,3,3.6)
        K.glass(-10.5*s,0,3,15,7.2)
        pad('rocket',-10.5*s,4*s,7.2)
        pad('sword',-5*s,12*s,3.6)
        pad('gravity',s*18,0,3.6)
        gate(s*4,s*23,-s*10.5,-s*4,7.2,s>0?glow:'#51ecff')
        block('wall',0,s*18,11,2,5)
        block('wall',s*15,0,2,14,5.5)
        block('wall',s*24,0,5,3,5)
        block('tower',s*5,-s*4,1.6,1.6,6)
        light(0,s*10,5)
      }
      pad('gravity',0,0)
    }else if(id===21){
      // A roadside soft serve stand between two opposing drag strips.
      drum('cone',0,0,2.35,7)
      for(const s of sides){
        field('boost',s*11,-s*13,1.65,0,{dx:0,dz:s})
        K.room({x:s*19,z:0,w:8,d:12,open:[['n',0,3,'door'],['s',0,3,'door'],[s>0?'w':'e',0,4,'window']]}).stair(s>0?'e':'w',-s,2)
        K.catwalk(s*14,0,2,4,3.6,'',false)
        pad('rocket',s*18,0,3.6)
        pad('shotgun',s*18,0)
        pad('gravity',0,s*9)
        block('bus',s*5,s*11,3,10,3)
        block('bus',-s*5,s*19,3,7,3)
        block('bus',0,s*28,9,3,3)
        for(const j of sides){
          drum('mesa',s*19,j*13,3,5+j)
          drum('mesa',s*28,j*7,2.5,6)
          drum('mesa',s*7,j*2,1.55,3.7)
          pad('sword',s*11,j*6)
        }
        light(s*6,0)
      }
    }else if(id===22){
      // Ice rink, two alpine lodges with a clear route across the rafters.
      map.puck={x:0,y:.24,z:-2.8,r:.66,h:.41,vx:0,vy:0,vz:0,id:-1,contact:0}
      K.catwalk(0,0,3,10,3.6,'',false)
      field('ice',0,0,6.7)
      pad('rocket',0,0)
      for(const s of sides){
        K.room({x:0,z:15*s,w:14,d:8,open:[['e',0,3,'door'],['w',0,3,'door'],[s>0?'s':'n',0,5,'window'],[s>0?'n':'s',0,3,'shutter']]}).stair(s>0?'n':'s',-s,2)
        K.glass(0,s*8,3,6,3.6)

        pad('gravity',0,s*14,3.6)
        pad('sword',0,s*14)
        pad('shotgun',s*17,0)
        field('jump',s*9,0,1.42)
        block('bank',s*14,0,2,13,3.3)
        block('bank',0,s*26,11,3,2.5)
        for(const j of sides){
          drum('pine',s*10,j*9,1.9,7)
          drum('pine',s*14,j*18,2.17,9)
          block('bank',s*22,j*5,7,3,2.4)
          pad('shotgun',s*18,j*13)
        }
        light(0,s*8,5)
      }
    }else if(nest){
      slab(0,0,16,16)
      for(const s of sides){
        slab(0,16*s,9,16)
        slab(16*s,0,16,9)
        for(const j of sides){
          slab(s*7.75,j*17,6.5,4,'planks')
          slab(s*17,j*7.75,4,6.5,'planks')
          drum('trunk',20*s,15*j,2.2,10)
          pad('shotgun',s*14,j*14)
        }
        drum('trunk',s*2.5,15*s,1.25,7)
        drum('trunk',s*11,-s*2.76,1.24,6)
        drum('egg',s*3,s*2,1.65,4.4)
        drum('egg',s*4,s*-.85,1.15,3)
        field('stream',0,10*s,1.65,0,{top:6})
        K.stairs(s*21,0,s>0?'w':'e',14,3)
        K.catwalk(s*11,0,6,3,4.2,'',false)
        pad('rocket',s*10,0,4.2)
        pad('gravity',0,s*18)
        pad('sword',s*10,0)
        light(0,s*6,4)
      }
      pad('gravity',0,0)
    }else if(pass){
      // Three crossings. The centre one is an exposed high road.
      for(const s of sides){
        slab(20*s,0,18,58)
        slab(0,s*15,22,5.2,'planks')
        block('cliff',s*6,s*16.37,2,1.26,2.1)
        block('cliff',s*24,0,2.2,5,3.8)
        K.stairs(19*s,0,s>0?'w':'e',16,4.6)
        pad('rocket',s*7,0,4.8)
        pad('gravity',0,s*15)
        pad('sword',s*22,0)
        for(const j of sides){
          block('cliff',s*16,j*8,8,5,6)
          block('cliff',s*26,j*14,4,7,9)
          field('stream',s*22,j*8,1.35,0,{top:6.4})
          pad('shotgun',s*15,j*15)
          light(s*10,j*15)
        }
      }
      // Both prize pads have a permanent landing. Shatter the centre
      // pane to cut the fast route, leaving both lower bridges intact.
      for(const s of sides)K.catwalk(7.25*s,0,7.5,4.6,4.8,'',false)
      K.glass(0,0,7,4.6,4.8)
    }else{
      // A laundromat in orbit. The washers flank a spinning centre.
      for(const s of sides){
        slab(s*15,0,7,22)
        slab(0,s*15,22,7)
        slab(0,s*7.75,5,7.5,'planks')
        slab(s*7.75,0,7.5,5,'planks')
        K.stairs(0,17*s,s>0?'s':'n',12,3.2)
        K.glass(0,7.5*s,3.2,7,3.6)
        pad('rocket',0,6*s,3.6)
        block('screen',s*13.3,3*s,3,1.5,2.6)
        block('screen',s*6,s*16,1.5,3,2.6)
        pad('gravity',s*15,0)
        if(s>0)gate(15,-9,-15,9,0,glow)
        else gate(9,15,-9,-15,0,'#61fff8')
        for(const j of sides){
          block('washer',s*15,j*15,6,6,6.6)
          pad('sword',s*19.3,j*14)
          pad('shotgun',s*14,j*21,3.6)
          K.stairs(s*14,j*27,j>0?'s':'n',12,2.5)
          K.catwalk(s*14,j*19.75,2.5,2.5,3.6,'',false)
        }
        light(s*5,0,4)
      }
      slab(0,0,8,8)
      pad('sword',0,0)
    }
    // Remote Classic pads reward players taking the outside routes.
    const outer=[
      [['sword',-1,-27],['rocket',1,27],['shotgun',-5,-15]],
      [['gravity',-3,-25],['sword',-3,25],['rocket',-29,-11],['shotgun',-29,11]],
      [['sword',-10,-28],['rocket',-10,28],['shotgun',10,-28]],
      [['sword',-28,-12],['rocket',-28,12],['shotgun',28,-12]],
      [['gravity',-27,-9],['sword',-27,9],['rocket',27,-9],['shotgun',27,9]],
      [['shotgun',-3,-17]]
    ]
    for(const args of outer[id-20])pad(...args)
    map.traverse=travel(map)
    return map

    function draw(g){
      const B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g)
      const snow='#edfaff',cream='#fff1bd',pink='#ff528c'
      for(const {x,y,z,w,h,d,r,kind} of map.boxes){
        if(kind==='land'||kind==='planks'){
          const long=w>d
          B(x,y,z,w,h,d,kind==='land'?floor:trim,nest||pass?3:2)
          if(!voidMap)continue
          if(kind==='planks'){
            const n=Math.ceil(max(w,d)/.65)
            for(let i=0;i<n;i++){
              const u=((i+.5)/n-.5)*max(w,d)
              B(x+(long?u:0),-.067,z+(long?0:u),long?w/n-.042:w,.17,long?d:d/n-.042,i%3?floor:wall,wash?2:3)
            }
            if(pass)for(const s of sides){
              // The cables dip below the deck, leaving the sides open.
              const pt=j=>[j,-3.75+j*j*.019,z+s*2.51]
              for(let j=-11;j<11;j+=2){
                L(pt(j),pt(j+2),.14,.14,dark,2)
                L(pt(j),[j,-.8,z+s*2.51],.09,.09,glow,4)
              }
            }
          }else if(nest){
            C(x,-6,z,min(w,d)*.21,min(w,d)*.48,10,9,trim,3)
            for(let j=0;j<6;j++)L([x,-6,z],[x+w*.43*sin(j),-.9,z+d*.43*cos(j)],.8,.9,wall,3)
          }else if(pass){
            for(let j=-3;j<=3;j++)C(x,-9,z+8*j,10,8.5,16,7,j%2?trim:wall,1)
          }else C(x,-1.65,z,min(w,d)*.29,min(w,d)*.48,1.3,8,dark,2)
          for(const s of sides){
            B(x+s*(w/2-.06),-.09,z,.13,.22,d,glow,4)
            B(x,-.09,z+s*(d/2-.06),w,.22,.13,glow,4)
          }
        }else if(kind==='egg'){
          const shell=x*z>0?'#8ef6de':cream
          C(x,h*.21,z,r*.67,r,h*.42,12,shell)
          C(x,h*.625,z,r,r*.69,h*.41,12,shell)
          C(x,h*.915,z,r*.69,r*.24,h*.17,12,shell)
          for(let i=0;i<13;i++){
            const a=i*2.4,k=i%3
            B(x+r*(.975-.093*k)*sin(a),h*(.4+.12*k),z+r*(.975-.093*k)*cos(a),.11+.09*k,.25,.07,trim,2,a,a)
          }
        }else if(kind==='trunk'||kind==='pine'){
          C(x,y,z,r,r*.79,h,10,nest?wall:trim,3)
          for(let j=0;j<4;j++){
            if(nest){
              const a=j*2.4
              const u=x+sin(a)*r*.69,v=z+cos(a)*r*.69
              const col=['#2f7442','#68a13b','#8cc83d','#accc47'][j]
              C(u,h-1+j*.64,v,r*1.36,r*1.67,1.38,8,col)
              C(u,h+.38+j*.64,v,r*1.67,r*.62,1.38,8,col)
              continue
            }
            const size=r*(1.5-j*.29)
            C(x,h*.6+j*1.5,z,size,.24,4,9,nest?j%2?'#469653':'#a3bc49':'#21606b')
            if(!nest)C(x,h*.6+j*1.5+.48,z,size*.87,.1,3.51,9,snow)
          }
        }else if(kind==='cone'){
          C(x,1.87,z,1.36,2.3,3.74,12,'#e98929',1)
          for(let i=0;i<5;i++)C(x,.5+i*.71,z,1.65+i*.17,1.68+i*.17,.14,12,cream)
          for(let i=0;i<6;i++){
            const rad=2.45-i*.31
            C(x+.2*sin(i*3),4+i*.5,z,rad,rad-.2,.76,12,i%2?cream:pink)
          }
          C(x,6.8,z,.5,.35,.7,9,'#fa2841',2)
          L([0,7,0],[.35,7.76,0],.08,.08,trim,2)
        }else if(kind==='mesa'){
          for(let j=0;j<5;j++)C(x,(j+.5)*h/5,z,r*(j%2?1:.92),r*(j%2?.94:1),h/5,8,[wall,trim,'#ec7f33','#bb4736','#ffdb85'][j],1)
          const s=Math.sign(x)
          C(x,h+1.12,z,.35,.34,2.24,8,'#379576')
          for(const a of sides){
            L([x,h+1,z],[x+.84*a,h+1.35,z],.41,.36,'#379576')
            C(x+.84*a,h+1.56,z,.21,.2,.6,6,'#379576')
            B(x+.84*a,h+1.95,z,.44,.22,.4,pink,4,s)
          }
        }else if(kind==='bus'){
          const long=w>d
          B(x,y,z,w,h,d,Math.sign(x)===Math.sign(z)?'#ffba29':'#dd4551',2)
          B(x,2,z,w+.042,1,d+.042,dark,2)
          for(const s of sides)for(let j=-1;j<=1;j++){
            B(x+(long?j*2.55:s*1.52),2,z+(long?s*1.52:j*2.55),long?2.1:.05,.7,long?.05:2.1,'#64baba',2)
            if(j)C(x+(long?j*2.55:s*1.49),.58,z+(long?s*1.49:j*2.55),.63,.63,.22,9,dark,2,long?PI/2:0,long?0:PI/2)
          }
        }else if(kind==='washer'){
          B(x,y,z,w,h,d,wall,2)
          B(x,5.9,z,w+.06,1.1,d+.06,cream,2)
          for(const s of sides)for(const turn of [0,PI/2]){
            g.group([x,3,z],turn+(s>0?0:PI),0,0,1,()=>{
              C(0,0,3,2.38,2.38,.17,16,trim,2,PI/2)
              C(0,0,3.1,2.09,2.09,.06,16,glow,4,PI/2)
              C(0,0,3.15,1.94,1.94,.06,16,dark,2,PI/2)
              for(let i=0;i<3;i++)C(1.9-i*.61,2.9,3.08,.21,.21,.13,8,i?trim:glow,i?2:4,PI/2)
            })
          }
        }else{
          B(x,y,z,w,h,d,kind==='cliff'?trim:wall,nest?3:id===20?1:2)
          B(x,h-.21,z,w+.1,.42,d+.1,id===22||pass?snow:trim,2)
          B(x,.27,z,w+.07,.54,d+.07,dark,2)
          if(kind==='cliff'||kind==='bank'){
            for(let j=1;j<4;j++)B(x,h*j/4,z,w+.065,.19,d+.065,wall,1)
          }else if(kind==='tower'){
            for(const s of sides)for(const a of sides)
              B(x+s*w*.45,y,z+a*d*.45,.22,h,.22,trim,2)
            B(x,h-.63,z,w+.12,.12,d+.12,glow,4)
          }else if(kind!=='rim')B(x,1.08,z,w+.084,.09,d+.084,glow,4)
        }
      }
      if(id===20){
        // Two stair flights wrapping inside-out around a suspended dial.
        for(const s of sides)g.group([0,11,6.55*s],s>0?PI:0,0,0,1,()=>{
          C(0,0,0,2.45,2.45,.24,24,dark,2,PI/2)
          C(0,0,.15,2.26,2.26,.11,24,wall,2,PI/2)
          for(let i=0;i<12;i++){
            const a=i*PI/6
            B(1.9*sin(a),1.9*cos(a),.236,.19,.47,.078,i%3?trim:glow,i%3?2:4,0,-a)
          }
          for(let j=0;j<12;j++){
            B(2.8+j*.53,2.28-j*.353,0,.54,.32,2.14,j%2?dark:wall,2)
            B(-2.8-j*.53,-2.28+j*.353,0,.54,.32,2.14,j%2?wall:dark,2)
          }
        })
      }
      if(id===21){
        // Two rows of striped roadside awnings, with bulbs at the eaves.
        for(const s of sides)for(const j of sides){
          for(let i=-5;i<=5;i++){
            B(s*19+i*.71,3.18,j*6.39,.72,.09,.88,i%2?cream:pink,2,0,0,j*.26)
            B(s*19+i*.71,3,j*6.81,.72,.23,.09,i%2?cream:pink,2)
            B(s*19+i*.71,2.91,j*6.87,.12,.12,.09,glow,4)
          }
        }
        for(let i=0;i<12;i++){
          const a=i*PI/6
          B(2.33*sin(a),3.38,2.33*cos(a),.46,.18,.12,glow,4,a)
        }
      }
      if(id===22){
        // Hockey markings and warm windows under banks of snow.
        for(const s of sides){
          for(const k of sides){
            const x=k*4.78,z=s*10.96
            B(x,1.76,z,2.58,1.72,.11,trim,2)
            for(const j of sides)for(const l of sides)B(x+.58*j,1.76+.36*l,z-.069*s,1.014,.59,.06,glow,4)
          }
          for(let j=-10;j<=10;j++)C(j*.66,3.19,s*10.91,.046,.127,.51+.31*sin(j*3.7),5,'#a9e8ff',2)
          B(0,3.61,s*15,14.2,.14,8.17,snow)
          B(0,.041,s*3.99,10.54,.01,.116,'#c5244a',2)
          for(let j=0;j<13;j++)B((j-6)*.93,.042,s*.23,.61,.011,.09,'#2953b6',2)
        }
      }
      if(nest){
        // Crossed willow twigs weave around the central clutch, below
        // foot level at the four openings.
        for(let i=0;i<68;i++){
          const a=2*PI*i/68,r=7.15+.45*sin(i*2.4),h=.1+.31*abs(sin(a*2))-.17*(i%4)
          const tip=k=>[r*sin(a+k*.29),h+k*.38,r*cos(a+k*.29)]
          L(tip(-1),tip(1),.24,.18,i%3?trim:wall,3)
        }
      }
      if(id===20){
        // Upside-down steps recede into the ceiling, out of player reach.
        for(let j=0;j<4;j++)g.group([0,0,0],j*PI/2,0,0,1,()=>{
          for(let i=0;i<19;i++)B(7,17.6+i*.39,i*.72-6.48,3,.48,.72,i%2?wall:trim,1)
        })
      }
      if(wash){
        // Porthole, rivets and a perforated drum sunk into the dance floor.
        C(0,.006,0,3.92,3.92,.027,32,trim,2)
        C(0,.021,0,3.4,3.4,.026,32,dark,2)
        for(let i=0;i<24;i++){
          const a=i*PI/12
          for(const r of [1.56,2.13,2.72,3.21])B(r*sin(a),.046,r*cos(a),.21,.018,.082,i%3?wall:glow,i%3?2:4,a)
        }
      }
      if(pass)for(const a of sides)for(const s of sides){
        // Hanging pennants and anchor chains frame the bridge mouths.
        for(const k of sides){
          const x=k*10.81,z=s*15+a*2.75
          B(x,1.81,z,.36,5.3,.36,dark,2)
          B(x,4.45,z,.49,.36,.49,glow,4)
          for(let j=0;j<8;j++){
            const pt=i=>[k*i*1.35,2.54+1.53*(i/8)**2,z]
            L(pt(j),pt(j+1),.09,.09,dark,2)
            if(j%2)L(pt(j),[k*j*1.35,.01,z],.051,.048,trim,2)
          }
        }
        for(let j=0;j<11;j++){
          const x=(j-5)*2,z=s*15+a*2.54
          B(x,-1.58,z,.52,.84,.08,j%2?glow:'#21d7e2',4,0,.13*j)
        }
      }
      // The horizon is outside the arena, so silhouettes cannot get in
      // the way of wall runs or intercept shots.
      for(let j=0;j<24;j++){
        const a=j*2*PI/24,r=55+9*sin(44*j),x=r*sin(a),z=r*cos(a),h=10+8*cos(j*7.76)
        if(pass||id===22){
          C(x,h-19,z,14,4,30,6,wall,1)
          C(x,h,z,4.3,.05,9,6,snow)
        }else if(nest){
          C(x,(h-25)/2,z,3.5,2,h+25,7,trim,3)
          C(x,h-2,z,8,3,10,7,j%2?'#36988d':'#7dba5d')
        }else if(!wash){
          B(x,h*.5,z,9,h,9,j%2?trim:wall,1,a)
          B(x,h,z,9.1,.18,9.1,glow,4,a)
        }
      }
      for(const h of map.hazards){
        const {x,y,z,r,color=glow,type}=h
        if(type==='ice'){
          C(x,.012,z,r,r,.02,28,'#7cbdeb',2)
          for(let j=0;j<14;j++)L([r*.86*sin(j),.033,r*.86*cos(j)],[r*.52*sin(j+.46),.033,r*.52*cos(j+.46)],.074,.018,snow,4)
          for(let j=0;j<48;j++){
            const a=j*PI/24
            B(r*sin(a),.042,r*cos(a),.79,.05,.095,j%6<3?'#254ba1':'#f44b62',2,a)
          }
        }else{
          C(x,y+.022,z,r,r,.056,16,dark,2)
          C(x,y+.055,z,r*.94,r*.94,.027,16,color,4)
          C(x,y+.074,z,r*.83,r*.83,.027,16,trim,2)
          if(type==='boost')for(let j=-1;j<=1;j++)for(const s of sides)
            L([x+s*.8,y+.1,z+j*.56-.24*h.dz],[x,y+.1,z+j*.56+.24*h.dz],.13,.042,glow,4)
        }
      }
    }
    function animate(g,t){
      for(const {x,y,z,type,color=glow,r} of map.hazards){
        if(type==='ice')continue
        for(let j=0;j<12;j++){
          const a=j*PI/6+t*1.8,f=(t*.72+j*.618)%1
          if(type==='boost')g.box(x+r*.81*sin(a),y+.13,z+r*.81*cos(a),.1,.1,.1,glow,4)
          else g.box(x+r*.86*sin(a),y+.18+f*(type==='stream'?4.8:2),z+r*.86*cos(a),.078,.42*(1-f)+.08,.08,color,4,a,.38)
        }
      }
      if(id===22||pass){
        for(let i=0;i<134;i++){
          const x=(i*17.11+t*(pass?4:1))%60-30,z=i*31.24%60-30
          g.box(x,13-(i*7.93+t*2)%15,z,.059,.065,.059,'#dbffff',4,t+i)
        }
      }else if(nest){
        for(let j=0;j<9;j++){
          const a=t*.27+j*5.3,x=20*sin(a),z=22*cos(a),y=11+2*sin(j+t)
          for(const s of sides)g.bar([x,y,z],[x+s*sin(a)*.93,y+.58*sin(t*7+j),z+s*cos(a)*.93],.14,.12,dark,2)
        }
      }else if(wash){
        for(const a of sides)for(const b of sides)for(let j=0;j<9;j++){
          const u=t*a*b*2+j*.698,r=1.48+.17*sin(3*u),c=j%3?glow:'#71ffff'
          for(const k of sides){
            g.box(15*a+3.2*k,3+r*sin(u),15*b+r*cos(u),.07,.26,.47,c,4,0,0,-u)
            g.box(15*a+r*cos(u),3+r*sin(u),15*b+3.2*k,.47,.26,.07,c,4,0,u)
          }
        }
      }else if(id===20){
        for(const s of sides)for(const j of [1,2]){
          const a=t*(j===1?.38:-.16)*s
          g.bar([0,11,s*6.25],[(2.08-j*.46)*sin(a),11+(2.08-j*.46)*cos(a),s*6.25],.13,.091,j===1?dark:'#ee3b29',2)
        }
        for(let i=0;i<12;i++){
          const a=t*.48+i*PI/6
          g.box(2.2*sin(a),7.3+sin(a*3),2.2*cos(a),.56,.56,.56,i%2?glow:dark,i%2?4:2,a,t)
        }
      }
    }
  }
  for(let id=20;id<=25;id++)maps.push(encore(id))

  // Pharaoh's Crypt. A stepped pyramid in open desert. The sand around it
  // and two scaffolds up the faces are the outside; the fight is inside.
  // Each face has a ground portal into the lower ring, a terrace portal
  // into the upper ring, a treasury with a robbers' crawl out to the sand,
  // and a stairwell between the rings. Both rings open on the burial
  // chamber, whose gallery runs at the upper ring's floor. A shaft climbs
  // from the chamber roof to an open hole on the summit: drop in from the top.
  // The masonry is carved, not placed: each band of height is the solid
  // tier minus the tunnels crossing it, merged into as few boxes as possible.
  // Everything is laid out on the north face, x along it and z outward,
  // then turned a quarter at a time about the centre.
  function crypt(){
    const {sin,cos,PI,abs,min,max,round,floor:fl}=Math
    const E=36,T=3.6,tiers=[24,20,16,12,8,4],summit=T*tiers.length
    const low=3,upper=T,top=T+3,high=2*T,crown=2*T+3,tomb=7.5,vault=13.8,G=.25
    const sandstone='#d8b27a',stone='#c39760',shade='#4a301d',gold='#efbe4c',flame='#ffa43a',sand='#e7c78f',timber='#94673b',lapis='#2a5a9e'
    const map={name:"Pharaoh's Crypt",extent:E,ceiling:28,track:10,encore:true,tags:['new'],
      preview:{x:-11,y:3.4,z:34.5,yaw:2.35,pitch:.14},draw,animate,
      boxes:[],hazards:[],spawns:[],pickups:[],lights:[],cover:[]}
    kit(map,{wall:sandstone,trim:gold,dark:shade,glow:flame,floor:stone,mat:1})
    // The north face's frame turned k quarters clockwise seen from above.
    const turn=(k,x,z)=>[[x,z],[z,-x],[-x,-z],[-z,x]][k]
    const rect=(k,x0,x1,z0,z1)=>{
      const [a,b]=turn(k,x0,z0),[c,d]=turn(k,x1,z1)
      return [min(a,c),max(a,c),min(b,d),max(b,d)]
    }
    const solid=(kind,x,z,w,d,h,base=0,extra)=>{
      const b={kind,x,z,w,d,h,y:base+h/2,...extra}
      map.boxes.push(b)
      return b
    }
    const block=(k,kind,x0,x1,z0,z1,y0,y1,extra)=>{
      const [a,b,c,d]=rect(k,x0,x1,z0,z1)
      return solid(kind,(a+b)/2,(c+d)/2,b-a,d-c,y1-y0,y0,extra)
    }
    const drum=(kind,x,z,r,h,base=0)=>solid(kind,x,z,2*r,2*r,h,base,{r})
    const pad=(type,k,x,z,y=0)=>{const [u,v]=turn(k,x,z);map.pickups.push({type,x:u,z:v,y})}
    const light=(k,x,z,y,r)=>{const [u,v]=turn(k,x,z);map.lights.push({x:u,z:v,y,r})}
    const cover=(kind,k,x,z,span)=>{
      const [u,v]=turn(k,x,z)
      map.cover.push(span?[kind,u,v,k%2,span]:[kind,u,v,0])
    }
    // A flight of twelve steps, 3.6 m up, from x0 toward x1 along z0..z1.
    const flight=(k,kind,x0,dir,z0,z1,base=0)=>{
      for(let i=0;i<12;i++){
        const a=x0+dir*.5*i,b=a+dir*.5
        block(k,kind,min(a,b),max(a,b),z0,z1,base,base+.3*(i+1))
      }
    }
    // Hollow spaces. Each one runs a little past the face it opens on,
    // so carving never leaves a sliver of stone across a mouth.
    const voids=[]
    const hollow=(k,x0,x1,z0,z1,y0,y1)=>{
      const [a,b,c,d]=rect(k,x0,x1,z0,z1)
      voids.push({a,b,c,d,y0,y1})
    }
    for(let k=0;k<4;k++){
      // Lower ring, at the sand.
      hollow(k,6,9,13.5,24.5,0,low)             // ground portal
      hollow(k,-14,11,11,14,0,low)              // lower ring
      hollow(k,-4.25,-1.75,7,11.5,0,low)        // chamber door
      // The stairwells stand back from the rings, so the opening above
      // a flight always clears the ring ceiling beside it.
      hollow(k,-7.5,.5,14,16.5,0,low)           // stair foot
      hollow(k,-7.5,-2,14,16.5,low,top)         // stairwell
      hollow(k,-10,-2,13.5,16.5,upper,top)      // landing
      hollow(k,-13,-10.5,13.5,17,0,low)         // treasury passage
      hollow(k,-17,-9,16.5,21.5,0,low)          // treasury
      hollow(k,-10.5,-9,21,24.5,0,1.45)         // robbers' crawl
      // Windows have a low sill to step over and room to walk through upright.
      hollow(k,-13.25,-11.25,21,24.5,.4,2.4)    // treasury window
      // Upper ring, at the first terrace.
      hollow(k,-13.5,11,11,13.5,upper,top)      // upper ring
      hollow(k,-1.5,1.5,13,20.5,upper,top)      // terrace portal
      hollow(k,-4.25,-1.75,7,11.5,upper,upper+2.5) // gallery door
      // High ring, at the second terrace. The north and south stairwells
      // climb to it, and only the north face opens on the terrace.
      hollow(k,-13,10.5,10.5,13,high,crown)     // high ring
      hollow(k,-9,-7,12.5,16.5,high+.4,high+2.4) // window on the terrace
      if(k%2)hollow(k,5,7,12.5,16.5,high+.4,high+2.4)
      if(k%2===0){
        hollow(k,2,9,13.5,15.5,upper,top)       // high stair foot
        hollow(k,3.5,9,13,15.5,top,crown)       // high stairwell
        hollow(k,9,11.5,12.5,15.5,high,crown)   // high landing
        hollow(k,-4.25,-1.75,7,11.5,high,high+2.5) // high gallery door
      }else hollow(k,-4.25,-1.75,7,11.5,high,high+2.5) // balcony door
      if(k===0)hollow(k,-1.5,1.5,12.5,16.5,high,crown) // high portal
    }
    voids.push({a:-tomb,b:tomb,c:-tomb,d:tomb,y0:0,y1:vault})
    voids.push({a:-1.5,b:1.5,c:-1.5,d:1.5,y0:vault,y1:summit})
    // Carve each band on a quarter-metre grid, then merge solid cells into
    // rectangles, and stack a rectangle on the identical one beneath.
    const cuts=new Set([0,summit,...tiers.map((_,i)=>i*T)])
    for(const v of voids)for(const y of [v.y0,v.y1])if(y>0&&y<summit)cuts.add(+y.toFixed(3))
    const levels=[...cuts].sort((a,b)=>a-b),open=new Map()
    for(let n=0;n+1<levels.length;n++){
      const y0=levels[n],y1=levels[n+1],H=tiers[fl((y0+1e-6)/T)],cells=round(2*H/G)
      const across=voids.filter(v=>v.y0<=y0+1e-6&&v.y1>=y1-1e-6)
      const fill=[]
      for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
        const x=-H+(i+.5)*G,z=-H+(j+.5)*G
        fill.push(!across.some(v=>x>v.a&&x<v.b&&z>v.c&&z<v.d))
      }
      const used=fill.map(f=>!f),next=new Map()
      for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
        if(used[j*cells+i])continue
        let w=1,d=1
        while(i+w<cells&&!used[j*cells+i+w])w++
        grow:while(j+d<cells){
          for(let u=0;u<w;u++)if(used[(j+d)*cells+i+u])break grow
          d++
        }
        for(let v=0;v<d;v++)for(let u=0;u<w;u++)used[(j+v)*cells+i+u]=true
        const key=[i*G-H,(i+w)*G-H,j*G-H,(j+d)*G-H].map(n=>n.toFixed(2)).join()
        const below=open.get(key)
        if(below){below.h+=y1-y0;below.y=below.base+below.h/2;next.set(key,below);continue}
        const [x0,x1,z0,z1]=key.split(',').map(Number)
        next.set(key,solid('stone',(x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,y1-y0,y0,{base:y0}))
      }
      open.clear()
      for(const [k,b] of next)open.set(k,b)
    }
    for(const b of map.boxes)delete b.base
    solid('sand',0,0,2*E,2*E,1,-1)
    for(const s of sides){
      solid('rim',s*(E+.5),0,1,2*E+2,6)
      solid('rim',0,s*(E+.5),2*E,1,6)
    }
    // The burial chamber: a gallery ledge on every wall, a stair along each
    // wall from the floor to the next ledge round, and a dais. A second,
    // higher gallery spans the north and south walls at the high ring.
    for(let k=0;k<4;k++){
      block(k,'ledge',-tomb,-.5,5.5,tomb,low,upper)
      flight(k,'step',-.5,1,5.5,tomb)
      flight(k,'step',-1.5,-1,14.5,16.5)
      // East and west, the high ring opens on a balcony over the chamber.
      if(k%2)block(k,'ledge',-4.75,-1.25,6,tomb,top,high)
      if(k%2===0){
        block(k,'ledge',-tomb,tomb,5.5,tomb,top,high)
        flight(k,'step',3,1,13.5,15.5,upper)
      }
      const [x,z]=turn(k,5.85,5.85)
      drum('column',x,z,.35,low)
    }
    // The sarcophagus carries the prize. Two steps at its foot lead up to the lid.
    solid('dais',0,0,4,5,.3)
    solid('coffin',0,0,1.3,2.6,.9,.3)
    solid('step',0,-1.55,1.3,.5,.3,.3)
    solid('step',0,-2.05,1.3,.5,.3,.3)
    map.boxes.at(-1).h=.3
    map.boxes.at(-2).h=.6;map.boxes.at(-2).y=.6
    // Outside: one scaffold up the north face to the second terrace and the
    // high portal, and one up the south face to the first terrace.
    flight(0,'planks',-4,1,24,26)
    for(let x=-3.75;x<2;x+=2.25){const [u,v]=turn(0,x,26.12);drum('pole',u,v,.09,4.7)}
    flight(0,'planks',3,1,20,22,T)
    for(let x=3.25;x<10;x+=2.25){const [u,v]=turn(0,x,22.12);drum('pole',u,v,.09,4.7,T)}
    flight(2,'planks',-4,1,24,26)
    for(let x=-3.75;x<2;x+=2.25){const [u,v]=turn(2,x,26.12);drum('pole',u,v,.09,4.7)}
    // Sheltered starts in the four corners of the sand. The screen hides the
    // long side, the ruined pylon at the end hides the next corner along.
    for(const [a,b] of corners){
      map.spawns.push({x:a*30,z:b*32,y:0,yaw:-a*PI/2})
      map.pickups.push({type:'pistol',x:a*26.5,z:b*32,y:0})
      solid('ruin',a*28,b*27.5,8.5,2,3.6)
      solid('pylon',a*19,b*32,1.6,4,4.5)
    }
    // Clutter on the sand. East: obelisks, one toppled, and quarry blocks.
    // West: an excavation camp. North and south: stumps between the pylons.
    solid('obelisk',30,7,1.4,1.4,8)
    solid('fallen',28.5,-7,1.3,7,1.3)
    solid('quarry',32,-17,3,2.5,2.2)
    solid('quarry',27.5,16.5,2.5,3,1.8)
    solid('tent',-30,-7,3.5,3,2.6)
    solid('cargo',-26.75,-14,1.5,1.5,1.5)
    solid('cargo',-28.5,-15,1.5,1.5,3)
    drum('palm',-32.5,6,.35,6.5)
    drum('palm',-29.5,10.5,.3,5.5)
    drum('stub',-27.5,2,.7,2.2)
    drum('stub',8,30,.7,3)
    drum('stub',-8,-30,.7,2.4)
    solid('quarry',11,-29.5,3,2.2,1.9)
    // Pads are all inside: the prize on the dais, the galleries, the ring
    // corners and the treasuries. Only the starting pistols are outside.
    map.pickups.push({type:'rocket',x:0,z:.35,y:1.2})
    for(let k=0;k<4;k++){
      pad(k%2?'gravity':'sword',k,-6.5,6.5,upper)
      pad('shotgun',k,-12.5,12.5)
      pad(k%2?'sword':'gravity',k,-12.25,12.25,upper)
      pad(k%2?'shotgun':'sword',k,-15,19)
      if(k%2===0){
        pad('rocket',k,0,6.5,high)
        pad('shotgun',k,-11.75,11.75,high)
        light(k,-1.5,11.75,9.2,7)
      }
      light(k,-1.5,12.5,2.2,8)
      light(k,-12.25,12.25,5.6,7)
    }
    map.lights.push({x:0,y:9,z:0,r:14})
    // Breakable cover: doors and glass in the chamber doors, a crate in
    // each treasury and supplies against each corner screen.
    for(let k=0;k<4;k++){
      if(k%2===0)cover('door',k,-3,10.89,2.5)
      else cover('glass',k,-3,10.94,2.5)
      // Tucked into the far corner, clear of the passage and the crawl.
      const kind=k%2?'box':'crate',half=k%2?.475:.725
      cover(kind,k,-17+half,21.5-half)
    }
    for(const [i,[a,b]] of corners.entries()){
      const kind=['barrel','stack','barrel','crate'][i],half={barrel:.5,stack:.75,crate:.725}[kind]
      map.cover.push([kind,a*23.5,b*(28.5+half),0])
    }
    // Wall torches in the north face's frame: x, y, wall face z, facing.
    const torches=[[-8,2.1,11,1],[4,2.1,11,1],[-8,5.4,11,1],[4,5.4,11,1],[-4.8,9,10.5,1],[2.5,9,10.5,1],[-15.3,2.1,21.5,-1],[2,5.2,tomb,-1]]
    map.traverse=travel(map)
    return map

    function draw(g){
      const B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g)
      for(const {x,y,z,w,h,d,r,kind} of map.boxes){
        const top=y+h/2,base=y-h/2
        if(kind==='sand'){
          // Flagstones under the pyramid, rippled sand round it.
          const H=tiers[0],ring=(E-H)/2
          B(0,y,0,2*H,h,2*H,stone,9)
          for(const s of sides){
            B(0,y,s*(H+ring),2*E,h,2*ring,sand,5)
            B(s*(H+ring),y,0,2*ring,h,2*H,sand,5)
          }
        }
        else if(kind==='stone')B(x,y,z,w,h,d,sandstone,1)
        else if(kind==='rim'){
          B(x,y,z,w,h,d,stone,1)
          B(x,top-.12,z,w+.08,.24,d+.08,shade,2)
        }else if(kind==='ledge'){
          B(x,y,z,w,h,d,stone,1)
          B(x,top-.06,z,w+.04,.12,d+.04,gold,2)
        }else if(kind==='step'||kind==='dais'){
          B(x,y,z,w,h,d,stone,1)
          B(x,top-.03,z,w+.02,.06,d+.02,kind==='dais'?gold:shade,2)
        }else if(kind==='planks'){
          B(x,y,z,w,h,d,timber,3)
          B(x,top-.04,z,w+.03,.08,d+.03,'#6b4524',3)
        }else if(kind==='pole'){
          C(x,y,z,r,r,h,8,timber,3)
          C(x,top-.08,z,r+.03,r+.03,.16,8,shade,2)
        }else if(kind==='column'){
          // Papyrus columns: a bundled shaft under an open capital.
          C(x,y-.2,z,r*.9,r,h-.4,10,stone,1)
          C(x,top-.25,z,r,r*1.45,.5,10,gold,2)
          for(const f of [.22,.5,.78])C(x,base+h*f,z,r*.98,r*.98,.07,10,lapis,2)
        }else if(kind==='coffin'){
          B(x,y,z,w,h,d,gold,2)
          B(x,top-.08,z,w+.06,.16,d+.06,lapis,2)
          for(const s of sides)B(x+s*(w/2+.005),y,z,.01,h*.5,d*.7,lapis,2)
          for(let i=-2;i<=2;i++)B(x,y,z+i*.42,w+.02,.08,.12,shade,2)
        }else if(kind==='ruin'||kind==='pylon'||kind==='quarry'){
          B(x,y,z,w,h,d,kind==='quarry'?sandstone:stone,1)
          B(x,top-.1,z,w+.08,.2,d+.08,shade,2)
          if(kind==='pylon'){
            B(x,top-.55,z,w+.12,.3,d+.12,gold,2)
            for(const s of sides)B(x,2.2,z+s*(d/2+.005),w*.55,.9,.01,lapis,2)
          }
          if(kind==='quarry'){
            // Lashed to a sledge: runners and two rope bands.
            const long=w>d
            for(const s of sides){
              B(x+(long?0:s*w*.35),.1,z+(long?s*d*.35:0),long?w+.8:.22,.2,long?.22:d+.8,timber,3)
              B(x+(long?s*w*.25:0),y,z+(long?0:s*d*.25),long?.1:w+.04,h+.02,long?d+.04:.1,'#b99357',2)
            }
          }
        }else if(kind==='fallen'){
          // A toppled obelisk lying along z, its point broken off at one end.
          B(x,y,z-.5,w,h,d-1,stone,1)
          for(let i=0;i<3;i++){const s=1-.25*(i+1);B(x,y,z+d/2-1+.17+.33*i,w*s,h*s,.33,i===2?gold:stone,i===2?2:1)}
          for(const s of sides)for(let i=0;i<5;i++)B(x+s*(w/2+.005),y,z-d/2+.8+i*1.1,.01,.32,.5,i%2?lapis:gold,2)
        }else if(kind==='tent'){
          // Canvas over a ridge pole: two slanted panels inside the box.
          const pitch=Math.atan2(h-.2,w/2)
          for(const s of sides)B(x+s*w/4,y,z,Math.hypot(w/2,h-.2)-.05,.06,d,'#e8dcc0',3,0,-s*pitch)
          B(x,top-.08,z,.14,.14,d+.2,timber,3)
          for(const s of sides)C(x,y,z+s*(d/2+.02),.06,.06,h,6,timber,3)
          B(x,.02,z,w*.8,.04,d*.9,'#7a4a2e',3)
        }else if(kind==='cargo'){
          B(x,y,z,w,h,d,timber,3)
          for(const s of sides){
            B(x,y,z+s*(d/2+.01),w-.1,.14,.02,'#6b4524',3)
            B(x+s*(w/2+.01),y,z,.02,.14,d-.1,'#6b4524',3)
          }
          B(x,top-.04,z,w+.03,.08,d+.03,shade,2)
        }else if(kind==='palm'){
          C(x,y,z,r*.75,r,h,8,'#7a5532',3)
          for(let i=1;i<6;i++)C(x,i*h/6,z,r*.98,r*1.02,.1,8,'#5c3f22',3)
          for(let f=0;f<7;f++){
            const b=f*PI*2/7+x
            L([x,top,z],[x+2.3*sin(b),top-.9,z+2.3*cos(b)],.55,.05,f%2?'#4f7d3a':'#6a9a44',3)
          }
        }else if(kind==='stub'){
          // A broken column: fluted drums with a jagged top course.
          C(x,y-.15,z,r,r,h-.3,12,stone,1)
          C(x,top-.15,z,r*.92,r*.8,.3,7,sandstone,1)
          for(let i=1;i<4;i++)C(x,i*h/4,z,r*1.02,r*1.02,.06,12,shade,2)
        }else if(kind==='obelisk'){
          // The point is a stack of shrinking courses inside the box.
          B(x,(h-1.4)/2,z,w,h-1.4,d,stone,1)
          for(let i=0;i<4;i++){
            const s=w*(1-.22*(i+1))
            B(x,h-1.4+.175+.35*i,z,s,.35,s,i===3?gold:stone,i===3?2:1)
          }
          for(const s of sides)for(let i=0;i<5;i++){
            B(x+s*(w/2+.005),1.4+i*.9,z,.01,.5,.32,i%2?lapis:gold,2)
            B(x,1.4+i*.9,z+s*(d/2+.005),.32,.5,.01,i%2?gold:lapis,2)
          }
        }
      }
      // Cornices round each tier, and a gilded cap course on the summit.
      for(const [i,H] of tiers.entries()){
        const y=(i+1)*T
        for(const s of sides){
          B(0,y-.11,s*(H+.06),2*H+.24,.22,.12,i===tiers.length-1?gold:shade,2)
          B(s*(H+.06),y-.11,0,.12,.22,2*H,i===tiers.length-1?gold:shade,2)
        }
      }
      for(let k=0;k<4;k++)g.group([0,0,0],k*PI/2,0,0,1,()=>{
        // Portals. The group turns local x, z onto the face like turn().
        portal(7.5,24,3,low)
        portal(0,20,3,upper,top)
        if(k===0)portal(0,16,3,high,crown)
        // Robbers' crawl, roughly hacked through the casing.
        B(-9.75,1.52,24.03,1.7,.14,.06,shade,2)
        // Torches in the rings and on the chamber walls.
        for(const [tx,ty,tz,s] of torches){
          B(tx,ty-.25,tz+s*.09,.12,.5,.18,shade,2)
          C(tx,ty+.05,tz+s*.2,.13,.09,.2,8,gold,2)
        }
        // Painted friezes along the ring walls and round the chamber.
        for(const y of [2.3,5.9]){
          frieze(-11,-4.25,11,y,1)
          frieze(-1.75,11,11,y,1)
        }
        frieze(-10.5,-4.25,10.5,9.95,1)
        frieze(-1.75,10.5,10.5,9.95,1)
        // Window frames on the casing: treasury and high ring.
        window(-12.25,24,2,.4,2.4)
        window(-8,16,2,high+.4,high+2.4)
        if(k%2)window(6,16,2,high+.4,high+2.4)
        frieze(-7.5,7.5,tomb,12.6,-1)
        frieze(-7.5,7.5,tomb,11.4,-1)
        // Scaffold braces and a ladder of cross bars on each pole bay.
        if(k%2===0)for(let x=-3.75;x<-1;x+=2.25){
          L([x,.4,26.12],[x+2.25,4.3,26.12],.07,.07,timber,3)
          L([x,4.4,26.12],[x+2.25,4.4,26.12],.09,.09,timber,3)
        }
        if(k===0)for(let x=3.25;x<7.6;x+=2.25){
          L([x,T+.4,22.12],[x+2.25,T+4.3,22.12],.07,.07,timber,3)
          L([x,T+4.4,22.12],[x+2.25,T+4.4,22.12],.09,.09,timber,3)
        }
      })
      // Hieroglyphs round the sarcophagus dais.
      for(let i=0;i<16;i++){
        const a=i*PI/8
        B(1.75*sin(a),.302,1.75*cos(a),.22,.004,.1,i%2?lapis:shade,2,a)
      }
      // The shaft is lined with gold where it meets the chamber and where
      // it breaks the summit.
      for(const y of [vault-.08,summit-.08])for(const s of sides){
        B(0,y,s*1.56,3.24,.16,.12,gold,2)
        B(s*1.56,y,0,.12,.16,3,gold,2)
      }
      // Dunes, palms and two distant pyramids beyond the rim.
      for(let j=0;j<20;j++){
        const a=j*PI/10+.13,R=60+6*sin(j*3.1),x=R*sin(a),z=R*cos(a)
        C(x,-1.2,z,13+3*sin(j*1.7),5,4.6+1.4*cos(j*2.3),9,j%2?sand:'#d9b273',5)
        if(j%3===0){
          const px=(R-9)*sin(a+.08),pz=(R-9)*cos(a+.08)
          L([px,0,pz],[px+.9,7.5,pz+.4],.28,.2,'#7a5532',3)
          for(let f=0;f<6;f++){
            const b=f*PI/3
            L([px+.9,7.5,pz+.4],[px+.9+2.4*sin(b),6.6,pz+.4+2.4*cos(b)],.5,.05,'#4f7d3a',3)
          }
        }
      }
      for(const [x,z,s] of [[-70,-48,9],[62,-66,6]])for(let i=0;i<4;i++)
        B(x,i*s*.5+s*.25,z,s*(2-i*.45),s*.5,s*(2-i*.45),i===3?gold:sandstone,1)
      function portal(x,z,span,y0,y1=y0+3){
        const h=y1-y0
        for(const s of sides){
          B(x+s*(span/2+.3),y0+h/2+.15,z+.07,.6,h+.3,.14,stone,1)
          B(x+s*(span/2+.3),y0+h*.55,z+.145,.36,h*.5,.01,lapis,2)
        }
        B(x,y1+.32,z+.07,span+1.4,.64,.14,stone,1)
        B(x,y1+.32,z+.15,span+1.2,.12,.02,gold,2)
        C(x,y1+.33,z+.16,.26,.26,.04,14,gold,4,PI/2)
        for(const s of sides)B(x+s*.75,y1+.36,z+.155,1,.16,.02,lapis,2,0,s*.12)
        B(x,y0+.02,z-.3,span,.04,.9,shade,2)
      }
      // A painted band on the wall face at z=at, which faces toward s.
      function window(x,z,span,y0,y1){
        for(const s of sides)B(x+s*(span/2+.15),(y0+y1)/2,z+.06,.3,y1-y0+.3,.12,stone,1)
        B(x,y1+.12,z+.06,span+.6,.24,.12,stone,1)
        B(x,y0-.05,z+.07,span+.4,.1,.14,gold,2)
        B(x,y1+.13,z+.125,span*.6,.08,.01,lapis,2)
      }
      function frieze(from,to,at,y,s){
        const n=fl((to-from)/.8),face=at+s*.012
        B((from+to)/2,y+.33,face,to-from,.05,.02,gold,2)
        B((from+to)/2,y-.33,face,to-from,.05,.02,gold,2)
        for(let i=0;i<n;i++){
          const u=from+(i+.5)*(to-from)/n,k=i%4
          if(k===0)C(u,y,face+s*.006,.14,.14,.01,8,lapis,2,PI/2)
          else B(u,y+(k===2?.08:-.04),face+s*.006,k===1?.09:.22,k===1?.36:.12,.012,k===3?flame:shade,k===3?4:2)
        }
      }
    }
    function animate(g,t){
      // Torch flames flicker and the dust turns slowly in the chamber.
      for(let k=0;k<4;k++)g.group([0,0,0],k*PI/2,0,0,1,()=>{
        for(const [i,[tx,ty,tz,s]] of torches.entries()){
          const f=sin(t*11+i*2.1+k)*.5+.5
          g.box(tx,ty+.28+.05*f,tz+s*.2,.13,.26+.1*f,.13,flame,4,t*3+i)
          g.box(tx,ty+.45+.06*f,tz+s*.2,.06,.12,.06,'#fff1b0',4,t*5+i)
        }
      })
      for(let i=0;i<40;i++){
        const a=i*2.4+t*.15,r=.4+1.2*((i*.37)%1),y=1.8+((i*.618+t*.05)%1)*8
        g.box(r*sin(a),y,r*cos(a),.05,.05,.05,'#ffe6a8',4,a,t)
      }
    }
  }

  // After Hours. Each arena has two featured weapons, its own landmark
  // and one interaction driven by the same clock as player prediction.
  const afterHours=[
    ['Tilt City', 5,'coin balloon','#c52873','#392458','#171233','#57ffee','#44265e',[-8,5,-11,.61,-.17]],
    ['Pressure Dome',6,'trident pearl','#158da0','#174064','#0c223f','#80ffce','#357a93',[-5.4,3.25,-8,.6,.02]],
    ['Petal Shrine',17,'fan star','#bd354b','#592349','#221b39','#ffcc57','#d78268',[-6,5,-15,.38,-.08]],
    ['Sunny Side Up',13,'pan hive','#e48a2e','#9a3f2a','#632438','#83fff9','#ffd990',[-6,5,-8,.68,-.17]],
    ['Gold Rush',10,'drill duo','#915330','#55343d','#222338','#ffcd3d','#c68a4b',[-18,6,-5,1.17,-.15]],
    ['Thunderhead',8,'rod prism','#475c94','#293364','#161b43','#7dfff5','#7989b5',[-7,5,-12,.56,-.11]]
  ]
  function festival(id){
    const {sin,cos,PI,abs,hypot,min,max}=Math
    const [name,track,signature,wall,trim,dark,glow,floor,preview]=afterHours[id-26]
    const [x,y,z,yaw,pitch]=preview
    const tilt=id===26,sea=id===27,shrine=id===28,brunch=id===29,mine=id===30,storm=id===31
    const extent=32,wood=shrine||mine||brunch,mat=wood?3:2
    const map={name,extent,track,features:signature.split(' '),ceiling:18,preview:{x,y,z,yaw,pitch},
      boxes:[],hazards:[],lights:[],spawns:[],pickups:[],draw,animate}
    const K=kit(map,{wall,trim,dark,glow,floor,mat})
    const block=(kind,x,z,w,d,h,base=0,r)=>map.boxes.push({kind,x,y:base+h/2,z,w,h,d,r})
    const drum=(kind,x,z,r,h)=>block(kind,x,z,r*2,r*2,h,0,r)
    const pad=(type,x,z,y=0)=>map.pickups.push({x,z,y,type})
    const light=(x,z,y=3,r=9)=>map.lights.push({x,z,y,r})
    const field=(type,x,z,r,extra)=>map.hazards.push({type,x,z,r,y:0,...extra})
    const slab=(x,z,w,d,kind='island')=>block(kind,x,z,w,d,1,-1)
    const stairZ=(x,z,sign,w=3,n=12)=>K.stairs(x,z,sign>0?'n':'s',n,w)
    const stairX=(x,z,sign,w=3,n=12)=>K.stairs(x,z,sign>0?'e':'w',n,w)
    const deck=(x,z,w,d,y=3.6)=>K.catwalk(x,z,w,d,y,'',false)
    if(shrine||mine)map.voidY=-10
    else{
      slab(0,0,64,64)
      for(const s of sides){
        block('rim',s*32.5,0,1,64,sea?10:6)
        block('rim',0,s*32.5,64,1,sea?10:6)
      }
    }
    for(const [a,b] of corners){
      const turn=sea||brunch||storm
      const at=(u,v)=>turn?[b*v,a*u]:[a*u,b*v]
      const [x,z]=at(23,25)
      map.spawns.push({x,z,y:0,yaw:turn?a>0?PI:0:-a*PI/2})
      pad('pistol',...at(20,25))
      spawnCover(block,at,turn,12.5,'screen',4.2)
      light(...at(16,22.5))
    }
    if(tilt){
      // A giant pinball playfield with paired ramps above the outside lanes.
      map.bumpers=[]
      const bumper=(x,z,r)=>{
        drum('bumper',x,z,r,2.4)
        map.bumpers.push({x,z,r})
      }
      bumper(0,0,2.25)
      for(const [a,b] of corners){
        bumper(a*7,b*6,1.65)
        stairZ(a*16,b*12,-b,3.6)
        block('arcade',a*23,b*11,5,5,6)
        block('arcade',a*9,b*16,4,4,5)
        pad('shotgun',a*19,b*15)
        pad('sword',a*11,b*7)
        field('boost',a*28,b*15,1.6,{dx:0,dz:-b})
      }
      for(const s of sides){
        deck(s*16,0,3.6,12)
        K.glass(s*12.2,0,4,3.6,3.6)
        pad('rocket',s*16,0,3.6)
        pad('gravity',0,s*9)
        pad('rocket',0,s*24)
        block('flipper',s*4,s*19,8,2.2,2.7)
        block('arcade',s*22,0,4,7,6)
        block('screen',-s*5,s*25,2.6,7,4.8)
        block('screen',0,s*13,4,2.2,2.5)
        light(0,7*s)
      }
    }else if(sea){
      // Moon pool. A glass observation bridge links two pressure labs.
      for(const s of sides){
        K.room({x:0,z:16*s,w:14,d:8,open:[['e',0,3,'door'],['w',0,3,'door'],[s>0?'s':'n',0,5,'window']]}).stair(s>0?'n':'s',s,2)
        deck(0,s*9.5,4,5)
        pad('rocket',0,16*s,3.6)
        pad('shotgun',0,16*s)
        pad('gravity',0,s*6,3.6)
        pad('sword',s*12,0)
        field('stream',s*5,0,1.7,{top:6.5})
        block('screen',s*19,0,2.7,11,4.8)
        drum('reef',s*25,0,2,6)
        drum('reef',s*3,s*26,3.1,6)
        for(const j of sides){
          drum('tank',s*12,j*10,3,8)
          drum('reef',s*8,j*4.8,1.4,3.4)
          // Leave a 0.9 m strip to walk along the top of the spawn screen.
          drum('reef',s*18.5,j*16,2.6,4.5)
          drum('reef',s*26,j*7,2.45,5)
          pad('shotgun',s*17,j*9)
          pad('sword',s*12,j*20)
          light(s*8,j*8,3.5)
        }
      }
      K.glass(0,0,4,14,3.6)
      pad('rocket',0,0)
    }else if(shrine){
      // Four floating gardens, an inner temple and a high north-south crossing.
      slab(0,0,14,14)
      for(const [a,b] of corners){
        slab(a*18.5,b*18.5,23,23)
        drum('sakura',a*15,b*15,1.6,7)
        block('pagoda',a*25,b*13,6,6,7)
        block('screen',a*9,b*18,2,5,3.2)
        pad('shotgun',a*19,b*14)
        pad('sword',a*10,b*10)
      }
      for(const s of sides){
        slab(s*17,0,8,14,'path')
        slab(0,s*16,14,10,'path')
        slab(s*10,0,6,4,'path')
        slab(0,s*9,5,4,'path')
        stairZ(0,s*17,-s,3.4)
        deck(0,s*9,3.4,4)
        deck(0,s*5.5,3.4,3)
        K.glass(0,s*2,3.4,4,3.6)
        drum('sakura',s*18,s*3,1.2,6)
        for(const j of sides)drum('torii',s*3.7,j*4,.56,7.5)
        pad('rocket',0,s*5.5,3.6)
        pad('gravity',s*15,0)
        pad('shotgun',s*27,s*26)
        field('petals',s*10.5,-s*13,1.65)
        light(s*4,0,4)
        light(0,s*15,4)
      }
      pad('sword',0,0)
    }else if(brunch){
      // Tiny fighters on a huge breakfast table. The toast and the jam
      // jars give two different routes onto the raised serving boards.
      for(const s of sides){
        block('toaster',s*16,0,4,9,3.6)
        stairZ(s*16,-s*10.5,s,3)
        deck(s*11,0,6,6)
        field('toast',s*6,0,1.65)
        pad('rocket',s*11,0,3.6)
        pad('sword',s*19,0)
        pad('gravity',0,s*19)
        block('screen',s*25,0,4,9,4.5)
        drum('cake',0,s*12,3.4,4.7)
        block('butter',s*3,s*26,10,3,2.8)
        light(s*7,0,3.5)
        for(const j of sides){
          drum('mug',s*10,j*14,2.7,6)
          drum('cake',s*19,j*16,2.7,4)
          block('butter',s*7,j*6,6,2.5,2.75)
          pad('shotgun',s*14,j*9)
          pad('gravity',s*12,j*21)
          field('ice',s*20,j*8,1.65)
        }
      }
      pad('shotgun',0,0)
    }else if(mine){
      // Open-cut mine. Two ore belts run in opposite directions, flanking
      // a glass rail bridge over a bottomless pit.
      for(const s of sides){
        slab(0,s*19,60,22)
        slab(s*24,0,8,16,'path')
        slab(s*10,0,5,16,'belt')
        stairZ(0,s*17,-s,3)
        deck(0,s*9,3,4)
        pad('rocket',0,s*9,3.6)
        pad('sword',0,s*22)
        pad('shotgun',s*24,0)
        block('minecart',s*24,-s*5,3.3,3.8,2.5)
        block('ore',0,s*27,9,4,5)
        light(s*10,0)
        for(const j of sides){
          block('ore',s*18,j*12,6,6,6)
          block('ore',s*6,j*18,3,6,5)
          block('minecart',s*11.8,j*13,2,4,2.7)
          drum('post',s*3,j*9.8,.51,8)
          pad('shotgun',s*25,j*15)
          pad('gravity',s*10,j*6)
          light(s*4,j*12,4)
        }
      }
      K.glass(0,0,3,14,3.6)
    }else{
      // The storm lab has three safe heights. Cross the centre at floor
      // level for the quick route or run up the two folding switchbacks.
      drum('coil',0,0,2.2,10)
      for(const s of sides){
        stairX(-s*11,s*16,s,3)
        deck(0,s*16,10,3)
        stairX(s*11,s*16,-s,3)
        K.glass(0,s*12,3,5,3.6)
        deck(0,s*8,4,3)
        pad('rocket',0,s*8,3.6)
        pad('gravity',0,s*22)
        pad('sword',s*8,0)
        drum('coil',s*16,0,2,7)
        block('screen',s*26,0,4,10,4)
        block('screen',0,s*27,12,2,4)
        light(0,s*8,5)
        for(const j of sides){
          block('turbine',s*10,j*8,5,5,5)
          block('screen',s*19,j*8,2.2,6,4)
          drum('relay',s*15,j*23,2,5)
          block('screen',s*15.5,j*16,4,3,4)
          drum('relay',s*4,j*4,1,4)
          pad('shotgun',s*16,j*7)
          pad('sword',s*9,j*21)
          field('jump',s*4,j*12,1.3)
          light(s*16,j*7)
        }
      }
    }
    const cyan='#60ffff',pink='#ff418c',gold='#ffc537',cream='#fff4ca',red='#ed4146',ink='#120f29'
    const circle=(g,x,y,z,r,c,thickness,mat=4,n=24)=>{
      for(let j=0;j<n;j++){
        const a=j*PI*2/n
        g.box(x+sin(a)*r,y,z+cos(a)*r,2.05*r*Math.tan(PI/n),thickness,thickness,c,mat,a)
      }
    }
    map.traverse=travel(map)
    return map

    function draw(g){
      const B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g)
      const stripe=(x,z,w,d,c)=>B(x,.019,z,w,.035,d,c,4)
      function lantern(x,y,z){
        C(x,y,z,.38,.38,.99,8,'#ff6559',4)
        for(let j=-2;j<=2;j++)C(x,y+j*.199,z,.39,.39,.034,8,abs(j)===2?dark:gold,2)
        L([x,y+.46,z],[x,y+1.67,z],.044,.044,dark,2)
        B(x,y-.69,z,.075,.38,.075,gold,4)
      }
      for(const {kind,x,y,z,w,d,h,r} of map.boxes){
        if(kind==='island'||kind==='path'||kind==='belt'){
          const path=kind!=='island',along=w>d
          B(x,y,z,w,h,d,path?trim:floor,mat)
          if(path){
            const len=max(w,d),n=Math.ceil(len/.7)
            for(let i=0;i<n;i++){
              const u=((i+.5)/n-.5)*len
              B(x+(along?u:0),-.067,z+(along?0:u),along?len/n-.045:w,.173,along?d:len/n-.045,kind==='belt'?dark:i%3?floor:wall,mat)
            }
          }
          if(map.voidY){
            for(const s of sides){
              const u=along?0:s*(w*.5-.09),v=along?s*(d*.5-.09):0
              B(x+u,-.12,z+v,along?w:.2,.32,along?.2:d,glow,4)
              B(x+u,-.43,z+v,along?w:.41,.31,along?.41:d,dark,2)
              if(kind==='belt')B(x+s*1.61,.048,z,.16,.076,d,'#9196ae',2)
            }
            if(!path){
              C(x,-5,z,min(w,d)*.38,min(w,d)*.64,8.3,7,dark,1)
              for(let i=0;i<7;i++){
                const a=i*PI*2/7
                C(x+w*.32*sin(a),-4.9,z+d*.32*cos(a),1.12,min(w,d)*.19,8.6,6,i%2?trim:wall,1)
              }
            }
          }
          continue
        }
        if(kind==='rim'||kind==='screen'||kind==='flipper'){
          const rim=kind==='rim',long=w>d,len=long?w:d
          const panel=(u,y,w2,h2,extra,c,m=mat)=>B(x+(long?u:0),y,z+(long?0:u),long?w2:w+extra,h2,long?d+extra:w2,c,m)
          B(x,y,z,w,h,d,rim?trim:wall,mat)
          for(const k of [.1,.88])panel(0,k*h,len+.02,.29,.12,dark)
          panel(0,.92*h,len+.036,.085,.128,rim?glow:brunch?cream:mine?gold:glow,4)
          if(rim){
            for(let j=-28;j<=28;j+=8){
              panel(j,h*.5,.48,h+.4,.26,dark)
              panel(j,h*.61,.19,h*.52,.28,glow,4)
              if(sea){
                panel(j+3.9,h*.54,6.9,h*.62,.05,'#09527e',2)
                panel(j+3.9,h*.79,6.9,.086,.08,cyan,4)
              }
              if(tilt)for(let k=-2;k<=2;k++)panel(j+4+k*.94,h*.5,.67,.85+.59*cos(j+k),.15,k%2?gold:pink,4)
            }
          }else{
            for(const s of sides){
              panel(s*(len*.5-.2),y,.4,h+.2,.17,trim)
              panel(s*(len*.5-.2),y,.13,h*.42,.2,shrine?gold:mine?'#ed9c3e':glow,4)
            }
            if(brunch){
              for(let j=1;j<5;j++)panel(0,h*j/5,len-.6,.18,.07,cream,1)
            }else if(shrine)panel(0,h+.16,len+.66,.31,.56,dark,2)
            else if(mine){
              for(const k of sides)for(const j of sides){
                const pt=i=>[x+(long?i*(len*.5-.4):k*(w*.5+.023)),y+j*i*h*.33,z+(long?k*(d*.5+.023):i*(len*.5-.4))]
                L(pt(-1),pt(1),.22,.23,trim,3)
              }
            }else for(let j=-1;j<=1;j++)panel(j*.42,y,.22,.58+.42*(1-abs(j)),.026,tilt?gold:glow,4)
          }
        }else if(kind==='bumper'){
          C(x,.16,z,r+.14,r+.14,.32,20,dark,2)
          C(x,1,z,r*.8,r*.8,1.8,16,wall,2)
          C(x,1.67,z,r,r,.42,24,x?cyan:gold,4)
          C(x,2.1,z,r,r*.83,.46,24,wall,2)
          C(x,2.37,z,r*.85,r*.85,.095,24,dark,2)
          circle(g,x,2.429,z,r*.66,x?pink:gold,.09)
          for(let j=0;j<10;j++){
            const a=j*PI/5
            B(x+sin(a)*r*.8,.96,z+cos(a)*r*.8,.32,.57,.09,gold,4,a,.78)
          }
          circle(g,x,.035,z,r+.52,x?pink:gold,.097)
        }else if(kind==='arcade'){
          const c=x*z>0?cyan:pink
          g.group([x,0,z],x>0?-PI/2:PI/2,0,0,1,()=>{
            B(0,h*.5,0,d,h,w,dark,2)
            B(0,h*.56,w/2,d*.87,h*.37,.035,trim,2)
            for(const k of sides)B(k*(d*.5-.16),h*.5,w/2,.2,h,.083,c,4)
            B(0,h*.88,w/2,d*.79,h*.12,.069,c,4)
            for(let j=-2;j<=2;j++)for(let k=0;k<3;k++)
              B(j*.125*d,(.47+.092*k)*h,w/2+.04,.38,.24,.052,k===1?gold:c,4)
            B(0,h*.31,w/2,d*.89,.35,.17,wall,2)
            for(let j=0;j<4;j++)C(d*(j*.13-.23),h*.31,w/2+.12,.115,.115,.095,8,j%2?gold:cyan,4,PI/2)
            B(0,h*.55,-w*.5,d*.78,h*.62,.11,wall,2)
          })
        }else if(kind==='tank'){
          C(x,y,z,r*.91,r*.91,h,18,'#1361a0',2)
          for(let j=0;j<6;j++){
            const a=j*PI/3
            B(x+r*.94*sin(a),y,z+r*.94*cos(a),.27,h,.28,dark,2,a)
            for(let k=0;k<4;k++){
              const u=a+.22+k*.12,b=.8+(k*2.07+j*1.39)%5.8
              C(x+r*.92*sin(u),b,z+r*.92*cos(u),.1,.14,.257,6,k%2?cyan:glow,4)
            }
          }
          for(const k of sides){
            C(x,y+k*(y-.45),z,r,r,.91,18,dark,2)
            C(x,y+k*(y-.83),z,r+.02,r+.02,.14,18,glow,4)
          }
        }else if(kind==='reef'){
          C(x,h*.28,z,r,r*.7,h*.56,7,'#255072',1)
          for(let j=0;j<7;j++){
            const a=j*2.41,c=j%2?'#fd6b87':'#ffa361',v=h*(.88-.048*j)
            const p=[x+r*.62*sin(a),v,z+r*.62*cos(a)]
            L([x+r*.35*sin(a),.4,z+r*.35*cos(a)],p,.41,.28,c)
            L([p[0],v-.46,p[2]],[p[0]+.48*sin(a+2),v+.12,p[2]+.48*cos(a+2)],.18,.18,c)
            C(...p,.18,.1,.29,6,'#fff4af',4)
          }
        }else if(kind==='torii'){
          C(x,y,z,r,r*.93,h,12,'#ed452c',3)
          for(const u of [.55,5.58,6.68]){
            C(x,u,z,r+.083,r+.083,.26,12,dark,2)
            C(x,u+.13,z,r+.1,r+.1,.053,12,gold,4)
          }
        }else if(kind==='pagoda'){
          B(x,y,z,w,h,d,'#842040',3)
          for(let j=0;j<3;j++){
            const len=w+.92-j*.44,u=h+j*2.4
            if(j)B(x,u-1,z,len-1.3,2,len-1.3,wall,3)
            for(const s of sides){
              const a=j?len/2-.64:w/2+.023
              B(x+s*a,u-1.37,z,.068,1.3,len*.51,gold,4)
              B(x,u-1.37,z+s*a,len*.51,1.3,.068,gold,4)
              for(let k=-1;k<=1;k++){
                B(x+s*(a+.04),u-1.37,z+k*.71,.12,1.4,.13,trim,3)
                B(x+k*.71,u-1.37,z+s*(a+.04),.13,1.4,.12,trim,3)
              }
            }
            for(let k=0;k<4;k++)B(x,u+k*.19,z,len-k*.65,.28,len-k*.65,k?dark:'#314663',2)
            for(const a of sides)for(const b of sides){
              L([x,y*2+j*2.4+.71,z],[x+a*len*.54,u+.18,z+b*len*.54],.16,.16,gold,2)
              if(!j)lantern(x+a*3.23,4.98,z+b*3.23)
            }
          }
          C(x,h+6.55,z,.37,0,2.36,8,gold,4)
        }else if(kind==='sakura'){
          C(x,h*.5,z,r,r*.64,h,8,trim,3)
          for(let j=0;j<8;j++){
            const a=j*2.4+z,v=h+.5+sin(j*7),ox=x+(1.3+j*.23)*sin(a),oz=z+(1.3+j*.23)*cos(a)
            L([x,3.6,z],[ox,v,oz],.43,.4,dark,3)
            const c=['#ff6797','#ffb0c7','#e94279','#ffa3b0'][j%4]
            C(ox,v+.42,oz,1.7,2.3,1.22,7,c)
            C(ox,v+1.66,oz,2.31,.9,1.37,7,c)
            if(j%4===0)lantern(ox,v-1.54,oz)
          }
        }else if(kind==='cake'){
          const n=Math.round(h/.81)
          C(x,.117,z,r*1.23,r*1.3,.22,24,cream)
          for(let j=0;j<n;j++){
            const u=.2+(h-.2)*(j+.5)/n,a=.14*sin(8*j),r1=r*.92+.13*cos(j)
            C(x+a,u,z-a,r1,r1-.07,(h-.2)/n,18,'#cc692d')
            C(x+a,u-.13,z-a,r1+.02,r1+.02,.32,18,'#ffc86a')
          }
          C(x,h-.027,z,r*.66,r*.69,.09,12,'#a34b14')
          B(x,h+.08,z,1.09,.22,1.21,'#ffdc43',0,.47)
          for(let j=0;j<4;j++){
            const a=j*1.57+.49
            B(x+r*.94*sin(a),h-1,z+r*.94*cos(a),.37,1.92,.19,'#a34b14',2,a)
          }
        }else if(kind==='mug'){
          const c=x*z<0?'#38b2bc':'#ec4f40'
          C(x,y,z,r*.82,r,h,18,c)
          C(x,h-.16,z,r+.011,r+.011,.32,18,cream)
          C(x,h+.024,z,r-.18,r-.18,.072,18,'#582332')
          for(const k of sides)C(x,y+k*2,z,r*(.91+k*.071),r*(.91+k*.07),.28,18,cream)
          for(let j=0;j<8;j++){
            const a=j*PI/4
            C(x+r*.929*sin(a),y,z+r*.929*cos(a),.42,.42,.072,6,cream,0,PI/2,a)
          }
          for(let j=0;j<10;j++){
            const pt=k=>[x+Math.sign(x)*(r-.3+1.36*sin(k*.314)),y+1.64*cos(k*.314),z]
            L(pt(j),pt(j+1),.45,.43,c)
          }
        }else if(kind==='butter'){
          B(x,y,z,w,h,d,'#ffca36')
          B(x,y,z,w*.42,h+.064,d+.064,'#ea564a')
          for(const s of sides)B(x+s*w*.27,y,z,.22,h+.069,d+.073,cream)
        }else if(kind==='toaster'){
          B(x,y,z,w,h,d,'#b4c4d0',2)
          B(x,.3,z,w+.036,.55,d+.035,dark,2)
          for(const k of sides){
            B(x+k,y*2,z,.94,.047,d-1,dark,2)
            B(x+k,y*2+.033,z,.29,.029,d-1.4,red,4)
            B(x+k*w*.502,y,z,.09,.25,6,wall,2)
            for(const j of [-1,0,1])B(x+k*w*.51,y-.58,z+j*.62,.13,.26,.31,j?cyan:gold,4)
          }
        }else if(kind==='ore'){
          B(x,y,z,w,h,d,trim,1)
          for(let i=0;i<4;i++)
            B(x,h*(i+.5)/4,z,w+.1,h*.245,d+.11,i%2?wall:'#9a5d46',1)
          for(const s of sides){
            for(let i=0;i<5;i++){
              const ox=w*.26*sin(2.4*i),u=y+.63*cos(i*1.8+x)
              B(x+ox,u,z+s*(d*.5+.075),.62,.47,.25,gold,4,0,.41*i)
              B(x+s*(w*.5+.075),u,z+ox*.55,.25,.47,.58,gold,4,0,0,.48*i)
            }
          }
        }else if(kind==='minecart'){
          B(x,y+.18,z,w,h-.39,d,dark,2)
          for(const j of [.68,h-.19])B(x,j,z,w+.1,.24,d+.12,'#76849f',2)
          for(const a of sides)for(const b of sides){
            C(x+a*(w*.5-.092),.4,z+b*.96,.43,.43,.39,9,trim,2,0,0,PI/2)
            C(x+a*.45,h-.15,z+b*.64,.69,.33,.8,5,gold,2,0,a*.54)
          }
        }else if(kind==='post'){
          C(x,y,z,r,r,h,9,wall,3)
          for(let j=0;j<4;j++)C(x,1+j*2.1,z,r+.032,r+.032,.25,9,trim,2)
        }else if(kind==='coil'||kind==='relay'){
          C(x,y,z,r*.76,r*.76,h,14,trim,2)
          const n=kind==='coil'?8:4
          for(let j=0;j<n;j++){
            const u=h*(j+.35)/n
            C(x,u,z,r,r,.4,18,dark,2)
            C(x,u+.21,z,r+.023,r+.025,.12,18,glow,4)
          }
          C(x,h-.24,z,r,r*.84,.48,14,wall,2)
          C(x,h+.032,z,r*.5,r*.41,.076,14,glow,4)
        }else if(kind==='turbine'){
          B(x,y,z,w,h,d,dark,2)
          for(const s of sides){
            C(x,y,z+s*(d/2+.03),2.32,2.32,.12,16,wall,2,PI/2)
            C(x,y,z+s*(d/2+.1),2,2,.06,16,ink,2,PI/2)
            C(x,y,z+s*(d/2+.2),.55,.55,.24,8,glow,4,PI/2)
            B(x+s*(w/2+.023),y,z,.06,h-.6,d-.6,wall,2)
            for(let j=-2;j<=2;j++)B(x+s*(w/2+.052),y+j*.6,z,.1,.14,d*.7,glow,4)
          }
        }
      }
      if(tilt){
        for(const j of sides){
          stripe(28*j,0,.2,46,cyan)
          for(let i=-9;i<=9;i++)stripe(j*26.5,i*2,.32,.55,i%2?gold:pink)
          for(const s of sides)L([j*4,.045,0],[j*12,.045,s*12],.15,.052,pink,4)
          // Giant flanking score boards with seven-segment digits.
          const seg=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
          B(0,10,j*31.3,23,6,.62,dark,2)
          for(let i=0;i<6;i++){
            const x=(i-2.5)*3.25,k=i<2?0:i===2?7:5
            for(const [u,v,wide,c] of [[0,2,1,'a'],[1,1,0,'b'],[1,-1,0,'c'],[0,-2,1,'d'],[-1,-1,0,'e'],[-1,1,0,'f'],[0,0,1,'g']])
              B((x+u)*j,10+v,j*30.93,wide?1.87:.24,wide?.24:1.86,.14,seg[k].includes(c)?gold:trim,seg[k].includes(c)?4:2)
          }
          for(const u of sides)B(0,10+u*2.7,j*30.94,23,.21,.22,pink,4)
        }
      }else if(sea){
        circle(g,0,.023,0,7.53,cyan,.1,4,40)
        for(let j=0;j<24;j++){
          const a=j*PI/12,pt=k=>[33*sin(a)*cos(k*PI/20),9+17*sin(k*PI/20),33*cos(a)*cos(k*PI/20)]
          for(let k=0;k<10;k++)L(pt(k),pt(k+1),.24,.27,trim,2)
          if(j%3===0)L(pt(0),pt(2),.11,.13,cyan,4)
        }
        for(let j=1;j<5;j++)circle(g,0,9+17*sin(j*PI/12),0,33*cos(j*PI/12),trim,.16,2,48)
        circle(g,0,24.87,0,10,glow,.48,4,32)
      }else if(shrine){
        for(const s of sides){
          B(0,7.11,s*4,10,.52,.57,red,3)
          B(0,5.76,s*4,9.1,.38,.43,wall,3)
          B(0,7.61,s*4,10.6,.54,.83,dark,2)
          B(0,6.34,s*4,1.06,1.81,.66,gold,2)
          for(const j of sides){
            L([5.1*j,7.59,s*4],[6.31*j,8.23,s*4],.59,.74,dark,2)
            lantern(j*2.66,4.19,s*4)
          }
        }
      }else if(brunch){
        C(0,.011,0,4.4,4.36,.04,31,cream)
        for(let i=0;i<9;i++)C(3.67*sin(i*.698),.018,3.67*cos(i*.698),1.2,1.2,.038,11,cream)
        C(0,.061,0,2.25,2,.06,20,gold)
        circle(g,0,.097,0,1.78,'#ff9116',.07)
        for(const j of sides)for(let i=-6;i<=6;i++){
          B(i*5,.002,j*28,.39,.02,8,'#fcdfbc')
          B(j*28,.002,i*5,8,.02,.39,'#fcdfbc')
        }
      }else if(mine){
        for(const s of sides){
          B(0,7.86,s*9.8,8,.7,.66,wall,3)
          for(const j of sides){
            L([j*3,5.38,s*9.8],[j*.8,7.81,s*9.8],.29,.36,wall,3)
            L([3*j,7.4,s*9.8],[3*j,6.8,0],.14,.12,dark,2)
            L([10*s-1.7*j,-.16,-8],[10*s-1.7*j,-.16,8],.21,.2,trim,2)
          }
          lantern(0,6,s*9.8)
        }
      }else if(storm){
        for(let i=0;i<5;i++)circle(g,0,.03,0,4+i*4.3,i%2?trim:dark,.072,2,48)
        for(let j=0;j<8;j++){
          const a=j*PI/4
          for(const k of [-.17,.17])L([3*sin(a)+k,.03,3*cos(a)],[26*sin(a)+k,.03,26*cos(a)],.08,.038,glow,4)
        }
      }
      for(const {x,z,r,type} of map.hazards){
        const c=type==='petals'?pink:type==='toast'?gold:glow
        if(type==='ice'){
          C(x,.016,z,r,r,.035,19,'#e74256')
          for(let i=0;i<5;i++)C(x+sin(i),.022,z+cos(i),.58,.57,.037,9,'#f95d5e')
          continue
        }
        C(x,.019,z,r,r,.055,18,dark,2)
        circle(g,x,.067,z,r*.94,c,.1)
        circle(g,x,.065,z,r*.67,c,.088)
        if(type==='boost')for(let j=-1;j<=1;j++)for(const s of sides)
          L([x+s*.77,.117,z+.56*j+.24*Math.sign(z)],[x,.117,z+.56*j-.24*Math.sign(z)],.15,.056,gold,4)
        if(type==='petals')for(let j=0;j<5;j++){
          const a=j*PI*.4
          B(x+.58*sin(a),.117,z+.58*cos(a),.52,.046,.93,pink,4,a)
        }
      }
      // Landmarks beyond the boundary establish scale, even over a drop.
      for(let i=0;i<24;i++){
        const a=i*PI/12,r=55+7*sin(i*2.7),x=r*sin(a),z=r*cos(a),h=13+9*sin(i*2.23)
        if(shrine||mine){
          C(x,-10,z,14,7,18+h,8,trim,1)
          C(x,h/2,z,7,shrine?.37:4,8,8,wall,1)
          if(shrine){
            C(x,h*.5+3.1,z,2.27,.27,2.5,6,cream)
            if(i%4===0)C(x,h*.5+2,z,6,3.4,2,7,'#f97ca2')
          }
        }else if(sea){
          C(x,-5,z,11,6,18+h,9,trim,1)
          for(let j=0;j<4;j++)C(x+2*j,6+h*.4,z,.52,.23,15+j,5,'#14896d',0,0,.2*j)
        }else if(brunch){
          // A row of oversize breakfast groceries beyond the tabletop.
          g.group([x,0,z],a+.21*sin(3.3*i),0,0,1,()=>{
            if(i%4===0){
              // Milk bottle with a ridged blue cap and a two-tone label.
              C(0,6,0,4.32,4.23,16,14,'#c3eef4')
              C(0,15,0,4.23,2.32,2,14,'#e9fcff')
              C(0,17.3,0,2.32,2.32,2.6,14,'#e9fcff')
              C(0,19.15,0,2.51,2.51,1.5,14,'#2962b8')
              C(0,9,0,4.36,4.32,5,14,'#1183bc')
              C(0,10,0,4.38,4.33,.49,14,cream)
            }else if(i%4===2){
              // A cut orange, with pale pith and ten wedges.
              C(0,7,0,7,7,4,20,'#fc6c19',0,PI/2)
              C(0,7,-2.1,6.35,6.35,.24,20,cream,0,PI/2)
              C(0,7,-2.26,5.89,5.89,.14,20,'#ffac1c',0,PI/2)
              for(let j=0;j<10;j++)L([0,7,-2.4],[6*sin(j*PI/5),7+6*cos(j*PI/5),-2.4],.32,.22,cream)
              C(0,7,-2.52,.8,.8,.32,8,cream,0,PI/2)
            }else if(i%4===3){
              // Jam jar with a gingham lid.
              C(0,5,0,5.03,5.03,12,12,'#9b174c')
              C(0,9,0,5.13,5.13,3,12,'#ffe5b4')
              C(0,12,0,5.25,5.25,2,12,red)
              for(let j=-2;j<=2;j++)B(5.28*sin(j*PI/6),12,-5.28*cos(j*PI/6),1.34,2,.15,cream,0,-j*PI/6)
            }else{
              const u=16+2.7*sin(i*2.5),c=i%3?wall:'#3c9bb8'
              B(0,u/2,0,10,u,7,c)
              B(0,u-6,-3.6,8,10,.33,cream)
              B(0,u-3,-3.9,6,.72,.35,red)
              for(let k=-1;k<=1;k++)B(k*2,u-7,-3.91,1.36,4,.18,k?gold:c)
            }
          })
        }else{
          B(x,h*.46,z,8,h+5,8,trim,2,a)
          B(x,h+1,z,8.41,.24,8.41,i%3?glow:pink,4,a)
          if(storm){
            C(x,h+3,z,.54,.09,8,6,dark,2)
            B(x,h+7,z,.24,.46,.24,red,4)
          }else for(let j=0;j<6;j++)B(x,h-j*1.35,z,8.03,.14,8.03,j%2?pink:cyan,4,a)
        }
      }
    }
    function animate(g,t){
      const B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g)
      for(const {x,z,r,type} of map.hazards){
        if(type==='ice'||type==='toast')continue
        for(let j=0;j<10;j++){
          const a=j*PI/5+t*2,u=(t*.69+j*.37)%1
          B(x+r*.81*sin(a),.24+u*(type==='stream'?6:2.1),z+r*.81*cos(a),.113,type==='petals'?.14:.32,.094,type==='petals'?pink:glow,4,a,.77)
        }
      }
      if(tilt){
        for(const {x,z,r} of map.bumpers)for(let j=0;j<5;j++){
          const a=t*3+j*PI*.4
          B(x+sin(a)*(r+.21),1.4+.27*sin(a*3),z+cos(a)*(r+.21),.29,.31,.19,gold,4,a,.785)
        }
        // A silver pinball loops above the cabinet.
        const x=sin(t*1.4)*8,z=cos(t*.7)*9
        for(let j=-4;j<=4;j++){
          const r=Math.sqrt(25-j*j)*.24
          C(x,9+j*.24,z,r,r,.24,14,j%3?'#b5c8eb':cream,2)
        }
      }else if(sea){
        // Schooling fish and a broad manta over the observation bridge.
        for(let i=0;i<18;i++){
          const a=t*.31+i*2.4,k=1.2+i*.018
          g.group([sin(a)*(12+i%4),9+sin(3*a)*1.8,cos(a)*(11+i%5)],a+PI/2,.06*sin(a),0,k,()=>{
            C(0,0,.08,.27,.14,.72,7,i%3?'#ffb545':cyan,0,PI/2)
            B(0,.03,-.38,.04,.38,.27,i%3?red:cyan,0,sin(t*11+i)*.81,.23)
            B(0,.07,.22,.34,.071,.071,dark)
          })
        }
        const a=t*.16
        g.group([sin(a)*13,11.2+sin(a*2),cos(a)*13],a+PI/2,.09*sin(t),0,1,()=>{
          C(0,0,0,.7,1.5,5.3,7,trim,0,PI/2)
          L([0,0,-2],[0,.61,-8],.16,.18,dark)
          for(const s of sides){
            B(s*.82,-.33,2.11,.32,.22,.37,glow,4)
            const tip=[s*6,sin(t*1.63)*1.74,-.87]
            g.tri([0,.6,2.37],tip,[0,0,-2.4],wall)
            g.tri([0,0,-2.4],tip,[0,-.56,2.37],cyan,4)
          }
        })
      }else if(shrine){
        for(let j=0;j<87;j++){
          const a=j*2.4+t*.5
          B((j*11.71+t*1.21)%50-25,11-(t*1.4+j*.652)%12,(j*19.17)%50-25+sin(a),.16,.034,.097,j%3?pink:cream,4,a,t*1.3+j,a)
        }
      }else if(brunch){
        for(const [a,b] of corners)for(let j=0;j<7;j++){
          const u=(t*.4+j*.14)%1
          C(a*10+.64*sin(u*7+j),6.4+4*u,b*14+.65*cos(t+j),.19*(1-u),.13,.34,6,cream)
        }
      }else if(mine){
        for(let i=0;i<52;i++)B(22*sin(i*2.4),-7+(t*1.35+i*.243)%14,7*cos(i),.044,.08,.051,gold,4,t+i)
      }else{
        for(const [a,b] of corners)for(const k of sides)for(let j=0;j<6;j++){
          const u=j*PI/3+t*1.35
          B(a*10+sin(u)*1.22,2.5+cos(u)*1.22,b*8+k*2.67,.44,1.35,.11,j%2?wall:'#8bafe2',2,0,-u+.21)
        }
        for(let i=0;i<80;i++)B(28*sin(i*1.73),14-(t*9+i*5.33)%14,28*cos(i*3.41),.018,.62,.019,'#c1daff',4,0,.1)
      }
    }
  }
  for(let id=26;id<=31;id++)maps.push(festival(id))

  // Each mini map has its own dressing. Floor marks sit flush, wall trim
  // stays within a few centimetres of the wall and scenery stays outside.
  const miniStyles={
    // Old town: cobbles, striped awnings, washing lines and tiled roofs.
    town:{
      draw(g,{map,spec,S,N,at,cx,sides}){
        const {wall,trim,dark,glow,floor}=spec.palette,B=g.box.bind(g),T=g.tri.bind(g)
        for(let z=0;z<S;z++)for(let x=0;x<S;x++)if(at(0,x,z)==='.'&&at(1,x,z)===' ')
          B(cx(x),.004,cx(z),.92,.01,.92,(x+z)%2?floor:'#8f857b',2)
        for(const b of map.boxes){
          if(b.part!=='lintel'||b.y-b.h/2>3)continue
          const n=b.w>b.d,run=n?b.w:b.d
          for(let i=0;i<run*3;i++){
            const u=(i+.5)/3-run/2
            for(const s of sides)B(b.x+(n?u:s*.75),2.62,b.z+(n?s*.75:u),n?.33:.7,.06,n?.7:.33,i%2?'#f4e9d0':'#b8323a',2,0,n?0:s*.35,n?s*.35:0)
          }
        }
        for(let j=0;j<16;j++){
          const a=j*Math.PI/8,r=30+5*Math.sin(j*2.1),x=r*Math.sin(a),z=r*Math.cos(a),h=7+4*Math.cos(j*1.7)
          B(x,h/2,z,7,h,5,j%2?wall:'#a86a4c',1,a)
          T([x+3.6*Math.cos(a),h,z-3.6*Math.sin(a)],[x,h+2.6,z],[x-3.6*Math.cos(a),h,z+3.6*Math.sin(a)],'#6e2f25',1)
          B(x,h+.1,z,7.1,.2,5.1,trim,2,a)
        }
      },
      animate(g,t,{map,spec}){
        const {glow,trim}=spec.palette
        for(const [k,l] of map.lights.entries()){
          const a=Math.sin(t*1.4+k)*.25
          g.bar([l.x,l.y+1,l.z],[l.x+Math.sin(a)*.7,l.y+.3,l.z],.03,.03,trim,2)
          g.box(l.x+Math.sin(a)*.7,l.y+.15,l.z,.32,.42,.32,glow,4,a)
        }
      }
    },
    // Pump house: hazard edges, wall pipes, and stacks venting steam.
    plant:{
      draw(g,{map,spec,S,at,cx,sides}){
        const {trim,dark,glow,floor}=spec.palette,B=g.box.bind(g),C=g.cyl.bind(g)
        for(let z=0;z<S;z++)for(let x=0;x<S;x++){
          if(at(0,x,z)!=='.')continue
          for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]])if(at(0,x+u,z+v)==='#')
            B(cx(x)+u*.42,.005,cx(z)+v*.42,u?.12:.9,.01,v?.12:.9,(x+z)%2?'#f2b632':dark,2)
        }
        for(const b of map.boxes)if(b.part==='wall'&&b.y+b.h/2>6){
          const n=b.w>b.d
          for(const s of sides)C(b.x+(n?0:s*(b.w/2+.12)),b.y+b.h/2-.6,b.z+(n?s*(b.d/2+.12):0),.12,.12,n?b.w:b.d,8,trim,2,n?0:Math.PI/2,n?Math.PI/2:0)
        }
        for(let j=0;j<10;j++){
          const a=j*Math.PI/5+.3,r=31,x=r*Math.sin(a),z=r*Math.cos(a)
          C(x,9,z,2,2.6,18,10,j%2?dark:'#55606a',2)
          C(x,18.2,z,2.2,2.2,.5,10,glow,4)
        }
      },
      animate(g,t){
        for(let j=0;j<10;j++){
          const a=j*Math.PI/5+.3,x=31*Math.sin(a),z=31*Math.cos(a)
          for(let i=0;i<5;i++){
            const f=(t*.3+i/5+j*.13)%1
            g.box(x+f*2,19+f*7,z,1.2+f*2,1.2+f*2,1.2+f*2,'#d9dde0',0,f*3,j)
          }
        }
      }
    },
    // Container yard: ribbed steel, lane paint and a travelling crane.
    yard:{
      draw(g,{map,spec,S,at,cx,sides}){
        const {dark,glow}=spec.palette,B=g.box.bind(g)
        const paint=['#2f6f8f','#b8452f','#d9a031','#3f7d4a','#6b4a8a']
        for(const [i,b] of map.boxes.entries()){
          if(b.part!=='wall')continue
          const n=b.w>b.d,run=n?b.w:b.d,c=paint[i%paint.length]
          B(b.x,b.y,b.z,b.w+.02,b.h-.02,b.d+.02,c,2)
          for(let u=-run/2+.25;u<run/2;u+=.5)B(b.x+(n?u:0),b.y,b.z+(n?0:u),n?.09:b.w+.07,b.h-.1,n?b.d+.07:.09,dark,2)
        }
        for(let z=0;z<S;z++)for(let x=0;x<S;x++)if(at(0,x,z)==='.'&&(x*7+z*3)%5===0)
          B(cx(x),.005,cx(z),.15,.01,.8,'#f2d14a',2)
        for(const s of sides){
          B(s*28,11,0,1.2,22,1.2,'#e0a020',2)
          B(0,22,s*28,58,1.2,1.2,'#e0a020',2)
        }
      },
      animate(g,t){
        const x=24*Math.sin(t*.15)
        g.box(x,21,0,3,1.5,58,'#c48a18',2)
        g.bar([x,20,8*Math.sin(t*.2)],[x,13,8*Math.sin(t*.2)],.05,.05,'#222',2)
        g.box(x,12.4,8*Math.sin(t*.2),2.4,1.2,6,'#2f6f8f',2)
      }
    },
    // Sky garden: lawns, white stone, floating rocks and falling water.
    garden:{
      draw(g,{map,spec,S,at,cx}){
        const {trim,dark,floor}=spec.palette,B=g.box.bind(g),C=g.cyl.bind(g)
        for(const b of map.boxes)if(b.kind==='land'){
          C(b.x,-2.5,b.z,Math.min(b.w,b.d)*.45,Math.min(b.w,b.d)*.12,4,7,'#7b6a58',1)
        }
        for(let z=0;z<S;z++)for(let x=0;x<S;x++)if(at(0,x,z)==='.'&&(x+2*z)%3===0)
          B(cx(x),.005,cx(z),.6,.01,.6,trim,2,(x*z)%3*.4)
        for(let j=0;j<14;j++){
          const a=j*Math.PI/7,r=34+5*Math.sin(j*3),x=r*Math.sin(a),z=r*Math.cos(a),y=-6+5*Math.cos(j*2)
          C(x,y-3,z,4,.6,6,7,'#7b6a58',1)
          C(x,y+.3,z,4.2,4.2,.6,9,floor,1)
          C(x,y+2,z,.3,.3,3,6,'#5a3f2a',3)
          C(x,y+4.4,z,1.9,.4,2.6,8,j%2?'#3f8f4a':'#6fbf5a',1)
        }
      },
      animate(g,t){
        for(let j=0;j<14;j++){
          const a=j*Math.PI/7,r=34+5*Math.sin(j*3),x=r*Math.sin(a)*.93,z=r*Math.cos(a)*.93,y=-6+5*Math.cos(j*2)
          for(let i=0;i<6;i++){
            const f=(t*.5+i/6)%1
            g.box(x,y-f*12,z,.25,1.2,.25,'#bfefff',4,a)
          }
        }
      }
    },
    // Orbital lab: panelled decks, light seams, stars and a turning ring.
    station:{
      draw(g,{map,spec,S,at,cx}){
        const {glow,dark}=spec.palette,B=g.box.bind(g),C=g.cyl.bind(g)
        for(let z=0;z<S;z++)for(let x=0;x<S;x++)if(at(0,x,z)==='.'&&x%3===0&&z%3===0)
          B(cx(x)-.5,.005,cx(z),.04,.01,3,glow,4)
        for(let j=0;j<90;j++){
          const a=j*2.4,e=Math.sin(j*1.7)*.8,r=70
          B(r*Math.cos(e)*Math.sin(a),r*Math.sin(e)+10,r*Math.cos(e)*Math.cos(a),.35,.35,.35,'#ffffff',4)
        }
        C(-40,-25,30,16,16,32,24,'#3a5a8a',1)
      },
      animate(g,t){
        g.group([0,24,0],t*.08,.4,0,1,()=>{
          for(let i=0;i<24;i++){
            const a=i*Math.PI/12
            g.box(30*Math.sin(a),0,30*Math.cos(a),8,1.2,2,i%3?'#8fa3b8':'#59e1ff',i%3?2:4,a)
          }
        })
      }
    }
  }
  // Mini arenas: small, busy maps with two or three storeys. Each storey is
  // drawn as one quadrant of 1 m cells and turned four ways round the
  // centre, so every start has the same streets. A quadrant's last column
  // always copies its last row, so the quarters meet cleanly. Storeys are
  // 3 m apart and an upper floor is a thin slab, open underneath. Legend:
  //   #  wall               .  floor, or a drop on the void maps' ground
  //   D  doorway            W  window, jump through
  //   C  crawl hole under a lid at 1.45 m
  //   1-8 ramp, 0.375 m a cell, up to the storey above
  //   =  grate floor        G  glass floor, breakable
  //   space above the ground storey is open air
  const STOREY=3
  const minis=[
    {name:'Rat Run',extent:17,padArea:230,track:5,style:'town',
      palette:{wall:'#b0705a',trim:'#efd7a8',dark:'#3a2a26',glow:'#ffb347',floor:'#7d746a',mat:1},
      preview:[-15.5, 13, -15.5, 0.785, -0.62],
      layers:[
        [
          '#################',
          '#....#...........',
          '#....#...........',
          '#....#...........',
          '#....#..87654321.',
          '##D###.###DD###..',
          '#......#......#..',
          '#......D......#..',
          '#......#......D..',
          '#......#......#..',
          '#......###DD###..',
          '#................',
          '#................',
          '#...####.........',
          '#...#..D.........',
          '#...D..#.......##',
          '#...####.......##'
        ],
        [
          '                 ',
          '                 ',
          '                 ',
          '                 ',
          '                 ',
          '       #D##D###  ',
          '       #......#  ',
          '       W......D  ',
          '       #......#  ',
          '       #......#  ',
          '       ###...##  ',
          '         ......  ',
          '         ......  ',
          '         ......  ',
          '         ......  ',
          '         ......  ',
          '         ......  '
        ]
      ],
      spawn:[2, 2, 's'],
      pads:[['pistol', 2, 6, 0], ['rocket', 10, 7, 1], ['shotgun', 11, 11, 0], ['sword', 5, 14, 0], ['gravity', 12, 14, 1]],
      lights:[[10, 7, 5.6, 8], [3, 9, 2.6, 7], [12, 12, 2.4, 7]]
    },
    {name:'Boiler Room',extent:15,padArea:180,track:3,style:'plant',
      palette:{wall:'#4f5d63',trim:'#c9d36a',dark:'#151c22',glow:'#ff6a2b',floor:'#3b4146',mat:2},
      preview:[-13.5, 13.8, -13.5, 0.785, -0.62],
      layers:[
        [
          '###############',
          '#....#.........',
          '#....D.........',
          '#....#.........',
          '##D###########.',
          '#11.....#....#.',
          '#22.....D....#.',
          '#33.....D....#.',
          '#44.....#....#.',
          '#55.....###W##.',
          '#66............',
          '#77.###...##...',
          '#88.......##...',
          '#..............',
          '#..............'
        ],
        [
          '               ',
          '               ',
          '               ',
          '               ',
          '            8= ',
          '         ...7= ',
          '         ...6= ',
          '         ...5= ',
          '         ...4= ',
          '            3= ',
          '            2= ',
          '            1= ',
          '   =========== ',
          ' ============= ',
          '               '
        ],
        [
          '               ',
          '          .... ',
          '          .... ',
          '          .... ',
          '               ',
          '               ',
          '               ',
          '               ',
          '               ',
          '               ',
          '               ',
          '               ',
          '               ',
          '               ',
          '               '
        ]
      ],
      spawn:[2, 2, 'e'],
      pads:[['pistol', 7, 2, 0], ['gravity', 11, 2, 2], ['shotgun', 12, 7, 0], ['rocket', 4, 8, 0], ['sword', 8, 13, 1]],
      lights:[[3, 8, 2.6, 8], [11, 7, 2.6, 7], [11, 2, 8, 8]]
    },
    {name:'Stack Yard',extent:16,padArea:200,track:19,style:'yard',
      palette:{wall:'#2f6f8f',trim:'#f0b23c',dark:'#1a2430',glow:'#ffd23f',floor:'#8a8072',mat:2},
      preview:[-14.5, 13, -14.5, 0.785, -0.66],
      layers:[
        [
          '################',
          '#............##.',
          '#............##.',
          '#............##.',
          '#..#########.##.',
          '#..D.......D....',
          '#..#########....',
          '#.....12345678..',
          '#..##.########..',
          '#..##.########..',
          '#..##...........',
          '#..##...........',
          '#..##.###..##...',
          '#.....D.D..##...',
          '#.....###..##...',
          '#...............'
        ],
        [
          '                ',
          '                ',
          '                ',
          '                ',
          '   .........    ',
          '   .........    ',
          '   .........    ',
          '    .         . ',
          '   ............ ',
          '   ............ ',
          '   ..           ',
          '   ..           ',
          '   ......  ##   ',
          '      ...  ##   ',
          '      ...  ##   ',
          '                '
        ]
      ],
      spawn:[2, 2, 's'],
      pads:[['pistol', 2, 5, 0], ['rocket', 7, 4, 1], ['shotgun', 9, 11, 0], ['gravity', 7, 13, 1], ['sword', 1, 13, 0]],
      lights:[[7, 5, 5.6, 8], [2, 12, 2.6, 7], [13, 11, 2.6, 8]]
    },
    {name:'Sky Garden',extent:18,padArea:260,track:9,style:'garden',void:true,
      palette:{wall:'#e8e2d4',trim:'#b9a47a',dark:'#4a4a3c',glow:'#9be27a',floor:'#6f9e57',mat:1},
      preview:[-16, 13, -16, 0.785, -0.6],
      layers:[
        [
          '                  ',
          ' ........        .',
          ' ........        .',
          ' ............88...',
          ' ..#####..#..77...',
          ' ..#...#..#..66...',
          ' ..W...D..D..55...',
          ' ..#...#..#..44...',
          ' ..##D##..#..33...',
          '   .......#..22...',
          '   ..........11...',
          '   ........       ',
          '   ###D###.       ',
          '   ........       ',
          '   ........       ',
          '   ........    ...',
          '   ........    ...',
          '   ........GGGG..#'
        ],
        [
          '         ........ ',
          '        ......... ',
          '        ......... ',
          '        .         ',
          '   ......         ',
          '   ......         ',
          '   ......         ',
          '   .....          ',
          '   .....          ',
          '                  ',
          '                  ',
          '                  ',
          '                  ',
          '                  ',
          '                  ',
          '                  ',
          '                  ',
          '                  '
        ]
      ],
      spawn:[3, 2, 'e'],
      pads:[['pistol', 6, 2, 0], ['gravity', 12, 1, 1], ['shotgun', 12, 7, 0], ['rocket', 10, 15, 0], ['sword', 4, 11, 0]],
      lights:[[5, 6, 2.4, 7], [12, 1, 5.6, 8], [8, 13, 2.6, 8]]
    },
    {name:'Orbit Lab',extent:17,padArea:230,track:16,style:'station',void:true,
      palette:{wall:'#c9d2dc',trim:'#59e1ff',dark:'#1b2230',glow:'#59e1ff',floor:'#5d6878',mat:2},
      preview:[-15.5, 13, -15.5, 0.785, -0.62],
      layers:[
        [
          '#######       ## ',
          '#.....#       #. ',
          '#.....D.......#. ',
          '#.....#.......#. ',
          '#.....#.......D. ',
          '#.....#11     #. ',
          '##D####22     #. ',
          '  ...  33     W. ',
          '  ...  44     #. ',
          '  ...  55     #. ',
          '  ...  66     #. ',
          '  ...  77  ####D#',
          '  ...  88  #.....',
          '  ...      #.....',
          '####D##W####.....',
          '#..........D.....',
          '#..........D.....'
        ],
        [
          '             ....',
          '             ....',
          '             ....',
          '             ....',
          '             ....',
          '             ....',
          '             ....',
          '             ....',
          '             ....',
          '             ....',
          '             ....',
          '           ......',
          '           ......',
          '.................',
          '..............GGG',
          '...##.........GGG',
          '...##.........GGG'
        ]
      ],
      spawn:[2, 2, 'e'],
      pads:[['pistol', 4, 2, 0], ['shotgun', 11, 3, 0], ['rocket', 5, 15, 0], ['sword', 13, 13, 0], ['gravity', 8, 14, 1]],
      lights:[[3, 3, 2.4, 7], [6, 15, 2.4, 8], [13, 13, 2.6, 8]]
    }
  ]
  function mini(id){
    const spec=minis[id-32],N=spec.extent,S=2*N,L=spec.layers.length,hole=!!spec.void
    const H=STOREY*L+1.2
    const [px,py,pz,yaw,pitch]=spec.preview
    const map={name:spec.name,extent:N,padArea:spec.padArea,track:spec.track,mini:true,
      ceiling:H+4,preview:{x:px,y:py,z:pz,yaw,pitch},draw,animate,
      boxes:[],hazards:[],spawns:[],pickups:[],lights:[]}
    if(hole)map.voidY=-10
    const K=kit(map,spec.palette)
    // Lay each storey out four times, a quarter turn each time.
    const turn=(i,j,r)=>{for(let k=0;k<r;k++)[i,j]=[S-1-j,i];return [i,j]}
    const grids=spec.layers.map(rows=>{
      const quad=Array.from({length:N},(_,j)=>Array.from({length:N},(_,i)=>rows[j]?.[i]??' '))
      for(let j=0;j<N;j++)quad[j][N-1]=quad[N-1][j]
      const grid=Array.from({length:S},()=>Array(S).fill(' '))
      for(let j=0;j<N;j++)for(let i=0;i<N;i++)for(let r=0;r<4;r++){
        const [x,z]=turn(i,j,r)
        grid[z][x]=quad[j][i]
      }
      return grid
    })
    map.plan=grids.map(g=>g.map(r=>r.join('')))
    const at=(k,x,z)=>x<0||z<0||x>=S||z>=S?(k?' ':'#'):grids[k]?.[z][x]??' '
    const cx=x=>x-N+.5
    const ramp=c=>c>='1'&&c<='8'
    const level=(k,c)=>k*STOREY+(ramp(c)?(c.charCodeAt(0)-48)*.375:0)
    const solid=c=>'#DWC'.includes(c)
    const wallish=c=>'#DW'.includes(c)
    // A storey's walls stop under the floor above, or rise to full height
    // when nothing is built over them.
    // A wall stacked on a wall runs straight up with no slab between.
    const stacked=(k,x,z)=>k>0&&at(k,x,z)==='#'&&at(k-1,x,z)==='#'
    const cap=(k,x,z)=>k+1<L&&at(k+1,x,z)!==' '?stacked(k+1,x,z)?(k+1)*STOREY:(k+1)*STOREY-.2:H
    // A grate over a wall below is laid as a plain slab: there is nothing
    // under it to see through to.
    const grate=(k,x,z)=>at(k,x,z)==='='&&!(k&&solid(at(k-1,x,z)))
    function rects(key){
      const seen=new Set(),out=[]
      for(let z=0;z<S;z++)for(let x=0;x<S;x++){
        const k=key(x,z)
        if(k==null||seen.has(x+z*S))continue
        let x1=x
        while(x1+1<S&&!seen.has(x1+1+z*S)&&key(x1+1,z)===k)x1++
        let z1=z
        grow:while(z1+1<S){
          for(let u=x;u<=x1;u++)if(seen.has(u+(z1+1)*S)||key(u,z1+1)!==k)break grow
          z1++
        }
        for(let v=z;v<=z1;v++)for(let u=x;u<=x1;u++)seen.add(u+v*S)
        out.push({k,x:(x+x1+1)/2-N,z:(z+z1+1)/2-N,w:x1-x+1,d:z1-z+1})
      }
      return out
    }
    for(let k=0;k<L;k++){
      const base=k*STOREY,c=(x,z)=>at(k,x,z),across=(x,z)=>wallish(c(x-1,z))||wallish(c(x+1,z))?'n':'e'
      // The ground, then a thin slab under everything on the upper storeys.
      if(!k){
        if(hole){for(const r of rects((x,z)=>c(x,z)===' '||c(x,z)==='G'?null:'land'))
          map.boxes.push({kind:'land',x:r.x,z:r.z,w:r.w,d:r.d,h:1,y:-.5})}
        else map.boxes.push({kind:'land',x:0,z:0,w:S,d:S,h:1,y:-.5})
      }else for(const r of rects((x,z)=>{const v=c(x,z);return v===' '||ramp(v)||grate(k,x,z)||v==='G'||stacked(k,x,z)?null:'slab'}))
        K.put('roof',r.x,r.z,r.w,r.d,base-.2,.2)
      const top=(x,z)=>cap(k,x,z)
      for(const r of rects((x,z)=>c(x,z)==='#'?'#'+top(x,z):null))K.put('wall',r.x,r.z,r.w,r.d,base,+r.k.slice(1)-base,{side:r.w>r.d?'n':'e'})
      for(const r of rects((x,z)=>c(x,z)==='D'?across(x,z)+top(x,z):null)){
        const h=+r.k.slice(1)
        K.put('lintel',r.x,r.z,r.w,r.d,base+doorway,h-base-doorway,{side:r.k[0]})
      }
      for(const r of rects((x,z)=>c(x,z)==='W'?across(x,z)+top(x,z):null)){
        const h=+r.k.slice(1)
        K.put('sill',r.x,r.z,r.w,r.d,base,pane.sill,{side:r.k[0]})
        K.put('lintel',r.x,r.z,r.w,r.d,base+2.6,h-base-2.6,{side:r.k[0]})
      }
      for(const r of rects((x,z)=>c(x,z)==='C'?'C'+top(x,z):null)){
        const h=+r.k.slice(1)
        K.put('lid',r.x,r.z,r.w,r.d,base+duck,.3,{axis:r.w>r.d?'x':'z'})
        K.put('wall',r.x,r.z,r.w,r.d,base+duck+.3,h-base-duck-.3,{side:r.w>r.d?'n':'e'})
      }
      for(const r of rects((x,z)=>ramp(c(x,z))?c(x,z):null))
        K.put('step',r.x,r.z,r.w,r.d,k?base-.2:0,level(k,r.k)-(k?base-.2:0))
      for(const r of rects((x,z)=>grate(k,x,z)?'=':null))K.put('deck',r.x,r.z,r.w,r.d,base-.15,.15,{sieve:true})
      for(const r of rects((x,z)=>c(x,z)==='G'?'G':null))K.glass(r.x,r.z,r.w,r.d,base)
    }
    // Everything else is authored once per quadrant and turned with it.
    const place=(i,j,r,k=0)=>{const [x,z]=turn(i,j,r);return {x:cx(x),z:cx(z),y:level(k,at(k,x,z))}}
    const heading={n:[0,-1],s:[0,1],e:[1,0],w:[-1,0]}
    for(let r=0;r<4;r++){
      const s=place(spec.spawn[0],spec.spawn[1],r)
      let [u,v]=heading[spec.spawn[2]]
      for(let k=0;k<r;k++)[u,v]=[-v,u]
      map.spawns.push({x:s.x,y:s.y,z:s.z,yaw:Math.atan2(u,v)})
      for(const [type,i,j,k] of spec.pads){const p=place(i,j,r,k);map.pickups.push({type,x:p.x,y:p.y,z:p.z})}
      for(const [i,j,y,rad] of spec.lights){const p=place(i,j,r);map.lights.push({x:p.x,y,z:p.z,r:rad})}
    }
    // Cover is found, not placed by hand: doors fill ground floor doorways,
    // and crates, barrels and boxes go wherever they can stand flush to a
    // wall without leaving a slot beside one, well away from the starts and
    // pads. Each pick is checked in all four quarters at once.
    const size={crate:[1.45,1.42],barrel:[1,1.33],box:[.95,.9],stack:[1.5,2.5]}
    const solids=map.boxes.filter(b=>b.y+b.h/2>.05&&b.y-b.h/2<2.5&&!b.r),chosen=[]
    function fits(p){
      for(const b of map.boxes)if(Math.abs(p.x-b.x)<(p.w+b.w)/2-.001&&Math.abs(p.z-b.z)<(p.d+b.d)/2-.001&&
        b.y+b.h/2>.001&&b.y-b.h/2<p.h)return false
      for(const b of solids.concat(chosen)){
        const gx=Math.abs(p.x-b.x)-(p.w+b.w)/2,gz=Math.abs(p.z-b.z)-(p.d+b.d)/2
        // A gap beside a face that overlaps is a slot. Corners are fine.
        if(gz<-1e-6&&gx>=.08&&gx<2.2||gx<-1e-6&&gz>=.08&&gz<2.2)return false
      }
      if(map.spawns.some(s=>Math.hypot(s.x-p.x,s.z-p.z)<7.2))return false
      if([...map.spawns,...map.pickups].some(a=>Math.abs(a.x-p.x)<p.w/2+.6&&Math.abs(a.z-p.z)<p.d/2+.6))return false
      if(hole)for(const a of [-1,1])for(const c of [-1,1])
        if(!map.boxes.some(b=>b.y<0&&Math.abs(p.x+a*p.w/2-b.x)<=b.w/2&&Math.abs(p.z+c*p.d/2-b.z)<=b.d/2))return false
      return true
    }
    const keep=set=>{
      const before=chosen.length
      for(const p of set){if(!fits(p)){chosen.length=before;return false}chosen.push(p)}
      return true
    }
    // A door may close any ground doorway, as long as the ground floor
    // stays connected round it.
    const g0=(x,z)=>at(0,x,z),open=c=>!'#WC '.includes(c)
    function reachable(shut){
      const start=[Math.floor(map.spawns[0].x+N),Math.floor(map.spawns[0].z+N)],seen=new Set([start[0]+start[1]*S]),todo=[start]
      while(todo.length){
        const [x,z]=todo.pop()
        for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const a=x+u,b=z+v,k=a+b*S
          if(a<0||b<0||a>=S||b>=S||seen.has(k)||!open(g0(a,b))||shut.has(k))continue
          seen.add(k);todo.push([a,b])
        }
      }
      return seen.size
    }
    const everywhere=reachable(new Set()),shut=new Set(),across0=(x,z)=>wallish(g0(x-1,z))||wallish(g0(x+1,z))?'n':'e'
    let doors=0
    for(let j=0;j<N-1&&doors<(spec.doors??2);j++)for(let i=0;i<N-1&&doors<(spec.doors??2);i++){
      if(g0(i,j)!=='D'||g0(i-1,j)==='D'||g0(i,j-1)==='D')continue
      const set=[0,1,2,3].map(r=>{
        const [x,z]=turn(i,j,r),along=across0(x,z)==='n'
        let lo=0,hi=0
        while(g0(x+(along?lo-1:0),z+(along?0:lo-1))==='D')lo--
        while(g0(x+(along?hi+1:0),z+(along?0:hi+1))==='D')hi++
        const span=hi-lo+1,cells=[]
        for(let k=lo;k<=hi;k++)cells.push(x+(along?k:0)+(z+(along?0:k))*S)
        return {kind:'door',x:cx(x)+(along?(lo+hi)/2:0),z:cx(z)+(along?0:(lo+hi)/2),w:along?span:.22,d:along?.22:span,h:2.48,side:along?0:1,span,cells}
      })
      const jamb=p=>[-1,1].every(e=>map.boxes.some(b=>b.y+b.h/2>=2.3&&b.y-b.h/2<=.3&&
        Math.abs(p.x+(p.side?0:e*(p.span/2+.2))-b.x)<=b.w/2&&Math.abs(p.z+(p.side?e*(p.span/2+.2):0)-b.z)<=b.d/2))
      if(set.some(p=>p.span>3||!jamb(p)))continue
      const trial=new Set([...shut,...set.flatMap(p=>p.cells)])
      if(reachable(trial)<everywhere-trial.size)continue
      if(keep(set)){for(const k of trial)shut.add(k);doors++}
    }
    const kinds=['crate','barrel','stack','box'],block=c=>c!=='.'&&c!=='D'&&c!==' '
    const fit=(c,w,lo,hi)=>block(lo)?c-.5+w/2:block(hi)?c+.5-w/2:c
    let n=0
    for(let k=0;k<N*N&&n<(spec.crates??3);k++){
      // Walk the quadrant in a fixed scattered order.
      const cell=(k*97+31)%(N*N),i=cell%N,j=Math.floor(cell/N)
      if(g0(i,j)!=='.')continue
      // Prefer the next kind in turn, but take any that fits here.
      for(let t=0;t<kinds.length;t++){
        const kind=kinds[(n+t)%kinds.length],[w,h]=size[kind]
        if(keep([0,1,2,3].map(r=>{
          const [x,z]=turn(i,j,r)
          return {kind,x:fit(cx(x),w,g0(x-1,z),g0(x+1,z)),z:fit(cx(z),w,g0(x,z-1),g0(x,z+1)),w,d:w,h,side:0}
        }))){n++;break}
      }
    }
    map.cover=chosen.map(p=>p.kind==='door'?['door',p.x,p.z,p.side,p.span]:[p.kind,p.x,p.z,0])
    map.traverse=travel(map)
    const style=miniStyles[spec.style]
    return map

    function draw(g){
      const pal=spec.palette,B=g.box.bind(g)
      for(const {x,y,z,w,h,d,kind} of map.boxes){
        if(kind!=='land')continue
        B(x,y,z,w,h,d,pal.floor,pal.ground??2)
        if(hole)for(const s of sides){
          B(x+s*(w/2-.06),-.09,z,.13,.22,d,pal.glow,4)
          B(x,-.09,z+s*(d/2-.06),w,.22,.13,pal.glow,4)
        }
      }
      style.draw(g,{map,spec,S,N,H,at,cx,sides,hole})
    }
    function animate(g,t){style.animate(g,t,{map,spec,S,N,H,at,cx,sides,hole})}
  }
  for(let id=32;id<32+minis.length;id++)maps.push(mini(id))
  maps.push(crypt())
  // Tags show on the map cards and drive the grid filter. There are only three:
  // new (the latest arenas), mini (small fast maps) and void (a fall eliminates).
  const tagOrder=['new','mini','void']
  for(const map of maps){
    const tags=new Set(map.tags||[])
    if(map.features)tags.add('new')
    if(map.mini)tags.add('mini')
    if(map.voidY!=null)tags.add('void')
    map.tags=tagOrder.filter(t=>tags.has(t))
  }
  // Pads are sites. Sim deals each an item every round (see dealPad), and
  // any pad can carry `opening`, `kind`, `tiers`, `themes`, `want` and
  // `deny`. The layouts mark their four spawn pads with a pistol: those
  // become the openings, and every other authored type is just a site.
  // A newer map's featured weapons are asked for on its first openings,
  // one each.
  for(const map of maps){
    let n=0
    for(const q of map.pickups){
      if(q.type==='pistol'){
        q.opening=true
        if(map.features?.[n])q.want=[map.features[n++]]
      }
      delete q.type
    }
  }
  // A summit request goes on a map's highest pads that aren't openings:
  // they deal only relics, and stay empty when the match has none.
  const relicSummit={tiers:['relic']}
  const summits={'Afterburn':relicSummit,'Sunken Choir':relicSummit,'Sky Temple':relicSummit,
    'Inferno':relicSummit,'Hexspire':relicSummit}
  for(const map of maps){
    const ask=summits[map.name]
    if(!ask)continue
    const sites=map.pickups.filter(q=>!q.opening),top=Math.max(...sites.map(q=>q.y))
    for(const q of sites)if(q.y===top)q.tiers=ask.tiers.slice()
  }

  // Collision templates are immutable. Only the remaining hit points travel on the wire.
  // [kind, x, z, quarter turn, width]. Doors and panes are cut to the doorway
  // they close. Crates, boxes, stacks and barrels sit flush to a wall or well clear.
  const sites=[
    [['door',-1,7,0],['glass',6,-4,1],['crate',-10.87,1,0],['barrel',8.2,3.4,0],['crate',-2.53,-14.75,0],['barrel',-3.07,-4.25,0],['stack',-2.555,15,0],['box',-11,-5.87,0],['crate',13.25,-2.53,0]], // Bell Foundry
    [['door',17.63,6.63,0,3.21],['glass',-9.63,14.63,0,2.71],['crate',-18.5,-17.73,0],['barrel',-31.505,0.25,0],['stack',-2.245,-25.5,0],['box',24.52,-22.25,0],['crate',-1.23,-1.5,0],['barrel',20,28.495,0],['box',-21,28.52,0],['crate',31.27,-2.5,0],['stack',33.245,15.75,0],['barrel',3.25,26.505,0],['crate',15,-8.73,0],['barrel',-34.495,14.25,0],['stack',-14.25,2.245,0],['box',2.78,-13.75,0]], // Last Train
    [['door',8.13,-17.38,1,2.71],['crate',-18.27,19.5,0],['barrel',-20.495,-14.75,0],['stack',26.755,2.5,0],['box',7.75,22.62,0],['crate',-27.75,2.93,0],['barrel',-3.75,-3.545,0],['box',-4.5,-27.52,0],['crate',9.33,5.75,0],['stack',32.245,-10.5,0],['barrel',-3,10.495,0],['crate',19.27,-18.5,0],['barrel',18.495,25.5,0]], // Crownfall
    [['door',-0.13,-30,1,1.96],['glass',0.38,30,1,1.96],['crate',14.27,4.25,0],['barrel',36.495,3.5,0],['stack',27.25,28.245,0],['box',-21.48,-4,0],['crate',-27,-28.27,0],['barrel',24.505,-15.5,0],['box',-36.52,-4,0],['crate',-18.5,25.77,0],['stack',5.75,13.75,0],['barrel',-14.495,-4.25,0],['crate',16.27,-27.75,0],['barrel',-36.5,-9.495,0],['stack',-14,-21.755,0],['box',34.52,15,0]], // Afterburn
    [['door',21.38,7.88,1,2.21],['glass',-15.5,-23.88,0,2.96],['door',-15.5,24.13,0,2.96],['glass',15.5,-23.88,0,2.96],['door',-22.13,-7.88,1,2.21],['crate',3,16.725,0],['barrel',-0.75,-16.505,0],['stack',-29,2.75,0],['box',29,-2.475,0],['crate',-2,2.25,0],['barrel',-2.25,16.505,0],['box',-28.75,22.52,0],['crate',19.5,22.275,0],['stack',20,-22.25,0],['barrel',-11.995,10.25,0],['crate',10,3.23,0]], // Frostline
    [['door',-2.63,14.75,1,2.46],['glass',-15.5,-23.88,0,2.96],['door',15.5,-23.88,0,2.96],['glass',15.5,24.13,0,2.96],['door',2.63,-14.75,1,2.46],['crate',-18,-20,0],['barrel',-20.495,16.5,0],['stack',18,20,0],['box',6.52,3.5,0],['crate',-8,-2.27,0],['barrel',18,-20,0],['box',2.475,-28.75,0],['crate',-11.27,25.25,0],['stack',28.75,22.245,0],['barrel',-2.5,29.25,0],['crate',-28.75,-22.27,0]], // Night Market
    [['crate',-19.27,-18.75,0],['barrel',19.495,10.25,0],['stack',-19.245,9.5,0],['box',-2.98,20.5,0],['crate',16.25,-12.27,0],['barrel',-3.005,-19.5,0],['box',-5.5,-1.5,0],['crate',-19.27,-9.5,0],['stack',-19.245,21.5,0],['barrel',5.5,-3.5,0],['crate',19.27,20.75,0],['barrel',2.245,-28.35,0],['stack',19.245,-21.5,0],['box',8.5,27.75,0]], // Sunken Choir
    [['door',10.5,-6.63,0,1.96],['glass',-14.63,24.5,1,2.96],['door',14.88,-24.5,1,2.96],['glass',-10.5,6.88,0,1.96],['crate',-27.75,-3.23,0],['barrel',13.495,26.75,0],['stack',-18,-20.245,0],['box',29,-2.98,0],['crate',-3.73,-28.5,0],['barrel',22.25,13.505,0],['box',6,13.48,0],['crate',-3,-13.73,0],['stack',-21.255,13,0],['barrel',-3.505,28.25,0],['crate',21.23,-14,0],['barrel',-4.5,-1.64,0]], // Switchback
    [['crate',-2.27,8,0],['barrel',-13.995,-27.5,0],['stack',26.75,19.245,0],['box',-15.48,26,0],['crate',-27.25,7.73,0],['barrel',21.55,-10.5,0],['box',19.52,-28.5,0],['crate',7.73,28.5,0],['stack',-28.5,-15.755,0],['barrel',3.25,-9.505,0],['crate',0,-23.73,0],['barrel',-13.5,-12.505,0],['stack',13.25,12.755,0],['box',-7.5,-2.52,0],['crate',-3.77,20.25,0],['barrel',-21.505,10.5,0]], // Parallax
    [['crate',31.75,-9.48,0],['barrel',-27,-3,0],['stack',1,-26.75,0],['box',6.77,33.25,0],['crate',-1.025,26.775,0],['barrel',-29.75,6.745,0],['box',28.225,-1.475,0],['crate',-18.025,-35.275,0],['stack',-32.75,29.75,0],['barrel',32.25,-29,0],['crate',14.725,-12.525,0],['barrel',6.5,14.505,0],['stack',24.75,17.5,0],['box',-28,-16,0],['crate',26.77,3.25,0],['barrel',-6,-14.505,0]], // Sky Temple
    [['door',3,-22.13,0,1.96],['glass',-20.13,19.13,0,2.71],['door',19.13,20.13,1,2.71],['glass',-22.38,-3,1,1.96],['door',-3,22.38,0,1.96],['crate',13.52,-6.5,0],['barrel',-12.005,-14.5,0],['stack',20.745,5.75,0],['box',6.5,13.77,0],['crate',-13.52,7.25,0],['barrel',25.25,-9.745,0],['box',15.48,-22.75,0],['crate',-9.52,-26,0],['stack',9.495,27,0],['barrel',-24.25,9.745,0],['crate',-23.73,-15,0]], // Tomb of the Sun
    [['door',15.38,4.5,1,2.96],['glass',-15.13,4.5,1,2.96],['door',11.38,19.5,1,2.96],['glass',-11.63,19.5,1,2.96],['crate',-21.75,-13.73,0],['barrel',27,-10.495,0],['stack',-13.245,-29,0],['box',13.52,-29.25,0],['crate',-3.27,-12.27,0],['barrel',4.505,28.75,0],['box',19.75,-19.52,0],['crate',-23,21.77,0],['stack',-22.755,10.75,0],['barrel',0.25,10,0],['crate',21,12.73,0],['barrel',-4.505,28.5,0]], // Hollow House
    [['door',12.88,1,1,1.96],['glass',-13.63,1,1,1.96],['crate',-3.5,18.27,0],['barrel',10.005,-17.5,0],['stack',-10.255,-17.75,0],['box',-21.52,-33,0],['crate',21.27,-32.5,0],['barrel',10.25,28,0],['box',21.52,-12.25,0],['crate',0.25,-33,0],['stack',-21.245,-10.75,0],['barrel',0,-1,0],['crate',3.5,10.5,0],['barrel',-2.25,27.505,0],['stack',-13.755,-26.25,0],['box',21.52,-2.75,0]], // Starliner
    [['crate',-12.53,-17.5,0],['barrel',-15.75,-35.495,0],['stack',0.5,28.245,0],['box',34.25,2.48,0],['crate',-7.5,11.32,0],['barrel',14.695,7,0],['box',8.75,-11.57,0],['crate',-20.25,29.27,0],['stack',21.25,-29.245,0],['barrel',22.5,35.495,0],['crate',-36.5,-2.73,0],['barrel',3.505,-36.75,0],['stack',34,-16,0],['box',-6,-2.5,0],['crate',35,21,0],['barrel',-34,18.5,0]], // Open Wide
    [['door',12,-7.38,0,2.96],['glass',-24,12.13,0,2.96],['door',7.88,13.75,1,2.46],['glass',-12,-9.13,0,2.96],['door',-8.63,13.75,1,2.46],['crate',21.5,26.23,0],['barrel',-2.005,-26.25,0],['stack',-20.5,-26.255,0],['box',28.98,-12.25,0],['crate',-22.25,26.23,0],['barrel',2.005,28,0],['box',25.48,5.75,0],['crate',22,-26.23,0],['stack',0.745,3,0],['barrel',-14,1.995,0],['crate',11.23,-19.25,0]], // Cold Storage
    [['crate',8,-28.23,0],['barrel',7.245,34.75,0],['stack',-9.5,-31.745,0],['box',36.25,-9.73,0],['crate',-26.75,13.27,0],['barrel',6.75,-1.5,0],['box',-9.5,27.98,0],['crate',-30.77,-4.75,0],['stack',-11.95,-2,0],['barrel',35.75,-34.75,0],['crate',28.75,30.75,0],['barrel',-27.5,-34,0],['stack',19.25,-16.245,0],['box',-33.75,29.75,0],['crate',26.75,9.25,0],['barrel',-8,8.75,0]], // Inferno
    [['crate',-20.275,-1.775,0],['barrel',15.75,-14.495,0],['stack',-15.505,-33.75,0],['box',2.25,20.52,0],['crate',-2,-20.27,0],['barrel',-30.505,8.5,0],['box',20.525,0.725,0],['crate',15.48,33.5,0],['stack',-16.75,21.755,0],['barrel',37.5,-6,0],['crate',-30.25,35,0],['barrel',-6.25,4,0],['stack',34,25.75,0],['box',28.75,-34.75,0],['crate',-34.25,-28.75,0],['barrel',-20.495,2,0]], // The Pit
    [['crate',-25.025,35.275,0],['barrel',4.75,-33,0],['stack',-18.75,-1.745,0],['box',19.975,-4.025,0],['crate',9,22.52,0],['barrel',-10.25,-20.005,0],['box',28,-19.25,0],['crate',-35.275,-15,0],['stack',-31.25,18.5,0],['barrel',29.25,21.75,0],['crate',20.23,-8.25,0],['barrel',4.755,-32,0],['stack',-21.5,-32.75,0],['box',-18.5,33,0],['crate',-4.98,33,0],['barrel',32.5,4.755,0]], // Hexspire
    [['crate',17.77,-0.5,0],['barrel',-19,2.005,0],['stack',-32.25,17.25,0],['box',-20.5,-25.5,0],['crate',23.5,-32,0],['barrel',17,34.5,0],['box',1,-18,0],['crate',-2.25,17.75,0],['stack',-34.25,-23.75,0],['barrel',35,-19,0],['crate',-22.75,33,0],['barrel',33,34.75,0],['stack',19,8.5,0],['box',-24,-8.5,0],['crate',-14.75,23.75,0],['barrel',32.5,23,0]], // Mirewood
    [
      ['stack',18,0,0],['barrel',-18,0,0],['box',0,9,0],['box',0,-9,0],
      ['crate',8,16,0],['crate',-8,-16,0],['barrel',8,-16,0],['barrel',-8,16,0],
      ['stack',20,-16,0],['stack',-20,16,0]
    ], // The Press
    [['barrel',2,0,0],['stack',-6.5,13.5,0],['crate',10.5,13.5,0],['box',10.5,-13.5,0],['barrel',-13.5,-10,0],['stack',2,-26,0],['crate',3,26.5,0],['box',-10,1.5,0],['barrel',2,-9.5,0],['stack',11,-2,0],['crate',-5,-4.5,0],['box',2,7.5,0],['barrel',-13.5,10,0],['stack',1,-4.5,0]], // Etcher's Staircase
    [['barrel',2,-5.5,0],['stack',-6.5,7,0],['crate',10.5,8,0],['box',-6.5,-19,0],['barrel',1.5,20,0],['stack',11.5,-17,0],['crate',19.5,-2.5,0],['box',-18,-3,0],['barrel',27,12.5,0],['stack',-25,12.5,0],['crate',27,-15.5,0],['box',-25,-16.5,0],['barrel',-13,17,0],['stack',11,-8,0]], // Sugar Badlands
    [['barrel',2,8,0],['stack',2,-8,0],['crate',-15,9.5,0],['box',-15,-9.5,0],['barrel',19,0,0],['stack',10.5,23.5,0],['crate',10.5,-23.5,0],['box',-15,24.5,0],['barrel',-15,-24.5,0],['stack',-24.5,0,0],['crate',-7.5,3.5,0],['box',10,3,0],['barrel',15.5,-12,0],['stack',17,11,0]], // Powder Keg
    [['barrel',2,-5,0],['stack',-7,7,0],['crate',-16,-5.5,0],['box',-6.5,-17.5,0],['barrel',2,19,0],['stack',18,5.5,0],['crate',9.5,-18,0],['box',-25,12,0],['barrel',27,-14,0],['stack',5.5,7,0],['crate',27,17.5,0],['box',-25,-17,0],['barrel',17.5,-6.5,0],['stack',-14,17,0]], // Bird's Nest
    [['barrel',2,14,0],['stack',2,-14,0],['crate',-13.5,-13.5,0],['box',-13.5,13.5,0],['barrel',19,13.5,0],['stack',19,-13.5,0],['crate',-25,5.5,0],['box',-24,-7,0],['barrel',27,5.5,0],['stack',27,-5.5,0],['crate',10,14,0],['box',-6,16,0],['barrel',10,-14,0],['stack',-21,-17,0]], // Knife Edge
    [['barrel',2,0,0],['stack',-6.5,12.5,0],['crate',-14.5,-7,0],['box',9,-13.5,0],['barrel',17.5,-0.5,0],['stack',-16,5,0],['crate',-7.5,0.5,0],['box',18,27,0],['barrel',18,-27,0],['stack',12.5,9,0],['crate',1.5,8,0],['box',-18,27,0],['barrel',-18,-27,0],['stack',1.5,-8,0]], // Spin Cycle
    [['barrel',-5,-10.5,0],['stack',-5,11,0],['crate',13,0,0],['box',-17,-2.5,0],['stack',8.5,26,0],['crate',-8.5,-27,0],['box',-9,27,0],['barrel',28.5,-11,0],['stack',28.5,11,0],['crate',10.5,-11,0],['box',10.5,11,0]], // Tilt City
    [['barrel',-3,-6,0],['stack',3.5,9,0],['crate',-12.5,16,0],['box',20,-8.5,0],['barrel',-20.5,-8.5,0],['stack',3.5,-25.5,0],['crate',20.5,8.5,0],['box',-16,-21.5,0],['barrel',-3,27,0],['stack',-3,6,0],['crate',9,0,0],['box',-20.5,9,0],['barrel',16,-21.5,0]], // Pressure Dome
    [['barrel',-4.5,-12.5,0],['stack',-5,12.5,0],['crate',15.5,8.5,0],['box',-18,1,0],['barrel',18,-10.5,0],['stack',-8.5,-26,0],['crate',8.5,27,0],['box',-19,10.5,0],['barrel',-13,-10.5,0],['stack',-8.5,27,0],['crate',9,12.5,0]], // Petal Shrine
    [['barrel',-1,-4,0],['stack',16.5,10,0],['box',-7,19.5,0],['barrel',-1,-21.5,0],['stack',-24,-8.5,0],['crate',-25.5,8.5,0],['box',11,27,0],['barrel',0,5.5,0],['stack',27,8.5,0],['barrel',-9.5,-19.5,0],['stack',5,-20,0]], // Sunny Side Up
    [['crate',-6.5,-9.5,0],['stack',6.5,9.5,0],['barrel',-8,9.5,0],['crate',7.5,-9.5,0],['box',-7.5,27,0],['crate',7.5,-27,0],['stack',-24,-12.5,0],['barrel',24,12.5,0],['crate',-8.5,-27,0],['box',9,27,0]], // Gold Rush
    [['barrel',-5,0,0],['stack',11,2.5,0],['crate',-2,18,0],['barrel',-23,8,0],['stack',-10,-23.5,0],['crate',10,26,0],['box',-27,-9,0],['barrel',2.5,-23,0],['stack',27,-8,0],['crate',3,8,0],['box',-0.5,-13.5,0]], // Thunderhead
  ];
  const floorHp=160
  const profile={glass:[2,2.3,.12,9,'glass'],door:[1.93,2.48,.22,54,'wood'],
    barrel:[1,1.33,1,22,'metal'],crate:[1.45,1.42,1.45,65,'wood'],
    box:[.95,.9,.95,30,'wood'],stack:[1.5,2.5,1.5,120,'wood']};
  for(const [i,map] of [...maps.entries(),...Object.entries(course)]){
    map.props=(sites[i]||map.cover).map(([kind,x,z,side,span,height],slot)=>{
      const [width,high,d,hp,material]=profile[kind],w=span||width,h=height||high;
      return {kind,x,y:h/2,z,w:side?d:w,h,d:side?w:d,side,span:w,hp,slot,material};
    });
    // Glass floors follow the cover in the same hit point table.
    for(const f of map.floors||[])
      map.props.push({...f,side:0,span:f.w,hp:floorHp,slot:map.props.length,material:'glass'});
    map.whole=map.floors?map.boxes.concat(map.props.filter(b=>b.floor)):map.boxes;
  }
  // Environmental motion uses the round clock, never a wall clock or a
  // client RNG. All three effects are forces, so bullets can pass through.
  function train(t,side){
    const phase=t%9,pass=Math.floor(t/9),dir=pass%2?-side:side;
    return {pass,dir,x:dir*(phase-6)*17,warning:phase>3.1&&phase<7.35};
  }
  function tide(t){
    const phase=t%14;
    return .65*Math.max(0,Math.min(1,(phase-4)/1.5,(11-phase)/1.5));
  }
  const floodHeight=s=>s.destructible&&!s.training?(s.map===6?tide(s.cycleTime||0):s.map===27?.47:0):0;
  const submerged=(p,h)=>h>0&&p.y<h&&Math.abs(p.x)<19.9&&Math.abs(p.z)<31.9;
  const inFlood=(s,p)=>submerged(p,floodHeight(s))&&(s.map!==27||p.x*p.x+p.z*p.z<56.25);
  // Two seconds of warning, then one outward ring. Share the front with
  // the renderer so a jump clears exactly the pulse the player can see.
  const pulse=t=>t%10>=7&&t%10<9?2.3+11*(t%10-7):0;
  function suction(t){
    const phase=t%12;
    return Math.max(0,Math.min(1,(phase-4.5)*2,(8.5-phase)*2));
  }
  function spinCycle(t){
    const phase=t%9;
    return (Math.floor(t/9)%2?-1:1)*Math.max(0,Math.min(4,(phase-4)*4,(8-phase)*4));
  }
  function crosswind(t){
    const phase=t%12;
    return (Math.floor(t/12)%2?-1:1)*4.8*Math.max(0,Math.min(1,(phase-8)*3,(11-phase)*3));
  }
  function environment(p,t,dt,events){
    if(!(t>0))return;
    const x=Math.abs(p.x),z=Math.abs(p.z);
    const cue=kind=>events?.push({type:'environment',kind,id:p.id,x:p.x,y:p.y,z:p.z});
    if(index===26&&p.y<2.4&&!(p.bumpUntil>t)){
      for(const b of maps[index].bumpers){
        const dx=p.x-b.x,dz=p.z-b.z,d=Math.hypot(dx,dz);
        if(d>b.r+.49*(p.scale||1)||d<.01||dx*p.vx+dz*p.vz>1)continue;
        p.bumpUntil=t+.37;p.vx=dx*25/d;p.vz=dz*25/d;p.vy=8.3;
        p.impulse=.32;p.ground=false;p.airTime=.17;p.wall=p.dash=p.slideTime=p.jumpQueue=0;
        cue('bumper');break;
      }
    }
    if(index===27&&x*x+z*z<56.25&&p.y<.47)p.burn=0;
    if(index===28&&!p.grunt&&p.ground&&p.y<.2){
      const petals=maps[index].hazards.some(h=>Math.hypot(h.x-p.x,h.z-p.z)<h.r);
      if(petals&&!p.inPetals&&!(p.petalsUntil>t)){
        p.stealth=Math.max(p.stealth||0,3.5);p.petalsUntil=t+10;cue('petals');
      }
      p.inPetals=petals;
    }
    if(index===29){
      if(p.toastSide){
        if(p.y>3.62){p.vx=p.toastSide*10;p.impulse=.24;}
        if(p.y>3.62||p.vy<=0)delete p.toastSide;
      }
      if(p.y<.24&&p.ground&&Math.hypot(x-6,z)<1.65&&t%4.5<.23){
        p.ground=false;p.vy=20.6;p.vx=p.vz=0;p.toastSide=Math.sign(p.x);
        p.impulse=.42;p.airTime=.17;p.wall=p.dash=p.slideTime=p.jumpQueue=0;cue('toast');
      }
    }
    if(index===30&&p.ground&&p.y<.15&&z<8&&Math.abs(x-10)<2.5&&!p.socks)
      return {x:0,z:Math.sign(p.x)*5.4};
    // Prayer flags and snow streamers show the direction of the next
    // crosswind. Crouch to shelter on the bridges.
    if(index===24&&x<11&&!p.slide)return {x:0,z:crosswind(t)};
    // The washer spins up beneath the central prize. Grip socks cancel
    // the tangential force. Jumping clears it, but preserves the takeoff.
    if(index===25&&p.ground&&!p.socks&&p.y<.15&&x*x+z*z<15.21){
      const speed=spinCycle(t);
      return {x:p.z*speed,z:-p.x*speed};
    }
    if(index===1&&z>26&&x<expressDark){
      const side=Math.sign(p.z),car=train(t,side);
      if(car.warning&&p.trainAlarm!==car.pass){
        p.trainAlarm=car.pass;cue('signal');
      }
      if(p.trainPass===car.pass||p.y>=1.24)return;
      const rad=.36*(p.scale||1),ahead=(p.x-car.x)*car.dir;
      if(Math.abs(z-expressTrack)>.95+rad||ahead>2.5+rad||ahead< -2.5-rad-17*dt)return;
      p.trainPass=car.pass;
      // Launch toward the inside of the corridor, out of the next car.
      p.vx=car.dir*18;p.vz=-side*7;p.vy=Math.max(p.vy,13.3);
      p.impulse=.28;p.airTime=.15;p.ground=p.slide=false;
      p.jumpQueue=p.slideTime=p.dash=p.wall=p.wallGrace=0;
      cue('train');
    }else if(index===6){
      const h=tide(t),pass=Math.floor(t/14);
      if(!submerged(p,h))return;
      if(p.tidePass!==pass){p.tidePass=pass;cue('tide');}
      p.burn=0;
      return {x:0,z:(pass%2?-1:1)*5.5*Math.min(h,h-p.y)};
    }else if(index===12&&x>15&&x<22&&z<9&&p.y<3.8){
      const pass=Math.floor(t/12),power=suction(t);
      if(t%12>2.7&&t%12<8.5&&p.ventAlarm!==pass){
        p.ventAlarm=pass;cue('vent');
      }
      if(!power)return;
      const dx=22*Math.sign(p.x)-p.x;
      const strength=power*7.5/Math.max(1,Math.hypot(dx,p.z));
      return {x:dx*strength,z:-p.z*strength};
    }
  }
  function weather(g,s,offset=0){
    if(!s.destructible||s.training||s.cycleTime==null)return;
    const t=Math.max(0,s.cycleTime+offset),B=(...a)=>g.box(...a);
    const aqua='#66e7ff',amber='#ffc443',red='#ff5231',dark='#243147';
    if(s.map===27){
      g.cyl(0,.432,0,7.5,7.5,.068,40,'#22a5cf',2);
      for(let i=0;i<31;i++){
        const x=5.9*Math.sin(5.7*i),z=4*Math.cos(2*i)+Math.sin(t+i)*.58;
        B(x,.471,z,.46+.35*Math.sin(t*3+i),.012,.054,aqua,4,i);
      }
    }else if(s.map===29){
      for(const side of sides){
        const phase=t%4.5,warn=phase>=3.48,h=phase<1?.05+Math.sin(phase*Math.PI)*3.5:.05;
        B(6*side,h,0,2.95,.12,2.95,'#a44c20',3);
        B(6*side,h+.06,0,2.59,.04,2.59,warn?amber:'#ffcf74',warn?4:3);
        for(const k of sides)B(6*side+k*1.55,h,0,.12,.18,3.2,warn?red:aqua,4);
      }
    }else if(s.map===30){
      for(const side of sides)for(let i=0;i<8;i++){
        const z=side*((t*5.4+i*2)%16-8);
        for(const j of sides)g.bar([side*10+j*.88,.043,z-side*.36],[side*10,.043,z+side*.36],.13,.04,amber,4);
      }
      for(const b of maps[30].props)if(b.kind==='crate'&&(!s.integrity||s.integrity[b.slot])){
        B(b.x,1.43,b.z,.36,.022,1.46,amber,4);
        for(const j of sides){
          B(b.x,.71,b.z+j*.732,.36,1.42,.022,amber,4);
          B(b.x+j*.732,.71,b.z,.02,.48,.48,amber,4,0,0,.785);
        }
      }
    }else if(s.map===31){
      const r=pulse(t),warn=t%10>=5&&t%10<7;
      if(r||warn){
        // The two side coils feed the central mast as the floor charges.
        if(warn)for(const side of sides){
          const at=j=>{
            const n=Math.floor(13*t)+side*27+j*17,k=j/14;
            const a=Math.sin(k*Math.PI);
            return [side*16*k,10-3*k+a*(1.83+.69*Math.sin(n*17)),a*Math.sin(n*11)];
          };
          for(let j=0;j<14;j++)g.bar(at(j),at(j+1),.079,.084,j%4?aqua:'#f7f6ff',4);
        }
        const radius=r||2.6+(.5+.5*Math.sin(t*10))*.39;
        for(let i=0;i<56;i++){
          const a=i*Math.PI/28,c=r?i%3?aqua:'#ecffff':amber;
          B(radius*Math.sin(a),r?.37+.16*Math.sin(t*37+i*3):.14,radius*Math.cos(a),radius*.12,r?.27:.13,.14,c,4,a);
          if(warn&&i%4===0)B(2.25*Math.sin(a),2+(t*3+i)%6,2.25*Math.cos(a),.21,1.4,.2,amber,4,a);
        }
      }
    }
    if(s.puck){
      const {x,y,z,vx,vz,r,h}=s.puck,fast=Math.hypot(vx,vz)>=8,c=fast?red:aqua;
      g.cyl(x,y,z,r,r,h,20,'#101c38',2);
      g.cyl(x,y,z,r+.012,r+.012,.091,20,c,4);
      g.cyl(x,.457,z,.48,.48,.032,16,c,4);
      g.cyl(x,.478,z,.39,.39,.025,16,dark,2);
      for(const k of [-1,1])B(x,.496,z,.54,.016,.12,c,4,k*.78);
      if(fast)for(let i=1;i<=6;i++){
        B(x-vx*i*.017,.16,z-vz*i*.017,1-i*.12,.055,.19,i%2?red:aqua,4,Math.atan2(vx,vz));
      }
    }
    if(s.map===25){
      const speed=spinCycle(t),warn=t%9>2.7&&t%9<4;
      for(let i=0;i<32;i++){
        const a=i*Math.PI/16;
        const lit=(i-Math.floor(t*5*(speed||1)))&7;
        B(3.73*Math.sin(a),.049,3.73*Math.cos(a),.62,.047,.19,warn?amber:lit<4?aqua:'#ff52bf',4,a);
        if(speed&&i%2){
          const f=(i*.41+t*.8)%1,b=a+speed*.24;
          B((3-f)*Math.sin(b),.2+2*f,(3-f)*Math.cos(b),.13,.16,.14,i%4?aqua:'#ff52bf',4,b,t*4);
        }
      }
    }
    if(s.map===21){
      const ready=!(s.sundaeUntil>s.elapsed);
      for(let j=0;j<18;j++){
        const a=j*Math.PI/9+t*.5;
        B(2.52*Math.sin(a),4.06+.09*Math.sin(t*5+j),2.52*Math.cos(a),.12,.39,.09,ready?j%2?aqua:'#ffffff':dark,ready?4:2,a,.65);
      }
    }
    if(s.map===24&&t%12>6&&t%12<11){
      const sign=Math.floor(t/12)%2?-1:1,power=Math.abs(crosswind(t));
      for(const s of [-1,0,1])for(let i=0;i<18;i++){
        const z=s*15+sign*((t*(power?7:2)+i*4.27)%10-5);
        B(i*1.16-10,(s?0:4.8)+.45+i%4*.4,z,.036,.036,.45+power*.24,power?aqua:amber,4);
      }
    }
    if(s.map===1)for(const side of sides){
      const z=side*expressTrack,{x,dir,warning}=train(t,side);
      const flash=warning?(Math.sin(t*14)>0?amber:red):'#567782';
      for(const sign of sides){
        B(0,.026,z+sign*.72,expressMouth*2,.036,.1,flash,warning?4:2);
        for(let i=-4;i<=4;i++){
          const cx=i*3.9+dir*(warning?.4*Math.sin(t*10-i*dir):0);
          B(cx,.032,z+sign*.24,.65,.034,.09,flash,warning?4:2,sign*dir*.83);
        }
      }
      if(Math.abs(x)>expressDark+expressHalfLength)continue;
      g.group([x,0,z],dir===1?0:Math.PI,0,0,1,()=>g.instance('express',m=>{
        m.box(0,.68,0,4.94,1.12,1.86,'#2996ce',11);
        for(const k of sides){
          m.box(0,.31,k*.93,5,.11,.05,aqua,4);
          m.box(0,1.2,k*.9,4.94,.08,.08,aqua,4);
          for(let i=-2;i<=2;i++){
            m.box(i*.93,.87,k*.929,.79,.38,.04,'#94f4ff',11);
            m.box(i*.93-.42,.86,k*.943,.039,.6,.05,aqua,4);
          }
          m.box(2.485,.68,k*.59,.05,.24,.4,'#fff7ce',4);
          m.box(-2.485,.68,k*.59,.05,.18,.35,red,4);
        }
        m.box(2.484,1.01,0,.057,.17,1.68,aqua,4);
      }));
    }else if(s.map===6){
      const h=tide(t),dir=Math.floor(t/14)%2?-1:1;
      if(t%14>2&&t%14<4)for(const k of sides)for(const l of sides){
        const y=1.5*((t*1.6)%1);
        g.cyl(k*3.1,y,l*6.3,1.4,1.4,.045,16,aqua,4);
      }
      if(h<.015)return;
      B(0,h-.012,0,39.8,.024,63.8,'#16b7cb',11);
      for(let i=0;i<72;i++){
        const x=35.5*(i*.618%1)-17.75,z=dir*((i*23.31+t*3.575)%62-31);
        B(x,h+.009,z,1+.57*Math.sin(i+t*2),.014,.058,aqua,i%3?11:4);
      }
    }else if(s.map===12)for(const side of sides){
      const power=suction(t),alarm=t%12>2.7&&t%12<8.5;
      const color=power?red:alarm&&Math.sin(t*14)>0?amber:aqua;
      B(side*21.93,1.83,0,.17,3.6,3.6,dark,2);
      for(let j=-4;j<=4;j++)B(side*21.8,1.83+.36*j,0,.12,.09,3.3,'#7e91a8',2);
      for(const k of sides){
        B(side*21.81,1.83,1.72*k,.12,3.58,.087,color,4);
        B(side*21.81,1.83+1.72*k,0,.12,.087,3.5,color,4);
        B(side*18.5,.025,8.95*k,6.91,.037,.1,color,4);
      }
      if(power)for(let j=0;j<28;j++){
        const f=(j*.382+t*1.51)%1,a=j*12.41;
        const y=.5+2.7*(j*.271%1),z=Math.sin(a)*8.4;
        const at=u=>[side*(15+6.68*u),y,z*(1-.85*u)];
        g.bar(at(f),at(Math.min(1,f+.115*power)),.028,.028,'#aff7ff',4);
      }
    }
  }
  function scenery(g,integrity){
    const map=at(index)
    for(const b of map.props){
      // Glass floors stand even when nothing can be broken.
      const health=integrity?integrity[b.slot]:b.floor?b.hp:0;
      if(!health)continue;
      const damaged=health<b.hp;
      if(b.floor){glassFloor(g,map,b,health);continue}
      g.group([b.x,b.y,b.z],b.side?Math.PI/2:0,0,0,1,()=>g.instance('cover/'+b.kind+b.span+'/'+b.h+damaged,m=>{
        const B=(...a)=>m.box(...a),bar=(a,z,r,col,mat)=>m.bar(a,z,r,r,col,mat);
        const [,,d]=profile[b.kind],{h}=b,w=b.span,iron='#243142',rim='#8796a6',lit='#ffda71';
        if(b.kind==='barrel'){
          m.cyl(0,0,0,.48,.48,1.3,12,'#cf3426',2);
          for(const y of [-.59,-.29,.29,.59])m.cyl(0,y,0,.504,.504,.07,12,iron,2);
          m.cyl(.19,.658,.1,.087,.087,.04,8,lit,4);
          for(let i=0;i<4;i++)m.group([0,0,0],i*Math.PI/2,0,0,1,()=>{
            B(0,0,.478,.33,.33,.027,lit,4,0,Math.PI/4);
            B(0,.038,.499,.046,.15,.015,iron);B(0,-.092,.499,.05,.045,.015,iron);
          });
          return;
        }
        const glass=b.kind==='glass',door=b.kind==='door';
        B(0,0,0,w-.052,h-.06,d-.028,glass?'#64cfea':door?'#773827':b.kind==='box'?'#a8703f':'#925935',glass?11:3);
        if(b.kind==='stack'){
          // Two crates, the upper one turned a little on the lower.
          B(0,.02,0,w+.02,.1,d+.02,iron,2);
          B(0,h/4+.01,0,w-.2,h/2-.1,d-.2,'#a8703f',3,.2);
        }
        if(door&&w>2.3)B(0,0,0,.09,h-.06,d+.03,iron,2);
        for(const side of [-1,1]){
          B(side*(w/2-.04),0,0,.08,h-.009,d+.01,iron,2);
          B(0,side*(h/2-.064),0,w-.16,.098,d+.022,glass?rim:iron,2);
          const z=side*(d/2+.009);
          if(glass){
            for(let i=-2;i<=2;i++)B(i*.34,.12,z,.21,.045,.02,'#b9fcff',4,0,.45);
            bar([-.86,.54,z],[-.43,1,z],.035,'#cbffff',4);
            bar([-.59,.58,z],[-.38,.8,z],.018,'#cbffff',4);
          }else{
            bar([-.42*w,-.4*h,z],[.42*w,.4*h,z],.094,'#d0904f',3);
            if(door){
              B(w/2-.3,0,z,.15,.33,.075,iron,2);B(w/2-.39,0,z*1.43,.26,.054,.065,lit,2);
              for(const y of [-.78,.78])B(.39-w/2,y,z,.58,.085,.056,rim,2);
            }else B(0,0,z*1.089,.29,.29,.045,iron,2,0,Math.PI/4);
            for(const y of [-1,1])B(0,y*(h/2-.18),z,.47,.045,.032,lit,4);
            if(damaged)for(let i=-1;i<=1;i++)
              bar([0,0,z+side*.1],[i*w*.32,(i?.28:-.35)*h,z+side*.1],.04,'#2b1918',0);
          }
        }
      }));
    }
  }

  // A glass floor in a trim frame, drawn at its collision bounds. It
  // cracks once it has taken a third of its hit points, and again at two.
  function glassFloor(g,map,b,health){
    const {w,h,d}=b,trim=map.palette?.trim||'#8796a6',stage=health>b.hp*2/3?0:health>b.hp/3?1:2
    g.group([b.x,b.y,b.z],0,0,0,1,()=>g.instance('floor/'+w+'x'+d+'/'+stage,m=>{
      m.box(0,0,0,w-.12,h*.5,d-.12,'#8fe8ff',11)
      for(const s of [-1,1]){
        m.box(s*(w/2-.05),0,0,.1,h,d,trim,2)
        m.box(0,0,s*(d/2-.05),w,h,.1,trim,2)
      }
      const top=h/2+.003
      for(let i=-2;i<=2;i++)m.box(i*w*.15,top,i*d*.12,.5,.006,.04,'#dffcff',4,.6)
      // Cracks spread from a few strike points.
      for(let k=0;k<stage*3;k++){
        const cx=w*.3*Math.sin(k*2.3+1),cz=d*.3*Math.cos(k*1.7+2)
        for(let j=0;j<5;j++){
          const a=j*1.26+k,r=Math.min(w,d)*(.12+.05*((j*7+k)%3))*stage
          m.bar([cx,top,cz],[cx+r*Math.cos(a),top,cz+r*Math.sin(a)],.018,.004,'#f4ffff',4)
        }
      }
    }))
  }
  // All static geometry passes through one z-fighting guard after drawing.
  // Each arena draws its own architecture, then the shared set pieces.
  function build(g){
    const map=at(index),all=map.boxes;
    map.boxes=all.filter(b=>b.kind!=='kit');
    try{map.draw?map.draw(g):foundry(g);}finally{map.boxes=all;}
    drawKit(g,map);
    g.settle?.();
  }
  function castBell(g){
    const P=Math.PI,B=g.box.bind(g),C=g.cyl.bind(g);
    const iron='#2e3a43',gold='#d79442',glint='#ffca68',bronze='#926236',hot='#ff9b32';
    // Sand-cast bronze bell. A dark mouth and lit clapper keep it legible
    // from the pit below as well as from the upper walkway.
    function lathe(heights) {
      for (let i=1;i<heights.length;i++) {
        const [y,r]=heights[i-1], [t,w,c=gold,m=2]=heights[i];
        C(0,(t+y)/2,0,r,w,t-y,32,c,m);
      }
    }
    lathe([
      [2.84,2.27],[2.94,2.34,bronze],[3.08,2.34,'#f2b04a'],
      [3.13,2.29,glint],[3.18,2.19,bronze],[3.28,2.08,gold],
      [3.33,2.04,'#653719'],[3.42,1.99,hot,4],[3.47,1.96,'#653719'],
      [3.53,1.94,glint],[3.95,1.77,'#c78639'],[4.53,1.62,gold],
      [5.85,1.49,'#cc8536'],[5.91,1.56,glint],[5.99,1.56,gold],
      [6.04,1.49,bronze],[6.38,1.46,iron],[6.43,1.53,glint],
      [6.5,1.53,gold],[6.78,1.4,'#cb7c28'],[7.03,1.02,gold],
      [7.18,.51,bronze],[7.36,.44,gold],[7.45,.5,glint]
    ]);
    C(0,2.835,0,2.09,2.09,.02,32,'#261711');
    C(0,2.785,0,.13,.13,.54,10,iron,2);
    C(0,2.44,0,.27,.31,.31,10,bronze,2);
    C(0,2.31,0,.19,.28,.15,10,hot,4);
    C(0,2.21,0,.11,.19,.09,10,iron,2);
    for(let j=0;j<16;j++) {
      g.group([0,0,0],P*j/8,0,0,1,()=>{
        B(0,6.21,1.49,.191,.191,.072,glint,2,0,P/4);
        B(0,3.734,1.864,.098,.23,.057,glint,2,0,0,-.36);
        if (j%2) {
          C(0,4.76,1.596,.048,.048,1.94,5,'#f8c25e',2,-.132);
        } else {
          // Enameled diamond crest repeated around the waist.
          for (const [z,w,c,m] of [[1.606,.772,bronze,2],[1.638,.663,'#50321b',2],[1.665,.53,'#ffc25b',2],[1.699,.399,'#451d11',2],[1.737,.257,hot,4]])
            B(0,4.846,z,w,w,.117,c,m,0,P/4);
          B(0,4.115,1.746,.114,.43,.125,glint,2,0,0,-.19);
          B(0,5.556,1.55,.105,.34,.09,glint,2,0,0,-.12);
        }
      });
    }
    B(0,7.86,0,4.47,.83,1.05,'#6a3c23',3);
    B(0,7.46,0,4.58,.115,1.12,iron,2);
    for(const i of [-1.92,-1.5,-.25,.25,1.5,1.92]) {
      B(i,7.87,0,.21,.962,1.17,iron,2);
      C(i,7.87,0,.081,.081,1.24,8,gold,2,P/2);
    }
    for(const [a,b] of corners) {
      // Two catenaries per side converge at the timber yoke.
      const v=t=>[a*(1.716+16.69*t),8.12+3.8*t*t,b*(.308+4.15*t)];
      for(let j=0;j<32;j++){
        const from=v(j/32),to=v((j+1)/32);
        g.bar(from,to,.17,.17,iron,2);
        if(j%2===0) B(...from,.295,.262,.31,bronze,2);
      }
    }
  }
  function foundry(g) {
    const {sin,cos,PI:P,sqrt} = Math;
    const B=(...args)=>g.box(...args), C=(...args)=>g.cyl(...args);
    const T=(...args)=>g.tri(...args);
    const iron='#2e3a43', dark='#152432', rock='#586c77', rim='#809399',
          gold='#d79442', glint='#ffca68', bronze='#926236', panel='#385565',
          flag='#c0321b', hot='#ff9b32', light='#ffdf8a';
    // Repeating horizontal rings. Top surface only, laid into the casting floor.
    function ring(x,y,z,r,w,col,m=2,n=48) {
      function v(j,rad){return [x+sin(2*P*j/n)*rad,y,z+cos(2*P*j/n)*rad];}
      for(let j=0;j<n;j++) {
        const a=v(j,r), b=v(j+1,r), c=v(j+1,r-w), d=v(j,r-w);
        T(a,b,c,col,m); T(a,c,d,col,m);
      }
    }
    // Walkable objects are drawn at their collision bounds. Decorative rims
    // sit just beyond the surfaces and never add invisible collision.
    for (const {x,y,z,w,h,d} of boxes) {
      if (y<0) {
        B(x,y,z,w,h,d,'#687880',1);
      } else if(h===10) {
        B(x,y,z,w,h,d,'#415b69',1);
      } else if(d===.5) {
        B(x,y,z,w,h,d,rock,6);
        B(x,h-.063,z+.251*Math.sign(z),w-.04,.084,.04,iron,2);
        for(const i of sides) B(x+1.69*i,h+.008,z,.08,.016,d-.052,gold,2);
      } else if(d===20) {
        B(x,y-.19,z,w,h-.38,d,panel,1);
        B(x,2.86,z,w+.09,.28,d,rim,6);
        B(x,2.59,z,w+.064,.29,d-.07,bronze,2);
        B(x,.19,z,w+.07,.38,d-.046,iron,2);
        for(let j=-9;j<=9;j+=3) {
          const a=x-Math.sign(x)*2;
          B(a,1.42,j,.126,1.96,2.2,dark,2);
          B(a,1.42,j,.175,1.71,1.97,iron,2);
          for(let k=-.6;k<=.61;k+=.3) B(a,1.49,j+k,.228,1.03,.096,dark,2);
          B(a,.67,j,.228,.052,1.71,gold,2);
        }
        B(x-1.8*Math.sign(x),3.007,z,.09,.014,19.9,gold,2);
      } else {
        const short = h<2;
        B(x,y,z,w,h-.416,d,short?iron:panel,short?2:1);
        for (const t of [.12,h-.12]) B(x,t,z,w+.114,.24,d+.114,short?bronze:rim,short?2:6);
        B(x,h-.28,z,w+.124,.063,d+.124,gold,2);
        for(const i of sides) for(const j of sides)
          B(x+i*(w*.5-.072),y,z+j*(d*.5-.072),.22,h-.29,.22,short?gold:iron,2);
        if(short) {
          for(const i of sides) {
            // Alternating broadside and end-on ammunition boxes.
            for (let t=-1.34;t<=1.34;t+=.67)
              if(w>d) B(x+t,y,z+i*d*.5,.123,1.02,.06,rock,2);
              else B(x+i*w*.5,y,z+t,.06,1.02,.123,rock,2);
          }
        } else {
          for(const i of sides) {
            B(x,y,z+i*d*.5,1.13,h*.55,.064,dark,2);
            B(x,y,z+i*d*.5,.68,.68,.099,gold,2,0,P/4);
            B(x,y,z+i*d*.5,.43,.43,.114,iron,2,0,P/4);
            B(x,y,z+i*d*.5,.19,.19,.13,hot,4,0,P/4);
            B(x+i*w*.5,y,z,.06,h-.72,d-.77,iron,2);
            for(const t of [-1,0,1]) B(x+i*w*.5,y,z+t,.09,h-1,.65,panel,2);
          }
        }
      }
    }

    C(0,-.032,0,3.8,3.8,.1,48,iron,2);
    for (const [r,w,c,m] of [[3.78,.16,bronze],[3.54,.04,hot,4],[3.22,.035,gold],[2.66,.055,gold],[1.32,.14,bronze],[1,.04,glint],[.56,.45,dark]]) ring(0,.034,0,r,w,c,m);
    for (let j=0; j<48; j++) {
      const a=j*P/24, X=sin(a), Z=cos(a);
      B(X*3.37,.024,Z*3.37,.09,.02,j%3===0?.24:.11,gold,2,a);
      if(j%6===0){
        const q=k=>[sin(a+k)*1.39,.034,cos(a+k)*1.39];
        T(q(-.22),[X*2.56,.034,Z*2.56],q(.22),j%12===0?gold:bronze,2);
      }
    }
    for (const {x,y,z} of pickups){
      C(x,y+.023,z,.814,.786,.046,8,dark,2);
      ring(x,y+.064,z,.766,.08,gold,2,8);
      ring(x,y+.064,z,.53,.036,light,4,8);
    }
    for (const i of sides) {
      for(const q of [6.93,13.3]) {
        B(i*q,.004,0,.29,.022,35.95,iron,2);
        B(i*q,.018,0,.06,.02,35.90,bronze,2);
      }
      // Terminate the cross pieces at the trunk, like a real inlaid joint.
      for(const [left,right] of [[-13.155,-7.075],[-6.785,6.785],[7.075,13.155]]) {
        B((left+right)/2,.004,i*11.86,right-left,.022,.26,iron,2);
        B((left+right)/2,.018,i*11.86,right-left-.05,.02,.045,gold,2);
      }
    }

    castBell(g);

    // A wall panel is built in local space looking along +Z. The firebox
    // face is nearly flush with its collision plane so wall runs stay smooth.
    function firebox(x,base) {
      const h=base+2.39, r=1.872;
      B(x,base+1.39,17.978,2*r,2.081,.086,hot,7);
      C(x,h,17.968,r,r,.08,24,hot,7,P/2);
      for(const j of sides) {
        B(x+j*2.18,base+1.34,17.849,.64,2.12,.36,rock,1);
        B(x+j*2.18,base+.18,17.802,.88,.36,.45,iron,2);
        B(x+j*2.18,h,17.767,.93,.28,.48,bronze,2);
        B(x+j*2.18,h+.107,17.731,1.01,.08,.54,gold,2);
      }
      for(let j=-6;j<=6;j++) {
        const a=P*j/13;
        B(x+2.17*sin(a),h+2.17*cos(a),17.813+(j%2)*.056,.547,.647,.396,j%2?rock:rim,6,0,-a);
      }
      // Kiln grate and a tapered keystone.
      for(let j=-5;j<=5;j++) {
        const u=.334*j, top=2.392+sqrt(r*r-u*u);
        B(x+u,base+top*.5,17.805,.117,top,.165,iron,2);
      }
      B(x,base+.34,17.776,3.92,.68,.292,iron,2);
      B(x,base+.733,17.758,3.98,.105,.287,bronze,2);
      for(const j of [1.61,2.75]) B(x,base+j,17.625,3.835,.145,.077,iron,2);
      B(x,h+2.14,17.705,.563,.914,.463,bronze,2);
      B(x,h+2.15,17.458,.282,.282,.102,glint,2,0,P/4);
    }

    function standard(x,y,k=1) {
      g.group([x,y,17.578],0,0,0,k,()=>{
        B(0,0,0,3.5,.125,.278,bronze,2);
        for(const s of sides) B(s*1.75,0,0,.18,.18,.384,gold,2,0,P/4);
        B(0,-2.18,0,2.62,4.36,.044,flag,5);
        T([-1.31,-4.36,-.022],[0,-5.54,-.022],[1.31,-4.36,-.022],flag,5);
        for(const s of sides) {
          B(s*1.21,-2.144,-.065,.054,4.284,.025,gold,2);
          g.bar([s*1.21,-4.286,-.065],[0,-5.32,-.065],.063,.063,gold,2);
          B(s*.73,-3.47,-.112,.104,1.807,.031,'#ffc872',5,0,-.481*s);
          B(s*.737,-1.926,-.112,.104,1.776,.032,'#ffc872',5,0,.481*s);
        }
        B(0,-2.716,-.148,.814,.814,.048,'#ffcf81',5,0,P/4);
        B(0,-2.716,-.20,.466,.466,.049,'#942315',5,0,P/4);
        B(0,-1.667,-.112,.104,1.37,.032,'#ffcf81',5);
      });
    }

    function pilaster(x,h) {
      B(x,h*.5,18.343,1.15,h,1.32,rock,1);
      B(x,1.015,18.295,1.432,2.03,1.44,iron,1);
      B(x,2.074,17.818,1.362,.143,.62,bronze,2);
      B(x,h-.726,18.182,1.33,.144,1.48,bronze,2);
      B(x,h-.264,18.182,1.56,.508,1.512,rim,6);
      B(x,h+.08,18.182,1.66,.164,1.621,iron,2);
    }

    // Each building silhouette terminates at a slightly different height.
    // The long walls hold the yoke, the short ones house the smelters.
    for(let wall=0;wall<4;wall++) {
      // Limit the facade relief to 16 cm. The player's centre stays at
      // least 36 cm from the collision plane during a wall run.
      const yaw=wall*P/2, relief=.252, inset=18*(1-relief);
      g.group([sin(yaw)*inset,0,cos(yaw)*inset],yaw,0,0,[1,1,relief],()=>{
        const gallery=!!(wall%2);
        const base=gallery?3:0;
        B(0,9.63,17.988,35.98,.52,.533,iron,2);
        B(0,9.96,17.93,35.96,.17,.614,rim,6);
        B(0,9.262,17.965,35.94,.155,.264,bronze,2);
        B(0,base+.31,17.968,35.98,.63,.167,iron,2);
        B(0,base+.66,17.889,35.96,.073,.185,bronze,2);
        for (let j=-8;j<=8;j++) B(j*2.154,10.37,18.523,1.17,.733,.915,rock,1);
        if(gallery) firebox(0,3);
        else {
          B(0,8.78,18.668,6.7,7.006,1.438,panel,1);
          B(0,12.237,18.556,7.321,.421,1.643,rim,6);
          B(0,12.589,18.556,7.415,.314,1.841,iron,2);
          B(0,7.65,17.884,4.75,8.46,.235,dark,2);
          standard(0,11.97,1.312);
        }
        for(const a of sides) {
          const x=a*6.9;
          if(gallery) {
            pilaster(4.41*a,13.65);
            B(4.41*a,11.84,17.558,1.238,1.513,.46,iron,2);
            C(4.41*a,11.84,17.271,.4,.4,.328,8,gold,2,P/2);
            C(4.41*a,11.84,17.138,.222,.222,.193,8,iron,2,P/2);
            standard(7.47*a,9.886,.983);
            B(7.47*a,6.284,17.933,3.858,5.768,.185,dark,1);
          } else {
            pilaster(3.446*a,13.096);
            firebox(x,0);
            for(let j=-1;j<=1;j++){
              B(x+j*.849,7.387,17.916,.596,2.756,.215,dark,2);
              B(x+j*.849,7.345,17.79,.212,2.151,.064,'#ed6422',4);
              B(x+j*.849,7.509,17.721,.273,.118,.069,iron,2);
            }
            standard(15.303*a,9.782,.825);
          }
          pilaster(10.263*a,10.584);
          pilaster(16.968*a,12.62);
          // Vent stacks on the periphery double as scale references.
          B(12.591*a,5.283,17.92,2.737,6.632,.176,iron,1);
          for(let j=-1;j<=1;j++) {
            const p=(12.591+j*.62)*a;
            B(p,5.42,17.749,.328,5.755,.222,dark,2);
            B(p,5.482,17.608,.136,5.074,.106,bronze,2);
          }
          for (let j=0;j<3;j++) B(12.591*a,3.973+j*1.571,17.539,2.535,.228,.136,rock,2);
        }
      });
    }

    // Chimneys, tiled spires and service walks. All skyline meshes are beyond
    // the playable perimeter; clustered stacks leave strips of clear sky.
    function stack(x,z,h,r) {
      C(x,(9+h)*.5,z,r*1.26,r,h-9,8,panel,1);
      C(x,h-.71,z,r*1.029,r*1.029,.27,8,bronze,2);
      C(x,h+.08,z,r*1.315,r*1.229,.654,8,iron,2);
      C(x,h+.487,z,r*1.194,r*1.177,.172,8,'#fa5d1c',4);
      C(x,h+.681,z,r*1.262,r*1.262,.275,8,iron,2);
    }
    function spire(x,z,h) {
      C(x,h/2,z,3.6,2.7,h,8,rock,1);
      C(x,h,z,3.35,3.35,.635,8,dark,2);
      C(x,h+.52,z,3.22,3.08,.383,8,bronze,2);
      C(x,h+2.01,z,2.719,2.719,2.689,8,iron,2);
      for (let i=0;i<8;i++) {
        const a=(i+.5)*P/4;
        B(x+sin(a)*2.51,h+2.066,z+cos(a)*2.51,.56,1.943,.185,'#ff8f38',4,a);
      }
      C(x,h+3.4,z,3.76,3.76,.386,8,iron,2);
      C(x,h+4.357,z,3.711,2.065,1.55,8,'#284958',2);
      C(x,h+7.477,z,2.083,.19,4.712,8,'#325568',2);
      C(x,h+9.78,z,.404,.196,.42,8,gold,2);
      C(x,h+10.856,z,.145,.022,1.79,5,dark,2);
    }
    for(let j=0;j<4;j++) {
      g.group([0,0,0],j*P/2,0,0,1,()=>{
        spire(j%2?-13:14.5,28.3,j===0?15.6:13.276+j*.483);
        stack(-11.2,22,16.48+j,1.36);
        stack(-8.56,22.6,13.6,.848);
        stack(-6.74,22.4,13.242,.775);
        stack(18.67,21.83,14.3+(j%2)*1.71,1.456);
        for(let i=0;i<5;i++) {
          const x=15+i*2.74;
          B(x,11.203,23,2.693,.68,2.755,dark,2);
          B(x-1.35,12.114,21.76,.14,1.37,.14,iron,2);
          B(x,12.764,21.76,2.762,.118,.133,iron,2);
          B(x,10.413,22.023,2.831,.155,.168,iron,2,0,(i%2?1:-1)*.47);
        }
      });
    }
  }
  return {
    maps,tagOrder,at,select,bell,build,scenery,hordeRoute:Object.keys(course),get current(){return at(index)},crosswind,pulse,environment,weather,floodHeight,inFlood,
    get extent(){return at(index).extent||18},get ceiling(){return at(index).ceiling||10},
    get index(){return index},get boxes(){return activeBoxes},get spawns(){return at(index).spawns},
    get pickups(){return at(index).pickups},get lights(){return at(index).lights},
    get hazards(){return at(index).hazards}
  };
})();
