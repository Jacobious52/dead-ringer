// Forged equipment and articulated armour. Local forward = +Z.
const Models=(()=>{
 // Use the default matte surface for wraps, pages and grips. Material 3
 // maps world-space floorboard seams across moving objects.
 const iron='#394350',ebony='#171d29',gold='#dc943b',silver='#98abb2',leather='#773723',ivory='#fff0ba',hot='#ff5b15',blue='#58eaff',bronze='#b36b32'
 const tones={
   coin:'#ffdf57',balloon:'#ff509d',trident:'#39ecff',pearl:'#60ffce',fan:'#ff71a4',star:'#74ff94',shuriken:'#ff5377',claymore:'#b5d65a',tnt:'#ff3f2e',
   pan:'#ffbf2b',hive:'#ffab28',drill:'#ff672e',duo:'#62dfff',rod:'#ce8dff',prism:'#a9faff',
   bass:'#ef5aff',whip:'#ffb543',rapier:'#98f6ff',guitar:'#ff4779',rings:'#50ffd2',camera:'#7cffff',
   fish:'#ff8592',flail:'#ffa844',hammer:'#55ddff',elephant:'#ffc25d',crossbow:'#ff6753',minigun:'#f8ba46',
   bloom:'#39ff78',staff:'#8afaff',wand:'#ff78ec',scroll:'#66f1bc',microwave:'#a1ff4e',blower:'#51e8ff',pistol:'#ffd570',shotgun:'#ff8b40',gravity:blue,rocket:'#ff3c29',sword:'#99ffbb',fists:ivory,
   bomb:'#ff7327',tome:'#d693ff',axe:'#ff384d',knife:'#74ffbb',smg:'#eeff57',rifle:'#36cfff',sniper:'#ff669a',
   chrono:'#cc8dff',storm:'#ffea4e',mortar:'#ff7526',spring:'#ff63c9',tow:'#38ffca',tar:'#cdd155',
   orbit:'#6efaff',disc:'#beff42',flask:'#ff7634',
   arcdriver:'#71ecff',trickshot:'#fff79c',dracula:'#fc477e',tripletap:'#ffa75f',
   coldfront:'#91ddff',piledriver:'#ffde65',dragonfire:'#ff652c',cyclone:'#a5ffaa',
   locust:'#ffca4e',bloodhound:'#ff5680',limpet:'#ffaa3c',blackhole:'#bd93ff',
   phasedagger:'#59fafa',stormcaller:'#829aff',souleater:'#ff5377',quakemaul:'#ffc64a',
   supernova:'#ffb667',gossamer:'#99ddff',nullfield:'#bb84ff',riftwalker:'#61ffbe',
   rime:'#6cffff',knell:'#ffb341'}
 const names={
   coin:'Dead Mint',balloon:'Party Animal',trident:'Riptide Trident',pearl:'Slip Pearl',fan:'Petal Fan',star:'Return Star',shuriken:'Ninja Stars',claymore:'Claymore',tnt:'Remote TNT',
   pan:'Cast Iron',hive:'Hive Mind',drill:'Rock Drill',duo:'High Noon',rod:'Storm Rod',prism:'Prism',
   bass:'Drop the Bass',whip:'Cracklash Whip',rapier:'Rapier',guitar:'Shredder Axe',rings:'Riot Rings',camera:'Snapshot',
   fish:'Holy Mackerel',flail:'Iron Comet',hammer:'Rail Hammer',elephant:'Elephant Gun',crossbow:'Fusebow',minigun:'Minigun',
   bloom:'Abracadabra',staff:'Winter Staff',wand:'Chaos Wand',scroll:'Swap Scroll',microwave:'Microwave',blower:'Leaf Blower',pistol:'Magnum',shotgun:'Double Barrel',gravity:'Gravity Well',rocket:'Hellfire',sword:'Bellblade',fists:'Empty hands',
   bomb:'Cluster Bomb',tome:'Rift Tome',axe:'War Axe',knife:'Throwing Knives',smg:'Viper SMG',rifle:'Overload AR',sniper:'Longshot',
   chrono:'Hourglass',storm:'Tesla Fork',mortar:'Siege Drum',spring:'Jackbox',tow:'Anchorline',tar:'Pitch Pump',
   orbit:'Drift Coil',disc:'Ripsaw',flask:'Firewater',
   arcdriver:'Arc Driver',trickshot:'Trickshot',dracula:'Dracula',tripletap:'Triple Tap',
   coldfront:'Cold Front',piledriver:'Pile Driver',dragonfire:'Dragonfire',cyclone:'Cyclone',
   locust:'Locust',bloodhound:'Bloodhound',limpet:'Limpet',blackhole:'Black Hole',
   phasedagger:'Phase Dagger',stormcaller:'Stormcaller',souleater:'Soul Eater',quakemaul:'Quake Maul',
   supernova:'Supernova',gossamer:'Gossamer',nullfield:'Null Field',riftwalker:'Riftwalker',
   rime:'Rime Lance',knell:'Knell Cannon'}
 const teams=['#36e1fa','#ff4234','#b189ff','#fbbb28']
 if(typeof Sim!=='undefined')for(const [key,r] of Object.entries(Sim.relics||{})){
   names[key]=r.name;tones[key]=r.color
 }
 const barrel=(g,x,y,z,r,l,c,m=2)=>g.cyl(x,y,z,r,r,l,10,c,m,Math.PI/2)
 // A classic's spin-off is its base weapon with runes machined into the same
 // attachment points, on carried and dropped weapons alike.
 function weapon(g,type){
   const kind=Sim.base(type),mod=Sim.style(type),c=tones[type]
   // Quake Maul and Phase Dagger replace the Bellblade's silhouette outright.
   if(mod==='rime'||mod==='knell')return g.instance('horde-'+mod,m=>hordeGun(m,mod,c))
   if(!(kind==='sword'&&(mod==='quake'||mod==='blink')))g.instance(kind,m=>makeWeapon(m,kind))
   if(mod)g.instance('rune-'+mod,m=>attachment(m,kind,mod,c))
 }
 // The Lance frames a suspended crystal. The Cannon's muzzle is a flared
 // bell with concentric bronze rings. Both keep the original grip.
 function hordeGun(g,mod,c){
   const b=g.box.bind(g),tube=(...a)=>barrel(g,...a),rim='#e8a252',jade='#204359'
   b(0,-.11,0,.096,.235,.117,leather,0,0,0,.19)
   b(0,-.22,-.018,.107,.04,.134,rim,2)
   if(mod==='rime'){
     b(0,.004,.048,.139,.116,.224,jade,2)
     b(0,.071,.056,.106,.022,.199,ivory,2)
     tube(0,0,.239,.031,.244,c,4)
     for(const s of [-1,1]){
       b(s*.052,.092,-.031,.025,.03,.036,ebony,2)
       b(s*.052,.092,-.051,.012,.017,.007,c,4)
       b(s*.068,.003,.21,.042,.092,.306,silver,2)
       b(s*.091,.01,.215,.01,.031,.253,c,4)
       for(let i=0;i<4;i++)b(s*.087,.008,.059+i*.068,.026,.12,.015,jade,2,0,0,-.34)
       g.cyl(s*.079,.003,.348,.048,0,.126,5,c,4,Math.PI/2)
       tube(s*.068,0,.315,.059,.023,rim)
     }
     b(0,0,-.072,.059,.059,.027,c,4,0,.785)
     b(0,.091,.28,.013,.032,.028,c,4)
     return
   }
   b(0,-.04,-.132,.156,.137,.338,leather,0,0,0,-.22)
   b(0,0,.044,.236,.145,.227,ebony,2)
   b(0,-.062,.37,.179,.053,.303,leather,0)
   tube(0,0,.383,.089,.62,iron)
   for(let j=0;j<7;j++)tube(0,0,.14+.075*j,.104,j%2?.022:.045,j%2?c:rim,j%2?4:2)
   for(const s of [-1,1]){
     b(s*.081,.084,.032,.03,.044,.13,rim,2)
     b(s*.071,0,-.073,.047,.052,.017,c,4)
     b(s*.122,0,.346,.023,.043,.531,rim,2)
     b(s*.12,0,.246,.029,.02,.255,c,4)
   }
   g.cyl(0,-.033,.71,.083,.15,.235,12,rim,2,Math.PI/2)
   tube(0,-.033,.784,.144,.024,c,4)
   tube(0,-.033,.817,.155,.029,rim)
   tube(0,-.033,.837,.127,.015,ebony)
   tube(0,-.033,.849,.053,.018,c,4)
 }
 // Phase Dagger: a short leaf blade with a rune-lit fuller, about half the Bellblade's length.
 function dagger(g,c){
   const b=g.box.bind(g),tube=(...args)=>barrel(g,...args)
   tube(0,0,-.01,.039,.27,leather)
   for(let i=-2;i<3;i++)tube(0,0,-.01+i*.05,.044,.015,bronze)
   b(0,0,-.17,.074,.074,.074,gold,2,.785)
   b(0,.03,-.17,.036,.02,.036,c,4,.785)
   b(0,0,.14,.25,.058,.055,gold,2)
   for(const s of [-1,1])b(.135*s,0,.168,.034,.05,.075,gold,2,s*.55)
   b(0,.031,.14,.046,.012,.046,c,4,.785)
   b(0,0,.39,.088,.03,.46,iron,2)
   for(const s of [-1,1]){
     b(.05*s,0,.385,.018,.022,.43,silver,2)
     for(let j=0;j<2;j++)b(.078*s,0,.27+j*.16,.017,.016,.07,c,4,-s*.39)
   }
   b(0,0,.36,.016,.04,.33,c,4)
   g.tri([-.059,0,.618],[0,0,.78],[.059,0,.618],silver,2)
 }
 function attachment(g,type,mod,c){
   const b=g.box.bind(g),tube=(...args)=>barrel(g,...args)
   if(type==='sword'&&mod==='blink')return dagger(g,c)
   if(type==='sword'){
     if(mod==='quake'){
       tube(0,0,.46,.058,1.35,leather)
       for(let j=0;j<8;j++)tube(0,0,.21+j*.092,.065,.035,gold)
       b(0,0,.92,.58,.187,.26,iron,2)
       for(const s of [-1,1]){
         b(.25*s,0,.92,.074,.225,.31,gold,2)
         b(.203*s,0,.92,.018,.202,.274,c,4)
         b(.299*s,0,.92,.03,.19,.24,ebony,2)
       }
       b(0,0,.92,.14,.216,.14,c,4,Math.PI/4)
     }else{
       for(const s of [-1,1]){
         b(s*.079,0,.668,.012,.039,.81,c,4)
         for(let i=0;i<3;i++){
           const z=.335+.173*i
           if(mod==='storm')b(.088*s,0,z,.024,.034,.171,c,4,s*.44)
           if(mod==='blood')g.tri([s*.067,0,z],[s*.124,0,z+.145],[s*.067,0,z+.079],c,4)
         }
       }
     }
     if(mod==='storm'){
       for(const a of [-1,1]){
         g.bar([a*.13,0,.39],[a*.206,0,.72],.061,.051,gold,2)
         g.bar([a*.206,0,.72],[a*.128,0,1.13],.047,.038,c,4)
         g.cyl(a*.127,0,1.173,.044,.002,.154,5,c,4,Math.PI/2)
       }
     }else if(mod==='blood'){
       for(const a of [-1,1]){
         g.cyl(a*.096,0,.49,.085,.009,.54,6,'#80333c',2,Math.PI/2)
         g.bar([a*.195,0,.2],[a*.215,0,.411],.045,.046,c,4)
       }
       for(let i=0;i<6;i++)b(0,.04,.32+i*.129,.089,.025,.088,i%2?c:gold,i%2?4:2,.785)
     }
     b(0,0,.22,.094,.137,.094,c,4,.785)
   }else if(type==='pistol'){
     for(const s of [-1,1]){
       b(.076*s,.012,.116,.018,.046,.21,ebony,2)
       b(.088*s,.012,.116,.012,.023,.167,c,4)
       if(mod==='arc'){
         for(let i=0;i<4;i++)b(s*.085,.017,.229+.04*i,.026,.069,.016,i%2?c:gold,i%2?4:2)
       }else if(mod==='fan'){
         tube(s*.086,-.014,.282,.033,.24,iron)
         tube(s*.086,-.014,.395,.037,.028,c,4)
       }else if(mod==='bank'){
         tube(s*.055,-.024,.256,.052,.09,gold)
         tube(s*.055,-.024,.26,.056,.054,c,4)
       }else{
         g.cyl(s*.095,-.02,.175,.023,.019,.168,7,c,4,-.33)
         b(s*.095,.047,.151,.046,.033,.045,gold,2)
       }
     }
     b(0,.011,-.103,.044,.044,.01,c,4,0,.785)
   }else if(type==='shotgun'){
     for(const s of [-1,1]){
       const x=.069*s
       b(.139*s,.01,.334,.022,.041,.457,c,4)
       if(mod==='frost'){
         for(let i=0;i<4;i++)g.cyl(.132*s,.042,.19+i*.073,.029,.002,.146,5,c,4,0,-s*.83)
       }else if(mod==='dragon'){
         for(let i=0;i<5;i++)b(.143*s,0,.308+.071*i,.032,.14,.033,iron,2,0,0,.38)
       }else if(mod==='slug'){
         b(s*.106,.01,.526,.085,.171,.236,ebony,2)
         b(s*.107,.099,.526,.021,.013,.196,c,4)
       }else{
         for(let j=0;j<4;j++)tube(x,.019,.189+j*.115,.083,.018,c,4)
       }
       tube(x,.019,.746,.08,.052,c,4)
     }
   }else if(type==='rocket'){
     for(let j=0;j<8;j++){
       g.group([0,0,0],0,0,j*Math.PI/4,1,()=>{
         b(0,.17,.266,.028,.024,.201,c,4)
         if(j%2){
           if(mod==='swarm')tube(0,.185,.28,.044,.57,iron)
           if(mod==='seeker')b(0,.189,.116,.086,.046,.114,gold,2)
           if(mod==='mine')g.cyl(0,.2,.376,.049,.009,.11,6,gold,2)
           if(mod==='vortex')b(0,.2,.226,.016,.025,.42,c,4,.22)
         }
       })
     }
     tube(0,0,-.217,.159,.013,c,4)
   }else if(type==='gravity'){
     for(let j=0;j<3;j++)g.group([0,0,0],0,0,j*Math.PI*2/3,1,()=>{
       b(0,-.208,.347,.045,.016,.347,c,4)
       if(mod==='web')for(let k=0;k<3;k++)g.cyl(0,-.218,.25+.079*k,.036,.002,.124,5,c,4,.38)
       if(mod==='nova')b(0,-.241,.225,.072,.071,.167,gold,2)
       if(mod==='warp')b(0,-.219,.415,.094,.015,.079,c,4,.785)
       if(mod==='void')tube(0,-.22,.307,.047,.285,ebony)
     })
     tube(0,0,.493,.118,.037,c,4)
   }
 }


 // A faceted iron shell, copper locking collar, lit fuse and six separate charges.
 function cluster(g){
   for(const side of [-1,1])g.cyl(0,.047*side,0,side<0?.079:.132,side<0?.132:.079,.094,10,iron,2)
   for(let i=0;i<6;i++)g.group([0,0,0],i*Math.PI/3,0,0,1,()=>{
     g.cyl(0,0,.121,.036,.036,.125,7,'#982d19',2)
     for(const s of [-1,1])g.cyl(0,s*.06,.121,.039,.039,.026,7,gold,2)
     g.box(0,0,.156,.025,.053,.009,tones.bomb,4)
   })
   g.cyl(0,.103,0,.068,.056,.04,8,gold,2)
   g.cyl(0,.137,0,.04,.04,.034,8,ebony,2)
   g.bar([0,.146,0],[.032,.215,.01],.018,.018,leather,0)
   g.box(.032,.215,.01,.034,.034,.034,ivory,4,.5,.5)
 }
 // A curved olive slab on two pairs of scissor legs, with the detonator
 // wells and arming light on top. Local +Z is the face that throws the
 // blast. The body sits .115 above the floor.
 const olive='#56643a',drab='#3d4a2a'
 function claymore(g){
   const b=g.box.bind(g)
   for(const i of [-1,0,1])g.group([.089*i,0,-.014*Math.abs(i)],-.33*i,0,0,1,()=>{
     b(0,0,0,.094,.112,.036,olive,0)
     b(0,.058,0,.094,.006,.04,drab,0)
     // Raised lettering band across the front.
     b(0,.012,.019,.078,.026,.004,'#c9c08a',0)
     for(const y of [-.024,.04])b(0,y,.019,.07,.006,.003,'#9da46a',0)
   })
   // Detonator wells, one capped and one wired.
   for(const s of [-1,1]){
     g.cyl(.052*s,.07,-.006,.014,.014,.022,8,drab,0)
     g.cyl(.052*s,.083,-.006,.009,.009,.01,8,s<0?silver:ebony,2)
   }
   g.bar([.052,.088,-.006],[.02,.11,-.03],.008,.008,'#2f6e3c',0)
   g.bar([.02,.11,-.03],[-.02,.1,-.05],.008,.008,'#2f6e3c',0)
   // Sight on top and the scissor legs.
   b(0,.072,0,.012,.018,.022,drab,0)
   for(const s of [-1,1])for(const f of [-1,1])
     g.bar([.095*s,-.05,0],[.115*s,-.115,.034*f],.011,.011,drab,2)
 }
 // A taped bundle of four sticks with a timer board, wires and an antenna.
 const dynamite='#c8302a',paper='#f0d9a8'
 function tntBundle(g){
   const b=g.box.bind(g)
   for(let i=0;i<4;i++){
     const z=(i-1.5)*.068
     g.cyl(0,0,z,.034,.034,.3,9,dynamite,0,0,Math.PI/2)
     for(const s of [-1,1])g.cyl(.151*s,0,z,.03,.03,.004,9,paper,0,0,Math.PI/2)
   }
   for(const x of [-.095,.095])b(x,0,0,.034,.074,.284,'#22262b',0)
   // Circuit board, countdown display, wires and an antenna.
   b(0,.05,0,.15,.022,.17,'#1f5d3a',0)
   b(0,.066,.015,.104,.012,.076,ebony,2)
   b(0,.073,.015,.088,.004,.058,'#ff3b30',4)
   for(const x of [-.05,-.017,.017,.05])b(x,.064,-.058,.022,.016,.022,silver,2)
   g.bar([-.06,.06,-.07],[-.12,-.01,-.09],.009,.009,'#e23a2a',0)
   g.bar([.06,.06,-.07],[.12,-.01,-.09],.009,.009,'#2f7fe2',0)
   g.bar([-.02,.062,.07],[-.06,.01,.124],.009,.009,'#ffd34a',0)
   g.cyl(.062,.12,-.055,.004,.006,.1,5,ebony,2)
   g.box(.062,.172,-.055,.012,.012,.012,'#ff3b30',4)
 }
 // The handheld detonator: a grip, a toggle guard and a big red button.
 function detonator(g){
   const b=g.box.bind(g)
   b(0,-.02,0,.072,.12,.052,'#2b3036',2)
   b(0,-.07,0,.078,.03,.058,'#ffcc33',0)
   b(0,.05,.008,.09,.04,.11,'#3a4048',2)
   g.cyl(0,.074,.02,.026,.026,.016,10,'#ff2f2f',4)
   g.cyl(0,.065,.02,.032,.032,.008,10,silver,2)
   b(0,.072,-.034,.012,.012,.026,'#ffcc33',0)
   b(-.03,.073,-.034,.008,.006,.006,'#55ff6a',4)
   g.cyl(.032,.115,-.04,.004,.006,.1,5,ebony,2)
   g.box(.032,.168,-.04,.01,.01,.01,'#ff3b30',4)
 }
 function grimoire(g){
   const b=g.box.bind(g),violet='#51275a',ink='#6a3547'
   barrel(g,0,-.019,0,.046,.406,violet)
   for(const s of [-1,1])g.group([0,0,0],0,0,s*.19,1,()=>{
     // Split binding and stacked paper, metal corners, a painted diagram on each page.
     b(s*.129,-.039,0,.265,.028,.394,violet,0)
     b(s*.129,-.012,0,.243,.033,.37,'#c39e74',0)
     b(s*.129,.008,0,.24,.009,.366,'#ffe4ad',0)
     for(const d of [-1,1]){
       b(s*.234,-.027,d*.17,.065,.061,.064,gold,2)
       b(s*.237,.006,d*.17,.023,.018,.023,tones.tome,4,.785)
     }
     // The paper ends at .0125. Keep each layer of ink above the paper,
     // including the star tips which cross the outer octagon.
     for(let j=0;j<5;j++)b(s*.125,.014,-.043-j*.022,.145-(j%3)*.022,.002,.007,ink)
     const at=(a,y)=>[s*.127+.071*Math.sin(a),y,.064+.071*Math.cos(a)]
     for(let j=0;j<8;j++)g.bar(at(j*.7854,.014),at((j+1)*.7854,.014),.006,.002,ink)
     for(let j=0;j<5;j++)g.bar(at(j*2.5133,.016),at((j+1)*2.5133,.016),.006,.002,'#b02f6f')
     b(.129*s,.018,.064,.042,.006,.042,'#5a2370',2,.785)
     b(.129*s,.023,.064,.022,.006,.022,tones.tome,4,.785)
   })
   b(.023,-.004,-.213,.035,.012,.123,'#bb3049',0,0,0,-.23)
 }
 function edgeWeapon(g,type){
   const axe=type==='axe',c=tones[type],tube=(...args)=>barrel(g,...args)
   tube(0,0,axe?.32:0,axe?.039:.032,axe?1.13:.274,leather)
   for(let j=0;j<7;j++)tube(0,0,(j-3)*(axe?.056:.032),axe?.044:.036,.014,j%3?ebony:gold)
   tube(0,0,axe?-.236:-.143,axe?.063:.043,.051,gold)
   if(axe){
     tube(0,0,.734,.069,.32,iron)
     for(const z of [.59,.66,.866])tube(0,0,z,.077,.031,gold)
     for(const s of [-1,1]){
       // Bearded crescent edge, varying thickness at bevel and cutting edge.
       const edge=(i,r,h)=>[s*r*Math.cos(i*.167),h,.764+r*Math.sin(i*.167)]
       for(let j=-4;j<4;j++)for(const side of [-1,1]){
         const a=edge(j,.343,0),b=edge(j+1,.343,0)
         const x=edge(j,.292,.029*side),y=edge(j+1,.292,.029*side)
         g.quad(a,b,y,x,'#e2f4ff',2)
         g.tri(x,y,[0,.048*side,.764],iron,2)
         g.bar(edge(j,.266,.035*side),edge(j+1,.266,.035*side),.014,.012,c,4)
       }
     }
     g.box(0,0,.762,.155,.141,.155,gold,2,.785)
     g.box(0,0,.762,.098,.16,.098,c,4,.785)
   }else{
     g.box(0,0,.124,.18,.043,.033,gold,2)
     for(const s of [-1,1])for(const h of [-1,1]){
       const a=[s*.054,0,.138],b=[s*.045,0,.317],tip=[0,0,.505]
       const x=[0,h*.022,.136],y=[0,h*.017,.296]
       g.quad(a,b,y,x,s>0?silver:iron,2)
       g.tri(b,tip,y,s>0?'#d5f4ff':silver,2)
     }
     tube(0,0,.231,.023,.182,c,4)
   }
 }
 function tactical(g,type){
   const b=g.box.bind(g),tube=(...args)=>barrel(g,...args)
   const smg=type==='smg',long=type==='sniper',c=tones[type],chassis=smg?'#48583e':long?'#8c384e':'#446ea1'
   const front=smg?.326:long?.686:.543,length=smg?.518:long?1.222:.819
   b(0,-.115,0,.093,.24,.11,ebony,0,0,0,.21)
   b(0,.002,.076,.142,.139,.442,chassis,2)
   b(0,.074,.056,.114,.032,.402,ebony,2)
   b(0,0,-.15,.119,.114,.025,iron,2)
   for(let j=0;j<10;j++)b(0,.094,-.1+j*.036,.119,.014,.013,silver,2)
   b(0,-.013,front*.5+.124,.124,.121,front-.185,iron,2)
   tube(0,0,(front+length)/2,.031,length-front+.02,ebony)
   tube(0,0,length-.065,smg?.062:.054,.135,iron)
   tube(0,0,length-.109,smg?.065:.057,.025,c,4)
   if(smg){
     // Straight grip magazine, two folding stock spars and a compact suppressor.
     b(0,-.287,-.043,.075,.161,.081,iron,2,0,0,.21)
     b(0,-.356,-.06,.09,.034,.101,chassis,2)
     for(const s of [-1,1])b(s*.065,-.04,-.228,.025,.026,.227,silver,2)
     b(0,-.068,-.342,.158,.091,.031,ebony,2)
   }else{
     b(0,-.074,-.261,.131,.166,.275,chassis,2,0,0,-.15)
     b(0,-.083,-.394,.145,.21,.035,ebony,0)
     b(0,-.141,.186,.1,long?.152:.234,.123,ebony,2,0,0,long?0:-.22)
     if(!long)b(0,-.281,.229,.105,.089,.122,iron,2,0,0,-.39)
   }
   for(const s of [-1,1]){
     b(.072*s,.021,.03,.014,.019,.275,c,4)
     b(.044*s,.008,-.165,.014,.056,.009,c,4)
     for(let i=0;i<(long?8:smg?2:5);i++)b(.064*s,0,.271+i*.052,.012,.075,.021,ebony,2,0,0,.33)
   }
   if(long){
     // Raised telescopic sight, adjustment turrets, twin front legs and bolt handle.
     for(const z of [-.057,.235]){
       b(0,.139,z,.089,.119,.055,ebony,2)
       tube(0,.206,z,.088,.058,silver)
       b(0,.293,z,.022,.008,.037,c,4)
     }
     tube(0,.206,.087,.067,.628,ebony)
     for(const z of [-.179,.369])tube(0,.206,z,.098,.122,iron)
     tube(0,.206,-.246,.084,.015,'#39182a')
     tube(0,.206,-.256,.065,.009,c,4)
     tube(0,.206,-.263,.051,.007,'#220f20')
     g.cyl(0,.301,.076,.043,.043,.068,9,ebony,2)
     for(const side of [-1,1])g.bar([.052*side,-.049,.55],[.103*side,-.1,.925],.031,.031,iron,2)
   }else{
     const z=smg?.332:.55
     for(const s of [-1,1]){
       b(.052*s,.13,-.084,.021,.064,.033,iron,2)
       b(.048*s,.15,-.104,.013,.014,.012,c,4)
     }
     b(0,.075,z,.025,.14,.035,ebony,2)
     b(0,.143,z-.015,.016,.022,.012,c,4)
   }
 }
 // A saw cartridge sits between two rails. Its serrated rim visibly winds
 // up while the next blade slides into place.
 function discBlade(g){
   g.cyl(0,0,0,.18,.18,.027,16,silver,2)
   g.cyl(0,0,0,.122,.122,.035,12,ebony,2)
   g.cyl(0,0,0,.065,.065,.041,8,gold,2)
   for(let i=0;i<12;i++){
     g.group([0,0,0],i*Math.PI/6,0,0,1,()=>{
       g.box(.027,0,.183,.067,.021,.082,i%3===0?tones.disc:ivory,i%3===0?4:2,.52)
       if(i%2)g.box(0,.02,.092,.022,.007,.043,tones.disc,4)
     })
   }
 }
 function firewater(g){
   g.cyl(0,-.117,0,.096,.124,.067,9,'#7c1c23')
   g.cyl(0,-.033,0,.124,.124,.106,9,tones.flask,4)
   g.cyl(0,.061,0,.124,.043,.084,9,'#e74724')
   g.cyl(0,.14,0,.042,.04,.079,9,'#723e24')
   g.cyl(0,.174,0,.059,.06,.023,9,gold,2)
   for(const y of [-.091,.021])g.cyl(0,y,0,.132,.132,.024,9,iron,2)
   for(let i=0;i<6;i++)g.group([0,0,0],i*Math.PI/3,0,0,1,()=>{
     g.box(0,-.037,.123,.021,.118,.021,iron,2)
   })
   g.bar([0,.167,0],[.057,.245,.018],.024,.025,ivory)
   g.cyl(.061,.263,.02,.038,.001,.101,5,'#fff480',4,.17,-.28)
 }
 function tool(g,type,loaded=true){
   const coil=type==='orbit',c=tones[type]
   g.box(0,-.132,.02,.116,.27,.128,ebony,2,0,0,-.21)
   g.box(0,-.12,.405,.116,.207,.101,iron,2)
   if(coil){
     barrel(g,0,0,.032,.147,.308,iron)
     for(let i=0;i<4;i++)barrel(g,0,0,-.105+i*.08,.153,.023,i===0?gold:c,i===0?2:4)
     barrel(g,0,0,-.132,.103,.026,ebony)
     barrel(g,0,0,-.15,.085,.015,c,4)
     for(let i=0;i<3;i++)g.group([0,0,0],0,0,i*2*Math.PI/3,1,()=>{
       g.bar([0,-.099,.149],[0,-.19,.35],.065,.052,gold,2)
       g.bar([0,-.189,.35],[0,-.152,.634],.056,.072,iron,2)
       g.box(0,-.145,.644,.059,.061,.073,c,4)
     })
     g.box(0,0,.421,.123,.123,.123,c,4,.785,.73)
   }else{
     g.box(0,-.054,.205,.263,.078,.679,'#bd522c',2)
     g.box(0,.012,.055,.31,.115,.296,iron,2)
     g.box(0,.081,.05,.268,.036,.245,'#cf5622',2)
     for(const sign of [-1,1]){
       g.box(.187*sign,-.024,.27,.069,.116,.627,ebony,2)
       g.box(.191*sign,.038,.262,.049,.016,.586,tones.disc,4)
       for(let j=0;j<3;j++)g.box(.1*sign,.106,-.014+.062*j,.052,.025,.023,ebony,2)
     }
     if(loaded)g.group([0,.065,.353],0,0,0,.81,()=>discBlade(g))
   }
 }
 const fieldTools=['chrono','storm','mortar','spring','tar','tow']
 function fieldTool(g,w){
   const b=g.box.bind(g),tube=(...a)=>barrel(g,...a),c=tones[w]
   b(0,-.135,0,.112,.27,.132,leather,2,0,0,-.23)
   b(0,-.123,.418,.114,.213,.115,ebony,2)
   b(0,-.069,.21,.143,.079,.564,iron,2)
   if(w==='mortar'){
     tube(0,0,.244,.187,.644,iron)
     for(let i=0;i<8;i++)g.group([0,0,0],0,0,i*Math.PI/4,1,()=>{
       b(0,.179,.237,.11,.048,.365,'#c14d19',2)
       b(0,.205,.19,.053,.013,.234,c,4)
     })
     for(const z of [-.065,.499,.634])tube(0,0,z,.226,.065,ebony)
     tube(0,0,.568,.214,.059,c,4)
     tube(0,0,.668,.151,.012,iron)
     tube(0,0,.679,.118,.012,ebony)
     tube(0,0,-.111,.122,.053,gold)
     tube(0,0,-.146,.098,.021,ebony)
     b(0,.234,.449,.049,.072,.056,gold,2)
   }else if(w==='spring'){
     tube(0,0,.083,.132,.234,ebony)
     tube(0,0,-.045,.112,.043,c,4)
     tube(0,0,.417,.034,.495,silver)
     const pt=t=>[.121*Math.cos(t*.65),.121*Math.sin(t*.65),.195+t*.009]
     for(let j=0;j<49;j++)g.bar(pt(j),pt(j+1),.034,.034,j%5?c:ivory,4)
     for(let j=0;j<3;j++)tube(0,0,.637+.026*j,.184+.014*j,.025,[gold,ebony,c][j],j===2?4:2)
     for(const a of [-1,1])b(a*.059,.148,.074,.052,.063,.127,gold,2)
   }else if(w==='tar'){
     b(0,0,.175,.261,.209,.401,'#72762b',2)
     for(const a of [-1,1]){
       g.cyl(.146*a,-.061,.16,.069,.069,.31,7,iron,2)
       g.cyl(.146*a,-.059,.16,.073,.073,.152,7,c,4)
       b(0,.14,.178+.127*a,.079,.119,.051,ebony,2)
     }
     b(0,.191,.178,.086,.055,.301,gold,2)
     tube(0,0,.511,.078,.275,iron)
     tube(0,0,.632,.093,.051,c,4)
     tube(0,0,.702,.041,.092,gold)
     tube(0,0,-.043,.081,.041,ebony)
     tube(0,0,-.073,.06,.024,c,4)
   }else if(w==='tow'){
     tube(0,0,.161,.095,.486,'#1a5962')
     b(0,.093,.309,.107,.041,.687,ebony,2)
     tube(0,.15,.33,.028,.831,silver)
     g.cyl(0,.15,.775,.087,.002,.168,5,c,4,Math.PI/2)
     for(const a of [-1,1]){
       g.bar([0,.15,.747],[.103*a,.15,.58],.042,.033,gold,2)
       tube(a*.119,0,.291,.021,.462,c,4)
       g.bar([0,0,.504],[.243*a,0,.344],.044,.035,gold,2)
       g.bar([.243*a,0,.344],[.211*a,.096,.286],.042,.034,iron,2)
     }
     for(let j=0;j<7;j++)g.cyl(.128,0,.084+.026*j,.08,.08,.024,8,j%2?leather:gold,2,Math.PI/2)
   }else if(w==='storm'){
     tube(0,0,.14,.106,.424,ebony)
     for(let j=0;j<6;j++)tube(0,0,j*.051,.124,.025,j%2?gold:c,j%2?2:4)
     for(const a of [-1,1]){
       g.bar([0,0,.285],[.18*a,.036,.393],.098,.082,gold,2)
       tube(.18*a,.036,.52,.047,.289,silver)
       for(let j=0;j<3;j++)tube(.18*a,.036,.439+j*.065,.068,.026,iron)
       tube(.18*a,.036,.697,.063,.082,c,4)
     }
     b(0,0,-.091,.102,.102,.048,c,4,0,0,.785)
   }else{
     tube(0,0,.058,.113,.229,'#402658')
     for(const sign of [-1,1]){
       g.cyl(0,.174*sign,.343,.164,.164,.044,8,gold,2)
       g.cyl(0,.089*sign,.343,sign>0?.018:.108,sign>0?.108:.018,.149,8,c,4)
       b(.131*sign,0,.343,.024,.324,.024,ivory,2)
       b(.124*sign,-.021,.448,.042,.104,.471,'#48295f',2)
       b(.125*sign,.04,.614,.045,.046,.147,c,4)
     }
     tube(0,0,-.062,.1,.033,gold)
     tube(0,0,-.088,.082,.033,ebony)
     g.bar([-.031,.033,-.113],[.031,-.033,-.113],.024,.013,c,4)
   }
 }
 const workshop=['elephant','blower','minigun','microwave','crossbow']
 function spindle(g){
   for(let j=0;j<6;j++){
     const a=Math.PI*j/3,x=.123*Math.cos(a),y=.123*Math.sin(a)
     barrel(g,x,y,.598,.049,.798,j%2?iron:silver)
     barrel(g,x,y,.984,.055,.064,gold)
     barrel(g,x,y,1.017,.036,.015,ebony)
   }
   for(const z of [.356,.71,.885]){
     barrel(g,0,0,z,.187,.07,ebony)
     barrel(g,0,0,z,.192,.024,tones.minigun,4)
   }
 }
 function workshopGun(g,type,spun=false){
   const b=g.box.bind(g),c=tones[type],tube=(...a)=>barrel(g,...a)
   b(0,-.129,0,.115,.278,.13,leather,2,0,0,-.16)
   b(0,-.116,.423,.112,.188,.115,ebony,2)
   if(type==='minigun'){
     tube(0,0,.04,.208,.429,iron)
     tube(0,0,-.172,.179,.064,gold)
     tube(0,0,-.21,.143,.026,ebony)
     b(0,.24,.071,.168,.086,.281,ebony,2)
     b(0,.258,-.08,.077,.027,.035,c,4)
     for(let j=0;j<8;j++)tube(-.199-.049*j,-.055-j*j*.004,.029,.031,.194,j%2?gold:silver)
     if(!spun)spindle(g)
   }else if(type==='elephant'){
     b(0,-.021,-.106,.113,.163,.39,'#7c4226',2)
     b(0,-.045,.337,.148,.097,.685,leather,2)
     tube(0,.032,.646,.079,1.086,iron)
     tube(0,.032,.085,.095,.281,gold)
     for(const z of [.26,.544,1.053,1.182])tube(0,.032,z,.093,.047,gold)
     tube(0,.032,1.212,.065,.02,ebony)
     for(let j=0;j<5;j++)b(-.085,-.022,.27+j*.061,.039,.136,.042,j%2?gold:ivory,2)
     b(0,.138,1.038,.018,.051,.031,c,4)
     for(const a of [-1,1])b(a*.046,.141,.109,.029,.048,.043,ebony,2)
     if(!spun)lever(g,0,0)
   }else if(type==='crossbow'){
     b(0,.013,.238,.109,.122,.733,leather,2)
     b(0,.079,.264,.025,.016,.73,gold,2)
     for(const a of [-1,1]){
       g.bar([0,.02,.538],[a*.327,.04,.457],.055,.055,iron,2)
       g.bar([a*.327,.04,.457],[a*.474,.046,.511],.041,.044,gold,2)
       if(!spun)g.bar([a*.474,.046,.511],[0,.116,-.071],.009,.009,ivory)
       b(.057*a,.061,.19,.019,.022,.573,c,4)
     }
     if(!spun)boltMesh(g)
   }else if(type==='microwave'){
     b(0,0,.18,.36,.261,.533,'#dfdfc8',2)
     b(-.03,0,-.101,.276,.199,.043,ebony,2)
     for(let i=0;i<4;i++)b(-.132+i*.065,0,-.125,.037,.09+i*.021,.016,c,4)
     for(const a of [-1,1])tube(.132,a*.06,-.109,.035,.053,iron)
     for(let j=0;j<4;j++)tube(0,0,.472+j*.065,.172-.023*j,.048,j%2?c:iron,j%2?4:2)
     g.cyl(0,0,.768,.091,.243,.183,12,silver,2,Math.PI/2)
     tube(0,0,.857,.25,.028,c,4)
     tube(0,0,.886,.045,.118,ebony)
   }else{
     tube(0,0,.098,.178,.337,'#d45921')
     tube(0,0,-.076,.159,.039,ebony)
     for(let j=0;j<5;j++)b(0,j*.045-.09,-.099,.219,.011,.026,silver,2)
     b(0,.218,.066,.077,.082,.287,ebony,2)
     for(const a of [-1,1])b(0,.147,.066+a*.136,.081,.133,.046,ebony,2)
     g.cyl(0,0,.379,.15,.086,.261,10,iron,2,Math.PI/2)
     tube(0,0,.633,.089,.32,ebony)
     for(let j=0;j<4;j++)tube(0,0,.578+.052*j,.094,.019,c,4)
     g.cyl(0,0,.845,.089,.149,.16,10,gold,2,Math.PI/2)
     tube(0,0,.94,.151,.051,iron)
   }
 }
 // Unlock the bolt by rotating the handle before drawing it back.
 // All anchors are local to the receiver, including the hand position.
 function boltAction(age,elephant){
   const t=age/(elephant?.76:1)
   const lift=ease((t-.166)/.12)*(1-ease((t-.803)/.112))
   const slide=ease((t-.277)/.19)*(1-ease((t-.611)/.192))
   const grasp=ease((t-.082)/.108)*(1-ease((t-.877)/.165))
   return {lift,slide,grasp}
 }
 function lever(g,lift,slide,long=false){
   const knob=[.18-.058*lift,(long?.013:.055)+lift*.105,(long?.1:.022)-.205*slide]
   g.bar([.065,.031,knob[2]],knob,.027,.03,long?gold:silver,2)
   g.box(...knob,.049,.052,.051,long?iron:gold,2,0,lift*.785)
   return knob
 }
 function stringBow(g,age,loaded){
   // Releasing the string snaps it forwards, then the stirrup runs it back.
   const pull=loaded?ease((age-.142)/.324):0
   const z=-.071+.561*(1-pull)*ease(age/.042)
   for(const s of [-1,1])g.bar([s*.474,.046,.511],[0,.116,z],.009,.009,ivory)
   g.box(0,.116,z,.032,.033,.026,ebony,2)
   const feed=ease((age-.4)/.206)
   if(loaded&&feed>0)g.group([-.105*(1-feed),.18*(1-feed),.03*(1-feed)],0,0,0,feed,()=>g.instance('bolt',boltMesh))
 }
 function boltMesh(g){
   barrel(g,0,.114,.313,.011,.763,silver)
   g.cyl(0,.114,.711,.04,.004,.129,5,tones.crossbow,4,Math.PI/2)
   for(const a of [-1,1])g.box(.026*a,.114,-.029,.012,.041,.108,'#e44130',2,a*.41)
 }
 // Twisted blackthorn with brass ferrules and a suspended green seed.
 // Break the shaft from the crown down, keeping every shard in grip space.
 function gravebloom(g,ash=0){
   const {sin,cos}=Math,c=tones.bloom
   for(let i=0;i<12;i++){
     const z=-.11+i*.064,r=.038-i*.0018,a=i*1.43
     const fall=Math.max(0,ash*1.65-(11-i)*.06)
     if(fall>=.87)continue
     g.group([sin(a)*(.009+fall*.21),cos(a)*(.009+fall*.13)-fall*fall*.46,z],
       fall*4*sin(a),fall*6*cos(a),a,1-fall,()=>{
       g.cyl(0,0,0,r,r*.92,.082,7,i<4?leather:'#332034',0,Math.PI/2)
       barrel(g,0,0,.024,r*1.11,.013,i%3?gold:c,i%3?2:4)
       g.bar([r,0,-.036],[0,r,.041],.011,.013,ash?c:ivory,ash?4:0)
       if(i===11)for(let j=0;j<3;j++)g.group([0,0,0],0,0,j*2.094,1,()=>{
         g.bar([0,0,0],[.077,0,.067],.028,.028,gold,2)
         g.bar([.077,0,.067],[.044,0,.16],.019,.016,ivory)
       })
     })
   }
   if(!ash){
     for(const s of [-1,1])g.cyl(0,0,.696+s*.042,.043,0,.084,5,c,4,s*Math.PI/2)
   }
 }
 function bloomPose(g,p,t){
   const age=p.bloom?.age||0,{windup,stream,cd}=Sim.stats.bloom
   const ash=Math.max(0,(age-windup-stream)/(cd-windup-stream))
   if(ash){gravebloom(g,ash);return}
   weapon(g,'bloom')
   if(!p.bloom)return
   const power=ease(age/windup)
   for(let i=0;i<16;i++){
     const u=(t*1.6+i/16)%1,a=i*2.4+t*7,r=(1-u)*(.12+.19*power)
     g.box(Math.cos(a)*r,Math.sin(a)*r,.76-.44*(1-u),.016,.019,.06,i%4?tones.bloom:ivory,4,a)
   }
   const size=.025+.087*power+.009*Math.sin(47*t)
   g.box(0,0,.75,size,size,size,tones.bloom,4,t*4,t*7)
 }
 function relic(g,w){
   const c=tones[w],b=g.box.bind(g)
   if(w==='scroll'){
     b(0,0,.014,.45,.394,.021,ivory)
     for(const a of [-1,1]){
       g.cyl(0,a*.196,.019,.046,.046,.566,8,leather,2,0,Math.PI/2)
       b(0,a*.148,-.003,.393,.019,.018,gold,2)
       b(a*.157,0,-.004,.026,.28,.021,gold,2)
       g.bar([a*.081,.068,-.016],[-a*.081,-.068,-.016],.022,.023,'#217861',2)
     }
     b(0,0,-.05,.092,.092,.038,c,4,0,0,.785)
     return
   }
   const short=w==='wand'
   barrel(g,0,0,.225,short?.033:.041,short?.721:1.29,leather)
   for(const z of [-.126,.082,.174,.443])barrel(g,0,0,z,short?.047:.062,.03,gold)
   if(short){
     for(let j=0;j<5;j++)g.group([0,0,.655],0,0,j*1.257,1,()=>g.cyl(0,.059,0,.064,.001,.172,5,c,4))
     b(0,0,.666,.098,.098,.088,ivory,4,.76)
   }else{
     for(const a of [-1,1]){
       g.bar([0,0,.595],[a*.168,0,.815],.065,.061,gold,2)
       g.bar([a*.168,0,.815],[a*.136,0,1.076],.061,.044,silver,2)
       g.cyl(0,0,.969+a*.122,a>0?.124:.001,a>0?.001:.124,.245,6,c,4,Math.PI/2)
     }
   }
 }
 function flail(g,extension,side,phase){
   barrel(g,0,0,.146,.049,.592,leather)
   for(const z of [-.14,.072,.36,.438])barrel(g,0,0,z,.069,.038,gold)
   let end=[0,0,.439]
   for(let j=0;j<9;j++){
     const angle=extension*1.48+(1-extension)*(.77-.22*j+.41*Math.sin(phase*3+j*.18))
     const next=[end[0]+.037*side*(1-extension),end[1]-.064*Math.cos(angle),end[2]+.064*Math.sin(angle)]
     g.bar(end,next,j%2?.035:.018,j%2?.018:.035,j%2?silver:iron,2)
     end=next
   }
   g.group(end,phase*2,0,phase,1,()=>{
     g.cyl(0,0,0,.151,.148,.22,8,iron,2)
     g.cyl(0,0,0,.158,.158,.051,8,tones.flail,4)
     for(let j=0;j<7;j++)g.group([0,0,0],j*.898,0,0,1,()=>g.cyl(0,0,.184,.048,.001,.154,5,gold,2,Math.PI/2))
     for(const a of [-1,1])g.cyl(0,a*.152,0,a>0?.064:0,a>0?0:.064,.155,6,silver,2)
   })
 }
 function fish(g,t=0){
   for(let j=0;j<10;j++){
     const z=j*.092,r=.051+.121*Math.sin(j*.309),x=.058*Math.sin(j*.51+t*6)
     g.cyl(x,0,z,r,r*.95,.138,8,j%2?'#53b3c9':'#72cfd2',2,Math.PI/2)
     if(j===7)for(const a of [-1,1]){
       g.box(x+a*.155,.039,z,.053,.081,.081,ivory,2)
       g.box(x+a*.181,.04,z,.017,.048,.043,ebony,2)
     }
     if(j===3||j===4)g.box(x,.164,z,.043,.105,.098,'#fb7761',2,0,.62)
     if(!j)for(const a of [-1,1])g.box(x,.088*a,-.094,.083,.123,.241,tones.fish,2,0,-.61*a)
   }
   g.box(.04,0,.909,.143,.048,.061,tones.fish,2)
 }
 function railHammer(g){
   barrel(g,0,0,.309,.05,1.19,ebony)
   for(let j=0;j<7;j++)barrel(g,0,0,.052*j,.064,.033,j%2?silver:gold)
   g.box(0,0,.85,.617,.279,.259,iron,2)
   for(const a of [-1,1]){
     g.box(.311*a,0,.85,.113,.358,.336,silver,2)
     for(let i=0;i<3;i++)g.box(.367*a,0,.75+i*.096,.024,.285,.054,tones.hammer,4)
     g.box(0,.149*a,.85,.459,.044,.093,tones.hammer,4)
   }
 }
 function lash(g,extension=.06,side=1,time=0){
   barrel(g,0,0,.025,.043,.37,leather)
   for(let i=0;i<7;i++)barrel(g,0,0,-.13+i*.052,.049,.016,i%3?ebony:gold)
   const pt=i=>{
     const f=i/24,a=f*10.7
     const bend=.11*Math.sin(f*7-time*5)*f
     return [side*((1-extension)*.19*Math.sin(a)+extension*bend),
       (1-extension)*.24*(Math.cos(a)-1)+extension*.12*Math.sin(a-time*8)*f,
       .21+f*(.24+extension*2.24)]
   }
   for(let i=0;i<24;i++){
     const width=.033-i*.00085
     g.bar(pt(i),pt(i+1),width,width,i%4===3?tones.whip:i%2?gold:leather,i%4===3?4:2)
   }
   g.box(...pt(24),.039,.039,.115,tones.whip,4,.43)
 }
 function encoreWeapon(g,w){
   const c=tones[w],b=g.box.bind(g),tube=(z,r,h,col,m=2)=>barrel(g,0,0,z,r,h,col,m)
   if(w==='whip')return lash(g)
   if(w==='rapier'){
     tube(-.018,.032,.32,leather);tube(-.188,.063,.074,gold)
     for(let i=0;i<6;i++)tube(i*.043-.14,.035,.011,gold)
     g.cyl(0,0,.166,.075,.162,.121,12,gold,2,Math.PI/2)
     tube(.236,.159,.018,c,4);tube(.257,.137,.025,iron)
     b(0,0,.231,.49,.037,.034,gold,2,.2)
     for(const s of [-1,1]){
       const at=i=>[s*.1*Math.sin(i*Math.PI/8),.109*Math.sin(i*Math.PI/8),-.158+i*.045]
       for(let i=0;i<8;i++)g.bar(at(i),at(i+1),.021,.019,gold,2)
     }
     g.cyl(0,0,.812,.032,.004,1.11,5,silver,2,Math.PI/2)
     b(0,.018,.712,.009,.009,.831,c,4)
   }else if(w==='guitar'){
     const red='#bd1346'
     b(0,0,.37,.109,.068,1.17,ebony,2)
     b(0,0,-.239,.152,.075,.21,red,2,.24)
     for(let i=0;i<11;i++)b(0,.037,-.132+i*.063,.11,.009,.008,gold,2)
     for(const s of [-1,1]){
       for(let i=0;i<3;i++)b(.086*s,0,-.19-i*.049,.066,.035,.024,silver,2)
       // Flying V with two sharpened crescent wings.
       b(.156*s,0,.82,.205,.129,.565,red,2,s*.59)
       b(.237*s,0,.825,.068,.111,.608,ebony,2,s*.59)
       b(.29*s,0,.831,.04,.07,.643,silver,2,s*.59)
       b(.31*s,0,.824,.014,.043,.655,c,4,s*.59)
       b(.157*s,0,.671,.093,.105,.291,red,2,-s*.59)
       b(.107*s,.075,.786,.041,.032,.041,gold,2)
     }
     b(0,0,.694,.252,.143,.32,red,2)
     for(let i=0;i<3;i++)b(0,.08,.58+i*.095,.146,.03,.043,ivory,2)
     for(let i=-2;i<=2;i++)g.bar([i*.016,.043,-.229],[i*.016,.103,.794],.006,.006,i?ivory:c,4)
   }else if(w==='rings'){
     tube(-.105,.103,.235,ebony)
     for(let i=0;i<4;i++){
       const z=-.22+.067*i,r=.137-.007*i
       tube(z,r,.052,gold);tube(z,r+.004,.014,c,4)
     }
     for(let i=-1;i<=2;i++){
       b(i*.034-.017,.008,.082,.031,.128,.063,iron,2)
       b(i*.034-.017,.013,.118,.027,.097,.019,c,4)
     }
     for(let i=0;i<8;i++)b(.134*Math.cos(i*.785),.134*Math.sin(i*.785),-.195,.032,.056,.11,gold,2,0,i*.785)
   }else if(w==='bass'){
     b(0,-.17,.034,.08,.27,.116,leather,2,0,0,.18)
     b(0,0,.156,.36,.323,.56,ebony,2)
     for(const s of [-1,1]){
       b(s*.177,0,.11,.027,.27,.426,'#7327aa',2)
       for(let i=0;i<8;i++)b(s*.196,0,-.063+i*.049,.017,.061+.14*Math.abs(Math.sin(i*1.38)),.027,i%3?c:blue,4)
       b(.143*s,.176,.132,.043,.046,.51,gold,2)
     }
     for(const [z,r,col] of [[-.14,.14,iron],[-.157,.11,c],[-.176,.089,ebony],[.416,.229,iron],[.47,.253,c],[.52,.27,ebony],[.577,.271,gold],[.61,.239,ebony],[.64,.195,c],[.668,.164,iron],[.69,.099,ebony],[.721,.069,blue]])
       tube(z,r,.047,col,col===c||col===blue?4:2)
     for(let i=0;i<5;i++)b((i-2)*.049,.18,.093,.032,.031,.131,c,4)
   }else if(w==='camera'){
     b(0,0,.07,.418,.268,.23,'#f3bb50',2)
     b(0,0,.08,.432,.148,.247,ebony,2)
     b(.17,-.08,.02,.102,.312,.198,iron,2)
     b(-.052,.151,.02,.186,.098,.145,ebony,2)
     b(-.052,.15,.097,.154,.063,.021,ivory,4)
     b(0,0,-.061,.26,.188,.018,iron,2)
     b(0,0,-.075,.23,.147,.012,c,4)
     b(0,0,-.083,.206,.124,.011,ebony,2)
     for(const s of [-1,1]){
       b(s*.069,0,-.093,.011,.078,.007,c,4)
       b(0,s*.032,-.093,.137,.011,.008,c,4)
     }
     g.cyl(.14,.145,0,.046,.046,.046,10,'#fa4337',2)
     for(let i=0;i<5;i++)tube(.212+i*.044,.128,.04,i%2?iron:ebony)
     tube(.417,.111,.027,c,4);tube(.435,.093,.024,'#195784')
   }
 }
 // The relic pad, first-person grip and remote pose all use the same model.
 function hammerHead(g,charged){
   const c=charged?tones.godhammer:'#466588',light=charged?'#efffff':'#77909e',m=charged?4:2
   const dark='#172038',rim='#ffbf58'
   barrel(g,0,0,.21,.04,.98,dark)
   for(let j=0;j<12;j++)barrel(g,0,0,j*.051-.22,.049,.037,j%2?'#602736':'#8a4148')
   for(const z of [-.265,-.19,.321,.391,.482])barrel(g,0,0,z,.059,.037,rim)
   barrel(g,0,0,-.302,.072,.064,iron)
   barrel(g,0,0,-.341,.055,.033,c,m)
   g.box(0,0,.666,.594,.282,.313,dark,2)
   for(const s of [-1,1]){
     g.box(.321*s,0,.666,.169,.315,.347,iron,2)
     g.box(.416*s,0,.666,.044,.327,.357,silver,2)
     for(const j of [.269,.377])g.box(j*s,0,.666,.031,.341,.37,rim,2)
     for(const j of [.238,.348])g.box(j*s,0,.666,.021,.327,.355,c,m)
     for(const f of [-1,1]){
       g.box(.306*s,.145*f,.672,.062,.042,.246,dark,2)
       for(const k of [-1,1]){
         g.box(.317*s,.17*f,.666+.09*k,.03,.023,.031,rim,2)
         g.bar([.118*s,.142*f,.661],[.224*s,.146*f,.663+.111*k],.026,.021,rim,2)
       }
     }
     g.box(0,.137*s,.666,.251,.041,.251,gold,2,.785)
     g.box(0,.163*s,.666,.212,.04,.212,dark,2,.785)
     g.box(0,.19*s,.666,.164,.022,.164,c,m,.785)
     const bolt=[[.047,.114],[-.049,.013],[.035,.013],[-.047,-.109]]
     for(let k=1;k<bolt.length;k++){
       const end=i=>[bolt[i][0],.213*s,.666+bolt[i][1]]
       g.bar(end(k-1),end(k),.031,.024,charged?'#ffffff':ivory,4)
     }
     for(const j of [-1,1])g.box(.19*s,0,.666+j*.147,.093,.277,.025,gold,2)
   }
   barrel(g,0,0,.846,.087,.066,gold)
   barrel(g,0,0,.89,.054,.036,light,m)
 }
 // A relic stood upright for display, as in the Codex and the Arsenal picker.
 function relicPose(g,type){
   const hammer=type==='godhammer'
   g.group([0,0,0],hammer?.46:.28,hammer?-1.29:-.13,hammer?-.33:.12,1,()=>relicMesh(g,type,.8,{charged:hammer}))
 }
 function relicMesh(g,type,t,r={}){
   const {PI,sin,cos}=Math
   if(type==='godhammer'){
     g.instance(r.charged?'charged-hammer':'storm-hammer',m=>hammerHead(m,!!r.charged))
     const power=r.charged?1:r.charge||0
     if(power>.08){
       for(const side of [-1,1]){
         const arc=i=>[side*i*.05,.152*side+power*.052*sin(i*38+t*47),.69+.171*cos(i*6.87+t*19)+power*.07*sin(i*48+t*53)]
         for(let j=0;j<9;j++)g.bar(arc(j),arc(j+1),.017*power,.012*power,j%2?'#ddffff':'#53d7ff',4)
       }
     }
     return
   }
   const eye=type==='gorgon',c=tones[type],iris=eye?'#ffe367':'#ff7ae3'
   g.group([0,0,.22],0,0,0,1,()=>{
     if(eye){
       // A snake-headed bronze mirror with a living, slit pupil.
       g.instance('gorgon-shell',m=>{
         m.cyl(0,-.243,0,.043,.042,.447,8,leather,2)
         for(let i=0;i<6;i++)m.cyl(0,-.401+i*.048,0,.051,.051,.016,8,gold,2)
         m.cyl(0,-.446,0,.066,.053,.057,8,gold,2)
         barrel(m,0,0,0,.251,.082,'#155450')
         for(const side of [-1,1]){
           for(let k=0;k<3;k++){
             const root=[side*(.126+k*.033),-.143+k*.084,.007]
             const neck=[side*(.354-.034*k),-.193+k*.127,.013]
             const crown=[side*(.376-.109*k),-.056+k*.175,.013]
             m.bar(root,neck,.052,.053,'#289c76',2)
             m.bar(neck,crown,.057,.064,'#145650',2)
             m.box(...crown,.092,.096,.103,gold,2,0,0,side*.44)
             for(const face of [-1,1])m.box(crown[0],crown[1],.013+face*.054,.043,.029,.018,c,4)
           }
         }
         for(let i=0;i<18;i++){
           const a=i*PI/9
           m.box(.242*cos(a),.242*sin(a),0,.053,.095,.091,i%3?gold:ivory,2,0,0,a)
         }
       })
       for(const f of [-1,1]){
         barrel(g,0,0,f*.049,.207,.039,ivory)
         barrel(g,0,0,f*.077,.159,.034,c,4)
         const shift=.024*sin(2*t)*(r.wind?0:1)
         barrel(g,shift,0,f*.092,.114,.031,iris,4)
         g.box(shift,0,f*.111,.043+(r.wind?.031:0),.193,.019,ebony)
         g.box(shift-.044,.053,f*.127,.033,.033,.011,'#ffffff',4)
         const blink=r.wind?0:(1-ease(Math.abs((t%4.2)-.13)/.11))
         for(const s of [-1,1])g.box(0,s*(.219-.123*blink),f*.138,.337,.141+.057*blink,.023,'#19534b',2)
       }
     }else{
       // A black star hangs in a freely precessing brass armillary.
       bauble(g,0,0,0,.153,'#0c051b',0)
       for(let j=0;j<3;j++)g.group([0,0,0],t*(.55+.27*j)+j*1.2,.42*sin(t*2+j),t+j,.92+j*.16,()=>{
         const at=k=>[cos(k*PI/12)*.231,sin(k*PI/12)*.231,0]
         for(let k=0;k<24;k++)g.bar(at(k),at(k+1),j?.016:.029,.019,k%4?j?gold:c:iris,k%4&&j?2:4)
         for(const k of [0,12])g.box(...at(k),.052,.052,.052,c,4,t*4,k)
       })
       for(let j=0;j<13;j++){
         const a=t*3+j*2.4
         g.box(cos(a)*.18,.02*sin(2*a),sin(a)*.18,.041,.034,.046,j%3?c:ivory,4,a)
       }
     }
   })
 }
 function holdRelic(g,p,t,local,walk,style){
   const r=p.relic,type=r.type,hammer=type==='godhammer',star=type==='eclipse'
   const rise=ease(r.raise),wind=hammer?1-ease((r.wind||0)/.24):0
   const release=1-ease(r.age/.47),smash=hammer?(r.wind?ease((wind-.39)/.61):release):0
   const back=hammer&&r.wind?Math.sin(wind*Math.PI):0
   const lift=star?0:hammer?rise:r.wind?ease(1-r.wind/.52):release
   const cast=star?Math.sin(Math.PI*ease(r.age/.4)):0
   const grip=hammer?[.411-.358*lift-.337*smash,-.292+.044*lift+.232*back-.072*smash,.653+.11*lift+.215*smash-.14*back]:
     [.351-.282*lift-.144*cast,(star?-.189:-.163)+.131*lift+.092*cast,.683+.174*cast+.052*lift]
   grip[1]+=.018*walk+.008*Math.sin(t*3)
   const anchor=local?grip:[grip[0],grip[1]+1.47+rise*.59,grip[2]-.119]
   const yaw=hammer?.02-.26*smash:-.24+.24*lift
   const pitch=hammer?-1.075+(local?.65:-.54)*rise-.91*back+1.35*smash:star?-.07:.067
   const roll=hammer?-.25+.27*rise+.79*back+.28*smash:.056*Math.sin(t*4)-.11
   const scale=local?hammer?.76:.73:1.13
   g.group(anchor,yaw,pitch,roll,scale,()=>{
     if(hammer){
       const at=g.transform([0,0,.895])
       if(local)g.emitter=at
       else (g.hammerTips??=[])[p.id]=at
     }
     if(!star||r.age>.32&&p.ammo)relicMesh(g,type,t,r)
   })
   for(const side of [-1,1]){
     const off=side<0
     let handPos=anchor
     if(!hammer||off){
       const point=hammer?[0,0,-.182]:star?[side*.174,-.187,.15]:[0,-.279,.218]
       handPos=Graphics.add(anchor,Graphics.rotate(point.map(v=>v*scale),yaw,pitch,roll))
       if(!star&&!hammer&&off)handPos=local?[-.27,-.402,.47]:[-.28,.96,.42]
     }
     if(local){
       if(star||off&&!hammer)hand(g,handPos,side,.48,cast,.77,.46*side)
       else wrist(g,handPos,[side*.383,-.521,.124],side*.23,side)
     }else{
       const elbow=[side*.362,1.08+lift*.28,.145]
       g.bar([side*.298,1.301,0],elbow,.172,.159,style.sleeve,2)
       g.bar(elbow,handPos,.146,.142,style.forearm,2)
       g.box(...handPos,.172,.181,.158,style.glove,2)
     }
   }
 }
 // Both wrists and the sagging chain share the same moving endpoints.
 function shackles(g,p,time,local,style){
   const fresh=1-ease((5-p.cuffed)/.27),release=1-ease(p.cuffed/.24)
   const spread=.153+.064*fresh+.061*release+.009*Math.sin(time*9)
   const height=(local?-.205:1.1)+.015*Math.sin(time*6)-.051*fresh
   const depth=local?.484:.439
   for(const s of [-1,1]){
     const grip=[s*spread,height+.043,depth+.085],elbow=[s*.326,height-.138,local?.08:.128]
     if(local)wrist(g,grip,elbow,s*.36,s)
     else{
       g.bar([.31*s,1.295,0],elbow,.158,.161,style.sleeve,2)
       g.bar(elbow,grip,.149,.15,style.forearm,2)
       g.box(...grip,.173,.172,.175,style.glove,2)
     }
     g.group([s*(spread+.036),height,depth],s*-.38,-.41,0,local?1:1.19,()=>{
       barrel(g,0,0,0,.09,.074,iron)
       for(const d of [-1,1])barrel(g,0,0,.032*d,.093,.013,silver)
       g.box(-s*.071,.035,-.017,.067,.068,.067,'#bacadd',2)
       g.box(-s*.071,.035,-.054,.015,.025,.008,ebony)
     })
   }
   for(let j=0;j<=8;j++){
     const u=j/4-1,y=height+.025-(1-u*u)*(.075+.015*Math.sin(time*7)-.049*release)
     const z=depth-.037+.021*Math.cos(time*4)*(1-u*u)
     g.group([(spread-.034)*u,y,z],0,(j%2?1.18:.28)+time*.27,u*.66,1,()=>{
       const link=i=>[.027*Math.cos(i*.7854),.015*Math.sin(i*.7854),0]
       for(let i=0;i<8;i++)g.bar(link(i),link(i+1),.009,.009,j%2?silver:'#d4ebf1',2)
     })
   }
 }
 // Four independent grips in two staggered rows. Keep the reticle open
 // between the upper pair. The same pose drives the remote silhouette.
 function fourArms(g,p,time,age,local,style){
   const w=Sim.base(p.weapon),s=p.swing,blade=Sim.stats[w].blade
   for(const side of [-1,1])for(const high of [0,1]){
     const i=(high?0:2)+(side>0?1:0),elapsed=p.hands?.ages[i]??2
     const pulling=w==='knife'&&p.hands?.next===i&&p.windup,pull=pulling?windup(p):0
     const u=s&&s.hand===i?ease(s.t/(s.windup+s.active)):0
     const reach=Math.sin(Math.PI*u),kick=1-ease(elapsed/.19)
     const dx=side*((high?.45:.23)-.115*reach+(high?-.059:.059)*pull)
     const y=(high?-.107:-.312)+.052*reach+.009*Math.sin(time*5+side+high)+.066*pull
     const z=.663+.28*reach-.084*kick-.079*pull
     const grip=local?[dx,y,z]:[dx*1.42,y*2+1.57,z-.11]
     const elbow=local?[side*(high?.66:.43),high?-.31:-.53,.142]:[side*(high?.68:.45),high?1.29:.74,.06]
     if(local)wrist(g,grip,elbow,side*.28,side)
     else{
       g.bar([.27*side,high?1.36:1.04,0],elbow,.128,.13,style.sleeve,2)
       g.bar(elbow,grip,.124,.127,style.forearm,2)
       g.box(...grip,.14,.15,.15,style.glove,2)
     }
     const pitch=w==='knife'?-.83-1.34*pull:blade?-.46+.33*reach:-.078-.19*kick
     g.group(grip,side*(blade?.19-.72*reach:-.135),pitch,side*(.17+.76*reach),local?.64:.9,()=>{
       if(w==='fan'){
         const flick=fanFlick(p,s?.hand===i?s:null,elapsed,time+i*.37)
         g.group([0,flick.lift,0],0,0,side*flick.twist,.85,()=>petalFan(g,flick.spread))
       }
       else if(w==='whip')lash(g,reach,side,time)
       else if(w==='knife'||w==='shuriken'){
         if(p.hands?.ammo[i]!==0&&elapsed>.084)weapon(g,w)
         if(pulling)readyGlint(g,p,time)
         return
       }
       else weapon(g,p.weapon)
       if(!blade&&elapsed<.052&&p.hands?.ages.indexOf(Math.min(...p.hands.ages))===i)flashCone(g,p.weapon,kick)
     })
   }
 }
 // After Hours weapons. The origin is the trigger hand. All four-arm
 // copies, the pickup and the opponent use the same rigid parts.
 function bauble(g,x,y,z,r,c,mat=2){
   const {sin,cos,PI}=Math
   for(let j=-3;j<3;j++){
     const a=j*PI/6,b=a+PI/6
     g.cyl(x,y+r*(sin(a)+sin(b))/2,z,r*cos(a),r*cos(b),r*(sin(b)-sin(a)),10,c,mat)
   }
 }
 function doubloon(g,r){
   g.cyl(0,0,0,r,r,r*.23,14,gold,2)
   for(const s of [-1,1]){
     g.cyl(0,r*s*.126,0,r*.83,r*.85,r*.035,14,'#9b4720',2)
     g.box(0,r*s*.15,0,r*1.01,r*.056,r*1.01,tones.coin,4,.785)
     g.box(0,r*s*.19,0,r*.35,r*.048,r*.35,leather,2,.785)
   }
 }
 function auger(g){
   const {PI,sin,cos}=Math
   g.cyl(0,0,.65,.155,.009,.58,10,silver,2,PI/2)
   for(const s of [-1,1]){
     const at=i=>{const a=i*PI/6,r=.145-i*.0056;return [s*r*cos(a),s*r*sin(a),.375+.0229*i]}
     for(let j=0;j<24;j++)g.bar(at(j),at(j+1),.044,.032,j%6?iron:tones.drill,j%6?2:4)
   }
 }
 // The ribs turn around one brass rivet. Accordion folds deepen as they
 // close, with a thickness offset so the steel tips stack in order.
 function petalFan(g,spread){
   const {sin,cos,PI}=Math
   const folded=1-Math.min(1,spread),step=.012+.136*spread
   const at=(j,r)=>{
     const angle=j*step,depth=(j%2?.019:-.019)*(1+.28*folded)+j*.004*folded
     return [r*sin(angle),depth,.076+r*cos(angle)]
   }
   barrel(g,0,0,-.023,.032,.29,leather)
   for(const z of [-.161,-.126,.01])barrel(g,0,0,z,.036,.014,gold)
   for(let j=-7;j<7;j++){
     const face=j%2
     for(const [a,b,k,m] of [[.18,.316,face?'#a5164d':'#d32860',0],[.316,.337,gold,2],
       [.337,.505,face?ivory:'#ffd5e1',0],[.505,.539,'#b71c52',2],[.539,.584,tones.fan,4]]){
       g.tri(at(j,a),at(j,b),at(j+1,b),k,m)
       g.tri(at(j+1,b),at(j+1,a),at(j,a),k,m)
     }
     if(face){
       const [x,y,z]=at(j,.428)
       g.group([x,y,z],j*step,0,0,1,()=>{
         for(let i=0;i<5;i++){
           const a=i*2*PI/5
           g.box(.026*sin(a),0,.026*cos(a),.019,.014,.037,'#eb275d',2,a)
         }
         g.box(0,0,0,.021,.022,.021,gold,2)
       })
     }
   }
   for(let j=-7;j<=7;j++){
     const edge=Math.abs(j)===7
     g.bar([0,0,.076],at(j,.588),edge?.025:.013,edge?.029:.016,edge?ebony:j%2?gold:'#6a2334',2)
     if(edge)g.bar(at(j,.467),at(j,.601),.028,.033,gold,2)
   }
   g.cyl(0,0,.076,.059,.059,.111,12,gold,2)
   g.cyl(0,0,.076,.032,.032,.124,8,'#871141',2)
   g.cyl(0,0,.076,.017,.017,.129,8,ivory,4)
 }
 function fanFlick(p,s,age,draw){
   // Snap through the first part of the cut, spring past the stops,
   // then fold back into the palm. Glide pins the whole fan open.
   const attack=!!s||age<Math.min(draw,1.96)
   const idle=draw%5.4-.103,t=s?s.t:attack?age:idle
   const open=ease((t-.016)/(attack?.066:.119)),close=ease((t-(attack?.273:1.73))/(attack?.162:.31))
   const spring=Math.sin(Math.PI*ease((t-(attack?.063:.108))/.126))
   // Preserve an open fan on the first cut. On landing, let the ribs
   // follow the wrist back to rest instead of folding in a single frame.
   const carry=attack&&t<.09&&(!s||s.index===1)?ease((idle-.016)/.119)*(1-ease((idle-1.73)/.31)):0
   const glide=p.fanned?ease(age/.084):ease((p.fanFold||0)/.19)
   const fold=Math.sin(Math.PI*(p.fanFold?1-glide:close))
   const spread=.045+.955*Math.max(glide,carry,open*(1-close))+.104*spring
   const snap=Math.sin(Math.PI*open)
   return {spread,
     twist:(p.fanned?0:.24*(1-spread))-.31*snap+.13*spring+.34*fold,
     lift:.069*snap+.034*spring-.029*fold}
 }
 function festivalWeapon(g,w,bodyOnly=false){
   const c=tones[w],B=g.box.bind(g),C=g.cyl.bind(g),L=g.bar.bind(g)
   const {sin,cos,PI}=Math
   const tube=(z,r,h,col=iron,m=2)=>barrel(g,0,0,z,r,h,col,m)
   const grip=(col=leather)=>{
     B(0,-.089,.005,.089,.23,.104,col,0,0,0,.23)
     B(0,-.181,-.021,.099,.037,.128,ebony,2,0,0,.23)
     B(0,-.093,.108,.03,.026,.12,iron,2)
     B(0,-.039,.163,.031,.111,.029,iron,2)
   }
   if(w==='coin'||w==='duo'){
     const pair=w==='duo',finish=pair?ivory:'#ffb52e',metal=pair?'#12637d':'#732e54'
     grip(metal)
     B(0,.006,.167,.123,.122,.47,metal,2)
     B(0,.071,.17,.098,.052,.478,finish,2)
     B(0,.103,.35,.022,.024,.039,c,4)
     B(0,.015,-.083,.084,.08,.052,ebony,2)
     B(0,.021,-.113,.032,.032,.014,c,4,0,.785)
     tube(.131,.091,.165,ebony)
     for(let j=0;j<6;j++)barrel(g,sin(j*1.047)*.079,cos(j*1.047)*.079,.136,.026,.133,finish)
     for(const s of [-1,1]){
       B(.043*s,.103,-.043,.024,.033,.051,ebony,2)
       B(.071*s,0,.302,.019,.032,.165,c,4)
       if(!pair)g.group([.092*s,.006,.065],0,0,PI/2,1,()=>doubloon(g,.083))
       else B(.068*s,.005,.245,.016,.066,.029,gold,2)
     }
     tube(.426,.064,.11,finish);tube(.489,.044,.02,ebony)
   }else if(w==='trident'){
     tube(.29,.035,1.02,'#176088')
     for(let j=0;j<6;j++)tube(j*.063-.164,.041,.016,gold)
     tube(.45,.039,.32,ebony);tube(.645,.056,.057,c,4)
     tube(.746,.069,.159,gold)
     for(let j=-1;j<=1;j++){
       L([0,0,.72],[j*.216,0,.842],.068,.053,gold,2)
       L([j*.216,0,.842],[j*.192,0,1.04],.047,.051,'#13a7b1',2)
       C(j*.19,0,1.155,.068,0,j?.34:.55,5,c,4,PI/2)
       if(j)L([j*.19,0,1.08],[j*.115,0,.98],.042,.043,ivory,2)
     }
     B(0,0,.818,.149,.11,.14,c,4,.785)
   }else if(w==='fan'){
     petalFan(g,1)
   }else if(w==='pan'){
     B(0,0,.18,.084,.06,.8,ebony,2)
     for(let j=0;j<5;j++)tube(j*.049-.065,.046,.026,'#d8442f')
     C(0,0,.68,.289,.346,.11,18,iron,2)
     C(0,.036,.68,.319,.35,.044,18,silver,2)
     C(0,.064,.68,.305,.321,.019,18,ebony,2)
     C(0,-.064,.68,.248,.269,.038,16,ebony,2)
     for(const s of [-1,1]){
       for(let j=0;j<5;j++)C(.081*sin(j*1.257),s*.082,.67+.081*cos(j*1.257),.091,.101,.019,9,ivory)
       C(0,s*.1,.68,.077,.074,.041,10,c,4)
     }
   }else if(w==='drill'){
     grip();tube(.157,.132,.429,'#d1451b')
     for(let j=0;j<4;j++)tube(-.066+j*.035,.141,.013,ebony)
     tube(.108,.141,.035,c,4);tube(.293,.149,.098,iron)
     tube(.349,.144,.035,gold)
     for(const s of [-1,1])B(.134*s,.035,.216,.044,.109,.216,'#ffc336',2)
     if(!bodyOnly)auger(g)
   }else if(w==='shuriken'){
     // Four swept points, bevelled on both faces around an open finger hole.
     for(let j=0;j<4;j++)g.group([0,0,0],j*PI/2,0,0,1,()=>{
       const tip=[.034,0,.207],left=[-.066,0,.066],right=[.066,0,.066]
       for(const side of [-1,1]){
         const ridge=[.022,side*.018,.081],y=side*.013
         g.tri(left,ridge,tip,'#d6eaf3',2)
         g.tri(right,ridge,tip,iron,2)
         g.tri(left,right,ridge,ebony,2)
         g.tri([.012,y,.081],[.037,y,.078],tip,c,4)
       }
       L([-.055,0,.044],[.055,0,.044],.032,.027,ebony,2)
       L([-.037,0,.031],[.037,0,.031],.009,.032,c,4)
     })
   }else if(w==='star'){
     for(let j=0;j<5;j++)g.group([0,0,0],j*PI*.4,0,0,1,()=>{
       L([.017,0,.068],[.089,0,.209],.074,.026,iron,2)
       for(const s of [-1,1]){
         g.tri([-.047,0,.073],[.086,s*.019,.175],[-.004,0,.327],silver,2)
         g.tri([.086,s*.019,.175],[.137,0,.109],[-.004,0,.327],c,4)
       }
     })
     C(0,0,0,.104,.104,.058,10,gold,2)
     C(0,0,0,.071,.071,.076,10,ebony,2)
     C(0,0,0,.03,.03,.079,6,c,4)
   }else if(w==='balloon'){
     grip('#238eaf')
     tube(.202,.105,.54,'#374cbb')
     for(let j=0;j<6;j++)tube(.112+.055*j,.115,.032,j%2?gold:c,j%2?2:4)
     C(0,0,.541,.083,.176,.12,12,'#e22469',2,PI/2)
     tube(.615,.183,.052,gold)
     tube(.644,.148,.019,ebony)
     for(const j of [-1,0,1]){
       const a=[j*.111,.239-.062*Math.abs(j),.107]
       L([0,.079,.14],a,.018,.027,ivory)
       bauble(g,...a,.082,j?j<0?blue:gold:c,2)
     }
   }else if(w==='hive'){
     grip();tube(.285,.117,.68,ebony)
     for(let i=0;i<6;i++)tube(.129+i*.086,.157-.007*i,.057,i%2?'#ce7412':gold)
     for(const s of [-1,1]){
       B(s*.128,.129,.202,.106,.026,.247,'#d1feff',2,.26*s,0,-.31)
       B(s*.076,.197,.105,.013,.02,.283,iron,2,s*.09,0,.53)
       B(s*.093,.273,-.021,.04,.041,.038,c,4)
     }
     for(let j=0;j<6;j++){
       const x=.085*sin(j*PI/3),y=.085*cos(j*PI/3)
       C(x,y,-.087,.047,.047,.037,6,iron,2,PI/2)
       C(x,y,-.11,.034,.034,.018,6,c,4,PI/2)
     }
     tube(.639,.103,.048,c,4);C(0,0,.71,.09,.026,.19,7,iron,2,PI/2)
   }else if(w==='pearl'){
     tube(.044,.038,.462,'#154174')
     for(const j of [-1,0,1])tube(.045+j*.149,.049,.038,gold)
     for(let j=-4;j<=4;j++){
       const a=j*.321
       L([0,0,.155],[.226*sin(a),.063,.304+.107*cos(a)],.068,.045,j%2?'#d8f4e9':'#859ce8')
     }
     bauble(g,0,.166,.294,.142,'#69d5d7')
     bauble(g,.036,.196,.273,.115,c,4)
     B(-.021,.212,.159,.041,.043,.019,ivory,4,.71)
     for(let j=0;j<10;j++){
       const a=j*.6283
       B(.165*sin(a),.164,.29+.165*cos(a),.083,.016,.019,gold,2,a)
     }
   }else if(w==='rod'){
     tube(.18,.043,.873,iron)
     for(let j=0;j<5;j++)tube(.033+j*.052,.049,.021,'#56347f')
     for(const s of [-1,1]){
       L([0,0,.29],[s*.162,0,.47],.057,.065,gold,2)
       L([s*.162,0,.47],[s*.095,0,.694],.043,.035,'#7234bc',2)
       C(s*.096,0,.75,.045,.003,.14,6,c,4,PI/2)
     }
     for(let j=0;j<6;j++)tube(.33+j*.047,.071,.016,j%2?c:gold,j%2?4:2)
     C(0,0,.63,.013,.079,.18,6,c,4,PI/2)
     C(0,0,.79,.079,.001,.16,6,c,4,PI/2)
   }else if(w==='prism'){
     grip()
     C(0,0,.281,.187,.138,.748,3,'#453775',2,PI/2)
     const rainbow=['#f73c74','#ffb037','#b1ff4d','#22ffcd','#1aaafa','#e555ff']
     for(let i=0;i<6;i++){
       const a=i*PI/3
       B(.145*sin(a),.145*cos(a),.24,.046,.039,.62,rainbow[i],4,0,-a)
       B(.143*sin(a),.143*cos(a),-.051,.084,.062,.17,iron,2,0,-a)
     }
     C(0,0,-.109,.094,.094,.038,3,c,4,PI/2)
     C(0,0,-.131,.051,.051,.022,3,ebony,2,PI/2)
     C(0,0,.687,.161,.161,.081,6,iron,2,PI/2)
     C(0,0,.79,.138,.019,.184,6,c,4,PI/2)
   }
 }
 function makeWeapon(g,type){
   if(['coin','balloon','trident','pearl','fan','star','shuriken','pan','hive','drill','duo','rod','prism'].includes(type))return festivalWeapon(g,type)
   if(['bass','whip','rapier','guitar','rings','camera'].includes(type))return encoreWeapon(g,type)
   if(type==='bloom')return gravebloom(g)
   // The other relics lie on a pad as they stand in the Codex.
   if(Object.hasOwn(Sim.relics,type))return relicPose(g,type)
   if(workshop.includes(type))return workshopGun(g,type)
   if(['wand','staff','scroll'].includes(type))return relic(g,type)
   if(type==='fish')return fish(g)
   if(type==='flail')return flail(g,.45,1,0)
   if(type==='hammer')return railHammer(g)
   if(fieldTools.includes(type))return fieldTool(g,type)
   const b=g.box.bind(g),tube=(...args)=>barrel(g,...args)
   if(type==='fists') return
   if(type==='flask')return firewater(g)
   if(type==='orbit'||type==='disc')return tool(g,type)
   if(type==='tome')return grimoire(g)
   if(type==='bomb')return cluster(g)
   if(type==='claymore')return claymore(g)
   if(type==='tnt')return tntBundle(g)
   if(type==='detonator')return detonator(g)
   if(type==='axe'||type==='knife')return edgeWeapon(g,type)
   if(['smg','rifle','sniper'].includes(type))return tactical(g,type)
   if(type==='sword'){
     tube(0,0,0,.042,.42,leather)
     for(let i=-3;i<4;i++)tube(0,0,i*.05,.047,.018,bronze)
     b(0,0,.2,.48,.075,.069,gold,2)
     for(let s of [-1,1]){
       b(.22*s,0,.245,.042,.07,.13,gold,2,s*.45)
       b(.057*s,0,.65,.033,.033,.88,silver,2)
       b(.024*s,0,.62,.012,.052,.68,tones.sword,4)
     }
     b(0,0,.65,.09,.045,.88,iron,2)
     for(let j=0;j<4;j++)b(0,0,.35+j*.114,.023,.059,.023,gold,2,.785)
     b(0,0,.22,.12,.098,.12,gold,2,Math.PI/4)
     b(0,.055,.22,.063,.02,.063,tones.sword,4,Math.PI/4)
     g.tri([-.074,0,1.09],[0,0,1.29],[.074,0,1.09],silver,2)
     return
   }
   b(0,-.1,0,.091,.24,.11,leather,0,0,0,.18)
   b(0,-.22,-.018,.102,.032,.131,gold,2)
   if(type==='pistol'){
     b(0,.004,.098,.126,.112,.36,iron,2)
     b(0,.068,.1,.12,.026,.335,silver,2)
     for(let s of [-1,1]){
       b(.051*s,.092,-.055,.022,.035,.038,ebony,2)
       b(.051*s,.092,-.076,.012,.014,.006,hot,4)
       b(s*.064,.027,.11,.014,.028,.29,gold,2)
       for(let i=0;i<4;i++) b(s*.066,.003,-.047+i*.025,.016,.072,.01,ebony,2)
     }
     tube(0,.003,.309,.055,.112,iron)
     tube(0,.003,.366,.063,.015,gold)
     b(0,.091,.26,.017,.033,.031,hot,4)
     b(0,0,-.085,.035,.046,.02,gold,2,0,.785)
   }else if(type==='shotgun'){
     b(0,-.05,-.14,.17,.14,.35,leather,0,0,0,-.23)
     b(0,0,.035,.25,.15,.21,gold,2)
     b(0,0,-.075,.213,.105,.026,iron,2)
     for(let s of [-1,1]){
       tube(s*.069,.019,.45,.067,.79,iron)
       tube(s*.069,.019,.81,.075,.08,ebony)
       for(let z of [.15,.65,.79])tube(s*.069,.019,z,.071,.028,gold)
       b(s*.07,.088,0,.026,.053,.101,silver,2)
       b(s*.064,.005,-.095,.03,.028,.012,hot,4)
     }
     b(0,.094,.78,.019,.038,.027,hot,4)
     b(0,-.056,.37,.19,.053,.31,leather,0)
   }else if(type==='rocket'){
     tube(0,0,.19,.148,.82,iron)
     for(let z of [-.17,.11,.44,.58]) tube(0,0,z,.168,.059,gold)
     for(let i=0;i<8;i++){
       let a=i*Math.PI/4
       b(.146*Math.sin(a),.146*Math.cos(a),.25,.06,.03,.56,'#b43716',2,0,-a)
     }
     tube(0,0,-.221,.15,.03,ebony)
     tube(0,0,-.24,.094,.02,hot,4)
     tube(0,0,-.254,.072,.024,iron)
     b(0,.21,.27,.07,.123,.072,iron,2)
     b(0,.265,.226,.016,.019,.01,hot,4)
   }else{
     tube(0,0,.08,.135,.32,iron)
     tube(0,0,.32,.072,.34,blue,4)
     for(let z of [0,.13,.175,.29,.4])tube(0,0,z,.15,.028,gold)
     for(let i=0;i<3;i++){
       let a=i*Math.PI*2/3
       g.group([0,0,0],0,0,a,1,()=>{
         b(0,-.16,.38,.085,.087,.46,iron,2)
         b(0,-.158,.58,.092,.099,.09,gold,2)
         b(0,-.104,.58,.055,.025,.063,blue,4)
       })
     }
     tube(0,0,-.09,.081,.032,gold);tube(0,0,-.11,.064,.018,blue,4)
   }
 }
 // Share the joint cross-sections between segments. A separate box at
 // each knuckle used to cut through the adjacent joints as they curled.
 const section=[[-.31,-.46],[.31,-.46],[.5,-.25],[.5,.25],[.31,.46],[-.31,.46],[-.5,.25],[-.5,-.25]]
 function digit(g,points,widths,colors,axis){
   const {unit,cross,sub,add}=Graphics
   const axes=points.slice(1).map((p,i)=>unit(sub(p,points[i])))
   let last
   for(let i=0;i<points.length;i++){
     const dir=i===0?axes[0]:i===axes.length?axes[i-1]:unit(add(axes[i-1],axes[i]))
     const normal=unit(cross(axis,dir)),right=cross(dir,normal)
     const ring=section.map(([u,v])=>points[i].map((x,k)=>x+widths[i]*(u*right[k]+v*normal[k])))
     if(last)for(let j=0;j<ring.length;j++){
       const next=(j+1)%ring.length
       g.quad(last[j],ring[j],ring[next],last[next],colors[i-1])
     }
     else for(let j=2;j<ring.length;j++)g.tri(ring[0],ring[j-1],ring[j],colors[0])
     last=ring
   }
   for(let j=2;j<last.length;j++)g.tri(last[0],last[j],last[j-1],colors[colors.length-1])
 }
 // Skin tones for the local player's first-person hands, or null for the
 // default wraps and gauntlets. view() sets it from the player's outfit.
 let bare=null
 // Empty hands. The local Y axis runs up the back of the hand from the wrist.
 // Each finger bends at three joints, closing on a punch and opening for a shove.
 function hand(g,base,s,curl,reach,brace,rock){
   const wrap=bare?bare.base:'#e2c7a2',skin=bare?bare.base:'#c37a50',tip=bare?bare.tip:'#df9563'
   const palm=bare?bare.base:'#6b4031',pad=bare?bare.crease:'#824b33',band=bare?bare.crease:'#bda182'
   const knuckle=bare?bare.base:leather,m=bare?2:0
   const elbow=[s*.41,-.53,.18]
   const cuff=blend(base,elbow,.32)
   g.bar(cuff,elbow,.106,.11,bare?bare.base:'#2b3742',m)
   if(bare)g.bar(base,cuff,.098,.098,bare.base,m)
   else for(let i=0;i<4;i++){
     const a=blend(base,cuff,i*.25),b=blend(base,cuff,(i+1)*.25)
     g.bar(a,b,.095+i*.003,.091+i*.004,i===2?'#aa886c':wrap,0)
   }
   const lean=-.39*s+.09*reach*s+.24*s*brace
   g.group(base,lean,.52+.41*reach-.30*brace,s*(.28+.30*reach-.43*brace)+rock,.95,()=>{
     const b=g.box.bind(g)
     // Tapered leather palm, thumb pad and three diagonal linen wraps.
     g.cyl(0,.049,0,.049,.064,.108,8,palm,m,0,0,.3927)
     b(-s*.022,.047,.017,.06,.074,.071,pad,m,0,s*.25)
     if(!bare)for(let j=0;j<3;j++){
       b(0,.022+.021*j,-.048-j*.002,.09+j*.006,.024,.009,j===1?band:wrap,0,0,s*(j===1?-.19:.14))
     }
     for(let i=0;i<4;i++){
       const u=i-1.5, length=[.091,.099,.092,.074][i], width=[.026,.027,.025,.022][i]
       const spread=s*u*(.165+.067*brace-.14*curl)
       const start=[s*u*.029,.095-.008*Math.max(0,i-1),-.02]
       const flex=.063+i*.057+curl*1.1-.16*brace
       const points=[start]
       let a=start,angle=flex
       for(let j=0;j<3;j++){
          if(j)angle+=curl*(j===1?1.42:1.08)+.18+i*.04-.10*brace
          const d=length*[.44,.32,.24][j]
          const end=[a[0]+Math.sin(spread)*d,a[1]+Math.cos(angle)*d,a[2]+Math.sin(angle)*d]
          if(j===2)points.push(blend(a,end,.75))
          points.push(end)
          a=end
       }
       digit(g,points,[1.06,1,.89,.81,.58].map(k=>width*k),[knuckle,skin,tip,bare?bare.nail:tip],[1,0,0])
     }
     const joint=[-s*(.085-.025*curl),.081,.043+.015*curl]
     const thumb=[-s*(.098-.083*curl),.122-.023*curl,.045+.032*curl]
     digit(g,[[-s*.032,.04,.018],joint,blend(joint,thumb,.83),thumb],
       [.047,.039,.033,.024],[bare?bare.crease:'#8d5337',skin,tip],[0,0,1])
   })
 }
 // Local space poses. Positive yaw moves the tip to the right; negative pitch raises it.
 const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
 const blend=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u)
 function wrist(g,pos,elbow,twist=0,side=1){
    const a=blend(pos,elbow,.32),b=blend(pos,elbow,.48)
    if(bare){
      // Bare forearm and a closed fist: knuckle rows and nails, no gauntlet.
      g.bar(pos,elbow,.105,.102,bare.base,2)
      g.group(pos,0,0,twist,1,()=>{
        g.box(0,0,0,.113,.119,.122,bare.base,2)
        for(let i=0;i<4;i++){
          g.box(side*.024,.043-i*.028,.038,.117,.024,.078,i%2?bare.crease:bare.base,2)
          g.box(side*.079,.043-i*.028,.014,.012,.017,.03,bare.nail,2)
        }
        g.box(-.05*side,.031,-.027,.045,.044,.1,bare.base,2,0,0,.63)
      })
      return
    }
    g.bar(pos,elbow,.109,.105,'#29232a',2)
    g.bar(a,elbow,.133,.122,'#334453',2)
    g.bar(a,b,.14,.131,gold,2)
    g.group(pos,0,0,twist,1,()=>{
      g.box(0,0,0,.119,.125,.128,'#392728',0)
      for(let i=0;i<4;i++){
         g.box(side*.022,.043-i*.028,.035,.123,.024,.082,'#633d2d',0)
         g.box(side*.083,.043-i*.028,.01,.025,.022,.064,bronze,2)
      }
      g.box(.06*side,.012,-.038,.04,.103,.1,iron,2)
      g.box(-.052*side,.031,-.029,.047,.046,.107,'#754d38',0,0,0,.63)
    })
 }
 // Grip (x,y,z) and wrist (yaw,pitch,roll). Keep the contact interval
 // bound to the simulation. The hands lead the edge during the windup
 // and the head carries on moving after the arms begin to slow.
 // Grip low and to the outside when travelling. Each guard has a
 // different pivot, leading hand and silhouette in both perspectives.
 const stances={
   trident:{low:[.33,-.292,.589,.087,-.51,.57],hold:-.14},
   fan:{low:[.395,-.298,.602,.35,-1.09,.23],hold:-.12},
   pan:{low:[.37,-.31,.59,.2,-.45,.84],high:[.14,-.25,.4,-.2,-1.25,.1],lift:.032,hold:-.136},
   drill:{low:[.41,-.29,.63,-.151,-.249,-.19],hold:-.15},
   whip:{low:[.36,-.258,.58,-.15,-.55,-.23],hold:-.13},
   rapier:{low:[.31,-.263,.56,-.147,-.34,-.46],high:[.246,-.155,.52,-.86,-.83,-.37],lift:.05,hold:-.144},
   guitar:{low:[.35,-.322,.626,.21,-.475,-.03],hold:-.144},
   rings:{low:[.244,-.247,.515,-.31,-.2,-.18],hold:-.14},
   sword:{low:[.345,-.313,.562,.053,-.437,-.36],high:[.275,-.21,.552,-1.12,-.411,-.74],lift:.037,roll:-.27,hold:-.136},
   axe:{low:[.382,-.321,.604,.174,-.433,-.41],high:null,hold:-.162},
   hammer:{low:[.415,-.35,.619,.249,-.375,-.30],high:[.327,-.187,.608,-1.465,-.206,-.09],lift:.032,roll:0,hold:.488},
   flail:{low:[.323,-.258,.615,-.03,-.52,-.25],high:[.275,-.12,.66,-1.334,.093,-.07],lift:.084,roll:.42,hold:.69},
   fish:{low:[.393,-.338,.586,.136,-.31,-.64],high:[.308,-.219,.678,-1.433,-.105,-1.51],lift:.021,roll:-.45,hold:.555}
 }
 function bladePose(s,guard=0,axe=s?.weapon==='axe',w=s?.weapon||(axe?'axe':'sword')){
    const stance=stances[w]||stances.sword,brace=ease(guard)
    const rest=blend(stance.low,stance.high||stance.low,brace)
    const turn=Math.sin(brace*Math.PI)
    rest[1]+=turn*(stance.lift||0)
    rest[5]+=turn*(stance.roll||0)
    if(!s||s.t>=s.total)return rest
    const {t,windup,active,total,heavy,counter}=s
    const side=s.side||1
    if(w==='rapier'||w==='rings'||w==='trident'||w==='drill'){
      const u=ease(t/windup)*(1-ease((t-windup-active*.53)/(total-windup-active*.53)))
      const extend=u*(s.blocked?.42:1)
      return blend(rest,[.093,-.102,counter?1.184:.963,-.046,-.05,.32*side],extend)
    }
    const wind=counter?[.31,-.146,.434,.72,-.31,-.18]:
      heavy?(axe?[.163,.15,.474,.26,-1.41,-1.34]:[.237,.104,.465,.48,-1.26,-.94]):
      axe&&side<0?[-.403,-.28,.493,-1.135,.198,.58]:
      axe?[.421,-.065,.469,1.23,-.32,-.62]:
      side===1?[.368,-.062,.457,.98,-.52,-.72]:[-.302,-.055,.471,-.99,-.24,.19]
    if(t<windup){
      const u=Math.max(0,t/windup)
      const pose=blend(rest,wind,ease(u))
      const load=Math.sin(Math.PI*u)**2
      pose[0]+=.046*side*load
      pose[1]-=(heavy?.087:.047)*load
      pose[2]-=(axe?.064:.039)*load
      pose[3]-=.126*side*load
      pose[4]+=(heavy?.248:.164)*load
      return pose
    }
    const end=counter?[-.154,-.18,.695,-.765,.104,.104]:
      heavy?(axe?[-.096,-.354,.784,-.201,.745,-1.29]:[-.15,-.315,.743,-.42,.572,-.78]):
      axe&&side<0?[.393,.037,.603,1.168,-.206,.12]:
      axe?[-.38,-.181,.585,-1.222,.046,-.19]:
      side===1?[-.315,-.225,.613,-1.054,.258,.043]:[.346,-.154,.59,1.03,.213,-.498]
    // A guard or wall truncates the arc at the actual collision fraction.
    const stop=s.blocked?Math.min(1,Math.max(0,s.stop??.5)):1
    const u=Math.min(stop,(t-windup)/active),a=Math.sin(Math.PI*u)
    const pose=blend(wind,end,.72*u+.28*ease(u))
    pose[0]+=(heavy?-.04:counter?-.079:axe?-.019*side:-.028*side)*a
    pose[1]+=(heavy?-.022:axe?.018:counter?.015:.051)*a
    pose[2]+=(counter?.304:axe?.229:.197)*a
    pose[4]+=(heavy?(axe?.606:.336):counter?.087:axe?(side<0?.035:.151):side>0?.128:.045)*a
    pose[5]+=(heavy?-.34:axe?.43*side:.312*side)*a
    const after=t-windup-stop*active
    if(after<=0)return pose
    const tail=total-windup-stop*active
    if(s.blocked){
      const bounce=ease(after/.073)
      const ring=Math.sin(after*87)*Math.exp(-after*17)
      pose[0]+=.073*side*bounce
      pose[1]+=.044*bounce
      pose[2]-=.096*bounce
      pose[3]+=side*(.215*bounce+.075*ring)
      pose[4]-=.166*bounce-.073*ring
      pose[5]+=.126*ring
      return blend(pose,rest,ease((after-.054)/(tail-.054)))
    }
    // Finish the cut, then roll the wrist below the sight line on the way back.
    const carry=heavy?(axe?.138:.091):axe?.084:.043
    const follow=1-(1-Math.min(1,after/carry))**3
    pose[0]-=(heavy?.021:.053)*side*follow
    pose[1]-=(heavy?.055:.061)*follow
    pose[2]-=(heavy?.088:.042)*follow
    pose[3]-=(heavy?.057:.149)*side*follow
    pose[4]+=(heavy?.191:.077)*follow
    pose[5]-=(axe?.221:.134)*side*follow
    const recovery=(after-carry)/(tail-carry)
    const v=ease(recovery)
    const r=blend(pose,rest,v),scoop=Math.sin(Math.PI*v)
    r[1]-=(heavy?.105:axe?.215:.19)*scoop
    r[2]-=(axe?.112:.074)*scoop
    // Carry the handle across first, raising the blade only as it settles.
    const across=ease(recovery/.82)
    r[0]=pose[0]+(rest[0]-pose[0])*across
    r[3]=pose[3]+(rest[3]-pose[3])*across+(heavy||axe?0:.22)*scoop
    const lift=ease((recovery-.52)/.48)
    r[4]=pose[4]+(rest[4]-pose[4])*lift+(heavy?.12:axe?.52:.45)*scoop
    r[5]+=side*(axe?.53:.34)*scoop
    // A diminishing kick as the grip catches the weight at ready.
    const catchUp=Math.sin(2*Math.PI*v)*scoop
    r[0]-=.036*catchUp
    r[4]+=.055*catchUp
    return r
 }
 function trail(g,s,axe,offset,tilt,jolt){
    if(!s||s.t<=s.windup)return
    const finish=s.windup+s.active*(s.blocked?s.stop??.5:1)
    const span=axe?.069:s.counter?.038:.052
    if(s.t>=finish+span)return
    // Taper both time and thickness at the end of the arc. Never extend
    // a trail past a wall or a parry. Use the same sway as the current hand.
    const stamp=Math.min(s.t,finish),fade=1-ease((s.t-finish)/span)
    const tail=Math.max(s.windup,s.t-span)
    const mod=Sim.style(s.weapon),tint=tones[s.weapon]||(axe?tones.axe:'#48e9ad')
    let previous
    for(let i=0;i<=7;i++){
      const u=i/7,t=stamp-(stamp-tail)*u
      const [x,y,z,ry,rx,rz]=bladePose({...s,t},0,axe)
      const at=(side,q)=>Graphics.add(Graphics.add([x,y,z],offset),Graphics.rotate([side,0,q],ry,rx-.13*jolt,rz+tilt))
      // The double axe's cutting surface lies to the side of the shaft.
      const edge=axe?(s.heavy?.309:-.309*(s.side||1)):mod==='quake'?-.26:-.043*(s.side||1)
      const outer=axe?.85:mod==='quake'?1.021:mod==='blink'?.78:1.218
      const width=(axe?.194:.342)*(1-.94*u)*fade
      const a=at(edge,outer),b=at(edge,outer-.135*width),c=at(edge,outer-width)
      if(previous){
        g.quad(previous.a,a,b,previous.b,i<4?'#fffcdc':tint,4)
        g.quad(previous.b,b,c,previous.c,i<3?tint:axe?'#b93824':'#26867b',4)
      }
      previous={a,b,c}
    }
 }
 function flashCone(g,type,life){
    if(life<=0)return
    const w=Sim.base(type),mod=Sim.style(type)
    let hotColor=mod?tones[type]:(w==='gravity'?'#9bfaff':'#fff3ae'),z={coin:.502,duo:.502,minigun:1.03,elephant:1.23,mortar:.69,pistol:.404,shotgun:.876,rocket:.639,gravity:.644,smg:.523,rifle:.826,sniper:1.23}[w]
    if(!z)return
    const x=w==='shotgun'&&mod!=='knell'?.069:0
    const r=(w==='smg'?.062:w==='rifle'||w==='pistol'||w==='coin'||w==='duo'?.099:.185)*Math.sqrt(life)
    for(let j=0;j<8;j++){
      const a=j*.7854+.28*life
      const tip=[x+Math.cos(a)*r*(j%2?.85:1.53),Math.sin(a)*r*(j%2?.85:1.53),z+r*(j%3+.66)]
      g.tri([x,0,z],[x+Math.cos(a-.6)*r*.39,Math.sin(a-.6)*r*.39,z+.054],tip,j%2?hotColor:w==='gravity'?blue:'#ff962e',4)
    }
    g.cyl(x,0,z+.115,r*.47,.001,.235,7,hotColor,4,Math.PI/2)
 }
 // The breech vents while the support hand retracts the loading sleeve.
 function breech(g,age,cycle){
   g.group([0,0,-.267],0,0,cycle*1.04,1,()=>g.instance('ratchet',m=>{
     barrel(m,0,0,0,.051,.012,ebony)
     for(let i=0;i<6;i++){
       const a=i*Math.PI/3
       m.box(.053*Math.cos(a),.053*Math.sin(a),-.006,.046,.017,.013,gold,2,0,a)
     }
     barrel(m,0,0,-.013,.022,.012,silver)
   }))
   g.group([0,0,.347-.145*cycle],0,0,0,1,()=>g.instance('loader',m=>{
     barrel(m,0,0,0,.173,.105,ebony)
     for(let i=-1;i<=1;i++)barrel(m,0,0,.034*i,.179,.014,i===0?gold:iron)
   }))
   for(const side of [-1,1]){
     g.box(.157*side,.065,-.031,.026,.065,.113,ebony,2)
     const u=ease(age/.061)*(1-ease((age-.17)/.23))
     g.box((.17+.032*u)*side,.065,-.031,.016,.053,.114,silver,2,0,side*u*.54)
     if(!u)continue
     for(let i=0;i<3;i++){
        const z=.005-i*.035
        g.bar([side*.16,.087,z],[side*(.17+.075*u),.093+u*(.055+.021*Math.sin(81*age+2*i)),z-.023],.011,.017,i===1?ivory:hot,4)
     }
   }
 }
 // The rotor accelerates for one turn after a discharge. The three
 // induction bands travel along the rails in the direction of the field.
 function coils(g,age,pull,time){
   const s=pull?-1:1,u=ease(age/.46),power=1-ease(age/.51)
   g.group([0,0,-.122],0,0,time*.8+s*u*Math.PI*2,1,()=>g.instance('rotor',m=>{
     barrel(m,0,0,0,.046,.014,ebony)
     for(let i=0;i<3;i++)m.group([0,0,0],0,0,i*2*Math.PI/3,1,()=>{
       m.box(0,.082,0,.031,.096,.022,iron,2,0,.16)
       m.box(.003,.102,-.013,.018,.046,.006,blue,4,0,.16)
     })
     barrel(m,0,0,-.009,.024,.015,'#e3ffff',4)
   }))
   for(let i=0;i<3;i++){
     const phase=(time*.3+s*u*2+i/3+2)%1
     const radius=.149+(.013+.059*power)*Math.sin(Math.PI*phase)
     g.group([0,0,.022+phase*.46],0,0,s*phase*2,radius,()=>g.instance('inductor',m=>{
       const at=a=>[Math.sin(a),Math.cos(a),0]
       for(let j=0;j<12;j++)m.bar(at(j*Math.PI/6),at((j+1)*Math.PI/6),.054,.05,j%4===0?'#e5ffff':blue,4)
     }))
   }
 }

 function wisp(g,t,c){
   g.group([0,0,0],t*7,.42,t*2,1,()=>g.instance('wisp-'+c,m=>{
     m.cyl(0,.07,0,.073,.001,.14,5,c,4)
     m.cyl(0,-.07,0,.001,.073,.14,5,ivory,4)
     for(let i=0;i<6;i++){
       const at=a=>[.115*Math.cos(a),0,.115*Math.sin(a)]
       m.bar(at(i*1.0472),at((i+1)*1.0472),.012,.012,c,4)
     }
   }))
 }
 function fuse(g,t){
   for(let i=0;i<6;i++){
     const u=(i*.51+t*6)%1,a=i*2.399+t
     g.bar([.032,.215,.01],[.032+u*.081*Math.cos(a),.216+u*.107,.01+u*.081*Math.sin(a)],.009,.008,i%2?hot:ivory,4)
   }
 }
 function cast(g,t,x,y,tilt,age,alt){
   const released=ease(age/.094)*(1-ease((age-.115)/.49)),c=alt&&released?blue:tones.tome
   const ward=alt?released:0
   const book=[x-.194+.085*ward,y-.268+.022*Math.cos(t*3)-.067*released+.148*ward,.659+.064*ward]
   wrist(g,[book[0]-.059,book[1]-.084,.58],[-.395,-.588,.21],.53,-1)
   g.group(book,.213-.22*ward,-.48-.625*ward,-.06+tilt,.9,()=>{
     weapon(g,'tome')
     // Turn a leaf on each cast.
     if(age<.52){
       const turn=Math.PI*ease(age/.52)
       g.group([0,.034,0],0,0,.19+turn*(1-.38/Math.PI),1,()=>{
         g.box(.11,0,0,.215,.006,.316,ivory,0)
         for(let i=-2;i<=2;i++)g.box(.11,0,i*.039,.16,.008,.013,'#4f224e',0)
       })
     }
     g.group([0,.138+.015*Math.sin(4*t),0],0,0,0,.5+.33*released,()=>wisp(g,t,c))
   })
   const palm=[.284+x-.172*released+.17*ward,y-.238+.086*released+.12*ward,.49+.328*released-.183*ward]
   hand(g,palm,1,.25*(1-released),released,.56,tilt-.36)
   for(let i=0;i<9;i++){
     const a=i*.698+t*2,r=.064+.091*released
     g.box(palm[0]+Math.cos(a)*r,palm[1]+.091+Math.sin(a)*r,palm[2]+.156,.011,.027,.012,c,4,0,a)
   }
 }
 const windup=p=>p.weapon==='knife'&&p.windup?ease(p.windup.t/Sim.stats.knife.windup):0
 // A fully drawn knife flares a star at its tip, then keeps a small
 // twinkle while it is held ready, so the throw reads as charged.
 function readyGlint(g,p,t){
   const held=p.weapon==='knife'&&p.windup?p.windup.t-Sim.stats.knife.windup:-1
   if(held< -1e-6)return
   const flare=1-ease(held/.32),size=.026+.075*flare*Math.sin(Math.PI*Math.min(1,held/.32+.25))+.007*Math.sin(t*23)
   g.group([0,0,.34],t*2.4,t*1.7,Math.PI/4,1,()=>{
     g.box(0,0,0,size*2.2,.008,.008,'#ffffff',4)
     g.box(0,0,0,.008,size*2.2,.008,'#ffffff',4)
     g.box(0,0,0,.008,.008,size*1.4,'#d8fff0',4)
     g.box(0,0,0,size*.7,size*.7,.008,'#bfffe2',4,0,Math.PI/4)
   })
 }
 function throwing(g,p,t,x,y,tilt,age,alt){
   const bomb=p.weapon==='bomb',flask=p.weapon==='flask',period=Sim.stats[p.weapon].cd
   const reach=ease(age/.073)*(1-ease((age-.084)/(period*.58)))
   const reset=ease((age/period-.27)/.27)*(1-ease((age/period-.54)/.46))
   // A short lob is underhand, the three-knife fan sweeps across the body.
   const lob=alt&&(bomb||flask),fan=alt&&!lob
   // A wound knife is drawn high and well back past the shoulder until it
   // releases.
   const pull=windup(p)
   const pos=[x+.247-(fan?.33:.158)*reach+.05*pull,y-.227+(lob?-.079:.142)*reach-.32*reset+.17*pull,
     .537+(lob?.187:.327)*reach+.03*pull]
   const holding=(age>=period*.54||pull>0)&&p.ammo!==0
   if(!holding)hand(g,[pos[0],pos[1]-.089,pos[2]],1,0,reach,.3,tilt+(lob?1.12:fan?-.72:0)*reach)
   else if(flask){
     wrist(g,[pos[0],pos[1]-.108,pos[2]],[.46,-.51,.17],tilt-.31)
     g.group(pos,.26+.032*Math.sin(t*3),-.07-.39*reset,tilt-.18,.81,()=>weapon(g,'flask'))
   }else if(bomb){
     wrist(g,[pos[0],pos[1]-.103,pos[2]],[.46,-.51,.17],tilt-.33)
     g.group(pos,-.38+.047*Math.sin(t*3),-.16+.29*reset,tilt,.795,()=>{weapon(g,'bomb');fuse(g,t)})
   }else{
     wrist(g,pos,[.46,-.51,.17],tilt-.33)
     g.group(pos,-.26+.38*pull,-.91-1.35*pull,-.45+tilt-.25*pull,1,()=>{weapon(g,'knife');readyGlint(g,p,t)})
   }
   if(!flask&&!bomb&&p.ammo>1){
     const spare=[x-.258+.126*reset,y-.257+.06*reset,.572]
     wrist(g,spare,[-.435,-.53,.17],.43,-1)
     for(let i=0;i<Math.min(2,p.ammo-1);i++)
       g.group([spare[0]+i*.04,spare[1],spare[2]],-.25+i*.57,-.44-i*.13,.23,.86,()=>weapon(g,'knife'))
   }
 }
 // Charges are set down low and ahead, then a fresh one comes up. With
 // TNT down the hand holds the detonator and the thumb drives the button.
 function planting(g,p,t,x,y,tilt,age){
   const w=p.weapon,period=Sim.stats[w].cd
   if(w==='tnt'&&p.wired){
     const press=ease(age/.05)*(1-ease((age-.09)/.2))
     const pos=[x+.24,y-.2-.03*press+.006*Math.sin(t*2.1),.52+.02*press]
     wrist(g,[pos[0],pos[1]-.09,pos[2]],[.44,-.52,.17],tilt-.2)
     // Tip the button toward the eye. A press jolts the box and sinks the button.
     g.group(pos,-.12,-.55+.12*press,tilt+.05,1.3,()=>{
       detonator(g)
       if(press)g.cyl(0,.075,.02,.03,.03,.012,10,'#ffb0a8',4)
       // The arming light blinks while the charge is live.
       if(Math.sin(t*9)>0)g.box(-.03,.079,-.034,.014,.006,.012,'#b8ffbf',4)
     })
     return
   }
   const reach=ease(age/.12)*(1-ease((age-.16)/(period*.5)))
   const rise=ease((age/period-.55)/.4)
   const holding=age>=period*.55&&p.ammo!==0
   const pos=[x+.22-.05*reach,y-.25-.26*reach-.25*(1-rise)*(age<period),.6+.2*reach]
   if(!holding||age<period*.55)hand(g,[pos[0],pos[1]-.05,pos[2]],1,.2,reach,.6,tilt+.5*reach)
   else{
     wrist(g,[pos[0],pos[1]-.07,pos[2]],[.44,-.52,.17],tilt-.25)
     g.group(pos,w==='tnt'?.35:-.1,-.2,tilt-.1,w==='tnt'?.95:1.2,()=>weapon(g,w))
   }
 }
 // The hand leads the muzzle on a draw. A swap first holsters the old
 // weapon, then brings the new one across the body from the opposite hip.
 // Nothing here extends the combat cooldown or delays a buffered attack.
 const carry={
   short:  {cant:-.48,drop:.075,tuck:.044,roll:.29,snap:.14},
   long:   {cant:-.49,drop:.059,tuck:.047,roll:.22,snap:.21},
   heavy:  {cant:-.28,drop:.042,tuck:.029,roll:.13,snap:.31},
   blade:  {cant:.16,drop:.038,tuck:.032,roll:-.23,snap:.21},
   thrown: {cant:.2,drop:.045,tuck:.043,roll:-.34,snap:.14},
   magic:  {cant:.08,drop:.052,tuck:.028,roll:-.13,snap:.26}
 }
 function handling(type){
   const w=Sim.base(type)
   if(w==='pistol'||w==='smg'||w==='duo'||w==='coin')return carry.short
   if(w==='rifle'||w==='sniper'||w==='shotgun'||w==='crossbow'||w==='elephant')return carry.long
   if(Sim.stats[w].blade||w==='fists')return carry.blade
   if(w==='bomb'||w==='flask'||w==='knife'||w==='star'||w==='shuriken'||w==='claymore'||w==='tnt')return carry.thrown
   if(w==='bloom'||w==='tome'||w==='wand'||w==='staff'||w==='scroll'||w==='rod'||w==='pearl')return carry.magic
   return carry.heavy
 }
 function carryPose(w,phase,switching,motion,swing){
   const h=handling(w),ads=motion.ads||0,age=motion.age??2
   // Conceal the handover below frame. Cancel it as soon as a shot,
   // a block or a blade windup actually begins.
   const ready=(1-ads)*(1-(motion.guard||0))*(1-(motion.bind||0))
   const holster=motion.holster
   const progress=1-ease(switching)
   const lift=(1-ease(progress/.79))*ready
   const settle=Math.sin(Math.PI*ease((progress-.49)/.51))*ready
   const side=motion.swapping&&!holster?-1:1
   const pace=motion.sprint||0
   const action=swing?1-ease(swing.t/(swing.windup||.05))+ease((swing.t-swing.total+.13)/.13):ease((age-.105)/h.snap)
   const run=pace*ready*action*(1-lift)
   const step=run*Math.sin(phase),sway=run*Math.cos(phase)
   const x=side*(.172*lift-.025*settle)+.026*sway
   const y=-.51*lift+.026*settle-h.drop*run-.012*run*Math.cos(phase*2)
   const z=.03*settle-.042*lift-h.tuck*run+.022*step
   const yaw=side*(.39*lift-.093*settle)+h.cant*run+.033*step
   const pitch=(h===carry.blade?.98:.53)*lift-.074*settle+.143*run+.03*step
   const roll=side*(.71*lift-.16*settle)+h.roll*run+.081*sway
   return {x,y,z,yaw,pitch,roll,run}
 }
 // Pass a mesh to reuse its storage every frame. It is reset first.
 function view(p,t,bob,kick,switching,sway,motion={},into=null){
   bare=Looks.limbs(Looks.of(p),teams[p.id]||teams[0]).skin
   const g=into?into.reset():new Graphics.Mesh(),w=Sim.base(p.weapon)
   if(p.cuffed){shackles(g,p,motion.clock||0,true);return g}
   if(p.relic?.drawn){
     holdRelic(g,p,motion.clock||0,true,bob*Math.sin(t))
     return g
   }
   const {age=2,roll=0,raise=0,ads=0,guard=0,clash=0,heavy=false,swing=p.swing}=motion
   if(!motion.holster){
     if(age<.3||swing||p.guard||p.bind)switching=0
     if(switching&&motion.previous){
       // 42 ms of the 167 ms swap, before the new grip rises into view.
       if(switching>.75)return view(motion.previous,t,bob,0,(1-switching)*4,sway,
         {...motion,previous:null,holster:true,swing:null,ads:0,age:2})
       switching/=.75
     }
   }
   const carry=carryPose(w,t,switching,motion,swing)
   const tilt=(motion.tilt||0)+carry.roll
   const walk=(1-ads)*bob
   const dx=Math.sin(t)*.014*walk-sway*(1-ads)+(motion.shift||0)*(1-ads)+carry.x
   const dy=Math.cos(t*2)*.009*walk+carry.y+raise*(1-ads)
   const jolt=Math.sin(Math.PI*clash)
   if(p.arms){
     g.group([dx,dy,carry.z],carry.yaw,carry.pitch,tilt,1,()=>fourArms(g,p,motion.clock||0,age,true))
     return g
   }
   if(w==='duo'){
     for(const side of [-1,1]){
       const firing=heavy||side===(p.leftGun?-1:1)
       const rise=firing?(1-ease(age/(heavy?.32:.16))):0
       const grip=[side*(.271+.04*rise)+dx,-.227+.068*rise+dy+.033*side*Math.sin(t)*walk,.635-.088*rise+carry.z]
       wrist(g,[grip[0],grip[1]-.094,grip[2]],[side*.41,-.505,.23],side*.12+tilt,side)
       g.group(grip,-side*.134+carry.yaw,-.085-.39*rise+carry.pitch,tilt+side*(.14+.39*rise),.9,()=>{
         weapon(g,w)
         if(firing){
           flashCone(g,w,1-age/.053)
           g.emitter=g.transform([0,0,.502])
         }
       })
     }
     return g
   }
   if(w==='rings'&&!p.bind){
     const guardBurst=heavy?Math.sin(Math.PI*ease(age/.35)):0
     for(const side of [-1,1]){
       const jab=swing?.side===side?Math.sin(Math.PI*ease(swing.t/(swing.windup*2+swing.active))):0
       const raise=swing?.heavy?jab*.2:0
       const grip=[side*(.291-.194*jab)+dx,-.234+.127*jab+.083*guardBurst+raise+dy,.571+.38*jab+.139*guardBurst+carry.z]
       wrist(g,grip,[side*.41,-.495,.23],side*.16,side)
       g.group(grip,-side*(.37-.34*jab),-.18-.25*raise,side*(.26-.57*jab),.88,()=>weapon(g,w))
     }
     return g
   }
   if(w==='fists'){
     const u=swing?Math.min(1,swing.t/(swing.total||.42)):0
     const load=ease(u/.114)*(1-ease((u-.114)/.139))
     const reach=ease((u-.093)/.175)*(1-ease((u-.283)/(swing?.shove?.576:.449)))
     const phase=motion.clock||0
     for(const s of [-1,1]){
       const attack=s===1||swing?.shove?reach:0
       const curl=s===1&&!swing?.shove?ease(u/.14)*(1-ease((u-.48)/.49)):0
       const brace=Math.max(0,s*(motion.wall||0))*(1-attack)
       const open=swing?.shove?attack:0
       const pull=s===1||swing?.shove?load:.46*reach
       const x=(.278-.191*attack+.042*open+.145*brace+.027*pull)*s+dx
       const y=-.339+dy+.177*attack+.10*brace+(.024+.076*carry.run)*s*Math.sin(t)*walk+.007*Math.sin(phase*2.9+s)
       const z=.537-.062*pull+.328*attack+(.043+.084*carry.run)*s*Math.cos(t)*walk+.037*brace
       hand(g,[x,y,z],s,curl+.27*carry.run,attack,brace+open,tilt+.034*Math.cos(phase*2.7+s))
     }
   }else if(w==='shuriken'){
     const flick=ease(age/.048)*(1-ease((age-.048)/.13)),draw=ease((age-.068)/.103)
     const grip=[dx+.31-.17*flick,dy-.272+.069*flick,.53+carry.z+.24*flick]
     hand(g,grip,1,.64*draw,flick,1-draw,tilt+.31-.75*flick)
     if(draw&&p.ammo!==0)g.group([grip[0]+.012,grip[1]+.137,grip[2]+.109],.33,-1.04+carry.pitch,tilt+.22,.83*draw,()=>{
       g.group([0,0,0],.53+1.3*(1-draw),0,0,1,()=>weapon(g,w))
     })
   }else if(w==='star'){
     const fling=ease(age/.089)*(1-ease((age-.089)/.38)),draw=ease((age-.24)/.31)
     const grip=[dx+.32-.19*fling,dy-.264+.091*fling,.562+carry.z+.28*fling]
     hand(g,grip,1,.64*draw,fling,1-draw,tilt+.26)
     if(draw&&p.ammo!==0)g.group([grip[0]+.023,grip[1]+.18,grip[2]+.14],.38,-1.18+carry.pitch,tilt,.767*draw,()=>{
       g.group([0,0,0],(motion.clock||0)*1.6+7*draw,0,0,1,()=>weapon(g,w))
     })
   }else if(w==='claymore'||w==='tnt'){
     planting(g,p,motion.clock||0,dx,dy,tilt,age)
   }else if(w==='tome'){
     cast(g,motion.clock||0,dx,dy,tilt,age,heavy)
   }else if(w==='knife'||w==='bomb'||w==='flask'){
     throwing(g,p,motion.clock||0,dx,dy,tilt,age,heavy)
   }else if(w==='bloom'){
     const now=motion.clock||0,age=p.bloom?.age||0,{windup,stream}=Sim.stats.bloom
     const snap=ease((age-windup+.16)/.16),load=ease(age/(windup-.16))*(1-snap)
     const fire=snap*(1-ease((age-windup-stream)/.48))
     const grip=[dx+.29-.094*fire,dy-.24+.065*load+.045*fire,.56+carry.z-.13*load+.21*fire]
     g.group(grip,-.14+carry.yaw-.1*load,-.21+carry.pitch-.64*load+.15*fire,
       tilt-.17-.52*load+.023*fire*Math.sin(now*53),1,()=>{
       bloomPose(g,p,now)
       g.emitter=g.transform([0,0,.76])
     })
     wrist(g,grip,[.43,-.5,.175],tilt-.3)
     hand(g,[dx-.25+.13*load,dy-.31+.19*load+.12*fire,.52+.12*fire],-1,.4,load,.52,tilt+.32)
   }else if(['wand','staff','scroll','rod','pearl'].includes(w)){
     const clock=motion.clock||0,scroll=w==='scroll',wand=w==='wand'
     const cast=ease(age/.067)*(1-ease((age-.067)/(scroll?.63:wand?.26:.39)))
     const sweep=Math.sin(Math.PI*ease(age/(scroll?.58:wand?.24:.37)))*(heavy?-1:1)
     const grip=[dx+.29-.14*cast+(scroll?-.19:wand?.091:-.047)*sweep,
       dy-.22+.071*cast+(wand?.065:-.035)*sweep,.59+(heavy?-.06:.185)*cast+carry.z]
     const yaw=(w==='rod'||w==='pearl'?.11:-.149)-.136*cast+carry.yaw+(wand?.33:scroll?.42:.13)*sweep+(wand?.075:0)*(1-cast)
     const pitch=-(scroll?.56:wand?.47:.67)+cast*(scroll?.16:heavy?-.247:.49)+carry.pitch
     g.group(grip,yaw,pitch,tilt-.11+.24*cast+(scroll?.86:wand?-.52:.39)*sweep,scroll?.84:w==='pearl'?.8:1,()=>{
       weapon(g,w)
       const tip=w==='pearl'?[0,.166,.294]:[0,0,scroll?-.1:wand?.674:.936]
       g.emitter=g.transform(tip)
       for(let j=0;j<7;j++){
         const a=clock*3+j*.899,r=.091+cast*.16
         g.box(Math.sin(a)*r,tip[1]+Math.cos(a)*r,tip[2],.029,.026,.029,tones[w],4,a)
       }
     })
     wrist(g,[grip[0],grip[1]-(scroll?.125:0),grip[2]],[.42,-.499,.164],tilt-.29)
     hand(g,[dx-.24,dy-.231+.055*cast,.591+.18*cast],-1,.27,cast,.51,tilt+.38)
   }else if(Sim.stats[w].blade){
     const axe=w==='axe'||w==='hammer'||w==='guitar'
     const bind=Math.min(1,motion.bind||0),now=motion.clock||0
     const pose=bladePose(swing,guard,axe,w)
     const flick=w==='fan'&&fanFlick(p,swing,age,motion.drawAge??now)
     if(flick){
       pose[1]+=flick.lift;pose[3]-=.64*flick.twist
       pose[4]+=.35*flick.twist;pose[5]+=flick.twist
     }
     if(heavy&&age<.4&&Sim.stats[w].special){
       const k=Math.sin(Math.PI*age/.4)
       pose[0]-=.18*k;pose[1]+=.12*k;pose[2]+=.22*k
       pose[3]-=k*(w==='guitar'?1.37:.14)
     }
     const [x,y,z,yaw,pitch,rz]=blend(pose,[.238,-.174+.009*Math.sin(now*83),.529,-1.117,-.423,-.66+.031*Math.sin(now*68)],bind)
     const ry=yaw+carry.yaw,rx=pitch+carry.pitch
     const brace=ease(guard)
     const grip=[x+dx*(1-.76*brace),y+dy*(1-.74*brace)-jolt*.027,z+carry.z-jolt*(.055+.042*brace)]
     g.group(grip,ry,rx-.13*jolt,rz+tilt,1,()=>{
        if(flick)return g.group([0,0,0],0,0,0,.85,()=>petalFan(g,flick.spread))
        if(w==='flail'){
          const extend=swing?Math.sin(Math.PI*ease(swing.t/(swing.windup*2+swing.active))):0
          return flail(g,Math.max(guard,bind,extend),swing?.side||1,now)
        }
        if(w==='whip'){
          const u=swing?Math.sin(Math.PI*ease(swing.t/(swing.windup*2+swing.active))):heavy?Math.sin(Math.PI*ease(age/.4)):0
          g.emitter=g.transform([0,0,.23])
          return lash(g,u,swing?.side||1,now)
        }
        if(w==='drill'){
          g.instance('drill-shell',m=>festivalWeapon(m,w,true))
          g.group([0,0,0],0,0,now*(swing?47:4),1,()=>g.instance('auger',auger))
          return
        }
        if(w==='fish')return fish(g,now)
        weapon(g,p.weapon)
        if(w!=='sword')return
        g.box(0,0,-.218,.105,.106,.095,gold,2,0,.785)
        g.box(0,0,-.259,.077,.079,.045,tones.sword,4,0,.785)
     })
     if(p.weapon==='stormcaller')g.emitter=Graphics.add(grip,Graphics.rotate([0,0,.48],ry,rx-.13*jolt,rz+tilt))
     const arc=(x-.268)*.21
     wrist(g,grip,[.45+arc,-.56+.12*(y+.232),.17],-.33+.38*rz)
     const support=axe||bind>.2?1:swing?.heavy?
       ease(swing.t/(swing.windup*.57))*(1-ease((swing.t-swing.total+.13)/.13)):guard
     if(support>.001){
       // Slide the support hand up the haft as the right arm raises it.
       const start=axe?-.162:-.137
       const hold=start+(stances[w].hold-start)*brace
       const anchor=Graphics.add(grip,Graphics.rotate([0,0,hold],ry,rx-.13*jolt,rz+tilt))
       const left=blend([-.27,-.56,.41],anchor,support)
       wrist(g,left,[-.28+arc,-.525,.155],.27+.29*rz,-1)
     }
     if(bind<.05&&w!=='rings'&&w!=='whip')trail(g,swing,axe,[dx,dy-jolt*.027,-jolt*.055],tilt,jolt)
   }else{
     const big=['bass','balloon','hive','prism'].includes(w)||workshop.includes(w)||fieldTools.includes(w)||w==='rocket'||w==='gravity'||w==='orbit'||w==='disc'
     const mag=w==='pistol', shot=w==='shotgun',pump=shot?Math.sin(Math.PI*ease((age-.19)/.41)):0
     const sniper=w==='sniper',smg=w==='smg',rifle=w==='rifle',modern=smg||rifle||sniper
     if(sniper&&ads>=.86)return g
     const f=sniper?.704:modern?.82:big?.77:shot?.81:.87
     const rest=modern?[sniper?.26:.206,sniper?-.259:-.224,sniper?.794:.679,-.148,-.076,-.101]:[big?.307:.221,-(big?.275:.212),big?.747:shot?.645:.553,-.158,-(big?.068:.106),-.065]
     const sight=modern?[0,-(sniper?.206:.17)*f,sniper?.513:.619,0,0,0]:[0,-(mag?.108:shot?.117:w==='elephant'?.176:w==='crossbow'?.156:.272)*f,mag?.49:shot?.59:.712,0,0,0]
     if(p.weapon==='knell')sight[1]=-.158*f
     if(p.weapon==='rime')sight[1]=-.132*f
     let [x,y,z,ry,rx,rz]=blend(rest,sight,ads)
     const rocket=w==='rocket',pull=w==='gravity'&&heavy,elephant=w==='elephant',bow=w==='crossbow'
     const cycle=rocket?ease((age-.11)/.19)*(1-ease((age-.42)/.17)):0
     const draw=pull?ease(age/.16)*(1-ease((age-.16)/.28)):0
     const strength=elephant?1.62:w==='minigun'?.165:w==='blower'||w==='microwave'?.09:w==='mortar'?1.42:w==='storm'?.46:w==='chrono'?.21:smg?.27:rifle?.397:sniper?1.22:mag?.71:shot?(heavy?1.28:1):rocket?1.16:pull?-.78:bow?.33:1.03
     // The weapon moves back first. The muzzle rises a few frames later,
     // then settles past the resting angle as the support arm catches it.
     const after=shot||sniper||elephant||rocket||w==='mortar'?.275:mag?.143:rifle||smg?.072:.186
     const shoulder=1-ads*.55
     const surge=(1-ease(age/after))*strength*shoulder
     const k=kick*strength*shoulder*.77+.23*surge
     const rise=surge*ease(age/(after*.3))
     const catchUp=strength*shoulder*Math.sin(Math.PI*ease((age-after*.52)/after))
     const bolt=sniper||elephant?boltAction(age,elephant):null
     const cock=bow?ease((age-.06)/.13)*(1-ease((age-.41)/.19)):0
     const crank=(cycle+(bolt?.grasp||0)+cock)*(1-.87*ads)
     const pos=[x+dx+.018*k*roll-.061*draw-.063*crank,
       y+dy+.038*k+.025*rise-.019*catchUp-.025*pump-.038*crank,
       z+carry.z-.117*k-.107*draw+.021*catchUp]
     ry+=.033*k*roll+carry.yaw+.064*crank
     rx+=-.202*k-.144*rise+.069*catchUp+.115*pump+carry.pitch+.085*crank-.095*draw
     rz+=.113*roll*k+tilt*(1-ads)-.21*pump+(bolt?.38:-.24)*crank+.32*draw
     if(w==='minigun'||w==='microwave'||w==='blower'){
       const pulse=1-ease(age/.157),phase=(motion.clock||0)*49
       const intake=w==='blower'&&heavy
       // Thrust pushes out. Vacuum pulls the nose forward against the wrist.
       pos[2]+=(intake?.113:-.047)*pulse
       pos[1]+=.007*Math.sin(phase)*pulse
       rz+=((intake?.26:w==='microwave'&&heavy?-.35:-.087)+.025*Math.cos(phase))*pulse
     }
     if(w==='tow'||w==='disc'||w==='storm'||w==='tar'||w==='spring'||w==='chrono'||w==='orbit'){
       const travel=Math.sin(Math.PI*ease(age/Sim.stats[w].cd))
       if(w==='tow'){
         pos[2]+=(heavy?.166:-.103)*travel
         ry+=(heavy?-.146:.162)*travel
       }else if(w==='disc'){
         rz-=(heavy?.68:.34)*travel
         pos[0]-=.096*travel
       }else if(w==='storm'){
         rz+=travel*(heavy?.77:.128)*Math.sin(58*age)
       }else if(w==='tar'||w==='spring'){
         rx+=w==='spring'?Math.sin(38*age)*.18*travel:.22*travel
         pos[2]-=.087*travel
       }else{
         rz+=(w==='chrono'?.63:-.56)*travel
         pos[1]-=.079*travel
       }
     }
     const pt=a=>Graphics.add(pos,Graphics.rotate(Graphics.mul(a,f),ry,rx,rz))
     let knob
     const emitter={balloon:[0,0,.65],prism:[0,0,.87],coin:[0,0,.5],hive:[0,0,.8],camera:[0,0,.45],bass:[0,0,.72],storm:[0,.036,.702],microwave:[0,0,.935],blower:[0,0,.967],tow:[0,0,.63],gravity:[0,0,.64]}[w]
     if(emitter)g.emitter=pt(emitter)
     if(p.weapon==='rime')g.emitter=pt([0,0,.41])
     if(p.weapon==='knell')g.emitter=pt([0,-.033,.855])
     g.group(pos,ry,rx,rz,f,()=>{
       // Fixed barrel, reciprocating slide, and aligned front/rear sights.
       if(p.weapon==='rime'){
         weapon(g,p.weapon)
         const pulse=.026+.008*Math.cos(8*(motion.clock||0))
         g.box(0,0,.373,pulse,pulse,pulse,ivory,4,.55,(motion.clock||0)*4)
       }else if(mag){
         barrel(g,0,.003,.304,.049,.195,ebony)
         barrel(g,0,.003,.38,.058,.035,gold)
         g.group([0,0,-.093*Math.sin(Math.PI*ease(age/.114))],0,0,0,1,()=>weapon(g,p.weapon))
         g.box(0,-.052,.09,.101,.046,.173,iron,2)
       }else{
         if(w==='minigun'||bow||elephant){
           g.instance('frame-'+w,m=>workshopGun(m,w,true))
           if(w==='minigun')g.group([0,0,0],0,0,motion.rotor??(motion.clock||0)*22*(p.spin||0),1,()=>g.instance('spindle',spindle))
           else if(bow)stringBow(g,age,p.ammo!==0)
           else knob=lever(g,bolt.lift,bolt.slide)
         }else if(w==='disc'){
           g.instance('ripsaw-frame',m=>tool(m,w,false))
           const load=ease(age/.39)
           if(p.ammo!==0&&load>.01)g.group([0,.065,.194+.159*load],(motion.clock||0)*9+5*(1-load),0,0,.81*load,()=>g.instance('flying-saw',discBlade))
         }else weapon(g,p.weapon)
         if(w==='camera'&&age<.11)g.box(-.052,.152,.109,.255,.145,.064,ivory,4)
         if(w==='bass')for(let i=0;i<5;i++){
           const h=.013+.08*(1-ease(age/.37))*(.6+.4*Math.cos(age*52+i))
           g.box((i-2)*.048,.19+h/2,.094,.023,h,.085,i%2?tones.bass:blue,4)
         }
         if(w==='storm'){
           const t=motion.clock||0
           const at=i=>[(i-4)*.045,.036+.051*Math.sin(i*25.7+t*46),.69+.066*Math.sin(i*7+t*36)]
           for(let i=0;i<8;i++)g.bar(at(i),at(i+1),.011,.012,i%2?ivory:tones.storm,4)
         }
         if(w==='chrono'){
           const turn=(motion.clock||0)*2+5*(1-ease(age/.41))
           for(let i=0;i<10;i++)g.box(.179*Math.cos(turn+i*.628),.032*Math.sin(i*.628),.343+.179*Math.sin(turn+i*.628),.024,.024,.024,tones.chrono,4,turn)
         }
         if(w==='orbit'){
           const turn=(motion.clock||0)*2+2*(1-ease(age/.56))
           for(const sign of [-1,1])g.group([0,0,.421],0,.42*sign,turn*sign,1,()=>{
             const v=i=>[.129*Math.sin(i*Math.PI/6),.129*Math.cos(i*Math.PI/6),0]
             for(let i=0;i<12;i++)if(i%3)g.bar(v(i),v(i+1),.009,.009,tones.orbit,4)
           })
         }
         if(modern){
           const slide=sniper?bolt.slide:Math.sin(Math.PI*ease(age/.064))
           g.box(.075,.014,.106-.196*slide,.029,.051,.109,ebony,2)
           if(sniper)knob=lever(g,bolt.lift,slide,true)
         }
         if(shot){
           for(let j=0;j<9;j++)g.box(0,-.069,.29+j*.028-pump*.123,.233,.089,.024,j%2?'#583226':'#9f5432',0)
           for(let s of [-1,1])g.box(.037*s,.101,.036,.013,.019,.034,ivory,4)
         }
         if(w==='gravity')coils(g,age,pull,motion.clock||0)
         if(rocket){
           breech(g,age,cycle)
           for(let s of [-1,1]){
             g.box(.083*s,.228,.1,.019,.165,.044,gold,2)
             g.box(.069*s,.273,.087,.022,.006,.069,hot,4)
           }
           g.box(0,.312,.1,.18,.019,.044,iron,2)
         }
       }
       if(!pull)flashCone(g,p.weapon,1-age/(rocket?.095:shot?.064:.046))
     })
     const grip=[0,-.135,0]
     if(knob){
       const hand=blend(grip,knob,bolt.grasp)
       hand[0]+=.086*Math.sin(Math.PI*bolt.grasp)
       wrist(g,pt(hand),[.392,-.531,.12],rz-.63*bolt.grasp)
     }else wrist(g,pt(grip),[.392,-.531,.12],rz)
     if(w==='coin'){
       const flick=heavy?Math.sin(Math.PI*ease(age/.34)):0
       hand(g,[dx-.26+.154*flick,dy-.35+.223*flick,.59+.129*flick],-1,.47,flick,.25+.66*flick,tilt+.34)
     }else if(!mag){
       const support=[-.05,big?-.176:-.115,rocket?.347-.145*cycle:smg?.256:.422-pump*.123]
       const pullBack=bow?ease((age-.139)/.324):0
       const hand=bow?blend(support,[-.052,.114,.482-.538*pullBack],cock):support
       if(bow)hand[0]-=.086*Math.sin(Math.PI*cock)
       wrist(g,pt(hand),[-.295,-.489,.22],rz+.34-.87*cock,-1)
     }
     const eject=sniper?age-.402:elephant?age-.303:shot?age-.308:age
     if((mag&&p.weapon!=='rime'||shot||modern||elephant||w==='minigun')&&eject>=0&&eject<.37){
       const a=eject
       for(let i=0;i<(shot&&heavy?2:1);i++){
         const q=pt([.072+a*(2.9+i*1.1),.035+1.63*a-7.6*a*a,.092-a*.52])
         g.group(q,a*30,a*40,i+a*10,shot?1.5:elephant?1.8:1,()=>{
           barrel(g,0,0,0,.014,.067,shot?'#ad281c':gold)
           barrel(g,0,0,-.032,.016,.014,ivory)
         })
       }
     }
   }
   return g
 }
 // Position the held weapon and both wrists in chest space. Same timing
 // as the local model, without transmitting any extra pose data.
 function remoteCarry(p,reaction,walk){
   const w=Sim.base(p.weapon),h=handling(w),age=reaction.shotAge??2
   const aim=p.aim||0,run=p.sprinting?(1-aim)*ease((age-.11)/h.snap):0
   const lift=(1-ease((reaction.drawAge??2)/.145))*(1-aim)*ease(age/.1)
   const kick=(1-ease(age/(h===carry.short?.115:.25)))*(w==='elephant'||w==='mortar'?1.5:h===carry.short?.64:1)
   const cast=h===carry.magic||h===carry.thrown
   const reach=cast?ease(age/.072)*(1-ease((age-.072)/.25)):0,pull=windup(p)
   const hold=[.07+.105*lift+.039*walk*run+.14*pull,1.275+.081*aim-.18*run-.32*lift+.065*reach+.52*pull,
     .49-.085*kick+.22*reach-.62*pull]
   const yaw=h.cant*run+.44*lift,rx=-p.pitch-.154*kick+.26*run+.52*lift,rz=.44*lift+h.roll*run
   const point=v=>Graphics.add(hold,Graphics.rotate(v,yaw,rx,rz))
   const pump=w==='shotgun'?.123*Math.sin(Math.PI*ease((age-.19)/.41)):0
   const hand=point([.017,-.106,0])
   const left=cast||w==='pistol'?[-.21,1.155+.06*reach,.388+.12*reach]:point([-.083,-.11,.284-pump])
   return {hold,yaw,rx,rz,hand,left,age}
 }
 // Plating is worn as a steel vest over any outfit. It sheds the belly
 // plate and pauldrons as armour drains, then breaks off at zero.
 function vest(g,armor){
   const plate='#9fb3dd',edge='#4a5878'
   for(const z of [1,-1]){
     g.box(0,.02,.232*z,.6,.36,.05,plate,2)
     g.box(0,.205,.236*z,.42,.05,.055,edge,2)
     if(armor>13)g.box(0,-.245,.196*z,.5,.27,.05,plate,2)
   }
   for(const s of [-1,1]){
     g.box(.302*s,-.06,0,.04,.5,.47,edge,2)
     g.box(.2*s,.12,.26,.045,.045,.02,gold,2)
     if(armor>26)g.box(.36*s,.215,0,.27,.075,.45,plate,2,0,0,-.28*s)
   }
 }
 // Bake a petrified pose into one mineral palette. Keep the exact joints,
 // helmet and silhouette under the crust, including an enlarged grunt.
 let rock
 function statue(g,p,draw){
   rock??=new Graphics.Mesh()
   draw(rock.reset())
   const data=rock.packed()
   const palette=['#403d53','#605f78','#838199','#989ca8','#b4bdc1']
   const xyz=i=>[data[i],data[i+1],data[i+2]]
   for(let i=0;i<data.length;i+=30){
     const brightness=data[i+6]+data[i+7]+data[i+8]
     const layer=Math.floor(data[i+1]*8+data[i]*.4+data[i+2]*.3)
     const tone=Math.min(4,Math.floor(.55+brightness*1.18+(layer&1)*.76))
     g.tri(xyz(i),xyz(i+10),xyz(i+20),palette[tone],0)
   }
   g.group([p.x,p.y,p.z],p.yaw,0,0,(p.scale||1)*(p.grunt?Sim.gruntScale:1),()=>{
     for(let i=0;i<8;i++){
       const a=i*Math.PI/4
       g.cyl(.258*Math.sin(a),.145,.244*Math.cos(a),.131,.027,.28+i%3*.11,5,palette[1+i%3],0,.119,.23*Math.sin(a))
       g.box(.33*Math.sin(a),.132,.31*Math.cos(a),.05,.147,.047,tones.gorgon,4,a,0,.45)
     }
     for(let j=0;j<4;j++){
       const at=i=>[.084*Math.sin(i*3),.931+i*.1,.32-.009*i]
       g.bar(at(j),at(j+1),.019,.019,tones.gorgon,4)
     }
   })
 }
 function enemy(g,p,t,flinch,dead,reaction={}){
   if(p.stone&&!dead)return statue(g,p,m=>enemy(m,{...p,stone:0,weapon:'fists',relic:null,arms:0},t,0,false))
   const c=flinch?'#fff9de':teams[p.id],b=g.box.bind(g),glow=flinch?4:0
   const move=Math.min(1,Math.hypot(p.vx,p.vz)/7),walk=p.walk??Math.sin(t*13+p.id)*move
   const brace=dead||p.swing||p.bind?0:reaction.brace??(p.guard?1:0)
   const set=ease(brace)
   const fall=dead?ease((reaction.deathAge??1)/.34):0
   const recoil=Math.sin(Math.PI*ease((reaction.age??1)/.225))
   const head=reaction.zone==='head', body=reaction.zone==='body'
   const ranged=p.weapon!=='fists'&&!Sim.stats[p.weapon]?.blade?remoteCarry(p,reaction,walk):null
   const climbing=!!p.climbing&&!dead
   if(!dead)marks(g,p,t)
   const look=Looks.of(p),{sleeve,forearm,thigh,glove}=Looks.limbs(look,c)
   g.group([p.x,p.y+.23*fall,p.z],p.yaw,-Math.PI*.49*fall,0,p.scale||1,()=>{
     let h=p.slide?.58:1
     for(let s of [-1,1]){
       let a=[s*.156,.81*h,0],k=[s*.184,.43*h,.12+walk*s*.22],f=[s*.18,.14,walk*s*.34-(p.slide?.27:0)]
       g.bar(a,k,.212,.215,thigh,2);g.bar(k,f,.172,.176,c,glow)
       g.group(f,0,0,0,1,()=>Looks.shoe(g,look,c,glow));b(...k,.211,.16,.19,gold,2)
     }
     if(p.socks)for(const s of [-1,1]){
       const z=walk*s*.34-(p.slide?.27:0)
       for(const k of [0,1])b(.18*s,.21+.059*k,z,.227,.041,.239,k?'#ee5489':'#70ffbb',4)
     }
     if(p.ember)for(const a of [-1,1]){
       const z=walk*a*.34-(p.slide?.27:0)
       b(a*.18,.073,z,.228,.059,.371,'#ff8040',4)
       if(p.hotStride>0)g.cyl(a*.18,.14,z-.183,.058,.003,.23,6,'#ffb648',4,-.75)
     }
     let dy=.81*(h-1)+Math.abs(walk)*.035
     g.group([0,dy,0],0,-recoil*(head?.138:body?.088:.04),p.wall*.24+recoil*(reaction.side||1)*.039,1,()=>{
       g.group([0,1.24,0],0,0,0,1,()=>Looks.torso(g,look,c,glow))
       if(p.armor>0)g.group([0,1.24,0],0,0,0,1,()=>vest(g,p.armor))
       const helmet=()=>g.group([0,1.65,0],0,0,0,1,()=>Looks.head(g,look,c,glow,head&&recoil>0?hot:ivory))
       if(p.mutation==='heads')g.group([0,-1.46*.8,0],0,0,0,1.8,helmet)
       else helmet()
       if(p.cuffed&&!climbing)shackles(g,p,t,false,{sleeve,forearm,glove})
       else if(p.relic?.drawn&&!climbing)holdRelic(g,p,t,false,walk,{sleeve,forearm,glove})
       else if(climbing||!p.arms)for(let s of [-1,1]){
         if(climbing){
           // Both hands grip the lip and press down as the body rises past it.
           const grip=[.24*s,Math.min(2.15,Math.max(.95,p.ledgeY-p.y-dy)),.36]
           const elbow=[.38*s,(1.31+grip[1])/2,.3]
           g.bar([.33*s,1.31,.06],elbow,.165,.154,sleeve,2)
           g.bar(elbow,grip,.153,.152,forearm,2)
           b(...grip,.171,.183,.19,glove,glove===leather?0:2)
           continue
         }
         if(p.pose==='proud'||p.pose==='hero'){
           // Curtain call, left hand on the hip. The match winner punches the
           // sky. The round winner holds their weapon low and out to the side,
           // clear of the face from any angle.
           const [elbow,fist]=s<0?[[-.55,1.07,-.03],[-.35,.95,.06]]:p.pose==='proud'?[[.43,1.57,.1],[.41,1.86,.16]]:[[.4,1.03,.08],[.42,.86,.25]]
           g.bar([.33*s,1.28,.06],elbow,.165,.154,sleeve,2)
           g.bar(elbow,fist,.153,.152,forearm,2)
           b(...fist,.173,.191,.179,glove,glove===leather?0:2)
           if(s>0&&p.pose==='hero'&&p.weapon!=='fists')
             g.group([fist[0],fist[1]+.02,fist[2]],.55,.62,.12,Sim.stats[p.weapon]?.blade?1.22:1,()=>weapon(g,p.weapon))
           continue
         }
         g.bar([.33*s,1.28,.06],[.29*s,1.01,.21],.165,.154,sleeve,2)
         if(p.weapon==='duo'){
           const firing=reaction.heavy||s===(p.leftGun?-1:1),age=reaction.shotAge??2
           const k=firing?1-ease(age/.18):0
           const grip=[s*.296,1.265+.095*k,.557-.072*k]
           g.bar([.29*s,1.01,.21],grip,.151,.151,forearm,2)
           b(...grip,.17,.18,.17,glove,glove===leather?0:2)
           g.group([grip[0],grip[1]+.102,grip[2]],-.12*s,-p.pitch-.29*k,s*.16,1,()=>{
             weapon(g,p.weapon)
             if(firing)flashCone(g,p.weapon,1-age/.057)
           })
         }else if(p.weapon==='fists'||p.weapon==='rings'){
           const braces=p.weapon==='rings'
           const hit=p.swing&&(s===(braces?p.swing.side:1)||p.swing.shove)?Math.sin(Math.PI*ease(p.swing.t/(braces?.19:.27))):0
           const pace=p.sprinting&&!p.swing?s*walk:0
           const fist=[s*(.245-.153*hit),1.135+.171*hit+.078*pace,.39+.43*hit+.207*pace]
           g.bar([.29*s,1.01,.21],fist,.15,.144,forearm,2)
           b(...fist,.173,.191,.179,glove,glove===leather?0:2)
           if(braces)g.group(fist,-s*.2,-.2,s*.26,1,()=>weapon(g,'rings'))
           b(fist[0],fist[1]-.073,fist[2]+.086,.178,.047,.018,ivory,2)
         }else if(ranged){
           const hand=s<0?ranged.left:ranged.hand
           g.bar([.29*s,1.01,.21],hand,.153,.152,forearm,2)
           b(...hand,.171,.183,.19,glove,glove===leather?0:2)
         }
       }
       if(p.mirror)for(let j=0;j<3;j++){
         const a=t*3+j*2.094
         b(.57*Math.sin(a),1.3+.12*Math.cos(a*2),.57*Math.cos(a),.115,.179,.034,'#bc99ff',4,a,0,.56)
       }
       if(p.dynamo)for(const a of [-1,1]){
         b(.333*a,1.443,0,.19,.04,.324,'#ffec64',4)
         if(!p.ground)for(let j=0;j<3;j++)b(.333*a,1.50+j*.064,.023*Math.sin(t*31+j),.047,.052,.047,'#fff492',4,t)
       }
       // A depth-tested forward chevron stays visible outside the weapon.
       // Match the crosshair's cyan parry window and gold sustained guard.
       if(p.guard&&!dead){
         const fresh=p.guardTime<=.22
         const color=fresh?'#7bfff3':'#ffbe39',span=.46+.09*set+(fresh?.065:0)
         for(const side of [-1,1]){
           const a=[side*span,1.36,.62],z=.59
           for(const dir of [-1,1]){
             const end=[side*(span-.139),1.36+dir*.19,z]
             g.bar(a,end,.056,.051,color,4)
             g.bar(end,[side*(span-.224),end[1],z],.053,.05,color,4)
           }
         }
       }
       // The weapon is slung while both hands are occupied.
       if(climbing||p.cuffed||p.relic?.drawn||p.pose){
       }else if(p.arms){
         fourArms(g,p,t,reaction.shotAge??2,false,{sleeve,forearm,glove})
       }else if(p.weapon!=='rings'&&Sim.stats[p.weapon]?.blade){
         const [x,y,z,yaw,pitch,rz]=p.bind?[.29,-.13+.012*Math.sin(70*t),.79,-.83,-.42,-.66]:
           bladePose(p.swing,brace,p.weapon==='axe'||p.weapon==='hammer',Sim.base(p.weapon))
         const free=p.bind||p.swing?0:1-set
         const lift=free*(1-ease((reaction.drawAge??2)/.143)),pace=p.sprinting?walk*free:0
         const ry=yaw+.41*lift+.085*pace,rx=pitch+.61*lift+.078*pace
         const loc=[x*(.6+.49*set),1.4+y+.196*set-.28*lift+.064*pace,z*.9+.073*pace]
         const offhand=(-.114+(stances[Sim.base(p.weapon)].hold+.114)*set)*1.22
         const left=Graphics.add(loc,Graphics.rotate([0,0,offhand],ry,rx,rz))
         for(const s of [-1,1]){
           const hand=s>0?loc:p.bind||p.weapon==='axe'||p.weapon==='hammer'?left:blend([-.22,1.17,.41],left,set)
           g.bar([.29*s,1.01,.21],hand,.148,.15,forearm,2)
           b(...hand,.153,.153,.159,glove,glove===leather?0:2)
         }
         g.group(loc,ry,rx,rz,1.22,()=>{
           if(p.weapon==='fan'){
             const flick=fanFlick(p,p.swing,reaction.shotAge??2,reaction.drawAge??t)
             g.group([0,0,0],-.64*flick.twist,.35*flick.twist,flick.twist,1,()=>petalFan(g,flick.spread))
           }else if(p.weapon==='flail')flail(g,Math.max(set,p.swing?Math.sin(Math.PI*ease(p.swing.t/(p.swing.windup*2+p.swing.active))):0),p.swing?.side||1,t)
           else if(p.weapon==='whip')lash(g,p.swing?Math.sin(Math.PI*ease(p.swing.t/.47)):0,p.swing?.side||1,t)
           else if(p.weapon==='fish')fish(g,t)
           else weapon(g,p.weapon)
         })
       }else if(ranged&&p.weapon!=='duo'){
         const {hold,yaw,rx,rz,age}=ranged
         const k=Math.max(0,1-age*7)
         g.group(hold,yaw,rx,rz,1,()=>{
            if(p.weapon==='bloom'){
              bloomPose(g,p,t)
              if(p.bloom)(g.bloomTips??={})[p.id]=g.transform([0,0,.76])
            }else if(p.weapon==='tome')g.group([0,0,.051],0,-.51,0,1,()=>{weapon(g,'tome');g.group([0,.213,0],0,0,0,.69,()=>wisp(g,t,tones.tome))})
            else if(handling(p.weapon)===carry.thrown){
              const held=p.weapon==='tnt'&&p.wired?'detonator':p.weapon
              if((age>Sim.stats[p.weapon].cd*.54||p.windup)&&(p.ammo!==0||held==='detonator'))g.group([.025,0,0],0,p.weapon==='knife'?-.733:0,0,1,()=>{weapon(g,held);readyGlint(g,p,t)})
            }
            else if(p.weapon==='minigun'){
              g.instance('frame-minigun',m=>workshopGun(m,'minigun',true))
              g.group([0,0,0],0,0,p.spin?t*22:0,1,()=>g.instance('spindle',spindle))
            }
            else weapon(g,p.weapon)
            if(k>.64&&!['fists','bloom','shuriken','claymore','tnt'].includes(p.weapon))flashCone(g,p.weapon,k)
         })
       }
     })
   })
 }
 // Status effects share world coordinates for players and smaller imps.
 function marks(g,p,t){
   if(!p.inflated&&!p.honey)return
   const h=p.eye||1.55
   if(p.inflated)for(let i=0;i<p.balloons;i++){
     const a=i*2.095+.5*Math.sin(t*3),r=p.balloons>1?.32:.11
     const at=[p.x+Math.sin(a)*r,p.y+h+1+.11*Math.sin(t*4+i),p.z+Math.cos(a)*r]
     g.bar([p.x,p.y+h*.74,p.z],at,.016,.016,ivory,2)
     g.group(at,0,0,0,1,()=>g.instance('helium'+i,m=>{
       const c=[tones.balloon,blue,gold][i]
       bauble(m,0,0,0,.229,c)
       m.cyl(0,-.227,0,.054,.019,.065,6,c,2)
       m.box(.08,.123,.168,.047,.059,.049,ivory,4)
     }))
   }
   if(p.honey)for(let i=0;i<6;i++){
     const a=i*1.047+t*1.3,u=(t*.91+i*.39)%1
     g.cyl(p.x+.47*Math.cos(a),p.y+h*(1-.62*u),p.z+.47*Math.sin(a),.031,.074,.121,6,tones.hive,4)
   }
 }
 // Placed charges. An arming claymore glows amber, an armed one blinks red
 // and shows its tripwire beams, and a tripped one strobes white. TNT
 // lies on whatever surface it was stuck to, its display ticking.
 function charges(g,s,t){
   for(const m of s.mines||[]){
     if(m.weapon==='claymore'){
       const k=1.4,tripped=m.fuse!=null,armed=!m.arm
       g.group([m.x,m.y+.115*k,m.z],m.yaw,0,0,k,()=>{
         weapon(g,'claymore')
         const lit=tripped?Math.sin(t*70)>0:!armed||Math.sin(t*6+m.uid)>.2
         if(lit)g.box(0,.075,-.024,.018,.014,.018,tripped?'#ffffff':armed?'#ff2f2f':'#ffb43a',4)
       })
       if(armed&&!tripped)for(const side of [-1,1]){
         const a=m.yaw+side*.42,flick=.006+.002*Math.sin(t*13+side)
         g.bar([m.x+.1*Math.sin(m.yaw)+.06*side*Math.cos(m.yaw),m.y+.17,m.z+.1*Math.cos(m.yaw)-.06*side*Math.sin(m.yaw)],
           [m.x+2.1*Math.sin(a),m.y+.17,m.z+2.1*Math.cos(a)],flick,flick,'#ff3b30',4)
       }
     }else{
       const floor=Math.abs(m.ny)>.5
       const yaw=floor?m.yaw:Math.atan2(m.nx,m.nz),pitch=floor?(m.ny>0?0:Math.PI):Math.PI/2
       g.group([m.x,m.y,m.z],yaw,pitch,0,1.35,()=>{
         g.group([0,.035,0],0,0,0,1,()=>weapon(g,'tnt'))
         if(Math.sin(t*8+m.uid)>0)g.box(0,.112,.015,.07,.006,.04,'#ffd0c8',4)
       })
     }
   }
 }
 function items(g,s,t){
   charges(g,s,t)
   for(const c of s.coins||[]){
     const scale=.88+Math.min(1,(c.travel||0)/16)*.47
     g.group([c.x,c.y,c.z],t*1.8,t*8.2,.22,scale,()=>g.instance('trick-coin',m=>doubloon(m,.218)))
     g.group([c.x,c.y,c.z],t*2.2,.24,t,scale,()=>{
       for(let i=0;i<7;i++){
         const a=i*.8976
         g.box(.313*Math.cos(a),.313*Math.sin(a),0,.034,.076,.034,tones.coin,4,0,0,a)
       }
     })
     if(c.flight)for(let j=1;j<9;j++){
       const u=j*.009,r=.056-.005*j
       if(u*20<c.travel)g.box(c.x-c.vx*u,c.y-c.vy*u+.049*Math.sin(j*2),c.z-c.vz*u,r,r,r,j%2?gold:ivory,4,t+j)
     }
   }
   for(const b of s.strikes||[]){
     const u=b.life/(b.burst?.31:.72),color=u<.28?'#ff6042':tones.rod
     const at=(i,r)=>[b.x+Math.cos(i*Math.PI/16)*r,b.y+.085,b.z+Math.sin(i*Math.PI/16)*r]
     for(let i=0;i<32;i++){
       g.bar(at(i,b.r),at(i+1,b.r),.062,.069,color,4)
       if(i%2)g.bar(at(i,b.r*u),at(i+1,b.r*u),.041,.048,ivory,4)
       if(i%4===0){
         const [x,y,z]=at(i,b.r)
         g.box(x,y+.25,z,.078,.29+.64*(1-u),.078,color,4,t)
       }
     }
   }
   for(const q of s.pickups){
     const kind=Sim.base(q.type)
     let color=tones[q.type],a=t*1.6+q.x
     g.group([q.x,q.y,q.z],0,0,0,1,()=>g.instance('pad'+q.type+color,m=>{
       m.cyl(0,.028,0,.53,.48,.05,12,color,4)
       m.cyl(0,.057,0,.433,.433,.023,12,iron,2)
     }))
     g.group([q.x,q.y+.72+.08*Math.sin(t*2.5+q.z),q.z],a,['sword','axe','knife','tome','staff','wand','bloom','fish','flail','hammer','guitar','whip','rapier','trident','fan','pan','rod','pearl','star','shuriken'].includes(kind)?-.64:-.17,.16,['pistol','bomb','knife','tome','flask'].includes(kind)?1.65:1.1,()=>{
       g.group([0,0,q.type==='tome'||q.type==='bomb'?0:-.2],0,0,0,1,()=>weapon(g,q.type))
       if(q.type==='bomb')fuse(g,t)
       if(q.type==='tome')g.group([0,.17,0],0,0,0,.65,()=>wisp(g,t,color))
     })
     if(q.type==='bloom')for(let j=0;j<12;j++){
       const u=(t*.6+j/12)%1,b=j*2.4+a,r=.61-.32*u
       g.box(q.x+r*Math.sin(b),q.y+.14+1.7*u,q.z+r*Math.cos(b),.032,.115,.032,j%3?color:gold,4,b,.54)
     }
     for(let i=0;i<3;i++){
       let r=a+2.094*i
       g.box(q.x+.39*Math.sin(r),q.y+.17+(i+1)*.066,q.z+.39*Math.cos(r),.13,.035,.06,color,4,r)
     }
   }
   for(const p of s.rockets){
     if(p.suspended)for(let j=0;j<6;j++){
       const a=t*2+j*Math.PI/3
       g.box(p.x+.239*Math.cos(a),p.y+.239*Math.sin(a),p.z,.042,.042,.092,tones.chrono,4,a)
     }
     const yaw=Math.atan2(p.vx,p.vz),pitch=-Math.atan2(p.vy,Math.hypot(p.vx,p.vz))
     if(p.weapon==='star'||p.weapon==='shuriken'||p.weapon==='pearl'||p.weapon==='hive'){
       g.group([p.x,p.y,p.z],yaw,pitch,0,1,()=>{
         if(p.weapon==='star')g.group([0,0,0],t*28,0,.28,1,()=>weapon(g,'star'))
         else if(p.weapon==='shuriken')g.group([0,0,0],t*47,0,.56,1,()=>weapon(g,'shuriken'))
         else if(p.weapon==='pearl')g.instance('flying-pearl',m=>bauble(m,0,0,0,.179,tones.pearl,4))
         else{
           barrel(g,0,0,0,.091,.239,iron)
           for(const s of [-1,1]){
             barrel(g,0,0,s*.059,.097,.047,tones.hive,4)
             g.bar([0,.037,0],[s*.21,.067+.131*Math.sin(t*59),-.068],.039,.126,ivory,4)
           }
         }
         g.cyl(0,0,-.314,.003,.039,.46,6,tones[p.weapon],4,Math.PI/2)
       })
       continue
     }
     if(p.weapon==='crossbow'){
       g.group([p.x,p.y,p.z],yaw,pitch,0,1,()=>g.group([0,-.114,-.54],0,0,0,1,()=>g.instance('bolt',boltMesh)))
       continue
     }
     if(p.weapon==='mortar'){
       g.group([p.x,p.y,p.z],yaw,pitch,t*17,1,()=>g.instance('siege-shell',m=>{
         barrel(m,0,0,0,.163,.261,iron)
         barrel(m,0,0,-.065,.171,.056,tones.mortar,4)
         m.cyl(0,0,.181,.16,.068,.122,8,gold,2,Math.PI/2)
         m.cyl(0,0,-.363,.002,.134,.48,7,tones.mortar,4,Math.PI/2)
       }))
       continue
     }
     if(p.weapon==='flask'||p.weapon==='disc'){
       const disc=p.weapon==='disc'
       g.group([p.x,p.y,p.z],yaw,pitch,0,1,()=>{
         if(disc)g.group([0,0,0],t*26,0,0,1,()=>g.instance('flying-saw',discBlade))
         else g.group([0,0,0],0,t*8,.39,1,()=>weapon(g,'flask'))
         g.cyl(0,0,-.38,.004,.043,.57,6,tones[p.weapon],4,Math.PI/2)
       })
       continue
     }
     if(p.weapon==='knife'||p.weapon==='bomb'||p.weapon==='tome'){
       const bomb=p.weapon==='bomb',knife=p.weapon==='knife'
       g.group([p.x,p.y,p.z],yaw,pitch,t*11,p.child?.56:1,()=>{
         if(bomb)g.group([0,0,0],0,t*9,0,1,()=>{weapon(g,'bomb');fuse(g,t)})
         else if(knife)g.group([0,0,-.12],0,0,0,1,()=>weapon(g,'knife'))
         else wisp(g,t,tones.tome)
         const length=knife?.56:bomb?.27:.69
         if(Math.hypot(p.vx,p.vy,p.vz)>4)g.cyl(0,0,-length*.5,.002,knife?.024:.054,length,6,tones[p.weapon],4,Math.PI/2)
       })
       continue
     }
     const plume=p.returned?blue:Sim.style(p.weapon)?tones[p.weapon]:hot,core=p.returned?'#deffff':'#fff5a7'
     g.group([p.x,p.y,p.z],yaw,pitch,t*11,p.weapon==='locust'?.65:1,()=>{
       g.instance('missile'+plume+core,m=>{
         barrel(m,0,0,-.041,.101,.29,iron)
         barrel(m,0,0,.051,.115,.069,plume,4)
         m.cyl(0,0,.167,.104,.012,.152,10,core,4,Math.PI/2)
         barrel(m,0,0,-.179,.117,.071,gold)
         for(let i=0;i<4;i++)m.group([0,0,0],0,0,i*Math.PI/2,1,()=>{
           m.tri([0,.084,.017],[0,.201,-.206],[0,.085,-.172],plume,4)
         })
       })
       // Grow the exhaust behind the launcher muzzle to avoid filling
       // the shooter's entire view with flame on the first two ticks.
       const speed=Math.hypot(p.vx,p.vy,p.vz)
       const wake=Math.min(speed*.087,Math.max(.04,(3-p.life)*speed-.56))
       g.cyl(0,0,-.214-wake*.32,.008,.114,wake*.64,8,core,4,Math.PI/2)
       for(let j=0;j<8;j++){
          const a=j*Math.PI/4
          const point=(r,z)=>[r*Math.sin(a),r*Math.cos(a),-.214-z*wake]
          g.tri(point(.075,0),point(.154,.094),point(.015,.56+.27*Math.sin(t*79+j*7)),j%2?plume:core,4)
          const u=(t*12+j*.39)%1
          if(wake>1)g.bar(point(.103+.19*u,u),point(.127+.19*u,u+.09),.02,.021,plume,4)
       }
     })
   }
 }
 return {view,items,enemy,marks,tones,names,teams,weapon,relicMesh,relicPose,statue}
})()
