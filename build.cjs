const fs = require('node:fs');
const { buildSync } = require('esbuild');
const result = buildSync({
  entryPoints: ['app.js'], bundle: true, minify: true,
  format: 'iife', write: false, legalComments: 'inline'
});
const licenses = ['three','earcut','fflate'].map(pkg =>
  fs.readFileSync('node_modules/'+pkg+'/LICENSE','utf8')).join('\n');
const html = fs.readFileSync('template.html','utf8').replace('/*APP*/',
  () => result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'));
fs.writeFileSync('docs/index.html',html+'\n<!--\n'+licenses.replaceAll('--','—')+'\n-->\n');
