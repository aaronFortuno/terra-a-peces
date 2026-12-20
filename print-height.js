import {skin} from './cover.js';
import {typesFor} from './filaments.js';
import {partition} from './layers.js';

// Intervals continus en mm, sense emplenar els buits entre illes del mateix color.
// El visor aprofita els polígons que ja ha separat per al 3MF.
function add(a,lo,hi){
  let i=0;
  while(i<a.length&&a[i+1]<lo)i+=2;
  if(i===a.length){a.push(lo,hi);return}
  if(a[i]>hi){a.splice(i,0,lo,hi);return}
  a[i]=Math.min(a[i],lo);a[i+1]=Math.max(a[i+1],hi);
  while(i+2<a.length&&a[i+2]<=a[i+1]){
    a[i+1]=Math.max(a[i+1],a[i+3]);a.splice(i+2,2);
  }
}
export function bandCollector(g,lower=0){
  const bands=Array.from({length:9},()=>[]);
  const z=i=>g.positions[3*i+2]+lower;
  let core=0;
  for(let i=0;i<g.labels.length;i++)core=Math.max(core,z(i)-skin);
  for(const [type,patch] of [[5,g.deck],[g.vault?.core?8:3,g.vault]]){
    if(!patch)continue;
    const n=g.labels.length;
    const at=i=>i<n?z(i):patch.vertices[3*(i-n)+2];
    for(let i=0;i<patch.faces.length;i+=3){
      const a=at(patch.faces[i]),b=at(patch.faces[i+1]),c=at(patch.faces[i+2]);
      if(type===8)core=Math.max(core,a,b,c);
      else add(bands[type],Math.min(a,b,c),Math.max(a,b,c));
    }
  }
  bands[8].push(0,core);
  function polygon(type,points,xyz){
    let lo=Infinity,hi=-Infinity;
    for(const i of points){
      const h=xyz[3*i+2]+lower;
      lo=Math.min(lo,h);hi=Math.max(hi,h);
    }
    add(bands[type],lo-skin,hi);
  }
  return {bands,polygon};
}

export function heightBands(g,lower=0){
  const {bands,polygon}=bandCollector(g,lower),xyz=Array.from(g.positions);
  partition(g,typesFor(g).subarray(0,g.labels.length),xyz,(type,points)=>polygon(type,points,xyz));
  return bands;
}

export const standardLayers={height:.2,first:.2};
export function layerSpec(height=.2,first=.2){
  if(![height,first].every(x=>Number.isFinite(x)&&x>=.04&&x<=.4))throw Error('Alçada de capa invàlida');
  return {height,first};
}

// Pla de tall al centre de cada capa. L'interval és tancat a baix i obert a dalt.
// El bit 8 és el nucli, que no sempre té el color de la terra.
const cache=new WeakMap();
export function layerTypes(bands,spec=standardLayers){
  const {height,first}=spec;
  const hit=cache.get(bands);
  if(hit&&hit.height===height&&hit.first===first)return hit.layers;
  layerSpec(height,first);
  const index=z=>1+Math.max(0,Math.ceil((z-first)/height-.5-1e-5));
  const layers=new Uint16Array(Math.max(1,...bands.map(a=>a.length?index(a.at(-1)):0)));
  bands.forEach((a,k)=>{
    for(let i=0;i<a.length;i+=2){
      const lo=a[i],hi=a[i+1];
      if(lo<=first/2+1e-6&&hi>first/2+1e-6)layers[0]|=1<<k;
      for(let j=index(lo);j<index(hi);j++)layers[j]|=1<<k;
    }
  });
  cache.set(bands,{height,first,layers});
  return layers;
}

export function maskFor(sets,profile,spec){
  const slots=[...profile.assignments,profile.base??profile.assignments[0]];
  const rows=sets.map(b=>layerTypes(b,spec));
  const masks=new Uint16Array(Math.max(...rows.map(r=>r.length)));
  for(const row of rows)for(let i=0;i<row.length;i++){
    let bits=row[i];
    while(bits){
      const k=31-Math.clz32(bits&-bits);
      masks[i]|=1<<slots[k];bits&=bits-1;
    }
  }
  return masks;
}
export function combine(a,b){
  const masks=new Uint16Array(Math.max(a.length,b.length));
  for(let i=0;i<masks.length;i++)masks[i]=a[i]|b[i];
  return masks;
}
const size=n=>{let k=0;while(n){k++;n&=n-1}return k};
export const slotsOf=m=>Array.from({length:8},(_,k)=>k).filter(k=>m&(1<<k));

