const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const src=n=>fs.readFileSync(path.join(__dirname,'..','src',n+'.js'),'utf8')
const code=['arena','sim','bots','render','looks','models','ragdoll','kit','wild','codex'].map(src).join('\n;\n')

// Drive the actual game listeners with a fake canvas, no pointer lock or network.
function session(){
 const noop=()=>{},listeners={},elements={},labels=[],sent=[]
 const on=(type,cb)=>listeners[type]=cb
 const ctx=new Proxy({fillText:value=>labels.push(value),createRadialGradient:()=>({addColorStop:noop})},{get:(obj,key)=>obj[key]||noop})
 const document={addEventListener:on,getElementById:id=>elements[id]??={
   parentElement:{},style:{},children:[],setAttribute(name,value){this[name]=value},value:'0',addEventListener:on,getContext:()=>ctx
 }}
 const api=new Function('document','addEventListener','sent',`
 const Path2D=class {},location={protocol:'file:'},requestAnimationFrame=()=>{},innerWidth=1600,innerHeight=930,devicePixelRatio=1
 const localStorage={getItem(){return null}}
 const SFX={volume(){},play(){}}
 ${code}
 Graphics.init=()=>()=>{}
 ${src('game')}
 playing=true;state=Sim.create(2,{extras:'draft'});brains=[null,Bots.create(1)]
 state.phase='end';state.time=0;keys.fire=keys.Space=true;tick()
 return {s:state,frame,tick,commands,lock(){locked=true},online(){net={pick:i=>sent.push(i),status:()=>({phase:'live'})}}}
 `)(document,on,sent)
 return {...api,sent,labels,elements,key:(code,repeat=false)=>listeners.keydown({code,repeat,preventDefault:noop}),
   click:(x,y,button=0)=>listeners.mousedown({clientX:x,clientY:y,button})}
}

test('draft short-circuits combat, confirms one number-key pick and clears held actions on restart',()=>{
 const {s,key,click,frame,tick,lock,elements,commands,labels}=session()
 assert.equal(s.phase,'draft')
 lock();frame(.016)
 assert.match(elements.overlay['aria-label'],/Press 3 for/)
 const perk=s.offers[0][1]
 key('Digit1',true);key('Digit0');click(800,465);key('KeyF');key('Space')
 assert.equal(s.votes[0],-1)
 key('Numpad2');key('Digit3');frame(.016)
 assert.equal(s.votes[0],1)
 assert.ok(labels.includes('PERK LOCKED IN'))
 for(let i=0;i<34;i++)tick()
 assert.equal(s.phase,'countdown')
 assert.deepEqual(s.builds[0],[perk])
 const cmd=commands()
 assert.ok(!cmd.fire&&!cmd.jump)
})
test('a paused draft explains why the timer has stopped and keeps the cards available',()=>{
 const {s,key,frame,labels,elements}=session()
 s.waitingForPlayers=true
 frame(.016)
 assert.ok(labels.includes('TIMER PAUSED  /  WAITING FOR OPPONENT'))
 assert.match(elements.overlay['aria-label'],/Timer paused.*Press 1/)
 key('Digit1')
 assert.equal(s.votes[0],0)
})
test('unlocked draft hit testing scales with viewport and centres the last two offers',()=>{
 const {s,key,click,frame,online,sent}=session()
 online();frame(.016)
 click(800,691);click(800,465,2);click(1046,465)
 assert.deepEqual(sent,[])
 click(1292,465)
 assert.deepEqual(sent,[2])
 s.offers[0].pop();frame(.016)
 key('Digit3');click(800,465);click(1046,465)
 assert.deepEqual(sent,[2,1])
 s.offers[0].pop();frame(.016)
 key('Digit1')
 assert.deepEqual(sent,[2,1,0])
})
