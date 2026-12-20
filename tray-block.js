// Bloc B1 per a la safata S1. La peça i el marc comparteixen la base.
import {geometry, surface, binarySTL} from './mesh.js';
import {sideOf,defaultSide} from './sizes.js';
import {traySize,lip,defaultGap,defaultDivider} from './tray.js';

export function blockSize(side=defaultSide, gap=defaultGap, divider=defaultDivider){
  const {pitch}=traySize(2,2,gap,divider,side);
  return {side,gap,divider,pitch,width:side+pitch,slot:divider+2*gap,depth:lip+.3};
}

// El marc de prova conserva el perímetre, les quatre potes i les entrades
// dels dos solcs. El bloc complet encreua els solcs també al centre.
export function blockGeometry(block, size){
  if(!block)return fittedGeometry(null,size);
  const g=fittedGeometry(block,size);
  return {...surface(g),walls:g.walls};
}

// Ajusta les coordenades abans de repartir els triangles en materials.
// La pell, el nucli, els ponts i les voltes comparteixen la projecció B1.
export function fittedGeometry(block,size,lower=0){
  const {side,pitch,width:w,depth}=size;
  const frame=!block;
  if(!frame&&(block.cols!==2||block.rows!==2||sideOf(block)!==side))
    throw Error('Cal un bloc 2 × 2 de la mateixa mida que la safata.');
  const out=[],tri=(a,b,c)=>out.push(...a,...b,...c);
  const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)};
  const z0=(x,y)=>x===2||y===2?depth:0;
  const stop=[0,5,side,pitch,w-5,w];
  const inside=(x,y)=>x>=0&&y>=0&&x<5&&y<5&&(!frame||x===0||x===4||y===0||y===4);
  const flat=frame?depth+1.6:depth+.2;
  for(let y=0;y<5;y++)for(let x=0;x<5;x++){
    if(!inside(x,y))continue;
    const z=z0(x,y),a=stop[x],b=stop[x+1],c=stop[y],d=stop[y+1];
    const ring=h=>[[a,c,h],[b,c,h],[b,d,h],[a,d,h]];
    const low=ring(z);
    quad(low[3],low[2],low[1],low[0]);
    if(frame)quad(...ring(flat));
    for(const [i,[u,v]] of [[x,y-1],[x+1,y],[x,y+1],[x-1,y]].entries()){
      const top=inside(u,v)?z0(u,v):flat;
      if(top<=z)continue;
      const j=(i+1)%4,high=ring(top);
      // Separa les parets exteriors a la cota del sostre de la ranura.
      if(z===0&&top>depth){
        const mid=ring(depth);
        quad(low[i],low[j],mid[j],mid[i]);quad(mid[i],mid[j],high[j],high[i]);
      }else quad(low[i],low[j],high[j],high[i]);
    }
  }
  if(frame)return {walls:Float32Array.from(out)};

  // Absorbeix l'espai entre peces només a la banda central. Manté la
  // posició dels enllaços als punts mitjans i totes les cotes del relleu.
  const g=geometry(block,undefined,lower),p=g.positions;
  const project=t=>Math.fround(t+(pitch-side)*Math.max(0,Math.min(1,(t-side+5)/10)));
  const rims=[[],[],[],[]],m=2*side;
  for(const patch of [g.deck,g.vault]){
    if(!patch)continue;
    const v=patch.vertices;
    for(let i=0;i<v.length;i+=3){
      v[i]=project(Math.fround(v[i]));v[i+1]=project(Math.fround(v[i+1]));
    }
  }
  for(let k=0;k<p.length;k+=3){
    const x=p[k],y=p[k+1],a=[project(x),project(y),p[k+2]];
    p[k]=a[0];p[k+1]=a[1];
    if(y===0)rims[0].push(a);
    if(x===m)rims[1].push(a);
    if(y===m)rims[2].push(a);
    if(x===0)rims[3].push(a);
  }
  // Les parets arriben a tots els vèrtexs de la vora refinada, inclosos
  // els punts afegits als canvis de material. Sense papallones al bloc.
  for(const [d,upper] of rims.entries()){
    const distance=a=>d<2?a[d%2]:w-a[d%2];
    upper.sort((a,b)=>distance(a)-distance(b));
    const lower=stop.map(t=>[[t,0,flat],[w,t,flat],[w-t,w,flat],[0,w-t,flat]][d]);
    const mid=upper.map(([x,y,z])=>{
      if(z<=flat+.1)throw Error('Massa poc gruix per al bloc B1.');
      return [x,y,flat+.1];
    });
    for(let i=1;i<upper.length;i++)quad(mid[i-1],mid[i],upper[i],upper[i-1]);
    let a=0,b=0;
    while(a<lower.length-1||b<mid.length-1){
      if(b===mid.length-1||a<lower.length-1&&stop[a+1]<=distance(mid[b+1])){
        tri(lower[a],lower[a+1],mid[b]);a++;
      }else{tri(lower[a],mid[b+1],mid[b]);b++}
    }
  }
  g.walls=Float32Array.from(out);
  return g;
}

export function trayBlock(block=null,size=blockSize()){
  const {positions:p,indices,walls}=blockGeometry(block,size);
  if(!block)return binarySTL(walls);
  const points=new Float32Array(indices.length*3+walls.length);
  let k=0;
  for(const i of indices){
    points[k++]=p[3*i];points[k++]=p[3*i+1];points[k++]=p[3*i+2];
  }
  points.set(walls,k);
  return binarySTL(points);
}