// Cada filament virtual ha de poder conservar la mateixa ranura durant tota
// la impressió. No n'hi ha prou a comprovar el màxim simultani.
export function analyse(masks,capacity,spec=standardLayers){
  let used=0,peak=0,peakLayer=0;
  const runs=[],problems=[],windows=Array.from({length:8},()=>[]);
  for(let i=0;i<masks.length;i++){
    const m=masks[i];used|=m;
    const n=size(m);
    if(n>peak){peak=n;peakLayer=i+1}
    if(n>capacity){
      if(problems.at(-1)?.end===i)problems.at(-1).end++;
      else problems.push({start:i+1,end:i+1});
    }
    if(m!==masks[i-1]){
      const ids=slotsOf(m);
      runs.push({mask:m,layer:i+1,ids});
      for(const id of ids)if(!(masks[i-1]&(1<<id)))windows[id].push([i+1,i+1]);
    }
    for(const id of runs.at(-1).ids)windows[id].at(-1)[1]=i+1;
  }
  const total=size(used),info={...spec,capacity,total,peak,peakLayer,problems,windows,changes:[],initial:[]};
  if(peak>capacity)return {...info,status:'overlap'};
  if(total<=capacity)return {...info,status:'auto'};
  const clashes=Array(8).fill(0);
  for(const {mask,ids} of runs)for(const id of ids)clashes[id]|=mask;
  const order=slotsOf(used).sort((a,b)=>size(clashes[b])-size(clashes[a]));
  const groups=Array(capacity).fill(0),mapping=Array(8).fill(-1);
  let best;
  function search(i,count){
    if(count+total-i<capacity)return;
    if(i===total){
      const current=[],initial=[],changes=[],last=[];
      for(const [j,{layer,ids}] of runs.entries())for(const id of ids){
        const slot=mapping[id],from=current[slot];
        if(from===undefined)initial[slot]=id;
        else if(from!==id){
          // Si hi ha marge, deixem capes lliures a banda i banda del canvi.
          const before=Math.ceil((last[slot]+1+layer)/2);
          changes.push({layer:before,z:+(spec.first+(before-2)*spec.height).toFixed(4),slot,from,to:id,gap:layer-last[slot]-1});
        }
        current[slot]=id;
        last[slot]=(runs[j+1]?.layer??masks.length+1)-1;
      }
      const slack=changes.reduce((n,c)=>Math.min(n,c.gap),Infinity);
      if(!best||changes.length<best.changes.length||changes.length===best.changes.length&&slack>best.slack)
        best={changes:changes.sort((a,b)=>a.layer-b.layer),initial,slack};
      return;
    }
    const id=order[i];
    for(let s=0;s<Math.min(capacity,count+1);s++){
      if(groups[s]&clashes[id])continue;
      groups[s]|=1<<id;mapping[id]=s;
      search(i+1,Math.max(count,s+1));
      groups[s]^=1<<id;
    }
  }
  search(0,0);
  return best?{...info,...best,status:'swap'}:{...info,status:'mapping'};
}

export const incompatible=r=>r.status==='overlap'||r.status==='mapping';

// Primera secció del laminador que ja cau al sostre del gravat de 0,4 mm.
// La pell de color acaba al límit real de la capa, fins i tot si la primera
// té un gruix diferent. El filament ha de ser present a la mateixa placa.
export function inkOptions(colors,base,used,spec=standardLayers){
  const {height,first}=spec;
  const layer=2+Math.max(0,Math.ceil((.4-first)/height-.5-1e-5));
  const top=+(first+(layer-1)*height).toFixed(5);
  const luminance=hex=>[.2126,.7152,.0722].reduce((v,w,i)=>{
    const c=parseInt(hex.slice(1+2*i,3+2*i),16)/255;
    return v+w*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  },.05);
  const value=luminance(colors[base]);
  return slotsOf(used).filter(id=>id!==base&&colors[id].toLowerCase()!==colors[base].toLowerCase())
    .map(id=>({id,layer,top,contrast:Math.abs(Math.log(luminance(colors[id])/value))}))
    .sort((a,b)=>b.contrast-a.contrast);
}
export const hasInk=t=>t.engrave&&t.foot?.endsWith('C');
export function inkReport(masks,colors,base,capacity,spec,enabled){
  const report=analyse(masks,capacity,spec);
  if(!enabled||capacity<2||incompatible(report))return report;
  for(const ink of inkOptions(colors,base,masks.reduce((a,b)=>a|b,0),spec)){
    const trial=masks.slice();
    trial[ink.layer-1]|=1<<ink.id;
    const next=analyse(trial,capacity,spec);
    if(!incompatible(next)&&next.changes.length<=report.changes.length)
      return {...next,ink};
  }
  return report;
}
export const inkLabel=r=>r.ink?'Fons del gravat · F'+(r.ink.id+1)+' · capa '+r.ink.layer:'';

