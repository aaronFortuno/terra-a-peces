import assert from 'node:assert/strict';
import {board,options,sampler,sea} from './land.js';
import {geometry,mesh,region,stl} from './mesh.js';
import {createHash} from 'node:crypto';
import {sampleFor,newBoard,available,choices,lake,refresh} from './terrain.js';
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
  assert.deepEqual(min,[0,0,0]);assert.equal(max[0],50*(tile.cols??1));assert.equal(max[1],50*(tile.rows??1));
  assert(volume>10000&&Number.isFinite(volume));solids++;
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
const digest=createHash('sha256');
for(const b of [board(),board(true)])for(const t of b.tiles)digest.update(stl(t));
assert.equal(digest.digest('hex'),'e3c73fb257e1d96855cde384a67a8b993ac1fc371836e18b372671d50258ca6d');

const profiles=new Map();
function verify(t){
  const sample=sampleFor(t);
  for(let d=0;d<4;d++){
    const a=t.code[d],b=t.code[(d+1)%4],key=[a,b].sort().join('')+t.edges[d];
    const values=Array.from({length:81},(_,i)=>{
      const [z,water]=sample(...edges[d](i/80));
      assert(Number.isFinite(z)&&z>=sea);
      return [Math.fround(z),water];
    });
    if(b<a)values.reverse();
    if(profiles.has(key))assert.deepEqual(values,profiles.get(key),JSON.stringify({key,d,t}));
    else profiles.set(key,values);
    if(a===b)assert.deepEqual(values,values.slice().reverse());
    comparisons++;
  }
}
for(let n=0;n<625;n++){
  const code=n.toString(5).padStart(4,'0'),natural=Array(4).fill('natural');
  for(const kind of choices(code,natural))verify({code,kind,variant:n%15+1,edges:natural});
  for(let d=0;d<4;d++)for(const p of available(code,d).slice(1)){
    const e=natural.slice();e[d]=p;
    for(const kind of choices(code,e))verify({code,kind,variant:15,edges:e});
  }
}
for(const preset of ['demo','alpine','river','island','random']){
  const b=newBoard(preset,124);
  assert.deepEqual(deserialize(serialize(b)),b);
  for(const t of b.tiles)verify(t);
  if(b.nx===4)for(const t of b.tiles)check(t);
}
const m=newBoard('alpine');
const block=region(m,0,2,2);
const lakeTop=geometry(block);
assert.equal(lakeTop.water[80*161+80],1);
let area=0;
for(let i=0;i<lakeTop.water.length;i++)if(lakeTop.water[i]){
  assert.equal(lakeTop.positions[3*i+2],lake);area++;
}
assert(area>1000);
const group=check(block);
assert(!Buffer.from(group).equals(Buffer.from(check({...block,groove:true}))));
// El bloc sencer ha de coincidir amb les quatre superfícies originals.
const marked=geometry({...block,groove:true});
for(const t of block.tiles){
  const single=geometry(t);
  for(let y=0;y<=80;y++)for(let x=0;x<=80;x++){
    const i=x+t.c*80,j=y+t.r*80,k=j*161+i,l=y*81+x;
    const z=single.positions[3*l+2];
    assert.equal(lakeTop.positions[3*k+2],z);
    assert.equal(lakeTop.water[k],single.water[l]);
    const cut=i>0&&i<160&&j>0&&j<160&&(i===80||j===80);
    assert(Math.abs(marked.positions[3*k+2]-z+(cut?.3:0))<.00001);
  }
}
for(const [x,y] of [[2,1],[3,1],[4,1],[1,2],[1,3],[1,4]]){
  const strip=region(newBoard('island'),63,x,y,true);
  assert.equal(strip.tiles.at(-1).c,7);
  assert.equal(strip.tiles.at(-1).r,7);
  check(strip);
}
const blocks=geometry(block),flat=mesh(block);
for(let i=0;i<blocks.indices.length;i++)for(let axis=0;axis<3;axis++)
  assert.equal(blocks.positions[blocks.indices[i]*3+axis],flat[i*3+axis]);
assert.deepEqual(blocks.walls,flat.subarray(blocks.indices.length*3));
const a=newBoard('random',0);
assert.deepEqual(a,newBoard('random',0));assert.notDeepEqual(a.grid,newBoard('random',1234).grid);
for(const seed of [0,542,4294967295]){
  const random=newBoard('random',seed);
  assert.deepEqual(deserialize(serialize(random)),random);
  for(const tile of random.tiles)verify(tile);
}
const r=newBoard('river');
for(const t of r.tiles.slice(0,4)){
  const g=geometry(t);
  for(let i=0;i<81;i++)assert(g.water.some((v,j)=>v&&j%81===i));
}
delete r.edges['v1,0'];assert.deepEqual(refresh(r),[0,1]);
r.edges['v1,0']='vall';
assert.throws(()=>deserialize(serialize(r)));
const bay=newBoard().tiles[1];
const countWater=variant=>geometry({...bay,variant}).water.reduce((a,b)=>a+b,0);
assert(countWater(15)-countWater(1)>1800);
const original=board(true);
assert.deepEqual(stl(region(original,31,1,1)),stl(original.tiles[31]));
console.log({profiles:profiles.size,lakeSamples:area,bay:[countWater(1),countWater(15)]});
console.log({comparisons,solids});
