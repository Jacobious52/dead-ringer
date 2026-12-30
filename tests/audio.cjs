// Exercise real synthesis under Node. The Web Audio graph itself runs in-browser.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict')
const source=fs.readFileSync(path.join(__dirname,'../src/audio.js'),'utf8')
const output=[],levels=[],pans=[],bands=[],reflections=[]
const param=()=>({value:0,setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){}})
class Context {
  sampleRate=48000;destination={};state='running';currentTime=0
  createBuffer(channels,length,sampleRate){
    assert.ok(length>0 && length<sampleRate*4)
    const pcm=Array.from({length:channels},()=>new Float32Array(length))
    return {sampleRate,getChannelData(i){return pcm[i]}}
  }
  createBufferSource(){return {playbackRate:param(),connect(g){this.level=g.gain.value},start(){output.push(this.buffer);levels.push(this.level)}}}
  createWaveShaper(){return {connect(){}}}
  createGain(){return {gain:{...param(),setTargetAtTime(v,t,k){reflections.push([v,k])}},connect(){}}}
  createDynamicsCompressor(){return {threshold:param(),knee:param(),ratio:param(),attack:param(),release:param(),connect(){}}}
  createConvolver(){return {connect(){}}}
  createStereoPanner(){const pan=param();pan.linearRampToValueAtTime=(v,t)=>pans.push([v,t]);return {pan,connect(){}}}
  createBiquadFilter(){const frequency=param();bands.push(frequency);return {frequency,Q:param(),connect(){}}}
}
const SFX=new Function('window','setTimeout',source+'\nreturn SFX')({AudioContext:Context},()=>{})
SFX.volume(.67)
SFX.init()
const cues=[['breakGuard','hammer'],['gather','bloom'],['shoot','bloom'],['crumble','bloom']]
for(const material of ['wood','metal','glass'])cues.push(['breakProp',null,{material}])
for(const material of ['stone','metal','wood','water','earth','ice'])cues.push(['step',null,{material}])
cues.push(['danger',null],['jump',null,{mantle:true}])
for(const key of ['cuff','uncuff','swell','cinder','spit','relicPickup','relicSwap','relicBreak','summon','thunder','heave','roof','unlit','glare','gaze','castStar','collapse','petrify','shatter'])cues.push([key,null])
for(const w of ['coin','godhammer','eclipse'])cues.push(['boom',w])
for(const w of 'elephant microwave crossbow minigun blower flail fish hammer scroll wand staff'.split(' '))cues.push(['shoot',w])
for(const w of ['bass','guitar','whip','rapier','rings','camera','storm','chrono','spring','tar','mortar','tow'])cues.push(['shoot',w])
for(const w of 'coin balloon trident pearl fan star shuriken claymore tnt pan hive drill duo rod prism'.split(' '))cues.push(['shoot',w])
cues.push(['shoot','tnt',{detonate:true}],['trip','claymore'],['boom','tnt'],['boom','claymore'])
for(const w of ['coin','duo'])cues.push(['shoot',w,{alt:true}])
for(const w of ['coin','balloon','star','rod','pearl','trident','fan'])cues.push(['flare',w])
cues.push(['catch','star'],['guard','pan'])
for(const w of ['chrono','spring','tar'])cues.push(['deploy',w])
for(const travel of ['boost','stream','portal'])cues.push(['jump',null,{travel}])
for(const kill of [false,true])for(const headshot of [false,true])cues.push(['confirm','pistol',{kill,headshot,local:true}])
for(const w of ['pistol','shotgun','sword','gravity','fists','rocket'])cues.push(['shoot',w])
for(const w of ['shotgun','sword','gravity'])cues.push(['shoot',w,{alt:true,heavy:true}])
for(const kind of ['boom','slash','guard','parry','bell','hit','hurt','headshot','death','impact','whiz','step','land','jump','wall','slide','swap','pickup','draw','aim','click','empty','victory','defeat'])cues.push([kind,null])
cues.push(['slash','sword',{heavy:true,local:true}],['hit','sword'],['impact','pistol',{material:'metal'}],['jump','fists',{kick:true}])
cues.push(['guard','sword',{clash:true}],['impact','sword',{heavy:true}],['hit','pistol',{zone:'head',damage:60}])
cues.push(['dash',null,{local:true,side:-1}],['dash',null,{direction:'back'}],['wallStep',null,{side:1}])
for(const kind of ['slam','return','grapple'])cues.push([kind,'gravity'])
cues.push(['boom','rocket',{distance:19}],['boom','rocket',{distance:3,occluded:true}],['flyby','rocket',{strength:.8}])
for(const mod of ['storm','arc','blink','warp','void','web','leech','blood','mine','dragon','quake','nova']){
  cues.push(['magic','sword',{mod}])
}
cues.push(['jet',null],['gear',null])
for(const [kind,w,opts] of cues){
  const before=output.length
  SFX.play(kind,w,1,0,{distance:8,...opts})
  assert.equal(output.length,before+1,kind)
  const b=output.at(-1),pcm=b.getChannelData(0)
  assert.ok(pcm.every(v=>Number.isFinite(v)&&Math.abs(v)<=1))
  assert.equal(Math.abs(pcm.at(-1)),0)
  let energy=0
  for(const v of pcm)energy+=v*v
  const rms=Math.sqrt(energy/pcm.length)
  assert.ok(rms>.003 && rms<.55,kind+' '+rms)
  if(process.env.TRACE)console.log(kind,w,opts||'',Math.round(pcm.length/b.sampleRate*1000)+'ms',Math.round(20*Math.log10(rms))+'dB RMS')
}
// The sliding cloth builds gradually, stays audible through the slide
// and tails off. Gunfire should still have its sharp attack.
function envelope(kind,w){
  SFX.play(kind,w)
  const buffer=output.at(-1),pcm=buffer.getChannelData(0)
  return (start,end)=>{
    const samples=pcm.slice(start*buffer.sampleRate,end*buffer.sampleRate)
    return Math.sqrt(samples.reduce((sum,v)=>sum+v*v,0)/samples.length)
  }
}
const slide=envelope('slide'),pistol=envelope('shoot','pistol')
assert.ok(slide(0,.015)<slide(.06,.14)*.3)
assert.ok(slide(.21,.29)>slide(.06,.14)*.22)
assert.ok(slide(.36,.43)<slide(.06,.14)*.3)
assert.ok(pistol(0,.015)>slide(0,.015)*4)
// A distant blast, even one fired by this player, loses its foreground crack.
SFX.play('boom','rocket',1,0,{distance:2})
const close=output.at(-1)
SFX.play('boom','rocket',1,0,{distance:15,local:true})
const far=output.at(-1)
assert.notEqual(close,far)
SFX.play('boom','rocket',1,0,{distance:2,occluded:true})
assert.equal(output.at(-1),far)
assert.ok(levels.at(-1)<levels.at(-2))
SFX.play('flyby','rocket',1,-.8,{strength:0})
SFX.play('flyby','rocket',1,.8,{strength:1})
assert.ok(levels.at(-1)>levels.at(-2))
assert.deepEqual(pans.slice(-4),[[-.8,.028],[-.8*.31,.24],[.8,.028],[.8*.31,.24]])
SFX.enclosure(0);SFX.enclosure(1)
assert.ok(reflections.at(-1)[0]>reflections.at(-2)[0]*3)
assert.ok(reflections.at(-1)[1]>.05)
const materialVoices=new Set()
for(const material of ['stone','metal','wood','water','earth','ice']){
 SFX.play('step',null,1,0,{material})
 materialVoices.add(output.at(-1))
}
assert.equal(materialVoices.size,6)
for(const opts of [{},{behind:true},{occluded:true}])SFX.play('step',null,1,-.55,{distance:6,...opts})
assert.ok(bands.at(-1).value<bands.at(-2).value&&bands.at(-2).value<bands.at(-3).value)
assert.ok(levels.at(-1)<levels.at(-2))
const before=output.length
SFX.volume(0);SFX.play('shoot','shotgun')
assert.equal(output.length,before)
console.log('Audio synthesis checks passed for '+cues.length+' cues and mute.')
const test=require('node:test')
test('grunt deaths play the selected moan or scream from all six recordings',async()=>{
 const clips={moan:['a','b','c'],scream:['d','e','f']}
 const embedded=JSON.stringify(clips,(k,v)=>typeof v==='string'?btoa(v):v)
 const code=source.replace('/* embeddedVoices */{}',embedded)
 class VoiceContext extends Context{
   async decodeAudioData(bytes){return {id:Buffer.from(bytes).toString()}}
 }
 const mixer=new Function('window','setTimeout',code+'\nreturn SFX')({AudioContext:VoiceContext},()=>{})
 mixer.init()
 await new Promise(resolve=>setImmediate(resolve))
 const start=output.length
 for(const scream of [false,true])for(let take=0;take<3;take++){
   mixer.play('wail',null,1,0,{scream,take})
 }
 assert.deepEqual(output.slice(start).map(b=>b.id),[...clips.moan,...clips.scream])
 assert.ok(levels.slice(start).every(v=>v>0&&Number.isFinite(v)))
})
test('music skips muted starts, rejects stale decodes, loops and fades on map change',async()=>{
 const fetches=[],pending=[],started=[],stopped=[]
 class MusicContext extends Context{
   decodeAudioData(bytes){return new Promise(resolve=>pending.push(()=>resolve(bytes)))}
   createBufferSource(){return {connect(){},start(){started.push(this)},stop(at){stopped.push(at)}}}
 }
 const request=async (url,{signal})=>{
   fetches.push({url,signal})
   return {ok:true,arrayBuffer:async()=>url}
 }
 const flush=()=>new Promise(resolve=>setImmediate(resolve))
 const mixer=new Function('window','setTimeout','fetch',source+'\nreturn SFX')({AudioContext:MusicContext},()=>{},request)
 mixer.init()
 mixer.music(0,0);mixer.volume(0);mixer.music(0,.4)
 assert.equal(fetches.length,0)
 mixer.volume(.7);mixer.music('menu',.4);await flush()
 assert.equal(fetches[0].url,'/music/menu.ogg?v=1')
 mixer.music(19,.4);mixer.music(19,.25);await flush()
 assert.equal(fetches.length,2)
 assert.equal(fetches[0].signal.aborted,true)
 pending[1]();pending[0]();await flush()
 assert.equal(started.length,1)
 assert.equal(started[0].loop,true)
 assert.match(started[0].buffer,/^\/music\/19\.ogg/)
 mixer.music(19,0);mixer.music(19,.5)
 assert.equal(fetches.length,2)
 mixer.music(null)
 assert.deepEqual(stopped,[.45])
})
test('the round countdown climbs in pitch through 3, 2, 1 and GO, and each tone rises',()=>{
 // Zero crossings give the pitch of the dominant partial.
 SFX.volume(.67)
 const pitch=(pcm,a,b)=>{let z=0;for(let i=Math.round(a*48000);i<b*48000;i++)if(pcm[i-1]<0&&pcm[i]>=0)z++;return z/(b-a)}
 const voices=[...[3,2,1].map(beat=>['count',{beat}]),['go',{}]].map(([kind,opts])=>{
   SFX.play(kind,null,1,0,opts)
   const pcm=output.at(-1).getChannelData(0)
   return {start:pitch(pcm,.05,.09),end:pitch(pcm,.18,.24)}
 })
 for(const v of voices.slice(0,3))assert.ok(v.end>v.start,JSON.stringify(v))
 for(let i=1;i<voices.length;i++)assert.ok(voices[i].end>voices[i-1].end,JSON.stringify(voices))
})
