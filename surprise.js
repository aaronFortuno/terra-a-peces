import {noise} from './water.js';
import {ocean} from './ocean.js';
import {fjordPlan} from './inlets.js';

// La xarxa i les formes regionals tenen prioritat. Les zones seques són
// pinzellades de plana ordinàries, editables i sense encaixos nous.
export function placeDeserts({nx,ny,tiles,land,seed,summits}){
  // Una plana també pot ser humida. La llavor conserva el clima a les tres escales.
  if(noise((seed%65521)*.61,3.8)<.1)return 0;
  const free=new Set(),adj=[],dry=[];
  for(const [i,t] of tiles.entries()){
    const h=t.hydro;
    if(land[i]!==1||summits[i]||t.zone||t.town||t.links.length||
       h.near.includes(0)||h.segments.length||h.mouth||h.fan||h.pool)continue;
    free.add(i);
    const {c,r}=t;
    adj[i]=[i-nx,i+nx,...(c?[i-1]:[]),...(c+1<nx?[i+1]:[])];
    dry[i]=noise(c*.32+seed%421,r*.32+seed%307)-.09*h.near.filter(z=>z>1).length;
  }
  const regions=[];
  for(const first of free){
    const cells=[first];
    free.delete(first);
    for(const i of cells)for(const j of adj[i])if(free.delete(j))cells.push(j);
    if(cells.length>=4)regions.push(cells);
  }
  const budget=Math.max(1,Math.floor(nx*ny/180));
  const selected=regions.sort((a,b)=>b.length-a.length).slice(0,budget);
  for(const cells of selected){
    // Partim del nucli més compacte i creixem per costats, mai en diagonal.
    const score=i=>adj[i].filter(j=>adj[j]).length+dry[i];
    const start=cells.reduce((a,b)=>score(a)>=score(b)?a:b);
    const patch=new Set(),front=new Set([start]);
    const limit=Math.min(11,Math.max(4,Math.round(nx*ny/22)));
    const priority=i=>adj[i].filter(j=>patch.has(j)).length+.25*score(i)+dry[i];
    while(front.size&&patch.size<limit){
      const i=[...front].reduce((a,b)=>priority(a)>=priority(b)?a:b);
      front.delete(i);patch.add(i);
      for(const j of adj[i])if(adj[j]&&!patch.has(j))front.add(j);
    }
    // Dunes a la plana oberta, roca cap als contraforts.
    const order=[...patch].sort((a,b)=>dry[b]-dry[a]);
    order.forEach((i,k)=>{summits[i]=k<Math.round(order.length*.6)?'dunes':'desert'});
  }
  return selected.length;
}

// Els camps es mesuren en peces. En un format llarg hi caben més
// regions, en comptes d'estirar una sola serralada de punta a punta.
export function surprise({nx,ny,seed,side,scale}){
  let state=(seed^0x75a4c921)>>>0;
  const roll=()=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return state/4294967296;
  };
  const x0=roll()*320,y0=roll()*320,angle=roll()*Math.PI*2;
  const a=Math.cos(angle),b=Math.sin(angle);
  const reach=({local:7,regional:5.7,continental:4.5})[scale]*50/side;
  const coastal=roll(),inland=coastal<.2,sea=inland?0:.08+roll()*.34;
  const alpine=.055+roll()*.105,low=.43+roll()*.26;
  const cells=Array.from({length:nx*ny},(_,i)=>{
    const x=i%nx,y=Math.floor(i/nx);
    const u=x0+(x*a-y*b)/reach,v=y0+(y*a+x*b)/reach;
    const w=u+.29*noise(v*1.1,u*.9),h=v+.28*noise(u*1.1,v*1.3);
    const coast=noise(w*.71,h*.86)+.36*noise(h*1.6,w*1.75)+.11*noise(u*4,v*4);
    const belt=noise(w*.94,h*1.5)+.28*noise(h*2.7,w*1.35);
    const range=.52*coast+.78*belt+.22*(1-Math.abs(noise(u*2.5,v*2.8)));
    return {i,coast,range};
  });
  const land=Array(cells.length).fill(0);
  // El nivell del mar i les proporcions de plana i carena canvien amb
  // la llavor. Els màxims locals de la mateixa franja comparteixen cota.
  const dry=cells.sort((a,b)=>a.coast-b.coast).slice(Math.round(sea*cells.length));
  dry.sort((a,b)=>b.range-a.range);
  for(const [j,{i}] of dry.entries())
    land[i]=j<Math.round(dry.length*alpine)?3:j<dry.length*(1-low)?2:1;
  // Evitem que un massís aïllat salti directament del mar a l'alta muntanya.
  for(const {i} of dry){
    if(land[i]!==3)continue;
    const near=[i>=nx?i-nx:-1,i%nx?i-1:-1,i+nx,i%nx<nx-1?i+1:-1];
    if(near.some(k=>land[k]===0))land[i]=2;
    else for(const k of near)if(land[k]===1)land[k]=2;
  }
  return land;
}

