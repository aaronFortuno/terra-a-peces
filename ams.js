import {typesFor,categories,protectedTypes} from './filaments.js';
import {regions,geometry} from './mesh.js';
import {perPlate,sideOf} from './sizes.js';

export function coverage(g){
  const count=Array(8).fill(0);
  for(const type of typesFor(g))count[type]++;
  return count;
}

// Una base de roca, aigua o prat pot estalviar un canvi de filament.
// Les categories protegides només reserven bobina quan hi són presents.
export function choosePalette(count,profile,protect=profile.protect??[1,5,7]){
  const {colors,assignments}=profile;
  const slots=assignments.map(s=>colors.findIndex(c=>c.toUpperCase()===colors[s].toUpperCase()));
  const weights=[.7,1,1,1,1.3,1.45,1.8,1];
  const score=new Map();
  count.forEach((amount,i)=>{
    if(!amount)return;
    const k=slots[i],bonus=protect.includes(i)?1e9:0;
    score.set(k,(score.get(k)??0)+amount*weights[i]+bonus);
  });
  const selected=[...score.keys()].sort((a,b)=>score.get(b)-score.get(a)||a-b).slice(0,4);
  const closest=[[3,2,4,6,5],[1],[4,0,3],[0,2,4],[2,3,0],[7,0,6,3],[0,5,3],[7]];
  const dominant=count.map((_,i)=>i).filter(i=>selected.includes(slots[i])).sort((a,b)=>count[b]-count[a])[0];
  const mapped=slots.map((slot,i)=>{
    if(selected.includes(slot))return slot;
    const match=closest[i].map(j=>slots[j]).find(s=>selected.includes(s));
    return match??slots[dominant];
  });
  const merged=slots.flatMap((s,i)=>count[i]&&mapped[i]!==s?[i]:[]);
  return {selected,assignments:mapped,merged,required:score.size,base:count[0]&&selected.includes(slots[0])?slots[0]:slots[dominant]};
}

// Els grups compatibles comparteixen un projecte amb ranures locals 1–4.
// El visor i el 3MF fan servir el mateix recompte sobre peces individuals.
export function planAMS(board,cols,rows,groove,profile,counts){
  const limit=perPlate(board),side=sideOf(board);
  if(cols>limit||rows>limit)throw Error('El bloc no cap en una placa de 256 mm.');
  const items=regions(board,cols,rows,groove).map(area=>{
    const total=Array(8).fill(0);
    for(const t of area.tiles){
      const samples=counts?.[t.r*board.nx+t.c]??coverage(geometry(t));
      samples.forEach((c,i)=>total[i]+=c);
    }
    const label=t=>String.fromCharCode(65+t.c)+(t.r+1);
    const name=label(area.tiles[0])+(area.tiles.length>1?'-'+label(area.tiles.at(-1)):'');
    return {area,name,...choosePalette(total,profile,protectedTypes(board,profile))};
  });
  const lots=[],tileColors=[];
  for(const item of items.sort((a,b)=>b.selected.length-a.selected.length)){
    const fits=lots.filter(l=>new Set([...l.slots,...item.selected]).size<=4);
    const rank=l=>item.selected.filter(s=>l.slots.has(s)).length;
    let lot=fits.sort((a,b)=>rank(b)-rank(a))[0];
    if(!lot){lot={slots:new Set(),items:[]};lots.push(lot)}
    item.selected.forEach(s=>lot.slots.add(s));lot.items.push(item);
    for(const t of item.area.tiles)tileColors[t.r*board.nx+t.c]=item;
  }
  const across=Math.floor(limit/cols),down=Math.floor(limit/rows),capacity=across*down;
  for(const lot of lots){
    const slots=[...lot.slots].sort((a,b)=>a-b);
    lot.colors=slots.map(s=>profile.colors[s]);
    lot.names=slots.map(s=>categories.filter((_,k)=>profile.assignments[k]===s).join(', '));
    lot.plates=[];
    for(let i=0;i<lot.items.length;i+=capacity)lot.plates.push(lot.items.slice(i,i+capacity));
    const grid=Math.ceil(Math.sqrt(lot.plates.length));
    lot.plates.forEach((blocks,p)=>{
      const w=Math.min(across,blocks.length)*(side*cols+4)-4,h=Math.ceil(blocks.length/across)*(side*rows+4)-4;
      blocks.forEach((block,i)=>{
        block.x=p%grid*307.2+(256-w)/2+(i%across)*(side*cols+4);
        block.y=-Math.floor(p/grid)*307.2+(256+h)/2-Math.floor(i/across)*(side*rows+4)-block.area.rows*side;
        block.local=block.assignments.map(s=>slots.indexOf(s));
        block.localBase=slots.indexOf(block.base);
      });
    });
  }
  return {lots,tileColors,conflicts:items.filter(i=>i.merged.length),plates:lots.reduce((s,l)=>s+l.plates.length,0)};
}
