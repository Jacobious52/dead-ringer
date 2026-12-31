#!/usr/bin/env node
'use strict';
// Report playability findings for the arenas. See --help.
const {writeFileSync,readFileSync,mkdirSync,existsSync}=require('node:fs');
const {join}=require('node:path');
const {load}=require('../tests/support/load.cjs');
const mc=require('../tests/support/mapcheck.cjs');
const knownFile=join(__dirname,'..','tests','support','playability-known.json');

const help=`Usage: node tools/mapcheck.cjs [map ...] [options]

  map                 a map number or part of its name; none means every map
  --rules a,b         only these rules: ${mc.rules.join(', ')}
  --limit key=metres  override a limit: ${Object.entries(mc.limits).map(([k,v])=>k+'='+v).join(' ')}
  --plan dir          write a top-down SVG of each map with its findings marked
  --json              print the findings as JSON
  --accept            record the current findings of the chosen maps as known
  --help

Findings are new unless tests/support/playability-known.json lists them.
Exits 1 when a map has a new finding or a stale known one.`;

const args=process.argv.slice(2),picks=[],limits={};
let rules,planDir,json=false,accept=false;
for(let i=0;i<args.length;i++){
  const a=args[i];
  if(a==='--help'||a==='-h'){console.log(help);process.exit(0);}
  else if(a==='--rules')rules=args[++i].split(',');
  else if(a==='--limit'){const [k,v]=args[++i].split('=');limits[k]=Number(v);}
  else if(a==='--plan')planDir=args[++i];
  else if(a==='--json')json=true;
  else if(a==='--accept')accept=true;
  else if(a.startsWith('--'))fail('unknown option '+a);
  else picks.push(a);
}
function fail(message){console.error(message+'\n\n'+help);process.exit(2);}
for(const r of rules||[])if(!mc.rules.includes(r))fail('unknown rule '+r);
for(const [k,v] of Object.entries(limits))if(!(k in mc.limits)||!Number.isFinite(v))fail('bad limit '+k);

const {Arena}=load(['arena']);
const maps=picks.length?picks.map(p=>{
  const m=/^\d+$/.test(p)?Arena.maps[+p]:Arena.maps.find(m=>m.name.toLowerCase().includes(p.toLowerCase()));
  if(!m)fail('no map matches '+p);
  return m;
}):Arena.maps;
const known=existsSync(knownFile)?JSON.parse(readFileSync(knownFile,'utf8')):{};
// A narrowed or re-tuned run says nothing about the recorded findings.
const partial=!!rules||Object.keys(limits).length>0;
if(accept&&partial)fail('--accept needs the default rules and limits');

const report=maps.map(map=>{
  const findings=mc.check(map,{rules,limits});
  return {map,findings,...mc.split(findings,partial?[]:known[map.name])};
});

if(accept){
  for(const r of report){
    const list=r.findings.map(f=>{
      const why=r.known.find(k=>k.x===f.x&&k.z===f.z&&k.rule===f.rule)?.why;
      return {rule:f.rule,x:f.x,y:f.y,z:f.z,...(why?{why}:{})};
    });
    if(list.length)known[r.map.name]=list;else delete known[r.map.name];
  }
  const body=Object.keys(known).sort().map(name=>
    ' '+JSON.stringify(name)+':[\n'+known[name].map(k=>'  '+JSON.stringify(k)).join(',\n')+'\n ]').join(',\n');
  writeFileSync(knownFile,'{\n'+body+'\n}\n');
  console.log('recorded '+report.reduce((n,r)=>n+r.findings.length,0)+' findings for '+report.length+' maps in '+knownFile);
  process.exit(0);
}
if(planDir){
  mkdirSync(planDir,{recursive:true});
  for(const r of report){
    const file=join(planDir,r.map.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.svg');
    writeFileSync(file,mc.plan(r.map,r.findings));
    if(!json)console.log('plan '+file);
  }
}
if(json){
  console.log(JSON.stringify(report.map(r=>({map:r.map.name,index:Arena.maps.indexOf(r.map),fresh:r.fresh,known:r.known,stale:r.stale})),null,1));
}else{
  const detail=maps.length<=3;
  for(const r of report){
    const tally={};
    for(const f of r.findings)tally[f.rule]=(tally[f.rule]||0)+1;
    const state=r.fresh.length||r.stale.length?'FAIL':r.findings.length?'known':'ok';
    console.log(String(Arena.maps.indexOf(r.map)).padStart(2)+' '+r.map.name.padEnd(20)+state.padEnd(6)+
      (partial?'':'new '+String(r.fresh.length).padStart(2)+'  known '+String(r.known.length).padStart(2)+'  ')+
      Object.entries(tally).map(([k,n])=>k+' '+n).join(', '));
    const line=(tag,f)=>console.log('   '+tag.padEnd(6)+f.rule.padEnd(16)+('x '+f.x+' z '+f.z+' y '+f.y).padEnd(28)+
      (f.measured==null?'':f.measured+' m, needs '+f.limit+' m  ')+(f.note||'')+(f.count>1?' (×'+f.count+')':'')+(f.why?'  ['+f.why+']':''));
    if(detail||r.fresh.length||r.stale.length){
      for(const f of r.fresh)line(partial?'':'NEW',f);
      if(detail)for(const f of r.known)line(f.why?'kept':'known',f);
      for(const f of r.stale)line('STALE',{...f,note:'no longer found: remove it from playability-known.json, or rerun with --accept'});
    }
  }
  const sum=k=>report.reduce((n,r)=>n+r[k].length,0);
  console.log('\n'+report.length+' maps, '+sum('findings')+' findings'+(partial?'':': '+sum('fresh')+' new, '+sum('known')+' known, '+sum('stale')+' stale'));
}
process.exit(!partial&&report.some(r=>r.fresh.length||r.stale.length)?1:0);
