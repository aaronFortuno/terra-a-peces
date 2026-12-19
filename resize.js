import {landscape} from './landscape.js';
import {normalDensity} from './networks.js';
import {solve} from './hydrology.js';
import {sides} from './sizes.js';

// Ampliem pel sud i l'est tret que calgui ancorar un desguàs a la vora.
// El canvi és transaccional. Una conca o una carretera no es poden tallar.
export function resizeLandscape(source,nx,ny,side){
  if(source.version<17||!sides.includes(side))throw Error('Actualitza el relleu abans de canviar la mida.');
  const b=structuredClone(source);
  b.side=side;b.version=32;b.tunnels??=true;
  if(b.autoNetwork)b.density??={...normalDensity};
  for(const t of b.tiles)t.revision=b.version;
  if(nx===b.nx&&ny===b.ny){solve(b);return b}
  const generated=landscape('random',nx,ny,b.seed,b.style,32,b.scale,side,false);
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
