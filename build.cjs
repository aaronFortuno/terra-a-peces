const fs = require('node:fs');
const { buildSync } = require('esbuild');
const worker=buildSync({entryPoints:['world-worker.js'],bundle:true,minify:true,
  format:'iife',write:false,legalComments:'none'}).outputFiles[0].text;
const result = buildSync({
  define:{WORLD_WORKER:JSON.stringify(worker)},
  entryPoints: ['app.js'], bundle: true, minify: true,
  format: 'iife', write: false, legalComments: 'inline'
});
const licenses = ['three','earcut','fflate'].map(pkg =>
  fs.readFileSync('node_modules/'+pkg+'/LICENSE','utf8')).join('\n');
const {version}=require('./package.json');
const releases=fs.readFileSync('CHANGELOG.md','utf8').trim().split(/^## /m).slice(1);
if(!releases[0]?.startsWith(version+' · '))throw Error('Falten les novetats de la versió '+version);
const notes=releases.map(entry=>{
  const [title,...items]=entry.trim().replaceAll('&','&amp;').replaceAll('<','&lt;').split(/\r?\n/);
  return '<article><h3>'+title+'</h3><ul>'+items.filter(s=>s.startsWith('- ')).map(s=>'<li>'+s.slice(2)+'</li>').join('')+'</ul></article>';
}).join('\n');
const asset=name=>fs.readFileSync('assets/'+name).toString('base64');
const template=fs.readFileSync('template.html','utf8');
const logo=template.match(/class="brand row">(<svg.*?<\/svg>)/)[1];
const favicon=logo.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
const html = template
  .replace('{{favicon}}',Buffer.from(favicon).toString('base64'))
  .replace('{{version}}',version).replace('{{notes}}',()=>notes)
  .replace('{{portrait}}',asset('aaron-fortuno.png')).replace('{{qr}}',asset('lightning.svg'))
  .replace('/*APP*/',
  () => result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'));
fs.writeFileSync('docs/index.html',html+'\n<!--\n'+licenses.replaceAll('--','—')+'\n-->\n');
