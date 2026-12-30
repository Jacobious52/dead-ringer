// Snapshot size, congestion and page delivery. These keep slow links playable:
// small frames, no queue of stale snapshots, and a compressed cacheable page.
const {createRoom,handler,ownerOnly,peerView}=require('../server.cjs');
const {readFileSync,writeFileSync,mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {gunzipSync}=require('node:zlib');
const {performance}=require('node:perf_hooks');
const {EventEmitter}=require('node:events');
const assert=require('node:assert/strict');
const test=require('node:test');
const {read}=require('./support/load.cjs');
function socket(){
  const s=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,frames:[],send(json){s.frames.push(JSON.parse(json));}});
  return s;
}
test('owners get their physics state, peers get a rounded visual subset',()=>{
  const room=createRoom(()=>{},{grunts:true,props:true}),a=socket(),b=socket();
  room.joinRoom(a);room.joinRoom(b);
  for(let i=0;i<60*6;i++)room.advance();
  const mine=a.frames.at(-1).state.players[0],theirs=b.frames.at(-1).state.players[0];
  assert.ok(Object.keys(mine).some(k=>ownerOnly.has(k)),'owner keeps prediction state');
  assert.ok(!Object.keys(theirs).some(k=>ownerOnly.has(k)),'peers drop it');
  for(const g of b.frames.at(-1).state.grunts||[])assert.ok(!Object.keys(g).some(k=>ownerOnly.has(k)));
  assert.ok(!/\d\.\d{5,}/.test(JSON.stringify(theirs)),'peer floats are rounded to 0.1 mm');
  assert.deepEqual(theirs,peerView(mine));
  // Event bursts vary per run, so bound the average. It was ~7.6 KB before.
  const sizes=b.frames.map(f=>JSON.stringify(f).length)
  const mean=sizes.reduce((x,y)=>x+y)/sizes.length
  assert.ok(mean<6200,'four-seat grunt snapshots average '+Math.round(mean)+' bytes');
});
test('client code never reads a key that peers no longer receive',()=>{
  // Only the owner runs prediction, which lives in sim.js. Drawing, audio,
  // HUD and interpolation must not depend on dropped bookkeeping.
  const client=['game','render','models','ragdoll','looks','audio','wild','online','kit','codex','horde-art','horde-view','curtain']
    .map(read).join('\n');
  for(const k of ownerOnly)assert.ok(!new RegExp('\\b'+k+'\\b').test(client),k+' is read by client code');
});
test('a congested link skips stale snapshots, keeps events and is dropped after 8 s',t=>{
  const room=createRoom(),a=socket(),b=socket();
  room.joinRoom(a);room.joinRoom(b);
  for(let i=0;i<60;i++)room.advance();
  const before=a.frames.length;
  a.bufferedAmount=64*1024;
  for(let i=0;i<60;i++)room.advance();
  assert.equal(a.frames.length,before,'no snapshots queue behind a full buffer');
  assert.ok(b.frames.length>before,'other seats are unaffected');
  a.bufferedAmount=0;
  for(let i=0;i<3;i++)room.advance();
  assert.equal(a.frames.length,before+1,'the next snapshot is current');
  assert.equal(a.frames.at(-1).tick,b.frames.at(-1).tick);
  let now=performance.now(),closed=false;
  const clock=performance.now;
  t.after(()=>{performance.now=clock;});
  performance.now=()=>now;
  a.terminate=()=>{closed=true;};
  a.bufferedAmount=64*1024;
  room.advance();room.advance();room.advance();
  now+=7000;for(let i=0;i<3;i++)room.advance();
  assert.equal(closed,false);
  now+=1500;for(let i=0;i<3;i++)room.advance();
  assert.equal(closed,true);
});
test('the page is gzipped once, revalidated and served 304 when unchanged',t=>{
  const dir=mkdtempSync(join(tmpdir(),'dr-page-')),file=join(dir,'page.html');
  t.after(()=>rmSync(dir,{recursive:true}));
  writeFileSync(file,'<!doctype html>'+'<p>Dead Ringer</p>'.repeat(500));
  const service=handler({humans:0,size:0},{file});
  function get(headers){
    const res={body:null,writeHead(status,h){this.status=status;this.headers=h;return this;},end(b){this.body=b;}};
    service({url:'/',method:'GET',headers:{host:'localhost:8080',...headers}},res);
    return res;
  }
  const raw=readFileSync(file);
  const zipped=get({'accept-encoding':'gzip, deflate, br'});
  assert.equal(zipped.status,200);
  assert.equal(zipped.headers['Content-Encoding'],'gzip');
  assert.ok(gunzipSync(zipped.body).equals(raw));
  assert.ok(zipped.body.length<raw.length);
  const plain=get({});
  assert.equal(plain.headers['Content-Encoding'],undefined);
  assert.ok(plain.body.equals(raw));
  const again=get({'if-none-match':zipped.headers.ETag});
  assert.equal(again.status,304);
});
