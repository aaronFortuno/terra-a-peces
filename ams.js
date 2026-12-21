import {sea} from './land.js';
import {typesFor,categories,protectedTypes,keepSand} from './filaments.js';
import {regions,geometry} from './mesh.js';
import {perPlate,sideOf} from './sizes.js';
import {heightBands,inkReport,hasInk,freeBase,bestBase,combine,incompatible} from './print-height.js';
import {packPlates} from './pack-plates.js';

export const defaultCapacity=4,maxCapacity=16;
export const validCapacity=n=>Number.isInteger(n)&&n>=1&&n<=maxCapacity;

export function coverage(g,lower=0){
  const count=Array(8).fill(0);
  const types=typesFor(g);
  for(const type of types)count[type]++;
  // La sorra comparteix color amb la terra. Distingim la franja seca
  // que toca el mar de les bases, els marges dels rius i els llacs.
  const stride=g.nx+1;
  let beach=false;
  if(count[0]&&count[1])for(let i=0;i<stride*(g.ny+1);i++){
    if(!g.water[i]||Math.abs(g.positions[3*i+2]+lower-sea)>.001)continue;
    if((i%stride&&types[i-1]===0)||(i%stride<g.nx&&types[i+1]===0)||
       (i>=stride&&types[i-stride]===0)||(i<stride*g.ny&&types[i+stride]===0)){
      beach=true;break;
    }
  }
  return {count,beach};
}

