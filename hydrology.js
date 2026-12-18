import {sea,family} from './land.js';

// Tauler de 6 × 4. La columna F conté la costa. Cada traçat va aigües avall.
export const example=()=>[[0,1,7,8,14,15,16,17],[18,19,13,14]];
export const coast=i=>i%6===5;
export const adjacent=(a,b)=>Math.abs(a%6-b%6)+Math.abs(Math.floor(a/6)-Math.floor(b/6))===1;
export function canAdd(routes,path,i){
  if(!Number.isInteger(i)||i<0||i>=24||path.includes(i))return false;
  if(!path.length)return !coast(i)&&!routes.some(r=>r.includes(i));
  if(finished(routes,path)||!adjacent(path.at(-1),i))return false;
  return !routes.length||!coast(i);
}
export function finished(routes,path){
  return path.length>=2&&(routes.length?routes.some(r=>r.includes(path.at(-1))):coast(path.at(-1)));
}
function topology(routes){
  if(!Array.isArray(routes)||!routes.length||routes.length>20)throw Error('Conca invàlida');
  const used=[],nodes=new Map();
  for(const path of routes){
    if(!Array.isArray(path)||path.length>21||!finished(used,path))throw Error('Traçat incomplet');
    const prefix=[];
    for(const i of path){
      if(!canAdd(used,prefix,i))throw Error('Tram invàlid');
      if(!nodes.has(i))nodes.set(i,{i,inputs:[]});
      if(prefix.length){
        const prev=nodes.get(prefix.at(-1)),next=nodes.get(i);
        prev.next=next;
        next.inputs.push(prev);
      }
      prefix.push(i);
    }
    used.push(path);
  }
  return nodes;
}

function forms({inputs,next,i}){
  if(!next)return ['desembocadura'];
  if(!inputs.length)return ['capcalera','font','estanyol'];
  if(inputs.length>1)return ['confluencia','estanyol','embassament'];
  const straight=inputs[0].i+next.i===2*i;
  return ['riu','cascada','estanyol','embassament',...(straight?['meandre','llacada']:[])];
}
const cx=i=>i%6+.5,cy=i=>Math.floor(i/6)+.5;
const width=n=>Math.min(.063,.028+.007*(n.count-1)+.002*n.steps);
function port(n){
  const i=n.i,j=n.next.i;
  // Desplaçament lateral d'un nombre enter de mostres de la malla.
  const shift=((i*17+j*31)%17-8)/80;
  return [(cx(i)+cx(j))/2+(Math.abs(i-j)===6?shift:0),
          (cy(i)+cy(j))/2+(Math.abs(i-j)===1?shift:0),n.bottom,width(n)];
}
const pondSizes={capcalera:[.24,.21],estanyol:[.18,.15],embassament:[.25,.21]};

// Un sol graf governa cotes, amplades i tipus disponibles. Només se'n desen
// els camins i les decisions de l'usuari. Les dades de malla es deriven de nou.
export function solve(board){
  const nodes=topology(board.routes);
  for(const [i,t] of board.tiles.entries()){
    const n=nodes.get(i);
    t.hydro={forms:n?forms(n):[],segments:[]};
    if(!n){t.kind=family(t.code.replaceAll('3','2'));continue}
    if(!t.hydro.forms.includes(t.kind))t.kind=t.hydro.forms[0];
    n.weight=!n.next?0:t.kind==='cascada'?3.4:
      [.8,1.3,1.55,.72,.48][t.c];
  }
  // Rang des del mar. Cap afluent pot alterar la cota del punt on desemboca.
  function rank(n,base){
    n.rank=base+n.weight;
    n.count=0;n.steps=0;
    for(const p of n.inputs){
      rank(p,n.rank);n.count+=p.count;n.steps=Math.max(n.steps,p.steps+1);
    }
    if(!n.count)n.count=1;
  }
  rank(nodes.get(board.routes[0].at(-1)),0);
  const unit=Math.min(3,16.55/Math.max(...Array.from(nodes.values(),n=>n.rank)));
  const level=n=>Math.round((sea+.55+n.rank*unit)*100)/100;
  for(const n of nodes.values()){
    n.top=level(n);
    n.bottom=n.next?level(n.next):sea;
    if(n.next)n.port=port(n);
  }
  const anchors=[];
  for(const n of nodes.values()){
    const t=board.tiles[n.i],h=t.hydro;
    const x=cx(n.i),y=cy(n.i);
    const mid=n.inputs.length?Math.round((n.top+n.bottom)*50)/100:n.top;
    const center=[x,y,mid,width(n)];
    const end=n.port??[5.85,y,sea,.098];
    const starts=n.inputs.map(p=>p.port);
    h.top=n.top;h.bottom=n.bottom;h.sources=n.count;
    if(pondSizes[t.kind])h.pool=[.5,.5,mid,...pondSizes[t.kind]];
    if(starts.length===1&&!h.pool)h.segments=[[starts[0],end]];
    else h.segments=[...starts.map(a=>[a,center]),[center,end]];
    if(n.next)anchors.push([x,y,mid]);
  }
  // El terreny acompanya la llera fins i tot quan el curs torna cap a l'oest.
  for(const t of board.tiles)t.hydro.anchors=anchors.filter(([x,y])=>
    Math.abs(t.c+.5-x)<=2&&Math.abs(t.r+.5-y)<=2);
}

export function setRoutes(board,routes,fresh=false){
  const next=structuredClone(board);
  next.version=4;next.routes=structuredClone(routes);
  for(const t of next.tiles){
    t.basin=true;t.revision=4;
    if(fresh)delete t.kind;
  }
  solve(next);
  return next;
}
