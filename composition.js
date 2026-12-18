import {codeAt, side} from './land.js';
import {choices,refresh} from './terrain.js';

const format = 'terra-a-peces';
export function serialize(data) {
  return JSON.stringify({format, version: 1, side, ...data}, null, 2);
}

export function deserialize(text) {
  const raw = JSON.parse(text);
  // El pilot desava la mateixa graella sense capçalera dins del ZIP.
  const legacy = raw && !('format' in raw) && !('version' in raw) && !('side' in raw);
  const v2=raw.version===2;
  if (!legacy && (raw.format !== format || (!v2&&raw.version!==1) || raw.side !== side))
    throw new Error('Versió de tauler incompatible.');
  const {nx, ny, grid, tiles} = raw;
  if (!((nx === 4 && ny === 2) || (nx === 8 && ny === 8)) ||
      !Array.isArray(grid) || grid.length !== ny + 1 ||
      !grid.every(row => Array.isArray(row) && row.length === nx + 1 &&
        row.every(q => (v2?['0','1','2','3','4']:['0','1','2']).includes(q))) ||
      !Array.isArray(tiles) || tiles.length !== nx * ny)
    throw new Error('Tauler invàlid.');
  const checked = tiles.map(({c,r,code,kind,variant}, i) => {
    if (c !== i % nx || r !== Math.floor(i / nx) || code !== codeAt(grid,c,r) ||
        !Number.isInteger(variant) || variant < 1 || variant > 15)
      throw new Error('Peça incompatible.');
    return {code,kind,c,r,variant};
  });
  const data={grid, tiles: checked, nx, ny};
  if(v2){
    const {preset,seed,edges}=raw;
    if(!(nx===4?['demo','alpine','river']:['island','random']).includes(preset)||
       !Number.isInteger(seed)||seed<0||seed>4294967295||!edges||typeof edges!=='object'||Array.isArray(edges))
      throw new Error('Configuració invàlida.');
    Object.assign(data,{version:2,preset,seed,edges:{...edges}});
    for(const key of Object.keys(edges)){
      const match=/^([hv])([0-8]),([0-8])$/.exec(key);
      if(!match||+match[2]>=nx+(match[1]==='v')||+match[3]>=ny+(match[1]==='h'))throw new Error('Vora invàlida.');
    }
    refresh(data);
    if(Object.keys(edges).length!==Object.keys(data.edges).length)throw new Error('Perfil invàlid.');
  }
  for(const [i,t] of checked.entries()){
    if(t.kind!==tiles[i].kind||!choices(t.code,t.edges).includes(t.kind)||
      v2&&JSON.stringify(t.edges)!==JSON.stringify(tiles[i].edges))throw new Error('Forma incompatible.');
  }
  return data;
}
// Compara els camps canònics, independentment de l'ordre de les claus del JSON.
export function sameBoard(a,b){
  return a.version===b.version&&a.preset===b.preset&&a.seed===b.seed&&a.tiles.length===b.tiles.length&&
    a.tiles.every((t,i)=>['code','kind','variant','edges'].every(key=>String(t[key])===String(b.tiles[i][key])));
}
