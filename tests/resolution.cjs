// Dynamic resolution steps the 3D scene down under sustained GPU load,
// keeps the HUD sharp, and recovers without oscillating.
const test=require('node:test'),assert=require('node:assert/strict')
const {page}=require('./support/page.cjs')
function session(){
 return page(`
 // Run for s seconds at a steady frame rate.
 function run(rate,s){for(let t=0;t<s;t+=1/rate){fps=rate;clock+=1/rate;adaptResolution(1/rate,true)}}
 return {run,resolution,scene:canvas,hud}
 `,{height:900}).api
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
