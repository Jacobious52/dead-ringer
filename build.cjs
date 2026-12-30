const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const {gameFiles,gameVersion}=require('./version.cjs');
const revision=process.env.BUILD_COMMIT||spawnSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).stdout?.trim();
const commit=/^[0-9a-f]{7,64}$/i.test(revision)?revision.slice(0,7):'unknown';
const builtAt=new Date().toISOString();
const src=file=>fs.readFileSync('src/'+file,'utf8');
fs.mkdirSync('outputs',{recursive:true});
// The server refuses online seats to any page whose version differs from its own.
const version=gameVersion();
const marker="/* buildVersion */'dev'";
let game=gameFiles.map(src).join('\n;\n');
if(game.split(marker).length!==2)throw Error('Expected one build version marker in src/online.js');
game=game.replace(marker,()=>JSON.stringify(version));
// Keep short voice clips available offline and on hosted pages without extra requests.
const takes=name=>['','-2','-3'].map(suffix=>fs.readFileSync('sfx/'+name+suffix+'.mp3','base64'));
game=game.replace('/* embeddedVoices */{}',()=>JSON.stringify({
  moan:takes('pained-moan'),scream:takes('death-scream')
}));
new Function(game);
const hosted=process.argv.includes('--hosted');
const client=hosted?game:game.replace('/* embeddedMusic */null',()=>JSON.stringify(
  Object.fromEntries([...Array(20).keys(),'menu'].map(i=>[i,'data:audio/ogg;base64,'+fs.readFileSync('music/'+i+'.ogg','base64')]))
));
const page=src('shell.html')
  .replace('<!-- BUILD_INFO -->',`Commit ${commit} · Built <time datetime="${builtAt}"></time> · Version ${version}`)
  .replace('// GAME_CODE',()=>client);
fs.writeFileSync('outputs/DeadRinger.html',page);
