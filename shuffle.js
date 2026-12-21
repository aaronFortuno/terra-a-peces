import {fits} from './fits.js';

// Un port és una vora de la peça abans de girar-la. Agrupem perfils
// idèntics per no comparar milers de vegades les mateixes cotes.
export function connectors(rims){
  const classes=new Map(),types=[],ports=rims.flat();
  for(const [p,edge] of ports.entries()){
    const key=edge.flow+':'+(edge.lake??'')+':'+edge.profile.join(',');
    let type=classes.get(key);
    if(!type){
      type={p,mates:[],sea:edge.profile.every((v,i)=>i%3!==2||v===1),
        network:!!edge.flow||edge.lake!=null||edge.profile.some((v,i)=>i%3===2&&v===2)};
      classes.set(key,type);
    }
    types.push(type);
  }
  for(const a of classes.values()){
    const d=a.p%4;
    for(const b of classes.values()){
      const e=b.p%4;
      if(fits(rims[a.p>>2],rims[b.p>>2],(d+6-e)%4,d))a.mates.push(b);
    }
    a.options=types.flatMap((t,p)=>a.mates.includes(t)?[p]:[]);
  }
  return types;
}

const dx=[0,1,0,-1],dy=[-1,0,1,0];
// Fins a 240 peces per tauler, fins i tot si es posen totes en fila.
const stride=1024,key=(x,y)=>x+y*stride;
const ring=[-stride,1-stride,1,stride+1,stride,stride-1,-1,-stride-1];
const port=(piece,d)=>4*piece.i+((d+4-piece.turn)%4);
function grow(types,random,nx,follow){
  const count=types.length/4,placed=[],used=new Uint8Array(count),taken=new Set(),open=new Map();
  function add(i,turn,x,y){
    const item={i,turn,x,y};
    placed.push(item);used[i]=1;
    taken.add(key(x,y));open.delete(key(x,y));
    for(let d=0;d<4;d++){
      const u=x+dx[d],v=y+dy[d],k=key(u,v);
      if(taken.has(k))continue;
      const cell=open.get(k)??{x:u,y:v,needs:[],priority:0};
      const type=types[port(item,d)];
      const local=(d+4-turn)%4;
      const j=i+dx[local]+nx*dy[local];
      // Alternem exploracions lliures amb d'altres que intenten mantenir
      // un tram de riu o de via junt. Tota preferència passa pel filtre físic.
      if(follow&&type.network&&j>=0&&j<count&&Math.abs(j%nx-i%nx)<=1&&random()<follow){
        cell.prefer={j,turn};
        cell.priority+=20;
      }
      cell.needs.push({d:(d+2)%4,type});
      cell.needs.sort((a,b)=>a.type.options.length-b.type.options.length);
      cell.priority+=5+(type.network?3:0)+2/Math.sqrt(1+type.options.length);
      open.set(k,cell);
    }
    // Els contactes han de formar un únic arc. Així no tanquem forats
    // ni deixem dos cantons a cotes diferents tocant-se només pel vèrtex.
    for(let d=0;d<4;d++){
      const u=x+dx[d],v=y+dy[d],e=(d+1)%4;
      for(const cell of [open.get(key(u,v)),open.get(key(u+dx[e],v+dy[e]))]){
        if(!cell)continue;
        const k=key(cell.x,cell.y);
        let arcs=0,last=taken.has(k+ring[7]);
        for(const offset of ring){
          const next=taken.has(k+offset);
          if(next&&!last)arcs++;
          last=next;
        }
        cell.available=arcs===1;
      }
    }
  }
  const seed=Math.floor(random()*types.length);
  add(seed>>2,seed%4,0,0);
  while(placed.length<count&&open.size){
    let top=-Infinity,cell;
    for(const c of open.values()){
      if(!c.available||c.blocked)continue;
      const score=c.priority+random()*2-.95*Math.hypot(c.x,c.y);
      if(score>top){top=score;cell=c}
    }
    if(!cell)break;
    const [{d,type}]=cell.needs,options=type.options;
    const start=Math.floor(random()*options.length);
    let found=false;
    for(let n=cell.prefer==null?0:-1;n<options.length;n++){
      const p=n<0?null:options[(start+n)%options.length];
      const i=n<0?cell.prefer.j:p>>2,turn=n<0?cell.prefer.turn:(d+4-p%4)%4;
      if(used[i]||!cell.needs.every(e=>e.type.mates.includes(types[4*i+(e.d+4-turn)%4])))continue;
      add(i,turn,cell.x,cell.y);found=true;break;
    }
    if(!found)cell.blocked=true;
  }
  return placed;
}

// Les parelles de vores identifiquen el muntatge fins i tot quan es
// trasllada o es gira sencer. L'ordre d'animació tampoc canvia la signatura.
function arrangement(types,items){
  const cells=new Map(items.map(p=>[key(p.x,p.y),p]));
  const links=[],xs=items.map(p=>p.x),ys=items.map(p=>p.y);
  const x=Math.min(...xs),y=Math.min(...ys);
  const w=Math.max(...xs)-x+1,h=Math.max(...ys)-y+1;
  let exposed=0,sea=0;
  for(const p of items)for(let d=0;d<4;d++){
    const q=cells.get(key(p.x+dx[d],p.y+dy[d])),a=port(p,d);
    if(!q){if(types[a].network)exposed++;if(types[a].sea)sea++;continue}
    if(p.i>q.i)continue;
    const b=port(q,(d+2)%4);
    if(!types[a].mates.includes(types[b]))return null;
    links.push(a*types.length+b);
  }
  return {items,x,y,w,h,exposed,sea,joins:links.length,id:links.sort((a,b)=>a-b).join(',')};
}

export function shuffle(types,nx,previous='',random=Math.random){
  const original=Array.from({length:types.length/4},(_,i)=>({i,turn:0,x:i%nx,y:Math.floor(i/nx)}));
  const initial=arrangement(types,original)?.id;
  const prior=new Set(initial?.split(','));
  const recent=new Set(previous.split(','));
  let best=null,top=-Infinity;
  for(let k=0;k<64;k++){
    const result=grow(types,random,nx,[0,.55,.85,1][k%4]);
    if(result.length!==original.length)continue;
    const layout=arrangement(types,result);
    if(!layout||layout.id===initial||layout.id===previous)continue;
    const {joins,w,h,exposed}=layout;
    // Premia el contorn compacte i les xarxes interiors, però evita
    // repetir el mateix nucli central amb un simple intercanvi de mar.
    let shared=0,repeated=0;
    for(const link of layout.id.split(',')){
      if(prior.has(link))shared++;
      if(recent.has(link))repeated++;
    }
    const score=2*joins-7*exposed-1.6*(w+h)-Math.abs(w-h)-2.4*shared-2*repeated-1.3*layout.sea;
    if(score>top){best=layout;top=score}
  }
  // Xarxes molt rígides: prova també de permutar dues peces compatibles
  // dins el rectangle. Conserva tots els contactes de la resta del tauler.
  if(!best&&initial){
    const start=Math.floor(random()*original.length);
    for(let n=0;n<original.length;n++){
      const i=(start+n)%original.length;
      for(let j=0;j<original.length;j++)for(let turn=0;turn<4;turn++){
        if(i===j||![0,1,2,3].every(d=>types[4*i+d]===types[4*j+(d+4-turn)%4]))continue;
        const items=original.slice();
        items[i]={...items[i],i:j,turn};
        items[j]={...items[j],i,turn:(4-turn)%4};
        const layout=arrangement(types,items);
        if(layout&&layout.id!==previous)return layout;
      }
    }
  }
  return best;
}
