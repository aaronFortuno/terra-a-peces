import {codeAt, options, side} from './land.js';

const format = 'terra-a-peces';
export function serialize(data) {
  return JSON.stringify({format, version: 1, side, ...data}, null, 2);
}

export function deserialize(text) {
  const raw = JSON.parse(text);
  // El pilot desava la mateixa graella sense capçalera dins del ZIP.
  const legacy = raw && !('format' in raw) && !('version' in raw) && !('side' in raw);
  if (!legacy && (raw.format !== format || raw.version !== 1 || raw.side !== side))
    throw new Error('Versió de tauler incompatible.');
  const {nx, ny, grid, tiles} = raw;
  if (!((nx === 4 && ny === 2) || (nx === 8 && ny === 8)) ||
      !Array.isArray(grid) || grid.length !== ny + 1 ||
      !grid.every(row => Array.isArray(row) && row.length === nx + 1 &&
        row.every(q => ['0','1','2'].includes(q))) ||
      !Array.isArray(tiles) || tiles.length !== nx * ny)
    throw new Error('Tauler invàlid.');
  const checked = tiles.map(({c,r,code,kind,variant}, i) => {
    if (c !== i % nx || r !== Math.floor(i / nx) || code !== codeAt(grid,c,r) ||
        !options(code).includes(kind) || !Number.isInteger(variant) || variant < 1 || variant > 15)
      throw new Error('Peça incompatible.');
    return {code,kind,c,r,variant};
  });
  return {grid, tiles: checked, nx, ny};
}
