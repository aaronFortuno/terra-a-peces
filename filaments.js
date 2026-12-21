import {materials} from './cover.js';
import {matte,legacy} from './matte.js';

export const categories=['Terra i base','Aigua','Prats','Roca','Bosc','Vies i ponts','Edificis','Neu'];
const matteBase=matte.slice(0,4);
// Els codis v47 inclouen les equivalències entre colors al pressupost de
// conreus i roques. Mantén les claus originals quan només canvia la paleta.
export function budgetSlots(profile){
  if(!profile.auto)return [...profile.assignments];
  const colors=profile.colors.map(c=>c.toUpperCase());
  const keys=colors.every((c,i)=>c===matte[i])?legacy:colors;
  return profile.assignments.map(s=>keys[s].toUpperCase());
}
// En quatre filaments, els camins i les cases continuen amb el color de la terra.
export function defaults(count=4,base=matteBase){
  const tones=base.every((c,i)=>c.toUpperCase()===matte[i])?matte:legacy;
  const colors=[...base,...tones.slice(4)].slice(0,count);
  const slots=[0,1,2,3,2,0,0,3];
  const assignments=slots.map((fallback,i)=>i<count?i:fallback<count?fallback:0);
  return {colors,assignments};
}
export function settings(board){
  if(board.print)return board.print;
  if(board.version>=23)return automatic(board.colors);
  return defaults(4,board.colors);
}
export const protectedTypes=(board,profile)=>profile.protect??(board.version>=25?[1,5,7]:[1,7]);
export const keepSand=(board,profile)=>profile.sand??(board.version>=31);
export function automatic(base){
  return {...defaults(8,base),auto:true};
}
export function readPrint(value){
  const {colors,assignments}=value??{};
  if(!Array.isArray(colors)||colors.length<1||colors.length>categories.length||
     !colors.every(c=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c))||
     !Array.isArray(assignments)||assignments.length!==categories.length||
     !assignments.every(i=>Number.isInteger(i)&&i>=0&&i<colors.length))
    throw Error('Assignació de filaments invàlida');
  if(value.auto!==undefined&&(value.auto!==true||colors.length!==8))throw Error('Paleta automàtica invàlida');
  const {protect,sand,preserve}=value;
  if(preserve!==undefined&&(!value.auto||typeof preserve!=='boolean'))throw Error('Política de colors invàlida');
  if(sand!==undefined&&(!value.auto||typeof sand!=='boolean'))throw Error('Prioritat de sorra invàlida');
  const auto={colors,assignments,auto:true};
  if(sand!==undefined)auto.sand=sand;
  if(preserve!==undefined)auto.preserve=preserve;
  if(protect!==undefined){
    if(!value.auto||!Array.isArray(protect)||protect.length>4||new Set(protect).size!==protect.length||
       !protect.every(i=>Number.isInteger(i)&&i>=0&&i<categories.length))throw Error('Prioritats de color invàlides');
    return {...auto,protect};
  }
  return value.auto?auto:{colors,assignments};
}
export function namesFor({colors,assignments}){
  return colors.map((_,i)=>categories.filter((name,j)=>assignments[j]===i).join(', ')||'Filament '+(i+1));
}
export function typesFor({labels,built,canopy,deck,vault}){
  const types=new Uint8Array(labels.length+deck.vertices.length/3+(vault&&!vault.core?vault.vertices.length/3:0));
  for(let i=0;i<labels.length;i++)
    types[i]=built[i]===1?5:built[i]===2?6:canopy[i]?4:labels[i];
  types.fill(5,labels.length);
  if(vault&&!vault.core)types.fill(3,labels.length+deck.vertices.length/3);
  return types;
}
export function printProfile(board){
  const profile=settings(board);
  // Manté també els noms dels volums de les primeres versions.
  return {...profile,names:!board.print&&board.version<9?materials:namesFor(profile)};
}
