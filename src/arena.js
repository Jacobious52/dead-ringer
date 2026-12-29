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

  // Every layout has rotational symmetry and a clear run to the first pickup.
  // Stairs are half-metre treads so bot routing and player steps agree.
  function layout(name,describe){
    const map={name,boxes:boxes.filter(b=>b.h===10||b.y<0),spawns:spawns.map(p=>({...p})),
      pickups:pickups.slice(0,4).map(p=>({...p})),lights:[],hazards:[]};
    const block=(x,z,w,d,h,kind='tower')=>map.boxes.push({x,y:h/2,z,w,d,h,kind});
    const light=(x,y,z,r)=>map.lights.push({x,y,z,r});
    const item=(type,x,z,y=0)=>map.pickups.push({type,x,y,z});
    const hazard=(type,x,z,r,y=0)=>map.hazards.push({type,x,y,z,r});
    function stairs(x,z,dx,dz,w,count){
      for(let n=0;n<count;n++){
        const t=(n+.5)*.5;
        block(x+t*dx,z+t*dz,dx?.5:w,dz?.5:w,(count-n)*.3,'step');
      }
    }
    describe({block,stairs,item,hazard,light});
    maps.push(map);
  }

  layout('Rime Citadel',({block,stairs,item,hazard,light})=>{
    // The north and south staircases each reach a parapet above the spawn lane.
    for(const s of sides){
      block(0,15.6*s,6,4.8,3,'deck');
      for(const t of sides)stairs(3*t,15.6*s,t,0,4.8,10);
      block(0,s*8,2.7,3.8,2.46);
      block(4.1*s,0,1.8,4.4,1.33);
      block(15.4*s,0,5.2,2.25,2.72);
      item('gravity',0,15.5*s,3);
      item('rocket',14.5*s,-4*s);
      item('sword',-4.15*s,5.8*s);
      item('shotgun',4.15*s,5.8*s);
      hazard('ice',8.6*s,0,3.4);
      hazard('ice',0,4.24*s,1.75);
      light(8.6*s,.5,0,5);
      light(0,4.5,16*s,7);
    }
    for(const [a,b] of corners){
      block(9.6*a,7*b,3.25,2.8,3.78);
      light(a*15.9,3.7,b*8.1,8);
    }
  });

  layout('Cinder Vault',({block,stairs,item,hazard,light})=>{
    // L-shaped furnace walls break the diagonals. Cut across a vent at a cost.
    for(const [a,b] of corners){
      block(a*6.5,b*5.25,2.05,4.55,2.48);
      block(a*4,b*6.5,2.95,2.05,1.29);
    }
    for(const s of sides){
      block(15.9*s,0,4.2,6,3,'deck');
      block(0,15.8*s,6,4.4,1.8,'deck');
      for(const t of sides){
        stairs(15.9*s,3*t,0,t,4.2,10);
        stairs(3*t,15.8*s,t,0,4.4,6);
      }
      item('gravity',15.8*s,0,3);
      item('rocket',0,s*15.5,1.8);
      item('sword',s*11.5,-s*6);
      item('shotgun',3.7*s,2.75*s);
      hazard('lava',0,8.8*s,1.98);
      hazard('lava',8.8*s,0,1.98);
      light(0,.65,8.8*s,6.8);
      light(8.8*s,.65,0,6.8);
      light(16*s,4.8,0,7.2);
      light(0,4.4,16*s,7.2);
    }
    for(const [a,b] of corners)light(a*12.3,3.4,b*13.8,6.2);
  });

  layout('Skybreaker Relay',({block,stairs,item,hazard,light})=>{
    // Four launch pads serve as shortcuts onto the staggered satellite decks.
    for(const [a,b] of corners){
      block(8.6*a,6.45*b,4.6,4.9,3.6,'deck');
      stairs(10.9*a,6.45*b,a,0,4.9,12);
      hazard('jump',4.55*a,6.45*b,1.38);
      light(4.55*a,1.2,6.45*b,4.6);
      light(12*a,4.6,6.4*b,6.3);
      item(a===b?'rocket':'gravity',8.6*a,6.45*b,3.6);
    }
    for(const s of sides){
      block(0,12.65*s,3.1,5.3,2.15);
      block(11*s,0,6.3,1.64,1.25);
      block(4.18*s,0,1.85,2.22,3.35);
      item('shotgun',14*s,2.34*s);
      item('sword',0,5.14*s);
      light(4.2*s,3.3,0,5.4);
      light(0,3.7,13*s,6.7);
    }
  });

  // The larger levels have stacked routes. A bridge is solid both above and
  // below, while a canopy marks roofs that are accessible only by jetpack.
  function district(name,extent,spawnX,spawnZ,build){
    const map={name,extent,ceiling:14,boxes:[],pickups:[],spawns:[],lights:[],hazards:[]};
    const box=(x,z,w,d,top,kind='wall',bottom=0)=>
      map.boxes.push({x,z,w,d,y:(top+bottom)/2,h:top-bottom,kind});
    const lamp=(x,z,y=2.6,r=7)=>map.lights.push({x,z,y,r});
    const pad=(type,x,z,y=0)=>map.pickups.push({x,y,z,type});
    const stairs=(x,z,dx,dz,width,n)=>{
      for(let i=0;i<n;i++){
        const t=(i+.5)*.5;
        box(x+dx*t,z+dz*t,dx?.5:width,dz?.5:width,.3*(n-i),'step');
      }
    };
    box(0,0,2*extent,2*extent,0,'floor',-1);
    for(const s of sides){
      box((extent+.5)*s,0,1,2*extent+2,map.ceiling,'outside');
      box(0,(extent+.5)*s,2*extent,1,map.ceiling,'outside');
    }
    for(const [a,b] of corners){
      map.spawns.push({x:a*spawnX,y:0,z:b*spawnZ,yaw:Math.atan2(-a,-b)});
      pad('pistol',a*(spawnX-2.4),b*(spawnZ-2.4));
    }
    build({box,stairs,pad,lamp,map});
    maps.push(map);
  }

  district('Night Market',32,27,27,({box,stairs,pad,lamp})=>{
    // The fast, exposed route runs around an elevated rectangular monorail.
    // Food stalls, service alleys and a pair of covered arcades run below.
    for(const s of sides){
      box(0,s*11,28,4,4.2,'bridge',3.6);
      box(12*s,0,4,18,4.2,'bridge',3.6);
      pad('rocket',0,11*s,4.2);
      pad('gravity',12*s,0,4.2);
      lamp(0,11*s);
      lamp(12*s,0);

      // The arcade has four entrances. Kiosks at its ends break long
      // peripheral sightlines. A gap in its inner wall opens to the ring.
      box(25*s,0,14,25,5.2,'canopy',4.6);
      box(26*s,0,2,11,4.6,'stall');
      box(24.5*s,13*s,7,2,5.8,'stall');
      box(24.5*s,-13*s,7,2,5.8,'stall');
      pad('sword',29*s,0);
      lamp(29*s,0,3.2,10);
      box(0,26*s,12,3,4.8,'stall');
      box(0,19*s,6,2,2.7,'counter');
      pad('shotgun',0,22*s);
      lamp(0,22*s);
      box(5*s,0,2.5,6,2.5,'counter');
      pad('sword',0,5*s);
    }
    for(const [a,b] of corners){
      stairs(12*a,13*b,0,b,4,14);
      box(12*a,11*b,2,2,3.6,'pier');
      box(18*a,7*b,1,11,4.6,'stall');
      box(18*a,18*b,4,6,6.6,'stall');
      box(12*a,26*b,3,6,3.7,'stall');
      box(6*a,22*b,2,4,3.3,'stall');
      box(6*a,6*b,3.6,1.7,1.45,'counter');
      pad('shotgun',22*a,7*b);
      pad('gravity',7*a,26*b);
      lamp(21*a,19*b,2.7,9);
    }
  });

  district('Sunken Abbey',36,32,31,({box,stairs,pad,lamp,map})=>{
    // Two high cloisters run north-south. Their stone roofs form sniper
    // balconies, their crypts provide sheltered exits into the central nave.
    for(const s of sides){
      box(s*23,0,10,38,6,'bridge',5.2);
      box(s*28,0,1.5,26,5.2,'wall');
      box(s*18,0,1.3,6,5.2,'wall');
      box(s*23,0,2.5,5,5.2,'pier');
      box(s*31.5,0,7,4,7,'wall');
      pad('sword',s*20.5,0);
      lamp(s*20.5,0,3.8,10);
      // Side chapels have both a hidden through-route and a walkable roof.
      box(0,23*s,19,9,3.6,'bridge',3);
      box(0,27*s,7,1,3,'wall');
      box(0,19*s,5,1,3,'wall');
      box(0,32*s,4,8,6,'wall');
      pad('rocket',0,23*s,3.6);
      pad('shotgun',0,23*s);
      lamp(0,s*23,2.5,8);
      box(0,s*13,5,2,3.2,'altar');
      box(s*9,0,2,8,3.1,'altar');
      pad('gravity',s*13,0);
      map.hazards.push({x:0,z:s*8,y:0,type:'lava',r:2.25});
      lamp(0,s*8,1,8);
    }
    for(const [a,b] of corners){
      stairs(a*20,b*19,0,b,4,20);
      stairs(a*9.5,b*23,a,0,4,12);
      box(a*18,b*11,1.3,9,5.2,'wall');
      box(a*24,b*12,4.5,2.5,5.2,'pier');
      box(a*28,b*20,5,2,7,'wall');
      box(a*24,b*32,1,5,5,'wall');
      box(a*11,b*31,2,8,5.4,'wall');
      box(a*8,b*13,2.8,4,6.8,'pier');
      box(a*5,b*6,2.1,2.1,5.7,'pier');
      box(a*25,b*9,3,2,7.6,'parapet',6);
      pad('gravity',23*a,6*b,6);
      pad('shotgun',32*a,13*b);
      pad('sword',13*a,15*b);
      lamp(23*a,12*b,7.5,10);
    }
  });

  // The layout is the source of truth for all playable geometry. Relief on
  // walls stays inside the player's collision radius. Towers and roof trusses
  // are outside the playable volume, so they cannot obstruct a clear shot.
  function themed(g,map){
    const {sin,cos,PI}=Math;
    const B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g);
    const snow=index===1,forge=index===2,relay=index===3;
    const [base,wall,stone,trim,edge,sign,accent,floor]=[
      ['#18243d','#516681','#738cb3','#abbddc','#e7f5ff','#5ff3ff','#405dcf','#a4b9d9'],
      ['#1b151f','#493340','#583936','#a56a45','#ffc75d','#ff5722','#9a2b19','#614b46'],
      ['#122239','#253758','#3d5478','#79a5d2','#ffd454','#6dffb4','#ff4ba6','#62718b'],
      ['#10112c','#343451','#504367','#98a7ce','#fed779','#59fff5','#ff437b','#515872'],
      ['#223839','#947053','#bf9467','#d9b776','#fff6bb','#65f2bb','#1f866d','#967e67']
    ][index-1];
    const disk=(x,y,z,r,c,m=2,n=32)=>C(x,y,z,r,r,.016,n,c,m);
    const ring=(x,y,z,r,width,c,m=4,n=32)=>{
      const pt=(i,r)=>[x+r*sin(i*2*PI/n),y,z+r*cos(i*2*PI/n)];
      for(let i=0;i<n;i++)g.quad(pt(i,r),pt(i+1,r),pt(i+1,r-width),pt(i,r-width),c,m);
    };
    const diamond=(x,y,z,r,c,m=4)=>B(x,y,z,r,r,.018,c,m,0,PI/4);
    if(map.extent>18)districtMesh(g,map,{base,wall,stone,trim,edge,sign,accent,floor});
    else for(const {x,y,z,w,h,d,kind} of map.boxes){
      if(y<0){B(x,y,z,w,h,d,floor,relay?9:1);continue;}
      if(h===10){B(x,y,z,w,h,d,wall,relay?9:1);continue;}
      if(kind==='step'){
        B(x,y-.017,z,w,h-.034,d,stone,2);
        const across=w>d;
        B(x,h-.019,z,w-.018,.048,d-.018,snow?edge:trim,2);
        for(const a of sides){
          B(x+(across?a*(w*.5-.18):0),h+.012,z+(!across?a*(d*.5-.18):0),
            across?.09:.44,.013,across?.44:.09,sign,4);
        }
        continue;
      }
      const deck=kind==='deck';
      B(x,y-.111,z,w,h-.222,d,stone,relay?9:1);
      B(x,h-.111,z,w+.03,.222,d+.03,snow?edge:trim,2);
      B(x,h-.283,z,w+.042,.087,d+.042,base,2);
      B(x,.146,z,w+.076,.292,d+.076,base,2);
      B(x,.339,z,w+.054,.083,d+.054,trim,2);
      for(let i=0;i<4;i++){
        const span=i%2?d:w,face=(i%2?w:d)/2;
        g.group([x,0,z],i*PI/2,0,0,1,()=>{
          B(0,h-.284,face+.028,span-.32,.039,.021,sign,4);
          if(h<1.65){
            for(let j=-1;j<=1;j++)B(j*.19,h*.53,face+.034,.099,.39,.041,edge,2,0,.35);
            return;
          }
          for(const a of sides){
            B(a*(span/2-.151),h*.5,face+.014,.174,h-.49,.124,base,2);
            B(a*(span/2-.151),h*.53,face+.088,.046,h*.54,.027,trim,2);
          }
          if(snow){
            B(0,h*.53,face+.027,.62,h*.59,.082,accent,5);
            diamond(0,h*.55,face+.086,.37,edge);
            diamond(0,h*.55,face+.11,.19,base,2);
            for(let j=-1;j<=1;j++)C(j*.29,h-.343+.045*j,face+.089,.009,.084,.51-.093*j,5,'#a6f7ff',2);
          }else if(forge){
            B(0,h*.54,face+.033,span-.65,h-.96,.044,base,2);
            for(let j=-1;j<=1;j++)B(j*.231,h*.54,face+.069,.115,h-.99,.042,sign,7);
          }else{
            B(0,h*.53,face+.029,span-.62,h-.94,.075,base,2);
            for(let j=-1;j<=1;j++)B(0,h*.54+j*.23,face+.089,span-.95,.132,.03,j===1?sign:stone,4);
            if(deck){
              for(let a of sides)B(a*(span/2-.713),h*.53,face+.13,.185,1.45,.045,edge,2,0,.35*a);
            }
          }
        });
      }
    }

    // Pickup plinths are white-edged octagons. Only the larger disks below
    // change movement or health, with a different readable shape per effect.
    for(const {x,y,z} of map.pickups){
      disk(x,y+.012,z,.84,base,2,8);
      ring(x,y+.034,z,.785,.071,edge,4,8);
    }
    for(const {x,y,z,r,type} of map.hazards){
      if(type==='ice'){
        disk(x,y+.012,z,r,'#71d8fa',8);
        ring(x,y+.031,z,r,.082,'#b4edff',4);
        for(let j=0;j<6;j++)g.group([x,y+.041,z],j*PI/3,0,0,r,()=>{
          L([0,0,.08],[0,0,.68],.029,.012,'#d9ffff',4);
          for(const a of sides)L([0,0,.39],[.161*a,0,.56],.028,.012,'#d9ffff',4);
        });
      }else if(type==='lava'){
        disk(x,y+.012,z,r,sign,7);
        ring(x,y+.029,z,r,.11,base,2);
        ring(x,y+.035,z,r-.12,.048,edge);
        for(let i=0;i<24;i++){
          const a=i*PI/12;
          B(x+(r-.05)*sin(a),y+.064,z+(r-.05)*cos(a),.161,.069,.153,edge,4,a);
        }
      }else{
        disk(x,y+.014,z,r,base,2,12);
        ring(x,y+.033,z,r,.138,sign,4,12);
        ring(x,y+.033,z,r-.23,.048,trim,2,12);
        for(let j=-1;j<=1;j++){
          const s=Math.sign(x),u=x+.4*j*s;
          for(const a of sides)L([u-.22*s,y+.048,z+.55*a],[u+.084*s,y+.048,z],.137,.032,sign,10);
        }
      }
    }
    // The bell has the same clapper and rim envelope in all arenas.
    disk(0,.012,0,2.26,base,2);
    for(const r of [2.22,1.98,1.38,.62])ring(0,.029,0,r,r>2?.11:.044,r>2?trim:sign);
    for(let i=0;i<12;i++)B(sin(i*PI/6)*1.68,.034,cos(i*PI/6)*1.68,.076,.023,.266,edge,4,i*PI/6);
    const lathe=[
      [2.165,.13],[2.32,.3,base],[2.64,.28,sign,4],[2.70,.12,trim],[2.84,.12,base],
      [2.84,2.34],[3.07,2.34,base],[3.18,2.24,edge],[3.4,2.02,trim],[3.55,1.85,sign,4],
      [4.25,1.68,stone],[5,1.55,stone],[5.87,1.49,stone],[5.98,1.55,edge],
      [6.28,1.55,base],[6.37,1.55,sign,4],[6.61,1.48,trim],[7.05,.96,stone],
      [7.18,.61,base],[7.45,.47,edge]
    ];
    for(let i=1;i<lathe.length;i++){
      const [a,r]=lathe[i-1],[b,w,c,m=2]=lathe[i];
      if(a!==b)C(0,(a+b)/2,0,r,w,b-a,24,c,m);
    }
    for(let i=0;i<12;i++)g.group([0,0,0],i*PI/6,0,0,1,()=>{
      B(0,4.74,1.632,.09,2.08,.108,base,2,0,0,-.124);
      diamond(0,4.72,1.746,.519,trim,2);
      diamond(0,4.72,1.776,.343,sign,4);
      diamond(0,4.72,1.801,.178,base,2);
      if(relay)B(0,6.11,1.578,.45,.13,.088,accent,4);
    });
    if(map.extent>18){
      // Suspend the common target above an unobstructed circular plaza.
      for(const [a,b] of corners)L([.38*a,7.34,.38*b],[15*a,14.42,15*b],.18,.18,trim,2);
      B(0,14.43,0,2.86*map.extent,.51,.64,base,2,Math.PI*.25);
      B(0,14.43,0,2.86*map.extent,.51,.64,base,2,-Math.PI*.25);
      return;
    }
    C(0,8.83,0,.282,.241,2.79,10,base,2);
    for(const a of sides){
      L([a*.4,7.42,0],[a*1.6,10.28,0],.152,.182,trim,2);
      L([0,7.52,a*.4],[0,10.31,a*1.6],.15,.16,trim,2);
    }
    B(0,10.27,0,36.8,.28,.51,base,2);
    B(0,10.55,0,.52,.25,36.8,base,2);
    C(0,10.56,0,2.28,1.87,.61,12,stone,2);
    C(0,10.24,0,2.21,2.21,.088,12,sign,4);

    for(let side=0;side<4;side++)g.group([0,0,0],side*PI/2,0,0,1,()=>{
      // Flatten wall relief to 16 cm for a clean wall run. Skyline details
      // beyond the wall keep their full depth.
      const facade=fn=>g.group([0,0,12.06],0,0,0,[1,1,.33],fn);
      B(0,9.77,17.963,35.6,.45,.162,base,2);
      B(0,9.465,17.949,35.35,.078,.14,trim,2);
      const color=side%2?accent:sign;
      for(const x of [-15,-9,-3,3,9,15]){
        B(x,4.74,17.968,.64,9.23,.144,base,2);
        B(x,4.89,17.877,.205,8.21,.064,trim,2);
      }
      if(snow){
        for(let j=-8;j<=8;j++){
          B(j*2.07,10.44,18.54,1.11,.96,1.04,stone,1);
          B(j*2.07,10.97,18.54,1.17,.144,1.15,edge,2);
        }
        for(const x of [-12,-6,0,6,12])facade(()=>{
          B(x,5.63,17.947,2.44,6.02,.153,base,1);
          for(const a of sides){
            B(x+a*.674,5.46,17.847,.665,4.09,.044,'#7bdaff',4);
            L([x+a*1.3,7.68,17.792],[x,9.19,17.792],.231,.092,trim,2);
          }
          diamond(x,8.114,17.856,.476,edge);
          for(const h of [4.1,5.85])B(x,h,17.762,2.09,.129,.086,stone,2);
          if(x%12===0){
            B(x,6.09,17.715,1.55,4.45,.039,color,5);
            diamond(x,6.21,17.666,.81,edge);
            diamond(x,6.21,17.637,.54,accent);
          }
        });
        for(const x of [-14,7]){
          const h=side%2?15:13;
          C(x,h*.5,23.4,3.41,2.93,h,8,stone,1);
          C(x,h+.245,23.4,3.2,3.35,.58,8,edge,2);
          C(x,h+3.53,23.4,3.5,.18,6.1,8,accent,2);
          C(x,h+6.8,23.4,.336,.01,.769,8,edge,2);
        }
        for(let j=0;j<7;j++){
          const x=(j-3)*8.72,h=13+6*Math.cos(j*4+side),z=33+1.8*(j%3);
          C(x,h*.5,z,7.2,.04,h,6,'#607bbb',1);
          C(x,h*.84,z,2.49,.044,h*.338,6,edge,2);
        }
      }else if(forge){
        for(const x of [-12,-6,0,6,12]){
          facade(()=>{
            B(x,4.69,17.932,4.63,7.85,.153,base,2);
            for(let j=-2;j<=2;j++){
              B(x+j*.76,4.8,17.839,.431,7.1-Math.abs(j)*.73,.065,sign,7);
            }
            for(const h of [2.23,5.15,7.65])B(x,h,17.773,4.69,.263,.088,trim,2);
            for(const a of sides)L([x+2.36*a,8.49,17.687],[x,6.16,17.687],.323,.106,stone,2);
            diamond(x,6.2,17.611,.831,base,2);
            diamond(x,6.2,17.581,.53,edge);
          });
          C(x,12.14,18.96,1.47,.76,4.36,8,stone,1);
          C(x,14.32,18.96,1.03,.93,.265,8,edge,4);
        }
        for(const x of [-9,0,9]){
          L([x,10.01,17.81],[x,14.63,9.45],.51,.47,base,2);
          L([x,14.63,9.45],[x,16.58,.00],.49,.45,stone,2);
        }
      }else{
        for(const x of [-12,-6,0,6,12]){
          facade(()=>{
            B(x,5.76,17.915,5.12,5.76,.198,base,2);
            for(let j=0;j<7;j++)B(x,3.95+j*.648,17.772,4.51,.455,.111,j===4?color:stone,j===4?4:2);
            if(x===0){
              B(x,6.1,17.642,4.16,4.16,.08,wall,2);
              for(let j=0;j<3;j++)for(const a of sides)
                L([x+a*1.65,4.51+j*1.1,17.569],[x,5.38+j*1.1,17.569],.249,.041,sign,4);
            }
          });
          const y=13+2.5*Math.cos((x+side)*4.567);
          B(x,y*.5,23.3,4.72,y,4.11,wall,9);
          B(x,y+.17,23.3,4.8,.35,4.26,trim,2);
          for(let j=0;j<4;j++)B(x,y-.42-j*.83,21.18,3.98,.29,.154,j%2?color:sign,4);
          if(x%12===0){
            C(x,y+2.6,23.3,.14,.08,4.91,8,base,2);
            C(x,y+5.08,23.3,.19,.12,.294,8,accent,4);
          }
        }
        for(const x of [-14,4]){
          const y=17+(side%2)*4.4;
          B(x,y*.5,31.2,8.32,y,7.11,stone,9);
          for(let j=0;j<9;j++)B(x,y-.67-j*1.26,27.59,7.52,.49,.162,j%3?base:color,4);
        }
      }
    });
  }

  function districtMesh(g,map,palette){
    const {base,wall,stone,trim,edge,sign,accent,floor}=palette;
    const {PI,sin,cos}=Math, B=g.box.bind(g), C=g.cyl.bind(g), L=g.bar.bind(g);
    const market=map.name==='Night Market', E=map.extent;
    const tile=market?9:1;
    for(const {x,y,z,w,d,h,kind} of map.boxes){
      const top=y+h/2,foot=y-h/2;
      if(kind==='step'){
        B(x,y-.007,z,w,h-.014,d,stone,tile);
        const across=w>d;
        B(x,top-.006,z,w,.018,d,trim,2);
        for(const a of sides)B(x+(across?a*(w/2-.27):0),top+.024,z+(across?0:a*(d/2-.27)),across?.15:.4,.016,across?.4:.15,sign,4);
        continue;
      }
      if(kind==='floor'||kind==='outside'){
        B(x,y,z,w,h,d,kind==='floor'?floor:wall,tile);
        continue;
      }
      if(kind==='bridge'||kind==='canopy'){
        B(x,y-.06,z,w,h-.12,d,base,tile);
        B(x,top-.07,z,w+.088,.14,d+.088,trim,2);
        B(x,foot+.12,z,w+.05,.073,d+.05,sign,4);
        // Roof and tunnel share a lit path on their respective surfaces.
        const long=w>d;
        for(const a of sides){
          const px=x+(long?0:a*(w/2-.3)),pz=z+(long?a*(d/2-.3):0);
          B(px,top+.015,pz,long?w-.9:.1,.022,long?.1:d-.9,edge,4);
          B(px,foot-.047,pz,long?w-.3:.15,.08,long?.15:d-.3,market?accent:sign,4);
        }
        continue;
      }
      const color=x*z<0?sign:market?accent:edge;
      // Let the cap supply the only top surface, including at long view distances.
      B(x,y-.155,z,w,h-.31,d,kind==='pier'?stone:wall,tile);
      B(x,foot+.18,z,w+.1,.36,d+.1,base,2);
      B(x,top-.16,z,w+.135,.32,d+.135,stone,2);
      B(x,top-.37,z,w+.158,.09,d+.158,market?color:trim,market?4:2);
      for(let i=0;i<4;i++){
        const span=i%2?d:w, face=(i%2?w:d)/2;
        g.group([x,foot,z],i*PI/2,0,0,1,()=>{
          if(market&&kind==='stall'&&span>2.8){
            // Roller shutters with striped awnings and square shop emblems.
            const height=Math.min(2.9,h-1.4);
            B(0,.4+height/2,face+.022,span-.62,height,.063,base,9);
            for(let j=1;j<8;j++)B(0,.4+j*height/8,face+.066,span-.69,.072,.044,wall,2);
            for(let j=-3;j<=3;j++)B((span-.42)*j/7,h-.77,face+.05,(span-.42)/7,.55,.166,j%2?color:edge,4);
            B(0,1.58,face+.097,1.1,1.1,.056,color,4,0,PI/4);
            B(0,1.58,face+.137,.65,.65,.04,base,2,0,PI/4);
            B(0,1.58,face+.169,.22,.22,.036,edge,4);
          }else if(!market&&h>3){
            // Fluted shafts and gilded pennants recessed into the stone.
            for(const a of sides)B(a*(span/2-.2),h/2,face+.018,.22,h-.87,.11,stone,1);
            if(span>1.7){
              B(0,h*.56,face+.04,1.1,h*.55,.11,accent,5);
              B(0,h*.61,face+.107,.58,.58,.07,edge,4,0,PI/4);
              B(0,h*.61,face+.156,.32,.32,.059,base,2,0,PI/4);
              B(0,h*.36,face+.11,.075,h*.22,.05,trim,2);
            }
          }else{
            for(const a of sides)B(a*(span/2-.15),h/2,face+.037,.096,h-.79,.077,trim,2);
          }
        });
      }
    }
    for(let k=0;k<4;k++)g.group([0,0,0],k*PI/2,0,0,1,()=>{
      const neon=k%2?sign:market?accent:edge;
      B(0,13.8,E-.02,2*E-.3,.38,.1,base,2);
      B(0,13.42,E-.04,2*E-.5,.125,.1,neon,4);
      for(let j=-3;j<=3;j++){
        const x=j*E/3.6;
        B(x,6.65,E-.06,.62,13.3,.12,base,2);
        B(x,6.55,E-.135,.134,12.8,.065,trim,2);
        if(market){
          // Asymmetrical windows and roof antennae above the monorail.
          const h=19+6*cos(1.78*j+k*4.5);
          B(x,h/2,E+6,7.8,h,6,wall,9);
          for(let r=0;r<5;r++)B(x,h-1-r*1.3,E+2.92,7,.54,.18,r===1?neon:base,4);
          C(x,h+1.5,E+6,.16,.05,3,6,trim,2);
          C(x,h+3,E+6,.22,.22,.3,6,accent,4);
          for(let r=0;r<4;r++)B(x+2.1,5.6+r*1.62,E-.05,2.6,.63,.1,r===2?neon:stone,4);
        }else{
          C(x,8.3,E+4.1,3.3,2.82,16.6,10,stone,1);
          C(x,16.62,E+4.1,3.08,3.54,.65,10,trim,2);
          C(x,19.5,E+4.1,3.44,.07,5.3,10,accent,2);
          C(x,22.22,E+4.1,.28,.02,1.2,8,edge,4);
          for(const a of sides)L([x+a*3.28,8.56,E-.073],[x,12.06,E-.073],.43,.17,stone,1);
          B(x,8.39,E-.15,1.32,3.4,.042,accent,5);
          B(x,8.82,E-.182,.82,.82,.048,edge,4,0,PI/4);
        }
      }
    });
    if(market){
      // String lights repeat above the shops, well clear of both decks.
      for(const s of sides)for(const t of sides){
        const pt=i=>[s*(3+1.8*i),11.7-1.85*sin(i*PI/16),t*18];
        for(let i=0;i<16;i++){
          L(pt(i),pt(i+1),.05,.05,base,2);
          const [x,y,z]=pt(i);
          C(x,y-.39,z,.26,.28,.64,8,i%3?accent:edge,4);
          C(x,y-.74,z,.22,.22,.085,8,base,2);
        }
      }
    }else{
      // Rings of gold inset into the abbey floor guide players out of the nave.
      for(let i=0;i<48;i++){
        const a=i*PI/24;
        B(4.85*sin(a),.013,4.85*cos(a),.5,.021,.1,i%3?trim:edge,2,a);
      }
    }
  }

  function build(g) {
    if(index>0)return themed(g,maps[index]);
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
