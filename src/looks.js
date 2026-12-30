// Cosmetic wardrobe. Every option fits the same fighter, so proportions,
// hitboxes and animation never change. Team colour `c` stays on each piece
// so Frost and Ember remain readable whatever a player wears.
// Local frames match the fighter and its ragdoll: heads centre on the skull
// joint, outfits on the chest joint and shoes on the foot. Hats sit on the
// top of the chosen head. Local forward = +Z.
const Looks=(()=>{
 const {PI}=Math
 const iron='#394350',ebony='#171d29',gold='#dc943b',silver='#98abb2',leather='#773723',ivory='#fff0ba',white='#f1ede4'
 const hex=n=>'#'+n.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('')
 const parse=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
 const mix=(a,b,t)=>{const x=parse(a),y=parse(b);return hex(x.map((v,i)=>v+(y[i]-v)*t))}
 const dark=(c,t)=>mix(c,'#000000',t)
 // A lit eye glows. A fallen fighter's eyes go dark.
 const lit=eye=>eye?[eye,4]:[iron,2]

 const heads=[
  {name:'Knight',top:.222,draw(g,c,glow,eye){
    g.cyl(0,-.013,0,.24,.203,.342,8,c,glow)
    g.cyl(0,.18,0,.203,.083,.084,8,gold,2)
    g.box(0,-.012,.164,.403,.145,.156,ebony,2)
    g.box(0,-.004,.247,.305,.041,.027,...lit(eye))
    for(const s of [-1,1])g.box(.214*s,.002,.042,.068,.135,.115,iron,2)
  }},
  {name:'Great helm',top:.21,draw(g,c,glow,eye){
    g.cyl(0,-.01,0,.232,.232,.4,10,silver,2)
    g.cyl(0,.2,0,.232,.16,.03,10,silver,2)
    g.cyl(0,.14,0,.238,.238,.05,10,c,glow)
    g.box(0,.03,.229,.28,.036,.02,ebony,2)
    g.box(0,-.05,.229,.036,.16,.02,ebony,2)
    g.box(0,.03,.236,.2,.012,.01,...lit(eye))
    for(let i=0;i<3;i++)for(const s of [-1,1])g.box(.09*s,-.07-.04*i,.229,.025,.015,.02,ebony,2)
  }},
  {name:'Robot',top:.19,draw(g,c,glow,eye){
    g.box(0,0,0,.42,.37,.38,c,glow)
    g.box(0,.01,.204,.34,.22,.012,ebony,2)
    for(const s of [-1,1]){
      g.box(.085*s,.04,.213,.075,.065,.01,...lit(eye))
      g.cyl(.225*s,0,0,.06,.06,.04,8,iron,2,0,PI/2)
      g.bar([.25*s,0,0],[.25*s,.24,-.05],.018,.018,iron,2)
      g.box(.25*s,.25,-.052,.04,.04,.04,...lit(eye))
    }
    for(let i=0;i<4;i++)g.box(-.06+.04*i,-.06,.213,.018,.04,.01,silver,2)
    g.box(0,.19,0,.3,.02,.3,silver,2)
  }},
  {name:'Skull',top:.23,draw(g,c,glow,eye){
    const bone='#e6dcc3'
    g.cyl(0,.03,0,.23,.205,.3,10,bone)
    g.cyl(0,.2,0,.205,.1,.06,10,bone)
    g.box(0,-.15,.03,.25,.1,.3,bone)
    for(const s of [-1,1]){
      g.box(.085*s,.03,.205,.095,.09,.02,ebony,2)
      g.box(.085*s,.03,.213,.034,.034,.01,eye?c:iron,eye?4:2)
      g.box(.215*s,-.02,.02,.04,.12,.16,bone)
    }
    g.tri([0,-.03,.207],[-.03,-.08,.207],[.03,-.08,.207],ebony,2)
    g.box(0,-.115,.18,.17,.02,.012,ebony,2)
    for(let i=0;i<5;i++)g.box(-.06+.03*i,-.14,.181,.006,.04,.01,ebony,2)
  }},
  {name:'Astronaut',top:.22,draw(g,c,glow,eye){
    const shell='#eceff2'
    g.cyl(0,-.13,0,.2,.25,.08,12,shell)
    g.cyl(0,-.02,0,.25,.255,.14,12,shell)
    g.cyl(0,.1,0,.255,.2,.1,12,shell)
    g.cyl(0,.18,0,.2,.08,.08,12,shell)
    g.cyl(0,-.19,0,.25,.25,.05,12,iron,2)
    g.box(0,.02,.2,.34,.19,.1,dark(c,.55),2)
    g.box(-.08,.06,.252,.08,.03,.01,eye?'#ffffff':iron,eye?4:2)
    for(const s of [-1,1])g.box(.25*s,0,0,.04,.1,.1,c,glow)
  }},
  {name:'Ninja',top:.19,draw(g,c,glow,eye){
    const cloth='#23262f'
    g.cyl(0,-.01,0,.225,.21,.38,10,cloth)
    g.box(0,.03,.205,.3,.075,.02,'#d9a77c')
    for(const s of [-1,1])g.box(.07*s,.03,.214,.05,.025,.01,...(eye?[ebony,2]:[iron,2]))
    g.cyl(0,.1,0,.232,.232,.06,10,c,glow)
    for(const s of [-1,1])g.bar([0,.1,-.23],[.07*s,-.06,-.33],.05,.012,c,glow)
  }},
  {name:'Pumpkin',top:.2,draw(g,c,glow,eye){
    const rind='#ff8a1f',groove='#c75d12'
    g.cyl(0,-.15,0,.15,.25,.06,12,rind)
    g.cyl(0,-.01,0,.25,.25,.22,12,rind)
    g.cyl(0,.14,0,.25,.15,.08,12,rind)
    for(let i=0;i<8;i++){
      const a=i*PI/4
      g.box(.252*Math.sin(a),-.01,.252*Math.cos(a),.02,.22,.01,groove,0,a)
    }
    g.cyl(0,.22,0,.035,.025,.1,5,'#4b7a2a')
    const face=eye?c:ebony,m=eye?4:0
    for(const s of [-1,1])g.tri([.06*s,.08,.252],[.13*s,.0,.252],[.03*s,.0,.252],face,m)
    g.box(0,-.08,.25,.2,.045,.012,face,m)
    for(const s of [-1,1])g.box(.05*s,-.05,.25,.035,.03,.012,face,m)
  }},
  {name:'Gas mask',top:.19,draw(g,c,glow,eye){
    const drab='#4a5240'
    g.cyl(0,-.01,0,.228,.21,.38,10,drab)
    g.cyl(0,.18,0,.21,.12,.04,10,drab)
    for(const s of [-1,1]){
      g.cyl(.09*s,.04,.215,.072,.072,.04,10,iron,2,PI/2)
      g.cyl(.09*s,.04,.232,.055,.055,.012,10,eye?'#9fe6d6':'#33433f',2,PI/2)
      g.box(.2*s,.0,-.03,.04,.05,.3,ebony)
    }
    g.cyl(0,-.1,.24,.06,.07,.07,8,iron,2,PI/2)
    g.cyl(0,-.1,.3,.075,.075,.08,10,c,glow,PI/2)
  }},
  {name:'Cyclops',top:.2,draw(g,c,glow,eye){
    g.cyl(0,-.02,0,.235,.215,.36,10,c,glow)
    g.cyl(0,.17,0,.215,.12,.06,10,c,glow)
    g.cyl(0,.03,.2,.14,.14,.02,12,iron,2,PI/2)
    g.cyl(0,.03,.21,.125,.125,.03,12,white,0,PI/2)
    g.cyl(0,.03,.231,.065,.065,.012,10,...lit(eye),PI/2)
    g.box(0,-.12,.215,.16,.025,.02,ebony,2)
  }},
  {name:'Luchador',top:.19,draw(g,c,glow,eye){
    g.cyl(0,-.01,0,.228,.212,.38,10,c,glow)
    g.cyl(0,.18,0,.212,.12,.04,10,c,glow)
    for(const s of [-1,1]){
      g.box(.085*s,.04,.212,.13,.085,.02,white,0,0,-.25*s)
      g.box(.085*s,.04,.224,.07,.03,.01,...(eye?[ebony,2]:[iron,2]))
    }
    g.box(0,.12,.213,.05,.12,.02,gold,2)
    g.box(0,.205,0,.05,.012,.38,gold,2)
    g.box(0,-.1,.212,.11,.045,.02,ebony,2)
    g.box(0,-.17,-.2,.08,.06,.05,white)
  }},
  {name:'Diver',top:.24,draw(g,c,glow,eye){
    const brass='#c8893a'
    g.cyl(0,-.15,0,.22,.25,.08,12,brass,2)
    g.cyl(0,-.03,0,.25,.255,.16,12,brass,2)
    g.cyl(0,.1,0,.255,.2,.1,12,brass,2)
    g.cyl(0,.19,0,.2,.07,.08,12,brass,2)
    g.cyl(0,.02,.245,.12,.12,.04,12,brass,2,PI/2)
    g.cyl(0,.02,.262,.09,.09,.01,10,eye?'#8fd8ff':'#2a3b48',2,PI/2)
    g.box(0,.02,.27,.18,.012,.01,brass,2);g.box(0,.02,.27,.012,.18,.01,brass,2)
    for(const s of [-1,1])g.cyl(.25*s,.02,0,.06,.06,.04,10,brass,2,0,PI/2)
    g.cyl(0,-.19,0,.26,.26,.04,12,c,glow)
  }},
  {name:'Baby',top:.24,draw(g,c,glow,eye){
    const skin='#f2b48f',blush='#ff9c93'
    g.cyl(0,-.15,0,.17,.235,.06,12,skin,2)
    g.cyl(0,-.03,0,.235,.25,.18,12,skin,2)
    g.cyl(0,.12,0,.25,.19,.12,12,skin,2)
    g.cyl(0,.2,0,.19,.06,.06,12,skin,2)
    g.bar([0,.22,.02],[.03,.27,.07],.025,.025,'#8a5a32')
    g.bar([.03,.27,.07],[-.01,.29,.1],.02,.02,'#8a5a32')
    for(const s of [-1,1]){
      g.box(.08*s,.04,.246,.04,.05,.012,...(eye?[ebony,2]:[iron,2]))
      g.box(.082*s,.05,.252,.014,.014,.006,'#ffffff',4)
      g.box(.15*s,-.05,.218,.08,.05,.02,blush)
      g.cyl(.25*s,0,0,.05,.05,.04,8,skin,2,0,PI/2)
    }
    g.box(0,-.01,.25,.04,.035,.02,skin,2)
    g.cyl(0,-.09,.255,.075,.075,.02,10,c,glow,PI/2)
    g.cyl(0,-.09,.27,.025,.025,.03,8,white,0,PI/2)
    g.cyl(0,-.09,.295,.05,.05,.014,10,c,glow,PI/2)
  }},
  {name:'Bear',top:.19,draw(g,c,glow,eye){
    const fur='#7a4a2a',muzzle='#c79a6a'
    g.cyl(0,-.01,0,.23,.215,.36,10,fur)
    g.cyl(0,.17,0,.215,.13,.05,10,fur)
    for(const s of [-1,1]){
      g.cyl(.15*s,.2,0,.07,.07,.05,8,fur,0,PI/2)
      g.cyl(.15*s,.2,.02,.04,.04,.02,8,muzzle,0,PI/2)
      g.box(.08*s,.06,.205,.04,.04,.02,...(eye?[ebony,2]:[iron,2]))
    }
    g.box(0,-.05,.22,.16,.12,.08,muzzle)
    g.box(0,-.01,.262,.06,.04,.02,ebony,2)
    g.cyl(0,-.17,0,.245,.245,.07,10,c,glow)
  }}
 ]

 const hats=[
  {name:'None',draw(){}},
  {name:'Top hat',draw(g,c,glow){
    g.cyl(0,.012,0,.3,.3,.024,12,ebony,2)
    g.cyl(0,.17,0,.17,.18,.29,12,ebony,2)
    g.cyl(0,.06,0,.186,.186,.05,12,c,glow)
  }},
  {name:'Crown',draw(g,c,glow){
    g.cyl(0,.04,0,.19,.2,.08,10,gold,2)
    for(let i=0;i<6;i++){
      const a=i*PI/3
      g.cyl(.19*Math.sin(a),.12,.19*Math.cos(a),.04,0,.1,4,gold,2)
      g.box(.2*Math.sin(a),.04,.2*Math.cos(a),.035,.035,.015,i%2?'#ff3355':c,4,a)
    }
  }},
  {name:'Viking',draw(g,c,glow){
    g.cyl(0,.0,0,.24,.17,.08,10,iron,2)
    g.cyl(0,-.03,0,.245,.245,.03,10,gold,2)
    g.box(0,.04,0,.035,.012,.36,c,glow)
    for(const s of [-1,1]){
      g.bar([.2*s,.0,0],[.31*s,.08,0],.07,.07,ivory)
      g.bar([.31*s,.08,0],[.35*s,.2,0],.05,.05,ivory)
      g.bar([.35*s,.2,0],[.34*s,.27,0],.03,.03,ivory)
    }
  }},
  {name:'Cowboy',draw(g,c,glow){
    g.cyl(0,.01,0,.37,.37,.02,14,leather)
    for(const s of [-1,1])g.box(.33*s,.04,0,.08,.02,.3,leather,0,0,-.4*s)
    g.cyl(0,.1,0,.2,.16,.17,10,leather)
    g.box(0,.19,0,.03,.03,.2,dark(leather,.35))
    g.cyl(0,.04,0,.205,.205,.04,10,c,glow)
  }},
  {name:'Beanie',draw(g,c,glow){
    g.cyl(0,-.02,0,.245,.245,.07,10,dark(c,.3))
    g.cyl(0,.06,0,.24,.18,.1,10,c,glow)
    g.cyl(0,.13,0,.18,.06,.05,10,c,glow)
    g.cyl(0,.18,0,.06,.06,.06,8,white)
    g.cyl(0,.2,0,.07,.03,.04,8,white)
  }},
  {name:'Crest',draw(g,c,glow){
    g.box(0,.01,0,.06,.04,.42,gold,2)
    for(let i=0;i<7;i++){
      const z=-.18+.06*i,h=.1+.09*Math.sin(PI*(i+.5)/7)
      g.box(0,.02+h/2,z,.05,h,.055,c,glow)
    }
  }},
  {name:'Halo',draw(g){
    for(let i=0;i<14;i++){
      const a=i*PI/7
      g.box(.2*Math.sin(a),.15,.2*Math.cos(a),.1,.025,.03,'#ffe98a',4,a+PI/2)
    }
  }},
  {name:'Party hat',draw(g,c,glow){
    g.cyl(0,.16,0,.17,0,.34,10,c,glow)
    g.cyl(0,.06,0,.14,.14,.04,10,white)
    g.cyl(0,.18,0,.085,.085,.035,10,white)
    g.cyl(0,.34,0,.045,.045,.06,8,'#ffe14a',4)
  }},
  {name:'Propeller',draw(g,c,glow){
    g.cyl(0,.03,0,.235,.15,.1,10,c,glow)
    g.box(0,.0,.22,.24,.02,.14,dark(c,.25))
    g.cyl(0,.1,0,.012,.012,.08,6,silver,2)
    g.box(0,.14,0,.42,.012,.06,'#ff4a4a',0,.4)
    g.box(0,.158,0,.06,.012,.42,'#ffe14a',0,.4)
    g.cyl(0,.18,0,.025,.025,.03,6,gold,2)
  }},
  {name:'Chef',draw(g,c,glow){
    g.cyl(0,.05,0,.21,.21,.12,10,white)
    g.cyl(0,.2,0,.23,.28,.18,10,white)
    g.cyl(0,.32,0,.28,.16,.06,10,white)
    g.box(0,.05,.21,.06,.06,.012,c,glow,0,PI/4)
  }},
  {name:'Wizard',draw(g,c,glow){
    const cloth='#3b2a6b'
    g.cyl(0,.01,0,.34,.34,.02,12,cloth)
    g.cyl(0,.06,0,.21,.2,.06,10,gold,2)
    g.cyl(0,.22,0,.2,.08,.26,10,cloth)
    g.bar([0,.34,-.01],[.02,.44,-.1],.08,.08,cloth)
    g.bar([.02,.44,-.1],[.03,.43,-.2],.05,.05,cloth)
    for(const [x,y,z] of [[.12,.18,.12],[-.1,.26,.08],[.04,.3,.1]])g.box(x,y,z,.035,.035,.035,c,4,PI/4,PI/4)
  }},
  {name:'Bunny ears',draw(g,c,glow){
    g.cyl(0,.0,0,.18,.18,.03,10,c,glow)
    for(const s of [-1,1]){
      g.box(.09*s,.15,-.02,.08,.28,.035,white,0,0,-.15*s)
      g.box(.09*s,.15,-.001,.04,.2,.01,'#ff9fb8',0,0,-.15*s)
    }
  }}
 ]

 // Torso cores share the plate armour's volumes: belly, chest, belt, collar
 // and shoulder pads. Each part is [colour, material] or null.
 function core(g,belly,chest,belt,collar){
   g.box(0,-.19,0,.48,.565,.34,...belly)
   g.box(0,0,0,.578,.34,.413,...chest)
   if(belt)g.box(0,-.322,0,.514,.089,.38,...belt)
   if(collar)g.box(0,.214,0,.39,.091,.4,...collar)
 }
 function pads(g,pad,trim){
   for(const s of [-1,1]){
     g.box(.33*s,.07,0,.233,.235,.4,...pad)
     if(trim)g.box(.33*s,.151,0,.243,.06,.423,...trim)
   }
 }
 const outfits=[
  {name:'Plate armour',sleeve:()=>ebony,draw(g,c,glow){
    core(g,[ebony,2],[c,glow],[gold,2],[iron,2])
    g.box(0,-.02,.222,.242,.21,.034,iron,2,0,.785)
    g.box(0,-.02,.246,.087,.09,.025,ivory,4,0,.785)
    pads(g,[c,glow],[gold,2])
  }},
  {name:'Tuxedo',sleeve:c=>dark(c,.62),draw(g,c,glow){
    const j=dark(c,.62)
    core(g,[j,0],[j,0],[c,glow],[white,0])
    g.box(0,-.01,.21,.17,.32,.012,white)
    for(const s of [-1,1])g.box(.088*s,.0,.215,.05,.3,.01,ebony,2,0,-.22*s)
    for(let i=0;i<2;i++)g.box(0,-.06-.06*i,.218,.022,.022,.01,ebony,2)
    for(const s of [-1,1])g.box(.045*s,.13,.222,.07,.05,.02,c,glow,0,.3*s)
    g.box(0,.13,.226,.03,.036,.02,dark(c,.2),glow)
    for(let i=0;i<2;i++)g.box(-.09,-.26-.07*i,.174,.025,.025,.01,ebony,2)
    pads(g,[j,0])
  }},
  {name:'Hoodie',sleeve:c=>c,draw(g,c,glow){
    const shade=dark(c,.22)
    core(g,[c,glow],[c,glow],[shade,0],null)
    g.box(0,.2,-.1,.44,.17,.26,shade)
    g.box(0,.19,.06,.3,.05,.12,dark(c,.4))
    for(const s of [-1,1])g.box(.06*s,.07,.212,.016,.17,.012,white)
    g.box(0,-.24,.176,.3,.13,.014,shade)
    pads(g,[c,glow])
  }},
  {name:'Samurai',sleeve:()=>ebony,draw(g,c,glow){
    core(g,[ebony,2],[c,glow],[gold,2],[ebony,2])
    for(let i=0;i<4;i++)g.box(0,.12-.075*i,.212,.56,.014,.012,gold,2)
    for(const x of [-.16,0,.16]){
      g.box(x,-.43,.18,.15,.2,.02,c,glow)
      g.box(x,-.38,.192,.15,.012,.01,gold,2)
    }
    for(const s of [-1,1]){
      g.box(.37*s,.03,0,.27,.3,.44,c,glow)
      for(let j=0;j<3;j++)g.box(.37*s,.13-.09*j,0,.28,.012,.45,gold,2)
    }
  }},
  {name:'Space suit',sleeve:()=>'#e8ebee',draw(g,c,glow){
    const suit='#e8ebee'
    core(g,[suit,0],[suit,0],[iron,2],[iron,2])
    g.box(0,.12,0,.582,.045,.417,c,glow)
    g.box(0,-.03,.224,.22,.12,.04,iron,2)
    for(let i=0;i<3;i++)g.box(-.06+.06*i,-.03,.246,.035,.035,.01,[ '#ff5a4a',c,'#7dff7a'][i],4)
    g.box(0,-.06,-.27,.44,.44,.15,suit)
    for(const s of [-1,1])g.box(.1*s,-.06,-.346,.08,.3,.01,iron,2)
    pads(g,[suit,0],[c,glow])
  }},
  {name:'Aloha shirt',sleeve:c=>c,draw(g,c,glow){
    core(g,[c,glow],[c,glow],[leather,0],null)
    for(const s of [-1,1])g.box(.08*s,.15,.214,.12,.08,.012,mix(c,'#ffffff',.35),0,0,.6*s)
    const blooms=[[-.2,.08,.21],[.18,.02,.21],[-.07,-.08,.21],[.12,-.24,.173],[-.15,-.33,.173],[.02,-.4,.173],[.22,.09,.21]]
    for(const [x,y,z] of blooms){
      g.box(x,y,z,.055,.055,.012,'#fff6d8',0,0,.785)
      g.box(x,y,z+.008,.022,.022,.01,'#ffcc33')
    }
    for(let i=0;i<3;i++)g.box(0,-.12-.1*i,.174,.018,.018,.01,white)
    pads(g,[c,glow])
  }},
  {name:'Biker jacket',sleeve:()=>'#1d1f25',draw(g,c,glow){
    const hide='#1d1f25'
    core(g,[hide,2],[hide,2],[silver,2],[hide,2])
    for(const s of [-1,1]){
      g.box(.13*s,0,.211,.06,.34,.012,c,glow)
      g.box(.13*s,-.19,.174,.06,.45,.012,c,glow)
    }
    g.box(-.03,-.06,.215,.014,.42,.01,silver,2,0,.2)
    pads(g,[hide,2])
    for(const s of [-1,1])for(let j=0;j<3;j++)g.box(.33*s+(j-1)*.06,.192,0,.03,.02,.03,silver,2)
  }},
  {name:'Royal robe',sleeve:c=>c,draw(g,c,glow){
    core(g,[c,glow],[c,glow],[gold,2],null)
    g.box(0,.17,0,.64,.12,.47,white)
    for(const x of [-.22,-.08,.08,.22])g.box(x,.17,.237,.025,.045,.008,ebony)
    for(const s of [-1,1])g.bar([.2*s,.1,.214],[0,-.03,.22],.018,.012,gold,2)
    g.cyl(0,-.08,.22,.06,.06,.02,10,gold,2,PI/2)
    g.box(0,-.08,.232,.03,.03,.01,'#ff3355',4,0,PI/4)
    g.box(0,-.32,.176,.05,.24,.01,gold,2)
    pads(g,[white,0])
    for(const s of [-1,1])for(const z of [-.1,.1])g.box(.33*s,.19,z,.03,.01,.04,ebony)
  }},
  {name:'Lab coat',sleeve:()=>'#f4f4f0',draw(g,c,glow){
    const coat='#f4f4f0',fold='#dcdcd6'
    core(g,[coat,0],[coat,0],null,[coat,0])
    g.box(0,.03,.209,.13,.26,.012,c,glow)
    for(const s of [-1,1])g.box(.085*s,.02,.214,.05,.3,.01,fold,0,0,-.22*s)
    g.box(.16,.02,.212,.1,.09,.01,fold)
    g.box(.14,.08,.216,.012,.07,.012,'#2f6bff');g.box(.17,.08,.216,.012,.07,.012,'#ff3b3b')
    for(let i=0;i<3;i++)g.box(0,-.16-.1*i,.173,.025,.025,.01,iron,2)
    g.box(0,-.44,0,.5,.1,.35,coat)
    pads(g,[coat,0])
  }},
  {name:'Tactical vest',sleeve:c=>c,draw(g,c,glow){
    const vest='#4c5838',pouch=dark(vest,.22)
    core(g,[vest,0],[vest,0],[ebony,2],[c,glow])
    for(const x of [-.15,0,.15]){
      g.box(x,-.25,.188,.12,.14,.04,pouch)
      g.box(x,-.19,.21,.13,.03,.01,dark(vest,.4))
    }
    for(const s of [-1,1])g.box(.16*s,0,.209,.05,.34,.012,dark(vest,.32))
    g.box(.17,.06,.225,.07,.12,.04,ebony,2)
    g.bar([.19,.12,.225],[.21,.27,.22],.012,.012,ebony,2)
    g.box(-.12,.08,.22,.1,.05,.012,c,glow)
    pads(g,[c,glow])
  }},
  {name:'Jersey',sleeve:c=>c,draw(g,c,glow){
    core(g,[c,glow],[c,glow],[white,0],[white,0])
    g.box(0,.09,.211,.17,.045,.012,white)
    g.box(.035,-.03,.211,.045,.2,.012,white,0,0,-.38)
    g.box(0,-.25,.174,.3,.03,.01,white)
    pads(g,[c,glow],[white,0])
  }},
  {name:'Oiled baby',skin:'#f2b48f',sleeve:()=>'#f2b48f',forearm:'#f2b48f',thigh:'#f2b48f',draw(g,c,glow){
    const skin='#f2b48f',shine='#fff6ea'
    core(g,[skin,2],[skin,2],null,null)
    g.cyl(0,.2,0,.17,.15,.1,10,skin,2)
    g.cyl(0,-.21,.17,.022,.022,.012,8,dark('#f2b48f',.35),0,PI/2)
    // Diaper, safety pins in team colour, and oily glints.
    g.box(0,-.4,0,.52,.17,.37,white)
    g.box(0,-.32,0,.53,.03,.38,'#e4ddd0')
    for(const s of [-1,1]){
      g.box(.2*s,-.36,.19,.06,.02,.012,c,glow,0,.5*s)
      g.box(.2*s,-.33,.19,.018,.018,.012,silver,2)
    }
    for(const [x,y,z,r] of [[-.13,.05,.207,.6],[.1,.1,.207,-.5],[-.08,-.15,.17,.4],[.14,-.06,.207,.7]])g.box(x,y,z,.012,.07,.008,shine,4,0,r)
    pads(g,[skin,2])
    for(const s of [-1,1])g.box(.33*s,.19,.06,.1,.008,.012,shine,4,0,0,.0)
  }},
  {name:'Puffer',sleeve:c=>c,draw(g,c,glow){
    const seam=dark(c,.25)
    core(g,[seam,0],[seam,0],null,null)
    for(let i=0;i<6;i++){
      const y=.12-.11*i,top=i<2
      g.box(0,y,0,top?.6:.5,.08,top?.435:.362,c,glow)
    }
    g.cyl(0,.22,0,.2,.19,.13,10,seam)
    g.box(0,-.08,.222,.016,.56,.01,silver,2)
    pads(g,[c,glow])
  }}
 ]

 const shoes=[
  {name:'Combat boots',draw(g){g.box(0,0,0,.217,.21,.36,ebony,2)}},
  {name:'Sneakers',draw(g,c,glow){
    g.box(0,.015,-.01,.2,.17,.33,white)
    g.box(0,-.08,0,.22,.05,.37,'#d9dde2')
    for(const s of [-1,1])g.box(.104*s,0,0,.012,.035,.2,c,glow,0,0,.3)
    for(let i=0;i<3;i++)g.box(0,.103,-.02+.05*i,.09,.008,.014,'#bfc6cf')
    g.box(0,.06,-.176,.08,.08,.02,c,glow)
  }},
  {name:'Cowboy boots',draw(g,c,glow){
    g.box(0,.03,-.03,.19,.15,.3,leather)
    g.box(0,-.02,.14,.14,.09,.1,leather)
    g.box(0,-.09,.04,.2,.03,.3,ebony,2)
    g.box(0,-.065,-.13,.13,.07,.09,ebony,2)
    g.box(0,.04,.121,.06,.06,.012,c,glow,0,PI/4)
    g.box(0,-.04,-.205,.02,.02,.06,silver,2)
    g.cyl(0,-.04,-.24,.035,.035,.012,6,silver,2,PI/2)
  }},
  {name:'Clown shoes',draw(g,c,glow){
    g.box(0,-.02,.06,.25,.15,.44,c,glow)
    g.cyl(0,-.025,.27,.125,.125,.14,10,c,glow,PI/2)
    g.box(0,-.095,.08,.26,.02,.5,ebony)
    g.box(0,.06,-.02,.12,.02,.04,'#ffe14a');g.box(0,.06,.04,.12,.02,.04,'#ffe14a')
  }},
  {name:'Rocket boots',draw(g,c,glow){
    g.box(0,0,0,.217,.21,.36,silver,2)
    g.box(0,.08,-.02,.225,.05,.31,c,glow)
    g.box(0,-.03,.17,.19,.1,.03,iron,2)
    g.cyl(0,-.03,-.215,.05,.07,.08,8,iron,2,-PI/2)
    g.cyl(0,-.03,-.27,.05,0,.06,8,'#ffb43a',4,-PI/2)
  }},
  {name:'Flippers',draw(g,c,glow){
    g.box(0,.02,-.06,.2,.17,.24,ebony,2)
    g.box(0,-.09,.18,.24,.02,.42,c,glow)
    g.box(0,-.09,.36,.32,.02,.1,c,glow)
    for(const s of [-1,1])g.box(.07*s,-.075,.2,.02,.015,.38,dark(c,.3))
  }},
  {name:'Bunny slippers',draw(g,c,glow){
    const fluff=mix(c,'#ffffff',.55)
    g.box(0,-.01,0,.22,.17,.36,fluff)
    g.box(0,-.095,0,.23,.02,.37,white)
    for(const s of [-1,1]){
      g.box(.05*s,.13,.1,.04,.12,.03,fluff,0,0,.25*s)
      g.box(.05*s,.13,.117,.02,.08,.01,'#ff9fb8',0,0,.25*s)
      g.box(.04*s,.04,.181,.025,.025,.01,ebony,2)
    }
    g.box(0,.01,.182,.03,.02,.01,'#ff7fa0')
  }},
  {name:'Roller skates',draw(g,c,glow){
    g.box(0,.03,-.01,.2,.15,.32,white)
    g.box(0,.1,-.04,.21,.04,.26,c,glow)
    g.box(0,-.055,0,.18,.02,.34,silver,2)
    for(const x of [-.07,.07])for(const z of [-.11,.11])g.cyl(x,-.075,z,.03,.03,.04,8,'#ffd23a',0,0,PI/2)
  }},
  {name:'Platforms',draw(g,c,glow){
    g.box(0,-.06,0,.23,.09,.37,silver,2)
    g.box(0,-.06,0,.235,.015,.375,gold,2)
    g.box(0,.045,-.01,.2,.12,.33,c,glow)
    g.box(0,.0,.165,.19,.06,.03,c,glow)
  }},
  {name:'Gold sabatons',draw(g,c,glow){
    g.box(0,0,0,.217,.21,.36,gold,2)
    for(let i=0;i<3;i++)g.box(0,.09-.03*i,.08+.04*i,.225,.022,.05,dark(gold,.25),2)
    g.box(0,.06,.18,.04,.04,.012,c,4,0,PI/4)
  }},
  {name:'Elf shoes',draw(g,c,glow){
    const elf='#2e7d3c'
    g.box(0,-.01,-.02,.2,.17,.3,elf)
    g.box(0,-.03,.16,.14,.1,.12,elf)
    g.bar([0,-.02,.2],[0,.06,.29],.05,.05,elf)
    g.bar([0,.06,.29],[0,.11,.24],.035,.035,elf)
    g.box(0,.115,.235,.05,.05,.05,gold,2,PI/4)
    g.box(0,.08,-.02,.22,.04,.31,c,glow)
  }},
  {name:'Bare feet',draw(g,c,glow){
    const skin='#f2b48f'
    g.box(0,-.02,-.02,.2,.15,.3,skin,2)
    g.box(0,-.06,.15,.21,.08,.08,skin,2)
    for(let i=0;i<5;i++)g.box(-.08+.04*i,-.065,.2,.034,.05+(i===0?.01:0),.03,skin,2)
    g.box(0,.06,-.02,.22,.03,.31,c,glow)
  }},
  {name:'High tops',draw(g,c,glow){
    g.box(0,.03,-.01,.2,.2,.33,c,glow)
    g.box(0,-.085,0,.22,.04,.37,white)
    g.box(0,-.035,.155,.19,.06,.07,white)
    for(let i=0;i<3;i++)g.box(0,.133,.0+.045*i,.1,.008,.015,white)
    for(const s of [-1,1])g.cyl(.102*s,.04,-.06,.035,.035,.01,5,white,0,0,PI/2)
  }}
 ]

 const slots=[
  {key:'hat',label:'Hat',items:hats},
  {key:'head',label:'Head',items:heads},
  {key:'outfit',label:'Outfit',items:outfits},
  {key:'shoes',label:'Shoes',items:shoes}
 ]
 const classic=[0,0,0,0]
 const wrap=(n,i)=>((n%slots[i].items.length)+slots[i].items.length)%slots[i].items.length
 const encode=look=>look.map((n,i)=>wrap(n|0,i)).join('-')
 const parsed=new Map()
 function decode(text){
   if(Array.isArray(text))return text
   if(typeof text!=='string'||!/^\d{1,2}(-\d{1,2}){3}$/.test(text))return null
   if(!parsed.has(text))parsed.set(text,text.split('-').map((n,i)=>wrap(+n,i)))
   return parsed.get(text)
 }
 const random=(rng=Math.random)=>slots.map(s=>Math.floor(rng()*s.items.length))
 // Bots wear a fixed look per seat so each opponent is recognisable.
 const crew=[[4,2,9,2],[3,0,3,9],[11,3,7,10],[8,6,5,1]]
 const bot=id=>crew[((id|0)%crew.length+crew.length)%crew.length]
 // The client points this at the player's own look and the room's looks.
 // Return undefined to fall back to the seat's bot look.
 let source=()=>undefined
 function of(p){
   const own=decode(p?.look)
   if(own)return own
   return decode(source(p?.id))||bot(p?.id)
 }

 // Each piece is built once per colour, run through the z-fighting guard
 // and stamped as plain triangles. Mesh instances stay reserved for weapons.
 function head(g,look,c,glow=0,eye=ivory){
   const h=heads[look[1]]||heads[0],hat=hats[look[0]]||hats[0]
   g.stamp('look-head-'+look[0]+'-'+look[1]+c+glow+eye,m=>{
     h.draw(m,c,glow,eye)
     m.group([0,h.top,0],0,0,0,1,()=>hat.draw(m,c,glow))
   })
 }
 const outfitOf=look=>outfits[look[2]]||outfits[0]
 const torso=(g,look,c,glow=0)=>g.stamp('look-torso-'+look[2]+c+glow,m=>outfitOf(look).draw(m,c,glow))
 const shoe=(g,look,c,glow=0)=>g.stamp('look-shoe-'+look[3]+c+glow,m=>(shoes[look[3]]||shoes[0]).draw(m,c,glow))
 // Limb colours: upper arm, forearm and thigh. Shins keep the team colour.
 // Bare outfits also set skin: gloves become hands, in both perspectives.
 const limbs=(look,c)=>{
   const o=outfitOf(look)
   return {sleeve:o.sleeve(c),forearm:o.forearm||iron,thigh:o.thigh||iron,glove:o.skin||leather,
     skin:o.skin?{base:o.skin,crease:dark(o.skin,.16),tip:mix(o.skin,'#ffd9c4',.35),nail:mix(o.skin,'#ffffff',.55)}:null}
 }
 return {slots,classic,encode,decode,random,bot,of,head,torso,shoe,limbs,
   set source(fn){source=fn},get source(){return source}}
})()
