// Client presentation of field tools. Simulation state alone determines area and life.
const Kit=(()=>{
  const equipment={
    plug:{name:'MAGIC PLUG',color:'#db91ff',hint:'MAGIC PLUG  /  FALL RESCUE OR [C] + [SPACE] TO POP'},
    socks:{name:'SOCKS',color:'#7affc4',hint:'SOCKS  /  SILENT STEPS + LONG SLIDES'},
    arms:{name:'FOUR ARMS',color:'#ffcb45',hint:'GENERAL KENOBI  /  4× FIRE RATE  ·  9 SECONDS'},
    ember:{name:'CINDER BOOTS',color:'#ff8449',hint:'FIREPROOF  /  SPRINT THROUGH FLAMES'},
    mirror:{name:'MIRROR',color:'#c7a2ff',hint:'MIRROR  /  REFLECT NEXT PROJECTILE'},
    dynamo:{name:'DYNAMO',color:'#ffec64',hint:'DYNAMO  /  FASTER FIRE IN THE AIR'}
  }
  const glyphs={
    coin:'M2 12H36V15H52V22H32L30 26H21L15 39H5L11 23H2ZM19 16V21H29V16ZM49 10A10 10 0 1 0 69 10A10 10 0 1 0 49 10ZM53 10L59 4L65 10L59 16Z',
    balloon:'M24 9A9 9 0 1 0 42 9A9 9 0 1 0 24 9ZM7 16A8 8 0 1 0 23 16A8 8 0 1 0 7 16ZM9 26H42L56 19H62V39H56L42 33H27L22 40H14L17 33H9ZM46 9A6 6 0 1 0 58 9A6 6 0 1 0 46 9Z',
    trident:'M1 34L36 16L31 10L38 5L53 1L46 10L44 7L37 11L42 14L58 6L56 3L71 1L60 12L60 9L44 18L45 24L53 20L51 17L64 16L55 26L42 30L38 22L5 40Z',
    pearl:'M11 10L26 18L35 27L44 18L61 10L65 22L55 34L44 38H26L15 34L6 22ZM24 30L13 19L16 26ZM47 30L58 19L55 26ZM25 11A10 10 0 1 0 45 11A10 10 0 1 0 25 11Z',
    fan:'M2 17Q32-14 70 17L39 35L41 39H31L33 35ZM11 15L29 29L15 12ZM24 8L33 27L28 7ZM34 6L36 28L38 6ZM44 7L39 27L48 8ZM57 12L43 29L61 15Z',
    star:'M35 1L39 13L58 7L49 21L63 32L43 29L34 40L31 27L11 35L21 20L7 8L29 13ZM29 20A6 6 0 1 0 41 20A6 6 0 1 0 29 20Z',
    pan:'M3 32L33 20A18 18 0 1 1 36 28L6 39ZM39 19A12 12 0 1 0 63 19A12 12 0 1 0 39 19ZM45 19A6 6 0 1 0 57 19A6 6 0 1 0 45 19Z',
    hive:'M1 21L9 9H25L33 21L25 33H9ZM8 21L13 28H21L26 21L21 14H13ZM30 9H40V33H30L37 21ZM44 10H53V31H44ZM57 12L71 21L57 29ZM28 1H39L44 7H32ZM28 39H39L44 34H32Z',
    drill:'M1 7H29V30H19L15 40H6L11 30H1ZM6 12H18V17H6ZM32 6H40L34 31H32ZM44 9L52 11L47 28L38 30ZM56 12L63 15L60 24L51 27ZM67 16L72 20L64 23Z',
    duo:'M2 3H45V8H65V14H23L18 18H7L12 14H2ZM9 21H52V25H71V31H29L24 39H13L17 31H9ZM18 7V11H28V7ZM24 25V29H34V25Z',
    rod:'M4 33L33 16L38 23L9 40ZM32 13L35 6L46 2L39 11L42 17L51 18L60 12L53 24L42 26ZM56 1L47 11H53L43 22L68 7H58L65 1Z',
    prism:'M6 17H27L34 3L55 37H13L22 23H6ZM24 31H45L34 13ZM45 12L68 1L70 5L48 15ZM50 18H71V22H53ZM55 25L71 32L69 36L58 30Z',
    bass:'M3 12H34L45 6H52V32H45L34 25H21L16 37H8L12 25H3ZM56 9Q65 19 56 29L59 32Q71 19 59 6ZM63 4Q76 19 63 34L66 37Q80 19 66 1Z',
    whip:'M3 33L24 19L29 26L7 40ZM25 20Q47-11 64 7Q77 27 53 35Q34 40 32 27Q31 15 53 13L56 17Q36 18 36 26Q38 36 55 30Q71 23 60 9Q47-3 28 24Z',
    rapier:'M3 32L20 24Q12 14 22 12L28 19L70 1L31 24L35 34Q26 38 23 28L5 38ZM9 30Q15 42 24 31L22 28Q16 36 12 29Z',
    guitar:'M2 32L9 25L15 26L42 14L34 8L50 10L63 1L56 15L71 29L48 22L39 33L41 20L16 31L12 36L5 37Z',
    rings:'M3 12H10V32H3ZM13 9H21V34H13ZM24 7H32V35H24ZM35 6H45L55 12V7H64V23L56 30H35ZM46 11V15H51V11Z',
    camera:'M4 8H22L25 2H44L47 8H68V36H4ZM23 22A13 13 0 1 0 49 22A13 13 0 1 0 23 22ZM28 22A8 8 0 1 0 44 22A8 8 0 1 0 28 22ZM52 12H62V17H52Z',
    flail:'M4 31L33 8L39 15L10 38ZM40 8L57 12L56 16L39 12ZM58 15L63 18L70 17L68 24L72 30L65 31L59 38L55 33L47 34L49 27L45 21L54 20Z',
    hammer:'M9 33L40 15L35 7L51 1L65 24L49 34L44 25L14 40ZM47 10L58 26L53 28L43 12Z',
    fish:'M1 5L18 15Q40-6 71 17Q48 45 18 25L1 36L6 19ZM52 11V17H58V11Z',
    elephant:'M1 19L26 10H70V14H35V21H27L33 31H25L19 24L1 32ZM64 6H71V19H64Z',
    crossbow:'M1 14H49L35 3H45L58 14H64L63 10L72 18L63 26L64 22H57L42 36H34L49 22H23L17 36H7L12 22H1Z',
    blower:'M1 9H27V15H41V19H60L70 14V32L60 27H37V31H1ZM8 13V25H20V13ZM8 1H24V6H8Z',
    microwave:'M1 7H40V14H47L57 6V32L47 23H40V31H22L16 39H9L11 31H1ZM6 12H27V26H6ZM31 12V17H36V12ZM31 22V27H36V22ZM61 7L64 4Q78 19 64 34L61 31Q71 19 61 7Z',
    minigun:'M2 8H26V12H69V17H27V20H69V25H26V29H15L10 37H3L6 29H2ZM5 2H22V6H5ZM48 8H54V29H48ZM63 8H69V29H63Z',
    scroll:'M9 1H61V8H56V31H61V38H9V31H14V8H9ZM20 8V31H50V8ZM23 13H39V10L47 15L39 20V17H23ZM23 24L31 19V22H47V26H31V29Z',
    staff:'M6 32L37 14L34 5L47 5L43 11L49 20L56 19L51 28L40 21L10 39ZM48 8L66 1L60 15L52 17Z',
    bloom:'M3 34L32 17L36 23L7 40ZM29 13L48 9L40 16L43 23L54 21L39 30ZM47 16L62 0H71L60 10H70L48 29L56 16Z',
    wand:'M5 32L40 14L43 20L9 38ZM52 0L56 8L67 7L60 14L66 24L55 20L48 29L47 18L38 12L49 10Z',
    chrono:'M14 2H56V7H50L41 19L50 32H56V37H14V32H20L29 19L20 7H14ZM26 7L35 17L44 7ZM26 32H44L35 23Z',
    storm:'M3 12H28L20 22H33L25 29H20L17 38H8L12 23H3ZM44 0L26 19H40L29 37L58 13H43L55 0ZM53 6H68V10H50ZM54 22H68V26H49Z',
    tow:'M2 14H45L39 6L47 8L69 18L47 28L39 30L45 22H21L16 37H7L12 22H2ZM22 25H37V35H22ZM26 28V32H33V28Z',
    mortar:'M4 7H19V11H35V5H68V27H35V21H22L17 37H8L13 21H4ZM45 9V23H49V9ZM54 9V23H58V9Z',
    tar:'M1 14H10V7H33V14H46L56 4H66V10H60L49 25H37V35H6ZM16 12V16H27V12ZM60 29L65 18L70 29Q65 37 60 29Z',
    spring:'M3 15H16V10H25V29H20L16 38H7L12 25H3ZM28 8L36 24L42 8L50 24L56 8L63 24V3H69V34H63V30H57L55 22L50 34L42 18L36 34L28 20Z'
  }
  function item(m,type){
    const c=equipment[type]?.color
    if(!c)return false
    const iron='#252136',brass='#d18653',silver='#c4d2f1'
    if(type==='plug'){
      // Amethyst teardrop, narrow gold stem and a flared, luminous foot.
      // Share each ring between facets so the silhouette reads as it spins.
      m.cyl(0,-.319,0,.19,.227,.035,12,iron,2)
      m.cyl(0,-.29,0,.227,.226,.023,12,c,4)
      m.cyl(0,-.259,0,.226,.066,.04,12,brass,2)
      m.cyl(0,-.191,0,.054,.061,.101,12,'#ffb450',2)
      m.cyl(0,-.142,0,.074,.093,.028,12,brass,2)
      const profile=[[-.13,.09],[-.086,.162],[-.025,.184],[.041,.179],[.24,.097],[.319,.049],[.337,0]]
      const colors=['#6517ac','#9426e1','#bd53ff','#b74aff','#ce77ff','#f5bdff']
      const ring=profile.map(([y,r])=>Array.from({length:12},(_,i)=>[r*Math.cos(i*Math.PI/6),y,r*Math.sin(i*Math.PI/6)]))
      for(let j=0;j<ring.length-1;j++)for(let i=0;i<12;i++){
        const a=ring[j],b=ring[j+1],k=(i+1)%12
        const shine=i%4===0&&j>=3
        if(j<ring.length-2)m.tri(a[i],b[i],b[k],shine?'#ffe2ff':colors[j],shine?4:2)
        m.tri(a[i],b[k],a[k],colors[j],2)
      }
    }else if(type==='socks'){
      for(const s of [-1,1])m.group([s*.14,0,0],s*.41,0,s*.16,1,()=>{
        m.box(0,.07,0,.185,.39,.17,silver)
        for(let j=0;j<3;j++)m.box(0,.24-j*.049,0,.198,.026,.18,j%2?iron:c,4)
        m.box(0,-.14,.076,.194,.164,.33,silver)
        m.box(0,-.14,.24,.2,.154,.096,c,4)
        m.box(0,-.136,-.062,.2,.171,.111,'#f75076',2)
      })
    }else if(type==='arms'){
      m.cyl(0,0,0,.154,.154,.42,8,iron,2)
      for(const a of [-1,1])for(const s of [-1,1]){
        const fist=[s*.35,.22*a,.095]
        m.bar([s*.084,.11*a,0],fist,.115,.115,brass,2)
        m.box(...fist,.161,.163,.165,c,4)
        for(let i=-1;i<=1;i++)m.box(.35*s+i*.05,.22*a,.19,.04,.14,.052,iron,2)
      }
    }else if(type==='mirror'){
      m.cyl(0,0,0,.31,.31,.104,8,brass,2,Math.PI/2)
      for(const a of [-1,1]){
        m.cyl(0,0,.057*a,.268,.268,.022,8,c,4,Math.PI/2)
        m.cyl(0,0,.071*a,.225,.225,.02,8,iron,2,Math.PI/2)
        m.box(0,.02,.085*a,.068,.37,.015,silver,4,0,0,-.56)
        m.box(.104,-.05,.086*a,.035,.19,.015,c,4,0,0,-.56)
      }
    }else if(type==='ember'){
      for(const a of [-1,1]){
        m.group([a*.148,-.012,0],a*.25,0,0,1,()=>{
          m.box(0,-.095,0,.21,.16,.421,iron,2)
          m.box(0,.04,-.081,.19,.22,.205,brass,2)
          m.box(0,-.18,0,.212,.039,.42,c,4)
          for(let j=0;j<3;j++)m.cyl(0,.174,-.084+.065*(j-1),.067,.003,j===1?.29:.16,5,c,4,-.13)
        })
      }
    }else{
      m.cyl(0,0,0,.165,.165,.39,8,iron,2)
      for(let i=-2;i<=2;i++)m.cyl(0,i*.081,0,.187,.187,.039,8,c,4)
      for(const a of [-1,1]){
        m.cyl(0,.225*a,0,.21,.21,.067,8,brass,2)
        m.cyl(0,.287*a,0,.078,.078,.061,8,silver,2)
        m.box(.19*a,0,0,.039,.424,.081,silver,2)
      }
    }
    return true
  }
  function fields(g,state,clock){
    const {sin,cos,PI}=Math
    for(const q of state.players||[]){
      if(!q.hp||q.stealth)continue
      const cook=q.cookUntil>state.elapsed?q.cooked:0
      const marks=q.markUntil>state.elapsed?q.marks:0
      if(!cook&&!marks)continue
      for(let j=0;j<cook+marks;j++){
        const a=clock*5+j*PI*.83
        g.box(q.x+.53*cos(a),q.y+q.eye*(.55+.2*sin(a)),q.z+.53*sin(a),.056,.108,.052,j<cook?'#d7fe44':'#52deff',4,a,.4)
      }
    }
    for(const b of state.fields||[]){
      const {weapon:w,x,y,z,radius:r,life}=b
      if(w==='crossbow'){
        g.cyl(x,y,z,.066,.042,.28,6,'#cc6e3e',2,1.57)
        const tick=.074+.041*Math.sin(clock*38)
        g.box(x,y,z-.16,tick,tick,tick,'#ff3a34',4,clock*3)
        continue
      }
      if(!['chrono','tar','spring'].includes(w))continue
      const c=Models.tones[w],scale=Math.min(1,life*4)
      if(w==='chrono'){
        g.group([x,y,z],clock*.37,0,0,r,()=>g.instance('stasis',m=>{
          for(const a of [-1,0,1]){
            const pt=i=>[sin(i*PI/30)*cos(a*.86),cos(i*PI/30),sin(i*PI/30)*sin(a*.86)]
            for(let i=0;i<60;i++){
              if(i%5===0)m.bar(pt(i),pt(i).map(k=>k*.91),.015,.012,'#ffe6b5',4)
              else m.bar(pt(i),pt(i+1),.006,.006,c,4)
            }
          }
        }))
        for(let i=0;i<16;i++)g.box(x+r*sin(i*2.4),y+r*.31*sin(i*2.4+clock),z+r*cos(i*2.4),.05,.075*scale,.05,c,4,clock,i)
      }else if(w==='tar'){
        g.cyl(x,y-.041,z,r,r*.99,.023,24,'#372943',2)
        for(let i=0;i<24;i++){
          const a=PI*i/12,t=clock*3+i
          g.box(x+r*.93*sin(a),y-.013,z+r*.93*cos(a),r*.19,.025*scale,.08,c,4,a)
          if(i%2)g.cyl(x+r*.64*sin(a),y-.014,z+r*.64*cos(a),.085,.01,.073+.06*sin(t),6,'#a79a44',2)
        }
      }else{
        const t=clock*5,h=.16+.096*sin(t)
        g.cyl(x,y-.04,z,r,r,.068,12,'#311939',2)
        g.cyl(x,y+h,z,r*.93,r*.93,.067,12,c,4)
        g.cyl(x,y+h+.04,z,r*.86,r*.86,.029,12,'#3e2954',2)
        for(let j=0;j<8;j++){
          const a=j*PI/4
          g.box(x+r*.58*sin(a),y+h+.066,z+r*.58*cos(a),.136,.024,r*.39,c,4,a)
        }
        for(let k=0;k<3;k++)for(const a of [-1,1]){
          const e=y+.39+k*.26+.085*sin(t)
          g.bar([x+a*.36,e,z],[x,e+.23,z],.075,.069,k===2?'#fff6d5':c,4)
        }
      }
    }
  }
  return {equipment,glyphs,item,fields}
})()
