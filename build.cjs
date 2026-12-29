const fs=require('node:fs');
const src=file=>fs.readFileSync('src/'+file,'utf8');
fs.mkdirSync('outputs',{recursive:true});
const game=['arena','sim','bots','render','models','ragdoll','online','audio','kit','wild','game'].map(n=>src(n+'.js')).join('\n;\n');
new Function(game);
const hosted=process.argv.includes('--hosted');
const client=hosted?game:game.replace('/* embeddedMusic */null',()=>JSON.stringify(
  [0,1,2,3].map(i=>'data:audio/ogg;base64,'+fs.readFileSync('music/'+i+'.ogg','base64'))
));
fs.writeFileSync('outputs/DeadRinger.html',src('shell.html').replace('// GAME_CODE',()=>client));
