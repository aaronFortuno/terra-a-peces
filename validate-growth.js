import assert from 'node:assert/strict';
import {landscape,glacialExample,regionalExample,terraceExample} from './landscape.js';
import {growLandscape,reuseIndices} from './resize.js';
import {serialize,deserialize} from './composition.js';
import {geometry,stl,region} from './mesh.js';
import {fits} from './fits.js';
import {solve} from './hydrology.js';

const reopen=b=>deserialize(serialize(b));
const identical=(a,b)=>assert.equal(Buffer.compare(stl(a),stl(b)),0,'Ha canviat la peça '+a.c+','+a.r);
function joints(b){
  const rims=b.tiles.map(t=>geometry(t).rim);
  for(const [i,t] of b.tiles.entries()){
    for(const [d,j] of [[1,t.c<b.nx-1?i+1:-1],[2,i+b.nx]]){
      if(!rims[j])continue;
      assert(fits(rims[i],rims[j],0,d)&&fits(rims[j],rims[i],0,(d+2)%4),'Junta '+i+' ↔ '+j);
    }
  }
}
const island=landscape('island'),copy=serialize(island);
const north=reopen(growLandscape(island,8,9,0,1));
const west=reopen(growLandscape(north,9,9,1));
const all=reopen(growLandscape(west,10,10));
assert.equal(serialize(island),copy);
assert.deepEqual(all.frame,{x:-1,y:-1,stride:8});
const reused=reuseIndices(island,all),undo=reuseIndices(all,island);
for(const [i,t] of island.tiles.entries()){
  const j=(t.r+1)*10+t.c+1;
  assert.equal(reused[j],i);
  assert.equal(undo[i],j);
  identical(t,all.tiles[j]);
}
identical(region(island,0,2,2),region(all,11,2,2));
joints(all);
assert.throws(()=>growLandscape(island,9,8,2));
assert.throws(()=>growLandscape(island,8,9,0,-1));
assert.throws(()=>growLandscape(all,11,24));
assert.throws(()=>reopen({...west,frame:{...west.frame,stride:0}}));
for(let version=23;version<=36;version++){
  const b=landscape('island',8,8,1,'mixed',version);
  const a=growLandscape(b,9,9,1,1);
  assert.deepEqual(reopen(a),a);
  assert.equal(reuseIndices(b,a).filter(i=>i>=0).length,64);
}

// Comprovem també les regions irregulars, la costa i un tauler al límit de llargada.
for(const b of [glacialExample(),terraceExample(),regionalExample(),landscape('random',8,8,9),landscape('random',8,24,43)]){
  const up=b.ny===24?0:1;
  const a=reopen(growLandscape(b,b.nx+1,b.ny+up,1,up));
  const reused=reuseIndices(b,a);
  for(const [i,t] of b.tiles.entries()){
    const j=(t.r+up)*a.nx+t.c+1;
    if(t.zone||a.tiles[j].singleBeach||reused[j]!==i)identical(t,a.tiles[j]);
  }
}

for(const modular of [true,false]){
  const b=landscape('random',6,6,1,'mountains');
  b.land.fill(1);b.summits={};b.modular=modular;
  b.routes=[[19,13,7,1],[9,8,7],[20,26,25,24],[3,2,1]];
  b.exits={1:{side:'nord',mode:'valley'},24:{side:'oest',mode:'low'}};
  solve(b);
  const a=reopen(growLandscape(reopen(growLandscape(b,7,7,1,1)),8,8,1,1));
  assert.deepEqual(a.routes,[[43,35,27,19,11,3],[29,28,27],[44,52,51,50,49,48],[21,20,19]]);
  for(const t of b.tiles)identical(t,a.tiles[(t.r+2)*8+t.c+2]);
  for(const end of [3,48]){
    const path=a.routes.find(p=>p.at(-1)===end);
    for(const i of path.slice(-2)){
      const {top,bottom}=a.tiles[i].hydro;
      assert.equal(top,bottom);
    }
  }
  if(modular)joints(a);
}
console.log('Ampliació · 64 STL idèntics, juntes en tots dos sentits, regions, costes, rius i reobertura correctes');
