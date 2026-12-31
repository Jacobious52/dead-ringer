'use strict';
// A browser session for play tests: the same event listeners and fixed-step
// client loop as the standalone page, with WebGL, pointer capture and audio
// replaced by stand-ins. Lives in support/ so `node --test` skips it.
const assert=require('node:assert/strict')
const {read}=require('./load.cjs')
// Every pad deals a pistol unless a test picks otherwise.
const startLoot='all.pistol'
function session(botInput,host){
 const listeners={},elements={},tones=[],draws=[]
 const noop=()=>{},on=(key,fn)=>listeners[key]=fn
 const labels=[]
 const ctx=new Proxy({fillText:text=>labels.push(text),createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop})},{get:(x,y)=>x[y]||noop})
 function element(){
   let active=false
   return {parentElement:{},firstElementChild:{},hidden:true,classList:{toggle:(key,v)=>active=v,contains:()=>active},style:{},children:[],value:'10',setAttribute(k,v){this[k]=v},removeAttribute:noop,addEventListener:on,getContext:()=>ctx,requestPointerLock(){doc.pointerLockElement=this;listeners.pointerlockchange()}}
 }
 const doc={getElementById:id=>elements[id]??=element(),addEventListener:on,exitPointerLock(){this.pointerLockElement=null;listeners.pointerlockchange()}}
 // Tests start in Bell Foundry with startLoot unless they pick otherwise.
 doc.getElementById('arena').value='0'
 doc.getElementById('loot').value=startLoot
 const html=read('shell.html')
 for(const [,id,buttons] of html.matchAll(/<div class="choices" id="(\w+)"[^>]*>(.*?)<\/div>/g)){
   doc.getElementById(id).children=Array.from(buttons.matchAll(/<button value="([^"]+)"/g),([,value])=>({...element(),value}))
 }
 for(const [,id,options] of html.matchAll(/<select id="(\w+)">(.*?)<\/select>/g)){
   doc.getElementById(id).children=Array.from(options.matchAll(/<option value="([^"]*)"/g),([,value])=>({value}))
 }
 doc.getElementById('fov').value=html.match(/id="fov"[^>]*value="(\d+)"/)[1]
 const code='const Path2D=class {};\n'+['horde-maps','arena','horde','sim','bots','render','looks','models','ragdoll','kit','wild','codex','horde-art','horde-view','curtain'].map(read).join('\n;\n')+`
 if(botInput)Bots.think=botInput
 if(host)host.create=Sim.create
 const history=host?.history,Online=host?.online,document=doc,localStorage=host?.storage||{getItem:()=>null},innerWidth=1600,innerHeight=900,devicePixelRatio=1,location=host?.url||{protocol:'file:'},requestAnimationFrame=()=>{},performance={now:()=>time()}
 const SFX={init(){},volume(){},music(map,level){this.track={map,level}},play(...a){recordings.push(a)}}
 Graphics.init=()=> (cam,g,gun,t,players,flash,fov)=>{
   for(const mesh of [g,gun])if(mesh){
     const p=mesh.packed()
     check(p.length%30===0&&p.every(Number.isFinite))
   }
   check([cam.x,cam.y,cam.z,cam.yaw,cam.pitch,fov].every(Number.isFinite))
   draws.push({cam,fov,gun:gun&&{emitter:!!gun.emitter,size:gun.packed().length}})
 }
 `+read('game')+`
 return {loop,events,Sim,get gore(){return gore},get feed(){return feed},get roundKills(){return roundKills},get bearings(){return hitBearings},get claw(){return motion.claw},get track(){return SFX.track},get swingTime(){return motion.swing?.t},get s(){return state},get yaw(){return yaw},set yaw(v){yaw=v},get ads(){return motion.ads},get range(){return range},get mode(){return mode},get paused(){return paused},get label(){return hud['aria-label']}}
 `
 let i=0
 const api=new Function('doc','addEventListener','recordings','draws','check','botInput','host','time',code)(doc,on,tones,draws,assert.ok,botInput,host,()=>i*1000/60)
 const press=(code,action='keydown')=>listeners[action]({code,preventDefault:noop})
 const tap=code=>{press(code);press(code,'keyup')}
 function run(n){while(n--)api.loop(++i*1000/60)}
 function click(button,down=true){listeners[down?'mousedown':'mouseup']({button})}
 return {api,run,tones,draws,labels,click,tap,press,elements,move:(movementX,movementY)=>listeners.mousemove({movementX,movementY})}
}
function botMatch(input){
 const client=session(input)
 client.elements.practice.onclick()
 client.elements.rules.children.find(b=>b.value==='ffa').onclick()
 client.elements.level.children[1].onclick()
 client.elements.grunts.value='none';client.elements.grunts.onchange()
 return client
}
// A stand-in for the online client that records the room request and edits.
function onlineHost(href,extra={}){
 const host={url:new URL(href),sent:[],history:{replaceState(_,__,url){host.link=url.href}},...extra,
   online:{connect(receive,fail,room,opts){
     Object.assign(host,{receive,fail,code:room,opts})
     return {tick(){},close(){host.closed=true},status:()=>({phase:'live',rtt:15,humans:2}),settings:o=>host.sent.push(o),after:c=>(host.after??=[]).push(c),ready(){},begin(){}}
   }}}
 return host
}
function lobbyState(host,patch={}){
 const s=host.create(4,{loot:startLoot,grunts:false,map:0})
 return Object.assign(s,{phase:'lobby',host:0,level:1,names:['HOST','GUEST','',''],ready:[false,false,null,null]},patch)
}
function feedbackSession(){
 const host={url:new URL('https://game.example/?room=TEST'),history:{replaceState(){}},
   online:{connect(receive){host.receive=receive;return {tick(){},status:()=>({phase:'live',humans:3})}}}}
 const client=session(null,host)
 client.elements.play.onclick()
 const s=host.create(3)
 Object.assign(s.players[0],{x:0,z:-10,yaw:0})
 const send=(events=[],reset=false)=>host.receive(s,events,0,[0,1,2],reset)
 send([],true)
 return {...client,s,send}
}
module.exports={startLoot,session,botMatch,onlineHost,lobbyState,feedbackSession}