// Una base de roca, aigua o prat pot estalviar un canvi de filament.
// Les categories protegides només reserven bobina quan hi són presents.
export function choosePalette(count,profile,protect=profile.protect??[1,5,7],sand=false,preserve=false,limit=defaultCapacity){
  const {colors,assignments}=profile;
  const slots=assignments.map(s=>colors.findIndex(c=>c.toUpperCase()===colors[s].toUpperCase()));
  const weights=[.7,1,1,1,1.3,1.45,1.8,1];
  const score=new Map();
  count.forEach((amount,i)=>{
    if(!amount)return;
    const k=slots[i],bonus=protect.includes(i)?1e9:0;
    score.set(k,(score.get(k)??0)+amount*weights[i]+bonus);
  });
  // Prioritat local després de les preferències explícites. Una platja
  // estreta té el mateix dret a conservar el color que una de llarga.
  if(sand&&count[0]){
    score.set(slots[0],score.get(slots[0])+1e8);
    // Amb dos verds diferents, perdre la roca pot allargar visualment
    // la sorra fins al cim. Afavorim el gris si el penya-segat té entitat.
    if(count[2]&&count[3]&&count[4]&&slots[2]!==slots[4])
      score.set(slots[3],score.get(slots[3])+count[3]);
  }
  const selected=[...score.keys()].sort((a,b)=>score.get(b)-score.get(a)||a-b).slice(0,preserve?colors.length:limit);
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

// Una paleta nova pot obrir una placa gairebé buida. Redistribuïm peces
// de colors compatibles només quan això permet estalviar tota una placa.
// Cap peça no canvia de color i cap lot no necessita un filament nou.
function compactPlates(lots,capacity){
  for(const source of lots){
    const spare=source.items.length%capacity;
    if(!spare)continue;
    const free=new Map(lots.filter(l=>l!==source&&l.items.length%capacity)
      .map(l=>[l,capacity-l.items.length%capacity]));
    const movable=source.items.map(item=>({
      item,destinations:[...free.keys()].filter(l=>item.selected.every(s=>l.slots.has(s)))
    })).filter(m=>m.destinations.length).sort((a,b)=>a.destinations.length-b.destinations.length);
    const moves=new Map();
    for(const {item,destinations} of movable){
      const target=destinations.find(l=>free.get(l)>0);
      if(!target)continue;
      moves.set(item,target);
      free.set(target,free.get(target)-1);
      if(moves.size===spare)break;
    }
    if(moves.size!==spare)continue;
    source.items=source.items.filter(item=>!moves.has(item));
    for(const [item,target] of moves)target.items.push(item);
  }
  return lots.filter(l=>l.items.length);
}

// Els grups compatibles comparteixen un projecte amb les ranures locals de la impressora.
// El visor i el 3MF fan servir el mateix recompte sobre peces individuals.
export function planAMS(board,cols,rows,groove,profile,counts,slotsAvailable=defaultCapacity,spec){
  if(!validCapacity(slotsAvailable))throw Error('Capacitat de la impressora invàlida');
  const limit=perPlate(board),side=sideOf(board);
  if(cols>limit||rows>limit)throw Error('El bloc no cap en una placa de 256 mm.');
  // Aïllem les combinacions que superen la capacitat. Les altres peces
  // sempre es poden imprimir sense canviar les bobines a mitja placa.
  const preserve=profile.preserve??(board.version>=32);
  const byLayer=spec&&preserve&&cols===1&&rows===1;
  const priorities=protectedTypes(board,profile).slice(0,slotsAvailable);
  const items=regions(board,cols,rows,groove).map(area=>{
    const total=Array(8).fill(0);
    let bands;
    let beach=false;
    for(const t of area.tiles){
      const cached=counts?.[t.r*board.nx+t.c];
      const g=(!cached||byLayer&&!cached.bands)?geometry(t):null;
      const samples=cached??coverage(g);
      if(byLayer)bands=samples.bands??heightBands(g);
      beach||=samples.beach;
      samples.count.forEach((c,i)=>total[i]+=c);
    }
    const label=t=>String.fromCharCode(65+t.c)+(t.r+1);
    const name=label(area.tiles[0])+(area.tiles.length>1?'-'+label(area.tiles.at(-1)):'');
    const item={area,name,beach,...choosePalette(total,profile,priorities,beach&&keepSand(board,profile),preserve,slotsAvailable)};
    if(byLayer){
      item.raw=freeBase([bands],item,spec);
      if(spec.repair&&item.required>slotsAvailable){
        const colors=item.selected.reduce((v,s)=>v|1<<s,0);
        if(!bestBase(item.raw,colors,slotsAvailable,spec,item.base).ok){
          Object.assign(item,choosePalette(total,profile,priorities,beach&&keepSand(board,profile),false,slotsAvailable));
          item.raw=freeBase([bands],item,spec);
        }
      }
    }
    return item;
  });
  let lots=[];
  const tileColors=[];
  for(const item of items)for(const t of item.area.tiles)tileColors[t.r*board.nx+t.c]=item;
  if(!byLayer)for(const item of items.sort((a,b)=>b.selected.length-a.selected.length)){
    const fits=lots.filter(l=>l.slots.size<=slotsAvailable&&item.selected.length<=slotsAvailable
      ?new Set([...l.slots,...item.selected]).size<=slotsAvailable
      :l.slots.size===item.selected.length&&item.selected.every(s=>l.slots.has(s)));
    const rank=l=>item.selected.filter(s=>l.slots.has(s)).length;
    let lot=fits.sort((a,b)=>rank(b)-rank(a))[0];
    if(!lot){lot={slots:new Set(),items:[]};lots.push(lot)}
    item.selected.forEach(s=>lot.slots.add(s));lot.items.push(item);
  }
  const across=Math.floor(limit/cols),down=Math.floor(limit/rows),capacity=across*down;
  if(byLayer)lots=packPlates(items,capacity,slotsAvailable,spec);
  else if(keepSand(board,profile))lots=lots.filter(l=>l.slots.size>slotsAvailable)
    .concat(compactPlates(lots.filter(l=>l.slots.size<=slotsAvailable),capacity));
  let previous=[];
  for(const lot of lots){
    // Als lots sense pauses, conserva els números F compartits sempre que
    // càpiguen. Compacta només els buits, sense crear filaments fantasma.
    const available=[...lot.slots].sort((a,b)=>a-b);
    if(available.length>slotsAvailable)previous=[];
    const slots=available.map((_,i)=>lot.slots.has(previous[i])?previous[i]:null);
    const free=available.filter(s=>!slots.includes(s));
    for(let i=0;i<slots.length;i++)if(slots[i]===null)slots[i]=free.shift();
    previous=slots.length<=slotsAvailable?slots:[];
    lot.order=slots;
    lot.colors=slots.map(s=>profile.colors[s]);
    lot.names=slots.map(s=>categories.filter((_,k)=>profile.assignments[k]===s).join(', '));
    lot.plates=[];
    if(byLayer)lot.reports=[];
    for(let i=0;i<lot.items.length;i+=capacity)lot.plates.push(lot.items.slice(i,i+capacity));
    const grid=Math.ceil(Math.sqrt(lot.plates.length));
    lot.plates.forEach((blocks,p)=>{
      if(byLayer){
        const masks=blocks.map(b=>b.masks).reduce(combine);
        const local=masks.map(m=>slots.reduce((v,s,k)=>v|(((m>>s)&1)<<k),0));
        lot.reports.push(inkReport(local,lot.colors,slots.indexOf(blocks[0].base),slotsAvailable,spec,hasInk(blocks[0].area.tiles[0])));
      }
      const w=Math.min(across,blocks.length)*(side*cols+4)-4,h=Math.ceil(blocks.length/across)*(side*rows+4)-4;
      const bottom=byLayer&&slots.length>1&&h+38<=256?Math.min((256-h)/2,256-h-33):(256-h)/2;
      blocks.forEach((block,i)=>{
        block.x=p%grid*307.2+(256-w)/2+(i%across)*(side*cols+4);
        block.y=-Math.floor(p/grid)*307.2+bottom+h-Math.floor(i/across)*(side*rows+4)-block.area.rows*side;
        block.local=block.assignments.map(s=>slots.indexOf(s));
        block.localBase=slots.indexOf(block.base);
      });
    });
  }
  return {lots,tileColors,preserve,slotsAvailable,priorities,conflicts:items.filter(i=>i.report?incompatible(i.report):i.required>slotsAvailable),plates:lots.reduce((s,l)=>s+l.plates.length,0)};
}
