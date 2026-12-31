// Procedural foley and weapons. Bake each short mono voice once; at runtime
// a shared stereo room, distance filtering and dynamics mix the instances.
const SFX=(()=>{
  const rate=32000, pi2=2*Math.PI, cache=new Map()
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
  let ctx, master, bus, roomSend, volumeSetting=.56
  const random=(a,b)=>a+Math.random()*(b-a)
  // Sounds that pick one of three takes per play, besides footsteps.
  const varied=new Set(['wallStep','slide','pistol','hit','hurt','impact','slash','shotgun','smg','rifle','fragment'])

  // Stereo stone hall. Distinct early paths establish the scale, followed
  // by increasingly diffuse, dark reflections. No feedback or infinite tail.
  function hall(){
    const ir=ctx.createBuffer(2,Math.floor(ctx.sampleRate*1.42),ctx.sampleRate)
    for(let channel=0;channel<2;channel++){
      const a=ir.getChannelData(channel)
      let low=0,high=0
      for(let i=0;i<a.length;i++){
        const t=i/ctx.sampleRate
        if(t<.033)continue
        const white=random(-1,1)
        low+=(white-low)*(.51/(1+t*4))
        high+=(low-high)*.037
        a[i]=(low-high)*.052*Math.min((t-.033)*16,1)*Math.exp(-4.3*t)
      }
      for(const [j,ms] of [22,36,59,78,114,147].entries()){
        const start=Math.floor(ctx.sampleRate*(ms+(channel?j%2?-5:6:0))/1000)
        let v=j%2?-.36:.41
        for(let k=0;k<25;k++){ a[start+k]+=v/(1+j*.47);v*=.63 }
      }
    }
    const convolver=ctx.createConvolver()
    convolver.normalize=false
    convolver.buffer=ir
    convolver.connect(bus)
    return convolver
  }
  const recordings=/* embeddedVoices */{}
  // Match integrated loudness within each group. Leave screams 3 dB louder.
  const levels={moan:[.88,.71,1.35],scream:[.93,1.05,.62]}
  async function decodeWail(key,encoded,index){
    try{
      const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
      const buffer=await ctx.decodeAudioData(bytes.buffer)
      cache.set(key+'-'+index,{buffer,level:levels[key][index],wet:key==='moan'?.46:.5})
    }catch(error){
      console.warn('Could not decode grunt sound',key,index,error)
    }
  }
  function init(){
    const Audio=window.AudioContext || window.webkitAudioContext
    if(!Audio)return
    if(!ctx){
      ctx=new Audio({latencyHint:'interactive'})
      master=ctx.createGain()
      master.gain.value=volumeSetting
      // Short attack for groups of explosions. Final soft ceiling catches
      // simultaneous peaks without forcing everyday sounds through hard clipping.
      bus=ctx.createDynamicsCompressor()
      bus.threshold.value=-10; bus.knee.value=8; bus.ratio.value=5
      bus.attack.value=.003; bus.release.value=.16
      const ceiling=ctx.createWaveShaper()
      ceiling.curve=Float32Array.from({length:4097},(_,i)=>{
        const x=i/2048-1, a=Math.abs(x)
        return a<.56?x:Math.sign(x)*(.56+.40*Math.tanh((a-.56)/.40))
      })
      bus.connect(ceiling);ceiling.connect(master);master.connect(ctx.destination)
      roomSend=ctx.createGain()
      roomSend.connect(hall())
      for(const [key,clips] of Object.entries(recordings)){
        clips.forEach((data,i)=>decodeWail(key,data,i))
      }
      // Avoid constructing every sound on the start-button gesture.
      const queue=['pistol','hit','tag','critical','finish','step','dash','slide','wall','wallStep','pickup','shotgun','rocket','boom','hurt','slash','bell','gravity','death','flyby','pull','slam','grapple','return','rumble','jet','gear','spark','fissure','siphon','portal','crystal','smg','rifle','sniper','knife','shuriken','claymore','tnt','detonator','trip','ready','bomb','tome','axe','chop','pin','fragment','nova']
      // Varied sounds pick one of three takes per play. Bake every take up front
      // so a first footstep or shot mid-match never synthesizes on the frame.
      const takes=['step','stepEarth','stepIce','stepMetal','stepWater','stepWood',...varied]
      queue.push('headshot','cut','jump','land','kick','metal','clash','draw','empty',...takes.flatMap(k=>[k+':1',k+':2']),'knife:1')
      const warm=()=>{
        if(!queue.length)return
        const [key,take]=queue.shift().split(':')
        sample(key,Number(take)||0);setTimeout(warm,55)
      }
      setTimeout(warm,60)
    }
    if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume()
  }
  function volume(v){
    if(!Number.isFinite(v))return
    volumeSetting=clamp(v,0,1)
    if(master)master.gain.setTargetAtTime(volumeSetting,ctx.currentTime,.01)
  }

  // A single impulse response for the scene. Only the reflections follow
  // the enclosure, so crossing a doorway won't pump the dry mix.
  function enclosure(amount){
    if(roomSend)roomSend.gain.setTargetAtTime(.22+clamp(amount,0,1)*1.23,ctx.currentTime,.095)
  }
  function sample(key,variant=0){
    const cacheKey=key+'-'+variant
    if(cache.has(cacheKey))return cache.get(cacheKey)
    const data=new Float32Array(rate*3)
    let end=0, level=.55, wet=.25
    // Band-limited turbulence with independent high and low edges. A moving
    // band and a decaying envelope separate the crack, expanding gas and body.
    function air(start,len,gain,hz,top,attack=.001,decay=6,sweep=.35){
      const offset=Math.round(start*rate), count=Math.round(len*rate)
      const ratio=Math.pow(sweep,1/count), up=Math.max(1,Math.round(attack*rate))
      let lo=1-Math.exp(-pi2*hz/rate),hi=1-Math.exp(-pi2*top/rate)
      let a=0,b=0,g=gain*Math.sqrt(1.7/(hi-lo)),fall=Math.exp(-decay/Math.max(1,count-up))
      for(let i=0;i<count;i++){
        const v=Math.random()*2-1
        a+=(v-a)*lo; b+=(v-b)*hi
        data[offset+i]+=(b-a)*g*Math.min(1,i/up)
        if(i>=up)g*=fall
        lo*=ratio;hi*=ratio
      }
      end=Math.max(end,offset+count)
    }
    function ring(start,len,gain,hz,last=hz,bend=.025,attack=.001){
      const offset=Math.round(start*rate), count=Math.round(len*rate)
      let phase=0, diff=(hz-last)*pi2/rate, base=last*pi2/rate
      const up=Math.max(1,attack*rate), drift=Math.exp(-1/(rate*bend)), fall=Math.exp(-6/Math.max(1,count-up))
      for(let i=0;i<count;i++){
        phase+=base+diff
        data[offset+i]+=Math.sin(phase)*gain*Math.min(1,i/up)
        diff*=drift
        if(i>=up)gain*=fall
      }
      end=Math.max(end,offset+count)
    }
    // Short steel-on-steel contact with inharmonic modes.
    function metal(t,g,f,len){
      air(t,.032,g*.56,1650,9800,.0002)
      for(const [i,r] of [1,1.49,2.14,3.96,5.17].entries()){
        if(r*f>12900)break
        ring(t,len/(1+i*.22),g*.46/(1+i*.5),f*r,f*r*.994,.037,.0004)
      }
    }
    function bolt(t,g,f=1){
      air(t,.037,g,430,4700,.0005)
      ring(t,.054,g*.67,807*f,245*f,.006)
      metal(t+.006,g*.44,1190*f,.085)
      air(t+.013,.041,g*.38,125,1300)
    }
    function debris(t,g,n){
      for(let j=0;j<n;j++){
        const time=t+j*random(.019,.041), r=g*random(.45,1)/(1+j*.24)
        air(time,random(.018,.052),r,600,6400,.0004)
        ring(time,.034,r*.6,random(450,2450),random(180,490),.003)
      }
    }
    function pressure(t,g,weight){
      air(t,.047,g*.72,1700,13000,.00035,5)
      air(t,.136,g*.75,560,6200,.001,5,.17)
      air(t+.001,.32*weight,g*.88,105,1120,.004,5,.24)
      air(t+.005,.48*weight,g*.61,38,310,.011,6,.53)
      ring(t,.18*weight,g*.77,290/weight,85/weight,.009)
      ring(t+.003,.33*weight,g*.67,133/weight,61/weight,.018,.004)
    }
    function thud(t,g){
      air(t,.11,g,140,1300,.001,6,.27)
      ring(t,.15,g*.83,176,58,.011,.002)
    }
    switch(key){
      case 'chrono':
        level=.52;wet=.58
        air(0,.58,.5,240,4800,.16,4,.1)
        ring(0,.52,.53,112,1014,.17,.048)
        for(const t of [.028,.114,.247,.438])metal(t,.72,1800-t*1840,.129)
        ring(.35,.49,.6,381,58,.051)
        break
      case 'storm':
        level=.56;wet=.35
        ring(0,.17,.55,1560,88,.027)
        for(const t of [0,.024,.065,.095]){
          air(t,.064,.95,730,11900,.0005,5,.12)
          ring(t,.078,.31,105,1760,.014)
        }
        thud(.058,.56)
        break
      case 'tow':
        level=.61;wet=.2
        bolt(0,1,.65);metal(.008,.85,635,.46)
        air(0,.37,.58,160,4400,.009,4,.24)
        for(let i=0;i<12;i++)metal(.045+i*.016+i*i*.00052,.41-i*.016,1560-i*68,.038)
        break
      case 'mortar':
        level=.78;wet=.38
        pressure(0,1,1.42);thud(.027,.96)
        ring(0,.78,.98,118,38,.062)
        ring(.024,.54,.59,592,134,.098)
        bolt(.19,.61,.58);metal(.31,.53,615,.24)
        break
      case 'tar':
        level=.63;wet=.17
        air(0,.27,.69,118,1970,.017,4,.14);thud(0,.71)
        for(let i=0;i<8;i++){
          const f=random(115,340)
          ring(.014+i*.035,.108,.39,f,f*2.2,.025,.007)
        }
        break
      case 'spring':
        level=.61;wet=.28
        bolt(0,.7);metal(.02,.42,1245,.24)
        for(let i=0;i<5;i++)ring(.019+i*.051,.23,.48-i*.056,650-i*88,137+i*56,.016)
        break
      case 'elephant':
        level=.93;wet=.52
        pressure(0,1.16,1.54);thud(.019,1.1);ring(.02,.87,.74,117,33,.09)
        air(.047,.62,.74,89,4500,.006,5,.15);bolt(.44,.74,.62);metal(.55,.32,2051,.29)
        break
      case 'crossbow':
        level=.66;bolt(0,.81,1.53);air(.014,.26,.45,1180,6800,.012,4,.33)
        for(let i=0;i<4;i++)ring(.009,.34-i*.042,.42/(i+1),554*(i+1),168*(i+1),.035)
        break
      case 'minigun':
        level=.38;wet=.15
        thud(0,.92);air(0,.108,.83,142,4250);metal(.012,.57,1296,.08);ring(.019,.087,.52,244,62)
        break
      case 'blower':
        level=.25;wet=.08
        air(0,.27,.94,261,4400,.039,3,.72);ring(0,.19,.2,306,483,.065,.021)
        break
      case 'microwave':
        level=.34;wet=.13
        ring(0,.207,.72,83,149,.067,.009);ring(.012,.142,.48,682,1160,.031)
        air(0,.13,.45,850,4200,.014)
        break
      case 'gather':
        level=.57;wet=.53
        air(0,1.49,.4,185,1100,1.28,1.8,4)
        for(let i=0;i<3;i++)ring(i*.074,1.34,.24,64+i*21,625+i*43,1.13,1.15)
        break
      case 'bloom':
        level=.48;wet=.39
        thud(0,.84);air(0,.43,.84,240,8200,.002)
        air(.012,1.19,.24,360,5100,.07,1.3,.67)
        for(let i=0;i<14;i++){
          const at=i*.078
          ring(at,.22,.22,random(104,137),59,.16)
          air(at,.123,random(.16,.53),1900,9000,.001,5,.27)
        }
        break
      case 'crumble':
        level=.47;wet=.26
        for(let i=0;i<12;i++){
          const at=i*.041
          air(at,.092,.44,560,6700,.001,5,.43)
          ring(at,.12,.31,random(680,1600),180,.02)
        }
        break
      case 'wand':
        level=.5;wet=.51
        for(let i=0;i<6;i++)ring(i*.017,.32,.31,1160+i*119,337+i*39,.067,.008)
        break
      case 'staff':
        level=.57;wet=.49
        air(0,.46,.51,813,6900,.032);thud(.04,.35)
        for(let i=0;i<7;i++)metal(i*.011,.23,random(1650,3900),.29)
        break
      case 'scroll':
        level=.53;wet=.5
        air(0,.37,.46,1400,7800,.044)
        ring(.02,.54,.69,68,1050,.12,.079);ring(.16,.39,.74,1042,57,.088)
        break
      case 'coin':
        level=.59;pressure(0,.85,.74);bolt(.066,.41,1.37);metal(.17,.27,2040,.24)
        break
      case 'flip':
        level=.52;metal(0,1,2091,.59);metal(.06,.42,3156,.41);air(0,.23,.2,871,5840,.023)
        break
      case 'balloon':
        level=.53;thud(0,.45);ring(.008,.26,.7,205,1010,.054);air(0,.31,.41,1340,7000,.06)
        break
      case 'pop':
        level=.63;air(0,.083,.89,132,9400);ring(0,.096,.97,1507,82,.012);thud(.013,.54)
        break
      case 'trident':
        level=.51;metal(0,.54,1107,.41);air(.01,.33,.59,490,4030,.087)
        for(let j=0;j<5;j++)ring(.11+j*.016,.12,.29,random(331,620),random(861,1593),.043)
        break
      case 'pearl':
        level=.53;wet=.51;air(0,.36,.37,662,4100,.042)
        ring(0,.51,.67,409,115,.14);ring(.047,.39,.36,533,1627,.078,.07)
        break
      case 'fan':
        level=.51;air(0,.21,.63,430,4360,.032)
        for(let j=0;j<7;j++)bolt(j*.012,.26,1.63+.12*j)
        metal(.081,.31,2640,.21);air(.286,.124,.29,570,6730,.023);bolt(.39,.42,1.83)
        break
      case 'jackpot':
        level=.68;thud(.005,.84);air(0,.41,.69,121,3900,.011,6,.22)
        for(let j=0;j<12;j++)metal(.014+j*.027,.32-j*.016,random(920,3360),.24)
        break
      case 'star':
        level=.48;metal(0,.59,1930,.32)
        for(let i=0;i<5;i++)air(.049*i,.081,.56-.055*i,570,5210,.023)
        break
      case 'catch':
        level=.37;thud(0,.44);metal(.014,.52,1693,.18)
        break
      case 'pan':
        level=.57;air(0,.202,.35,217,1800,.045);metal(.105,.97,587,.55);metal(.108,.32,763,.37)
        break
      case 'hive':
        level=.42;bolt(0,.32,1.6);air(.019,.39,.24,170,1900,.067)
        for(const h of [173,185,368,549,738])ring(.009,.47,.24,h*1.34,h,.068,.044)
        break
      case 'drill':
        level=.43;air(0,.2,.39,147,2200);ring(0,.23,.53,191,681,.048)
        for(let i=0;i<7;i++)metal(i*.019,.41,random(563,729),.06)
        break
      case 'duo':
        level=.53;pressure(0,.77,.65);bolt(.042,.63,1.76)
        break
      case 'volley':
        level=.61
        for(let j=0;j<6;j++){pressure(.024*j,.41,.61);bolt(.024*j,.28,1.4+.12*(j%2))}
        break
      case 'rod':
        level=.49;wet=.5;air(0,.5,.47,201,3500,.17);ring(.007,.47,.46,169,1190,.153,.12)
        break
      case 'thunder':
        level=.76;wet=.52
        air(0,.092,.8,672,9000);pressure(.009,.74,1.47);air(.08,1.03,.58,49,319,.18)
        break
      case 'summon':
        level=.54;wet=.59
        air(0,.94,.72,53,1460,.78,4,2.6)
        for(let j=0;j<13;j++)air(.061*j,.112,.15+.017*j,947,8300,.003,6,.43)
        ring(.01,.893,.41,61,386,.65,.29)
        break
      case 'heave':
        level=.59;air(0,.272,.83,290,3611,.104,3,.12);bolt(.043,.54,.58)
        break
      case 'thunderclap':
        level=.84;wet=.55
        metal(.001,.64,579,.67);pressure(.004,.93,.61);thud(.054,.69)
        air(.026,.247,.78,409,7621,.005);air(.04,1.43,.69,37,287,.15,4,.48)
        for(let i=0;i<8;i++)bolt(.071+.038*i,.42-i*.039,random(.5,1.69))
        break
      case 'castStar':
        level=.48;ring(0,.5,.38,860,53,.027);air(.021,.41,.61,470,5778,.029,4,.18)
        break
      case 'collapse':
        level=.58;wet=.51
        ring(0,1.58,.58,108,36,.11,.012);air(.015,1.52,.78,124,2910,1.17,2,.11)
        break
      case 'implosion':
        level=.79;wet=.48
        ring(0,.71,.96,223,39,.018,.06);pressure(.002,.83,.58);air(.081,.476,.57,412,4879,.027)
        break
      case 'glare':
        level=.46;air(0,.476,.83,2290,8910,.049,2,.72)
        for(let i=0;i<6;i++)bolt(i*.058,.21,random(1.23,2.33))
        break
      case 'gaze':
        level=.57;wet=.55;metal(0,.49,2748,.53);ring(.005,.52,.46,1553,189,.088,.28)
        break
      case 'petrify':
      case 'shatter':
        level=.59;thud(0,.66);debris(.012,.87,16);air(.004,.26,.72,330,5404)
        if(key==='shatter')metal(.016,.54,1347,.35)
        break
      case 'prism':
        level=.49;metal(0,.27,2189,.27)
        for(let j=-1;j<=1;j++)ring(.003,.27,.33,2187+j*181,220+j*24,.035)
        break
      case 'bass':
        level=.86;wet=.31
        air(0,.12,.38,110,2590);ring(0,.72,1.24,220,43,.053)
        ring(.015,.49,.54,131,64,.084);air(.054,.45,.34,56,410,.082)
        break
      case 'whip':
        level=.61;wet=.36;air(0,.18,.35,1370,5300,.107)
        air(.139,.093,.94,1300,8800);bolt(.148,.72,2.14)
        break
      case 'rapier':
        level=.48;air(0,.19,.38,1890,6908,.038);metal(.043,.49,2130,.25)
        break
      case 'rings':
        level=.48;thud(.026,.75);metal(.039,.22,1300,.24);ring(.036,.2,.39,960,190,.066)
        break
      case 'guitar':
        level=.56;wet=.44
        for(let j=0;j<6;j++)ring(j*.008,.58,.25,118*(j+1),87*(j+1),.014)
        air(.014,.347,.37,175,1520,.014);bolt(.03,.41,.85)
        break
      case 'camera':
        level=.54;bolt(0,.8,1.8);bolt(.094,.63,2.15);ring(.012,.25,.38,810,2985,.091)
        break
      case 'flail':
        level=.56;air(0,.29,.45,250,2330,.026)
        for(let i=0;i<6;i++)metal(.038*i,.39,random(990,1780),.115)
        break
      case 'fish':
        level=.57;air(.01,.16,.57,115,2000,.023);ring(.026,.19,.5,277,62,.063)
        for(let i=0;i<4;i++)ring(.096+i*.018,.07,.33,120+i*40,370+i*90)
        break
      case 'hammer':
        level=.7;wet=.39;bolt(0,.62,.46);ring(.018,.28,.53,94,654,.094,.035)
        air(.09,.32,.7,123,3250,.114);metal(.211,.47,675,.4)
        break
      case 'breakGuard':
        level=.48;wet=.38;metal(0,.9,1031,.52);thud(.02,.63);metal(.065,.67,1856,.31)
        break
      case 'orbit':
        level=.62;wet=.48
        air(0,.62,.48,70,1420,.048,4,.33)
        ring(0,.63,.65,490,65,.093,.018)
        ring(.025,.6,.27,99,613,.17,.017)
        break
      case 'disc':
        level=.61;wet=.25
        air(.002,.28,.58,750,5800,.003,3,.27)
        ring(0,.23,.44,180,920,.052,.007)
        ring(.005,.45,.22,2032,540,.28,.002)
        break
      case 'flask':
        level=.53;wet=.32
        air(.003,.39,.52,130,1980,.04,4,.26)
        ring(.003,.18,.26,1366);ring(.03,.14,.11,2000)
        break
      case 'jet':
        level=.47;wet=.22
        bolt(0,.31,.57)
        air(.009,.29,.52,214,3400,.017,3,.26)
        air(.018,.71,.36,40,970,.063,3,.52)
        ring(.016,.59,.19,116,413,.11,.043)
        break
      case 'gear':
        level=.48;wet=.32
        bolt(.003,.63,.57);thud(.011,.45)
        metal(.084,.47,800,.18)
        ring(.088,.321,.32,379,1417,.033,.011)
        break
      case 'spark':
        level=.52;wet=.44
        // Irregular breakdown and after-crackle.
        for(const [i,t] of [0,.008,.029,.037,.091,.134,.192,.247].entries()){
          air(t,.03,.79/(1+i*.32),745,10400,.0004,5,.11)
          ring(t,.042,.44/(1+i*.3),2670-i*165,87,.0045)
        }
        air(0,.19,.32,120,1144,.003)
        break
      case 'fissure':
        level=.5;wet=.41
        thud(0,.61);air(.015,.59,.67,53,641,.024,5,.2)
        ring(.027,.48,.61,197,40,.049,.006)
        debris(.079,.51,7)
        break
      case 'siphon':
        level=.35;wet=.27
        air(0,.226,.33,270,992,.038,3,1.45)
        ring(.034,.261,.47,118,778,.078,.035)
        ring(.091,.274,.27,223,1154,.067,.026)
        break
      case 'portal':
        level=.46;wet=.44
        air(.001,.19,.54,100,2000,.006,5,.08)
        ring(0,.205,.48,1278,78,.034,.002)
        air(.021,.387,.27,162,1071,.035,3,2.3)
        ring(.018,.44,.33,81,687,.15,.022)
        break
      case 'ready':
        // Knife fully drawn: a quick rising scrape along the edge that
        // blooms into a bright ringing "shing" with a high shimmer.
        level=.5;wet=.42
        air(0,.16,.3,1400,5000,.09,2,2.4)
        air(.11,.06,.22,3200,11000,.002,5,.6)
        metal(.12,.46,2490,.8)
        ring(.125,.95,.2,3740,3770,.06,.003)
        ring(.13,.8,.13,5610,5650,.05,.004)
        for(let i=0;i<4;i++)ring(.15+i*.045,.32,.07/(1+i*.4),6200+i*410,6200+i*410,.04,.002)
        break
      case 'crystal':
        level=.37;wet=.38
        air(.005,.269,.43,512,4350,.004,4,.33)
        for(let i=0;i<5;i++)metal(i*i*.01,.44/(1+i*.29),2439-297*i,.25)
        break
      case 'smg':
        // Short, suppressed snap with a bright cycling mechanism at 900 rpm.
        level=.63;wet=.16
        bolt(0,.42,1.63);ring(.001,.077,.69,492,124,.007)
        air(.001,.057,.74,387,4650,.0005,5,.14)
        air(.005,.122,.42,92,1160,.001,6,.32)
        bolt(.037,.37,1.38);metal(.113,.058,3460,.079)
        break
      case 'rifle':
        level=.72;wet=.32
        air(0,.034,.94,2150,12000,.00023,6,.3)
        pressure(.001,.83,.86)
        ring(.006,.16,.5,291,76,.015)
        bolt(.038,.41,.87);metal(.13,.081,1924,.162)
        break
      case 'sniper':
        // Ballistic crack, two distant returns, then manual bolt and brass.
        level=.98;wet=.6
        air(0,.063,.97,2670,14300,.0002,5,.053)
        pressure(.003,1.18,1.36)
        ring(.002,.436,.69,386,49,.023)
        ring(.016,.315,.24,2120,237,.067)
        air(.076,.458,.47,93,2220,.013,4,.17)
        air(.168,.487,.35,83,1523,.021,5,.31)
        bolt(.245,.42,.62);air(.296,.147,.25,472,4200,.049,4,.22)
        bolt(.397,.48,.79);metal(.448,.26,1461,.266)
        air(.58,.16,.37,387,2701,.056,4,1.33)
        bolt(.716,.52,.65);bolt(.785,.43,.89)
        metal(.936,.136,2250,.213);metal(1.05,.085,1884,.138)
        break
      case 'bomb':
        level=.63;wet=.25
        bolt(0,.56,.77);metal(.022,.43,1423,.27)
        air(.013,.253,.53,88,1400,.043,4,.163)
        air(.043,.415,.29,1802,9194,.037,4,.44)
        debris(.05,.18,8)
        break
      case 'pin':
        level=.54;wet=.32
        thud(0,.57);metal(.001,.52,487,.191);metal(.015,.24,1235,.17)
        break
      case 'fragment':
        level=.69;wet=.41
        pressure(0,.95,.76);debris(.017,.42,7)
        air(.017,.277,.54,116,2201,.007,4,.28)
        break
      case 'claymore':
      case 'spikes':
        // Legs snap open, the slab is pressed into the ground, a soft arm chirp.
        level=.5;wet=.2
        bolt(0,.4,.9);metal(.012,.12,1830,.09)
        thud(.05,.42);air(.05,.12,.3,90,900,.004,5,.3)
        ring(.24,.07,.13,2350,2350,.05,.002)
        break
      case 'tnt':
        // Tape tears, the bundle thumps down and the board beeps twice.
        level=.5;wet=.2
        air(0,.16,.34,900,6400,.01,3,.6)
        thud(.13,.5);metal(.14,.09,640,.12)
        for(const t of [.27,.39])ring(t,.06,.15,1880,1880,.05,.002)
        break
      case 'detonator':
        // A hard plastic click and a rising radio chirp.
        level=.55;wet=.14
        bolt(0,.6,1.3);metal(.004,.05,3100,.05)
        ring(.03,.09,.17,1400,2600,.03,.002)
        break
      case 'trip':
        // Three fast warning beeps as the fuse runs.
        level=.62;wet=.12
        for(const t of [0,.09,.18])ring(t,.06,.24,3150,3150,.05,.001)
        break
      case 'shuriken':
        level=.39;wet=.12
        air(0,.072,.49,1630,8700,.006,4,.1)
        metal(.004,.28,2460,.095)
        break
      case 'knife':
        level=.55;wet=.18
        air(0,.116,.53,1180,7130,.01,4,.18)
        ring(0,.155,.36,1662,176,.027,.007)
        for(let i=0;i<(variant?3:1);i++)metal(i*.023,.37,1794+i*173,.263)
        break
      case 'axe':
        level=.52;wet=.19
        air(0,.249,.38,76,1130,.069,3,1.74)
        thud(0,.29);metal(.039,.27,461,.195)
        break
      case 'chop':
        level=.86;wet=.31
        air(0,.286,.86,84,1320,.063,4,.12)
        air(.037,.235,.46,500,3612,.034,4,.32)
        ring(.005,.265,.49,373,56,.06,.052)
        thud(.067,.68);metal(.072,.25,389,.276)
        break
      case 'tome':
        level=.68;wet=.51
        // Folio flutter and three curling, detuned motes leaving the page.
        for(let i=0;i<3;i++){
          air(i*.031,.083,.32,704,6020,.013,5,.41)
          ring(i*.025,.451,.37,94+i*44,633+i*206,.119,.027)
          ring(.07+i*.03,.4,.23,1328+i*166,187,.087,.047)
        }
        air(0,.39,.44,83,1760,.037,4,1.43)
        break
      case 'nova':
        level=.8;wet=.56
        thud(0,.86);ring(.006,.51,.55,471,46,.034)
        air(0,.69,.6,165,4270,.029,5,.28)
        for(let i=0;i<9;i++)metal(.02+i*.033,.31,1352+i*169,.404)
        break
      case 'pistol':
        level=.81;wet=.43
        bolt(0,.39,1.3);pressure(.003,.82,.81)
        air(.007,.092,.47,950,5300,.0006)
        air(.034,.21,.29,260,2200,.008)
        bolt(.069,.33,1.38)
        metal(.292,.064,2640,.092);metal(.365,.032,3010,.065)
        break
      case 'shotgun':{
        level=.89;wet=.53
        pressure(0,1.09,1.31)
        air(.008,.31,.69,190,3200,.006,5,.16)
        air(.023,.39,.49,80,690,.013)
        // Receiver opening, extraction, slide and lock.
        bolt(.258,.56,.67); air(.274,.123,.26,500,3600,.031,3,.6)
        metal(.32,.22,1200,.15);bolt(.409,.56,.9);bolt(.437,.36,.62)
        metal(.607,.11,2110,.15);metal(.691,.07,2490,.09)
        break
      }
      case 'rocket':
        // Chamber kick, gas escaping the muzzle, then the receding motor.
        level=.86;wet=.32
        bolt(0,.61,.56);pressure(.005,.75,1.47)
        ring(.006,.29,.61,178,56,.02)
        air(.013,.29,.57,250,5750,.018,4,.14)
        air(.019,.67,.67,65,1250,.049,4,.21)
        air(.024,.48,.39,900,5420,.06,4,.17)
        ring(.021,.47,.44,359,67,.062,.016)
        ring(.033,.45,.16,1360,102,.099,.033)
        bolt(.414,.27,.63);metal(.466,.16,396,.19)
        break
      case 'flyby':
        // Brief hot jet at closest approach, with a falling engine whistle.
        level=.73;wet=.15
        air(0,.31,.67,460,6150,.023,4,.13)
        air(.004,.47,.69,85,860,.036,5,.29)
        ring(.003,.34,.28,1450,184,.051,.017)
        ring(.007,.43,.36,335,61,.064,.024)
        break
      case 'boom':
        level=.96;wet=.49
        pressure(0,1.16,1.46)
        air(.014,.61,.94,68,2270,.013,5,.103)
        air(.033,1.17,.73,41,374,.027,5,.38)
        ring(.012,.67,.74,108,40,.047,.007)
        // Second, softer pulse and shower of grit behind the pressure front.
        thud(.082,.63);ring(.087,.48,.38,162,57,.033)
        air(.117,.83,.52,100,1080,.022)
        debris(.066,.36,16)
        break
      case 'rumble':
        // Behind cover or across the hall only the low roll carries.
        level=.84;wet=.66
        thud(0,.62);ring(.008,.7,.51,104,48,.042,.009)
        air(.005,.8,.74,70,960,.009,5,.16)
        air(.04,1.27,.62,39,330,.038,5,.36)
        air(.139,.79,.37,91,630,.031)
        break
      case 'gravity':
      case 'pull':{
        level=.77;wet=.33
        const pull=key==='pull'
        for(const [i,f] of [1,1.036,2.76,4.23].entries()){
          const a=f*(pull?39:480), b=f*(pull?406:42)
          ring(0,.53,.53/(1+i),a,b,pull?.14:.041,pull?.074:.004)
        }
        if(pull){
          // Suction swells inward, then the coils clamp shut.
          air(0,.36,.56,96,1180,.149,6,3.3)
          ring(.017,.35,.35,52,152,.16,.137)
          thud(.16,.65);metal(.176,.21,687,.17)
        }else{
          thud(0,.81);ring(.005,.39,.57,217,41,.027)
          air(.005,.4,.54,140,2570,.012,4,.1)
          metal(.123,.18,501,.21)
        }
        break
      }
      case 'slam':
        level=.8;wet=.46
        thud(0,1.05);metal(.002,.46,277,.285)
        air(.002,.24,.64,210,2820,.003,5,.16)
        ring(.014,.37,.72,134,53,.021)
        debris(.027,.43,12)
        break
      case 'return':
        level=.61;wet=.29
        metal(0,.48,1460,.251)
        ring(.004,.23,.46,289,1275,.045,.008)
        ring(.061,.31,.44,1275,135,.039)
        air(.04,.32,.47,365,4900,.016,5,.14)
        break
      case 'grapple':
        level=.54;wet=.23
        bolt(.003,.49,1.38);metal(.02,.34,776,.25)
        ring(.018,.27,.31,1040,185,.083)
        air(.023,.42,.46,110,1590,.12,4,1.5)
        break
      case 'windup':
      case 'windHeavy':
        level=.40;wet=.12
        air(0,key==='windHeavy'?.28:.127,.23,155,1830,.021,4,1.4)
        bolt(.005,.14,.7)
        metal(.025,.14,776,.143)
        break
      case 'slash':
      case 'cleave':
      case 'cuff':
      case 'uncuff':{
        level=.65
        const lock=key==='cuff'
        for(let j=0;j<5;j++){
          const t=.042*j
          bolt(t,.52-j*.063,lock?1.5+.11*j:2.2-.25*j)
          metal(t+.01,.28,lock?1803+j*139:2460-j*152,.117)
        }
        if(lock)thud(.093,.38)
        break
      }
      case 'spit':
        level=.5;air(0,.31,.81,420,2500,.036,3,.19);ring(.008,.18,.43,333,69,.035)
        break
      case 'cinder':
        level=.54;thud(.013,.68);air(.004,.17,.84,660,6230,.005,4,.19)
        break
      case 'swell':
        level=.58;ring(0,.28,.53,75,235,.06);ring(.09,.46,.46,193,61,.04);thud(.2,.58)
        break
      case 'punch':{
        const heavy=key==='cleave', blade=key!=='punch'
        level=heavy?.79:blade?.62:.44; wet=.23
        air(0,heavy?.347:.231,.54,130,1740,.048,4,.17)
        air(.012,.231,.37,770,5490,.043,5,.18)
        ring(0,.213,.24,490,75,.055,.031)
        if(blade){
          ring(.015,.25,.16,1840,440,.069,.031)
          metal(.073,.145,875,.32)
        }
        if(heavy)thud(.033,.48)
        break
      }
      case 'guard':
      case 'parry':
      case 'clash':
      case 'metal':
        level=key==='metal'?.42:.71;wet=.39
        thud(0,.76)
        air(.001,.068,.72,815,8200,.0004)
        metal(0,.69,key==='parry'?1251:812,.49)
        metal(.012,.33,1761,.37)
        if(key==='parry')metal(.028,.41,2240,.71)
        if(key==='clash'){
          metal(.006,.71,576,.61)
          air(.033,.17,.33,820,4200,.014)
          thud(.044,.42)
        }
        debris(.016,.17,6)
        break
      case 'bell':
        level=.83;wet=.57
        pressure(0,.57,1.29)
        for(const [i,f] of [82,164,197,246,328,441,552,689,883,1081,1328].entries()){
          const g=.51/(1+i*.3),len=2.9/(1+i*.105)
          ring(.016,len,g,f,f,.01,.014)
          ring(.018,len,g*.46,f*1.006,f*1.006,.04,.023)
        }
        metal(.005,.48,345,.88)
        break
      // Dry, centred hit marker. Offset the transient past the muzzle crack
      // so it stays audible without turning up the rest of the mix.
      case 'tag':
      case 'critical':
      case 'finish':
      case 'finishHead':{
        const high=key==='critical'||key==='finishHead', kill=key==='finish'||key==='finishHead'
        wet=0; level=kill?.77:.64
        air(.028,.032,.78,1900,9900,.0004)
        ring(.029,.071,.61,1640,590,.008,.0004)
        ring(.036,.077,.32,905,690,.013)
        if(high){
          metal(.052,.74,2030,.215)
          ring(.054,.19,.39,2480,2380,.018)
        }
        if(kill){
          bolt(.096,.67,.88)
          ring(.097,.25,.81,590,136,.039)
          metal(.103,.52,846,.25)
        }
        break
      }
      case 'hit':
      case 'hurt':
      case 'headshot':
      case 'cut':{
        const head=key==='headshot'
        level=head?.90:key==='hurt'?.78:.68
        wet=.15
        thud(.002,head?1.13:.85)
        air(0,.064,.57,920,9150,.0005)
        debris(.006,.32,4)
        if(key==='hurt') {ring(.007,.27,.47,102,40,.056);air(.011,.139,.49,65,830)}
        if(head){metal(.004,.68,1350,.205);air(.018,.21,.53,370,4750);bolt(.057,.39,1.76)}
        if(key==='cut'){air(.009,.22,.49,390,4100,.009);metal(.021,.27,1605,.179)}
        break
      }
      case 'death':
        level=.82;wet=.29
        air(.024,.22,.45,248,3460,.006)
        ring(.015,.48,.69,155,41,.089,.007)
        thud(.035,.87);debris(.056,.34,9)
        thud(.279,.55);metal(.327,.19,720,.22)
        break
      case 'bladeWall':
        level=.57;wet=.4
        thud(0,.7)
        metal(.003,.53,945,.21)
        air(.011,.174,.42,510,3700,.003)
        debris(.032,.26,7)
        break
      case 'impact':
        level=.47;wet=.35
        air(0,.066,.7,720,7900,.0003)
        thud(.003,.43);debris(.014,.28,6)
        break
      case 'whiz':
        level=.37;wet=.13
        air(0,.138,.42,490,4800,.026,6,.21)
        ring(.001,.11,.24,2450,411,.023,.01)
        break
      case 'glassBreak':
        level=.59;wet=.32
        air(0,.13,.51,1600,12600,.001)
        for(let j=0;j<15;j++){
          const t=.006+j*j*.0022
          metal(t,.54/(1+.21*j),random(1400,4100),random(.08,.34))
        }
        break
      case 'woodBreak':
        level=.66;wet=.27
        thud(0,.7)
        for(let j=0;j<7;j++){
          const t=.012+j*random(.025,.04)
          air(t,.08,.46/(1+j*.14),430,5600,.0005)
          ring(t,.14,.38,random(300,740),random(86,230),.017)
        }
        debris(.125,.55,9)
        break
      case 'metalBreak':
        level=.65;wet=.37
        thud(0,.68)
        metal(.002,.82,226,.52);metal(.094,.5,480,.28)
        bolt(.188,.35,.8);debris(.097,.58,10)
        break
      case 'danger':
        level=.37;wet=.045
        for(const t of [0,.079]){
          ring(t,.067,.41,730,1250,.031,.006)
          ring(t,.061,.15,1460,2500,.03,.005)
        }
        break
      case 'mantle':
        level=.58;wet=.16
        air(0,.19,.37,190,3400,.013)
        thud(.013,.44);thud(.047,.37)
        air(.063,.16,.32,560,2400,.032)
        break
      case 'stepMetal':
      case 'stepWood':
      case 'stepIce':
      case 'stepEarth':
      case 'stepWater':
      case 'step':
      case 'land':
      case 'jump':
      case 'kick':{
        const land=key==='land'||key==='kick', jump=key==='jump'
        level=land?.61:.43;wet=.23
        const toe=random(.034,.065)
        ring(0,.134,land?.7:.38,138,62,.019,.004)
        air(0,.115,land?.73:.49,74,689,.004)
        air(.002,.065,land?.27:.105,420,3200,.003)
        air(toe,.14,jump?.35:.22,220,2270,.017)
        air(toe-.003,.117,.22,180,730,.003)
        if(key==='stepMetal'){
          metal(.004,.37,484,.16);metal(toe,.22,971,.082)
          ring(.004,.21,.34,193,168,.036)
        }else if(key==='stepWood'){
          ring(.002,.16,.41,271,202,.024)
          ring(toe,.086,.29,510,382,.017)
          air(toe,.066,.12,610,1800)
        }else if(key==='stepIce'){
          metal(.003,.19,2110,.109)
          air(toe,.185,.27,1550,8870,.021)
          debris(.024,.19,5)
        }else if(key==='stepEarth'){
          air(.008,.162,.35,310,3600,.018)
          debris(toe,.22,7)
        }else if(key==='stepWater'){
          air(.019,.197,.46,490,5500,.028)
          for(let j=0;j<5;j++)ring(toe+j*.026,.052,.14,random(310,730),random(880,1990),.019,.003)
        }else debris(toe,.063,3)
        if(land)bolt(.043,.188,.49)
        break
      }
      case 'wall':
      case 'wallStep':{
        const entry=key==='wall'
        level=entry?.74:.51;wet=.25
        thud(.001,entry?.87:.52)
        air(.002,.087,.47,310,3600,.003)
        metal(.01,entry?.43:.26,entry?642:514,.11)
        air(.026,entry?.26:.125,.32,1050,6600,.009,4,.42)
        debris(.015,.115,4)
        break
      }
      case 'dash':
      case 'backstep':{
        const back=key==='backstep'
        level=.74;wet=.11
        thud(.001,.74)
        air(.002,.18,.76,140,2000,.012,4,.26)
        air(.021,.186,.44,920,7500,.023,4,.17)
        ring(.004,.135,.36,back?145:260,52,.031)
        thud(back?.138:.17,back?.9:.44)
        if(back)bolt(.148,.24,.66)
        break
      }
      case 'slide':{
        // Cloth brushing stone, then slower, uneven scuffs as the knee
        // drags to a stop. A slow attack leaves the weapon transients clear.
        level=.52;wet=.065
        air(0,.435,.38,330,2400,.052,2.4,.45)
        air(.01,.38,.26,950,6300,.071,2.9,.38)
        for(let i=0;i<8;i++){
          const at=.025+i*.021+i*i*.0027+random(0,.008)
          air(at,.082,.22-i*.017,500,4100-i*290,.022,3,.58)
        }
        break
      }
      case 'swap':
      case 'pickup':
      case 'draw':
        level=.52;wet=.18
        air(0,.21,.22,240,2370,.025)
        bolt(.024,.42,.85)
        if(key==='draw'){metal(.046,.47,871,.39);air(.007,.195,.33,1200,6900,.022)}
        else {bolt(.118,.51,1.09);metal(.122,.14,1780,.164)}
        break
      case 'aim':
        level=.25;wet=.04
        air(0,.126,.29,130,2100,.03);bolt(.067,.15,.61)
        break
      case 'click':
      case 'empty':
        level=key==='click'?.26:.42;wet=.04
        bolt(0,.47,1.42)
        if(key==='empty')metal(.017,.28,671,.102)
        break
      // Round start climbs the whole way: 3, 2 and 1 step up a major
      // arpeggio, each tone rising as it sounds, then GO lands an octave up.
      case 'count3':
      case 'count2':
      case 'count1':{
        const hz={count3:523,count2:659,count1:784}[key]
        level=.6;wet=.22
        ring(0,.4,.5,hz*.9,hz*1.04,.12,.002);ring(0,.26,.18,hz*1.8,hz*2.08,.12,.002)
        bolt(0,.3,1.2)
        break
      }
      case 'go':
        level=.72;wet=.4
        thud(0,.6);bolt(.004,.5,.9)
        ring(0,.8,.5,900,1047,.12,.002);ring(.004,.66,.22,1800,2093,.12,.002);ring(.008,.5,.1,2700,3136,.12,.002)
        metal(.01,.4,1568,.5)
        break
      case 'victory':
      case 'defeat':
        level=.51;wet=.44
        thud(0,.51);bolt(.038,.46,.71)
        if(key==='victory')metal(.065,.36,607,.52)
        else ring(.018,.49,.48,197,44,.12)
        break
      default:return null
    }
    const buffer=ctx.createBuffer(1,end,rate), pcm=buffer.getChannelData(0)
    let dc=0
    for(let i=0;i<end;i++){
      dc+=(data[i]-dc)*.005
      pcm[i]=Math.tanh((data[i]-dc)*1.14)*Math.min(1,(end-1-i)/160)
    }
    const result={buffer,level,wet}
    cache.set(cacheKey,result)
    return result
  }
  function play(kind,w,gain=1,pan=0,opts={}){
    if(!ctx||!volumeSetting||!gain)return
    // A weapon sounds like its rig. opts.mod carries its effect.
    if(typeof Sim!=='undefined')w=Sim.rig(w)
    const dist=opts.local&&kind!=='boom'?0:Math.max(0,opts.distance||0)
    let key=kind
    if(kind==='armorBreak')key='metalBreak'
    else if(kind==='relicBreak')key='glassBreak'
    else if(kind==='relicPickup')key='crystal'
    else if(kind==='relicSwap')key='draw'
    else if(kind==='roof'||kind==='unlit')key='empty'
    else if(kind==='breakProp')key=opts.material==='glass'?'glassBreak':opts.material==='wood'?'woodBreak':'metalBreak'
    else if(kind==='step')key=({metal:'stepMetal',wood:'stepWood',ice:'stepIce',earth:'stepEarth',water:'stepWater'})[opts.material]||'step'
    else if(kind==='jump'&&opts.mantle)key='mantle'
    else if(kind==='jump'&&opts.playerKick!=null)key='kick'
    else if(kind==='deploy')key=({orbit:'portal',chrono:'crystal',spring:'draw',tar:'land'})[w]||'fissure'
    else if(kind==='jump'&&opts.travel)key=({portal:'portal',boost:'dash',stream:'jet'})[opts.travel]||'jump'
    else if(kind==='flare')key=({balloon:'pop',coin:'flip',rod:'thunder',star:'metal',fan:'dash',trident:'stepWater',pearl:'crystal'})[w]||'spark'
    else if(kind==='impact'&&w==='disc')key='metal'
    else if(kind==='magic'&&w==='tome'&&opts.mod==='frost')key='crystal'
    else if(kind==='magic')key=({storm:'spark',arc:'spark',blink:'portal',warp:'portal',void:'portal',
      web:'crystal',rime:'crystal',leech:'siphon',blood:'siphon',mine:'pickup',dragon:'impact'})[opts.mod]||'fissure'
    else if(kind==='boom'&&w==='godhammer')key='thunderclap'
    else if(kind==='boom'&&w==='eclipse')key='implosion'
    else if(kind==='boom'&&w==='coin')key='jackpot'
    else if(kind==='boom'&&(dist>11||opts.occluded))key='rumble'
    else if(kind==='boom'&&w==='bomb'&&opts.child)key='fragment'
    else if(kind==='flyby')gain*=.37+.63*clamp(opts.strength??1,0,1)
    else if(kind==='dash'&&opts.direction==='back')key='backstep'
    else if(kind==='count')key='count'+clamp(opts.beat|0,1,3)
    else if(kind==='wail')key=opts.scream?'scream':'moan'
    // The Last Train track signal is a small crossing bell, not the foundry bell.
    else if(kind==='signal')key='bell'
    else if(kind==='confirm')key=opts.kill?opts.headshot?'finishHead':'finish':opts.headshot?'critical':'tag'
    else if(kind==='shoot'){
      if(w==='sword')key=opts.heavy?'windHeavy':'windup'
      else if(w==='coin'&&opts.alt)key='flip'
      else if(w==='duo'&&opts.alt)key='volley'
      else if(w==='fists')key='punch'
      else if(w==='tome'&&opts.alt)key='nova'
      else if(w==='gravity'&&opts.alt)key='pull'
      else if(w==='tnt'&&opts.detonate)key='detonator'
      else key=w
    }else if(kind==='guard'&&w==='pan')key='pan'
    else if(kind==='slash'&&w==='axe')key='chop'
    else if(kind==='slash'&&opts.heavy)key='cleave'
    else if(kind==='guard'&&opts.clash)key='clash'
    else if(kind==='hit'||kind==='hurt'){
      key=opts.incoming||kind==='hurt'?'hurt':opts.headshot||opts.zone==='head'?'headshot':['shuriken','knife','sword','axe'].includes(w)?'cut':'hit'
      gain*=opts.damage?clamp(.73+opts.damage*.01,.79,1.22):1
    }else if(kind==='impact'&&w==='bomb')key='pin'
    else if(kind==='impact'&&['sword','axe','knife','shuriken'].includes(w))key='bladeWall'
    else if(kind==='impact'&&opts.material==='metal')key='metal'
    else if((kind==='pickup'||kind==='swap')&&['axe','knife','shuriken','sword'].includes(w))key='draw'
    else if(kind==='jump'&&opts.kick)key='kick'
    else if(kind==='land'&&opts.force)gain*=clamp(opts.force/12,.63,1.21)
    const voice=kind==='wail'?cache.get(key+'-'+opts.take):
      sample(key,key==='knife'&&opts.alt?1:kind==='step'||varied.has(key)?Math.floor(Math.random()*3):0)
    if(!voice)return
    const src=ctx.createBufferSource(), g=ctx.createGain(), pos=ctx.createStereoPanner(), send=ctx.createGain()
    src.buffer=voice.buffer
    let pitch=kind==='signal'?2.4:key==='bell'||kind==='wail'||kind==='count'||kind==='go'?1:kind==='step'?random(.82,1.19):random(.946,1.061)
    if(kind==='step')pitch*=opts.grunt?1.42:opts.sprinting?.91:1
    if(opts.mod&&(kind==='shoot'||kind==='slash')){
      pitch*=({arc:1.24,bank:1.1,leech:.85,fan:1.32,slug:.76,frost:1.18,dragon:.92,cyclone:.81,
        swarm:1.31,mine:.83,vortex:.76,seeker:1.13,blink:1.24,storm:1.09,blood:.88,quake:.69,
        web:1.31,void:.81,nova:.73,warp:1.16})[opts.mod]||1
    }
    if(opts.heavy && (kind==='impact'||kind==='hit'))pitch*=.74
    if(kind==='slash')pitch*=opts.counter?1.24:opts.heavy?.83:opts.index===2?1.12:opts.index===3?.93:1
    src.playbackRate.value=pitch
    const p=clamp(pan,-.94,.94)
    pos.pan.value=p
    if(kind==='flyby'){
      pos.pan.setValueAtTime(p*.48,ctx.currentTime)
      pos.pan.linearRampToValueAtTime(p,ctx.currentTime+.028)
      pos.pan.linearRampToValueAtTime(p*.31,ctx.currentTime+.24)
    }
    if(kind==='dash'&&opts.local&&opts.side){
      pos.pan.setValueAtTime(-opts.side*.25,ctx.currentTime)
      pos.pan.linearRampToValueAtTime(opts.side*.74,ctx.currentTime+.12)
    }
    if(kind==='slash'&&opts.local){
      const side=opts.index===2?-1:1
      pos.pan.setValueAtTime(-.44*side,ctx.currentTime)
      pos.pan.linearRampToValueAtTime(.44*side,ctx.currentTime+.11)
    }
    g.gain.value=voice.level*clamp(gain,0,1.35)*(opts.occluded?.65:1)
    src.connect(g)
    let last=g
    if(opts.occluded||opts.behind||dist>3){
      const filter=ctx.createBiquadFilter()
      filter.type='lowpass';filter.Q.value=-3
      filter.frequency.value=opts.occluded?(kind==='step'?820:1250):Math.max(2400,(opts.behind?7800:15000)/(1+dist*.11))
      g.connect(filter); last=filter
    }
    last.connect(pos);pos.connect(bus)
    send.gain.value=voice.wet*(1+Math.min(.5,dist*.02))
    last.connect(send);send.connect(roomSend)
    src.start()
  }
  // Bypass the weapon compressor and the stone hall. Only the active cue
  // gets decoded, and late completions can't start a previous arena's cue.
  const tracks=/* embeddedMusic */null
  let current=null
  async function download(map,signal){
    const response=await fetch(tracks?tracks[map]:'/music/'+map+'.ogg?v=1',{signal})
    if(!response.ok)throw Error('Track '+response.status)
    return response.arrayBuffer()
  }
  // Fetch the next arena's track during the lobby, results or draft, so a
  // 2 MB download never competes with snapshots once the countdown starts.
  // Hold the compressed bytes only. Decoding waits until the cue plays.
  const fetched=new Map()
  function prefetch(map){
    if(tracks||!Number.isInteger(map)||map<0||map>=20||fetched.has(map)||current?.map===map)return
    const bytes=download(map)
    bytes.catch(()=>fetched.get(map)===bytes&&fetched.delete(map))
    fetched.set(map,bytes)
    while(fetched.size>2)fetched.delete(fetched.keys().next().value)
  }
  function music(map,amount=0){
    if(!ctx)return
    if(current && current.map!==map){
      current.request.abort()
      if(current.source){
        current.gain.gain.setTargetAtTime(0,ctx.currentTime,.075)
        current.source.stop(ctx.currentTime+.45)
      }
      current=null
    }
    if(map!=='menu'&&(!Number.isInteger(map)||map<0||map>=20))return
    const level=clamp(Number(amount)||0,0,1)
    if(current){
      if(current.level!==level){
        current.level=level
        current.gain.gain.setTargetAtTime(level,ctx.currentTime,.06)
      }
      return
    }
    if(!level||!volumeSetting)return
    const cue=current={map,level,gain:ctx.createGain(),request:new AbortController()}
    cue.gain.gain.value=0
    cue.gain.connect(master)
    async function load(){
      const early=fetched.get(map)
      fetched.delete(map)
      const retry=()=>download(map,cue.request.signal)
      const bytes=await (early?early.catch(retry):retry())
      if(current!==cue)return
      const buffer=await ctx.decodeAudioData(bytes)
      if(current!==cue)return
      const source=cue.source=ctx.createBufferSource()
      source.buffer=buffer
      source.loop=true
      source.connect(cue.gain)
      source.onended=()=>{source.disconnect();cue.gain.disconnect()}
      source.start()
      cue.gain.gain.setTargetAtTime(cue.level,ctx.currentTime,.18)
    }
    load().catch(error=>{
      cue.gain.disconnect()
      if(current===cue)console.warn('Music unavailable',error)
    })
  }
  // One continuous filtered turbine voice: 2 is thrust, 1 is a soft glide
  // hiss. Fades when both end.
  let engine=null
  function flight(mode,vy=0){
    if(!ctx||!mode&&!engine)return
    if(!engine){
      const loop=ctx.createBuffer(1,rate,rate),samples=loop.getChannelData(0)
      let low=0
      for(let i=0;i<rate;i++){
        low+=(random(-1,1)-low)*.23
        samples[i]=low+.055*Math.sin(i*pi2*121/rate)+.025*Math.sin(i*pi2*243/rate)
      }
      const src=ctx.createBufferSource(),g=ctx.createGain(),filter=ctx.createBiquadFilter()
      src.buffer=loop;src.loop=true;filter.type='lowpass';filter.Q.value=.4
      g.gain.value=0;src.connect(filter);filter.connect(g);g.connect(bus);src.start()
      engine={src,g,filter}
    }
    const {src,g,filter}=engine,now=ctx.currentTime
    if(!mode){
      g.gain.setTargetAtTime(0,now,.043);src.stop(now+.24);engine=null;return
    }
    const boost=mode===2
    if(engine.mode!==mode){
      g.gain.setTargetAtTime(boost?.33:.12,now,.06)
      filter.frequency.setTargetAtTime(boost?2770:980,now,.088)
      engine.mode=mode
    }
    const rateTarget=boost?1.06+clamp(vy*.018,-.3,.31):.66
    if(rateTarget!==engine.speed){src.playbackRate.setTargetAtTime(rateTarget,now,.088);engine.speed=rateTarget}
  }
  return {init,play,volume,music,prefetch,flight,enclosure}
})()
