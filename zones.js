import {sea} from './land.js';
import {fjordPlan} from './inlets.js';
import {ocean} from './ocean.js';
import {connections} from './modular.js';
import {joinLakes} from './lake.js';
import {noise,rock} from './water.js';

export const zoneTypes={pair:'Arxipèlag de 2 illes',trio:'Arxipèlag de 3 illes',plain:'Plana',range:'Serralada',fjord:'Fiord',gorge:'Congost fluvial',lake:'Llac de muntanya'};
export function bounds(b,a,c){
  const x=a%b.nx,y=Math.floor(a/b.nx),u=c%b.nx,v=Math.floor(c/b.nx);
  return {x:Math.min(x,u),y:Math.min(y,v),w:Math.abs(x-u)+1,h:Math.abs(y-v)+1};
}
export const contains=(s,t,nx)=>s.cells?s.cells.includes(t.r*nx+t.c):
  t.c>=s.x&&t.c<s.x+s.w&&t.r>=s.y&&t.r<s.y+s.h;
const sameBox=(a,b)=>a.x===b.x&&a.y===b.y&&a.w===b.w&&a.h===b.h;
const same=(a,b)=>sameBox(a,b)&&(!a.cells&&!b.cells||
  a.cells?.length===b.cells?.length&&a.cells.every(i=>b.cells.includes(i)));

export function selectionBox(b,indices){
  if(!indices.length)return null;
  const cells=[...indices].sort((a,b)=>a-b);
  const cols=cells.map(i=>i%b.nx),rows=cells.map(i=>Math.floor(i/b.nx));
  const x=Math.min(...cols),y=Math.min(...rows);
  return {x,y,w:Math.max(...cols)-x+1,h:Math.max(...rows)-y+1,cells};
}

function validateSelection(b,z){
  const ids=z.cells;
  if(b.version<20||z.kind!=='lake'||!Array.isArray(ids)||ids.length>b.tiles.length||
     ids.some(i=>!Number.isInteger(i)||i<0||i>=b.tiles.length)||new Set(ids).size!==ids.length)
    throw Error('Selecció de peces invàlida.');
  if(ids.length<2)throw Error('Tria almenys dues peces de muntanya.');
  if(!sameBox(z,selectionBox(b,ids)))throw Error('El contorn no correspon a les peces triades.');
  const seen=new Set([ids[0]]);
  for(const i of seen)for(const j of [i-b.nx,i+b.nx,i-1,i+1]){
    if(ids.includes(j)&&Math.abs(i%b.nx-j%b.nx)<=1)seen.add(j);
  }
  if(seen.size!==ids.length)throw Error('Connecta totes les peces del llac per un costat.');
}

// Una regió reserva només l'interior. El tauler original es conserva per
// reproduir el perímetre, recuperar la zona i reimprimir les peces veïnes.
export function syncZones(b){
  if(!Array.isArray(b.zones)||b.zones.length>b.tiles.length)throw Error('Regions invàlides.');
  const network=new Set([...b.roads.flat(),...Object.keys(b.towns).map(Number)]);
  const rivers=new Set(b.routes.flat());
  for(const t of b.tiles){delete t.zone;delete t.lake}
  for(const region of b.zones){
    const {x,y,w,h,kind}=region;
    if(![x,y,w,h].every(Number.isInteger)||x<0||y<0||w<1||h<1||x+w>b.nx||y+h>b.ny||
       typeof kind!=='string'||!Object.hasOwn(zoneTypes,kind))throw Error('Regió fora del tauler.');
    if((kind==='pair'||kind==='trio')&&Math.max(w,h)<2)throw Error('Per a un arxipèlag tria almenys dues peces contigües.');
    if(b.modular&&kind==='trio'&&w*h<3)throw Error('Tres illes modulars necessiten almenys tres peces.');
    if('cells' in region)validateSelection(b,region);
    const gorge=kind==='gorge',fjord=kind==='fjord';
    if((fjord||gorge)&&(!b.modular||b.version<35))
      throw Error('Activa les peces modulars i actualitza el relleu per crear aquesta regió.');
    let inlet;
    if(fjord){
      // La sortida ha d'arribar al mar sense travessar el rectangle.
      const land=b.land.map((h,i)=>contains(region,b.tiles[i],b.nx)?2:h);
      inlet=fjordPlan(b,region,ocean({...b,land}));
      if(!inlet)throw Error('Inclou una peça de mar obert a un extrem i allarga la selecció cap a terra almenys tres peces.');
    }
    if(gorge&&!b.routes.some(path=>path.some((i,k)=>k>0&&contains(region,b.tiles[i],b.nx)&&contains(region,b.tiles[path[k-1]],b.nx))))
      throw Error('Inclou almenys dues peces consecutives d’un mateix riu.');
    if(kind==='lake'){
      if(b.version<19||!b.modular)throw Error('Activa les peces modulars de la 0.19 per fer un llac.');
      if(!region.cells&&(w!==2||h!==2))throw Error('Tria dues cantonades oposades d’un rectangle de 2 × 2.');
    }
    for(const [i,t] of b.tiles.entries())if(contains(region,t,b.nx)){
      if(kind==='lake'&&(b.land[i]<2||network.has(i)))throw Error('Tria peces de muntanya sense vies ni poblacions.');
      if(gorge&&(!b.land[i]||['estanyol','embassament','capcalera'].includes(t.kind)))
        throw Error('Tria un tram de riu a terra, sense estanys ni desembocadures.');
      if(network.has(i)||kind!=='lake'&&!gorge&&rivers.has(i))throw Error('La selecció inclou un riu, una via o una població. Tria una zona lliure.');
      if(t.zone)throw Error('Hi ha una altra regió. Tria-la sencera per canviar-la.');
      t.zone=region.cells?region:{x,y,w,h,kind,...inlet};
    }
  }
}

