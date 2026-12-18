import assert from 'node:assert/strict';
import {board,options,codeAt,side,sampler,sea,family} from './land.js';
import {mesh,stl} from './mesh.js';
import {serialize,deserialize} from './composition.js';
const edges=[t=>[t,0],t=>[1,t],t=>[1-t,1],t=>[0,1-t]];
const reference=new Map();
let comparisons=0,solids=0;
function match(tile){
  const at=sampler(tile);
  for(let d=0;d<4;d++){
    const a=tile.code[d],b=tile.code[(d+1)%4],id=a<=b?a+b:b+a;
    const heights=Array.from({length:81},(_,i)=>Math.fround(at(...edges[d](i/80))));
    if(b<a)heights.reverse();
    if(reference.has(id))assert.deepEqual(heights,reference.get(id),tile.code+' '+tile.kind+' '+d);
    else reference.set(id,heights);
    comparisons++;
  }
}
function check(tile){
  const file=stl(tile),view=new DataView(file.buffer),edges=new Map();
  let volume=0,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const edge=(a,b)=>{
    const x=a.join(),y=b.join(),key=x<y?x+'|'+y:y+'|'+x;
    const info=edges.get(key)??[0,0];info[0]++;info[1]+=x<y?1:-1;edges.set(key,info);
  };
  for(let i=0;i<view.getUint32(80,true);i++){
    const [a,b,c]=[0,1,2].map(j=>[0,1,2].map(k=>{
      const v=view.getFloat32(96+50*i+12*j+k*4,true);
      min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);return v;
    }));
    volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
    edge(a,b);edge(b,c);edge(c,a);
  }
  for(const [id,[n,d]] of edges)assert(n===2&&d===0,'edge '+id);
  assert.deepEqual(min,[0,0,0]);assert.equal(max[0],50);assert.equal(max[1],50);
  assert(volume>10000&&Number.isFinite(volume));solids++;
  console.log(tile.kind,tile.variant,Math.round(volume/100)/10+' cm3',max[2].toFixed(2)+' mm');
  return file;
}
for(let n=0;n<81;n++){
  const code=n.toString(3).padStart(4,'0');
  for(const kind of options(code))for(let variant=1;variant<=15;variant++)match({code,kind,variant});
}
for(const large of [false,true])for(const tile of board(large).tiles)match(tile);
for(const full of [false,true]){
  const b=board(full);
  b.tiles[1].variant=15;
  assert.deepEqual(deserialize(serialize(b)),b);
  assert.deepEqual(deserialize(JSON.stringify(b)),b);
  assert.throws(()=>deserialize(serialize({...b,version:2})));
  assert.throws(()=>deserialize(serialize({...b,grid:[]})));
  b.tiles[1].variant=16;
  assert.throws(()=>deserialize(serialize(b)));
  b.tiles[1].variant=1;
  b.tiles[1].kind='fake';
  assert.throws(()=>deserialize(serialize(b)));
}
for(const tile of board().tiles){
  check(tile);
  if(tile.kind==='badia')for(const v of [7,12])check({...tile,variant:v});
}
assert.equal(reference.size,6);
console.log({comparisons,solids});
