import {edgeCode,fits} from './fits.js';
import {geometry} from './mesh.js';
import {solve} from './hydrology.js';

export const position=t=>String.fromCharCode(65+t.c)+(t.r+1);
export const directions=['Nord','Est','Sud','Oest'];
export const angle=r=>r?90*r+'° ↻':'Sense gir';
export const turnFor=(a,b)=>[0,1,2,3].find(r=>fits(a,b,r));
export const hasLand=g=>g.water.includes(0);
export function indexTile(tile,g=geometry({...tile,engrave:false})){
  return {rim:g.rim,land:hasLand(g),codes:g.rim.map(edgeCode)};
}

// Assignació un a un. Una peça física només pot ocupar una casella.
// Primer provem els girs de 0°, després cerquem camins alternatius.
export function reuse(target,stock){
  const options=target.map(a=>stock.flatMap((b,i)=>{
    const turn=turnFor(a.rim,b.rim);
    return turn===undefined?[]:[{i,turn}];
  }).sort((a,b)=>a.turn-b.turn));
  const owner=new Map(),placed=[];
  function fill(j,seen){
    for(const pass of [false,true])for(const x of options[j]){
      if(seen.has(x.i)||owner.has(x.i)!==pass)continue;
      seen.add(x.i);
      if(!pass||fill(owner.get(x.i),seen)){
        owner.set(x.i,j);placed[j]={...x,j};return true;
      }
    }
    return false;
  }
  for(const land of [true,false])target.forEach((a,j)=>{if(a.land===land)fill(j,new Set())});
  return placed.filter(Boolean);
}

// El signe escrit és el de la peça que tenim a la mà. En cas de tenir
// el perfil al catàleg, validem la geometria a més de la clau abreujada.
export function searchEdge(code,stock,known){
  if(!/^\d{8}[+-]?$/.test(code))return [];
  const mate=code.replace(/[+-]$/,s=>s==='+'?'-':'+');
  const anchors=known.flatMap(a=>a.codes.flatMap((c,d)=>c===code?[{a,d}]:[]));
  return stock.flatMap(({codes,rim},i)=>{
    const sides=[];
    codes.forEach((c,k)=>{
      if(c===mate&&(!anchors.length||anchors.every(({a,d})=>fits(a.rim,rim,(d+6-k)%4,d))))sides.push(k);
    });
    return sides.length?[{i,sides,verified:!!anchors.length}]:[];
  });
}

export function nextVariant(board,i){
  const next=structuredClone(board),t=next.tiles[i];
  const before=geometry({...t,engrave:false});
  for(let n=0;n<14;n++){
    t.variant=t.variant%15+1;
    solve(next);
    const after=geometry({...t,engrave:false});
    if(!fits(before.rim,after.rim,0))continue;
    if(after.positions.length!==before.positions.length||
      after.positions.some((p,k)=>Math.abs(p-before.positions[k])>.005))return next;
  }
  return null;
}
