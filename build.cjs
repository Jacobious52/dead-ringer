const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const revision=process.env.BUILD_COMMIT||spawnSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).stdout?.trim();
const commit=/^[0-9a-f]{7,64}$/i.test(revision)?revision.slice(0,7):'unknown';
const builtAt=new Date().toISOString();
const src=file=>fs.readFileSync('src/'+file,'utf8');
fs.mkdirSync('outputs',{recursive:true});
const game=['arena','sim','bots','render','looks','models','ragdoll','online','audio','kit','wild','game'].map(n=>src(n+'.js')).join('\n;\n');
new Function(game);
const hosted=process.argv.includes('--hosted');
const client=hosted?game:game.replace('/* embeddedMusic */null',()=>JSON.stringify(
  Object.fromEntries([...Array(20).keys(),'menu'].map(i=>[i,'data:audio/ogg;base64,'+fs.readFileSync('music/'+i+'.ogg','base64')]))
));
const page=src('shell.html')
  .replace('<!-- BUILD_INFO -->',`Commit ${commit} · Built <time datetime="${builtAt}"></time>`)
  .replace('// GAME_CODE',()=>client);
fs.writeFileSync('outputs/DeadRinger.html',page);
