import {worldTile} from './coordinates.js';
import {landscape,glacialExample,terraceExample,regionalExample} from './landscape.js';
import {solve} from './hydrology.js';
import {sizeError} from './sizes.js';

// Només majúscules. Evitem 0/O, 1/I/L, S/5, Z/2 i B/8.
import {alphabet,contextBoard} from './context-recipe.js';
export {alphabet};
const space=alphabet.length**5;
const canonical=(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):
  typeof v==='number'?Math.round(v*1e8)/1e8:v;

// La X addicional distingeix una referència d'inventari del codi
// generatiu. No intentem reconstruir una peça editada per aproximació.
function reference(tile){
  const t=worldTile(tile),recipe=signature({...t,engrave:false});
  let hash=2166136261;
  for(let i=0;i<recipe.length;i++)hash=Math.imul(hash^recipe.charCodeAt(i),16777619);
  const mod=n=>(n%24+24)%24;
  const address=(hash>>>0)%Math.floor(space/576)*576+mod(t.c)+24*mod(t.r);
  let value=address*730007%space,code='';
  for(let i=0;i<5;i++){
    code=alphabet[value%alphabet.length]+code;
    value=Math.floor(value/alphabet.length);
  }
  return 'X'+code;
}

// Diccionari immutable de la v47. Les posicions més freqüents tenen
// rangs curts. Les altres s'escriuen amb bases mixtes, sense perdre
// cap bit de la llavor original ni de les sis densitats.
const scales=['regional','local','continental'];
const styles=['mixed','mixed','island','peninsula','continent','mountains'];
const densities=['rivers','branches','towns','roads','paths','farms'];
const shortSizes=[[8,8,4096],[8,24,2048],[24,8,2048],[4,4,512],[6,6,512],[10,10,512],[12,12,512]];
const examples=[
  ()=>landscape('island',8,8,1,'mixed',47),
  ()=>landscape('basin',6,4,1,'mixed',47),
  ()=>glacialExample(47),()=>terraceExample(47),()=>regionalExample(47)
];
const radix=BigInt(alphabet.length);
// Els prefixos de cinc signes de la v1 ocupen els valors 0…10.801.471.
// En reservem un rang disjunt per a sèries sense variant explícita.
// 2048 × 4096 × 6 × 21 × 21 × 9 × 240 hi caben sense truncar cap camp.
const compactStart=11000000n*BigInt(space);
// Un codi antic de dotze signes mai comença per A. Reservem una part
// d'aquest interval per a Sorpresa amb densitats normals i qualsevol llavor.
// Fixem la taula de dimensions de la v47. Si el taller amplia els límits,
// no pot desplaçar les posicions dels codis ja impresos.
const shapes=[];
let addresses=0;
for(let nx=4;nx<=24;nx++)for(let ny=4;ny<=24;ny++)if(nx*ny<=240){
  shapes.push({nx,ny,start:addresses});
  addresses+=nx*ny;
}
const seriesStart=3000000000000000n,positions=BigInt(addresses*9);
function address(p,i){
  const shape=shapes.find(s=>s.nx===p.nx&&s.ny===p.ny);
  return BigInt(p.view*addresses+shape.start+i);
}
function unpackAddress(value){
  const offset=Number(value%positions),pos=offset%addresses;
  const {nx,ny,start}=shapes.find(s=>pos<s.start+s.nx*s.ny);
  return {nx,ny,i:pos-start,view:Math.floor(offset/addresses)};
}
export function codeColumns(code,compact){
  if(compact&&code.length===8)return 4;
  if(compact&&code.length===12)return 4;
  if(compact&&code.length===6)return 3;
  return 5;
}
export function displayCode(tile,code=pieceCode(tile)){
  if(code.length===6)return code;
  const width=codeColumns(code,tile.series?.codeVersion===2||!!tile.contextCode);
  const groups=[];
  for(let i=0;i<code.length;i+=width)groups.push(code.slice(i,i+width));
  return groups.join(' ');
}
function encode(value,min){
  let code='';
  do{code=alphabet[Number(value%radix)]+code;value/=radix}while(value);
  return code.padStart(min,alphabet[0]);
}
function params(tile){
  const {nx,ny,preset,style,network,density}=tile.series;
  const {seed,scale,side,details}=tile;
  const kind=style==='mixed'?Number(!network):styles.indexOf(style);
  const levels=densities.reduce((v,k)=>v*4+(density?.[k]??details[k]??2),0);
  return {nx,ny,preset,seed,kind,levels,view:3*scales.indexOf(scale)+(side-50)/10};
}
const normal=2730; // 222222 en base 4
function create({nx,ny,seed,kind,levels,view}){
  const density={};
  for(let j=densities.length-1;j>=0;j--){density[densities[j]]=levels%4;levels=Math.floor(levels/4)}
  return landscape('random',nx,ny,seed,styles[kind],47,scales[Math.floor(view/3)],50+view%3*10,kind===0,density);
}
function pack(p,i,variant,compact){
  let base=320;
  for(const [w,h,count] of shortSizes){
    if(!variant&&p.kind===0&&p.levels===normal&&p.nx===w&&p.ny===h&&p.seed<count)
      return encode(BigInt(base+(9*p.seed+p.view)*w*h+i),5);
    base+=w*h*count*9;
  }
  let v=BigInt(p.seed);
  for(const [n,k] of [[4096,p.levels],[6,p.kind],[21,p.nx-4],[21,p.ny-4],[9,p.view],[240,i],[16,variant]])
    v=v*BigInt(n)+BigInt(k);
  if(compact){
    if(!variant&&p.seed<2048)return encode(compactStart+v/16n,10);
    const at=address(p,i);
    if(!variant&&p.kind===0&&p.levels===normal)
      return encode(seriesStart+BigInt(p.seed)*positions+at,12);
    const settings=(BigInt(p.seed)*4096n+BigInt(p.levels))*6n+BigInt(p.kind);
    const dense=(settings*positions+at)*16n+BigInt(variant);
    if(dense<seriesStart)return encode(dense,12);
    // Grups complets de quatre o de cinc, incloses les llavors de 32 bits.
    return encode(v,v>=radix**11n&&v<radix**12n?12:15);
  }
  const text=encode(v,7);
  return text.length===10?alphabet[0]+text:text;
}
const signature=t=>{
  // El codi identifica el paisatge, independentment de l’acabat d’impressió.
  const {series,foot,...item}=worldTile(t);
  if(item.zone?.cells)item.zone={...item.zone,cells:undefined};
  // Quan el tauler creix, una sortida passa a ser un tram interior.
  // La geometria la fixen els segments i les cotes, no el menú de formes.
  if(item.hydro){
    const {forms,formerExit,...hydro}=item.hydro;
    if(item.kind==='sortida'||formerExit&&item.kind==='confluencia')item.kind='riu';
    item.hydro=hydro;
  }
  return JSON.stringify(item,canonical);
};
const cache=new Map();
function cached(key,make){
  if(!cache.has(key)){
    if(cache.size>=6)cache.delete(cache.keys().next().value);
    cache.set(key,make());
  }
  return cache.get(key);
}
function variantOf(b,i,variant){
  if(!variant)return b;
  const copy=structuredClone(b);
  copy.tiles[i].variant=variant;solve(copy);
  return copy;
}
// Un segon grup de cinc signes conserva opcions del taller i variants
// sobre una sèrie curta. Només s'emet si reprodueix tota la fitxa.
function adjusted(base,value){
  const b=structuredClone(base);
  const take=n=>{const digit=value%n;value=Math.floor(value/n);return digit};
  b.fields=take(17);
  const rocks=take(17);if(rocks)b.rocks=rocks;
  b.details.paths=take(4);b.details.farms=take(4);
  b.details.streams=!!take(2);b.forest=!!take(2);b.bridges=!!take(2);b.tunnels=!!take(2);b.followCoast=!!take(2);
  solve(b);
  return b;
}
function extra(base,i,t,key,code,cacheKey){
  if(code.length!==5)return null;
  const variant=t.variant===base.tiles[i].variant?0:t.variant;
  let value=0;
  for(const on of [t.series.follow,t.tunnels,t.bridges,t.forest,t.details.streams])value=2*value+Number(on);
  value=((value*4+t.details.farms)*4+t.details.paths)*17+(t.rockBudget?.limit??0);
  value=value*17+(t.fieldBudget?.limit??0);
  const adjustedBase=cached('opts'+cacheKey+'-'+value,()=>adjusted(base,value));
  const board=variantOf(adjustedBase,i,variant);
  if(signature(board.tiles[i])!==key)return null;
  return code+encode(BigInt(16*value+variant),5);
}
const covers=[undefined,'wood','crop','grass'];
export function pieceCode(tile){
  const t=worldTile(tile);
  if(t.contextCode)return t.contextCode;
  if(t.revision===48){
    if(!t.series)return reference(t);
    const {coverPaint,...original}=t;
    const model={...original,revision:47};
    let code=pieceCode(model),size=0;
    if(code.length===6&&t.side>50){
      size=t.side/10-5;
      code=pieceCode({...model,side:50});
    }
    // Mateixa taula d'adreces. Longituds reservades per al nou generador.
    const mark='T'+alphabet[size*4+covers.indexOf(coverPaint)];
    const prefix={5:mark+'P',10:mark+'P',12:mark}[code.length];
    return prefix?prefix+code:reference(t);
  }
  if(!t.series||t.revision!==47||!t.engrave)return reference(t);
  const p=params(t),i=t.r*p.nx+t.c;
  if(t.c<0||t.r<0||t.c>=p.nx||t.r>=p.ny||sizeError(p.nx,p.ny))return reference(t);
  const special=p.preset==='island'?[0]:p.preset==='basin'?[1]:
    p.seed===42&&p.kind===5?[2,3,4]:[];
  const key=signature(t);
  for(const j of special){
    const b=cached(j,examples[j]);
    if(b.nx!==p.nx||b.ny!==p.ny)continue;
    const code=encode(BigInt(j*64+i),5);
    if(signature(b.tiles[i])===key)return code;
    const custom=extra(b,i,t,key,code,j);
    if(custom)return custom;
  }
  if(p.preset==='random'){
    const base=cached(JSON.stringify(p),()=>create(p));
    const variant=base.tiles[i].variant===t.variant?0:t.variant;
    const custom=variant&&extra(base,i,t,key,pack(p,i,0),JSON.stringify(p));
    if(custom)return custom;
    const b=variantOf(base,i,variant);
    if(signature(b.tiles[i])===key)return pack(p,i,variant,t.series.codeVersion===2);
    if(!variant){
      const extended=extra(base,i,t,key,pack(p,i,0),JSON.stringify(p));
      if(extended)return extended;
    }
  }
  return reference(t);
}
export function decodePiece(code,base=false){
  if(!/^[A-Z0-9]{5,15}$/.test(code)||code.length===6)return null;
  if(!base&&code.length===12&&code[0]==='J'){
    try{return {board:contextBoard(code),i:0}}catch{return null}
  }
  const prefix={8:3,13:3,14:2}[code.length],option=alphabet.indexOf(code[1]);
  if(prefix&&code[0]==='T'&&option>=0&&option<12&&(prefix===2||code[2]==='P')){
    const hit=decodePiece(code.slice(prefix),true);
    if(!hit)return null;
    hit.board.version=48;
    for(const t of hit.board.tiles)t.revision=48;
    if(option>=4){
      hit.board.side=50+10*Math.floor(option/4);
      solve(hit.board);
    }
    if(option%4)hit.board.tiles[hit.i].coverPaint=covers[option%4];
    return pieceCode(hit.board.tiles[hit.i])===code?hit:null;
  }
  let value=0n;
  for(const c of code){
    const digit=alphabet.indexOf(c);
    if(digit<0)return null;
    value=value*radix+BigInt(digit);
  }
  let board,i;
  if(code.length===10&&value<compactStart){
    const original=decodePiece(code.slice(0,5));
    if(!original)return null;
    i=original.i;
    const options=Number(value%BigInt(space));
    board=variantOf(adjusted(original.board,Math.floor(options/16)),i,options%16);
  }else if(code.length===5){
    let k=Number(value);
    if(k<320){board=examples[Math.floor(k/64)]();i=k%64}
    else{
      k-=320;
      for(const [nx,ny,count] of shortSizes){
        const n=nx*ny;
        if(k<n*count*9){
          i=k%n;
          board=create({nx,ny,seed:Math.floor(k/(n*9)),kind:0,levels:normal,view:Math.floor(k/n)%9});
          break;
        }
        k-=n*count*9;
      }
    }
  }else{
    if(code.length===10)value=(value-compactStart)*16n;
    if(code.length===12&&value<radix**11n){
      const standard=value>=seriesStart;
      const n=standard?value-seriesStart:value/16n;
      const {nx,ny,i,view}=unpackAddress(n);
      const settings=standard?(n/positions*4096n+BigInt(normal))*6n:n/positions;
      const offset=(((nx-4)*21+ny-4)*9+view)*240+i;
      value=(settings*21n*21n*9n*240n+BigInt(offset))*16n+(standard?0n:value%16n);
    }
    const take=n=>{const digit=Number(value%BigInt(n));value/=BigInt(n);return digit};
    const variant=take(16);i=take(240);
    const view=take(9),ny=take(21)+4,nx=take(21)+4,kind=take(6),levels=take(4096);
    if(value>4294967295n||sizeError(nx,ny)||i>=nx*ny)return null;
    board=variantOf(create({nx,ny,seed:Number(value),kind,levels,view}),i,variant);
    // Conservar els codis antics també en desar i tornar a obrir la peça.
    if(pieceCode(board.tiles[i])!==code){
      delete board.codeVersion;
      for(const tile of board.tiles)delete tile.series.codeVersion;
    }
  }
  return board?.tiles[i]&&pieceCode(board.tiles[i])===code?{board,i}:null;
}
