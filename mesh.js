import earcut from 'earcut';
import {surface,side} from './land.js';
const {fround}=Math;
// One centred half-socket per side. The butterfly spans two adjacent tiles.
const notch=[[0,0],[21.7,0],[19,6],[31,6],[28.3,0],[50,0]];
export function mesh(tile,n=80){
  const heights=surface(tile,n),stride=n+1;
  const vertices=[];
  const point=(x,y,z)=>[fround(x),fround(y),fround(z)];
  const grid=(i,j)=>point(side*i/n,side*(n-j)/n,heights[j*stride+i]);
  const tri=(a,b,c)=>vertices.push(...a,...b,...c);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const a=grid(i,j),b=grid(i,j+1),c=grid(i+1,j+1),d=grid(i+1,j);
    if(Math.abs(a[2]-c[2])<Math.abs(b[2]-d[2])){tri(a,b,c);tri(a,c,d);}
    else{tri(a,b,d);tri(d,b,c);}
  }
  const base=[],turns=[(x,y)=>[x,y],(x,y)=>[side-y,x],(x,y)=>[side-x,side-y],(x,y)=>[y,side-x]];
  for(const turn of turns){
    const border=notch.map(([x,y])=>point(...turn(x,y),0));
    const middle=notch.map(([x,y])=>point(...turn(x,y),2.6));
    base.push(...border.slice(0,-1));
    for(let i=0;i<5;i++){
      tri(border[i],border[i+1],middle[i]);
      tri(middle[i],border[i+1],middle[i+1]);
    }
    tri(middle[1],middle[2],middle[3]);tri(middle[1],middle[3],middle[4]);
    const loop=[middle[0],middle[1],middle[4],middle[5]];
    for(let i=n;i>=0;i--){
      const [x,y]=turn(i*side/n,0);
      loop.push(grid(Math.round(x*n/side),n-Math.round(y*n/side)));
    }
    const hub=point(...turn(25,0),3.4);
    for(let i=0;i<loop.length;i++)tri(hub,loop[i],loop[(i+1)%loop.length]);
  }
  const idx=earcut(base.flat(),null,3);
  for(let k=0;k<idx.length;k+=3)tri(base[idx[k]],base[idx[k+2]],base[idx[k+1]]);
  return Float32Array.from(vertices);
}
export function stl(tile){
  const pts=mesh(tile),len=pts.length/9,buf=new Uint8Array(84+50*len),data=new DataView(buf.buffer);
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
