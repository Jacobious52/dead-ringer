// Bell Foundry. Layout in metres; colliders use centre and full extent.
// This module is also loaded by the server. Meshes are generated on the client only.
const Arena = (() => {
  const boxes = [], spawns = [], pickups = [], lights = [];
  const solid = (x,y,z,w,h,d) => boxes.push({x,y,z,w,h,d});
  const pickup = (type,x,y,z) => pickups.push({type,x,y,z});
  const bell = {x:0,y:4.9,z:0};
  const sides = [-1,1];
  const corners = [[-1,-1],[1,1],[1,-1],[-1,1]];
  solid(0,-.5,0,36,1,36);
  for (const [a,b] of corners) {
    spawns.push({x:a*13,y:0,z:b*15,yaw:Math.atan2(-a*1.56,-b)});
    pickup('pistol',a*10.48,0,b*13.38);
    solid(a*9.55,1.075,b*8.55,2.6,2.15,4.4); // Break diagonal spawn fire
    for (let j=1; j<=12; j++) {
      solid(16*a,j*.125,(16.25-.5*j)*b,4,j*.25,.5);
    }
    lights.push({x:a*6.9,y:1.95,z:b*16.55,r:7.5});
  }
  for (const s of sides) {
    solid(s*18.5,5,0,1,10,38);
    solid(0,5,s*18.5,36,10,1);
    solid(s*16,1.5,0,4,3,20);
    solid(s*12.8,1.1,0,2.4,2.2,3.6);
    solid(0,1.65,s*15.8,3.6,3.3,4.4);
    solid(-s*4.4,.73,s*5.9,4.1,1.46,1.65);
    solid(s*4.4,.73,s*5.9,1.65,1.46,4.1);
    pickup('shotgun',s*12.4,0,-s*5.25);
    pickup('gravity',s*16,3,s*.5);
    pickup('sword',s*4.3,0,-s*10.9);
    pickup('rocket',-s*3.0,0,s*2.95);
    lights.push({x:s*16.8,y:4.6,z:0,r:5.8});
  }

  lights.push({x:0,y:1.96,z:0,r:4.27}, {x:0,y:4.73,z:-3.31,r:3.42});

  const maps=[{name:'Bell Foundry',boxes,spawns,pickups,lights,hazards:[]}];
  let index=0;
  function select(n){
    index=Number.isInteger(n)&&n>=0&&n<maps.length?n:0;
    return maps[index];
  }

  // Last Train. A station hall cut into the rock, two parallel side routes,
  // and a north and south service loop behind the end of each track.
  function metro(){
    const E=36, map={name:'Last Train',extent:E,ceiling:11,boxes:[],pickups:[],spawns:[],lights:[],hazards:[],
      preview:{x:-8.3,y:3.02,z:-19.8,yaw:.343,pitch:-.049},draw};
    const {PI,sin,cos}=Math, pair=[-1,1];
    function solid(x,z,w,d,y,h,kind='wall'){map.boxes.push({x,z,w,d,y,h,kind})}
    const pad=(type,x,z,y=0)=>map.pickups.push({type,x,z,y});
    const light=(x,z,y,r)=>map.lights.push({x,z,y,r});
    // Sparse architectural plan. Rectangles cut rooms and offset passageways
    // out of the continuous masonry, with a separate headroom per space.
    const plan=[
      [-11,-23,11,23,10.8],
      [-30,-14,-16,12,7.2],   // ticket concourse
      [-19,-11,-10,-6,4.6],[-19,6,-10,10,4.6],[-25,-1,-10,3,4.6],
      [16,-16,27,15,6.6],     // maintenance spine
      [10,-12,17,-8,4.2],[10,7,17,12,4.2],[10,-2,22,2,4.2],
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
      solid(9.5*a,0,.6,3.98,1.55,3.1,'pillar');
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
    }
    // The western concourse has a two-sided ticket office and fare gates.
    solid(-23,0,5.5,5,2.6,5.2,'office')
    for(const z of [-8,8])for(const x of [-26.5,-23,-19.5])solid(x,z,.53,2.5,.57,1.14,'gate')
    // Industrial service area: wrap the turbine room or take its side door.
    solid(24,-3.5,5,7,3.3,6.6,'plant')
    solid(21,8.5,3.5,5,2.35,4.7,'plant')
    pad('rocket',-33,8);pad('sword',-28,0);pad('rocket',31,12);pad('sword',28,1);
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
          if(bottom<10&&w>=3&&d>=2){
            const n=Math.max(1,Math.round(d/6))
            for(let j=0;j<n;j++){
              const p=z-d*.5+(j+.5)*d/n
              B(x,bottom-.08,p,Math.min(6,w-1),.16,.6,steel,2)
              B(x,bottom-.17,p,Math.min(5.7,w-1.3),.045,.26,x>10?gold:ice,4)
            }
          }
        }else if(kind==='bridge'){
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
          B(a*10.91,1.59,b*5,.109,1.82,6.28,ink,2)
          for(let i=0;i<3;i++){
            const y=1.34+i*.26
            B(a*10.823,y,b*5,.085,.058,5.63,[red,gold,teal][i],4)
            for(let j=0;j<5;j++)C(a*10.75,y,b*5-2.3+j*1.12,.088,.088,.084,8,bone,4,0,PI/2)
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
      put(13*s,0,6,4,4.8,'bridge',4);
      put(18*s,0,4,4,4.8,'bridge',4);
      for(const end of signs)for(let i=0;i<16;i++)
        put(s*18,end*(2.25+i*.5),4,.5,.3*(16-i),'step');
      // Battlements on the crossing have broken sight lines and jump gaps.
      for(const x of [3.3,12.3])put(x*s,s*1.71,3,.56,6.28,'merlon',4.8);
      pad('rocket',s*14.5,0,4.8);
      pad('sword',s*5.7,0);
      pad('shotgun',s*24,6.7);
      pad('gravity',s*11,-7.4);
      m.lights.push({x:5.5*s,z:5.7*s,y:3.8,r:8},{x:14*s,z:-4.4*s,y:4.95,r:8.7});
    }
    put(0,0,20,4,4.8,'bridge',4);
    // Cloister screens shield the side approaches to the altar and the forge.
    put(-4.5,20,5,1.2,5.4,'shrine');
    put(5.4,23.7,5,1.2,5.4,'shrine');
    put(-1,-21,1.2,4.8,4.2,'rack');
    put(8,-19.4,5.5,1.2,4.2,'rack');
    put(-29.7,1.5,5.4,1.4,3.4,'rack');
    put(29,-1.5,6,1.4,4.4,'shrine');
    pad('gravity',0,0,4.8);pad('rocket',0,0);
    pad('sword',0,22.5);pad('shotgun',3,-21);
    pad('sword',-16.5,17);pad('shotgun',16.5,16);
    pad('gravity',-13,-22.5);pad('sword',17.5,-16);
    pad('rocket',29.4,-10);pad('gravity',-30,10);
    for(const [x,z] of [[0,25],[5,-24],[-30,-3],[29,4],[-16.5,20],[16.5,22],[-18.5,-22],[17.5,-17]])
      m.lights.push({x,y:2.8,z,r:7.4});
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
    function hall(x,z,w,d,roof=0){
      rooms.push([x-w/2,x+w/2,z-d/2,z+d/2]);
      solid(x,z,w,d,0,'floor',-1);
      if(roof)solid(x,z,w,d,15,'canopy',roof);
    }
    hall(0,0,30,34);
    for(const side of S){
      hall(29*side,0,16,20,11.5);       // pump house or furnace
      hall(18*side,0,6,6,8.2);          // double-level access throat
      hall(33*side,14,4,8,3.6);
      hall(25*side,-14,4,8,3.6);
      hall(0,19*side,10,4,4.5);
      hall(0,26*side,34,10,6.4);        // loading bay
      solid(0,27.5*side,6,3,6.4,'shaft');
      gun('shotgun',0,23.5*side);
      light(0,23.5*side);
      for(const end of S){
        hall(19*side,24*end,4,5,3.9);
        hall(29*side,24*end,16,12,5.5); // spawn airlock
        light(30*side,23*end,3.65,10);
        gun('sword',11*side,28*end);
        // A short staggered baffle in each loading bay interrupts the crossfire.
        solid(10*side,23*end,2,4,6.4,'bulkhead');
      }
      for(const end of S){
        // Tuck the strut under the gantry, clear of the top riser and
        // its side faces. Ten half-metre treads leave a 2 m bottom landing.
        solid(11.6*side,9.25*end,3.5,1,3.35,'support');
        for(let n=0;n<10;n++)solid(11.6*side,end*(10.25+n*.5),3.8,.5,3.9-.39*n,'step');
      }
      solid(12*side,0,6,20,3.9,'bridge',3.35);
      solid(18*side,0,6,5,3.9,'bridge',3.35);
      gun('gravity',12*side,0);
      gun('rocket',19*side,0,3.9);
      gun('shotgun',11*side,5*side,3.9);
      gun('sword',9*side,-14*side);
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
    // The blast column and its four fins interrupt all diametral sight lines.
    solid(0,0,5.8,5.8,15,'reactor');
    for(const s of S){
      solid(s*3.36,0,.92,2,15,'rib');
      solid(0,s*3.36,2,.92,15,'rib');
      light(0,4.6*s,4,9);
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
      add(s*27,0,10,4,7,0,'gate')
    }
    for(const [a,b] of corners){
      const x=a*26,z=b*27
      map.spawns.push({x,y:0,z,yaw:-a*PI/2})
      pad('pistol',a*23,z)
      add(a*23,b*22,18,2,6,0,'gate')
      add(a*12,b*26,2,10,6,0,'gate')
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
        add(s*6,0,1.7,2.6,3.6,0,'pillar')
        add(0,s*15,11,2,6.7,0,'gate')
        pad('sword',0,s*19)
        pad('rocket',0,s*7)
        glow(0,s*8,1.6,10)
        launch(s*9,-s*5.5)
        for(const b of sides){
          add(s*15,b*14,5,7,7.5,0,'shrine')
          add(s*7,b*10,2,3,3.8,0,'pillar')
          add(s*19,b*7,7,1.5,3.4,0,'gate')
          pad('sword',s*18.8,b*13)
          map.hazards.push({type:'ice',x:s*2.9,z:b*8.8,y:0,r:2.72})
          glow(s*11,b*7)
        }
      }
      add(0,0,20,5,.6,3.6,'bridge')
      add(0,0,2.6,2.6,3.9,4.2,'obelisk')
    }else{
      for(const s of sides){
        // Opposing roof lanes with diagonally alternating access stairs.
        stairs(s*9,-s*20.7,false,s,4)
        add(s*9,0,4,26,.5,3.7,'roof')
        add(s*9,s*15,4,4,4.2,0,'stall')
        pad('rocket',s*9,s*9,4.2)
        pad('sword',s*9,-s*8,4.2)
        add(s*2.8,-s*9,1.4,12,4.5,0,'sign')
        add(s*16,-s*5,3,11,6.7,0,'gate')
        add(s*16,s*9,3,8,5.2,0,'gate')
        launch(s*5.2,s*9)
        pad('gravity',s*6,-s*16)
        pad('shotgun',s*5.4,0)
        glow(0,s*7,3,9)
        for(const b of sides){
          add(s*9,b*5,4,4,3.7,0,'stall')
          add(s*2.4,b*18,4,2,2.8,0,'stall')
          pad('shotgun',s*19,b*6)
          glow(s*12,b*5)
        }
      }
      add(0,0,14,3.5,.5,3.7,'roof')
      add(0,0,2,2,3.7,0,'sign')
      pad('gravity',0,0,4.2)
    }
    return map
    function draw(g){
      const B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g)
      const dark=night?'#241833':'#223154',wall=night?'#41304c':'#627b95',trim=night?'#ff3e82':'#94faff',glint=night?'#ffbf52':'#fdfaff',cap=night?'#155264':'#c2e8ff'
      for(const b of map.boxes){
        const {x,y,z,w,d,h,kind:k}=b,top=y+h/2
        if(k==='floor'){B(x,y,z,w,h,d,night?'#323049':'#899fb6',night?9:1);continue}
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
            for(const a of sides){
              B(x+a*(w/2+.041),1.46,z,.095,1.6,d*.85,dark)
              for(let i=0;i<7;i++){
                const dz=(i-3)*d/7
                B(x+a*(w/2+.15),2.54,z+dz,.32,.15,d/7,i%2?tint:cap,2,0,.13*a)
                B(x+a*(w/2+.11),1.1,z+dz,.11,.45+.35*sin(i*5),.14,i%3?glint:trim,4)
              }
              B(x+a*(w/2+.08),.75,z,.22,.12,d*.94,'#b47456',3)
              C(x+a*.31*w,2,z+d/2+.12,.16,.16,.55,8,glint,4)
            }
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
  function expedition(id){
    const {sin,cos,PI,abs,hypot}=Math
    const choir=id===6,canyon=id===7
    const map={name:['Sunken Choir','Switchback','Parallax'][id-6],extent:32,ceiling:16,
      boxes:[],pickups:[],spawns:[],lights:[],hazards:[],draw,traverse,animate}
    const add=(x,z,w,d,h,kind='wall',base=0)=>map.boxes.push({x,z,w,d,h,y:base+h/2,kind})
    const pad=(type,x,z,y=0)=>map.pickups.push({x,z,y,type})
    const lamp=(x,z,y=2.8,r=9)=>map.lights.push({x,z,y,r})
    const span=(x,z,w,d,y=4.8)=>add(x,z,w,d,.56,'bridge',y-.56)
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
    function traverse(p,pad,dt,events){
      if(p.zeroG)return
      const flash=travel=>events?.push({type:'jump',id:p.id,weapon:p.weapon,pad:true,travel,x:p.x,y:p.y,z:p.z})
      if(choir){
        // Continuous jets support a fighter who enters sideways mid-flight.
        const h=map.hazards.find(h=>p.y>=0&&p.y<6&&hypot(p.x-h.x,p.z-h.z)<h.r)
        if(!h)return
        if(p.ground)flash('stream')
        p.vy=Math.max(p.ground?4:1,p.vy,Math.min(11,p.vy+105*dt))
        p.ground=false;p.airTime=.15
        p.wallDelay=.14;p.jumpQueue=0
      }else if(canyon){
        if(!pad){p.boostPad=false;return}
        if(p.boostPad)return
        p.boostPad=true;p.vx=pad.dx*25;p.vz=pad.dz*25
        p.impulse=.53;p.slideTime=p.dash=0
        flash('boost')
      }else{
        if(p.gateLock){
          if(!map.hazards.some(h=>hypot(h.x-p.x,h.z-p.z)<h.r+.4))p.gateLock=false
          return
        }
        if(!pad)return
        const exit=map.hazards[pad.to]
        p.x=exit.x;p.z=exit.z;p.y=exit.y;p.gateLock=true
        p.grapple=false;p.drawTime=0
        flash('portal')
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
        add(s*13,0,2,2,14,'pillar')
        pad('shotgun',s*16,0)
        lamp(s*5,0,3,12)
        for(const b of sides){
          opening(s*16,b*28,0,-b)
          add(s*12.75,b*25,1.5,14,8,'screen')
          add(s*17.25,b*14,5.5,2,7,'screen')
          stairs(s*10,b*21,0,-b)
          add(s*7,b*14.5,1.5,2,14,'pillar')
          add(s*6.5,b*7,2,2,14,'pillar')
          pad('rocket',s*10,b*6,4.8)
          pad('sword',s*16,b*8)
          lamp(s*15,b*20)
          lamp(s*3,b*7,2.5,8)
          map.hazards.push({x:s*3.1,z:b*6.3,y:0,r:1.83,type:'stream'})
        }
      }
      pad('rocket',0,0)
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
        span(s*6.5,s*3.5,4,3)
        if(s===1)span(0,0,17,4)
        for(const a of sides)add(s*6.5+1.78*a,s*3.96,.31,.31,4.24,'timber')
        stairs(s*12,s*21,0,-s)
        pad('gravity',s*6.5,0,4.8)
        pad('sword',s*13,s*8,4.8)
        pad('rocket',s*6,s*18)
        pad('shotgun',s*27,s*7)
        pad('shotgun',s*11,-s*2)
        pad('gravity',s*2,s*3)
        lamp(s*11,0)
        lamp(s*23,-s*13)
        map.hazards.push({x:s*14,z:s*1.5,y:0,r:1.3,type:'boost',dx:-s,dz:0})
        map.hazards.push({x:s*26,z:s*18,y:0,r:1.48,type:'boost',dx:0,dz:-s})
        for(const b of sides){
          opening(s*28,b*27,-s,0)
          add(s*23,b*22,18,2,7,'mesa')
          pad('sword',s*9,b*27)
          lamp(s*14,b*25)
        }
      }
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
        wall(0,22,26,2,8)
        wall(16,25,3,14,10)
        wall(13,30,3,4,7)
        wall(26,26,12,12,13,'dish')
        wall(19,9,4,9,6)
        wall(-10,13,3,5,4)
        wall(8,5,2,4,3)
        deck(0,10,4,12)
        stairs(...xy(10,14),-a,-b)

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
      span(0,0,8,8)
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
  maps.push(metro(),fort(),works(),district(false),district(true),expedition(6),expedition(7),expedition(8));

  function build(g) {
    if(index>0)return maps[index].draw(g);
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
    maps,select,bell,build,
    get extent(){return maps[index].extent||18},get ceiling(){return maps[index].ceiling||10},
    get index(){return index},get boxes(){return maps[index].boxes},get spawns(){return maps[index].spawns},
    get pickups(){return maps[index].pickups},get lights(){return maps[index].lights},
    get hazards(){return maps[index].hazards}
  };
})();
