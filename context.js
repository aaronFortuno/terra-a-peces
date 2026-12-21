import {levels,contextBoard,contextCode} from './context-recipe.js';
import {geometry} from './mesh.js';
import {fits} from './fits.js';
import {stages} from './river-levels.js';
import {settings} from './filaments.js';
import {translateTile} from './coordinates.js';

// Una columna virtual només ordena la cua d'impressió. worldTile desfà
// el desplaçament abans de mostrejar cada recepta, també en el 3MF.
export function extraBatch(boards){
  const {contextCode,...b}=boards[0];
  const codes=boards.map(p=>p.contextCode);
  const tiles=boards.map((p,r)=>({...translateTile(p.tiles[0],0,r),frame:{x:0,y:-r,stride:4}}));
  return {...b,contextCodes:codes,ny:tiles.length,tiles};
}

const steps=[[0,-1],[1,0],[0,1],[-1,0]];
export function gaps(items){
  const occupied=new Set(items.map(p=>[p.x,p.y].join())),cells=new Map();
  for(const p of items)for(const [dx,dy] of steps){
    const x=p.x+dx,y=p.y+dy,key=[x,y].join();
    if(occupied.has(key))continue;
    if(!cells.has(key))cells.set(key,{x,y,count:0});
    cells.get(key).count++;
  }
  return [...cells.values()].sort((a,b)=>b.count-a.count);
}

// Treballem en coordenades de la barreja, sense indexar el rectangle buit.
export function propose({items,tiles,rims,board},x,y,seed){
  const fixed=Array(4).fill(null),corners=Array(4).fill(null),contacts=[];
  function corner(d,z){
    if(corners[d]!=null&&corners[d]!==z)throw Error('Les peces veïnes demanen cotes diferents en un mateix vèrtex.');
    corners[d]=z;
  }
  for(const p of items){
    const dx=p.x-x,dy=p.y-y;
    if(Math.max(Math.abs(dx),Math.abs(dy))>1)continue;
    if(!dx&&!dy)throw Error('Posició ocupada.');
    const rim=tiles[p.i].rim.edges;
    if(dx&&dy){
      const d=dy<0?(dx<0?0:1):(dx<0?3:2);
      corner(d,rim[(d+6-p.turn)%4].a);continue;
    }
    const d=steps.findIndex(([a,b])=>dx===a&&dy===b),j=(d+6-p.turn)%4;
    const edge=rim[j],other=rims[p.i][j],flow=other.flow;
    const e={...edge,a:edge.b,b:edge.a,flow:flow==='in'?'out':flow==='out'?'in':''};
    if(other.mouth)e.mouth=other.mouth;
    if(e.lateral&&(j<2)===(d<2))e.lateral=1-e.lateral;
    fixed[d]=e;corner(d,e.a);corner((d+1)%4,e.b);
    contacts.push({d,j,p});
  }
  if(!contacts.length)throw Error('Tria una posició al costat d’una peça.');
  const known=corners.filter(z=>z!=null).map(z=>levels.indexOf(z));
  const avg=known.reduce((a,b)=>a+b)/known.length;
  for(let attempt=0;attempt<4;attempt++){
    const s=(seed+attempt*53)%192;
    const pick=i=>.5+.5*Math.sin(13.71*s+3.89*i);
    const center=Math.min(3,Math.max(0,Math.round(avg+1.5*pick(1)-.75)));
    const verts=corners.map((z,i)=>z??levels[Math.round((center+known[Math.floor(pick(i+2)*known.length)%known.length])/2)]);
    const edges=fixed.map((e,d)=>{
      if(e)return e;
      const a=verts[d],b=verts[(d+1)%4],crest=Math.min(a,b);
      return {a,b,crest,midCoast:crest===levels[0]&&a!==b,river:null,road:false};
    });
    const incoming=edges.filter(e=>e.flow==='in'),roads=edges.filter(e=>e.road);
    const free=edges.filter((e,i)=>!fixed[i]&&e.a>4&&e.b>4);
    if(free.length&&incoming.length&&!edges.some(e=>e.flow==='out'||e.mouth)){
      const end=free.at(-1),z=Math.min(...incoming.map(e=>e.river));
      end.river=stages[Math.max(0,stages.indexOf(z)-1)];end.flow='out';
    }
    if(roads.length===1&&free.length&&s%3)free[0].road=true;
    const code=contextCode({edges,center,seed:s,side:board.side??50,scale:board.scale,forest:board.forest!==false});
    const result=contextBoard(code,board.foot);
    if(board.print||settings(board).colors.join()!==settings(result).colors.join())result.print=settings(board);
    const g=geometry({...result.tiles[0],engrave:false});
    if(contacts.every(({p,d,j})=>fits(g.rim,rims[p.i],p.turn,d)&&fits(rims[p.i],g.rim,(4-p.turn)%4,j)))return result;
  }
  throw Error('Aquest encaix necessita un perfil especial. Prova un altre buit o una altra barreja.');
}
