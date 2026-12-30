'use strict';
// One fingerprint for the browser build and the server that hosts it. Both
// hash the same game sources, so a page loaded before a deploy can be
// recognised and refused instead of playing with mismatched rules.
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {createHash}=require('node:crypto');
const gameFiles=['horde-maps','arena','horde','sim','bots','render','looks','models','ragdoll','online','audio','kit','wild','codex','horde-art','horde-view','curtain','game'].map(n=>n+'.js');
function gameVersion(dir=join(__dirname,'src')){
  const hash=createHash('sha256');
  for(const file of [...gameFiles,'shell.html'])hash.update(file+'\0').update(readFileSync(join(dir,file)));
  return hash.digest('hex').slice(0,12);
}
module.exports={gameFiles,gameVersion};
