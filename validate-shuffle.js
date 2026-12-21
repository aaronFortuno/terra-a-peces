import assert from 'node:assert/strict';
import {landscape,terraceExample} from './landscape.js';
import {geometry} from './mesh.js';
import {fits} from './fits.js';
import {connectors,shuffle} from './shuffle.js';

let seed=3;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const delta=[[0,-1],[1,0],[0,1],[-1,0]];
function verify(rims,layout){
  const cells=new Map(),used=new Set();
  let joins=0;
  for(const {x,y,i,turn} of layout.items){
    assert(!used.has(i)&&!cells.has(x+','+y));
    assert(Number.isInteger(turn)&&turn>=0&&turn<4);
    let touches=false;
    for(const [d,[dx,dy]] of delta.entries()){
      const peer=cells.get((x+dx)+','+(y+dy));
      if(!peer)continue;
      const a=rims[i],b=rims[peer.i];
      assert(fits(a,b,(peer.turn+4-turn)%4,(d+4-turn)%4));
      assert(fits(b,a,(turn+4-peer.turn)%4,(d+6-peer.turn)%4));
      touches=true;joins++;
    }
    assert(!used.size||touches,'Cada pas ha d’enllaçar amb el muntatge anterior');
    cells.set(x+','+y,{i,turn});used.add(i);
  }
  assert.equal(used.size,rims.length);
  assert.equal(joins,layout.joins);
}
for(const board of [landscape('island',8,8,1,'mixed',47,'regional',70),terraceExample(47),
    landscape('random',8,24,43,'mixed',47,'regional',70),landscape('random',10,24,77,'mixed',47,'local',70)]){
  const before=JSON.stringify(board);
  const rims=board.tiles.map(t=>geometry(t).rim),types=connectors(rims);
  let previous='',min=Infinity,max=0,irregular=false;
  for(let n=0;n<12;n++){
    const layout=shuffle(types,board.nx,previous,random);
    assert(layout);assert.notEqual(layout.id,previous);
    previous=layout.id;
    verify(rims,layout);
    min=Math.min(min,layout.joins);max=Math.max(max,layout.joins);
    irregular||=layout.w*layout.h>rims.length;
  }
  assert(irregular);
  assert.equal(JSON.stringify(board),before);
  console.log(board.nx+' × '+board.ny+' · 12 barreges · '+min+'–'+max+' unions verificades en tots dos sentits');
}
// Si no hi ha cap veïna vàlida, no retornem un muntatge parcial.
const locked=Array.from({length:4},(_,i)=>Array.from({length:4},()=>({
  profile:Int32Array.from([0,i*100,0,500000,i*100,0]),flow:''
})));
assert.equal(shuffle(connectors(locked),2,'',random),null);
