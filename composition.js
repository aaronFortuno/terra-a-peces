import {codeAt, side} from './land.js';
import {choices,refresh} from './terrain.js';
import {basinRows} from './water.js';
import {palette} from './cover.js';
import {restoreLandscape} from './landscape.js';
import {readPrint} from './filaments.js';
import {sourceOf,windowOf} from './crop.js';
import {solve} from './hydrology.js';

const format = 'terra-a-peces';
// Als generadors clàssics, una capa opcional conserva intacta la malla original
// quan s'obre una composició anterior sense acabats.
export function finishBoard(b,forest,colors){
  if(b.version===5){
    b.version=6;b.exits={};
    for(const t of b.tiles)t.revision=6;
  }
  b.forest=forest;b.colors=[...colors];
  for(const t of b.tiles)t.forest=forest;
  return b;
}
export function serialize(data) {
  if(data.worldRecipe)return JSON.stringify(data.worldRecipe);
  if(data.contextCodes)return JSON.stringify({format:'terra-a-peces-inventari',version:1,
    lots:data.contextCodes.map(code=>({format:'terra-a-peces-j1',code,foot:data.foot,print:data.print}))});
  if(data.contextCode)return JSON.stringify({format:'terra-a-peces-j1',code:data.contextCode,foot:data.foot,print:data.print});
  if(data.version>=5){
    const {tiles,...settings}=sourceOf(data);
    // Els lectors que desconeixen l'origen no han de reconstruir una
    // maqueta diferent en silenci. Preservem la revisió exacta del relleu.
    if(data.crop||data.rocks||data.version>=38){
      settings.generator=data.version;settings.version=39;
      if(data.crop)settings.window={x:data.crop.x,y:data.crop.y,nx:data.nx,ny:data.ny};
    }else if(data.frame){settings.generator=data.version;settings.version=37}
    return JSON.stringify({format,side,...settings,tiles:tiles.map(({kind,variant,shore,singleBeach,coastRoad,coverPaint})=>({kind,variant,shore,singleBeach,coastRoad,coverPaint}))},null,data.crop?0:2);
  }
  const {colors,forest,...base}=data;
  const finish=colors?{version:1,colors,forest}:undefined;
  const tiles=base.tiles.map(({hydro,forest,...tile})=>tile);
  return JSON.stringify({format, version: 1, side, ...base,tiles,finish},null,2);
}

export function deserialize(text) {
  const raw = JSON.parse(text);
  const current=raw?.version===39;
  if(current){
    if(!Number.isInteger(raw.generator)||raw.generator<23||raw.generator>48||[37,39].includes(raw.generator))
      throw Error('Versió de relleu incompatible.');
    raw.version=raw.generator;
  }else if(raw?.version===37){
    if(!raw.frame||!Number.isInteger(raw.generator)||raw.generator<23||raw.generator>36)
      throw Error('Versió de relleu incompatible.');
    raw.version=raw.generator;
  }else if(raw?.frame!==undefined)throw Error('Origen del tauler incompatible.');
  if(Number.isInteger(raw?.version)&&raw.version>=5&&(raw.version<=36||current)&&raw.format===format&&
    (raw.version>=23?Number.isInteger(raw.side):raw.side===side)){
    const b=restoreLandscape(raw,current&&!!raw.window);
    if(raw.print!==undefined)b.print=readPrint(raw.print);
    if(b.fields&&raw.print&&!raw.rocks)solve(b);
    if(current&&raw.rocks!==undefined){
      if(!Number.isInteger(raw.rocks)||raw.rocks<1||raw.rocks>16)throw Error('Nombre de filaments invàlid.');
      b.rocks=raw.rocks;solve(b);
    }
    if(current&&raw.window){
      const {x,y,nx,ny}=raw.window;
      return windowOf(b,x,y,nx,ny);
    }
    return b;
  }
  // El pilot desava la mateixa graella sense capçalera dins del ZIP.
  const legacy = raw && !('format' in raw) && !('version' in raw) && !('side' in raw);
  const basin=(raw.version===3||raw.version===4)&&raw.preset==='basin';
  const versioned=raw.version===2||raw.version===3||basin;
  if (!legacy && (raw.format !== format || (!versioned&&raw.version!==1) || raw.side !== side))
    throw new Error('Versió de tauler incompatible.');
  const {nx, ny, grid, tiles} = raw;
  if (!(basin?nx===6&&ny===4:(nx === 4 && ny === 2) || (nx === 8 && ny === 8)) ||
      !Array.isArray(grid) || grid.length !== ny + 1 ||
      !grid.every(row => Array.isArray(row) && row.length === nx + 1 &&
        row.every(q => (versioned?['0','1','2','3','4']:['0','1','2']).includes(q))) ||
      !Array.isArray(tiles) || tiles.length !== nx * ny)
    throw new Error('Tauler invàlid.');
  const checked = tiles.map(({c,r,code,kind,variant}, i) => {
    if (c !== i % nx || r !== Math.floor(i / nx) || code !== codeAt(grid,c,r) ||
        !Number.isInteger(variant) || variant < 1 || variant > 15)
      throw new Error('Peça incompatible.');
    return {code,kind,c,r,variant};
  });
  const data={grid, tiles: checked, nx, ny};
  if(versioned){
    const {preset,seed,edges}=raw;
    if((!basin&&!(nx===4?['demo','alpine','river']:['island','random']).includes(preset))||
       !Number.isInteger(seed)||seed<0||seed>4294967295||!edges||typeof edges!=='object'||Array.isArray(edges))
      throw new Error('Configuració invàlida.');
    if(basin&&(grid.some((row,i)=>row.join('')!==basinRows[i])||Object.keys(edges).length))
      throw new Error('Conca incompatible.');
    Object.assign(data,{version:raw.version,preset,seed,edges:{...edges}});
    if(raw.version===4)data.routes=raw.routes;
    for(const key of Object.keys(edges)){
      const match=/^([hv])([0-8]),([0-8])$/.exec(key);
      if(!match||+match[2]>=nx+(match[1]==='v')||+match[3]>=ny+(match[1]==='h'))throw new Error('Vora invàlida.');
    }
    refresh(data);
    if(Object.keys(edges).length!==Object.keys(data.edges).length)throw new Error('Perfil invàlid.');
  }
  for(const [i,t] of checked.entries()){
    if(t.kind!==tiles[i].kind||!choices(t.code,t.edges,t).includes(t.kind)||
      versioned&&JSON.stringify(t.edges)!==JSON.stringify(tiles[i].edges))throw new Error('Forma incompatible.');
  }
  if(raw.finish){
    const {version,colors,forest}=raw.finish;
    if(version!==1||typeof forest!=='boolean'||!Array.isArray(colors)||colors.length!==palette.length||
      !colors.every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)))throw Error('Acabats invàlids');
    finishBoard(data,forest,colors);
  }
  if(raw.print!==undefined)data.print=readPrint(raw.print);
  return data;
}
// Compara els camps canònics, independentment de l'ordre de les claus del JSON.
export function sameBoard(a,b){
  if(a.version>=5||b.version>=5)return serialize(a)===serialize(b);
  return JSON.stringify(a.print)===JSON.stringify(b.print)&&a.forest===b.forest&&String(a.colors)===String(b.colors)&&a.version===b.version&&a.preset===b.preset&&a.seed===b.seed&&a.tiles.length===b.tiles.length&&
    JSON.stringify(a.routes)===JSON.stringify(b.routes)&&
    a.tiles.every((t,i)=>['code','kind','variant','edges'].every(key=>String(t[key])===String(b.tiles[i][key])));
}
