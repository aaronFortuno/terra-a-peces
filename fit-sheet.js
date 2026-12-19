import {edgeCodes,optionsFor,describe,mate,fits} from './fits.js';
import {scales} from './places.js';

export function fitSheet(board,rims){
  const codes=edgeCodes(rims),standard=board.modular&&board.version>=17;
  const name=i=>String.fromCharCode(65+i%board.nx)+(Math.floor(i/board.nx)+1);
  const all=codes.flatMap((values,i)=>values.map((c,d)=>({c,i,d,label:name(i)+' '+['N','E','S','O'][d]})));
  const legend=[...new Set(all.map(x=>x.c))].sort((a,b)=>parseInt(a)-parseInt(b)||a.length-b.length||a.localeCompare(b))
    .map(c=>'<div><b>'+c+' ↔ '+mate(c)+'</b> '+describe(c,standard)+'</div>').join('');
  // Quan una família conté més d'una cota, donem les parelles reals
  // perquè la guia també sigui útil amb les peces fora de l'aplicació.
  const precise=all.map(({c,i,d,label})=>{
    const candidates=all.filter(x=>x.c===mate(c)&&x.i!==i);
    const valid=candidates.filter(x=>fits(rims[i],rims[x.i],(d+6-x.d)%4,d));
    if(valid.length===candidates.length)return '';
    return '<div><b>'+label+'</b> → '+(valid.map(x=>x.label).join(', ')||'Cap altra peça')+'</div>';
  }).join('');
  const rows=rims.map((_,i)=>{
    const groups=new Map();
    for(const [j,turns] of optionsFor(rims,i).entries()){
      if(!turns.length)continue;
      const label=turns.length===4?'qualsevol gir':turns.map(r=>90*r+'°').join(' / ');
      if(!groups.has(label))groups.set(label,[]);
      groups.get(label).push(i===j?'mateixa':name(j));
    }
    const matches=Array.from(groups,([label,ids])=>'<b>'+label+'</b> · '+ids.join(', ')).join('<br>');
    return '<tr><th>'+name(i)+'</th>'+codes[i].map(c=>'<td>'+c+'</td>').join('')+'<td>'+(matches||'—')+'</td></tr>';
  });
  return `<!doctype html><html lang="ca"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Terra a peces · Guia d’encaixos</title><style>
body{font:15px/1.45 system-ui;color:#16473b;max-width:980px;margin:2em auto;padding:0 12px}
h1{font:normal 2em Georgia;margin:.4em 0}p{margin:.5em 0}small{letter-spacing:.07em}
div{overflow:auto}table{width:100%;border-collapse:collapse;font-size:.9em;margin:1em 0}
th,td{text-align:left;padding:.4em .7em;border-bottom:1px solid #aac2b5}td:not(:last-child){white-space:nowrap}
tr:nth-child(even){background:#f3f5ec}thead{background:#deede3}tr{break-inside:avoid}
.key{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:.3em 1em;font-size:.92em;margin:1em 0}
.key div{break-inside:avoid}.key b{display:inline-block;min-width:5.5em}
h2{font-size:1.12em;break-after:avoid}
@media print{body{margin:0;color:black;font-size:10pt;padding:0}div{overflow:visible}th,td{padding:3pt}}
</style><small>TERRA A PECES · ${board.nx} × ${board.ny} · ${scales[board.scale].name} · ${board.modular?'Modular':'Natural'} · Llavor ${board.seed}</small>
<h1>Guia d’encaixos</h1>
<p>Anota la referència de cada peça i una fletxa cap al nord del mapa. Llegeix el codi de la base amb la vora corresponent a baix. A1 és la cantonada superior esquerra. Imprimeix les peces per separat.</p>
${board.version>=30?'<p>La C indica que la costa passa pel mig de la vora. Combina 2C amb 3C i 11C amb 12C. Les peces antigues 2 i 3 tenen el pas arran de la cantonada.</p>':''}
<p>El 2 té mar a l’esquerra i el 3 a la dreta. Combina una vora amb la seva parella. El signe = indica una carretera. Al riu, ↓ surt i ↑ entra.</p>
${board.version>=29?'<p>La D identifica tres braços de delta i la E una llera d’estuari. Mantén la mateixa lletra a les dues vores i inverteix la fletxa.</p>':''}
<div class="key">${legend}</div>
<p>${standard?'Rius modulars 0.17 · Busca la parella de relleu i inverteix la fletxa. Si hi ha una xifra al final, ha de ser la mateixa als dos costats. Per exemple, 4↓ amb 4↑ i 4↓1 amb 4↑1. Amb peces anteriors, comprova l’encaix a l’inventari.':'Els números identifiquen famílies de relleu. Per combinar lots diferents, comprova les cotes i amplades a l’inventari.'}</p>
${precise?'<h2>Vores que necessiten una parella concreta</h2><p>En aquests casos només encaixen les opcions indicades. Les lletres N, E, S i O indiquen el costat abans de girar la peça.</p><div class="key">'+precise+'</div>':''}
<p><b>Per fer un intercanvi</b>, posa una candidata al lloc de la peça de la primera columna amb el gir indicat, en sentit horari. Gira l’altra peça en sentit contrari. «Mateixa» indica que pots girar-la al seu lloc.</p>
<div><table><thead><tr><th>Peça</th><th>Nord</th><th>Est</th><th>Sud</th><th>Oest</th><th>Substitucions amb els quatre costats</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></html>`;
}
