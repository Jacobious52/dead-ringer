// The local fighter predicts shared movement only. Equipment, hits, projectiles,
// damage and the result of every round come from the authoritative server.
const Online = (() => {
  const dt=1/60;
  const actions=['jump','slide','sprint','fire','aim','alt','use','swap'];
  const lerp=(a,b,t)=>a+(b-a)*t;
  const zero=()=>({x:0,y:0,z:0});
  function connect(onFrame,onError,code='',options){
    let query=code?'?room='+encodeURIComponent(code.toUpperCase()):'';
    const join=query+(options?(query?'&':'?')+new URLSearchParams(options):'');
    let closed=false, seq=0, pending=[], posted=null, frame, previous, predicted, visual;
    let age=0, inflight=0, offset=zero(), presses={}, lastInput={};
    let evadeInput=null
    let source,controller,watchdog,retry,deadline,phase='joining',rtt=null;
    let reconnects=0,lastDrop='',lastSuccess=0
    let delays=0,delayed=false,startPending=false,nextStart=0
    let useSocket=typeof WebSocket==='function'&&typeof location!=='undefined'&&/^https?:$/.test(location.protocol);
    const receipts=new Map();
    function status(){
      return {phase,transport:useSocket?'ws':'http',rtt,reconnects,lastDrop,delays,delayed,humans:frame?.humans.length||0,slots:4};
    }
    function dispose(){
      clearTimeout(watchdog);clearTimeout(retry);
      controller?.abort();source?.close();source=null;
      for(const entry of receipts.values())clearTimeout(entry.timeout);
      receipts.clear();
    }
    function close(){
      if(closed)return;
      closed=true;dispose();clearTimeout(deadline);
    }
    function fail(reason){
      if(closed)return;
      close();onError(reason);
    }
    function reconnect(reason){
      if(closed||retry)return;
      dispose();
      if(phase!=='reconnecting'){
        lastDrop=reason;reconnects++
        console.warn('Game reconnect',reason)
      }
      phase='reconnecting';rtt=null;
      retry=setTimeout(open,450);
      deadline??=setTimeout(()=>fail('Connection lost. Check the server and rejoin.'),22000);
    }
    function open(){
      retry=null;
      controller=new AbortController();
      const seat=frame?(join?'&':'?')+'seat='+frame.id+'&reason='+encodeURIComponent(lastDrop):'';
      const {signal}=controller;
      let connected=false;
      function unavailable(){
        if(signal.aborted)return;
        // Older servers and restrictive gateways can refuse the upgrade.
        // Switch once before a seat is assigned, keeping any reconnect id.
        if(useSocket&&!connected){
          dispose();useSocket=false;open();
        }else reconnect('stream closed');
      }
      if(useSocket){
        const endpoint=(location.protocol==='https:'?'wss://':'ws://')+location.host+'/play';
        try{source=new WebSocket(endpoint+join+seat);}catch{return unavailable();}
        source.onclose=unavailable;
      }else source=new EventSource('/events'+join+seat);
      source.onerror=unavailable;
      source.onmessage=e=>{
        if(signal.aborted)return;
        let packet;
        try{packet=JSON.parse(e.data);}catch{return unavailable();}
        if(packet.receipt!==undefined){
          const entry=receipts.get(packet.receipt);
          if(!entry)return;
          receipts.delete(packet.receipt);clearTimeout(entry.timeout);inflight--;
          if(packet.status===204)success(entry.cmd,entry.started);
          else if(packet.status===403&&entry.cmd.begin)startPending=false;
          else reconnect('seat expired');
          return;
        }
        if(packet.error){
          if(phase==='reconnecting'&&['Room full','Seat pending'].includes(packet.error))return reconnect('seat pending')
          return fail(packet.error)
        }
        connected=true;
        clearTimeout(deadline);deadline=null;
        clearTimeout(watchdog);
        watchdog=setTimeout(()=>reconnect('no snapshots'),5000);
        receive(packet);
      };
      watchdog=setTimeout(unavailable,5000);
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
      const continuous=!resetView&&!state.waitingForPlayers&&state.phase==='live'&&frame.state.phase==='live';
      previous=continuous?visual:null;
      const next={...state.players[id]};
      if(phase!=='live'){inflight=0;lastSuccess=seq;delayed=false}
      if(state.waitingForPlayers||state.phase!=='lobby'||state.host!==id)startPending=false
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
    function success(cmd,started){
      const sample=performance.now()-started;
      delayed=false;
      lastSuccess=Math.max(lastSuccess,cmd.seq);
      rtt=Math.round(rtt===null?sample:lerp(rtt,sample,.15));
    }
    function post(cmd){
      posted=cmd;inflight++;
      const {signal}=controller, started=performance.now();
      // Report which remote poses were on screen. Only the server owns their coordinates.
      const viewTick=frame.tick==null?undefined:Math.max(0,frame.tick-Math.max(0,4-age));
      const body=JSON.stringify({...cmd,token:frame.token,epoch:frame.epoch,rtt,presses,evadeInput,viewTick});
      if(useSocket){
        if(source.readyState!==1)return reconnect('stream closed');
        const timeout=setTimeout(()=>reconnect('input timeout'),4000);
        receipts.set(cmd.seq,{cmd,started,timeout});
        try{source.send(body);}catch{reconnect('input failed');}
        return;
      }
      // A newer successful POST supersedes a lost input. Abort the stale
      // request alone, retaining the live stream and the player's seat.
      const request=new AbortController()
      const cancel=()=>request.abort()
      signal.addEventListener('abort',cancel,{once:true})
      const timeout=setTimeout(cancel,cmd.ping?4000:1800)
      fetch('/input'+query,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body,signal:request.signal})
        .then(r=>{
          if(signal.aborted||cmd.seq<lastSuccess)return
          if(!r.ok){
            if(r.status===403){
              if(cmd.begin){startPending=false;return}
              return reconnect('seat expired')
            }
            if(r.status>=500||r.status===429)throw Error('temporary input failure')
            return fail('Input rejected. Check the server build.')
          }
          success(cmd,started)
        })
        .catch(()=>{
          if(signal.aborted||cmd.seq<lastSuccess)return
          // A lost POST cannot invalidate an independent, healthy SSE seat.
          // Live commands refresh at 30 Hz. Lobby starts retry until observed.
          if(!delayed)delays++
          delayed=true
          rtt=null
          if(cmd.begin)nextStart=performance.now()+350
        })
        .finally(()=>{
          signal.removeEventListener('abort',cancel)
          clearTimeout(timeout)
          if(!signal.aborted)inflight--
        })
    }
    let nextPing=0
    function tick(input){
      if(closed||phase!=='live'||!frame)return;
      if(startPending&&performance.now()>=nextStart&&inflight<2){
        nextStart=performance.now()+2200
        post({seq:++seq,input:{},begin:true})
      }
      if(!startPending&&options?.lobby&&(frame.state.waitingForPlayers||frame.state.phase!=='live'||!predicted.hp)&&!inflight&&performance.now()>=nextPing){
        // Keep pings fresh for the lobby and spectators without sending movement.
        nextPing=performance.now()+1000
        post({seq:++seq,input:{},ping:true})
      }
      if(frame.state.waitingForPlayers||frame.state.phase!=='live')return;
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
      if(closed||phase!=='live'||!frame||frame.state.waitingForPlayers||frame.state.phase!=='lobby'||frame.state.host!==frame.id||startPending)return;
      startPending=true
      nextStart=performance.now()+2200
      post({seq:++seq,input:{},begin:true});
    }
    return {tick,close,status,begin};
  }
  return {connect};
})();
