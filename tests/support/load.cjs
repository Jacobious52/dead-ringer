'use strict';
// Evaluate game modules the way build.cjs joins them: one shared scope, in
// the order given. Lives outside tests/*.cjs so `node --test` skips it.
const {readFileSync}=require('node:fs');
const {join}=require('node:path');

const modules={arena:'Arena',sim:'Sim',bots:'Bots',render:'Graphics',looks:'Looks',models:'Models',
  ragdoll:'Ragdoll',online:'Online',audio:'SFX',kit:'Kit',wild:'Wild',codex:'Codex',curtain:'Curtain'};
const read=name=>readFileSync(join(__dirname,'..','..','src',name+(name.includes('.')?'':'.js')),'utf8');

// `globals` become parameters of the wrapper, standing in for browser APIs.
// `edit` rewrites the joined source before it runs, to expose internals.
function load(files,{globals={},edit=code=>code}={}){
  const code=edit(files.map(read).join('\n;\n'));
  const names=files.map(f=>modules[f]).filter(Boolean);
  return new Function(...Object.keys(globals),`${code}\n;return {${names}}`)(...Object.values(globals));
}

module.exports={load,read};
