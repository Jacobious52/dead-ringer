// The local fighter predicts shared movement only. Equipment, hits, projectiles,
// damage and the result of every round come from the authoritative server.
const Online = (() => {
  const dt=1/60;
  const actions=['jump','slide','fire','aim','alt','use','swap'];
  const lerp=(a,b,t)=>a+(b-a)*t;
  const zero=()=>({x:0,y:0,z:0});
  function connect(onFrame,onError,code='',options){
    let query=code?'?room='+encodeURIComponent(code.toUpperCase()):'';
    const join=query+(options?(query?'&':'?')+new URLSearchParams(options):'');
    let closed=false, seq=0, pending=[], posted=null, frame, previous, predicted, visual;
    let age=0, inflight=0, offset=zero(), presses={}, lastInput={};
    let evadeInput=null
    let source,controller,watchdog,retry,deadline,phase='joining',rtt=null;
    function status(){
      return {phase,rtt,humans:frame?.humans.length||0,slots:4};
    }
    function dispose(){
      clearTimeout(watchdog);clearTimeout(retry);
      source?.close();controller?.abort();
    }
    function close(){
      if(closed)return;
      closed=true;dispose();clearTimeout(deadline);
    }
    function fail(reason){
      if(closed)return;
      close();onError(reason);
    }
    function reconnect(){
      if(closed||retry)return;
      dispose();
      phase='reconnecting';rtt=null;
      retry=setTimeout(open,450);
      deadline??=setTimeout(()=>fail('Connection lost. Check the server and rejoin.'),8000);
    }
    function open(){
      retry=null;
      controller=new AbortController();
      const seat=frame?(join?'&':'?')+'seat='+frame.id:'';
      source=new EventSource('/events'+join+seat);
      const {signal}=controller;
      source.onerror=()=>{if(!signal.aborted)reconnect();};
      source.onmessage=e=>{
        if(signal.aborted)return;
        const packet=JSON.parse(e.data);
        if(packet.error)return fail(packet.error);
        clearTimeout(deadline);deadline=null;
        clearTimeout(watchdog);
        watchdog=setTimeout(reconnect,3000);
        receive(packet);
      };
      watchdog=setTimeout(reconnect,3000);
    }
    function display(events,resetView=false){
      const {id,humans,state}=frame;
      visual=state.players.map((p,i)=>{
        if(i===id){
          return {...predicted,x:predicted.x+offset.x,y:predicted.y+offset.y,z:predicted.z+offset.z};
        }
        const q=previous?.[i];
        if(!q||q.recalled!==p.recalled||age>=3||q.hp<=0||p.hp<=0)return {...p};
        const t=age/3;
        const yaw=q.yaw+t*Math.atan2(Math.sin(p.yaw-q.yaw),Math.cos(p.yaw-q.yaw));
        return {...p,x:lerp(q.x,p.x,t),y:lerp(q.y,p.y,t),z:lerp(q.z,p.z,t),yaw,
          eye:lerp(q.eye,p.eye,t),walk:lerp(q.walk,p.walk,t),pitch:lerp(q.pitch,p.pitch,t)};
      });
      onFrame({...state,players:visual},events,id,humans,resetView);
    }
    function receive(packet){
      const {id,state,ack}=packet;
      Arena.select(state.map);
      const resetView=phase!=='live'||frame?.epoch!==packet.epoch||frame?.id!==id;
      const continuous=!resetView&&state.phase==='live'&&frame.state.phase==='live';
      previous=continuous?visual:null;
      const next={...state.players[id]};
      if(phase!=='live')inflight=0;
      phase='live';
      if(!continuous||!next.hp){presses={};lastInput={};posted=null;evadeInput=null;}
      pending=continuous&&next.hp>0?pending.filter(cmd=>cmd.seq>ack):[];
      for(const cmd of pending) Sim.predict(next,cmd.input,dt);
      if(continuous&&next.hp>0&&predicted.recalled===next.recalled){
        // Decay small corrections visually. Use corrected physics immediately.
        for(const k of ['x','y','z'])offset[k]+=predicted[k]-next[k];
        if(Math.hypot(offset.x,offset.y,offset.z)>1.35)offset=zero();
      }else offset=zero();
      predicted=next;frame=packet;age=0;
      display(packet.events,resetView);
    }
    function post(cmd){
      posted=cmd;inflight++;
      const {signal}=controller, started=performance.now();
      // Report which remote poses were on screen. Only the server owns their coordinates.
      const viewTick=frame.tick==null?undefined:Math.max(0,frame.tick-Math.max(0,4-age));
      const body=JSON.stringify({...cmd,token:frame.token,epoch:frame.epoch,presses,evadeInput,viewTick});
      // An open SSE connection does not guarantee POSTs are still arriving.
      // Rejoin instead of leaving the player frozen behind four hung requests.
      const timeout=setTimeout(()=>{if(!signal.aborted)reconnect();},2500);
      fetch('/input'+query,{method:'POST',headers:{'Content-Type':'application/json'},body,signal})
        .then(r=>{
          if(signal.aborted)return;
          if(!r.ok)return r.status===403?reconnect():fail('Input rejected. Check the server build.');
          const sample=performance.now()-started;
          rtt=Math.round(rtt===null?sample:lerp(rtt,sample,.15));
        })
        .catch(()=>{if(!signal.aborted)reconnect();})
        .finally(()=>{clearTimeout(timeout);if(!signal.aborted)inflight--;});
    }
    function tick(input){
      if(closed||phase!=='live'||frame.state.phase!=='live')return;
      age++;
      if(predicted.hp>0){
        const cmd={seq:++seq,input:{...(input||{yaw:predicted.yaw,pitch:predicted.pitch})}};
        pending.push(cmd);
        if(pending.length>30)pending.shift();
        Sim.predict(predicted,cmd.input,dt);
        predicted.cd=Math.max(0,predicted.cd-dt);
        for(const k of actions)if(cmd.input[k]&&!lastInput[k])presses[k]=seq;
        if(cmd.input.slide&&!lastInput.slide){
          evadeInput={forward:cmd.input.forward,strafe:cmd.input.strafe}
        }
        lastInput=cmd.input;
        // Send changes immediately, with a 30 Hz refresh while held.
        if(inflight<4&&(!posted||seq-posted.seq>=2||
          actions.some(k=>!!cmd.input[k]!==!!posted.input[k])||
          cmd.input.forward!==posted.input.forward||cmd.input.strafe!==posted.input.strafe))post(cmd);
      }
      offset.x*=.65;offset.y*=.65;offset.z*=.65;
      display([]);
    }
    open();
    function begin(){
      if(closed||!frame||frame.state.phase!=='lobby'||frame.state.host!==frame.id)return;
      post({seq:++seq,input:{},begin:true});
    }
    return {tick,close,status,begin};
  }
  return {connect};
})();
