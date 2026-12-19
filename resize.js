import {landscape} from './landscape.js';
import {normalDensity} from './networks.js';
import {solve} from './hydrology.js';
import {sides,sizeError} from './sizes.js';

// Mantenim l'origen al nord-oest. El mostreig del relleu ja prolonga el
// darrer pis fora del mapa. Fer-lo explícit conserva els perfils antics.
export function growLandscape(source,nx,ny){
  const error=sizeError(nx,ny);
  if(error)throw Error(error);
  if(source.version<23||nx<source.nx||ny<source.ny)throw Error('Cal un tauler compatible i una mida igual o més gran.');
  const b=structuredClone(source),old=b.tiles;
  if(b.version===33){
    b.version=34;
    for(const t of old)t.revision=34;
  }
  const move=i=>Math.floor(i/source.nx)*nx+i%source.nx;
  const remap=values=>Object.fromEntries(Object.entries(values).map(([i,v])=>[move(+i),v]));
  Object.assign(b,{nx,ny,preset:'random',tiles:[],land:[]});
  for(let r=0;r<ny;r++)for(let c=0;c<nx;c++){
    const i=Math.min(r,source.ny-1)*source.nx+Math.min(c,source.nx-1);
    b.land.push(source.land[i]);
    b.tiles.push(c<source.nx&&r<source.ny?old[i]:{
      c,r,seed:b.seed,basin:true,revision:b.version,edges:[],
      variant:1+((r*31+c*7+b.seed)%15)
    });
  }
  b.summits=remap(b.summits);b.towns=remap(b.towns);b.exits=remap(b.exits);
  b.roads=b.roads.map(pair=>pair.map(move));
  for(const z of b.zones)if(z.cells)z.cells=z.cells.map(move);
  b.routes=b.routes.map(path=>path.map(move));
  // Només s'allarga el curs principal. Els afluents que hi acabaven
  // continuen desembocant a la mateixa peça.
  for(const path of b.routes){
    const end=path.at(-1),exit=b.exits[end];
    if(!exit)continue;
    const length=exit.side==='est'?nx-source.nx:exit.side==='sud'?ny-source.ny:0;
    if(!length)continue;
    for(let n=0;n<length;n++)path.push(path.at(-1)+(exit.side==='est'?1:nx));
    if(b.version>=34)exit.tail=(exit.tail??0)+length;
    delete b.exits[end];b.exits[path.at(-1)]=exit;
  }
  solve(b);
  return b;
}

// Índex anterior de cada malla reutilitzable, també en desfer l'ampliació.
export function reuseIndices(before,after){
  return after.tiles.map(t=>{
    if(t.c>=before.nx||t.r>=before.ny)return -1;
    const i=t.r*before.nx+t.c;
    const prev=before.tiles[i];
    // La revisió 34 només afegeix trams de sortida al graf resolt.
    const normalized=Math.min(prev.revision,t.revision)===33&&Math.max(prev.revision,t.revision)===34?{...prev,revision:t.revision}:prev;
    return JSON.stringify(normalized)===JSON.stringify(t)?i:-1;
  });
}

// Ampliem pel sud i l'est tret que calgui ancorar un desguàs a la vora.
// El canvi és transaccional. Una conca o una carretera no es poden tallar.
export function resizeLandscape(source,nx,ny,side){
  if(source.version<17||!sides.includes(side))throw Error('Actualitza el relleu abans de canviar la mida.');
  if(source.version>=23&&side===source.side&&nx>=source.nx&&ny>=source.ny&&(nx!==source.nx||ny!==source.ny))
    return growLandscape(source,nx,ny);
  const b=structuredClone(source);
  b.side=side;b.version=Math.max(34,b.version);b.tunnels??=true;
  if(b.autoNetwork)b.density??={...normalDensity};
  for(const t of b.tiles)t.revision=b.version;
  if(nx===b.nx&&ny===b.ny){solve(b);return b}
  const generated=landscape('random',nx,ny,b.seed,b.style,b.version,b.scale,side,false);
  const exits=Object.values(b.exits).map(e=>e.side);
  const dx=exits.includes('est')?nx-b.nx:0,dy=exits.includes('sud')?ny-b.ny:0;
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
