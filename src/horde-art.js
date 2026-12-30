// Architecture for Last Bell. Static shapes are built once. The hatches,
// lifts and train of sparks are animated separately from the collision mesh.
const HordeArt=(()=>{
 const {PI,sin,cos}=Math,tau=PI*2,sides=[-1,1]
 const iron='#253342',black='#131e2b',rim='#8399a3',brass='#d6923d',lemon='#ffbd37',
       light='#fff0be',mint='#6ef9e0',aqua='#78dbff',fire='#ff7521',stone='#787883'
 function floorRing(g,x,y,z,r,w,c,m=2,n=36){
   const pt=(i,q)=>[x+sin(i*tau/n)*q,y,z+cos(i*tau/n)*q]
   for(let i=0;i<n;i++)g.quad(pt(i,r),pt(i+1,r),pt(i+1,r-w),pt(i,r-w),c,m)
 }
 // Panels on the four sides are authored facing inward at +Z.
 function walls(g,map,paint){
   for(let j=0;j<4;j++)g.group([0,0,0],j*PI/2,0,0,1,()=>{
     g.group([0,0,map.extent],0,0,0,1,()=>paint(j))
   })
 }
 function numeral(g,x,y,z,n,size,c){
   g.group([x,y,z],0,0,0,size,()=>{
     const strokes=[[0,.9,1,.16],[.43,.45,.16,.85],[.43,-.45,.16,.85],[0,-.9,1,.16],
       [-.43,-.45,.16,.85],[-.43,.45,.16,.85],[0,0,1,.16]]
     for(const [a,k] of [[-.68,0],[.68,n]])for(const i of ['012345','12','01643','01623'][k]){
       const [u,v,w,h]=strokes[i]
       g.box(a+u,v,0,w,h,.03,c,4)
     }
   })
 }
 function hatch(g,b,seal){
   const B=g.box.bind(g)
   g.group([b.x,b.y,b.z],0,0,0,1,()=>{
     if(seal){
       g.cyl(0,.012,0,1.31,1.3,.044,8,black,2)
       floorRing(g,0,.041,0,1.27,.09,brass,2,8)
       floorRing(g,0,.043,0,1.06,.035,'#e64836',4,8)
       for(let i=0;i<8;i++)B(sin(PI*i/4)*.92,.052,cos(PI*i/4)*.92,.11,.02,.2,brass,2,i*PI/4)
     }else{
       B(0,.014,0,2.25,.04,2.25,black,2)
       for(const s of sides){
         B(1.05*s,.038,0,.13,.055,2.18,rim,2)
         B(0,.037,s*1.05,1.96,.048,.14,rim,2)
         B(s*1.05,.076,0,.065,.02,1.24,'#954238',2)
       }
       for(let i=-3;i<=3;i++)B(0,.045,i*.275,1.85,.046,.14,iron,2)
     }
     // Three parallel cuts identify an enemy entrance from a distance.
     for(let i=-1;i<=1;i++)B(i*.31,.083,0,.12,.019,1.08,'#7e302e',2,.37)
   })
 }
 function draw(g,map,castBell){
   const B=g.box.bind(g)
   const yard=map.machine?.kind==='crusher'
   for(const b of map.boxes){
     const {x,y,z,w,h,d,kind}=b
     if(kind==='floor')B(x,y,z,w,h,d,map.bell?'#787786':yard?'#657585':'#475968',9)
     if(kind==='step'){
       const edge=map.bell?brass:yard?lemon:mint
       B(x,y,z,w,h,d,map.bell?'#6c6773':iron,map.bell?1:2)
       B(x,h-.035,z,w+.012,.07,d+.012,map.bell?'#bc975f':rim,2)
       if(w>d)for(const s of sides)B(x+s*(w/2-.16),h+.01,z,.18,.025,d-.1,edge,4)
       else B(x,h+.01,z,d>.5?.078:w,.025,d-.12,brass,2)
     }
   }
   for(const b of map.gates)hatch(g,b,map.bell)
   if(yard)freight(g,map)
   else if(map.bell){belfry(g,map);castBell(g)}
   else works(g,map)
 }
 function animate(g,map,t){
   if(map.machine?.kind==='crusher')dockMotion(g,t)
   else if(map.bell)sparks(g,t)
   else turbine(g,map,t)
 }
 // Wet rail apron, ribbed freight boxes and a bridge crane carrying the press.
 function freight(g,map){
   const B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g)
   const crane='#f59d2c',blue='#227698',red='#b64c35',white='#dfdac4'
   for(const b of map.boxes)if(b.kind==='cargo'||b.kind==='stack'){
     const long=b.d>b.w,w=Math.min(b.w,b.d),d=Math.max(b.w,b.d)
     for(let k=0;k<b.h/2.4;k++)g.group([b.x,k*2.4,b.z],long?0:PI/2,0,0,1,()=>{
       const paint=long?(b.x<0?blue:red):k?(b.x*b.z<0?'#28657a':'#ac4736'):b.z>0?'#c48429':'#40566a'
       B(0,1.2,0,w-.075,2.39,d-.08,paint,2)
       for(const s of sides){
         for(const y of [.105,2.29])B(0,y,0,w,.16,d,iron,2)
         for(let i=-6;i<=6;i++)B(s*(w/2-.032),1.2,i*(d-.8)/12,.088,2.05,.17,paint,2)
         for(const a of sides){
           B(s*(w/2-.085),1.2,a*(d/2-.08),.18,2.4,.19,iron,2)
           B(a*w*.232,1.18,s*(d/2-.028),w*.435,1.93,.062,paint,2)
           for(const u of [.12,.35])B(a*w*u,1.22,s*(d/2+.02),.054,2.12,.05,rim,2)
           B(a*w*.225,.89,s*(d/2+.051),.45,.06,.048,white,2)
         }
         B((w/2+.023)*s,1.44,-1.94,.025,.43,.67,white)
         B((w/2+.04)*s,1.47,-1.94,.018,.05,.54,black)
         B(0,2.403,s*(d/2-.18),w-.14,.015,.11,crane)
       }
     })
   }
   // Rail beds run uninterrupted through the striped drop zone.
   for(const s of sides){
     B(s*2.71,.006,0,.33,.025,31.9,black,2)
     B(s*2.71,.024,0,.105,.028,31.96,rim,2)
     for(let j=-9;j<=9;j++)B(s*3.14,.012,j*1.64,.081,.025,1,white)
     for(let j=-4;j<=4;j++){
       B(s*9.5,.008,j*3,.082,.021,1.9,white)
       B(s*14.68,.009,j*3,.082,.025,1.9,crane)
     }
     for(const a of sides)for(let i=0;i<3;i++)
       L([s*1.35,.022,a*(5.3+i*.55)],[s*.6,.022,a*(4.95+i*.55)],.125,.022,lemon)
     B(0,8.45,1.73*s,33.8,.93,.55,crane,2)
     B(0,7.98,1.73*s,33.8,.13,.68,iron,2)
     B(0,9.11,1.73*s,33.8,.2,.63,iron,2)
     for(let i=-8;i<=8;i++){
       B(i*1.9,8.48,1.73*s,.137,.95,.59,brass,2)
       if(i%2===0)B(i*1.9,7.87,1.73*s,.99,.09,.24,light,4)
     }
     for(let i=-16;i<=16;i+=2)B(i,9.64,2*s,.068,1.12,.06,iron,2)
     B(0,10.17,2*s,32.2,.078,.078,iron,2)
   }
   B(0,8.31,0,4.85,.64,4.6,iron,2)
   for(const s of sides){
     B(0,8.38,s*2.32,4.12,.56,.08,lemon,2)
     for(let i=-4;i<=4;i++)B(i*.437,8.38,2.39*s,.21,.62,.045,black,2,0,-.52)
   }
   // Waterline, terminal shutters and skyline of unloading cranes.
   walls(g,map,j=>{
     const end=j%2===0
     B(0,2.35,.5,32.12,4.7,1,'#465970',9)
     B(0,.4,-.019,32,.8,.085,iron,2)
     B(0,4.64,.35,32.05,.21,.98,rim,2)
     for(let x=-16;x<=16;x+=4){
       B(x,2.4,.042,.22,5,.31,black,2)
       B(x,3.92,-.12,.38,.43,.13,iron,2)
       B(x,3.9,-.2,.29,.25,.04,aqua,4)
     }
     for(const s of sides){
       B(s*3.24,3.65,.1,.48,7.3,.53,crane,2)
       for(let i=0;i<4;i++)B(s*3.24,.36+i*.56,-.18,.48,.25,.044,iron,2,0,.28)
     }
     B(0,2.48,.11,6,4.95,.42,'#2d3e53',2)
     for(let k=0;k<13;k++)B(0,.23+.37*k,-.115,5.94,.056,.06,iron,2)
     B(0,5.83,.03,6.2,1.9,.42,iron,2)
     B(0,4.96,-.225,4.8,.095,.11,lemon,4)
     if(end)for(const s of sides){
       B(s*2.18,5.86,-.221,1.21,1.56,.073,black,2)
       numeral(g,s*2.18,5.9,-.28,1,.42,light)
     }
     else for(const s of sides)B(.47*s,5.93,-.206,1.12,.18,.065,lemon,4,0,-s*.37)
     for(const s of sides){
       const x=11*s
       B(x,6.01,4,10,4,4.25,'#396480',2)
       B(x,7.97,4,10.45,.27,4.4,iron,2)
       for(let i=-4;i<=4;i++)B(x+i,6.45,1.84,.85,.88,.103,i===s*3?light:'#98b6cc',i===s*3?4:2)
     }
     if(!end){
       B(0,9.16,1.24,7.8,4.4,3,iron,2)
       for(let i=-3;i<=3;i++)B(i,10,-.28,.9,1.53,.11,i===1?light:aqua,4)
       B(0,11.37,.98,8.71,.25,4.2,crane,2)
     }
     const x=j%2?11:-11
     for(const s of sides){
       L([x+s*3,0,7],[x+s*.9,16,7],.83,.78,crane,2)
       L([x,19,7],[x+s*6,13,7],.09,.09,black,2)
       for(let i=1;i<=3;i++)L([x+s*(3-i*.55),i*3.8,7],[x-s*(2.45-i*.55),i*3.8+3.8,7],.18,.18,brass,2)
     }
     B(x,17.28,7,.61,4,.76,iron,2)
     B(x,19.35,7,.29,.28,.25,fire,4)
     B(x-2.8,13.35,7,18,1.1,1.4,crane,2)
     B(x+5,12.91,7,2.65,2.68,2.53,iron,2)
     B(x-2.8,14.04,7,18.25,.33,1.5,iron,2)
     for(const s of sides)C(x-9+s*.45,10.6,7,.042,.042,5.1,5,black,2)
     B(x-9,8.15,7,1.46,.34,.88,brass,2)
     for(let i=0;i<3;i++){
       const h=12+i*3.5
       C(4+i*2.5,h/2,18,.82,.62,h,10,'#587282',2)
       C(4+i*2.5,h-1,18,.74,.74,1.09,10,'#b54330',2)
     }
   })
 }
 function dockMotion(g,t){
   for(const s of sides){
     for(let i=0;i<5;i++)g.box(s*2.66,.053,s*((t*3+i*5)%25-12.5),.14,.015,.92,lemon,4)
     g.group([s*13,8.96,0],t*2.7,0,0,1,()=>{
       g.box(0,0,0,.3,.44,.3,iron,2)
       g.box(0,0,0,.34,.34,.42,lemon,4)
     })
   }
 }
 // Four pressure vessels flank the copper manifold. Vertical green telltales
 // echo the spring vents while red/orange pipes feed the scalding grates.
 function works(g,map){
   const B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g)
   const steel='#3c5960',copper='#a8552b',jade='#29817c'
   for(const b of map.boxes){
     const {x,y,z,w,d,h,r,kind}=b
     if(kind==='boiler'){
       C(x,5,z,r,r,10,18,steel,2)
       for(const a of [.25,2.99,3.48,6.9,9.2])C(x,a,z,r+.077,r+.077,.21,18,black,2)
       for(const a of [1.05,3.24,6.65,9.45])C(x,a,z,r+.04,r+.04,.14,18,a>2?fire:brass,a>2?4:2)
       C(x,5,z,r+.025,r+.025,2.87,18,copper,2)
       C(x,9.93,z,2.4,2.08,1.73,18,steel,2)
       for(let j=0;j<9;j++)g.group([x,0,z],j*tau/9,0,0,1,()=>{
         B(0,1.73,2.212,.58,1.65,.104,black,2)
         B(0,1.77,2.273,.235,1.19,.045,'#55d9bc',4)
         for(let i=0;i<3;i++)B(0,1.35+i*.27,2.314,.31,.048,.035,steel,2)
         C(0,5,2.203,.121,.121,2.99,7,iron,2)
         B(0,8.11,2.17,.157,2.13,.127,brass,2)
       })
     }
     if(kind==='strut')C(x,y,z,r,r,h,8,iron,2)
     if(kind==='gallery'){
       B(x,y,z,w,h,d,iron,2)
       for(const s of sides){
         B(x+s*1.69,3.22,0,.16,.28,16,brass,2)
         B(x+s*1.74,3.08,0,.09,.108,16,mint,4)
         for(let i=-3;i<=3;i++)B(x+s*1.34,3.31,i*2,.115,.024,1.65,lemon)
       }
       for(let i=-4;i<=4;i++)B(x,2.91,i*1.72,w-.06,.17,.23,steel,2)
     }
     if(kind==='pump'){
       B(x,y,z,w,h,d,jade,2)
       B(x,h-.095,z,w+.07,.19,d+.05,iron,2)
       for(let i=-3;i<=3;i++)B(x-Math.sign(x)*1.49,1.33,z+i*.4,.079,1.69,.178,black,2)
     }
   }
   for(const s of sides){
     for(const v of [-.25,.25]){
       B(s*(2.68+v),.018,0,.155,.033,33.9,copper,2)
       B(s*(2.68+v),.04,0,.038,.013,33.9,fire,4)
     }
     B(0,.012,s*2.15,33.9,.019,.2,iron,2)
     B(0,.027,s*2.15,33.9,.018,.052,brass,2)
     B(0,10.35,s*5.6,34.8,.64,1.18,iron,2)
     C(0,9.61,s*5.6,.38,.38,34,12,copper,2,0,PI/2)
     C(s*5.5,10.54,0,.5,.5,34,12,jade,2,PI/2)
     for(let i=-2;i<=2;i++)B(i*3.16,11.34,s*11,1.94,.18,12,'#ef955c',4)
   }
   C(0,8.21,0,1.14,.88,.81,12,iron,2)
   C(0,7.94,0,1.17,1.17,.16,12,fire,4)
   for(let i=0;i<4;i++)g.group([0,0,0],i*PI/2,0,0,1,()=>{
     C(0,8.35,8.96,.296,.296,16.27,10,copper,2,PI/2)
     for(let j=0;j<6;j++)C(0,8.35,2+j*2.6,.412,.412,.226,10,iron,2,PI/2)
   })
   for(const b of map.hazards){
     C(b.x,.017,0,1.23,1.17,.064,16,black,2)
     floorRing(g,b.x,.058,0,1.12,.115,mint,4,16)
     for(let i=-3;i<=3;i++)B(b.x,.055,.22*i,1.65-.1*Math.abs(i),.055,.11,rim,2)
   }
   walls(g,map,j=>{
     B(0,5.75,.55,34,11.5,1.1,'#334057',1)
     B(0,.42,0,34,.85,.18,steel,2)
     B(0,4.11,0,34,.31,.3,iron,2)
     B(0,11.08,0,34,.6,.88,iron,2)
     for(let i=-2;i<=2;i++){
       const x=i*6.8
       B(x,1.89,-.045,4.38,3.41,.12,black,2)
       B(x,1.8,-.128,3.96,2.79,.091,i%2?jade:fire,i%2?2:7)
       for(let k=-3;k<=3;k++)B(x+k*.54,1.85,-.207,.146,2.98,.17,iron,2)
       for(const s of sides){
         B(x+2.43*s,5.65,-.075,.55,11.3,.46,iron,2)
         B(x+2.38*s,2.07,-.329,.095,2.8,.067,i%2?mint:fire,4)
       }
       if(i!==0)for(let k=0;k<3;k++){
         C(x,6.1+.87*k,-.163,.31,.31,4.68,8,k===1?jade:copper,2,0,PI/2)
         for(const s of sides)C(x+1.27*s,6.1+.87*k,-.163,.389,.389,.18,8,iron,2,0,PI/2)
       }
       if(i){B(x,9.9,-.044,3.89,.64,.108,black,2);B(x,9.9,-.113,3.61,.33,.069,i%2?fire:mint,4)}
     }
     C(0,8.08,-.098,2.49,2.49,.28,24,iron,2,PI/2)
     C(0,8.08,-.266,2.18,2.18,.133,24,fire,7,PI/2)
     if(j%2===0)for(const s of sides){
       B(3.37*s,5.85,-.192,1.47,1.82,.17,iron,2)
       numeral(g,3.37*s,5.85,-.3,2,.51,mint)
     }
     for(const s of sides)L([s*16.8,7,.48],[s*15,11,-6],.54,.51,iron,2)
   })
   for(let i=-2;i<=2;i++){
     B(i*8,11.55,0,.68,.98,34,black,2)
     B(0,11.7,i*8,34,.65,.68,iron,2)
   }
 }
 function turbine(g,map,t){
   walls(g,map,j=>g.group([0,8.08,-.39],0,0,t*(j%2?1.32:-1.1),1,()=>{
     g.cyl(0,0,0,.51,.51,.39,10,iron,2,PI/2)
     for(let i=0;i<7;i++)g.group([0,0,0],0,0,i*tau/7,1,()=>{
       g.box(.19,1.18,0,.74,1.65,.11,'#30404b',2,.21,0,-.22)
       g.box(.22,1.95,-.032,.65,.093,.16,brass,2,0,-.22)
     })
   }))
   for(const b of map.hazards)for(let i=0;i<9;i++){
     const a=(i*.34+t*1.3)%1,x=b.x+.55*sin(i*3.4),z=.6*cos(i*3.4)
     g.box(x,.24+a*1.32,z,.032,.18+a*.13,.032,i%3?mint:light,4)
   }
 }
 // A broken vaulted nave, clerestory windows and a copper casting circle.
 function belfry(g,map){
   const B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g)
   const slate='#424759',gilt='#ebaf57',blue='#306797',red='#bf323b',ivory='#e1cfac'
   function arch(x,y,z,r,w,color){
     const v=i=>[x+r*cos(i*PI/14),y+r*sin(i*PI/14),z]
     for(let i=0;i<14;i++)L(v(i),v(i+1),w,w,i===6||i===7?gilt:color,2)
   }
   function banner(x,y,z,c){
     B(x,y+.2,z,2.58,.115,.19,brass,2)
     B(x,y-1.93,z,2,4.23,.087,c,5)
     for(const s of sides){
       B(x+.85*s,y-1.92,z-.061,.082,4.16,.04,gilt,2)
       L([x+.85*s,y-3.3,z-.1],[x,y-3.84,z-.1],.091,.069,gilt,2)
     }
     for(const [a,b,k] of [[.92,.103,gilt],[.72,.149,iron],[.39,.194,light]])
       B(x,y-1.55,z-b,a,a,.055,k,k===light?4:2,0,PI/4)
     B(x,y-.47,z-.08,.076,1,.045,gilt,2)
     B(x,y-2.61,z-.08,.076,1.22,.045,gilt,2)
   }
   for(const b of map.boxes){
     const {kind,x,y,z,h,w,d}=b
     if(kind==='pillar'){
       for(const [a,r,v,c] of [[5,.84,10,stone],[.48,.99,.96,slate],[.99,1,.18,gilt],[8.65,.91,.17,brass],[9.23,1,1,slate],[10,1.2,.56,stone]])
         C(x,a,z,r,r,v,10,c,c===stone?1:2)
       for(let k=0;k<8;k++)C(x+.82*sin(tau*k/8),4.81,z+.82*cos(tau*k/8),.102,.102,7.58,5,ivory,2)
     }
     if(kind==='pier'||kind==='lintel'){
       B(x,y,z,w,h,d,slate,1)
       B(x,9.92,z,w+.32,.42,d+.13,stone,1)
       if(kind==='pier'){
         B(x,.48,z,w+.17,.96,d+.09,stone,1)
         B(x,1.03,z,w+.23,.13,d+.11,brass,2)
         B(x,8.52,z,w+.42,.24,d+.22,brass,2)
       }
       for(const s of sides){
         if(kind==='pier'){
           g.group([x+s*.88,0,z],-s*PI/2,0,0,1,()=>banner(0,7.97,-.058,Math.sign(z)===s?blue:red))
         }else g.group([x+s*.88,0,0],-s*PI/2,0,0,1,()=>{
           arch(0,2.8,0,1.58,.23,stone)
           B(0,4.89,-.021,.68,.68,.11,gilt,2,0,PI/4)
           B(0,4.89,-.095,.35,.35,.072,fire,4,0,PI/4)
         })
       }
     }
     if(kind==='dais'||kind==='altar'||kind==='pew'){
       B(x,y,z,w,h,d,kind==='pew'?'#774542':slate,kind==='pew'?3:1)
       B(x,h-.095,z,w+.04,.17,d+.038,kind==='pew'?brass:stone,2)
       B(x,h-.23,z,w+.06,.077,d+.064,kind==='pew'?iron:brass,2)
       if(kind==='altar')for(const s of sides){
         C(x,2.46,z+s,.5,.41,.13,8,iron,2)
         C(x,2.54,z+s,.37,.38,.05,8,fire,7)
       }
     }
   }
   for(const [r,w,c] of [[7.07,.22,slate],[6.98,.061,brass],[4.12,.22,iron],[4.03,.064,gilt],[3.5,.064,brass],[2.12,.25,slate],[1.93,.048,fire]])
     floorRing(g,0,c===gilt||c===brass?.021:.012,0,r,w,c,c===fire?4:2,48)
   for(let i=0;i<24;i++)g.group([0,0,0],i*tau/24,0,0,1,()=>{
     B(0,.013,3.74,.086,.02,.19,brass,2)
     if(i%3===0)B(0,.014,2.83,.67,.024,.67,brass,2,PI/4)
   })
   for(const s of sides){
     B(s*2.41,.007,-9.72,.125,.017,12.3,brass,2)
     B(s*2.41,.008,6.49,.125,.019,6.95,brass,2)
     // The arch springs well above headroom and frames the boss's approach.
     g.group([0,0,s*9.4],0,0,0,1,()=>{
       arch(0,9.11,0,6.8,.7,slate)
       arch(0,9.11,0,6.39,.16,brass)
       for(const q of sides){
         L([q*6.8,9.57,0],[q*10,12.55,-s*6],.69,.69,stone)
         B(q*10,11.42,-s*6,1.04,2.81,1.08,slate,1)
         B(q*10,12.7,-s*6,1.31,.35,1.36,brass,2)
         C(q*10,13.95,-s*6,.79,.033,2.23,4,'#32576b',2,0,0,PI/4)
         B(q*6.8,11.92,0,.41,5.9,.41,slate,2)
         C(q*6.8,15.11,0,.35,.02,.98,6,gilt,2)
       }
     })
   }
   walls(g,map,j=>{
     const axial=j%2===0
     B(0,5.45,.55,36,10.9,1.1,'#4f556b',1)
     B(0,.58,.06,36,1.16,.26,slate,1)
     B(0,10.79,.28,36,.45,1,stone,2)
     B(0,11.07,.17,36,.15,.84,brass,2)
     for(let k=-2;k<=2;k++){
       const x=k*7.2
       B(x,4.25,-.045,5.85,7.2,.16,iron,1)
       C(x,7.85,-.057,2.925,2.925,.173,20,iron,2,PI/2)
       arch(x,7.85,-.192,2.86,.28,stone)
       if(k!==0||!axial){
         for(let i=-2;i<=2;i++){
           const top=10.18-.25*i*i
           B(x+1.01*i,(top+1.35)/2,-.16,.832,top-1.35,.044,i%2?'#2b527e':'#733c4d',2)
           B(x+1.01*i,(top+1.75)/2,-.19,.175,top-2.24,.033,i%2?'#ff962e':'#ffd48a',4)
           B(x+1.01*i,6.64,-.218,.498,.498,.044,i%2?aqua:fire,4,0,PI/4)
         }
         B(x,3.05,-.242,5.56,.34,.148,stone,1)
         B(x,5.48,-.236,5.56,.11,.125,brass,2)
       }else{
         B(x,3.11,-.153,5.32,5.81,.12,'#794131',3)
         for(let i=-3;i<=3;i++)B(.73*i,3.51,-.256,.064,4.81,.073,brass,2)
         B(0,5.9,-.32,5.28,.3,.32,brass,2)
         // Rose window behind the raised entrance.
         for(const [r,c,z] of [[2.52,brass,-.2],[2.35,black,-.27],[1.87,red,-.34],[1.21,fire,-.41],[.78,light,-.48]])
           C(0,8.32,z,r,r,.084,24,c,r<1.3?4:2,PI/2)
         for(let i=0;i<12;i++)g.group([0,8.32,-.51],0,0,i*tau/12,1,()=>{
           B(0,1.61,0,.113,1.59,.088,gilt,2)
           B(0,1.9,-.068,.346,.346,.067,light,4,0,PI/4)
         })
       }
       for(const s of sides){
         B(x+s*2.88,4,.015,.28,8.04,.55,stone,1)
         B(x+s*3.48,5.69,.13,.86,11.5,1.32,slate,1)
       }
     }
     for(const s of sides){
       banner(s*7.2,8.71,-.395,j%2?blue:red)
       const x=s*(j%2?13:8)
       C(x,8.4,6,3.74,3,16.8,8,slate,1)
       C(x,16.91,6,3.54,3.54,.53,8,brass,2)
       C(x,20.1,6,3.8,.32,5.98,8,'#32576b',2)
       C(x,23.57,6,.39,0,1.91,6,gilt,2)
       for(let k=0;k<8;k++)B(x+3.02*sin(k*PI/4),14.83,6+3.02*cos(k*PI/4),.41,2.48,.13,fire,4,k*PI/4)
     }
   })
 }
 function sparks(g,t){
   for(let i=0;i<76;i++){
     const a=(i*.618+t*.46)%1,u=i*4.22
     const x=(i%2?1:-1)*16.25+sin(u+t)*(.32+a),z=(i%4<2?1:-1)*9.5+(i%8<4?-1:1)+cos(u)*.31
     g.box(x,2.56+a*3,z,.034,.11+.22*(1-a),.034,i%3?fire:light,4,t,.24*sin(i))
   }
 }
 return {draw,animate}
})()
