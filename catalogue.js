import {serialize,deserialize} from './composition.js';
import {pieceCode,decodePiece} from './piece-code.js';
import {deflateSync,inflateSync,strToU8,strFromU8} from 'fflate';
import {contextBoard} from './context-recipe.js';
import {readPrint} from './filaments.js';

export function readLot(text){
  const raw=JSON.parse(text);
  if(raw?.format==='terra-a-peces-j1'){
    const b=contextBoard(raw.code,raw.foot);
    if(raw.print)b.print=readPrint(raw.print);
    return b;
  }
  if(raw?.format!=='terra-a-peces-seleccio')return deserialize(text);
  const b=deserialize(JSON.stringify(raw.board));
  if(!Array.isArray(raw.omit)||raw.omit.some(i=>!Number.isInteger(i)||!b.tiles[i])||
    new Set(raw.omit).size!==raw.omit.length||raw.omit.length>=b.tiles.length)throw Error('Selecció invàlida');
  Object.defineProperty(b,'omit',{value:raw.omit});
  return b;
}
export function lotText(board,omit=board.omit){
  return omit?.length?JSON.stringify({format:'terra-a-peces-seleccio',board:JSON.parse(serialize(board)),omit}):serialize(board);
}
export function removeFromLot(lots,idx,i){
  const b=readLot(lots[idx]),omit=[...(b.omit??[]),i];
  if(!b.tiles[i]||b.omit?.includes(i))throw Error('Aquesta peça ja no és al lot.');
  return lots.flatMap((s,k)=>k!==idx?[s]:omit.length===b.tiles.length?[]:[lotText(b,omit)]);
}

const format='terra-a-peces-inventari';
// Les edicions lliures no caben en un índex finit. S'hi inclou el
// context que fixa les juntes, el desguàs i els traçats del veïnat.
export function portableCode(board,i){
  const code=pieceCode(board.tiles[i]);
  if(code.length!==6&&!board.print&&board.foot==='S1C')return code;
  const bytes=deflateSync(strToU8(JSON.stringify([i,JSON.parse(serialize(board))])));
  let binary='';
  for(const byte of bytes)binary+=String.fromCharCode(byte);
  return 'TP1:'+btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
export function restorePiece(text){
  const raw=text.trim();
  if(!raw.startsWith('TP1:'))return decodePiece(raw.toUpperCase().replace(/[\s-]/g,''));
  if(raw.length>400000)throw Error('Codi massa llarg');
  const bytes=Uint8Array.from(atob(raw.slice(4).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  const data=inflateSync(bytes,{out:new Uint8Array(256001)});
  if(data.length>256000)throw Error('Tauler massa gran');
  const [i,config]=JSON.parse(strFromU8(data)),board=readLot(JSON.stringify(config));
  if(!board.modular||!Number.isInteger(i)||!board.tiles[i])throw Error('Posició invàlida');
  return {board,i};
}
export const storageKey='terra-a-peces.lots.1';
export function catalogueJSON(lots){
  return JSON.stringify({format,version:1,lots:lots.map(s=>JSON.parse(s))});
}

// Valida tots els lots abans d'escriure. Una còpia defectuosa no pot
// substituir l'inventari existent ni afegir només una part dels taulers.
export function mergeCatalogue(existing,text){
  const data=JSON.parse(text);
  const incoming=data?.format===format?data.version===1&&data.lots:[data];
  if(!Array.isArray(incoming)||!incoming.length)throw Error('Inventari invàlid');
  const unique=new Set(existing);
  for(const raw of incoming){
    const board=readLot(JSON.stringify(raw));
    if(!board.modular)throw Error('Cal un tauler modular');
    unique.add(lotText(board));
  }
  return [...unique];
}

export function locatePiece(code,current,lots){
  const matches=[];
  function scan(board,lot){
    for(const [i,t] of board.tiles.entries())if(!board.omit?.includes(i)&&pieceCode(t)===code)
      matches.push({lot,i});
  }
  scan(current,-1);
  const active=serialize(current);
  for(const [i,text] of lots.entries())if(text!==active)scan(readLot(text),i);
  return matches;
}
