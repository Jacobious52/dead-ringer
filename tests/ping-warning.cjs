// A sustained ping above 250 ms warns that player and flags the seat on the scoreboard.
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const src=n=>fs.readFileSync(path.join(__dirname,'..','src',n+'.js'),'utf8')
const code=['arena','sim','bots','render','looks','models','ragdoll','kit','wild','codex'].map(src).join('\n;\n')
function session(){
 const noop=()=>{},elements={},labels=[],fills=[]
 const ctx=new Proxy({
   fillText:value=>labels.push(value),
   fillRect(){fills.push(this.fillStyle)},
   createRadialGradient:()=>({addColorStop:noop})
 },{get:(obj,key)=>key in obj?obj[key]:noop,set:(obj,key,value)=>(obj[key]=value,true)})
 const document={addEventListener:noop,getElementById:id=>elements[id]??={
   parentElement:{},style:{},children:[],setAttribute(name,value){this[name]=value},value:'0',addEventListener:noop,getContext:()=>ctx
 }}
 const api=new Function('document','addEventListener',`
 const Path2D=class {},location={protocol:'file:'},requestAnimationFrame=()=>{},innerWidth=1600,innerHeight=930,devicePixelRatio=1
 const localStorage={getItem(){return null}}
 const SFX={volume(){},play(){}}
 ${code}
 Graphics.init=()=>()=>{}
 ${src('game')}
 playing=true;locked=true;state=Sim.create(4);state.phase='live';state.time=60
 let link={phase:'live',transport:'ws',rtt:80,humans:2}
 net={status:()=>link,tick(){},render(){}};humans=[0,1]
 return {frame,
   link:changes=>Object.assign(link,changes),
   pings:list=>{state.pings=list},
   wait:s=>{clock+=s},
   tab:on=>{keys.Tab=on}}
 `)(document,noop)
 return {...api,labels,fills,elements}
}
const shown=(s,text)=>{s.labels.length=0;s.frame(.016);return s.labels.some(l=>String(l).includes(text))}
test('a sustained high ping shows a banner, then a corner badge, and clears below 225 ms',()=>{
 const s=session()
 s.pings([80,80,null,null])
 assert.ok(!shown(s,'HIGH PING'))
 s.link({rtt:320})
 assert.ok(!shown(s,'HIGH PING'),'a brief spike does not warn')
 s.wait(2.1)
 assert.ok(shown(s,'HITS MAY NOT REGISTER WHERE YOU SEE THEM'),'banner after two seconds')
 assert.ok(s.labels.includes('HIGH PING  320 MS'))
 assert.match(s.elements.overlay['aria-label'],/High ping/)
 s.wait(5.5)
 assert.ok(shown(s,'HIGH PING  320 MS'))
 assert.ok(!s.labels.includes('HITS MAY NOT REGISTER WHERE YOU SEE THEM'),'banner gives way to a badge')
 s.link({rtt:240})
 assert.ok(shown(s,'HIGH PING  240 MS'),'hysteresis holds the warning near the threshold')
 s.link({rtt:200})
 assert.ok(!shown(s,'HIGH PING'))
})
test('the scoreboard flags every human seat above 250 ms and never a bot',()=>{
 const s=session()
 s.tab(true)
 s.link({rtt:90});s.pings([90,410,999,null])
 s.fills.length=0;s.labels.length=0;s.frame(.016)
 assert.ok(s.labels.includes('410 ms'))
 assert.ok(s.labels.includes('BOT'))
 // Seat 1 lags: one lit bar. Seat 2 is a bot even though a stale ping exists.
 assert.equal(s.fills.filter(f=>f==='#ff6a3d').length,1)
 s.link({rtt:300});s.fills.length=0;s.frame(.016)
 assert.equal(s.fills.filter(f=>f==='#ff6a3d').length,2,'own seat is flagged immediately on the scoreboard')
})