// Fins a la seva cota màxima el nucli més alt ja necessita un filament
// a cada capa. Usar-lo per als altres nuclis no afegeix cap canvi.
// El bit 8 manté oberta aquesta decisió fins a conèixer tota la placa.
export function freeBase(bands,profile,spec){
  return maskFor(bands,{assignments:profile.assignments,base:8},spec);
}
export function withBase(raw,base){
  return raw.map(m=>(m&255)|(m&256?1<<base:0));
}
const bits=Array.from({length:256},(_,m)=>size(m));
export function bestBase(raw,available,capacity,spec,preferred){
  // Primer descartem per recompte. Només cal explorar les assignacions
  // fixes de ranures quan hi ha més filaments que ranures.
  let best;
  for(let base=0;base<8;base++){
    if(!(available&(1<<base)))continue;
    let peak=0,transitions=0,excess=0;
    for(const m of raw){
      const n=bits[(m&255)|(m&256?1<<base:0)];
      peak=Math.max(peak,n);
      excess+=Math.max(0,n-capacity);
      transitions+=Math.max(0,n-1);
    }
    if(peak>capacity&&best?.ok)continue;
    const r=peak<=capacity&&bits[available]>capacity?analyse(withBase(raw,base),capacity,spec):null;
    const ok=peak<=capacity&&r?.status!=='mapping';
    const changes=r?.changes.length??0;
    const cost=ok?[0,changes,transitions,-Math.min(50,r?.slack??50)]:
      [1,Math.max(0,peak-capacity),excess,transitions];
    if(!best||better(cost,best.cost)||base===preferred&&!better(best.cost,cost))
      best={base,ok,changes,transitions,cost,peak,excess,slack:r?.slack??50};
  }
  return best;
}
export function better(a,b){
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]<b[i];
  return false;
}
export function planBase(bands,profile,capacity,spec,auto){
  const raw=freeBase(bands,profile,spec);
  let base=profile.base??profile.assignments[0];
  const available=raw.reduce((v,m)=>v|(m&255),0);
  if(auto&&available)base=bestBase(raw,available,capacity,spec,base).base;
  const masks=withBase(raw,base);
  return {base,masks,report:analyse(masks,capacity,spec)};
}

export function windowText(r){
  return r.windows.map((w,k)=>w.length?'F'+(k+1)+' · '+w.map(([a,b])=>a===b?a:a+'–'+b).join(', '):'').filter(Boolean).join('\n');
}
export function layerSummary(r){
  const range=({start,end})=>start===end?start:start+'–'+end;
  if(r.status==='overlap')return r.peak+' colors en una capa (màxim '+r.capacity+'). Revisa '+(r.problems.length===1&&r.problems[0].start===r.problems[0].end?'la capa ':'les capes ')+r.problems.map(range).join(', ')+'.';
  if(r.status==='mapping')return 'Fins a '+r.peak+' colors per capa, però no hi ha una assignació fixa a '+r.capacity+' ranures.';
  if(r.status==='swap')return r.total+' colors · màxim '+r.peak+' per capa · '+r.changes.length+(r.changes.length===1?' canvi manual.':' canvis manuals.');
  return 'Màxim '+r.peak+' per capa · sense canvis manuals.';
}
export function instructions(r){
  if(r.status!=='swap')return '';
  const row=r.initial.map((f,s)=>'R'+(s+1)+' = F'+(f+1)).join(' · ');
  return 'Inici · '+row+'\n'+r.changes.map(c=>'Abans de la capa '+c.layer+' ('+c.z.toLocaleString('ca')+' mm) · R'+(c.slot+1)+' · F'+(c.from+1)+' → F'+(c.to+1)+(c.gap<2?' · Poc marge, revisa la pausa.':'')).join('\n');
}
export function guidance(r){
  return [layerSummary(r),inkLabel(r),instructions(r),'Estimació amb capes de '+r.height.toLocaleString('ca')+' mm i primera de '+r.first.toLocaleString('ca')+' mm. Comprova el laminat. El 3MF no programa pauses.'].filter(Boolean).join('\n');
}
