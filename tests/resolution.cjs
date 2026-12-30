// Dynamic resolution steps the 3D scene down under sustained GPU load,
// keeps the HUD sharp, and recovers without oscillating.
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const src=n=>fs.readFileSync(path.join(__dirname,'..','src',n+'.js'),'utf8')
const code=['arena','sim','bots','render','looks','models','ragdoll','kit','wild','codex'].map(src).join('\n;\n')
function session(){
 const noop=()=>{},elements={}
 const ctx=new Proxy({createRadialGradient:()=>({addColorStop:noop})},{get:(obj,key)=>obj[key]||noop})
 const document={addEventListener:noop,getElementById:id=>elements[id]??={
   parentElement:{},style:{},children:[],setAttribute(){},value:'0',addEventListener:noop,getContext:()=>ctx
 }}
 return new Function('document','addEventListener',`
 const Path2D=class {},location={protocol:'file:'},requestAnimationFrame=()=>{},innerWidth=1600,innerHeight=900,devicePixelRatio=1
 const localStorage={getItem(){return null}}
 const SFX={volume(){},play(){}}
 ${code}
 Graphics.init=()=>()=>{}
 ${src('game')}
 // Run for s seconds at a steady frame rate.
 function run(rate,s){for(let t=0;t<s;t+=1/rate){fps=rate;clock+=1/rate;adaptResolution(1/rate,true)}}
 return {run,resolution,scene:canvas,hud}
 `)(document,noop)
}
test('sustained low frame rate lowers only the scene resolution, in coarse steps',()=>{
 const s=session()
 s.run(60,3)
 assert.equal(s.resolution.refresh,60)
 s.run(57,5)
 assert.equal(s.resolution.scale,1,'small dips do not resize')
 s.run(40,2.6)
 assert.equal(s.resolution.scale,.9)
 assert.equal(s.scene.width,1440)
 assert.equal(s.hud.width,1600,'HUD keeps native resolution')
 s.run(40,30)
 assert.equal(s.resolution.scale,.6,'never below 60%')
 assert.equal(s.scene.width,960)
})
test('headroom raises resolution again and backs off if the raise was too much',()=>{
 const s=session()
 s.run(60,1);s.run(40,6)
 const low=s.resolution.scale
 assert.ok(low<1)
 s.run(60,9.5)
 assert.equal(s.resolution.scale,Math.round((low+.1)*10)/10)
 s.run(40,3)
 assert.equal(s.resolution.scale,low,'too slow again')
 assert.equal(s.resolution.upDelay,16,'the next raise waits twice as long')
 s.run(60,10)
 assert.equal(s.resolution.scale,low)
 s.run(60,8)
 assert.ok(s.resolution.scale>low)
})
