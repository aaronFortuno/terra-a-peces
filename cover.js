import {scales} from './places.js';
import {noise} from './water.js';
import {woodland,desertDistance} from './biomes.js';
import {legacy} from './matte.js';

export const materials=['Terra i base','Aigua','Vegetació','Roca'];
export const palette=legacy.slice(0,4);
export const skin=.56;

export function groundType(x,y,z){
  return z<5.35?0:z<13.8?2:z>21+noise(x,y)?7:3;
}
export function surfaceType(t,u,v,z,distance=desertDistance(t,u,v)){
  if(distance<0)return t.summit==='desert'&&z>9?3:0;
  return groundType(t.c+u,t.r+v,z);
}

// A la vora d'una peça només compten les mostres de la mateixa aresta,
// disponibles també quan imprimim la veïna per separat.
function clearance(k,i,j,n,stride,water,built){
  const sx=i===0||i===n?0:1,sy=j===0||j===n?0:1;
  let factor=1;
  for(let y=-sy;y<=sy;y++)for(let x=-sx;x<=sx;x++){
    const p=k+y*stride+x;
    if(built[p]||water[p])factor=Math.min(factor,x&&y?.48:.12);
  }
  return factor;
}

// Les capçades formen part del sòlid. Cada peça té una llavor pròpia i
// conserva lliures les vores, l'aigua i els pendents més pronunciats.
export function cover(tiles,positions,water,nx,ny,n,cols,built){
  const labels=new Uint8Array(water.length);
  const canopy=new Float32Array(water.length);
  const margin=tiles[0].revision>=10&&tiles[0].scale==='local'&&tiles[0].forest?
    new Float32Array(water.length):null;
  const stride=nx+1;
  for(let k=0;k<water.length;k++){
    const z=positions[k*3+2];
    labels[k]=water[k]?1:built[k]?0:z<5.24?0:z<13.8?2:3;
  }
  for(const [index,t] of tiles.entries()){
    if(t.revision>=9){
      const ox=t.c-tiles[0].c,oy=t.r-tiles[0].r;
      for(let j=oy?1:0;j<=n;j++)for(let i=ox?1:0;i<=n;i++){
        const k=(oy*n+j)*stride+ox*n+i;
        if(water[k]||built[k])continue;
        const z=positions[3*k+2],u=i/n,v=j/n;
        if(t.rim&&t.bridges&&(t.seaway||t.landings)){
          const sides=t.seaway?t.links:t.landings;
          if(sides.some(d=>!t.rim.edges[d].coastalRoad&&[v,1-u,1-v,u][d]*t.side<=8&&Math.abs((d%2?v:u)-.5)*t.side<=4)){
            labels[k]=0;continue;
          }
        }
        const distance=desertDistance(t,u,v),h=woodland(t,u,v,z,distance);
        if(margin)margin[k]=clearance(k,i,j,n,stride,water,built);
        canopy[k]=Math.max(0,h)*(margin?margin[k]:1);
        labels[k]=h?4:surfaceType(t,u,v,z,distance);
      }
      continue;
    }
    if(!t.forest)continue;
    const factor=t.scale?scales[t.scale].trees:1;
    let seed=(t.seed+Math.imul(t.c+1,6971)+Math.imul(t.r+1,13781)+t.variant*1237)>>>0;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const ox=index%cols*n,oy=Math.floor(index/cols)*n;
    for(let i=0;i<164;i++){
      const radius=1.38+random()*.83,limit=Math.ceil(radius*n/50);
      if(2*limit>=n)continue;
      const x=limit+Math.floor(random()*(n-2*limit+1)),y=limit+Math.floor(random()*(n-2*limit+1));
      const center=(oy+y)*stride+ox+x,z=positions[center*3+2];
      const patch=noise(3*(t.c+x/n)+t.seed%61,3*(t.r+y/n)+17);
      const chance=random(),height=(1.35+random()*1.45)*factor;
      if(labels[center]!==2||z<5.85||z>13||canopy[center]>.1||chance>.37+.68*patch)continue;
      let valid=true;
      for(let j=-limit;j<=limit&&valid;j++)for(let i=-limit;i<=limit;i++){
        const k=center+j*stride+i;
        if(water[k]||built[k]||Math.abs(positions[3*k+2]-z)>1.65){valid=false;break}
      }
      if(!valid)continue;
      for(let j=-limit;j<=limit;j++)for(let i=-limit;i<=limit;i++){
        const r=Math.hypot(i,j)*50/(n*radius);
        if(r>=1)continue;
        const k=center+j*stride+i;
        const dz=height*(z>10?1-r**1.25:(1-r*r)**.74);
        canopy[k]=Math.max(canopy[k],dz);
      }
    }
  }
  for(let k=0;k<canopy.length;k++)if(canopy[k]>0){
    positions[3*k+2]+=canopy[k];labels[k]=tiles[0].revision>=9?4:2;
  }
  return {labels,canopy,margin};
}
