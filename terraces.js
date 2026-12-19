import {adjacent,solve} from './hydrology.js';
import {selectionBox} from './zones.js';

// Cada component de la selecció es converteix en un llac ordinari.
// Cap dada de l'assistent és necessària per reimprimir o editar el tauler.
export function lakeGroups(board,ids){
  const remaining=new Set(ids),groups=[];
  while(remaining.size){
    const first=remaining.values().next().value,group=[first];
    remaining.delete(first);
    for(const i of group)for(const j of remaining)if(adjacent(i,j,board.nx)){
      group.push(j);remaining.delete(j);
    }
    groups.push(group);
  }
  return groups;
}

export function terraces(board,ids){
  if(board.version<21||!board.modular)throw Error('Activa les peces modulars de la 0.21 per fer terrasses.');
  const groups=lakeGroups(board,ids);
  if(groups.length<2||groups.some(g=>g.length<2))
    throw Error('Marca dos grups o més de dues peces com a mínim. Deixa un tram de riu entre grups.');
  const base=structuredClone(board);
  base.zones.push(...groups.map(g=>({...selectionBox(base,g),kind:'lake'})));
  solve(base);

  // Seguim el desguàs únic de cada llac, també si la selecció comença
  // en un afluent i salta al curs principal després de la confluència.
  const next=new Map(),owner=new Map();
  for(const path of base.routes)for(let k=1;k<path.length;k++)next.set(path[k-1],path[k]);
  for(const group of groups)for(const i of group)owner.set(i,group);
  const links=new Map(),downstream=new Set();
  for(const group of groups){
    const outlet=group.find(i=>next.has(i)&&owner.get(next.get(i))!==group);
    const between=[];
    let j=next.get(outlet);
    while(j!==undefined&&!owner.has(j)){between.push(j);j=next.get(j)}
    if(j!==undefined){
      links.set(group,{target:owner.get(j),between});downstream.add(owner.get(j));
    }
  }
  const chain=[],channel=[];
  let group=groups.find(g=>!downstream.has(g));
  while(group&&!chain.includes(group)){
    chain.push(group);
    const link=links.get(group);
    if(link)channel.push(...link.between);
    group=link?.target;
  }
  if(group||chain.length!==groups.length)
    throw Error('Els estanys han de quedar l’un a continuació de l’altre al mateix curs.');
  const descends=b=>chain.every((g,i)=>!i||b.tiles[g[0]].lake.level<b.tiles[chain[i-1][0]].lake.level);
  const fall=(b,i)=>b.tiles[i].hydro.top-b.tiles[i].hydro.bottom;
  const eligible=channel.filter(i=>!base.tiles[i].zone&&['riu','cascada'].includes(base.tiles[i].kind));
  // Conservem els salts existents. No substituïm confluències ni estanys
  // individuals i comprovem el pendent després de quantificar les cotes.
  if(descends(base)&&eligible.some(i=>base.tiles[i].kind==='cascada'&&fall(base,i)>0))return base;
  for(const i of eligible.sort((a,b)=>fall(base,b)-fall(base,a))){
    const trial=structuredClone(base);
    trial.tiles[i].kind='cascada';solve(trial);
    if(descends(trial)&&fall(trial,i)>0)return trial;
  }
  if(descends(base))return base;
  throw Error('Falta desnivell entre estanys. Deixa més trams de riu entre els grups.');
}
