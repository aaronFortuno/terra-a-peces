import {adjacent,exitSides,ocean} from './hydrology.js';
import {edgeKey} from './places.js';

// Un únic graf de quatre veïns. Les vores només es travessen pels ports que
// també pot triar l'usuari. Les distàncies es mesuren en peces.
export function populate(board){
  const {nx,land,seed,side,scale}=board;
  const cells=land.map((_,i)=>i),dry=cells.filter(i=>land[i]);
  const near=cells.map(i=>[i-1,i+1,i-nx,i+nx].filter(j=>land[j]!==undefined&&adjacent(i,j,nx)));
  const distance=(i,j)=>Math.hypot(i%nx-j%nx,Math.floor(i/nx)-Math.floor(j/nx));
  const spacing=(i,set)=>Math.min(9,...Array.from(set,j=>distance(i,j)));
  // Desempat estable. Afegir un nucli no canvia les capçaleres.
  function variation(i){
    let h=Math.imul(seed+31*i,0x45d9f3b);
    h=Math.imul(h^(h>>>16),0x45d9f3b);
    return ((h^(h>>>16))>>>0)/4294967296;
  }
  // Camí de cost mínim fins a qualsevol de les destinacions. En aquests
  // taulers petits (240 nodes com a màxim) n'hi ha prou amb una cua simple.
  function paths(goals,cost){
    const dist=cells.map(()=>Infinity),next=cells.map(()=>-1),pending=new Set();
    for(const [i,d] of goals){dist[i]=d;pending.add(i)}
    while(pending.size){
      let j;
      for(const k of pending)if(j===undefined||dist[k]<dist[j])j=k;
      pending.delete(j);
      for(const i of near[j]){
        const d=dist[j]+cost(i,j);
        if(d<dist[i]){
          dist[i]=d;next[i]=j;pending.add(i);
        }
      }
    }
    return i=>{
      const path=[];
      if(Number.isFinite(dist[i]))for(let k=i;k!==-1;k=next[k])path.push(k);
      return {path,cost:dist[i]};
    };
  }
  const sea=ocean(board),water=new Set(),sources=[],mouths=[],joins=new Set();
  const border=new Set(dry.filter(i=>exitSides(board,i).length));
  const outlets=dry.filter(i=>land[i]===1&&border.has(i));
  const target=Math.max(1,Math.round(dry.length*side/2300));
  const compact=dry.length<24;
  const mains=[];
  function stream(branch){
    const goals=[];
    if(branch){
      for(const path of mains)for(const i of path.slice(1,-1))
        if(!joins.has(i)&&!near[i].some(j=>joins.has(j)))goals.push([i,0]);
    }else{
      for(const i of sea)if(!water.has(i)&&near[i].some(j=>land[j]))goals.push([i,0]);
      for(const i of outlets)if(!water.has(i))goals.push([i,sea.size?4:0]);
    }
    const route=paths(goals,(i,j)=>{
      if(!land[i]||water.has(i)||land[i]<land[j])return Infinity;
      return 1+.58*variation(i)+.9*(land[i]-land[j]>1)+.65*near[i].some(k=>water.has(k))+
        1.2*(border.has(i)&&border.has(j));
    });
    let best=-Infinity,choice;
    for(const i of dry){
      if(water.has(i)||spacing(i,sources)<2.5)continue;
      const {path,cost}=route(i),end=path.at(-1);
      if(path.length<(branch||compact?3:4)||path.length>(branch?7:13))continue;
      if(!branch&&spacing(end,mouths)<3)continue;
      if(branch&&path.slice(0,-2).some(k=>near[k].some(j=>water.has(j))))continue;
      const score=land[i]*2+Math.min(path.length,branch?4:7)*1.5-.56*cost+
        .42*spacing(i,sources)+variation(i)+(branch?0:.65*spacing(end,mouths));
      if(score>best){best=score;choice=path}
    }
    if(!choice)return false;
    const end=choice.at(-1);
    sources.push(choice[0]);
    if(branch)joins.add(end);
    else{
      mains.push(choice);mouths.push(end);
      if(land[end])board.exits[end]={side:exitSides(board,end)[0],mode:'valley'};
      else board.tiles[end].kind=variation(end)<.5?'delta':'estuari';
    }
    for(const i of choice)water.add(i);
    board.routes.push(choice);
    return true;
  }
  for(const branch of [false,true])for(let n=0;n<target;n++)if(!stream(branch))break;

  // Només travessem el riu perpendicularment sobre una peça recta.
  // Evitem cruïlles, capçaleres, ports fluvials i passos pels cims.
  const across=new Map();
  for(const path of board.routes)for(let k=1;k+1<path.length;k++){
    const i=path[k];
    if(!joins.has(i)&&path[k-1]+path[k+1]===2*i)
      across.set(i,Math.abs(i-path[k-1])===nx?1:nx);
  }
  const roadCost=(i,j)=>{
    if(!land[i]||land[i]===3)return Infinity;
    const d=Math.abs(i-j);
    for(const k of [i,j])if(water.has(k)&&across.get(k)!==d)return Infinity;
    return 1+.25*variation(i)+.9*(land[i]===2)+1.2*Math.abs(land[i]-land[j])+.8*water.has(i)+
      .95*(border.has(i)&&border.has(j));
  };
  const sites=dry.filter(i=>land[i]===1&&!water.has(i));
  const chosen=[],network=new Set();
  const count=Math.max(2,Math.round(dry.length*side/({local:1100,regional:940,continental:820})[scale]));
  const merit=i=>near[i].filter(j=>land[j]===1).length*.42+
    .95*near[i].some(j=>water.has(j))+.56*near[i].some(j=>sea.has(j))+variation(i);
  const town=i=>{
    const rank=chosen.length;
    board.towns[i]=rank===0&&scale==='continental'&&sites.length>=40?'metro':
      rank%3===0&&sites.length>=14?'city':'village';
    chosen.push(i);network.add(i);
  };
  // Fem créixer la xarxa des de la via més propera. Les illes separades
  // poden tenir una altra xarxa, sense construir carreteres sobre el mar.
  while(chosen.length<count){
    const route=paths(Array.from(network).filter(i=>!water.has(i)).map(i=>[i,0]),roadCost);
    let best=-Infinity,choice;
    for(const i of sites){
      if(spacing(i,chosen)<(compact?1.4:2.5)||network.has(i))continue;
      const {path,cost}=route(i);
      if(!path.length&&chosen.length+1>=count)continue;
      const score=merit(i)+.68*spacing(i,chosen)-(path.length ? .19*cost : 7);
      if(score>best){best=score;choice={i,path}}
    }
    if(!choice){
      // En un tauler petit pot quedar només una parella de pobles veïns.
      if(chosen.length===1){
        const nearby=sites.filter(i=>i!==chosen[0]&&route(i).path.length);
        const i=nearby.sort((a,b)=>route(b).path.length-route(a).path.length)[0];
        if(i!==undefined)choice={i,path:route(i).path};
      }
      if(!choice)break;
    }
    const {i,path}=choice;
    town(i);
    for(let k=1;k<path.length;k++){
      board.roads.push(edgeKey(path[k-1],path[k]));network.add(path[k]);
    }
  }
}
