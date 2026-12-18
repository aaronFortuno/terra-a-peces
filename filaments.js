import {palette,materials} from './cover.js';

export const categories=['Terra i base','Aigua','Prats','Roca','Bosc','Vies i ponts','Edificis','Neu'];
const extra=['#245b42','#faf0cb','#c05d3e','#fafafa'];
// En quatre filaments, els camins i les cases continuen amb el color de la terra.
export function defaults(count=4,base=palette){
  const colors=[...base,...extra].slice(0,count);
  const slots=[0,1,2,3,2,0,0,3];
  const assignments=slots.map((fallback,i)=>i<count?i:fallback<count?fallback:0);
  return {colors,assignments};
}
export function settings(board){
  return board.print??defaults(4,board.colors);
}
export function readPrint(value){
  const {colors,assignments}=value??{};
  if(!Array.isArray(colors)||colors.length<1||colors.length>categories.length||
     !colors.every(c=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c))||
     !Array.isArray(assignments)||assignments.length!==categories.length||
     !assignments.every(i=>Number.isInteger(i)&&i>=0&&i<colors.length))
    throw Error('Assignació de filaments invàlida');
  return {colors,assignments};
}
export function namesFor({colors,assignments}){
  return colors.map((_,i)=>categories.filter((name,j)=>assignments[j]===i).join(', ')||'Filament '+(i+1));
}
export function typesFor({labels,built,canopy,deck}){
  const types=new Uint8Array(labels.length+deck.vertices.length/3);
  for(let i=0;i<labels.length;i++)
    types[i]=built[i]===1?5:built[i]===2?6:canopy[i]?4:labels[i];
  types.fill(5,labels.length);
  return types;
}
export function printProfile(board){
  const profile=settings(board);
  // Manté també els noms dels volums de les primeres versions.
  return {...profile,names:!board.print&&board.version<9?materials:namesFor(profile)};
}
