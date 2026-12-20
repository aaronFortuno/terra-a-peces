import {edgeKey} from './places.js';
import {coastSide} from './strand.js';

// Només desviem ponts amb els dos accessos dins la finestra visible.
// Conservem les vies de les ribes, incloses les que ja fan part de la volta.
export function banks(board,m){
  if(!board.tiles[m]?.seaway)return [];
  return board.roads.filter(p=>p.includes(m)).map(([a,b])=>a===m?b:a).sort((a,b)=>a-b);
}

export function landRoute(b,m){
  const [start,end]=banks(b,m);
  if(end===undefined)return null;
  const {tiles,nx,land}=b,dist=new Float64Array(tiles.length).fill(Infinity);
  const prev=new Map(),pending=new Set([start]);
  dist[start]=0;
  while(pending.size){
    let i;
    for(const k of pending)if(i===undefined||dist[k]<dist[i])i=k;
    pending.delete(i);
    if(i===end){
      const path=[end];
      while(path.at(-1)!==start)path.push(prev.get(path.at(-1)));
      return {path:path.reverse(),cost:dist[end]};
    }
    for(const [d,j] of [i-nx,i+1,i+nx,i-1].entries()){
      const t=tiles[j];
      if(!land[j]||Math.abs(t.c-tiles[i].c)>1||t.zone||t.hydro.segments.length)continue;
      const edge=tiles[i].rim?.edges[d];
      if(!edge||edge.crest<4.4||edge.pass)continue;
      // La volta ha de ser transitable. Afavorim els trams de plana i
      // la xarxa existent. Comptem també el cost de remuntar una carena.
      const slope=Math.max(0,edge.crest-6.35)/5;
      const cost=dist[i]+(edge.road?.8:1)+slope+(land[j]===3?3:land[j]===2?.35:0);
      if(cost>=dist[j])continue;
      dist[j]=cost;prev.set(j,i);pending.add(j);
    }
  }
  return null;
}

export function replaceBridge(b,m,route){
  if(banks(b,m).length!==2)throw Error('Cal tenir les dues ribes dins del tauler.');
  b.roads=b.roads.filter(p=>!p.includes(m));
  if(!route)return;
  const used=new Set(b.roads.map(p=>p.join()));
  for(let i=1;i<route.path.length;i++){
    const pair=edgeKey(route.path[i-1],route.path[i]);
    if(!used.has(pair.join()))b.roads.push(pair);
  }
}

// Només durant la creació de Sorpresa. Les edicions i els taulers
// reoberts conserven sempre la decisió de l'usuari.
export function preferLand(b){
  let changed=false;
  for(const [m,t] of b.tiles.entries())if(t.seaway){
    if(coastSide(t)>=0){
      t.coastRoad=true;changed=true;
      continue;
    }
    const route=landRoute(b,m);
    if(route&&route.path.length<=7&&route.cost<=7){
      replaceBridge(b,m,route);changed=true;
    }
  }
  return changed;
}
