const fs=require('node:fs');
const src=file=>fs.readFileSync('src/'+file,'utf8');
fs.mkdirSync('outputs',{recursive:true});
const game=['arena','sim','bots','render','models','ragdoll','online','audio','wild','game'].map(n=>src(n+'.js')).join('\n;\n');
new Function(game);
fs.writeFileSync('outputs/DeadRinger.html',src('shell.html').replace('// GAME_CODE',()=>game));
