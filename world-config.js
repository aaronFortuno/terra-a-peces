import {readDensity} from './networks.js';
import {sides} from './sizes.js';

export const worldFormat='terra-a-peces-mon-1';
export const worldLimit=64;
export const worldSizeError=(x,y)=>[x,y].every(n=>Number.isInteger(n)&&n>=4&&n<=worldLimit)?
  '':'Tria entre 4 i '+worldLimit+' peces per costat.';

export function worldRecipe({nx,ny,side,scale,style,seed,autoNetwork,density}){
  if(worldSizeError(nx,ny)||!sides.includes(side)||!['local','regional','continental'].includes(scale)||
    !Number.isInteger(seed)||seed<0||seed>4294967295||typeof autoNetwork!=='boolean'||
    !['mixed','island','peninsula','continent','mountains'].includes(style))throw Error('Paràmetres de món invàlids.');
  return {format:worldFormat,nx,ny,side,scale,style,seed,autoNetwork:style==='mixed'&&autoNetwork,
    density:readDensity(density)};
}

export function sector({nx,ny},index,n){
  const x=Math.max(0,Math.min(index%nx-Math.floor(n/2),nx-n));
  const y=Math.max(0,Math.min(Math.floor(index/nx)-Math.floor(n/2),ny-n));
  const ids=Array.from({length:n*n},(_,i)=>(y+Math.floor(i/n))*nx+x+i%n);
  return {x,y,n,ids};
}
