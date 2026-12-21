import {integrateRoof} from './tunnel-cover.js';
import {tunnelSurface} from './tunnels.js';
import {bridgeSurface,withLandings} from './bridges.js';
import earcut from 'earcut';
import {sideOf,intervals} from './sizes.js';
import {sampleFor} from './terrain.js';
import {buildPlaces} from './places.js';
import {cover} from './cover.js';
import {refine} from './refine.js';
import {rimOf,edgeCode,legacyCode} from './fits.js';
import {opening,engrave,centerStamp} from './engrave.js';
import {worldTile} from './coordinates.js';
import {outcrops} from './outcrops.js';
import {farmland} from './fields.js';
import {pieceCode} from './piece-code.js';
const {fround}=Math;
// S1 i S1C encaixen a la safata. P1 i els fitxers antics porten papallones.
export function region(data,index,cols,rows,groove=false){
  if(!Number.isInteger(cols)||!Number.isInteger(rows)||cols<1||rows<1||cols>data.nx||rows>data.ny||cols>4||rows>4)
    throw Error('Mida de bloc invàlida');
  const c=Math.min(data.tiles[index].c,data.nx-cols),r=Math.min(data.tiles[index].r,data.ny-rows);
  const tiles=Array.from({length:cols*rows},(_,i)=>data.tiles[(r+Math.floor(i/cols))*data.nx+c+i%cols]);
  return {c,r,cols,rows,tiles,groove};
}
export function regions(data,cols,rows,groove=false){
  if(![cols,rows].every(n=>Number.isInteger(n)&&n>=1&&n<=4))throw Error('Mida de bloc invàlida');
  const result=[];
  for(let y=0;y<data.ny;y+=rows)for(let x=0;x<data.nx;x+=cols){
    if(cols*rows===1&&data.skipPrint?.has(y*data.nx+x))continue;
    result.push(region(data,y*data.nx+x,Math.min(cols,data.nx-x),Math.min(rows,data.ny-y),groove));
  }
  return result;
}

