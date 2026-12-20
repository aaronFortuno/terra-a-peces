import {scales,syncPlaces} from './places.js';
import {coastSide,planCoastalRoads} from './strand.js';
import {syncZones} from './zones.js';
import {connections} from './modular.js';
import {planMouths} from './mouth.js';
import {fjordSide,arid} from './landforms.js';
import {planBeaches} from './coast.js';
import {sea,family} from './land.js';
import {lakeSize} from './glacial.js';
import {joinLakes} from './lake.js';
import {solveCrop} from './crop.js';
import {stageHeight,halfWidth} from './river-levels.js';

// La versió 4 conserva el tauler de 6 × 4. Cada traçat va aigües avall.
export const example=()=>[[0,1,7,8,14,15,16,17],[18,19,13,14]];
export const coast=(i,b)=>b?.land?b.land[i]===0:i%6===5;
const vectors={nord:[0,-1],est:[1,0],sud:[0,1],oest:[-1,0]};
export function exitSides(board,i){
  if(!board.land?.[i])return [];
  const {nx,ny}=board;
  return Object.keys(vectors).filter(key=>{
    const [dx,dy]=vectors[key],x=i%nx+dx,y=Math.floor(i/nx)+dy;
    return x<0||y<0||x>=nx||y>=ny;
  });
}
import {adjacent,ocean} from './ocean.js';
export {adjacent,ocean};
export function canAdd(routes,path,i,b,branch,open){
  if(b?.land){
    if(!Number.isInteger(i)||i<0||i>=b.land.length||path.includes(i))return false;
    const zone=b.tiles[i].zone;
    if(zone&&!(zone.kind==='gorge'&&open)&&!(zone.kind==='lake'&&(open||branch&&path.length&&zone.cells)))return false;
    const taken=routes.some(r=>r.includes(i));
    if(!path.length)return !taken&&!coast(i,b);
    if(!adjacent(path.at(-1),i,b.nx)||finished(routes,path,b))return false;
    if(branch)return !coast(i,b);
    return !taken&&(!coast(i,b)||(open??ocean(b)).has(i));
  }
  if(!Number.isInteger(i)||i<0||i>=24||path.includes(i))return false;
  if(!path.length)return !coast(i)&&!routes.some(r=>r.includes(i));
  if(finished(routes,path)||!adjacent(path.at(-1),i))return false;
  return !routes.length||!coast(i);
}
// Un afluent pot acabar en qualsevol riba. A sota del llac conservem
// el camí més curt fins a la xarxa per poder recuperar el curs si es desfà.
export function connectShore(board,path){
  const start=path.at(-1),cells=board.tiles[start].zone?.cells;
  if(!cells)return path;
  const targets=new Set(board.routes.flat()),queue=[[start]],seen=new Set([start]);
  for(const trail of queue){
    const i=trail.at(-1);
    if(targets.has(i))return [...path,...trail.slice(1)];
    for(const j of cells)if(!seen.has(j)&&adjacent(i,j,board.nx)){
      seen.add(j);queue.push([...trail,j]);
    }
  }
  throw Error('El llac no té cap curs connectat.');
}
export function finished(routes,path,b){
  if(b?.land)return path.length>=2&&(coast(path.at(-1),b)||routes.some(r=>r.includes(path.at(-1))));
  return path.length>=2&&(routes.length?routes.some(r=>r.includes(path.at(-1))):coast(path.at(-1)));
}
function topology(board){
  const {routes,land}=board,open=land&&ocean(board);
  if(!Array.isArray(routes)||(!land&&!routes.length)||routes.length>(land?.length??20))throw Error('Conca invàlida');
  const used=[],nodes=new Map();
  for(const path of routes){
    if(!Array.isArray(path)||path.length<2||path.length>(land?.length??21))throw Error('Traçat incomplet');
    const last=path.at(-1),outside=board.exits?.[last]&&!nodes.has(last);
    if(!outside&&!finished(used,path,board))throw Error('Traçat incomplet');
    const branch=!outside&&!coast(last,board);
    const prefix=[];
    for(const i of path){
      if(!canAdd(used,prefix,i,board,branch,open))throw Error('Tram invàlid');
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
  for(const [key,exit] of Object.entries(board.exits??{})){
    const n=nodes.get(+key);
    if(!n||String(n.i)!==key||n.next||!exitSides(board,n.i).includes(exit?.side)||
      !['valley','low'].includes(exit.mode))throw Error('Sortida fora del mapa invàlida');
    if((board.version>=34||board.frame)&&exit.tail!==undefined){
      const path=routes.find(p=>p.at(-1)===n.i);
      if(!Number.isInteger(exit.tail)||exit.tail<1||exit.tail>path.length-2)
        throw Error('Prolongació de riu invàlida');
      for(const i of path.slice(-exit.tail))nodes.get(i).extension=true;
      if(board.frame&&exit.added!==undefined){
        if(!Number.isInteger(exit.added)||exit.added<1||exit.added>exit.tail)throw Error('Extensió invàlida.');
        for(const i of path.slice(-exit.added))nodes.get(i).added=true;
      }
    }
    n.exit=exit;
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
const cx=(i,nx)=>i%nx+.5,cy=(i,nx)=>Math.floor(i/nx)+.5;
function width(n){
  if(!n.scale)return Math.min(.063,.028+.007*(n.count-1)+.002*n.steps);
  // Semiamplada en fraccions de peça. El mínim assegura el pas a la malla.
  const length=1-Math.exp(-(n.steps+1)/5);
  const descent=Math.min(1,Math.max(0,(21.5-n.bottom)/17));
  const flow=.011*length+.019*descent*length+.011*Math.log2(n.count);
  return Math.min(.069,.0126+scales[n.scale].river*flow);
}
function port(n,nx,frame){
  const i=n.i,j=n.next.i;
  // Desplaçament lateral d'un nombre enter de mostres de la malla.
  // El desplaçament depenia de l'índex lineal antic. El primer tram
  // afegit reprèn la sortida centrada que ja tenia la peça exterior.
  const key=frame?(Math.floor(j/nx)+frame.y)*frame.stride+j%nx+frame.x:j;
  const shift=n.next.added?0:(((key*31%17+17)%17)-8)/80;
  return [(cx(i,nx)+cx(j,nx))/2+(Math.abs(i-j)===nx?shift:0),
          (cy(i,nx)+cy(j,nx))/2+(Math.abs(i-j)===1?shift:0),n.bottom,width(n)];
}
const pondSizes={capcalera:[.24,.21],estanyol:[.18,.15],embassament:[.25,.21]};

// Un sol graf governa cotes, amplades i tipus disponibles. Només se'n desen
// els camins i les decisions de l'usuari. Les dades de malla es deriven de nou.
export function solve(board){
  if(board.crop)return solveCrop(board,solve);
  if(board.version>=13)syncZones(board);
  if(board.version>=7)syncPlaces(board);
  const nodes=topology(board),{nx,land}=board;
  for(const [i,t] of board.tiles.entries()){
    const n=nodes.get(i);
    if(board.frame)t.frame=board.frame;
    if(board.version>=23)t.side=board.side;
    if(board.version>=17)t.summit=board.summits?.[i]??null;
    if(board.version>=6)t.forest=board.forest;
    t.hydro={forms:n?forms(n):[],segments:[]};
    if(land&&!n){
      t.kind=['mar','plana','serralada','cim'][land[i]];
      if(t.summit==='tarn')t.hydro.pool=[.5,.5,land[i]===3?19:11.25,...lakeSize(t)];
      continue;
    }
    if(!n){t.kind=family(t.code.replaceAll('3','2'));continue}
    if(t.scale){
      n.scale=t.scale;
      if(!n.inputs.length)t.hydro.forms=['font','capcalera','estanyol'];
    }
    if(n.exit)t.hydro.forms=['sortida'];
    else if(land&&!n.next)t.hydro.forms.push('delta','estuari');
    if(t.summit==='tarn'){
      t.hydro.forms=['tarn',...t.hydro.forms];
      t.kind='tarn';
    }else if(board.version>=18&&land[i]>=2){
      // El pinzell controla la cubeta. En repintar-la recuperem el curs.
      if(t.kind==='tarn')t.kind=t.hydro.forms[0];
      t.hydro.forms.push('tarn');
    }
    if(!t.hydro.forms.includes(t.kind))t.kind=t.hydro.forms[0];
    n.weight=!n.next?0:t.kind==='cascada'?3.4:
      land?[0,.65,1.45,2][land[i]]:[.8,1.3,1.55,.72,.48][t.c];
  }
  // Resolem aigües amunt des de la cota de cada sortida. Si el recorregut
  // supera el sostre de la maqueta, comprimim tot el desnivell de la conca.
  function rank(n,base,root){
    n.root=root;
    if(root.exit){
      const low=root.exit.mode==='low';
      n.weight=board.tiles[n.i].kind==='cascada'?3.4:low ? .08 : [0,.32,1.3,2.1][land[n.i]];
    }
    n.rank=base+n.weight;
    // En una plana llarga no aixequem la llera uns quants mil·límetres
    // per peça. Resolem des de la sortida amb un sostre per pis de relleu.
    if(board.autoNetwork){
      const h=land[n.i],below=root.floor+base;
      const rise=board.tiles[n.i].kind==='cascada'?3.4:[0,.42,3,4][h];
      const target=Math.min([sea+.55,6.8,16,21.5][h],Math.max([sea,5,9,16][h],below+rise));
      n.rank=Math.max(base,target-root.floor);
    }
    // Prolonguem l'última cota sense aixecar tota la conca anterior.
    if(n.extension&&board.tiles[n.i].kind!=='cascada')n.rank=base;
    root.high=Math.max(root.high,n.rank);
    n.count=0;n.steps=0;
    for(const p of n.inputs){
      rank(p,n.rank,root);n.count+=p.count;n.steps=Math.max(n.steps,p.steps+1);
    }
    if(!n.count)n.count=1;
  }
  for(const n of nodes.values())if(!n.next){
    const floor=n.exit?(n.exit.mode==='low'?sea+.2:[0,5.25,10,14.5][land[n.i]]):sea+.55;
    rank(n,0,{high:0,exit:n.exit,floor});
  }
  const level=n=>{
    const {exit,floor,high}=n.root;
    if(n.added&&n.rank===0)return floor;
    if(board.autoNetwork)return Math.round((floor+n.rank)*100)/100;
    return Math.round((floor+n.rank*Math.min(exit?1:3,(21.5-floor)/high))*100)/100;
  };
  const standard=board.modular&&board.version>=17;
  // La mateixa funció monòtona per a totes les boques d'un nus,
  // inclosos els afluents. A l'interior pot haver-hi estanys plans.
  const contact=z=>standard?stageHeight(z):z;
  for(const n of nodes.values()){
    n.bottom=n.next?contact(level(n.next)):n.exit?contact(n.root.floor):sea;
    n.top=standard&&!n.inputs.length?Math.max(n.bottom,level(n)):contact(level(n));
    // Una capçalera no té cap entrada compartida. Conserva un petit
    // desnivell encara que l'arrodoniment l'hagi deixat a la cota del port.
    if(board.version>=18&&standard&&!n.inputs.length&&board.tiles[n.i].summit==='tarn')
      n.top=Math.max(n.top,n.bottom+.4);
    if(n.exit){
      const [dx,dy]=vectors[n.exit.side];
      n.port=[cx(n.i,nx)+dx/2,cy(n.i,nx)+dy/2,n.bottom,standard?halfWidth(n.bottom):width(n)];
    }
    if(n.next){
      n.port=port(n,nx,board.frame);
      if(board.modular){
        n.port[0]=(cx(n.i,nx)+cx(n.next.i,nx))/2;
        n.port[1]=(cy(n.i,nx)+cy(n.next.i,nx))/2;
        n.port[3]=halfWidth(n.bottom);
      }
      if(!standard&&land&&board.tiles[n.next.i].kind==='estuari')n.port[3]=.145;
    }
  }
  const anchors=[];
  for(const n of nodes.values()){
    const t=board.tiles[n.i],h=t.hydro;
    // Una unió que abans sortia del mapa conserva la tangent de sortida.
    if(n.next?.added&&n.inputs.length>1)h.formerExit=true;
    const x=cx(n.i,nx),y=cy(n.i,nx);
    const mid=n.inputs.length?Math.round((n.top+n.bottom)*50)/100:n.top;
    const neck=board.version>=18&&(pondSizes[t.kind]||t.kind==='tarn');
    const center=[x,y,mid,neck ? .0115 : t.scale&&!n.inputs.length ? .0105 : width(n)];
    const end=n.port??(land?[x,y,sea,.08]:[5.85,y,sea,.098]);
    const starts=n.inputs.map(p=>p.port);
    if(land&&t.kind==='delta'){
      const [inlet]=n.inputs;
      const fan=[...starts[0].slice(0,2),x-cx(inlet.i,nx),y-cy(inlet.i,nx),t.variant];
      h.fan=board.tiles[inlet.i].hydro.fan=fan;
    }
    h.top=n.top;h.bottom=n.bottom;h.sources=n.count;
    if(pondSizes[t.kind]||t.kind==='tarn'){
      h.pool=[.5,.5,mid,...(board.version>=18?lakeSize(t):pondSizes[t.kind])];
    }
    if(starts.length===1&&!h.pool)h.segments=[[starts[0],end]];
    else h.segments=[...starts.map(a=>[a,center]),[center,end]];
    // Els trams afegits continuen la llera sense remodelar el vessant que
    // ja existia a l'altre costat. Mantenim els ancoratges dels JSON antics.
    if((n.next||n.exit)&&!n.added)anchors.push([x,y,mid]);
  }
  if(board.version>=19)joinLakes(board);
  // El terreny acompanya la llera fins i tot quan el curs torna cap a l'oest.
  for(const t of board.tiles){
    t.hydro.anchors=anchors.filter(([x,y])=>Math.abs(t.c+.5-x)<=2&&Math.abs(t.r+.5-y)<=2);
    if(land){
      t.hydro.near=[];
      const desert=arid(t.summit)&&!t.zone;
      if(desert||board.version>=41){
        // Distància a la vora de la regió àrida, fins i tot a les cantonades.
        const mask=[];
        for(let y=t.r-1;y<=t.r+1;y++)for(let x=t.c-1;x<=t.c+1;x++){
          const other=x>=0&&x<nx&&board.tiles[y*nx+x];
          mask.push(!!other&&!other.zone&&arid(other.summit));
        }
        if(desert)t.hydro.sand=mask;
        else if(mask.some(Boolean))t.hydro.desertEdge=mask;
      }
      for(let y=t.r-1;y<=t.r+1;y++)for(let x=t.c-1;x<=t.c+1;x++)
        t.hydro.near.push(land[Math.min(board.ny-1,Math.max(0,y))*nx+Math.min(nx-1,Math.max(0,x))]);
      if(board.version>=15)t.engrave=board.modular&&board.engrave;
      if(board.foot)t.foot=board.foot;else delete t.foot;
      if(board.modular)t.rim=connections(t,board);
      else delete t.rim;
    }
  }
  // La calçada de costa utilitza el perfil mixt ordinari amb carretera
  // a les dues ribes. Comptar només amb un estrep deixaria una bassa
  // atrapada entre cada accés i la platja.
  if(board.version>=45&&board.modular&&board.bridges)for(const [i,t] of board.tiles.entries()){
    if(!t.coastRoad||coastSide(t)<0)continue;
    for(const d of t.links){
      const bank=board.tiles[i+[-nx,1,nx,-1][d]];
      for(const edge of [t.rim.edges[d],bank.rim.edges[(d+2)%4]]){
        edge.crest=6.35;edge.coastalRoad=true;
      }
    }
  }
  // Una edició veïna pot tancar l’accés al mar. Conservem el pinzell
  // desat però només el mostrem mentre tingui una boca vàlida.
  if(board.version>=33&&Object.values(board.summits).includes('fjord')){
    const open=ocean(board);
    for(const [i,t] of board.tiles.entries())if(t.summit==='fjord'&&(!open.has(i)||fjordSide(t)<0))t.summit=null;
  }
  if(board.version>=29&&board.modular&&land)planMouths(board);
  if(board.version>=28&&board.modular&&land)planBeaches(board);
  if(board.version>=46&&land)planCoastalRoads(board);
}

export function setRoutes(board,routes,fresh=false,exits=board.exits){
  const next=structuredClone(board);
  next.version=board.land?board.version:4;next.routes=structuredClone(routes);
  if(exits)next.exits=structuredClone(exits);
  for(const t of next.tiles){
    t.basin=true;t.revision=next.version;
    if(fresh)delete t.kind;
  }
  solve(next);
  return next;
}
