import {landscape} from './landscape.js';
import {normalDensity} from './networks.js';
import {solve} from './hydrology.js';
import {sides,sizeError,validContext} from './sizes.js';
import {cropLandscape,sourceOf,windowOf} from './crop.js';
export {cropLandscape};
import {previousIndex,worldTile} from './coordinates.js';

// west i north són el nombre de noves peces abans de l'antiga A1.
// La resta s'afegeixen a l'est i al sud, com al taller original.
export function growLandscape(source,nx,ny,west=0,north=0){
  const error=sizeError(nx,ny);
  if(error)throw Error(error);
  return extend(source,nx,ny,west,north);
}
function extend(source,nx,ny,west,north){
  if(source.version<23||nx<source.nx||ny<source.ny)throw Error('Cal un tauler compatible i una mida igual o més gran.');
  const east=nx-source.nx-west,south=ny-source.ny-north;
  if(![west,north,east,south].every(n=>Number.isInteger(n)&&n>=0))throw Error('Ampliació invàlida.');
  if(source.crop){
    const {x,y}=source.crop,full=sourceOf(source);
    const left=Math.max(0,west-x),top=Math.max(0,north-y);
    const w=left+Math.max(full.nx,x+source.nx+east),h=top+Math.max(full.ny,y+source.ny+south);
    if(!validContext(w,h))throw Error('S’ha arribat al límit del paisatge exterior.');
    const base=w===full.nx&&h===full.ny?structuredClone(full):extend(full,w,h,left,top);
    return windowOf(base,x-west+left,y-north+top,nx,ny);
  }
  const b=structuredClone(source),old=b.tiles;
  if(b.version>=47)b.initial??={preset:b.preset,nx:b.nx,ny:b.ny};
  b.frame??={x:0,y:0,stride:source.nx};
  b.frame.x-=west;b.frame.y-=north;
  if(b.version===33){
    b.version=34;
    for(const t of old)t.revision=34;
  }
  const move=i=>(Math.floor(i/source.nx)+north)*nx+i%source.nx+west;
  const remap=values=>Object.fromEntries(Object.entries(values).map(([i,v])=>[move(+i),v]));
  Object.assign(b,{nx,ny,preset:'random',tiles:[],land:[]});
  for(let r=0;r<ny;r++)for(let c=0;c<nx;c++){
    const u=c-west,v=r-north;
    const i=Math.max(0,Math.min(v,source.ny-1))*source.nx+Math.max(0,Math.min(u,source.nx-1));
    b.land.push(source.land[i]);
    const variant=(r+b.frame.y)*31+(c+b.frame.x)*7+b.seed;
    b.tiles.push(u>=0&&v>=0&&u<source.nx&&v<source.ny?{...old[i],c,r}:{
      c,r,seed:b.seed,basin:true,revision:b.version,edges:[],
      variant:1+((variant%15+15)%15)
    });
  }
  b.summits=remap(b.summits);b.towns=remap(b.towns);b.exits=remap(b.exits);
  b.roads=b.roads.map(pair=>pair.map(move));
  for(const z of b.zones){
    z.x+=west;z.y+=north;
    if(z.cells)z.cells=z.cells.map(move);
  }
  b.routes=b.routes.map(path=>path.map(move));
  // Només s'allarga el curs principal. Els afluents que hi acabaven
  // continuen desembocant a la mateixa peça.
  for(const path of b.routes){
    const end=path.at(-1),exit=b.exits[end];
    if(!exit)continue;
    const [length,step]={nord:[north,-nx],est:[east,1],sud:[south,nx],oest:[west,-1]}[exit.side];
    if(!length)continue;
    for(let n=0;n<length;n++)path.push(path.at(-1)+step);
    exit.tail=(exit.tail??0)+length;
    exit.added=(exit.added??0)+length;
    delete b.exits[end];b.exits[path.at(-1)]=exit;
  }
  solve(b);
  // Un nou tram de costa contigu no ha de convertir una cala ja impresa
  // en platja llarga, ni tan sols després de tornar a obrir el projecte.
  for(const [i,t] of source.tiles.entries()){
    const now=b.tiles[move(i)];
    if(!t.hydro.longBeach&&now.hydro.longBeach){
      now.singleBeach=true;
      delete now.hydro.longBeach;
    }
  }
  return b;
}