// Busquem sobre el paisatge acabat. Cap regió no pot desplaçar una via,
// canviar el curs d'un riu ni substituir la seva desembocadura.
export function surpriseRegions(b,sampleTile){
  const {nx,ny,land,routes}=b;
  const occupied=new Set([...b.roads.flat(),...Object.keys(b.towns).map(Number)]);
  const rivers=new Set(routes.flat()),sea=ocean(b);
  const mouths=new Set(routes.flatMap(p=>!land[p.at(-1)]?p.slice(-2):[]));
  const entrances=new Map();
  function clearEntrance(i,side){
    // La peça de mar pot tenir un cap o illots davant de la boca.
    const key=i*4+side;
    if(!entrances.has(key)){
      const sample=sampleTile(b.tiles[i]);
      let clear=true;
      for(let j=0;j<=16&&clear;j++){
        const d=j/32;
        const [u,v]=[[.5,1-d],[d,.5],[.5,d],[1-d,.5]][side];
        clear=sample(u,v)[1];
      }
      entrances.set(key,clear);
    }
    return entrances.get(key);
  }
  const fjords=[],gorges=[];
  for(const [w,h] of [[4,3],[3,4],[3,3],[3,2],[2,3],[2,2]]){
    for(let y=0;y<=ny-h;y++)for(let x=0;x<=nx-w;x++){
      const box={x,y,w,h},ids=[];
      for(let r=y;r<y+h;r++)for(let c=x;c<x+w;c++)ids.push(r*nx+c);
      if(ids.some(i=>occupied.has(i)||mouths.has(i)))continue;
      const high=ids.filter(i=>land[i]>=2).length;
      if(high<2)continue;
      const wet=ids.filter(i=>rivers.has(i));
      const water=ids.filter(i=>!land[i]);
      if(!wet.length&&water.length&&w*h>=6){
        // Una sola cara oberta. Evitem tallar un estret, tancar una badia
        // o fer entrar el mar en una plana sense massís al darrere.
        if(high<(ids.length-water.length)*.6||!water.every(i=>sea.has(i)))continue;
        const open=ocean({...b,land:land.map((z,i)=>water.includes(i)?2:z)});
        if(open.size+water.length!==sea.size)continue;
        const plan=fjordPlan(b,box,open);
        if(!plan)continue;
        const {side,length,lane}=plan;
        const k=Math.floor(lane);
        const at=d=>(y+[d,k,h-1-d,k][side])*nx+x+[k,w-1-d,k,d][side];
        const edge=[y===0,x+w===nx,y+h===ny,x===0][side];
        if(edge||rivers.has(at(-1))||land[at(length-1)]<2||!clearEntrance(at(-1),side))continue;
        if(water.some(i=>[Math.floor(i/nx)-y,x+w-1-i%nx,y+h-1-Math.floor(i/nx),i%nx-x][side]!==0))continue;
        const score=length+high/ids.length*3+(plan.branch?2:0)+land[at(1)];
        fjords.push({score,box,ids});
      }else if(!water.length&&wet.length>=2&&high*2>=ids.length){
        // Un sol tram continu en terra ferma. Preferim un riu que ja
        // baixa entre dos vessants, lluny de les fonts i confluències.
        if(wet.some(i=>b.exits[i])||wet.every(i=>land[i]===1))continue;
        const path=routes.find(p=>{
          const start=p.findIndex(i=>wet.includes(i));
          return start>=0&&p.slice(start,start+wet.length).filter(i=>wet.includes(i)).length===wet.length;
        });
        if(!path||routes.some(p=>p!==path&&p.some(i=>wet.includes(i))))continue;
        const score=2*wet.length+3*high/ids.length-(wet.includes(path[0])?2:0)-.12*ids.length;
        gorges.push({score,box,ids});
      }
    }
  }
  // Reservem com a màxim un exemplar de cada tipus. Si els millors
  // candidats se solapen, busquem una parella compatible.
  const byScore=(a,b)=>b.score-a.score;
  fjords.sort(byScore);gorges.sort(byScore);
  const fjord=fjords.find(f=>gorges.some(g=>!g.ids.some(i=>f.ids.includes(i))))??fjords[0];
  const gorge=gorges.find(g=>!fjord||!g.ids.some(i=>fjord.ids.includes(i)));
  return [fjord&&{...fjord.box,kind:'fjord'},gorge&&{...gorge.box,kind:'gorge'}].filter(Boolean);
}
