import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {landscape} from './landscape.js';
import {geometry,regions,stl} from './mesh.js';
import {fits} from './fits.js';
import {decodePiece,pieceCode} from './piece-code.js';
import {deserialize,serialize} from './composition.js';
import {mergeCatalogue,readLot,removeFromLot,restorePiece,catalogueJSON} from './catalogue.js';
import {connectors,shuffle} from './shuffle.js';
import {propose,gaps,extraBatch} from './context.js';
import {startStroke,extendStroke,finishStroke} from './strokes.js';
import {bambuProject} from './bambu.js';
import {planAMS} from './ams.js';
import {settings} from './filaments.js';

function solid(t){
  const file=stl(t),v=new DataView(file.buffer),edges=new Map();
  for(let i=0;i<v.getUint32(80,true);i++){
    const p=[0,1,2].map(j=>[0,1,2].map(k=>v.getFloat32(96+50*i+12*j+k*4,true)).join());
    assert.equal(new Set(p).size,3);
    for(let j=0;j<3;j++){
      const a=p[j],b=p[(j+1)%3],key=a<b?a+'|'+b:b+'|'+a;
      const info=edges.get(key)??[0,0];info[0]++;info[1]+=a<b?1:-1;edges.set(key,info);
    }
  }
  for(const [key,[count,sum]] of edges)assert(count===2&&!sum,key);
}
const island=landscape('island',8,8,1,'mixed',48,'regional',70);
const before=serialize(island),t=island.tiles[10],original=geometry(t);
const counts={};
for(const brush of ['wood','crop','grass']){
  const stroke=startStroke('paint',{brush});
  extendStroke(island,stroke,10);
  const b=deserialize(serialize(finishStroke(island,stroke))),tile=b.tiles[10];
  const g=geometry(tile);counts[brush]=g.labels.filter(v=>v===4).length;
  if(brush==='crop')assert(g.features[0].fields>0);
  assert(fits(g.rim,original.rim,0));solid(tile);
  const {board,i}=decodePiece(pieceCode(tile));
  assert.deepEqual(stl(board.tiles[i]),stl(tile));
  const undo=startStroke('paint',{brush:'auto'});extendStroke(b,undo,10);
  assert.deepEqual(stl(finishStroke(b,undo).tiles[10]),stl(t));
}
assert(counts.wood>counts.grass);
const subset=removeFromLot([before],0,10);
assert.deepEqual(mergeCatalogue([],catalogueJSON(subset)),subset);
assert.deepEqual(readLot(subset[0]).omit,[10]);
const print={...island,skipPrint:new Set([10])};
assert.equal(regions(print,1,1).length,63);
assert.equal(planAMS(print,1,1,false,settings(print)).tileColors[10],undefined);

for(const board of [island,landscape('random',10,24,77,'mixed',48,'local',70)]){
  const tiles=[...board.tiles],rims=tiles.map(t=>geometry(t).rim);
  for(const [i,t] of tiles.entries()){
    for(const [d,j] of [[1,i+1],[2,i+board.nx]])if(d===1?t.c+1<board.nx:t.r+1<board.ny){
      assert(fits(rims[i],rims[j],0,d)&&fits(rims[j],rims[i],0,(d+2)%4));
    }
  }
  let seed=3;
  const {items}=shuffle(connectors(rims),board.nx,'',()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
  const state={items,tiles,rims,board};
  // Les dues meitats d'un estuari o delta tenen una secció pròpia.
  // La mateixa recepta ha de funcionar en els quatre sentits.
  for(const [i,tile] of tiles.entries()){
    const mouth=tile.hydro.mouth;
    if(!mouth)continue;
    for(let turn=0;turn<4;turn++){
      const [x,y]=[[0,-1],[1,0],[0,1],[-1,0]][(mouth.edge+turn)%4];
      const other=propose({...state,items:[{x:0,y:0,i,turn}]},x,y,3256);
      assert.equal(other.tiles[0].hydro.mouth.kind,mouth.kind);
      assert.equal(other.tiles[0].hydro.mouth.upper,!mouth.upper);
      if(!turn)solid(other.tiles[0]);
    }
  }
  if(board===island){
    const block=tiles.filter(t=>Math.abs(t.c-3)+Math.abs(t.r-2)===1).map(t=>({x:t.c,y:t.r,i:t.c+8*t.r,turn:0}));
    const full=propose({...state,items:block},3,2,1024);
    solid(full.tiles[0]);
  }
  const made=[];
  for(let j=0;j<3;j++){
    const cell=gaps(items)[0];
    made.push(propose(state,cell.x,cell.y,3256+j));
    const extra=made.at(-1),tile=extra.tiles[0],code=pieceCode(tile);
    assert.equal(code.length,12);
    assert.deepEqual(stl(restorePiece(code).board.tiles[0]),stl(tile));
    solid(tile);
    items.push({...cell,turn:0,i:tiles.length});tiles.push(tile);rims.push(geometry(tile).rim);
  }
  assert.equal(items.length,board.tiles.length+3);
  const batch=extraBatch(made);
  for(const [i,t] of batch.tiles.entries())assert.deepEqual(stl(t),stl(made[i].tiles[0]));
  const file=await bambuProject(batch,1,1,false);
  const zip=unzipSync(new Uint8Array(await file.arrayBuffer()));
  const raw=zip['Metadata/composicio.json']??zip['composicio.json'];
  assert.equal(mergeCatalogue([],strFromU8(raw)).length,3);
  console.log(board.nx+' × '+board.ny+' → '+items.length+' peces · 3 codis reconstruïts i lot verificat');
}
assert.equal(serialize(island),before);