export function convertZone(board,rect,kind,previous=rect){
  const next=structuredClone(board);
  if(['fjord','gorge'].includes(kind)&&next.version>=33&&next.version<35){
    next.version=35;
    for(const t of next.tiles)t.revision=35;
  }
  next.zones=next.zones.filter(z=>!same(z,previous));
  if(kind==='original'){
    if(next.zones.length===board.zones.length)throw Error('Tria una regió sencera per recuperar el terreny.');
  }else next.zones.push({...structuredClone(rect),kind});
  if(next.crop||next.version>=42){solve(next);return next}
  syncZones(next);
  joinLakes(next);
  if(next.modular)for(const t of next.tiles)t.rim=connections(t);
  return next;
}

const fade=q=>q<=0?0:q>=1?1:q*q*(3-2*q);
export function zoneHeight(t,x,y,base){
  const {x:left,y:top,w,h,kind}=t.zone;
  const u=x-left,v=y-top;
  const border=Math.min(u,w-u,v,h-v);
  if(border<.055)return base;
  const a=w>=h?u:v,b=w>=h?v:u,l=Math.max(w,h),s=Math.min(w,h);
  const seed=t.seed%173;
  const rough=rock(2*x+seed,2*y),q=noise(3*x,3*y+seed);
  const archipelago=kind==='pair'||kind==='trio';
  const rim=archipelago?Math.min(.35,s*.16):Math.min(.48,s*.3);
  const blend=fade((border-.055)/((rim-.055)*(.68+.21*Math.sin(6*x+4*y+seed)+.1*q)));
  let height;
  if(kind==='gorge'){
    const flank=15.5+5*rough+2.6*q+2*Math.cos(x*5-y*3);
    height=Math.max(base,flank);
  }else if(archipelago){
    const count=kind==='pair'?2:3;
    // Els compartiments no es toquen. La màscara radial deixa un canal
    // de mar continu entre les illes i la franja de transició exterior.
    const spacing=(l-2*rim)/count,i=Math.max(0,Math.min(count-1,Math.floor((a-rim)/spacing)));
    const half=spacing*.43,ac=rim+spacing*(i+.5);
    const offset=.145*Math.cos(seed*.32+i*3.71);
    const bc=s*.5+(s-2*rim)*offset;
    const dx=(a-ac)/half,dy=(b-bc)/Math.min((s-2*rim)*(.47-Math.abs(offset)),half*1.6);
    const angle=Math.atan2(dy,dx);
    const shape=.82+.13*Math.sin(angle*3+2*i+seed)+.08*Math.cos(5*angle-i)+.055*q;
    const r=Math.hypot(dx,dy)/shape;
    height=sea+fade((1-r)*1.75)*(2.2+(.5+.5*Math.cos(seed+i*4))*4+1.8*rough);
  }else if(kind==='plain')height=6.4+.55*rough+.22*q;
  else{
    const ridge=b/s-.5+.19*Math.sin(4*a/l+seed)+.11*q;
    height=7+Math.exp(-ridge*ridge*15)*(10+5*rough+2.6*Math.cos(10*a/l)+1.2*q);
  }
  return blend===1?height:base+(height-base)*blend;
}
import {solve} from './hydrology.js';
