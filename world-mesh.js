import {landscapeSampler} from './landscape.js';
import {surfaceType} from './cover.js';
import {woodland,desertDistance} from './biomes.js';
import {matte} from './matte.js';

// No es passa mai aquesta malla a l'exportador. Una tira comparteix
// índexs de 16 bits i una sola crida de dibuix per a totes les peces.
const colors=matte.map(hex=>hex.slice(1).match(/../g).map(s=>{
  const c=parseInt(s,16)/255;
  return Math.round(255*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4));
}));
export const chunkSize=32;
export const worldPitch=side=>side+1.2;
export function overview(b,first,n=b.tiles.length>1600?8:12,limit=chunkSize){
  const m=n+1,vertices=m*m+4*n;
  const count=Math.min(limit,b.tiles.length-first),pitch=worldPitch(b.side);
  const position=new Float32Array(count*vertices*3),color=new Uint8Array(position.length);
  const faces=new Uint16Array(count*(n*n+4*n)*6);
  let at=0;
  function quad(a,b,c,d){faces[at++]=a;faces[at++]=b;faces[at++]=c;faces[at++]=a;faces[at++]=c;faces[at++]=d}
  for(let k=0;k<count;k++){
    const t=b.tiles[first+k],sample=landscapeSampler(t),base=k*vertices;
    const left=(t.c-b.nx/2)*pitch+.6,top=(b.ny/2-t.r)*pitch-.6;
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/n,a=base+j*m+i;
      const [z,wet]=sample(u,v);
      const distance=wet?0:desertDistance(t,u,v);
      const forest=wet?0:woodland(t,u,v,z,distance);
      let type=wet?1:forest?4:surfaceType(t,u,v,z,distance);
      if(!wet&&t.town&&Math.hypot(u-.5,v-.5)<.14)type=6;
      else if(!wet&&t.links?.length&&((i===n/2&&t.links.includes(j<n/2?0:2))||
        (j===n/2&&t.links.includes(i<n/2?3:1))))type=5;
      position[3*a]=left+u*b.side;position[3*a+1]=top-v*b.side;
      position[3*a+2]=z+Math.max(0,forest);
      color.set(colors[type],3*a);
      if(i<n&&j<n)quad(a,a+m,a+m+1,a+1);
    }
    const edge=i=>base+[i,m*(i-n)+n,m*n+3*n-i,m*(4*n-i)][Math.floor(i/n)];
    for(let i=0;i<4*n;i++){
      const j=(i+1)%(4*n),a=edge(i),under=base+m*m;
      position[3*(under+i)]=position[3*a];position[3*(under+i)+1]=position[3*a+1];
      color.set(colors[0],3*(under+i));
      quad(a,edge(j),under+j,under+i);
    }
  }
  return {first,count,position,color,faces};
}
