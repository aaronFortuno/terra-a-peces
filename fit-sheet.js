import {edgeCodes,optionsFor} from './fits.js';
import {scales} from './places.js';

export function fitSheet(board,rims){
  const codes=edgeCodes(rims);
  const name=i=>String.fromCharCode(65+i%board.nx)+(Math.floor(i/board.nx)+1);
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
@media print{body{margin:0;color:black;font-size:10pt;padding:0}div{overflow:visible}th,td{padding:3pt}}
</style><small>TERRA A PECES · ${board.nx} × ${board.ny} · ${scales[board.scale].name} · ${board.modular?'Modular':'Natural'} · Llavor ${board.seed}</small>
<h1>Guia d’encaixos</h1>
<p>Anota la referència de cada peça i una fletxa cap al nord del mapa. Llegeix el codi de la base amb la vora corresponent a baix. A1 és la cantonada superior esquerra. Imprimeix les peces per separat.</p>
<p><b>Per construir lliurement</b>, ajunta costats amb el mateix número. Si duen signe, combina + amb −. Als rius el + indica sortida i el −, entrada. Els codis de vuit xifres serveixen entre taulers. Confirma la compatibilitat a l’inventari.</p>
<p><b>Per fer un intercanvi</b>, posa una candidata al lloc de la peça de la primera columna amb el gir indicat, en sentit horari. Gira l’altra peça en sentit contrari. «Mateixa» indica que pots girar-la al seu lloc.</p>
<div><table><thead><tr><th>Peça</th><th>Nord</th><th>Est</th><th>Sud</th><th>Oest</th><th>Substitucions amb els quatre costats</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></html>`;
}