// Mateixes posicions, diagonals i parets per a la impressió i el visor.
export function geometry(input,n=intervals(input),lower=0,inkTop=0){
  const {tiles:pieces=[input],cols=1,rows=1,groove=false}=input;
  const tiles=pieces.map(worldTile);
  const side=sideOf(input),half=side/2;
  const flat=tiles.length===1&&['S1','S1C'].includes(tiles[0].foot);
  const notch=flat?[[0,0],[side,0]]:[[0,0],[half-3.3,0],[half-6,6],[half+6,6],[half+3.3,0],[side,0]];
  const levels=flat?[side]:[half-3.3,half+3.3,side];
  const width=cols*side,height=rows*side,nx=cols*n,ny=rows*n,stride=nx+1;
  const samples=tiles.map(t=>withLandings(t,n,sampleFor(t)));
  const cuts=[];
  let positions=new Float32Array(stride*(ny+1)*3),water=new Uint8Array(stride*(ny+1));
  let indices=new Uint32Array(nx*ny*6);
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const c=Math.min(cols-1,Math.floor(i/n)),r=Math.min(rows-1,Math.floor(j/n));
    const [z,wet]=samples[r*cols+c]((i-c*n)/n,(j-r*n)/n);
    const k=j*stride+i;
    const mark=groove&&!(tiles[0].hydro&&wet)&&i>0&&i<nx&&j>0&&j<ny&&(!(i%n)||!(j%n));
    positions[3*k]=side*i/n;
    positions[3*k+1]=side*(ny-j)/n;
    // El solc opcional no ha de canviar la posició dels arbres.
    if(mark&&(tiles[0].forest||tiles[0].scale))cuts.push([k,z-.3]);
    positions[3*k+2]=z-(mark&&!tiles[0].forest&&!tiles[0].scale ? .3 : 0);
    water[k]=+wet;
  }
  let {built,counts,bridges,tunnels,verge,features}=buildPlaces(tiles,positions,water,n,cols,stride,samples);
  let {labels,canopy,margin}=cover(tiles,positions,water,nx,ny,n,cols,built);
  const fields=n>=60&&(tiles[0].fieldBudget||tiles.some(t=>t.coverPaint==='crop'))?farmland(tiles,n,cols,stride,{positions,labels,built},features,bridges,tunnels):null;
  for(const [k,z] of cuts)if(!built[k])positions[3*k+2]=tiles[0].scale?positions[3*k+2]-.3:z;
  const Z=k=>positions[3*k+2];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const a=j*stride+i,b=a+stride,c=b+1,d=a+1;
    let ac=Math.abs(Z(a)-Z(c))<Math.abs(Z(b)-Z(d));
    if(tiles[0].revision>=12){
      // Un traç estret que travessa la cel·la en diagonal ha de ser continu.
      if(built[a]===1&&built[c]===1&&built[b]!==1&&built[d]!==1)ac=true;
      if(built[b]===1&&built[d]===1&&built[a]!==1&&built[c]!==1)ac=false;
    }
    indices.set(ac?[a,b,c,a,c,d]:[a,b,d,d,b,c],6*(j*nx+i));
  }
  let vault=tunnels.length?tunnelSurface(tunnels,{positions,labels,canopy,indices},nx,tiles[0].revision>=25):null;
  let between;
  if(tiles[0].revision>=10){
    ({positions,indices,labels,canopy,built,water,between}=refine(
      {positions,indices,labels,canopy,built,water,margin,verge,fields},tiles,samples,n,cols,nx));
  }
  if(vault?.roof){
    const grid={positions,indices,labels,canopy,built,water,between};
    vault=integrateRoof(grid,vault,tunnels,tiles,n,cols,nx);
    ({positions,indices,labels,canopy,built,water}=grid);
  }
  const deck=bridgeSurface(bridges,positions,nx);
  if(tiles[0].rockBudget&&n>=60)
    outcrops(tiles,n,cols,{positions,labels,canopy,built,deck,vault,nx,ny},features);
  if(vault)vault.faces=vault.faces.map(i=>i<0?labels.length-1-i:i);
  const rim=tiles.length===1&&tiles[0].revision>=13?
    rimOf({positions,labels,built,water},tiles[0]):null;
  // Mantén les mateixes diagonals a la interfície entre la base i els colors.
  if(lower)for(let k=2;k<positions.length;k+=3)positions[k]-=lower;
  const vertices=[];
  const point=(x,y,z)=>[fround(x),fround(y),fround(z)];
  const grid=(i,j)=>point(side*i/n,side*(ny-j)/n,Z(j*stride+i));
  const tri=(a,b,c)=>vertices.push(...a,...b,...c);
  const base=[],turns=[(x,y)=>[x,y],(x,y)=>[width-y,x],(x,y)=>[width-x,height-y],(x,y)=>[y,height-x]];
  for(let d=0;d<4;d++)for(let seg=0;seg<(d%2?rows:cols);seg++){
    const turn=(x,y)=>turns[d](x+seg*side,y);
    const border=notch.map(([x,y])=>point(...turn(x,y),0));
    const middle=notch.map(([x,y])=>point(...turn(x,y),2.6));
    base.push(...border.slice(0,-1));
    for(let i=0;i<border.length-1;i++){
      tri(border[i],border[i+1],middle[i]);
      tri(middle[i],border[i+1],middle[i+1]);
    }
    if(!flat){tri(middle[1],middle[2],middle[3]);tri(middle[1],middle[3],middle[4])}
    const lower=flat?middle:[middle[0],middle[1],middle[4],middle[5]];
    const rim=[];
    const upper=Array.from({length:n+1},(_,i)=>{
      const [x,y]=turn(i*side/n,0);
      const col=Math.round(x*n/side),row=ny-Math.round(y*n/side);
      rim.push(row*stride+col);
      return grid(col,row);
    });
    if(!tiles[0].edges&&tiles.length===1){
      // Reprodueix l'ordre de triangles dels STL del pilot.
      const loop=lower.concat(upper.reverse()),hub=point(...turn(25,0),3.4);
      for(let i=0;i<loop.length;i++)tri(hub,loop[i],loop[(i+1)%loop.length]);
    }else{
      // Paret vertical de tires curtes fins a la cota comuna, fins i tot en cingles.
      const chain=[point(...turn(0,0),3.4)];
      for(let i=0;i<n;i++){
        let last=upper[i];
        const inserted=between?.(rim[i],rim[i+1]);
        for(let j=0;j<=(inserted?.length??0);j++){
          const k=inserted?.[j];
          const next=k===undefined?upper[i+1]:point(positions[3*k],positions[3*k+1],Z(k));
          const foot=point(next[0],next[1],3.4);
          tri(chain.at(-1),foot,last);tri(last,foot,next);
          chain.push(foot);last=next;
        }
      }
      let a=0,b=0;
      const end=chain.length-1,axis=d%2;
      while(a<levels.length||b<end){
        if(b===end||a<levels.length&&levels[a]<=(end===n?(b+1)*side/n:Math.abs(chain[b+1][axis]-chain[0][axis]))){
          tri(lower[a],lower[a+1],chain[b]);a++;
        }else{
          tri(lower[a],chain[b+1],chain[b]);b++;
        }
      }
    }
  }
  const t=tiles[0],marked=tiles.length===1&&t.engrave&&(!t.foot||t.revision>=47);
  let ink=null;
  const holes=marked?[base.length]:null;
  if(marked&&t.foot){
    const mark=centerStamp(pieceCode(t),half-25,tri,t.foot.endsWith('C')?inkTop:0,t.series?.codeVersion===2||!!t.contextCode);
    base.push(...mark.outline);ink=mark.ink;
  }else if(marked){
    const pad=half-25;
    base.push(...opening.map(([x,y,z])=>[x+pad,y+pad,z]));
    const old=tiles[0].revision===15;
    engrave(rim.map(old?legacyCode:edgeCode),turns.map(turn=>(x,y)=>turn(x+pad,y+pad)),tri,old,
      tiles[0].revision>=47?pieceCode(tiles[0]):'');
  }
  const idx=earcut(base.flat(),holes,3);
  for(let k=0;k<idx.length;k+=3)tri(base[idx[k]],base[idx[k+2]],base[idx[k+1]]);
  return {positions,water,indices,walls:Float32Array.from(vertices),ink,nx,ny,labels,canopy,built,counts,bridges,deck,tunnels,vault,features,rim,revision:tiles[0].revision};
}
// El visor i l’STL comparteixen la mateixa pell exterior.
export function surface({positions,indices,deck,vault}){
  if(!deck.faces.length&&!vault)return {positions,indices};
  const xyz=new Float32Array(positions.length+deck.vertices.length+(vault?.vertices.length??0));
  xyz.set(positions);xyz.set(deck.vertices,positions.length);
  const faces=new Uint32Array(indices.length-6*deck.contacts.size+deck.faces.length+(vault?vault.faces.length-3*vault.contacts.size:0));
  let k=0;
  for(let i=0;i<indices.length;i+=3){
    if(deck.contacts.has(Math.floor(i/6))||vault?.contacts.has(i/3))continue;
    for(let j=0;j<3;j++)faces[k++]=indices[i+j];
  }
  faces.set(deck.faces,k);
  if(vault){
    k+=deck.faces.length;
    xyz.set(vault.vertices,positions.length+deck.vertices.length);
    for(const p of vault.faces)faces[k++]=p<positions.length/3?p:p+deck.vertices.length/3;
  }
  return {positions:xyz,indices:faces};
}
export function mesh(tile,n=intervals(tile)){
  const g=geometry(tile,n),{walls}=g;
  const {positions,indices}=surface(g);
  const out=new Float32Array(indices.length*3+walls.length);
  let k=0;
  for(const i of indices){
    out[k++]=positions[3*i];out[k++]=positions[3*i+1];out[k++]=positions[3*i+2];
  }
  out.set(walls,k);
  return out;
}
export function stl(tile){
  return binarySTL(mesh(tile));
}
export function binarySTL(pts){
  const len=pts.length/9,buf=new Uint8Array(84+50*len),data=new DataView(buf.buffer);
  data.setUint32(80,len,true);
  for(let i=0;i<len;i++){
    const k=9*i,o=84+i*50;
    const ax=pts[k+3]-pts[k],ay=pts[k+4]-pts[k+1],az=pts[k+5]-pts[k+2];
    const bx=pts[k+6]-pts[k],by=pts[k+7]-pts[k+1],bz=pts[k+8]-pts[k+2];
    const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx,L=Math.hypot(nx,ny,nz);
    if(!L)throw Error('Triangle sense àrea');
    [nx,ny,nz].forEach((v,j)=>data.setFloat32(o+4*j,v/L,true));
    for(let j=0;j<9;j++)data.setFloat32(o+12+4*j,pts[k+j],true);
  }
  return buf;
}
