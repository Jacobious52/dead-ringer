// Last Bell's three stages are shared by the room and the browser. The
// renderer dresses the same solids, intake hatches, lifts and weapon pads.
function createHordeMaps(castBell){
  const sides=[-1,1];
  function stage(name,extent,theme,track,line,preview){
    const map={name,extent,theme,track,preview,ceiling:10,metal:true,boxes:[],pickups:[],gates:[],lights:[],
      hazards:[],cover:[],spawns:[-.75,.75,-2.25,2.25].map(x=>({x,y:0,z:line,yaw:Math.atan2(-x,-line),pitch:0})),
      draw:g=>HordeArt.draw(g,map,castBell),animate:(g,t)=>HordeArt.animate(g,map,t)};
    map.exit={x:0,y:0,z:extent-1.85,w:3,d:1.85};
    function block(kind,x,z,w,d,h,base=0){
      const b={kind,x,y:base+h/2,z,w,h,d};
      map.boxes.push(b);
      return b;
    }
    function column(kind,x,z,r,h){
      block(kind,x,z,r*2,r*2,h).r=r;
    }
    // The foot and top edges connect to the half-metre navigation grid.
    function stair(x,z,dx,dz,n,width){
      for(let i=0;i<n;i++){
        const at=(i+.5)*.5;
        block('step',x+at*dx,z+at*dz,dx?.5:width,dz?.5:width,(i+1)*.3);
      }
    }
    function pad(weapon,x,z,y=0){
      const [type,mod='']=weapon.split(':');
      map.pickups.push({type,mod,x,y,z});
    }
    const gate=(x,z,y=0,open=1)=>map.gates.push({x,y,z,open});
    const light=(x,z,y,r)=>map.lights.push({x,y,z,r});
    const cover=(kind,x,z,turn=0,width,height)=>map.cover.push([kind,x,z,turn,width,height]);
    block('floor',0,0,extent*2,extent*2,1,-1);
    for(const s of sides){
      block('edge',s*(extent+.5),0,1,extent*2+2,map.ceiling);
      block('edge',0,s*(extent+.5),extent*2,1,map.ceiling);
    }
    return {map,block,column,stair,pad,gate,light,cover};
  }
  function freight(){
    // The tracks are a straight, shared firing lane. Twin container roofs
    // let the squad cross the column from above or drop into an outer loop.
    const {map,block,stair,pad,gate,light,cover}=stage('Freight Lock',16,1,19,-10.5,
      {x:-6.05,y:4.7,z:-7.55,yaw:.69,pitch:-.13});
    map.machine={kind:'crusher',x:0,y:0,z:0,w:2.15,d:2.15};
    gate(0,9.25);
    for(const s of sides){
      block('cargo',s*5.5,0,3.5,7,2.4);
      gate(s*11,1.5);
      gate(s*5.5,1.95,2.4,2);
      gate(s*5.3,-13,0,3);
      for(const t of sides){
        stair(s*5.5,t*7.5,0,-t,8,3);
        block('stack',s*10,t*10.7,6,3,4.8);
        cover('barrel',s*8.2,t*3.45);
        cover('crate',s*13.6,t*6.5);
        light(s*7.3,t*7.8,3.1,6.5);
      }
      gate(s*13.4,13.8,0,2);
      light(s*2.75,0,2.3,6);
    }
    pad('smg',-4.6,-9.8);pad('axe',4.6,-9.8);
    pad('shotgun:frost',-5.5,-1.6,2.4);pad('rifle',5.5,-1.6,2.4);
    pad('rocket:mine',-11.5,-4.4);pad('storm',11.5,-4.4);
    pad('sword',-11.5,6);pad('pistol:arc',11.5,6);
    pad('minigun',-4.4,10.5);pad('shotgun:dragon',4.4,10.5);
    pad('pistol:rime',-2,-14.3);pad('shotgun:knell',2,-14.3);
    return map;
  }
  function works(){
    // Four pressure vessels divide the hall into a figure eight. Chase
    // routes go under the galleries. A vent jumps straight onto either one.
    const {map,block,column,stair,pad,gate,light,cover}=stage('Pressure Works',17,15,3,-11.8,
      {x:-11.8,y:5.75,z:-2.85,yaw:1.34,pitch:-.26});
    map.machine={kind:'steam',x:0,y:0,z:0,w:2.35,d:3.1};
    gate(0,11.6);
    for(const s of sides){
      block('gallery',s*10.5,0,3.5,16,.27,3.03);
      map.hazards.push({type:'jump',x:s*6.8,y:0,z:0,r:1.08});
      gate(s*14.4,0);
      gate(s*10.5,2*s,3.3,2);
      for(const t of sides){
        column('boiler',s*5.5,t*5.6,2.22,10);
        stair(s*10.5,t*13.5,0,-t,11,3.5);
        for(const x of [9,12])column('strut',s*x,t*6.4,.18,3.03);
        block('pump',s*15.5,t*8.5,3,3.8,2.7);
        gate(s*6.4,t*11.45,0,t===1?1:3);
        cover('barrel',s*3.48,t*3.1);
        cover('box',s*13.95,t*12.7);
        light(s*3.3,t*5.2,2,6.8);
        light(s*12.8,t*6,3.3,6);
      }
      light(s*1.6,0,1,4);
    }
    pad('shotgun:dragon',-3.7,-10.3);pad('hammer',3.7,-10.3);
    pad('tar',-2.2,-6.55);pad('minigun',10.5,-3.7,3.3);
    pad('rifle',-10.5,3.7,3.3);pad('gravity:void',3.7,10.5);
    pad('sword:quake',-13.8,-4.7);pad('rocket',13.8,4.7);
    pad('staff',-3.7,10.5);pad('elephant',2.2,6.55);
    pad('pistol:rime',-2,-15.3);pad('shotgun:knell',2,-15.3);
    return map;
  }
  function belfry(){
    // The boss descends from the north dais. Leave the nave open for
    // jumping the toll. Each side chapel has two exits and a breakable
    // shortcut to the central court. The bell hangs from the east/west ribs.
    const {map,block,column,stair,pad,gate,light,cover}=stage('Crown Belfry',18,7,0,-12.4,
      {x:4.3,y:3.2,z:-13.1,yaw:-.32,pitch:.075});
    map.bell=true;map.metal=false;delete map.exit;
    block('dais',0,15.5,15,5,1.8);
    map.podium={x:0,y:1.8,z:14.2};
    stair(0,10,0,1,6,15);
    gate(-5.6,15.4,1.8);
    for(const s of sides){
      stair(s*10.5,15.5,-s,0,6,4);
      // Each portal is framed by load-bearing piers on the same plane.
      for(const t of sides){
        block('pier',s*10,t*3.8,1.65,4.6,10);
        column('pillar',s*6.8,t*9.4,1,10);
        block('pew',s*5.85,t*5.4,3.7,1.25,1.13);
        block('altar',s*16.25,t*9.5,3.5,4,2.4);
        gate(s*13.4,t*13,0,t===1?1:2);
        light(s*7.85,t*8.3,2.4,7);
        cover('barrel',s*8.1,t*3.1);
        cover('crate',s*15.9,t*5.4);
      }
      block('lintel',s*10,0,1.65,3,7.2,2.8);
      cover('door',s*10,0,1,3,2.8);
      gate(s*6.5,0);
      gate(s*15,0,0,3);
      light(s*15,0,2.9,7);
      light(s*2,0,3.7,5.8);
    }
    pad('minigun',-4.2,-11.9);pad('hammer',4.2,-11.9);
    pad('rocket:vortex',0,15.4,1.8);pad('staff',4.8,15,1.8);
    pad('axe',-13.6,3.45);pad('elephant',13.6,-3.45);
    pad('pistol:arc',-8.45,-13);pad('shotgun:frost',8.45,-13);
    pad('rifle',-3.1,7.4);pad('storm',3.1,7.4);
    pad('pistol:rime',-2.1,-16.3);pad('shotgun:knell',2.1,-16.3);
    return map;
  }
  return {freight:freight(),works:works(),belfry:belfry()};
}