// Compareu les cel·les d'un llac respecte de la seva cantonada. Els índexs
// absoluts canvien amb cada nova columna encara que la forma sigui idèntica.
function meshKey(board,tile){
  const {singleBeach,...t}=worldTile(tile);
  if(tile.zone?.cells){
    const {cells,x,y}=tile.zone;
    t.zone={...t.zone,cells:cells.map(i=>[i%board.nx-x,Math.floor(i/board.nx)-y])};
  }
  // La revisió 34 només afegeix trams de sortida al graf resolt.
  if(t.revision===33)t.revision=34;
  return JSON.stringify(t);
}

// Índex anterior de cada malla reutilitzable, també en desfer l'ampliació.
export function reuseIndices(before,after){
  return after.tiles.map(t=>{
    const i=previousIndex(before,after,t);
    if(i<0)return -1;
    return meshKey(before,before.tiles[i])===meshKey(after,t)?i:-1;
  });
}

// En canviar les dimensions des del formulari mantenim el cantó nord-oest.
export function resizeLandscape(source,nx,ny,side){
  if(source.version<17||!sides.includes(side))throw Error('Actualitza el relleu abans de canviar la mida.');
  if(source.version>=23&&(nx!==source.nx||ny!==source.ny)){
    if(sizeError(nx,ny))throw Error(sizeError(nx,ny));
    let b=source;
    if(nx<b.nx||ny<b.ny)b=cropLandscape(b,Math.min(nx,b.nx),Math.min(ny,b.ny));
    if(nx>b.nx||ny>b.ny)b=growLandscape(b,nx,ny);
    return side===b.side?b:resizeLandscape(b,nx,ny,side);
  }
  const b=structuredClone(source);
  b.side=side;b.version=Math.max(34,b.version);b.tunnels??=true;
  if(b.autoNetwork)b.density??={...normalDensity};
  for(const t of b.tiles)t.revision=b.version;
  if(nx===b.nx&&ny===b.ny){solve(b);return b}
  const generated=landscape('random',nx,ny,b.seed,b.style,b.version,b.scale,side,false);
  const exits=Object.values(b.exits).map(e=>e.side);
  const dx=exits.includes('est')?nx-b.nx:0,dy=exits.includes('sud')?ny-b.ny:0;
  if(b.frame){b.frame.x-=dx;b.frame.y-=dy}
  const target=i=>{
    const x=i%b.nx+dx,y=Math.floor(i/b.nx)+dy;
    if(x>=0&&x<nx&&y>=0&&y<ny)return y*nx+x;
    return -1;
  };
  const keep=i=>{
    const j=target(i);
    if(j<0)throw Error('El tall deixaria fora part d’una via, un riu o una població. Amplia el tauler o retira-la abans de retallar.');
    return j;
  };
  const remap=items=>Object.fromEntries(Object.entries(items).map(([i,v])=>[keep(+i),v]));
  for(const [i,t] of b.tiles.entries()){
    const j=target(i);if(j<0)continue;
    generated.land[j]=b.land[i];
    Object.assign(generated.tiles[j],{variant:t.variant,kind:t.kind});
    if(t.shore)generated.tiles[j].shore=t.shore;
    if(t.coastRoad)generated.tiles[j].coastRoad=true;
    if(t.singleBeach)generated.tiles[j].singleBeach=true;
    delete generated.summits[j];
    if(b.summits[i])generated.summits[j]=b.summits[i];
  }
  b.routes=b.routes.map(path=>path.map(keep));
  b.roads=b.roads.map(pair=>pair.map(keep));
  b.towns=remap(b.towns);b.exits=remap(b.exits);
  for(const z of b.zones){
    z.x+=dx;z.y+=dy;
    if(z.cells)z.cells=z.cells.map(keep).sort((a,b)=>a-b);
  }
  const {tiles,land,summits}=generated;
  Object.assign(b,{nx,ny,preset:'random',tiles,land,summits});
  solve(b);
  return b;
}
