import {translateTile} from './coordinates.js';
import {sizeError} from './sizes.js';

// El retall és una finestra sobre les decisions de generació. Les peces
// exteriors no tenen malles, però encara aporten cotes, connexions i conques.
export function sourceOf(b){
  if(!b.crop)return b;
  const {source}=b.crop;
  const full={...source,forest:b.forest,colors:b.colors};
  if(b.print)full.print=b.print;
  if(source.forest!==b.forest)full.tiles=source.tiles.map(t=>({...t,forest:b.forest}));
  return full;
}

function mapping(full,x,y,nx,ny){
  const local=i=>{
    const c=i%full.nx-x,r=Math.floor(i/full.nx)-y;
    return c<0||c>=nx||r<0||r>=ny?-1:r*nx+c;
  };
  const global=i=>(Math.floor(i/nx)+y)*full.nx+i%nx+x;
  const entries=obj=>Object.fromEntries(Object.entries(obj).flatMap(([i,v])=>local(+i)<0?[]:[[local(+i),v]]));
  const zone=z=>{
    const left=Math.max(x,z.x),top=Math.max(y,z.y);
    const w=Math.min(x+nx,z.x+z.w)-left,h=Math.min(y+ny,z.y+z.h)-top;
    if(w<=0||h<=0)return null;
    const part={x:left-x,y:top-y,w,h,kind:z.kind};
    if(z.cells){
      part.cells=z.cells.map(local).filter(i=>i>=0);
      if(!part.cells.length)return null;
    }
    return part;
  };
  return {local,global,entries,zone};
}

function fragments(path,local){
  const result=[];
  let run;
  for(const i of path){
    const j=local(i);
    if(j<0){run=null;continue}
    if(!run){run=[];result.push(run)}
    run.push(j);
  }
  return result;
}

export function windowOf(full,x,y,nx,ny){
  if(full.crop||full.version<23||sizeError(nx,ny)||![x,y].every(Number.isInteger)||
     x<0||y<0||x+nx>full.nx||y+ny>full.ny)throw Error('Retall fora del tauler.');
  if(nx===full.nx&&ny===full.ny)return full;
  const {local,global,entries,zone}=mapping(full,x,y,nx,ny);
  const f=full.frame??{x:0,y:0,stride:full.nx};
  const frame={x:f.x+x,y:f.y+y,stride:f.stride};
  const b={...full,preset:'random',nx,ny,frame,crop:{source:full,x,y},
    land:[],tiles:[],towns:entries(full.towns),summits:entries(full.summits),exits:entries(full.exits),
    roads:full.roads.map(pair=>pair.map(local)).filter(p=>!p.includes(-1)),
    routes:full.routes.flatMap(p=>fragments(p,local)),zones:full.zones.map(zone).filter(Boolean)};
  for(let j=0;j<nx*ny;j++){
    const i=global(j),src=full.tiles[i],t={...translateTile(src,-x,-y),frame};
    if(src.zone){t.fullZone=t.zone;t.zone=zone(src.zone)}
    b.land.push(full.land[i]);b.tiles.push(t);
  }
  // Sortides virtuals de l'esquema. La cota real la conserva el curs sencer.
  for(const path of full.routes)for(let k=1;k<path.length;k++){
    const a=path[k-1],d=path[k]-a;
    if(local(a)>=0&&local(path[k])<0)
      b.exits[local(a)]={side:['nord','est','sud','oest'][[-full.nx,1,full.nx,-1].indexOf(d)],outside:true};
  }
  return b;
}

export function cropLandscape(b,nx,ny,west=0,north=0){
  if(nx>b.nx||ny>b.ny||west<0||north<0||west+nx>b.nx||north+ny>b.ny)
    throw Error('Retall invàlid.');
  return windowOf(structuredClone(sourceOf(b)),(b.crop?.x??0)+west,(b.crop?.y??0)+north,nx,ny);
}

// Passem les edicions visibles al graf complet, sense descartar una via
// tallada, un afluent exterior ni la part d'un llac que queda fora del marc.
export function solveCrop(b,solve){
  const {x,y}=b.crop,{nx,ny}=b,full=sourceOf(b);
  const {global,local,zone}=mapping(full,x,y,nx,ny);
  if(!b.rocks)delete full.rocks;
  for(const key of ['side','version','scale','bridges','tunnels','followCoast','fields','engrave','foot','codeVersion','modular','details','density','rocks'])
    if(key in b)full[key]=b[key];
  for(const [i,t] of b.tiles.entries()){
    const j=global(i),old=full.tiles[j];
    full.land[j]=b.land[i];
    for(const key of ['kind','variant','shore','singleBeach','coastRoad','coverPaint']){
      if(key in t)old[key]=t[key];else delete old[key];
    }
    for(const name of ['towns','summits']){
      if(i in b[name])full[name][j]=b[name][i];else delete full[name][j];
    }
  }
  for(const t of full.tiles)t.revision=full.version;
  const internal=full.roads.filter(p=>p.every(i=>local(i)>=0));
  const outside=full.roads.filter(p=>p.some(i=>local(i)<0));
  const roads=b.roads.map(p=>p.map(global));
  if(JSON.stringify(internal)!==JSON.stringify(roads))full.roads=[...outside,...roads];
  const take=(list,part)=>{
    const key=JSON.stringify(part),index=list.findIndex(v=>JSON.stringify(v)===key);
    if(index<0)return false;
    list.splice(index,1);return true;
  };
  const zones=b.zones.slice();
  full.zones=full.zones.filter(z=>{const part=zone(z);return !part||take(zones,part)});
  for(const z of zones){
    const shifted={...z,x:z.x+x,y:z.y+y};
    if(z.cells)shifted.cells=z.cells.map(global);
    full.zones.push(shifted);
  }
  const routes=b.routes.slice(),removed=new Set();
  full.routes=full.routes.filter(p=>{
    const keep=fragments(p,local).map(part=>take(routes,part)).every(Boolean);
    if(keep&&!removed.has(p.at(-1)))return true;
    for(const i of p.slice(0,-1))removed.add(i);
    const last=p.at(-1);
    if(full.exits[last]||!full.land[last]){removed.add(last);delete full.exits[last]}
    return false;
  });
  for(const p of routes){
    const path=p.map(global),exit=b.exits[p.at(-1)];
    if(exit&&!exit.outside&&!full.routes.some(r=>r.includes(path.at(-1)))){
      const step={nord:-full.nx,est:1,sud:full.nx,oest:-1}[exit.side];
      const extent={nord:y,est:full.nx-x-nx,sud:full.ny-y-ny,oest:x}[exit.side];
      for(let j=0;j<extent;j++)path.push(path.at(-1)+step);
      full.exits[path.at(-1)]={...exit,...(extent?{tail:extent,added:extent}:{})};
    }
    full.routes.push(path);
  }
  solve(full);
  Object.assign(b,windowOf(full,x,y,nx,ny));
}
