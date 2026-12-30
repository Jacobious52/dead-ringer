// Online seats are only given to pages built from the same sources as the server.
const {createLobby,createServer,handler}=require('../server.cjs');
const {gameFiles,gameVersion}=require('../version.cjs');
const {readFileSync,mkdtempSync,cpSync,appendFileSync,rmSync}=require('node:fs');
const {join}=require('node:path');
const {tmpdir}=require('node:os');
const {duplexPair}=require('node:stream');
const {EventEmitter}=require('node:events');
const assert=require('node:assert/strict');
const test=require('node:test');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const SERVER='0123456789ab',STALE='ba9876543210';
const marker="/* buildVersion */'dev'";
const source=['arena','sim','online'].map(f=>readFileSync(join(__dirname,'..','src',f+'.js'),'utf8')).join('\n');
// Stamp the browser code the way build.cjs does.
const stamped=version=>source.replace(marker,JSON.stringify(version));

class Response extends EventEmitter{
  writeHead(status,headers){this.status=status;this.headers=headers;return this;}
  write(data){this.messages.push(JSON.parse(data.slice(6)));return true;}
  end(data){if(data)this.body=JSON.parse(data);this.writableEnded=true;}
  get message(){return this.messages.at(-1);}
}
function mock(lobby,version=SERVER){
  const service=handler(lobby,{version});
  return url=>{
    const res=new Response();res.messages=[];
    service(Object.assign(new EventEmitter(),{headers:{host:'localhost:8080'},url,method:'GET'}),res);
    return res;
  };
}

test('the build stamps one version marker and the version tracks every game source',()=>{
  assert.equal(readFileSync(join(__dirname,'..','src','online.js'),'utf8').split(marker).length,2);
  assert.match(gameVersion(),/^[0-9a-f]{12}$/);
  assert.equal(gameVersion(),gameVersion());
  const dir=mkdtempSync(join(tmpdir(),'dead-ringer-version-'));
  try{
    cpSync(join(__dirname,'..','src'),dir,{recursive:true});
    assert.equal(gameVersion(dir),gameVersion());
    for(const file of [...gameFiles,'shell.html']){
      const copy=mkdtempSync(join(tmpdir(),'dead-ringer-version-'));
      cpSync(dir,copy,{recursive:true});
      appendFileSync(join(copy,file),'\n');
      assert.notEqual(gameVersion(copy),gameVersion(),file+' must change the version');
      rmSync(copy,{recursive:true});
    }
  }finally{rmSync(dir,{recursive:true});}
});

test('a lobby refuses a seat to an old or mismatched build and explains why',()=>{
  const lobby=createLobby(),send=mock(lobby);
  const missing=send('/events?room=LOBBY&lobby=1&name=Old');
  assert.equal(missing.status,200);
  assert.equal(missing.writableEnded,true);
  assert.match(missing.message.error,/Version mismatch.*out of date.*0123456789ab.*Reload the page/);
  const stale=send('/events?room=LOBBY&lobby=1&name=Stale&v='+STALE);
  assert.equal(stale.writableEnded,true);
  assert.equal(stale.message.error,
    'Version mismatch. Your game is version ba9876543210 but the server runs 0123456789ab. Reload the page to update.');
  // Refused clients never open a room or occupy a seat.
  assert.equal(lobby.size,0);assert.equal(lobby.humans,0);
  const host=send('/events?room=LOBBY&lobby=1&name=Host&v='+SERVER);
  assert.equal(host.writableEnded,undefined);
  assert.equal(host.message.state.phase,'lobby');
  assert.equal(send('/events?room=LOBBY&lobby=1&v='+STALE).message.error.startsWith('Version mismatch'),true);
  assert.equal(lobby.humans,1);
  assert.equal(send('/healthz').body.version,SERVER);
});

test('a stale page cannot rejoin a round in progress after a deploy',()=>{
  const lobby=createLobby(),send=mock(lobby);
  const a=send('/events?room=LIVE&lobby=1&v='+SERVER),b=send('/events?room=LIVE&lobby=1&v='+SERVER);
  for(let i=0;i<6;i++)lobby.advance();
  b.emit('close');
  const rejoin=send('/events?room=LIVE&lobby=1&seat=1&reason=stream%20closed&v='+STALE);
  assert.match(rejoin.message.error,/^Version mismatch/);
  for(let i=0;i<6;i++)lobby.advance();
  assert.deepEqual(a.message.humans,[0]);
});

test('the browser shows the refusal and stops reconnecting',async()=>{
  const lobby=createLobby(),send=mock(lobby),streams=[];
  class Source{
    constructor(url){
      this.url=url;streams.push(this);
      const res=send(url);
      queueMicrotask(()=>this.onmessage?.({data:JSON.stringify(res.message)}));
    }
    close(){this.closed=true;}
  }
  const {Online}=new Function('location','WebSocket','EventSource','fetch',stamped(STALE)+'\nreturn {Online,Sim}')(
    {protocol:'http:',host:'localhost:8080'},undefined,Source,assert.fail);
  const errors=[];
  const client=Online.connect(assert.fail,msg=>errors.push(msg),'KICK',{lobby:1,name:'Late'});
  await flush();await flush();
  assert.match(streams[0].url,/^\/events\?room=KICK&lobby=1&name=Late&v=ba9876543210$/);
  assert.deepEqual(errors,['Version mismatch. Your game is version ba9876543210 but the server runs 0123456789ab. Reload the page to update.']);
  assert.equal(streams[0].closed,true);
  await new Promise(resolve=>setTimeout(resolve,600));
  assert.equal(streams.length,1,'A refused client must not retry or fall back');
  client.close();
  assert.equal(lobby.humans,0);
});

let WebSocket;
try{WebSocket=require('ws');}catch{}
test('a WebSocket client with another version is kicked with the reason',{timeout:5000,skip:!(duplexPair&&WebSocket)},async t=>{
  const lobby=createLobby(),server=createServer(lobby,{version:SERVER}),sockets=[];
  t.after(()=>{sockets.forEach(s=>s.destroy());server.close();});
  const site={protocol:'http:',host:'localhost:8080'};
  class BrowserSocket extends WebSocket{
    constructor(url){
      super(url,{origin:'http://'+site.host,createConnection(){
        const [a,b]=duplexPair();sockets.push(a,b);server.emit('connection',b);return a;
      }});
    }
  }
  const connect=(version,onFrame,onError)=>
    new Function('location','WebSocket','EventSource','fetch',stamped(version)+'\nreturn Online')(site,BrowserSocket,assert.fail,assert.fail)
      .connect(onFrame,onError,'WSV',{lobby:1,skill:'off'});
  let frame;
  const good=connect(SERVER,state=>{frame=state;},assert.fail);
  t.after(()=>good.close());
  const refused=new Promise(resolve=>connect(STALE,assert.fail,resolve));
  assert.match(await refused,/^Version mismatch\. Your game is version ba9876543210 but the server runs 0123456789ab/);
  for(let i=0;i<12&&!frame;i++){await flush();lobby.advance();}
  assert.equal(frame.phase,'lobby');
  assert.equal(lobby.humans,1);
});
