// Exercise two independent browser-style streams through the public HTTPS endpoint.
// Only use a fresh random room. Never print credentials or enter a user's match.
const assert=require('node:assert/strict')
const {randomBytes}=require('node:crypto')
const url=new URL(process.argv[2]||'http://127.0.0.1:8080')
const code=randomBytes(6).toString('hex')
const control=new AbortController()
const timer=setTimeout(()=>control.abort(),30000)
// Join as the build the server hosts. Any other version is refused a seat.
let version
async function seat(name){
  version??=(await (await fetch(new URL('/healthz',url),{signal:control.signal})).json()).version||''
  const res=await fetch(new URL('/events?room='+code+'&mode=teams&loot=wild&map=1&lobby=1&name='+name+'&v='+version,url),{signal:control.signal})
  assert.equal(res.status,200)
  assert.match(res.headers.get('content-type'),/text\/event-stream/)
  const read=res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer=''
  async function until(ok){
    for(;;){
      const i=buffer.indexOf('\n\n')
      if(i<0){
        const r=await read.read()
        assert.ok(!r.done,'Game stream closed')
        buffer+=r.value
        continue
      }
      const data=JSON.parse(buffer.slice(6,i))
      buffer=buffer.slice(i+2)
      if(data.error)throw Error(data.error)
      if(ok(data))return data
    }
  }
  const info=await until(()=>true)
  assert.equal(info.state.phase,'lobby')
  async function send(epoch,seq,input,begin=false){
    const result=await fetch(new URL('/input?room='+code,url),{
      signal:control.signal,method:'POST',headers:{'Content-Type':'application/json','Origin':url.origin},
      body:JSON.stringify({token:info.token,seq,input,begin,epoch})})
    assert.equal(result.status,204)
  }
  return {info,until,send}
}
async function main(){
 const a=await seat('CHECK1'),b=await seat('CHECK2')
 assert.equal(a.info.id,0)
 assert.equal(b.info.id,1,'Connections reached different Machines. Keep exactly one game Machine.')
 const lobby=await a.until(p=>p.humans.length===2)
 assert.equal(lobby.state.names[1],'CHECK2')
 assert.equal(lobby.state.map,1)
 await a.send(lobby.epoch,1,{},true)
 const active=await Promise.all([a,b].map(c=>c.until(p=>p.state.phase==='live')))
 assert.equal(active[0].state.teams,true)
 await b.send(active[1].epoch,2,{jump:true})
 const jumped=await Promise.all([a,b].map(c=>c.until(p=>p.events.some(e=>e.type==='jump'&&e.id===1))))
 assert.equal(jumped[0].state.elapsed,jumped[1].state.elapsed)
 console.log('Online check passed. Two clients shared a lobby, countdown and jump.')
}
main().catch(e=>{console.error('Online check failed:',e.message);process.exitCode=1}).finally(()=>{clearTimeout(timer);control.abort()})
