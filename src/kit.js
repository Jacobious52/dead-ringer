// Client presentation of field tools. Simulation state alone determines area and life.
const Kit=(()=>{
  const equipment={
    ember:{name:'CINDER BOOTS',color:'#ff8449',hint:'FIREPROOF  /  SPRINT THROUGH FLAMES'},
    mirror:{name:'MIRROR',color:'#c7a2ff',hint:'MIRROR  /  REFLECT NEXT PROJECTILE'},
    dynamo:{name:'DYNAMO',color:'#ffec64',hint:'DYNAMO  /  FASTER FIRE IN THE AIR'}
  }
  const glyphs={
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
    if(type==='mirror'){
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
    for(const b of state.fields||[]){
      const {weapon:w,x,y,z,radius:r,life}=b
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
