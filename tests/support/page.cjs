'use strict';
// Run the real game.js against a stand-in page: every element, the canvas
// context and the audio are stubs, and nothing is drawn. `body` runs in the
// game's own scope after it boots and should return the test's handle.
const {read}=require('./load.cjs');

const code=['arena','sim','bots','render','looks','models','ragdoll','kit','wild','codex','curtain'].map(read).join('\n;\n');

function page(body,{ctx={},height=930,args={}}={}){
  const noop=()=>{},listeners={},elements={};
  const on=(type,cb)=>listeners[type]=cb;
  const context=new Proxy({createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop}),...ctx},{get:(obj,key)=>key in obj?obj[key]:noop});
  const document={addEventListener:on,getElementById:id=>elements[id]??={
    parentElement:{},style:{},children:[],setAttribute(name,value){this[name]=value},value:'0',addEventListener:on,getContext:()=>context
  }};
  const api=new Function('document','addEventListener',...Object.keys(args),`
  const Path2D=class {},location={protocol:'file:'},requestAnimationFrame=()=>{},innerWidth=1600,innerHeight=${height},devicePixelRatio=1
  const localStorage={getItem(){return null}}
  const SFX={volume(){},play(){}}
  ${code}
  Graphics.init=()=>()=>{}
  ${read('game')}
  ${body}
  `)(document,on,...Object.values(args));
  return {api,elements,listeners};
}

module.exports={page};
