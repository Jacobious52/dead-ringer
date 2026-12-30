// The local fighter predicts shared movement only. Equipment, hits, projectiles,
// damage and the result of every round come from the authoritative server.
const Online = (() => {
  const dt=1/60;
  const actions=['jump','slide','sprint','fire','aim','alt','use','swap','possess','gear','relic','spot'];
  const lerp=(a,b,t)=>a+(b-a)*t;
  const zero=()=>({x:0,y:0,z:0});
  // build.cjs stamps the game version here. The server refuses a seat to
  // any page built from different sources than its own.
  const version=/* buildVersion */'dev';
  function connect(onFrame,onError,code='',options){
    const query=code?'?room='+encodeURIComponent(code.toUpperCase()):'';
    const join=query+(query?'&':'?')+new URLSearchParams({...options,v:version});
    let closed=false, seq=0, pending=[], posted=null, frame, predicted;
    let inflight=0, offset=zero(), presses={}, lastInput={};
    let evadeInput=null
    let source,controller,watchdog,retry,deadline,phase='joining',rtt=null;
    let reconnects=0,lastDrop='',lastSuccess=0
    let delays=0,delayed=false,startPending=false,nextStart=0
    let useSocket=typeof WebSocket==='function'&&typeof location!=='undefined'&&/^https?:$/.test(location.protocol);
    const receipts=new Map();
    function status(){
      return {correctionCm:Math.round(100*correction),snaps,bufferMs:Math.round(buffer*dt*1000),jitterMs:Math.round(jitter*dt*1000),phase,transport:useSocket?'ws':'http',rtt,reconnects,lastDrop,delays,delayed,humans:frame?.humans.length||0};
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
      const seat=frame?'&seat='+frame.id+'&reason='+encodeURIComponent(lastDrop):'';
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
    // Draw remote bodies against a continuous server clock. New snapshots
    // adjust the clock slowly rather than starting a new tween on arrival.
    // All time here is measured in simulation ticks, including in replays.
    const snapshots=[],barriers=new Map();
    let step=0,cursor=0,phaseOffset=0,lastArrival=0,jitter=0,buffer=3,rate=1,viewTick=0;
    let priorLocal,ackedInput,cycleTime,correction=0,snaps=0;
    function enqueue(packet,continuous){
      const {tick,state}=packet;
      const last=snapshots.at(-1);
      const phaseSample=tick-step;
      if(!continuous||!last||tick-last.tick>15||step-lastArrival>15){
        snapshots.length=0;barriers.clear();
        cursor=tick-3;phaseOffset=phaseSample;viewTick=tick;
        rate=1;jitter=0;buffer=3;
      }else{
        // At steady 20 Hz this costs just one snapshot. Reserve up to
        // another 50 ms if the network bunches several snapshots together.
        const error=Math.abs((step-lastArrival)-(tick-last.tick));
        jitter=lerp(jitter,Math.min(6,error),.12);
        buffer=3+Math.min(3,Math.max(0,jitter-.35)*1.1);
        phaseOffset=lerp(phaseOffset,phaseSample,.12);
        for(const ev of packet.events){
          if(ev.type==='recall'||ev.type==='magic'&&['blink','warp'].includes(ev.mod))barriers.set(ev.id,tick);
        }
        for(const group of ['players','grunts']){
          state[group]?.forEach((p,i)=>{
            const q=last.state[group]?.[i];
            if(!q||!q.hp||!p.hp||p.owner!==q.owner||p.serial!==q.serial||q.recalled!==p.recalled||
                Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)>3.5)barriers.set(p.id,tick);
          });
        }
      }
      lastArrival=step;
      snapshots.push(packet);
      if(snapshots.length>8)snapshots.shift();
    }
    function playback(){
      step++;
      const error=step+phaseOffset-buffer-cursor-1;
      rate=1+Math.max(-.12,Math.min(.12,error*.09));
      cursor=Math.min(cursor+rate,frame.tick+2);
      // Reacquire promptly after a stalled socket. Never spend several
      // seconds chasing a backlog when the stream resumes.
      if(cursor<frame.tick-10)cursor=frame.tick-buffer;
    }
    function sample(p,a,b,t,extra,projectile=false){
      if(!a||!b||(!projectile&&!p.hp))return p;
      const out={...p};
      if(extra>0){
        if(projectile&&b.suspended)return p;
        // Dead reckon only a very short gap. Do not continue a fast dash
        // through cover or predict a jump, hit or landing on another actor.
        const k=Math.min(extra*dt,(projectile?1.45:.55)/(Math.hypot(b.vx,b.vy,b.vz)||1));
        out.x=b.x+b.vx*k;out.y=b.y+b.vy*k;out.z=b.z+b.vz*k;
        if(!projectile&&!Sim.visible({...p,y:p.y+p.eye},{...out,y:out.y+p.eye}))return p;
        return out;
      }
      out.x=lerp(a.x,b.x,t);out.y=lerp(a.y,b.y,t);out.z=lerp(a.z,b.z,t);
      if(!projectile){
        out.yaw=a.yaw+t*Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));
        out.pitch=lerp(a.pitch,b.pitch,t);
        out.eye=lerp(a.eye,b.eye,t);
        out.walk=lerp(a.walk,b.walk,t);
        if(p.grunt)out.stride=lerp(a.stride,b.stride,t);
      }
      return out;
    }
    function localPose(){
      return {...predicted,x:predicted.x+offset.x,y:predicted.y+offset.y,z:predicted.z+offset.z};
    }
    function display(events,resetView=false,fraction=null){
      const {id,humans,state}=frame;
      if(state.phase!=='live'||state.waitingForPlayers){
        onFrame(state,events,id,humans,resetView);
        return;
      }
      const at=Math.max(snapshots[0].tick,Math.min(cursor+rate*(fraction??0),frame.tick+2));
      let i=0;
      while(i+1<snapshots.length&&snapshots[i+1].tick<=at)i++;
      const left=snapshots[i],right=snapshots[i+1]||left;
      const t=left===right?0:(at-left.tick)/(right.tick-left.tick),extra=at-right.tick;
      viewTick=Math.max(viewTick,Math.min(frame.tick,Math.round(at)));
      const remote=(p,i,group)=>{
        const barrier=barriers.get(p.id);
        if(barrier>left.tick){
          const arrival=snapshots.find(q=>q.tick===barrier);
          const atArrival=arrival?.state[group]?.[i];
          return atArrival&&p.hp?{...p,x:atArrival.x,y:atArrival.y,z:atArrival.z}:p;
        }
        return sample(p,left.state[group]?.[i],right.state[group]?.[i],t,extra);
      };
      const players=state.players.map((p,i)=>{
        if(i!==id)return remote(p,i,'players');
        const local=localPose();
        if(priorLocal&&fraction!==null){
          // The render loop may run at 120 or 144 Hz. Blend adjacent
          // predicted positions while keeping aim and button state current.
          for(const k of ['x','y','z','eye'])local[k]=lerp(priorLocal[k],local[k],fraction);
        }
        return local;
      });
      const visual={...state,players};
      // Align hazards with local movement, or the interpolated world when spectating.
      if(cycleTime!=null)visual.cycleTime=predicted.hp?cycleTime+((fraction??1)-1)*dt:
        state.cycleTime+(at-frame.tick)*dt;
      if(state.grunts?.length)visual.grunts=state.grunts.map((g,i)=>remote(g,i,'grunts'));
      if(state.puck)visual.puck=sample(state.puck,left.state.puck,right.state.puck,t,0,true);
      for(const group of ['rockets','fireballs','coins','eclipses'])if(state[group]?.length)visual[group]=state[group].map(r=>{
        if(r.uid==null)return r;
        const match=q=>q.uid===r.uid&&q.id===r.id;
        const a=left.state[group]?.find(match),b=right.state[group]?.find(match);
        return sample(r,a,b,t,extra,true);
      });
      onFrame(visual,events,id,humans,resetView);
    }
    function render(fraction){
      if(frame&&phase==='live'&&frame.state.phase==='live'&&!frame.state.waitingForPlayers)
        display([],false,Math.max(0,Math.min(1,fraction)));
    }
    function receive(packet){
      const {id,state,ack}=packet;
      Arena.select(state.map,state.integrity);
      const resetView=phase!=='live'||frame?.epoch!==packet.epoch||frame?.id!==id;
      const continuous=!resetView&&!state.waitingForPlayers&&!frame.state.waitingForPlayers&&state.phase==='live'&&frame.state.phase==='live';
      enqueue(packet,continuous);
      // GO bumps the epoch, but nobody moved during the countdown. Keep the
      // camera and held keys so a player looking round or holding forward
      // through 3, 2, 1 runs off the line instead of snapping back to spawn.
      const go=resetView&&phase==='live'&&frame?.id===id&&frame.state.phase==='countdown'&&
        state.phase==='live'&&frame.state.round===state.round&&frame.state.map===state.map;
      const next={...state.players[id]};
      cycleTime=state.cycleTime;
      if(phase!=='live'){inflight=0;lastSuccess=seq;delayed=false}
      if(state.waitingForPlayers||state.phase!=='lobby'||state.host!==id)startPending=false
      phase='live';
      if(!continuous||Boolean(next.hp)!==Boolean(predicted.hp)){
        presses={};lastInput={};posted=null;evadeInput=null;ackedInput=null;
      }
      if(continuous&&next.hp){
        // An ack confirms receipt of a command, not one command per
        // physics tick. Skip identical inputs the server already held
        // between sends. Always replay a fresh tap or direction change.
        ackedInput=pending.find(c=>c.seq===ack)?.input||ackedInput;
        pending=pending.filter(cmd=>cmd.seq>ack);
        let held=packet.held||0;
        for(const cmd of pending){
          const input=cmd.input;
          if(held>0&&ackedInput&&input.forward===ackedInput.forward&&input.strafe===ackedInput.strafe&&
              input.yaw===ackedInput.yaw&&input.pitch===ackedInput.pitch&&actions.every(k=>input[k]===ackedInput[k])){
            held--;continue;
          }
          held=0;
          if(cycleTime!=null)cycleTime+=dt;
          Sim.predict(next,input,dt,undefined,state.fields,state.players,cycleTime);
        }
      }else pending=[];
      correction=0;
      if(continuous&&next.hp&&predicted.hp&&barriers.get(id)!==packet.tick){
        // Correct physics now. Blend small visual errors, but never
        // interpolate across a recall, blink, respawn or round reset.
        correction=Math.hypot(predicted.x-next.x,predicted.y-next.y,predicted.z-next.z);
        for(const k of ['x','y','z'])offset[k]+=predicted[k]-next[k];
        if(Math.hypot(offset.x,offset.y,offset.z)>1.35){snaps++;offset=zero();priorLocal=null;}
      }else{offset=zero();priorLocal=null;}
      predicted=next;frame=packet;
      display(packet.events,resetView&&!go);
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
              if(cmd.settings)return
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
      const controlling=!frame.state.horde&&frame.state.gruntsEnabled&&!predicted.hp&&
        (predicted.possessing!=null||input?.possess||lastInput.possess||posted?.input.possess||presses.possess>frame.ack);
      if(!controlling&&!startPending&&options?.lobby&&(frame.state.waitingForPlayers||frame.state.phase!=='live'||!predicted.hp)&&!inflight&&performance.now()>=nextPing){
        // Keep pings fresh for the lobby and spectators without sending movement.
        nextPing=performance.now()+1000
        post({seq:++seq,input:{},ping:true})
      }
      if(frame.state.waitingForPlayers||frame.state.phase!=='live')return;
      playback();
      if(predicted.hp>0||controlling){
        const cmd={seq:++seq,input:{...(input||{yaw:predicted.yaw,pitch:predicted.pitch})}};
        if(predicted.hp){
          priorLocal=localPose();
          pending.push(cmd);
          if(pending.length>30)pending.shift();
          if(cycleTime!=null)cycleTime+=dt;
          Sim.predict(predicted,cmd.input,dt,undefined,frame.state.fields,frame.state.players,cycleTime);
        }
        for(const k of actions)if(cmd.input[k]&&!lastInput[k])presses[k]=seq;
        if(cmd.input.slide&&!lastInput.slide){
          evadeInput={forward:cmd.input.forward,strafe:cmd.input.strafe}
        }
        lastInput=cmd.input;
        // Send changes immediately, with a 30 Hz refresh while held.
        // Four outstanding HTTP requests are plenty for the fallback.
        // Sockets can pipeline 30 Hz input at 200+ ms RTT without waiting
        // on receipts, while retaining a finite cap under backpressure.
        const ready=useSocket?inflight<16&&!(source.bufferedAmount>16384):inflight<4;
        if(ready&&(!posted||seq-posted.seq>=2||
          actions.some(k=>!!cmd.input[k]!==!!posted.input[k])||
          cmd.input.forward!==posted.input.forward||cmd.input.strafe!==posted.input.strafe))post(cmd);
      }
      const decay=Math.hypot(offset.x,offset.y,offset.z)>.42?.72:.84;
      offset.x*=decay;offset.y*=decay;offset.z*=decay;
      display([]);
    }
    open();
    function begin(){
      if(closed||phase!=='live'||!frame||frame.state.waitingForPlayers||frame.state.phase!=='lobby'||frame.state.host!==frame.id||startPending)return;
      startPending=true
      nextStart=performance.now()+2200
      post({seq:++seq,input:{},begin:true});
    }
    function pick(k){
      if(closed||phase!=='live'||frame?.state.phase!=='draft'||frame.state.votes[frame.id]!==-1)return;
      post({seq:++seq,input:{},pick:k,round:frame.state.round});
    }
    // Ready up in the lobby or between rounds. The flag returns in each
    // snapshot, so a lost request simply shows as not ready.
    function ready(on){
      const at=frame?.state.phase;
      if(closed||phase!=='live'||(at!=='lobby'&&at!=='end'))return;
      post({seq:++seq,input:{},ready:!!on});
    }
    // The host changes the room's rules from the lobby. The next snapshot
    // carries them to everyone.
    function settings(opts){
      if(closed||phase!=='live'||frame?.state.phase!=='lobby'||frame.state.host!==frame.id)return;
      post({seq:++seq,input:{},settings:opts});
    }
    // After match point the host sends the room to a rematch or the lobby.
    // A lost request leaves the buttons up, so the host can choose again.
    function after(choice){
      if(closed||phase!=='live'||frame?.state.phase!=='over'||frame.state.host!==frame.id)return;
      post({seq:++seq,input:{},after:choice});
    }
    return {tick,render,close,status,begin,pick,ready,settings,after};
  }
  return {connect};
})();
