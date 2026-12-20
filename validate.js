import {Ray,Vector3} from 'three';
import {startStroke,extendStroke,finishStroke,between} from './strokes.js';
import {surface} from './mesh.js';
import assert from 'node:assert/strict';
import {board,options,sampler,sea} from './land.js';
import {geometry,mesh,region,regions,stl} from './mesh.js';
import {scales,canLink} from './places.js';
import {normalDensity} from './networks.js';
import {landscapeSampler,landscape,paint,sceneType,glacialExample,terraceExample,landformsExample,regionalExample} from './landscape.js';
import {terraces} from './terraces.js';
import {resizeLandscape,growLandscape,reuseIndices} from './resize.js';
import {sideOf,intervals} from './sizes.js';
import {lakeShore} from './glacial.js';
import {lakeSurface} from './lake.js';
import {noise} from './water.js';
import {arid,sand} from './landforms.js';
import {payload} from './analytics.js';

// Només viatgen categories conegudes, ni fitxers ni dades del disseny.
{
  const page=payload('event',{url:'/?seed=12#x',referrer:'extern'});
  assert.equal(page.url,'/');
  assert(!('referrer' in page));
  assert.equal(payload('identify',{name:'descarrega'}),false);
  assert.equal(payload('event',{name:'edita_paisatge',data:{tipus:'lliure'}}),false);
  assert.deepEqual(payload('event',{name:'descarrega',data:{tipus:'3mf',fitxer:'nom.3mf'}}),
    {...page,name:'descarrega',data:{tipus:'3mf'}});
}
import {bounds,convertZone,selectionBox} from './zones.js';
import {createHash} from 'node:crypto';
import {sampleFor,newBoard,available,choices,lake,refresh} from './terrain.js';
import {printParts} from './print-parts.js';
import {outerLayers} from './layers.js';
import {skin,surfaceType} from './cover.js';
import {desertDistance,woodland} from './biomes.js';
import {defaults,printProfile,typesFor} from './filaments.js';
import {planAMS,choosePalette,coverage} from './ams.js';
import {bambuProject,plateLayout} from './bambu.js';
import {unzipSync,strFromU8} from 'fflate';
import {finishBoard,serialize,deserialize} from './composition.js';
import {courses,pond,reaches} from './water.js';
import {setRoutes,solve,canAdd,connectShore} from './hydrology.js';
import {edgeCode,edgeCodes,fits,rimOf,optionsFor,mate} from './fits.js';
import {indexTile,reuse,searchEdge,nextVariant} from './inventory.js';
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
  assert.deepEqual(min,[0,0,0]);assert.equal(max[0],sideOf(tile)*(tile.cols??1));assert.equal(max[1],sideOf(tile)*(tile.rows??1));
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
const digest2=createHash('sha256');
for(const preset of ['demo','island','alpine','river','random']){
  for(const t of newBoard(preset,542,2).tiles)digest2.update(stl(t));
  const b=newBoard(preset,124,2);
  assert.deepEqual(deserialize(serialize(b)),b);
  for(const t of b.tiles)verify(t);
  if(b.nx===4)for(const t of b.tiles)check(t);
}
assert.equal(digest2.digest('hex'),'9cfd0d93da6f40fcd45435a2fcdbe7807da931c3fab48665da528afc58572dc2');
profiles.clear();
for(let n=0;n<625;n++){
  const code=n.toString(5).padStart(4,'0');
  for(let d=0;d<4;d++)for(const p of available(code,d)){
    const tile={code,edges:Array(4).fill('natural'),revision:3,c:n%5,r:n%3,variant:n%15+1};
    tile.edges[d]=p;
    for(const kind of choices(code,tile.edges,tile))verify({...tile,kind});
  }
}
for(const preset of ['demo','island','alpine','river','random']){
  const b=newBoard(preset,124);
  assert.deepEqual(deserialize(serialize(b)),b);
  for(const t of b.tiles)verify(t);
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
// Recorre la malla real, des del mar en sentit invers. No permet salts,
// diagonals ni passos per terra i no tolera cap contrapendent.
function drainage(board,solidsToo){
  const resolution=intervals(board),width=board.nx*resolution+1,total=width*(board.ny*resolution+1);
  const z=new Float32Array(total),wet=new Uint8Array(total),ports=new Set();
  const index=(x,y)=>Math.round(y*resolution)*width+Math.round(x*resolution);
  for(const t of board.tiles){
    const g=geometry(t);
    if(t.zone?.kind==='fjord'&&t.revision>=36){
      // L'extrem interior també ha d'arribar al mar per la malla real.
      const {x,y,w,h,side,lane}=t.zone;
      const cx=x+[lane,.5,lane,w-.5][side],cy=y+[h-.5,lane,.5,lane][side];
      if(t.c===Math.floor(cx)&&t.r===Math.floor(cy))ports.add(index(cx,cy));
    }
    if(solidsToo)check(t);
    for(let j=0;j<=resolution;j++)for(let i=0;i<=resolution;i++){
      const local=j*(resolution+1)+i,k=(t.r*resolution+j)*width+t.c*resolution+i;
      const h=g.positions[3*local+2];
      if(z[k]){
        assert.equal(h,z[k],'salt a la vora '+[t.kind,t.c,t.r,i,j]);
        assert.equal(g.water[local],wet[k],'canvi de material a la vora');
        comparisons++;
      }
      z[k]=h;wet[k]=g.water[local];
      if(t.lake&&wet[k])ports.add(k);
    }
    const mouth=t.hydro?.mouth;
    if(mouth&&!mouth.upper){
      // La comprovació de desguàs també arrenca als canals laterals.
      for(const q of mouth.kind==='delta'?[-.151,0,.151]:[0]){
        const [u,v]=edges[mouth.edge](.5+q);
        const k=index(t.c+u,t.r+v);
        assert(wet[k]&&z[k]===Math.fround(mouth.h));
        ports.add(k);
      }
    }
    for(const path of reaches(t)){
      assert.equal(path.grade(0),path.a[2]);
      assert(Math.abs(path.grade(1)-path.b[2])<1e-10);
      for(let i=1;i<=200;i++)assert(path.grade(i/200)<=path.grade((i-1)/200));
      if(t.kind==='cascada'&&!t.lake)assert(path.grade(.43)-path.grade(.535)>.85*(path.a[2]-path.b[2]));
    }
    const pool=pond(t);
    if(pool){
      const [x,y,h,rx,ry]=pool;
      const shore=t.revision>=18?lakeShore(t):null;
      for(let j=0;j<=resolution;j++)for(let i=0;i<=resolution;i++){
        if(shore?shore(i/resolution,j/resolution)>0:Math.hypot((i/resolution-x)/rx,(j/resolution-y)/ry)>.65)continue;
        const k=j*(resolution+1)+i;
        assert.equal(g.water[k],1);assert.equal(g.positions[3*k+2],Math.fround(h));
        if(shore&&courses(t).length)ports.add(index(t.c+i/resolution,t.r+j/resolution));
      }
    }
    for(const [x,y,h] of courses(t).flat()){
      const k=index(x,y);
      assert.equal(wet[k],1);
      assert(Math.abs(z[k]-h)<.01,'cota incorrecta '+[x,y,z[k],h]);
      ports.add(k);
    }
  }
  const queue=[],seen=new Uint8Array(total);
  if(board.land){
    for(const i of Object.keys(board.exits??{})){
      const [x,y,h]=courses(board.tiles[i]).at(-1)[1];
      assert(x===0||x===board.nx||y===0||y===board.ny);
      const k=index(x,y);assert.equal(z[k],Math.fround(h));assert(wet[k]);
      queue.push(k);seen[k]=1;
    }
    for(let i=0;i<total;i++)if((i<width||i>=total-width||i%width===0||i%width===width-1)&&wet[i]&&z[i]===Math.fround(sea)){
      queue.push(i);seen[i]=1;
    }
  }else{
    const end=index(6,board.routes?Math.floor(board.routes[0].at(-1)/6)+.5:2.5);
    assert.equal(z[end],Math.fround(sea));assert.equal(wet[end],1);
    queue.push(end);seen[end]=1;
  }
  for(let i=0;i<queue.length;i++){
    const k=queue[i];
    for(const n of [k-width,k+width,k-1,k+1]){
      if(!wet[n]||seen[n]||z[n]<z[k]||Math.abs(n%width-k%width)>1)continue;
      seen[n]=1;queue.push(n);
    }
  }
  if(board.routes)assert(ports.size>=new Set(board.routes.flat()).size);
  else assert.equal(ports.size,14);
  for(const k of ports)assert(seen[k],'connexió tallada a '+[k%width/resolution,Math.floor(k/width)/resolution]);
}
const basin=newBoard('basin',1,3);
assert.deepEqual(deserialize(serialize(basin)),basin);
drainage(basin,true);
for(let v=1;v<=15;v++){
  for(const t of basin.tiles)t.variant=v;
  drainage(basin,false);
}
// Amb el meandre tancat, la llengua de terra ha de continuar unida a la riba.
for(const i of [15,16])for(let variant=1;variant<=15;variant++){
  const {water}=geometry({...basin.tiles[i],kind:'llacada',variant});
  const step=variant%2?81:-81;
  for(let k=40*81+40;k>=0&&k<water.length;k+=step)assert(!water[k],'coll de meandre tallat');
}
for(const i of [7,8]){
  basin.tiles[i].kind='riu';
  drainage(deserialize(serialize(basin)),false);
}
for(const kind of ['riu','meandre','llacada']){
  basin.tiles[15].kind=kind;
  basin.tiles[16].kind=kind;
  drainage(basin,false);
}
basin.tiles[1].kind='mar';assert.throws(()=>deserialize(serialize(basin)));
const free=newBoard('basin');
drainage(free,true);
assert.deepEqual(deserialize(serialize(free)),free);
assert(!serialize(free).includes('hydro'));
for(const routes of [[],[[0,1]],[[0,1,1,2,3,4,5]],[[4,5,6,7,8,9,10,11]],[[0,4,5]],[[4,5],[9,10,11]],[[4,5],[3,4],[2,3,4]],[[4,5],[5,4]],[[4,5],[10,3]],[[4,5],[28,4]],[[4,5],[10,4],[10,4]]]){
  assert.throws(()=>setRoutes(free,routes,true));
  assert.throws(()=>deserialize(serialize({...free,routes})));
}
assert(!canAdd([], [6], 1));assert(!canAdd([], [6,7], 6));
const networks=[
  [[0,1,7,8,9,10,11],[18,19,13,14,8],[21,15,14]],
  [[0,1,2,3,4,5],[6,7,8,2],[9,8],[14,8],[13,7],[20,14]],
  [[4,3,2,1,0,6,7,8,9,10,16,15,14,13,12,18,19,20,21,22,23]],
  [[0,6,12,18,19,13,7,1,2,8,14,20,21,15,9,3,4,10,16,17]],
  [[22,23],[16,22],[21,22],[15,16]]
];
for(const [k,routes] of networks.entries()){
  const b=setRoutes(free,routes,true);
  for(let v=1;v<=15;v++){
    for(const [i,t] of b.tiles.entries()){
      t.variant=(v+i)%15+1;
      const options=t.hydro.forms;
      if(options.length)t.kind=options[(v+i)%options.length];
    }
    solve(b);
    for(const path of routes)for(let i=0;i<path.length-1;i++){
      const a=b.tiles[path[i]].hydro,bottom=b.tiles[path[i+1]].hydro;
      assert(a.top>a.bottom);assert.equal(a.bottom,bottom.top);
    }
    assert.deepEqual(deserialize(serialize(b)),b);
    try{drainage(b,false)}catch(err){console.error({k,v});throw err}
  }
}
const waterfall=setRoutes(free,networks[0],true);
const previous=waterfall.tiles[1].hydro;
waterfall.tiles[1].kind='cascada';solve(waterfall);
assert(waterfall.tiles[1].hydro.top-waterfall.tiles[1].hydro.bottom>previous.top-previous.bottom);
const crossing=region(waterfall,0,2,2);
const plainBlock=geometry(crossing),grooved=geometry({...crossing,groove:true});
for(let i=0;i<grooved.water.length;i++)if(grooved.water[i])assert.equal(grooved.positions[3*i+2],plainBlock.positions[3*i+2]);
check({...crossing,groove:true});
const original=board(true);
const island=landscape('island',8,8,1,'island',6);
assert.deepEqual(deserialize(serialize(island)),island);
drainage(island,false);
// Quatre orientacions, amb tres canals separats al delta i un sol canal ample a l'estuari.
for(const kind of ['delta','estuari','desembocadura']){
  const b=structuredClone(island);
  const mouths=b.tiles.filter(t=>t.hydro.forms.includes('delta'));
  assert.equal(mouths.length,4);
  for(const t of mouths)t.kind=kind;
  solve(b);drainage(b,false);
  for(const t of mouths){
    const {water}=geometry(t),[x,y]=t.hydro.segments[0][0];
    const samples=Array.from({length:81},(_,i)=>water[
      x===t.c?i*81+24:x===t.c+1?i*81+56:y===t.r?24*81+i:56*81+i]);
    // Exclou la mar oberta a banda i banda de la plana deltaica.
    if(kind==='delta')assert.equal(samples.slice(20,61).join('').match(/1+/g)?.length,3);
    if(kind==='estuari')assert(samples.reduce((a,b)=>a+b)>24);
  }
}
const plus=paint(island,8,1);
const extra=setRoutes(plus,[...plus.routes,[8,0]]);
assert.deepEqual(extra.tiles[20].hydro.segments,island.tiles[20].hydro.segments);
drainage(extra,false);
assert.throws(()=>paint(island,24,1));assert.throws(()=>paint(island,27,0));
assert.throws(()=>setRoutes(island,[...island.routes,[17,24]]));
assert.throws(()=>setRoutes(island,[...island.routes,[17,25,24]]));
for(const size of [0,3,25,4.5])assert.throws(()=>landscape('random',size,5));
const alpine=landscape('random',6,9,119,'mountains');
assert(!alpine.land.includes(0));
const bayTile=paint(alpine,20,0);
assert.throws(()=>setRoutes(bayTile,[[19,20]]));
const carved=paint(paint(paint(bayTile,21,0),22,0),23,0);
const coastBoard=setRoutes(carved,[[6,12,18,19,20],[30,24,18]]);
drainage(coastBoard,false);
assert.throws(()=>paint(coastBoard,22,1));
const valley=landscape('random',8,6,22,'mountains',20);
valley.summits={};valley.land.fill(2);valley.land.fill(1,16,24);solve(valley);
const route=[[16,17,18,19,20,21,22,23],[2,10,18],[15,23]];
for(const mode of ['valley','low']){
  const b=setRoutes(valley,route,false,{23:{side:'est',mode}});
  assert.deepEqual(deserialize(serialize(b)),b);
  assert.equal(b.tiles[23].kind,'sortida');
  assert(Math.abs(b.tiles[23].hydro.bottom-(mode==='low'?4.6:5.25))<1e-6);
  for(const i of route[0]){
    const {top,bottom}=b.tiles[i].hydro;assert(top>bottom);
    if(mode==='low')assert(Math.abs(top-bottom-.08)<1e-6);
  }
  drainage(b,false);
}
for(const [path,side] of [[[9,1],'nord'],[[9,8],'oest'],[[33,41],'sud'],[[6,7],'est'],[[6,7],'nord']])
  drainage(setRoutes(valley,[path],false,{[path.at(-1)]:{side,mode:'valley'}}),false);
assert.throws(()=>setRoutes(valley,route,false,{23:{side:'sud',mode:'low'}}));
assert.throws(()=>setRoutes(valley,[[16,17]],false,{17:{side:'est',mode:'low'}}));
assert.throws(()=>setRoutes(valley,route,false,{23:{side:'est',mode:'unknown'}}));
const rectangular=landscape('random',9,7,341,'peninsula');
assert.deepEqual(deserialize(serialize(rectangular)),rectangular);
assert.deepEqual(rectangular,landscape('random',9,7,341,'peninsula'));
assert.equal(new Set([0,1,2,3].map(seed=>sceneType(landscape('random',8,8,seed,'mixed',24)))).size,4);
assert.equal(sceneType(landscape('random',8,8,1)),'mixed');
for(const [x,y] of [[1,1],[2,3],[4,3],[4,4]]){
  const chunks=regions(rectangular,x,y);
  assert.equal(chunks.length,Math.ceil(9/x)*Math.ceil(7/y));
  assert.deepEqual(chunks.flatMap(c=>c.tiles).map(t=>t.r*9+t.c).sort((a,b)=>a-b),rectangular.tiles.map((_,i)=>i));
  for(const part of chunks)assert(part.cols<=x&&part.rows<=y);
}
assert.throws(()=>regions(island,0,2));
assert.equal(regions(island,4,4).length,4);
for(const part of regions(island,4,4)){
  const g=geometry(part);
  for(const t of part.tiles){
    const single=geometry(t);
    for(let y=0;y<=80;y++)for(let x=0;x<=80;x++){
      const a=((t.r-part.r)*80+y)*(g.nx+1)+(t.c-part.c)*80+x,b=81*y+x;
      assert.equal(g.positions[3*a+2],single.positions[3*b+2]);
      assert.equal(g.water[a],single.water[b]);
      assert.equal(g.labels[a],single.labels[b]);
      if(g.water[a]||!x||!y||x===80||y===80)assert.equal(g.canopy[a],0);
    }
  }
}
check(regions(island,4,4)[0]);check(regions(rectangular,4,3,true).at(-2));
assert.deepEqual(stl(region(original,31,1,1)),stl(original.tiles[31]));
const old=landscape('island',8,8,1,'island',5);
assert.deepEqual(deserialize(serialize(old)),old);
const classic=finishBoard(newBoard('demo'),true,island.colors);
assert.deepEqual(deserialize(serialize(classic)),classic);
assert.throws(()=>deserialize(serialize({...island,colors:['#ffffff']})));
let crowns=0;
for(const t of island.tiles){
  const g=geometry(t),bare=geometry(old.tiles[t.r*8+t.c]);
  for(let k=0;k<g.water.length;k++){
    if(g.canopy[k]>0)crowns++;
    assert.equal(g.positions[3*k+2],Math.fround(bare.positions[3*k+2]+g.canopy[k]));
  }
}
assert(crowns>100);
for(const size of [1,2,4]){
  const plates=plateLayout(island,size,size);assert.equal(plates.length,4);
  assert(plates.every(blocks=>blocks.length===16/(size*size)));
}
function checkPart({vertices:v,faces:f}){
  const count=v.length/3,edges=new Set();
  let volume=0;
  for(let i=0;i<f.length;i+=3){
    for(let j=0;j<3;j++){
      const a=f[i+j],b=f[i+(j+1)%3];
      assert(a!==b&&a>=0&&a<count&&!edges.has(a*count+b));
      edges.add(a*count+b);
    }
    const a=3*f[i],b=3*f[i+1],c=3*f[i+2];
    volume+=((v[b]-v[a])*(v[c+1]-v[a+1])-(v[b+1]-v[a+1])*(v[c]-v[a]))*(v[a+2]+v[b+2]+v[c+2])/6;
  }
  for(const k of edges)assert(edges.has((k%count)*count+Math.floor(k/count)));
  assert(volume>0);solids++;return volume;
}
for(const area of [region(island,18,2,2),region(island,24,2,1,true),classic.tiles[0]]){
  const g=geometry(area);
  let volume=0;
  for(let i=0;i<g.indices.length;i++)volume+=g.positions[3*g.indices[i]+2]*(.625**2)/6;
  // A cada costat de 50 mm es resta una mitja ranura trapezoïdal de la base.
  volume-=2*((area.cols??1)+(area.rows??1))*6*(6.6+12)/2*2.6;
  const printed=Array.from(printParts(area),checkPart).reduce((a,b)=>a+b,0);
  assert(Math.abs(volume-printed)<.01,'volum multicolor');
}
// v7. Cap pas de carretera pot dependre del sentit en què s'imprimeix el bloc.
function checkNetwork(b){
  assert.deepEqual(deserialize(serialize(b)),b);
  const geos=b.tiles.map(t=>geometry(t));
  let road=0,roofs=0;
  for(const [i,t] of b.tiles.entries()){
    const g=geos[i];
    if(t.town)assert(g.counts[0]>0);
    for(let k=0;k<g.built.length;k++){
      if(!g.built[k])continue;
      assert(!g.water[k]&&!g.canopy[k]);assert.equal(g.labels[k],0);
      if(g.built[k]===1)road++;else roofs++;
    }
    for(const delta of [1,b.nx]){
      if(delta===1?t.c===b.nx-1:t.r===b.ny-1)continue;
      const other=geos[i+delta];let count=0;
      for(let j=0;j<=80;j++){
        const a=delta===1?81*j+80:81*80+j,c=delta===1?81*j:j;
        assert.equal(g.positions[3*a+2],other.positions[3*c+2]);
        for(const key of ['water','labels','built'])assert.equal(g[key][a],other[key][c]);
        if(g.built[a]){assert.equal(g.built[a],1);count++}
        comparisons++;
      }
      assert.equal(count>0,b.roads.some(([a,c])=>a===i&&c===i+delta));
    }
  }
  for(const block of regions(b,4,4)){
    const g=geometry(block);
    for(const t of block.tiles){
      const single=geos[t.r*b.nx+t.c];
      for(let y=0;y<=80;y++)for(let x=0;x<=80;x++){
        const a=((t.r-block.r)*80+y)*(g.nx+1)+(t.c-block.c)*80+x,c=y*81+x;
        assert.equal(g.positions[3*a+2],single.positions[3*c+2]);
        assert.equal(g.labels[a],single.labels[c]);assert.equal(g.built[a],single.built[c]);
      }
    }
  }
  return {road,roofs};
}
let prior;
for(const scale of Object.keys(scales)){
  const demo=landscape('island',8,8,1,'mixed',7,scale);
  assert.equal(demo.tiles.filter(t=>t.kind==='font').length,4);
  for(const t of demo.tiles.filter(t=>t.kind==='font'))assert(!pond(t));
  assert(pond(demo.tiles[28]));
  const size=checkNetwork(demo);
  if(prior)assert(size.road<prior.road&&size.roofs<prior.roofs);
  prior=size;
  drainage(demo,false);
  const inland=landscape('basin',6,4,1,'continent',7,scale);
  drainage(inland,false);
  checkNetwork(inland);
  const test=region(demo,41,2,1,true);
  check(test);
  for(const part of printParts(test))checkPart(part);
}
// Un tauler v7 ha de poder reimprimir les carreteres amb els guals originals.
const legacy=createHash('sha256');
for(const t of landscape('island',8,8,1,'mixed',7).tiles.filter(t=>t.links.length))legacy.update(stl(t));
assert.equal(legacy.digest('hex'),'780fca0a48d245cf9833db88c93f531a451b9bd0c67122029594b00798fa9012');

for(const scale of Object.keys(scales)){
  const demo=landscape('island',8,8,1,'mixed',8,scale);
  checkNetwork(demo);
  drainage(demo,false);
  const crossings=[];
  for(const [i,t] of demo.tiles.entries()){
    if(!t.links.length)continue;
    const g=geometry(t),bare=geometry({...t,links:[],town:null});
    assert.deepEqual(g.water,bare.water);
    for(let k=0;k<g.water.length;k++)if(g.water[k]){
      assert.equal(g.positions[3*k+2],bare.positions[3*k+2]);
      assert.equal(g.labels[k],1);
    }
    for(const {at,lo,hi,half,level} of g.bridges){
      crossings.push(i);
      for(let w=-half;w<=half;w++){
        let water=false;
        for(let s=lo;s<=hi;s++){
          const k=at(s,w),h=g.positions[3*k+2];
          if(g.water[k]){
            assert(level-.96-h>=.99999,'pas lliure sobre el riu');water=true;
          }
          if(s===lo||s===hi){
            assert.equal(h,level);
            const next=at(s+(s===lo?-1:1),w);
            assert.equal(g.positions[3*next+2],level,'unió sense graó');
          }
        }
        assert(water);
      }
    }
    if(!g.bridges.length)continue;
    check(t);
    const printed=Array.from(printParts(t),checkPart).reduce((a,b)=>a+b,0);
    const v=mesh(t);
    let volume=0;
    for(let j=0;j<v.length;j+=9)
      volume+=((v[j+3]-v[j])*(v[j+7]-v[j+1])-(v[j+4]-v[j+1])*(v[j+6]-v[j]))*(v[j+2]+v[j+5]+v[j+8])/6;
    assert(Math.abs(volume-printed)<.01,'volum del pont en STL i 3MF');
  }
  assert.deepEqual(crossings,[25,37,51]);
}
const current=landscape('island');
// v9 conserva la reimpressió v8. El paisatge canvia de gra a les tres
// escales, sense canviar la xarxa ni introduir discontinuïtats als límits.
const fords8=createHash('sha256');
for(const t of landscape('island',8,8,1,'mixed',8).tiles.filter(t=>t.links.length))fords8.update(stl(t));
assert.equal(fords8.digest('hex'),'6ee2c2f1a2e232bd0fe1a4c1decd21eac5c4ecc9d6782a6cd551755a74c3c83f');
let roughness=0,treePeak=Infinity;
for(const scale of ['local','regional','continental']){
  const b=landscape('island',8,8,1,'mixed',9,scale);
  checkNetwork(b);drainage(b,false);
  assert.deepEqual(b.routes,current.routes);
  const mountain=geometry({...b.tiles[19],forest:false});
  let variation=0;
  for(let j=1;j<80;j++)for(let i=1;i<80;i++){
    const k=3*(j*81+i)+2,p=mountain.positions;
    variation+=Math.abs(p[k-3]-2*p[k]+p[k+3]);
  }
  assert(variation>roughness);roughness=variation;
  let peak=0;
  const types=new Set();
  for(const [i,t] of b.tiles.entries()){
    const g=geometry(t);
    for(const type of typesFor(g))types.add(type);
    if([25,37,51].includes(i)){
      assert(g.bridges.length===1&&g.bridges[0].gap>=.99999);
      check(t);
    }
    peak=Math.max(peak,...g.canopy);
  }
  assert.equal(types.size,8);assert(peak>0&&peak<treePeak);treePeak=peak;
  const basin=landscape('basin',6,4,1,'continent',9,scale);
  checkNetwork(basin);drainage(basin,false);
}
// La v9 ha de conservar fins i tot les diagonals i les parets dels STL.
const local9=createHash('sha256');
for(const t of landscape('island',8,8,1,'mixed',9,'local').tiles)local9.update(stl(t));
assert.equal(local9.digest('hex'),'1c68f05542b51f28214e70a44b1ec2a91ee3fb83bcb01d68e9a8da2cbe6f7ae0');

// Compara també els punts nous de les ribes i les capçades entre peces
// generades per separat. Els quatre costats segueixen el sentit horari.
function refinedBorder(g,d){
  const points=[],p=g.positions;
  for(let i=0;i<g.labels.length;i++){
    const x=p[3*i],y=p[3*i+1];
    if((d%2?x:y)!==(d<2?50:0))continue;
    points.push([d%2?y:x,p[3*i+2],g.labels[i],g.water[i]]);
  }
  return points.sort(([a],[b])=>d===1||d===2?b-a:a-b);
}
for(const scale of Object.keys(scales)){
  const b=landscape('island',8,8,1,'mixed',10,scale);
  assert.deepEqual(deserialize(serialize(b)),b);
  const borders=b.tiles.map(t=>{
    const g=geometry(t),p=g.positions;
    for(let i=0;i<g.indices.length;i+=3){
      const a=g.indices[i]*3,b=g.indices[i+1]*3,c=g.indices[i+2]*3;
      assert((p[b]-p[a])*(p[c+1]-p[a+1])>(p[c]-p[a])*(p[b+1]-p[a+1]),'triangle invertit');
    }
    return [0,1,2,3].map(d=>refinedBorder(g,d));
  });
  let shores=0,crowns=0;
  for(const [i,t] of b.tiles.entries())for(const d of [1,2]){
    if(d===1?t.c===7:t.r===7)continue;
    const edge=borders[i][d];
    assert.deepEqual(edge,borders[i+(d===1?1:8)][(d+2)%4].reverse());
    for(let j=1;j<edge.length;j++){
      const [x,z,label,wet]=edge[j],[prev,h,,w]=edge[j-1];
      if(wet!==w){
        assert(Math.abs(x-prev)<.051&&z===h,'franja estreta al nivell de l’aigua');
        shores++;
      }
      if(label===4&&x%.625!==0)crowns++;
    }
  }
  assert(shores>0);assert.equal(crowns>0,scale==='local');
  if(scale==='local'){
    checkNetwork(b);drainage(b,false);
    for(const area of [b.tiles[25],b.tiles[37],b.tiles[51],region(b,25,2,1)]){
      check(area);
      for(const part of printParts(area,defaults(8)))checkPart(part);
    }
  }
}
const local10=createHash('sha256');
for(const t of landscape('island',8,8,1,'mixed',10,'local').tiles)local10.update(stl(t));
assert.equal(local10.digest('hex'),'e2170b7beac94834f6dfcfd7c9bacef39e8276df857e7412113ec4f7b10f6419');
// En v11 comparem els marges nous, inclòs el tipus de superfície, i les
// cares visibles amb els volums del 3MF quan comparteixen filament.
for(const scale of Object.keys(scales)){
  const b=landscape('island',8,8,1,'mixed',11,scale);
  const borders=b.tiles.map(t=>{
    const g=geometry(t);
    g.labels=typesFor(g).slice(0,g.water.length);
    return [0,1,2,3].map(d=>refinedBorder(g,d));
  });
  let roads=0,woods=0;
  for(const [i,t] of b.tiles.entries())for(const d of [1,2]){
    if(d===1?t.c===7:t.r===7)continue;
    const edge=borders[i][d];
    assert.deepEqual(edge,borders[i+(d===1?1:8)][(d+2)%4].reverse());
    for(let j=1;j<edge.length;j++){
      const [x,z,type]=edge[j],[prev,h,other]=edge[j-1];
      if(type===other||type===1||other===1)continue;
      if(type===5||other===5){
        assert(Math.abs(x-prev)<.05&&h===z,'marge pla de la calçada');
        roads++;
      }else if(type===4||other===4){
        assert(Math.abs(x-prev)<.05,'vora del bosc');
        woods++;
      }
    }
  }
  assert(roads>0&&woods>0);
  if(scale!=='local')continue;
  checkNetwork(b);drainage(b,false);
  for(const area of [b.tiles[25],b.tiles[37],b.tiles[51],region(b,25,2,1)]){
    check(area);
    const layers=outerLayers(geometry(area,80,skin)),parts=[...printParts(area,defaults(4))];
    assert.equal(parts.length,layers.length+1);
    assert(layers.some(l=>l.type===5)&&layers.some(l=>l.type===4));
    for(const layer of layers){
      const p=parts.find(p=>p.name===layer.name);
      assert.equal(p.id,defaults(4).assignments[layer.type]);
      checkPart(p);
      const key=(pts,i)=>pts.slice(i*3,i*3+3).join();
      const vertices=new Set();
      for(let j=0;j<p.vertices.length/3;j++)vertices.add(key(p.vertices,j));
      for(const index of new Set(layer.faces))assert(vertices.has(key(layer.vertices,index)),'vèrtex del visor fora del 3MF');
    }
  }
}
const local11=createHash('sha256');
for(const t of landscape('island',8,8,1,'mixed',11,'local').tiles)local11.update(stl(t));
assert.equal(local11.digest('hex'),'f8b1d9332fa00b513330115cdcfcbc4bd92f874144e15448be45bdc9f13b3709');
for(const [scale,width] of [['local',2.9],['regional',1.6],['continental',.9]]){
  const b=landscape('island',8,8,1,'mixed',12,scale);
  assert.deepEqual(deserialize(serialize(b)),b);
  const bridges=[],details={stream:0,path:0,farm:0};
  const borders=b.tiles.map((t,i)=>{
    const g=geometry(t),p=g.positions;
    for(const {at,lo,hi,half,vertical,level,gap} of g.bridges){
      bridges.push(i);
      assert(gap>=.99999);
      const axis=vertical?0:1;
      for(const s of [lo,hi]){
        const span=p[3*at(s,half)+axis]-p[3*at(s,-half)+axis];
        assert(Math.abs(span-width)<1e-5,'amplada de l’estrep');
        for(let w=-half;w<=half;w++){
          assert.equal(p[3*at(s,w)+2],level);
          const next=at(s+(s===lo?-1:1),w);
          if(g.built[next]===1)assert.equal(p[3*next+2],level,'graó a la rampa');
        }
      }
      check(t);
      for(const part of printParts(t,defaults(8)))checkPart(part);
    }
    const info=g.features[0];
    for(const k of Object.keys(details))if(info?.[k])details[k]++;
    if(info?.stream){
      const bare=geometry({...t,details:{...t.details,streams:false}});
      const seen=new Set(),queue=[];
      for(let j=0;j<6561;j++)if(bare.water[j]){
        assert.equal(p[j*3+2],bare.positions[j*3+2]);queue.push(j);seen.add(j);
      }
      // Recorre el torrent en sentit invers, des del riu, sense baixar.
      for(const j of queue)for(const d of [1,-1,81,-81]){
        const k=j+d;
        if(k<0||k>=6561||seen.has(k)||!g.water[k]||Math.abs(j%81-k%81)>1||p[k*3+2]<p[j*3+2])continue;
        seen.add(k);queue.push(k);
      }
      for(let j=0;j<6561;j++)if(g.water[j])assert(seen.has(j),'torrent sense sortida');
    }
    if(scale==='continental'&&t.town)assert(t.town==='city'?g.counts[0]>=2:g.counts[0]===1);
    g.labels=typesFor(g).slice(0,g.water.length);
    return [0,1,2,3].map(d=>refinedBorder(g,d));
  });
  assert.deepEqual(bridges,[25,37,51]);
  for(const n of Object.values(details))assert(scale==='local'?n>0&&n<64:n===0);
  for(const [i,t] of b.tiles.entries()){
    if(t.c<7)assert.deepEqual(borders[i][1],borders[i+1][3].reverse());
    if(t.r<7)assert.deepEqual(borders[i][2],borders[i+8][0].reverse());
  }
  if(scale==='local'){
    checkNetwork(b);drainage(b,false);
    const empty={...structuredClone(b),details:{streams:false,farms:false,paths:false}};
    solve(empty);
    for(const t of empty.tiles)assert.deepEqual(geometry(t).features[0]??{},{});
    assert.throws(()=>deserialize(serialize({...b,details:{...b.details,paths:2}})));
  }
}
const local12=createHash('sha256');
for(const t of landscape('island',8,8,1,'mixed',12,'local').tiles)local12.update(stl(t));
assert.equal(local12.digest('hex'),'e84a63ef220847de093946dc62364345b9332981ee3defcdd41a8ebed781663a');
for(const scale of Object.keys(scales)){
  const b=landscape('island',8,8,1,'mixed',13,scale);
  assert.deepEqual(deserialize(serialize(b)),b);
  const counts={},bridges=[];
  let joined=0;
  for(const [i,t] of b.tiles.entries()){
    const g=geometry(t);
    if(g.bridges.length)bridges.push(i);
    if(t.town){
      counts[t.town]=g.counts[0];
      check(t);
      for(const p of printParts(t,defaults(8)))checkPart(p);
    }
    const f=g.features[0];
    if(f?.path&&t.links.length){
      const bare=geometry({...t,details:{...t.details,paths:false}});
      const [x,y]=f.path[0];
      assert.equal(bare.built[81*y+x],1);
      if(f.farm){
        const [u,v]=f.path.at(-1);
        assert.equal(g.built[81*v+u],2);joined++;
      }
    }
  }
  assert(counts.metro>counts.city&&counts.city>counts.village&&counts.village>0);
  assert.deepEqual(bridges,[25,37,51]);
  if(scale==='local')assert(joined>0);
  checkNetwork(b);
}
const box=bounds(current,11,0);
assert.deepEqual(box,{x:0,y:0,w:4,h:2});
assert.throws(()=>convertZone(current,bounds(current,17,26),'plain'));
for(const kind of ['pair','trio','plain','range']){
  const converted=convertZone(current,box,kind);
  assert.deepEqual(deserialize(serialize(converted)),converted);
  assert.deepEqual(convertZone(converted,box,'original'),current);
  assert.throws(()=>convertZone(converted,bounds(current,0,9),'range'));
  assert.throws(()=>paint(converted,0,1));
  const shapes=converted.tiles.map((t,i)=>{
    if(!t.zone){assert.deepEqual(t,current.tiles[i]);return}
    const g=geometry(t),original=geometry(current.tiles[i]);
    for(let d=0;d<4;d++)if([t.r===0,t.c===3,t.r===1,t.c===0][d])
      assert.deepEqual(refinedBorder(g,d),refinedBorder(original,d));
    return g;
  });
  for(const [i,g] of shapes.entries())if(g){
    if(i%8<3)assert.deepEqual(refinedBorder(g,1),refinedBorder(shapes[i+1],3).reverse());
    if(i<8)assert.deepEqual(refinedBorder(g,2),refinedBorder(shapes[i+8],0).reverse());
  }
  if(kind==='pair'||kind==='trio'){
    const area=region(converted,0,4,2),g=geometry(area);
    const seen=new Set(),stride=g.nx+1;
    let islands=0;
    for(let k=0;k<stride*(g.ny+1);k++)if(!g.water[k]&&!seen.has(k)){
      const queue=[k];seen.add(k);let border=false;
      for(const p of queue){
        if(p%stride===0||p%stride===g.nx||p<stride||p>=stride*g.ny)border=true;
        for(const q of [p-1,p+1,p-stride,p+stride]){
          if(q<0||q>=stride*(g.ny+1)||Math.abs(q%stride-p%stride)>1||g.water[q]||seen.has(q))continue;
          seen.add(q);queue.push(q);
        }
      }
      if(!border&&queue.length>4)islands++;
    }
    assert.equal(islands,kind==='pair'?2:3);
    check(area);
  }
}
const legacy13=createHash('sha256');
for(const t of landscape('island',8,8,1,'mixed',13,'regional').tiles)legacy13.update(stl(t));
assert.equal(legacy13.digest('hex'),'4bee63dd28becf86eb6b415644bd787c3e749d0b4822a50679eee69113752f15');
for(const scale of Object.keys(scales)){
  const b=landscape('island',8,8,1,'mixed',14,scale);
  b.modular=true;solve(b);
  for(const scope of [b,convertZone(b,box,'trio')]){
    assert.deepEqual(deserialize(serialize(scope)),scope);
    const bridgeIds=[];
    const rims=scope.tiles.map((t,i)=>{
      const g=geometry(t);
      if(g.bridges.length)bridgeIds.push(i);
      return rimOf(g,t);
    }),codes=edgeCodes(rims);
    const included=i=>scope===b?b.land[i]>0:i%8<4&&i<16;
    let pairs=0;
    for(const [i,t] of scope.tiles.entries()){
      for(const [d,j] of [[1,t.c===7?-1:i+1],[2,i+8]])if(rims[j]){
        assert(fits(rims[i],rims[j],0,d),scale+' · unió '+i+' / '+j);
        assert.equal(mate(codes[i][d]),codes[j][(d+2)%4]);
      }
      if(!included(i))continue;
      const options=optionsFor(rims,i);
      for(const [j,turns] of options.entries())if(j>i&&included(j)&&turns.length){
        pairs++;
        for(const turn of turns)assert(fits(rims[j],rims[i],(4-turn)%4));
      }
    }
    assert(pairs>=(scope===b?11:7));
    if(scope===b){
      assert(optionsFor(rims,25)[51].includes(1));
      assert.deepEqual(bridgeIds,[25,37,51]);
      assert(optionsFor(rims,25,1)[37].includes(2));
      const reverse=rims[37].map(edge=>({...edge,flow:edge.flow==='in'?'out':'in'}));
      assert(!fits(rims[25],reverse,2,1));
      checkNetwork(b);
    }else{
      assert(optionsFor(rims,0)[1].includes(2));
      assert.deepEqual(convertZone(scope,box,'original'),b);
    }
    for(const i of scope===b?[25,51]:[0,1]){
      check(scope.tiles[i]);
      for(const part of printParts(scope.tiles[i],defaults(8)))checkPart(part);
    }
  }
}
const previousIsland=landscape('island',8,8,1,'mixed',14);
previousIsland.modular=true;solve(previousIsland);
const digest14=createHash('sha256');
for(const t of previousIsland.tiles)digest14.update(stl(t));
assert.equal(digest14.digest('hex'),'56aa15e7fb1ea1d444d48e1dfec08a5e39cd5d8f29af61de5230ed704d5c68cf');
const kit=landscape('island',8,8,1,'mixed',16),continent=landscape('random',8,8,42,'mixed',16);
const [stock,target]=[kit,continent].map(b=>{
  b.modular=true;solve(b);
  assert.deepEqual(deserialize(serialize(b)),b);
  const entries=b.tiles.map(t=>indexTile(t));
  for(const [i,t] of b.tiles.entries()){
    const ref=entries[i];
    for(const [d,j] of [[1,t.c===7?-1:i+1],[2,i+8]])if(entries[j]){
      assert(fits(ref.rim,entries[j].rim,0,d));
      const code=ref.codes[d];
      assert.match(code,/^\d{1,2}=?[↑↓]?$/);
      assert(searchEdge(code,[entries[j]],{rim:ref.rim,d}).some(x=>x.verified&&x.sides.includes((d+2)%4)));
    }
    if(b===kit)assert(fits(ref.rim,indexTile(previousIsland.tiles[i]).rim,0));
  }
  return entries;
});
const allocation=reuse(target,stock);
const kit15=landscape('island',8,8,1,'mixed',15);
kit15.modular=true;solve(kit15);
const digest15=createHash('sha256');
for(const t of kit15.tiles)digest15.update(stl(t));
assert.equal(digest15.digest('hex'),'97f264800839e2e3dbeca70cb71e22502bd65b2f41286d46aeb253d29d2e983c');
assert.deepEqual(stock[0].codes,['1','1','1','1']);
assert.deepEqual(stock[17].codes,['2','4','4=','3']);
assert.deepEqual(stock[25].codes,['4=','4↑','4=','4↓']);
const byFamily=searchEdge('4↑',stock),exact=searchEdge('4↑',stock,{rim:stock[25].rim,d:1});
assert(byFamily.length>exact.length&&exact.length>0);
assert(byFamily.every(x=>!x.verified)&&exact.every(x=>x.verified));
for(const {codes} of stock)for(const c of codes)assert.equal(mate(mate(c)),c);
assert.equal(allocation.length,12);
assert.equal(allocation.filter(x=>x.turn).length,4);
assert.equal(new Set(allocation.map(x=>x.i)).size,allocation.length);
assert.equal(new Set(allocation.map(x=>x.j)).size,allocation.length);
for(const {i,j,turn} of allocation)assert(fits(target[j].rim,stock[i].rim,turn));
for(const i of [1,17,25,30,34]){
  const t=kit.tiles[i],bare={...t,engrave:false};
  check(t);for(const p of printParts(t,defaults(4)))checkPart(p);
  assert.deepEqual(geometry(t).positions,geometry(bare).positions);
  assert(geometry(t).walls.length>geometry(bare).walls.length);
  assert.deepEqual(geometry(t).rim,geometry(t,80,skin).rim);
}
assert.deepEqual(stl(region(kit,0,2,2)),stl({...region(kit,0,2,2),tiles:region(kit,0,2,2).tiles.map(t=>({...t,engrave:false}))}));
const alternative=nextVariant(kit,17);
assert.deepEqual(deserialize(serialize(alternative)),alternative);
assert(fits(stock[17].rim,indexTile(alternative.tiles[17]).rim,0));
assert.notDeepEqual(geometry(kit.tiles[17]).positions,geometry(alternative.tiles[17]).positions);
const digest16=createHash('sha256');
for(const t of kit.tiles)digest16.update(stl(t));
assert.equal(digest16.digest('hex'),'3da09a4544a3c01170af25d7dfd2a0e45c7771becde3bfffa9aaee445742adb4');

// Comprovem totes les parelles anunciades encara que no siguin veïnes.
// El gir porta el costat de l'entrada davant del costat de la sortida.
function riverPairs(list){
  let ok=0,bad=0;
  for(const a of list)for(const b of list){
    if(a.r===b.r||!a.c.includes('↓')||b.c!==mate(a.c))continue;
    if(fits(a.r,b.r,(a.d+6-b.d)%4,a.d))ok++;
    else bad++;
  }
  return [ok,bad];
}
function portsOf(entries){
  return entries.flatMap(({codes,rim:r})=>codes.flatMap((c,d)=>r[d].flow?[{c,d,r}]:[]));
}
assert.deepEqual(riverPairs(portsOf(stock)),[29,26]);
const riverLots=[];
for(const scale of Object.keys(scales))for(const style of ['island','basin','road']){
  const b=landscape(style==='road'?'random':style,4,4,1,'mixed',17,scale);
  if(style==='road'){
    b.land.fill(1);b.routes=[[4,5,6,7]];b.exits={7:{side:'est',mode:'low'}};
    b.roads=[[4,5],[5,6],[6,7]];
  }
  b.modular=true;solve(b);drainage(b,false);
  const wet=b.tiles.filter(t=>t.hydro.segments.length);
  const entries=portsOf(wet.map(t=>indexTile(t)));
  if(style==='island'){
    assert.equal(wet.length,17);
    assert(wet.every(t=>t.hydro.top>t.hydro.bottom));
    assert.deepEqual(riverPairs(entries),[35,0]);
    assert.equal(entries.filter(e=>/↓\d/.test(e.c)).length,3);
  }
  riverLots.push(...entries);
}
assert.deepEqual(riverPairs(riverLots),[669,0]);
const alps=landscape('random',8,8,42,'mountains',18);
alps.modular=true;solve(alps);
assert.deepEqual(new Set(Object.values(alps.summits)),new Set(['peak','ridge']));
assert.deepEqual(deserialize(serialize(alps)),alps);
for(const type of ['peak','ridge']){
  const i=alps.tiles.findIndex(t=>t.summit===type);
  const plain=paint(alps,i,3),high=paint(plain,i,3,type);
  assert.deepEqual(high,alps);
  const g=geometry(plain.tiles[i]),h=geometry(high.tiles[i]);
  assert(fits(g.rim,h.rim,0));
  assert(h.positions.some((z,k)=>k%3===2&&k<81*81*3&&z>g.positions[k]+8));
  check(high.tiles[i]);for(const p of printParts(high.tiles[i],defaults(8)))checkPart(p);
}
assert.throws(()=>deserialize(serialize({...alps,summits:{0:'invalid'}})));
const beforeIce=landscape('island',8,8,1,'mixed',17);
beforeIce.modular=true;solve(beforeIce);
const digest17=createHash('sha256');
for(const t of beforeIce.tiles)digest17.update(stl(t));
assert.equal(digest17.digest('hex'),'26abd276edaeae2937b266140261301c61f285b7e70706f8fad18724c32d89db');
const lengths=[];
for(const scale of ['local','regional','continental']){
  const b=glacialExample(18);b.scale=scale;solve(b);
  assert.deepEqual(b.land,alps.land);
  assert.deepEqual(deserialize(serialize(b)),b);
  assert.deepEqual(b.tiles.filter(pond).map(t=>pond(t)[2]),[21,21,15]);
  assert.deepEqual(b.routes[0].map(i=>b.tiles[i].hydro.bottom),[19,16,14,11.25,9]);
  for(const path of b.routes)for(const i of path)assert(b.tiles[i].hydro.bottom<b.tiles[i].hydro.top);
  drainage(b,false);
  const original=structuredClone(b);
  for(const i of Object.keys(b.summits))if(!alps.summits[i])delete original.summits[i];
  solve(original);
  const rims=b.tiles.map(t=>geometry(t).rim);
  for(const [i,t] of b.tiles.entries()){
    assert(fits(rims[i],geometry(original.tiles[i]).rim,0));
    if(t.c<7)assert(fits(rims[i],rims[i+1],0,1));
    if(t.r<7)assert(fits(rims[i],rims[i+8],0,2));
    if(scale==='regional'&&t.summit&&!alps.summits[i]){
      check(t);for(const p of printParts(t,defaults(8)))checkPart(p);
    }
  }
  const demo=landscape('island',8,8,1,'mixed',18,scale);
  demo.modular=true;solve(demo);drainage(demo,false);
  assert.deepEqual(riverPairs(portsOf(demo.tiles.map(t=>indexTile(t)))),[35,0]);
  lengths.push(pond(demo.tiles[28])[3]*100);
}
assert(lengths[0]<16&&lengths[0]>lengths[1]&&lengths[1]>lengths[2]&&lengths[2]>3);
const closed=paint(alps,27,3,'tarn');
assert(pond(closed.tiles[27])&&!courses(closed.tiles[27]).length);
assert(fits(geometry(closed.tiles[27]).rim,geometry(alps.tiles[27]).rim,0));
const drained=setRoutes(closed,[[27,35,43,51,59]],true,{59:{side:'sud',mode:'valley'}});
assert(pond(drained.tiles[27])&&courses(drained.tiles[27]).length);
drainage(drained,false);
assert.deepEqual(setRoutes(drained,[],false,{}),closed);
assert.throws(()=>paint(beforeIce,27,3,'tarn'));
const digest18=createHash('sha256');
for(const t of glacialExample(18).tiles)digest18.update(stl(t));
assert.equal(digest18.digest('hex'),'6c5402afc4bb84ae60852138ce581b59032beb92aea55bfe06e037f0ce9b5a98');
for(const scale of Object.keys(scales)){
  const b=glacialExample(19);b.scale=scale;solve(b);
  assert.deepEqual(deserialize(serialize(b)),b);
  const box=bounds(b,43,52),base=convertZone(b,box,'original');
  assert.deepEqual(convertZone(base,box,'lake'),b);
  assert.throws(()=>convertZone(base,bounds(b,43,44),'lake'));
  assert.throws(()=>convertZone(base,bounds(b,0,9),'lake'));
  assert.throws(()=>setRoutes(b,[],false,{}));
  drainage(b,false);
  const rims=b.tiles.map(t=>geometry(t).rim);
  for(const [i,t] of b.tiles.entries()){
    if(t.c<7)assert(fits(rims[i],rims[i+1],0,1));
    if(t.r<7)assert(fits(rims[i],rims[i+8],0,2));
    if(!t.lake)continue;
    const {cx,cy,inlet,level,outlet}=t.lake,at=lakeSurface(t,noise);
    assert.deepEqual([inlet,level,outlet],[16,14,11.25]);
    const original=geometry(base.tiles[i]).rim,g=geometry(t);
    for(const d of [cy?0:2,cx?3:1])assert.deepEqual(rims[i][d],original[d]);
    for(let j=0;j<=80;j++)for(let k=0;k<=80;k++){
      if(!at(k/80,j/80,0)[1])continue;
      const q=j*81+k;assert(g.water[q]);assert.equal(g.positions[3*q+2],level);
    }
    for(let variant=1;variant<=15;variant++)
      assert(fits(rims[i],geometry({...t,variant}).rim,0));
    check(t);for(const p of printParts(t,defaults(8)))checkPart(p);
  }
  assert.deepEqual(optionsFor(rims,44)[52],[3]);
  assert.deepEqual(optionsFor(rims,52)[44],[1]);
  assert.deepEqual(edgeCodes(rims)[44],['7','7','6L','L6']);
  assert.equal(mate('L6'),'6L');
  assert.equal(mate('6L'),'L6');
  check(region(b,43,2,2));
}
const digest19=createHash('sha256');
for(const t of glacialExample(19).tiles)digest19.update(stl(t));
assert.equal(digest19.digest('hex'),'71b49feeebf963a3171bf5a8eb0fa5b49839f417421a6f84360b162933187f5a');
for(const scale of Object.keys(scales)){
  const b=glacialExample(20);b.scale=scale;solve(b);
  const [lakeZone]=b.zones,base=convertZone(b,lakeZone,'original');
  assert.deepEqual(deserialize(serialize(b)),b);
  assert.deepEqual(convertZone(base,selectionBox(base,lakeZone.cells),'lake'),b);
  assert.equal(lakeZone.cells.length,7);
  drainage(b,false);
  const rims=b.tiles.map(t=>geometry(t).rim);
  for(const [i,t] of b.tiles.entries()){
    if(t.c<7)assert(fits(rims[i],rims[i+1],0,1));
    if(t.r<7)assert(fits(rims[i],rims[i+8],0,2));
    if(!t.lake)continue;
    const {inlets,level,outlet,sides}=t.lake;
    assert.deepEqual([inlets,level,outlet],[[19,19],16,11.25]);
    const ext=geometry(base.tiles[i]).rim;
    for(let d=0;d<4;d++)if(!sides[d])assert.deepEqual(rims[i][d],ext[d]);
    const at=lakeSurface(t,noise),g=geometry(t);
    for(let j=0;j<=80;j++)for(let k=0;k<=80;k++)if(at(k/80,j/80,0)[1]){
      const q=j*81+k;assert(g.water[q]);assert.equal(g.positions[3*q+2],level);
    }
    for(let variant=1;variant<=15;variant++)assert(fits(rims[i],geometry({...t,variant}).rim,0));
    check(t);for(const p of printParts(t,defaults(8)))checkPart(p);
  }
  assert.deepEqual(optionsFor(rims,37)[50],[2]);
  assert.deepEqual(optionsFor(rims,50)[37],[2]);
  assert.equal(edgeCodes(rims)[37][3],'7L7');
  if(scale!=='regional')continue;
  assert.throws(()=>convertZone(base,selectionBox(base,[35,44]),'lake'),/costat/);
  assert.throws(()=>convertZone(base,selectionBox(base,[35,35]),'lake'));
  assert.throws(()=>convertZone(base,selectionBox(base,[36,37]),'lake'),/entrada/);
  assert.throws(()=>deserialize(serialize({...b,zones:[{...lakeZone,cells:[35,999]}]})));
  const old=glacialExample(19),square=convertZone(base,selectionBox(base,[43,44,51,52]),'lake');
  for(const i of square.zones[0].cells)assert(fits(geometry(old.tiles[i]).rim,geometry(square.tiles[i]).rim,0));
  const wide=convertZone(base,selectionBox(base,[35,36,37,43,44,45]),'lake');
  assert.equal(edgeCodes([geometry(wide.tiles[36]).rim])[0][2],'L7L');
  drainage(wide,false);
  check(region(wide,35,3,2));
  assert(canAdd(b.routes,[21,29],37,b,true));
  assert(!canAdd(b.routes,[21,29],37,b,false));
  const extra=setRoutes(b,[...b.routes,connectShore(b,[21,29,37])]);
  assert.deepEqual(extra.tiles[37].lake.inlets,[16,16,19]);
  assert.equal(extra.tiles[37].lake.level,14);
  drainage(extra,false);assert.deepEqual(deserialize(serialize(extra)),extra);
}
const digest20=createHash('sha256');
for(const t of glacialExample(20).tiles)digest20.update(stl(t));
assert.equal(digest20.digest('hex'),'a150dd21890580ae23f1eee56dedbb3c7b283d0cdcdc7b8fae4d30700c43be6c');
for(const preset of ['island','basin']){
  const b=landscape(preset);
  assert(b.modular);drainage(b,false);
  const old=landscape(preset,8,8,42,'mixed',20);
  assert(!old.modular);assert.deepEqual(deserialize(serialize(old)),old);
}
const digest21=createHash('sha256');
for(const t of terraceExample(21).tiles)digest21.update(stl(t));
assert.equal(digest21.digest('hex'),'6f12c2198bc01e2db62f53960325e099cdf2efcf01a667f21c8580f68b587dd5');
for(const scale of Object.keys(scales)){
  const b=terraceExample();b.scale=scale;solve(b);
  const before=terraceExample(21);before.scale=scale;solve(before);
  assert.deepEqual(deserialize(serialize(before)),before);
  let narrow=0,previousNarrow=0;
  assert.deepEqual(deserialize(serialize(b)),b);
  drainage(b,false);
  assert.deepEqual(b.zones.map(z=>b.tiles[z.cells[0]].lake.level),[19,16,11.25]);
  const cascade=b.tiles[20];
  assert.deepEqual([cascade.kind,cascade.hydro.top,cascade.hydro.bottom],['cascada',19,16]);
  const rims=[],sides=[];
  for(const [i,t] of b.tiles.entries()){
    const g=geometry(t);rims.push(g.rim);
    const old=geometry(before.tiles[i]);
    assert.deepEqual(g.rim,old.rim);
    for(let d=0;d<4;d++){
      const step=[81,-1,-81,1][d];
      const cover=Array.from({length:81},(_,k)=>{
        const q=[k,80+k*81,6560-k,(80-k)*81][d];
        assert.equal(g.canopy[q],0);
        assert.equal(g.labels[q]===4,old.labels[q]===4);
        if(g.labels[q]!==4)return 0;
        // Mostres verdes sense continuïtat un pas cap a dins (0,625 mm).
        if(g.labels[q+step]!==4)narrow++;
        if(old.labels[q+step]!==4)previousNarrow++;
        return 1;
      });
      sides.push({i,d,code:edgeCode(g.rim[d]),cover:cover.join(''),reverse:cover.reverse().join('')});
    }
    if(t.lake){
      const at=lakeSurface(t,noise);
      for(let j=0;j<=80;j++)for(let k=0;k<=80;k++)if(at(k/80,j/80,0)[1]){
        const q=j*81+k;assert(g.water[q]);assert.equal(g.positions[3*q+2],t.lake.level);
      }
    }
    if(t.lake||t===cascade){
      check(t);for(const p of printParts(t,defaults(8)))checkPart(p);
    }
  }
  for(const [i,t] of b.tiles.entries()){
    if(t.c<7)assert(fits(rims[i],rims[i+1],0,1));
    if(t.r<7)assert(fits(rims[i],rims[i+8],0,2));
  }
  assert(narrow<previousNarrow/2);
  assert.deepEqual(optionsFor(rims,44)[52],[3]);
  let pairs=0;
  for(const [k,e] of sides.entries())for(const f of sides.slice(k+1)){
    if(e.i===f.i||mate(e.code)!==f.code||!fits(rims[e.i],rims[f.i],(e.d+6-f.d)%4,e.d))continue;
    assert.equal(e.cover,f.reverse);pairs++;
  }
  assert(pairs>14000);
  const base=structuredClone(b);base.zones=[];base.tiles[20].kind='riu';solve(base);
  const ids=b.zones.flatMap(z=>z.cells);
  assert.deepEqual(terraces(base,ids),b);
  assert.throws(()=>terraces(base,[12,13,28]),/grups/);
  assert.throws(()=>terraces(base,[12,13,34,33]),/entrada/);
  assert.equal(base.zones.length,0);
  assert.equal(base.tiles[20].kind,'riu');
}
// Taulers allargats, ampliació de xarxes i mida real de les peces.
for(const [x,y] of [[10,20],[8,24],[24,8],[24,10]]){
  const b=landscape('random',x,y,42,'mountains',23,'regional',70);
  assert.deepEqual(deserialize(serialize(b)),b);
  assert.equal(plateLayout(b,1,1).flat().length,x*y);
  assert.throws(()=>plateLayout(b,4,1));
}
assert.throws(()=>landscape('random',11,22));
assert.throws(()=>landscape('random',5,24,1,'mixed',22));
const sizedSource=terraceExample(22);
const grown=resizeLandscape(sizedSource,10,20,60);
assert.deepEqual(deserialize(serialize(grown)),grown);
assert.deepEqual(grown.routes[0],sizedSource.routes[0].map(i=>120+10*Math.floor(i/8)+i%8));
assert.deepEqual(grown.zones.map(z=>grown.tiles[z.cells[0]].lake.level),[19,16,11.25]);
assert.throws(()=>resizeLandscape(sizedSource,4,4,60));
assert.throws(()=>deserialize(serialize({...grown,side:80})));
assert.equal(sizedSource.version,22);
const sizesTest=[];
for(const side of [50,60,70]){
  const b=landscape('island',8,8,1,'mixed',23,'local',side);
  assert.deepEqual(deserialize(serialize(b)),b);
  const rims=[];let streams=0,farms=0;
  for(const [i,t] of b.tiles.entries()){
    const g=geometry(t),f=g.features[0];
    assert.equal(g.nx,side*1.6);
    rims.push(g.rim);
    if(t.c)assert(fits(rims[i-1],g.rim,0,1));
    if(t.r)assert(fits(rims[i-8],g.rim,0,2));
    streams+=Number(!!f?.stream)+Number(!!f?.secondStream);
    farms+=Number(!!f?.farm)+Number(!!f?.secondFarm);
  }
  for(const prev of sizesTest)assert(!fits(rims[0],prev.rim,0));
  sizesTest.push({streams,farms,rim:rims[0]});
  const groups=plateLayout(b,1,1);
  assert.equal(groups.length,side===70?9:4);
  for(const [i,group] of groups.entries()){
    const cols=Math.ceil(Math.sqrt(groups.length));
    for(const block of group){
      const x=block.x-i%cols*307.2,y=block.y+Math.floor(i/cols)*307.2;
      assert(x>=0&&y>=0&&x+side<=256&&y+side<=256);
    }
  }
  for(const t of [b.tiles[27],b.tiles[43],region(b,17,2,1,true)]){
    check(t);
    for(const p of printParts(t,defaults(4)))checkPart(p);
  }
}
assert(sizesTest[2].streams>sizesTest[0].streams&&sizesTest[2].farms>sizesTest[0].farms);
const noCrowns=geometry({...current.tiles[25],forest:false});
assert(!noCrowns.canopy.some(Boolean)&&noCrowns.labels.includes(4));
assert(!geometry({...current.tiles[25],bridges:false}).bridges.length);
const volumeBySlot=[];
for(let count=1;count<=8;count++){
  const print=defaults(count);
  // El filament del pont pot ser diferent del de la base i també de l'aigua.
  if(count>=3){print.assignments[5]=2;print.assignments[0]=1;print.assignments[1]=0}
  const board={...current,print};
  assert.deepEqual(deserialize(serialize(board)),board);
  const parts=[...printParts(board.tiles[25],printProfile(board))];
  assert.equal(parts[0].id,print.assignments[0]);
  assert(parts.every(p=>p.id<count));
  assert(parts.some(p=>p.id===print.assignments[5]));
  if(count===1)assert.equal(parts.length,1);
  const volume=parts.map(checkPart).reduce((a,b)=>a+b,0);
  volumeBySlot.push(volume);
  assert(Math.abs(volume-volumeBySlot[0])<.01);
}
for(const print of [null,{},defaults(0),{...defaults(),colors:['#oops']},{...defaults(),assignments:Array(8).fill(4)}])
  assert.throws(()=>deserialize(serialize({...current,print})));
const custom=landscape('random',4,4,91,'continent');
custom.print=defaults(6);custom.print.assignments[0]=5;
const archive=unzipSync(new Uint8Array(await (await bambuProject(custom,4,4)).arrayBuffer()));
assert.deepEqual(deserialize(strFromU8(archive['Metadata/composicio.json'])),custom);
assert.deepEqual(JSON.parse(strFromU8(archive['Metadata/project_settings.config'])).filament_colour,
  custom.print.colors.map(s=>s.toUpperCase()));
const slots=strFromU8(archive['Metadata/model_settings.config']);
assert(slots.includes('key="extruder" value="6"'));
assert.equal(strFromU8(archive['3D/3dmodel.model']).match(/<base name=/g).length,6);
for(const data of [{roads:[[1,2]]},{roads:[[17,19]]},{roads:[[17,18],[17,18]]},{towns:{0:'city'}},{towns:{17:'bad'}},{scale:'invalid'}])
  assert.throws(()=>deserialize(serialize({...current,...data})));
assert.throws(()=>paint(current,17,0));
assert.throws(()=>paint(current,33,0));
assert(!canLink(current,15,16));
const network=landscape('random',6,6,82,'mountains',20);
network.roads=[[8,14],[13,14],[14,15],[14,20]];network.towns={14:'city'};
network.summits={};network.land.fill(1);
const flowing=setRoutes(network,[[1,7,13,19,25,31],[10,9,8,7]],false,{31:{side:'sud',mode:'valley'}});
checkNetwork(flowing);drainage(flowing,false);
let last=0;
for(const i of flowing.routes[0]){
  const h=flowing.tiles[i].hydro,span=h.segments.at(-1)[1][3];
  assert(span>last);last=span;
}
assert(flowing.tiles[7].hydro.sources===2);
const school=landscape('random',4,4,42,'mountains',23,'local',70);
school.land=[0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3];school.summits={};school.towns={5:'village'};school.roads=[[5,6]];solve(school);
const paletteSchool=printProfile(school);
assert(paletteSchool.auto);
assert.equal(paletteSchool.colors[7],'#FFFFFF');
const sample=choosePalette([50,1,40,120,500,40,30,1],paletteSchool,[1,7]);
assert.deepEqual(new Set(sample.selected),new Set([1,7,3,4]));
assert.equal(sample.base,4);
const plan=planAMS(school,1,1,false,paletteSchool);
assert.equal(plan.tileColors.filter(Boolean).length,16);
assert(plan.lots.length>1);
assert(plan.tileColors.every(item=>item.selected.length<=4&&item.local.every(s=>s>=0&&s<4)&&item.localBase>=0));
assert.throws(()=>planAMS(school,4,4,false,paletteSchool));
const packed=unzipSync(new Uint8Array(await (await bambuProject(school,1,1)).arrayBuffer()));
assert.equal(Object.keys(packed).filter(k=>k.endsWith('.3mf')).length,plan.lots.length);
assert.deepEqual(deserialize(strFromU8(packed['composicio.json'])),school);
assert(packed['filaments.csv']);
let instances=0;
for(const [i,lot] of plan.lots.entries()){
  const project=unzipSync(packed['lot-'+String(i+1).padStart(2,'0')+'.3mf']);
  const colors=JSON.parse(strFromU8(project['Metadata/project_settings.config'])).filament_colour;
  assert(colors.length<=4);
  assert.deepEqual(colors,lot.colors.map(c=>c.toUpperCase()));
  const config=strFromU8(project['Metadata/model_settings.config']);
  for(const [,n] of config.matchAll(/key="extruder" value="(\d+)"/g))assert(+n>0&&+n<=colors.length);
  assert(!config.includes('NaN'));
  instances+=config.match(/<model_instance>/g).length;
}
assert.equal(instances,16);
const small=landscape('random',4,4,91,'continent',22);
const zip=unzipSync(new Uint8Array(await (await bambuProject(small,2,2)).arrayBuffer()));
assert.deepEqual(deserialize(strFromU8(zip['Metadata/composicio.json'])),small);
const config=strFromU8(zip['Metadata/model_settings.config']);
assert.equal(config.match(/<model_instance>/g).length,4);
assert.equal(config.match(/<plate>/g).length,1);
assert.deepEqual(JSON.parse(strFromU8(zip['Metadata/project_settings.config'])).filament_colour,small.colors);
assert.equal(strFromU8(zip['3D/3dmodel.model']).match(/<item objectid=/g).length,4);
// El pas ha de ser transitable de fora a fora, incloses les dues boques.
// Seguim la corba amb segments a 0,7 mm sobre el paviment de l'STL final.
function verifyPassage(g,tunnel,positions,indices){
  const step=tunnel.vertical?new Vector3(0,-.35,0):new Vector3(.35,0,0);
  const path=tunnel.sections.map(({section,left,right,level})=>{
    const v=new Vector3().fromArray(g.positions,3*section[left].k);
    const w=new Vector3().fromArray(g.positions,3*section[right].k);
    for(const p of section.slice(left,right+1))assert(p.roof-p.soffit>=.899);
    assert(v.distanceTo(w)>=1.24);
    const center=v.lerp(w,.5);center.z=level+.7;return center;
  });
  path.unshift(path[0].clone().sub(step));path.push(path.at(-1).clone().add(step));
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),hit=new Vector3();
  const rays=path.slice(1).map((end,i)=>({
    ray:new Ray(path[i],end.clone().sub(path[i]).normalize()),length:end.distanceTo(path[i])
  }));
  for(let i=0;i<indices.length;i+=3){
    a.fromArray(positions,3*indices[i]);b.fromArray(positions,3*indices[i+1]);c.fromArray(positions,3*indices[i+2]);
    for(const {ray,length} of rays){
      if(ray.intersectTriangle(a,b,c,false,hit))assert(ray.origin.distanceTo(hit)>length,'Pas interromput');
    }
  }
}
// La ruta de la v31 passava per quatre túnels. Es conserva per reimprimir.
const roadIsland=landscape('island',8,8,1,'mixed',31);
assert.equal(roadIsland.version,31);
const v24Island=landscape('island',8,8,1,'mixed',24);
assert.deepEqual(deserialize(serialize(v24Island)),v24Island);
assert(!geometry(v24Island.tiles[29]).vault.core);
assert.deepEqual(deserialize(serialize(roadIsland)),roadIsland);
const oldIsland=landscape('island',8,8,1,'mixed',23);
const v29Island=landscape('island',8,8,1,'mixed',29);
assert.throws(()=>deserialize(serialize({...roadIsland,tunnels:'false'})));
for(const i of [29,37,44,45]){
  const t=roadIsland.tiles[i],g=geometry(t),prior=geometry(oldIsland.tiles[i]);
  assert.equal(g.tunnels.length,1);
  assert(g.vault.core);
  assert(!prior.vault);
  // La v30 centra les vores de costa de F6, independentment del túnel.
  const previous=v29Island.tiles[i];
  assert.deepEqual(geometry(previous).rim,prior.rim);
  assert.deepEqual(stl({...previous,tunnels:false}),stl(oldIsland.tiles[i]));
  if(!t.rim.edges.some(e=>e.midCoast))assert.deepEqual(g.rim,prior.rim);
  assert.deepEqual(g.bridges.map(b=>b.gap),prior.bridges.map(b=>b.gap));
  const off={...t,tunnels:false};
  assert.deepEqual(g.rim,geometry(off).rim);
  if(!t.rim.edges.some(e=>e.midCoast))assert.deepEqual(stl(off),stl(oldIsland.tiles[i]));
  const {positions,indices}=surface(g);
  verifyPassage(g,g.tunnels[0],positions,indices);
  const mono=[...printParts(t,defaults(1))][0];
  const parts=[...printParts(t,defaults(8))];
  for(const p of parts)verifyPassage(g,g.tunnels[0],p.vertices,p.faces);
  const volume=parts.map(checkPart).reduce((a,b)=>a+b,0);
  assert(Math.abs(volume-checkPart(mono))<.015);
  check(t);
}
for(const t of [region(roadIsland,36,2,2,true),region(roadIsland,29,1,3)]){
  check(t);
  for(const p of printParts(t,defaults(8)))checkPart(p);
}
assert(!geometry(roadIsland.tiles[17]).vault);
const palette25={...printProfile(roadIsland),preserve:false};
const school25=planAMS(roadIsland,1,1,false,palette25);
assert(school25.conflicts.length>0&&school25.conflicts.every(x=>x.required>4&&x.merged.length));
assert(school25.lots.every(l=>l.colors.length<=4));
for(const [i,t] of roadIsland.tiles.entries())if(t.links.length)assert.equal(school25.tileColors[i].assignments[5],5);
const custom25={...roadIsland,print:{colors:palette25.colors,assignments:palette25.assignments,auto:true,protect:[1,5,6,7]}};
assert.deepEqual(deserialize(serialize(custom25)),custom25);
for(const protect of [[1,1],[9],[0,1,2,3,4],['1']])
  assert.throws(()=>deserialize(serialize({...custom25,print:{...custom25.print,protect}})));
for(const [w,h] of [[8,24],[24,8]]){
  for(const seed of [1,17,43,99]){
    const mixed=landscape('random',w,h,seed,'mixed',25,'continental',70);
    assert(new Set(mixed.land).size>=3);
    assert.deepEqual(landscape('random',w,h,seed,'mixed',25,'continental',70).land,mixed.land);
  }
}
assert(landscape('random',8,24,43,'mixed',24,'continental',70).land.every(h=>h>=2));
// Sorpresa v26. Mateixes cotes de control, xarxes deterministes i editables.
for(const [w,h] of [[4,4],[8,8],[8,24],[24,8]])for(const seed of [0,1,17,43,99]){
  const world=landscape('random',w,h,seed,'mixed',26,'continental',70);
  const empty=landscape('random',w,h,seed,'mixed',26,'continental',70,false);
  assert.deepEqual(empty.land,world.land);
  assert.deepEqual(landscape('random',w,h,seed,'mixed',25,'continental',70).land,world.land);
  assert(!empty.routes.length&&!empty.roads.length&&!Object.keys(empty.towns).length);
  assert.deepEqual(deserialize(serialize(world)),world);
  assert.equal(serialize(world),serialize(landscape('random',w,h,seed,'mixed',26,'continental',70)));
  if(w*h>=64)assert(world.routes.length&&world.roads.length&&Object.keys(world.towns).length);
  for(const path of world.routes)for(const [k,i] of path.entries()){
    const river=world.tiles[i].hydro;
    assert(river.top>=river.bottom);
    if(k){
      assert(world.land[path[k-1]]>=world.land[i]);
      assert.equal(world.tiles[path[k-1]].hydro.bottom,river.top);
    }
    if(world.land[i]===1)assert(river.top<=6.8);
  }
  for(const t of world.tiles){
    if(t.town)assert(!t.hydro.segments.length&&world.land[t.c+w*t.r]===1);
    if(t.links.length)assert(!t.summit&&t.links.every(d=>t.rim.edges[d].river===null));
  }
}
{
  const world=landscape('random',8,24,43,'mixed',26,'continental',70);
  assert(world.routes.some(p=>world.tiles[p.at(-1)].kind==='confluencia'));
  drainage(world,false);
  let bridges=0;
  const rims=world.tiles.map(t=>{
    const g=geometry(t);
    if(t.town)assert(g.counts[0]>0);
    if(t.links.length&&t.hydro.segments.length){
      assert(g.bridges.length);bridges++;
      check(t);
      for(const p of printParts(t,defaults(8)))checkPart(p);
    }
    return g.rim;
  });
  assert(bridges>0);
  for(const [i,t] of world.tiles.entries()){
    for(const [d,j] of [[1,t.c===world.nx-1?-1:i+1],[2,i+world.nx]])if(rims[j]){
      assert(fits(rims[i],rims[j],0,d)&&fits(rims[j],rims[i],0,(d+2)%4),'unió '+i+' / '+j);
    }
  }
  const erased=setRoutes(world,[],true,{});
  erased.roads=[];erased.towns={};solve(erased);
  assert.deepEqual(deserialize(serialize(erased)),erased);
  assert(!resizeLandscape(erased,8,24,60).routes.length);
}
// Sorpresa v27. El mateix terreny amb canvis a una sola capa.
{
  const make=d=>landscape('random',8,24,43,'mixed',27,'continental',70,true,{...normalDensity,...d});
  const old=landscape('random',8,24,43,'mixed',26,'continental',70);
  const base=make({});
  for(const key of ['land','towns','roads','routes'])assert.deepEqual(base[key],old[key]);
  for(const key of Object.keys(normalDensity)){
    let previous=-1;
    for(const level of [0,1,2,3]){
      const b=make({[key]:level});
      assert.deepEqual(deserialize(serialize(b)),b);
      assert.deepEqual(b.land,base.land);
      const mains=b.routes.filter(r=>!b.land[r.at(-1)]||b.exits[r.at(-1)]);
      const amount={rivers:mains.length,branches:b.routes.length-mains.length,towns:Object.keys(b.towns).length,roads:b.roads.length}[key];
      if(!level)assert.equal(amount,0);
      assert(amount>previous);previous=amount;
      if(key==='roads')assert.deepEqual(b.towns,base.towns);
      if(key==='towns')assert.deepEqual(b.roads,base.roads);
      if(key==='roads'||key==='towns')assert.deepEqual(b.routes,base.routes);
      if(key==='branches')assert.deepEqual(mains,base.routes.slice(0,4));
      for(const path of b.routes)for(const i of path)assert(b.tiles[i].hydro.top>=b.tiles[i].hydro.bottom);
    }
    assert.throws(()=>make({[key]:-1}));
  }
  assert(!make({rivers:0,branches:3}).routes.length);
  const forms=new Set();
  for(const [i,t] of base.tiles.entries()){
    const sample=landscapeSampler(t);
    if(!sample.coast)continue;
    const g=geometry(t);
    assert.deepEqual(g.rim,geometry(old.tiles[i]).rim);
    if(!forms.has(sample.coast)){
      check(t);
      for(const p of printParts(t,defaults(8)))checkPart(p);
    }
    forms.add(sample.coast);
  }
  assert.equal(forms.size,5);
  const dense=make({rivers:3,branches:3,towns:3,roads:3});
  drainage(dense,false);
  const rims=dense.tiles.map(t=>geometry(t).rim);
  for(const [i,t] of dense.tiles.entries()){
    for(const [d,j] of [[1,t.c===dense.nx-1?-1:i+1],[2,i+dense.nx]])if(rims[j])
      assert(fits(rims[i],rims[j],0,d)&&fits(rims[j],rims[i],0,(d+2)%4),'unió '+i+' / '+j);
  }
}
// Sorpresa v28. Platges independents amb un mateix pas de sorra.
{
  const make=v=>landscape('random',8,24,43,'mixed',v,'continental',70);
  const old=make(27),b=make(28);
  assert.deepEqual(deserialize(serialize(b)),b);
  assert.deepEqual(deserialize(serialize(old)),old);
  for(const key of ['land','towns','roads','routes'])assert.deepEqual(b[key],old[key]);
  const rims=b.tiles.map(t=>geometry(t).rim);
  let joints=0;
  for(const [i,t] of b.tiles.entries()){
    if(t.hydro.shoreSide!==undefined)assert.deepEqual(rims[i],geometry(old.tiles[i]).rim);
    for(const [d,j] of [[1,t.c===b.nx-1?-1:i+1],[2,i+b.nx]])if(rims[j]){
      assert(fits(rims[i],rims[j],0,d)&&fits(rims[j],rims[i],0,(d+2)%4),'unió '+i+' / '+j);
      joints++;
    }
  }
  assert.equal(joints,352);
  for(const i of [22,23,106,107,108,154,162]){
    const t=b.tiles[i],s=landscapeSampler(t),n=intervals(t),g=geometry(t);
    assert.equal(s.coast,'platja');
    // A cada secció, la franja de sorra ha de tocar la de la secció anterior.
    let previous;
    for(let x=0;x<=n;x++){
      const strip=[];
      for(let y=0;y<=n;y++){
        const k=[y*(n+1)+x,x*(n+1)+n-y,(n-y)*(n+1)+n-x,(n-x)*(n+1)+y][t.hydro.shoreSide];
        if(g.labels[k]===0)strip.push(y);
      }
      assert(strip.length&&(!previous||strip.some(y=>previous.includes(y))),'sorra '+i+' / '+x);
      previous=strip;
    }
  }
  assert(fits(rims[22],rims[106],2)&&fits(rims[106],rims[22],2));
  assert(fits(rims[106],rims[154],3)&&fits(rims[154],rims[106],1));
  assert.equal(landscapeSampler(b.tiles[12]).coast,'badia profunda');
  assert.equal(landscapeSampler(b.tiles[92]).coast,'cala');
  for(const i of [12,92,106,107,108]){
    const t=b.tiles[i];check(t);
    for(const p of printParts(t,defaults(8)))checkPart(p);
  }
  check(region(b,106,3,1,false));
  for(const shore of ['beach','bay','cove','promontory']){
    b.tiles[107].shore=shore;
    const saved=deserialize(serialize(b));
    assert.deepEqual(saved,b);
    assert.deepEqual(geometry(saved.tiles[107]).rim,rims[107]);
  }
  b.tiles[107].shore='invalid';
  assert.throws(()=>deserialize(serialize(b)),/costa/);
}
// v29. La desembocadura travessa la junta amb tres braços o una llera ampla.
{
  const make=v=>landscape('random',8,24,43,'mixed',v,'continental',70);
  const old=make(28),b=make(29);
  for(const key of ['land','towns','roads','routes'])assert.deepEqual(b[key],old[key]);
  for(const board of [old,b])assert.deepEqual(deserialize(serialize(board)),board);
  assert(!old.tiles.some(t=>t.hydro.mouth));
  const mouths=b.tiles.flatMap((t,i)=>t.hydro.mouth&&!t.hydro.mouth.upper?[i]:[]);
  assert.deepEqual(mouths,[46,65,119,156]);
  assert.deepEqual(mouths.map(i=>b.tiles[i].kind),['delta','estuari','estuari','delta']);
  drainage(b,false);
  const rims=b.tiles.map(t=>geometry(t).rim);
  for(const [i,t] of b.tiles.entries()){
    for(const [d,j] of [[1,t.c===b.nx-1?-1:i+1],[2,i+b.nx]])if(rims[j])
      assert(fits(rims[i],rims[j],0,d)&&fits(rims[j],rims[i],0,(d+2)%4),'unió '+i+' / '+j);
    if(!t.hydro.mouth)continue;
    const d=t.hydro.mouth.edge,j=i+[-b.nx,1,b.nx,-1][d];
    const code=edgeCode(rims[i][d]);
    assert(code.endsWith(t.hydro.mouth.kind==='delta'?'D':'E'));
    assert.equal(mate(code),edgeCode(rims[j][(d+2)%4]));
    assert(!fits(rims[i],geometry(old.tiles[j]).rim,0,d));
    check(t);
    for(const p of printParts(t,defaults(8)))checkPart(p);
  }
  assert(fits(rims[57],rims[119],1,2)||fits(rims[57],rims[119],3,2));
  check(region(b,46,1,2,false));
  check(region(b,118,2,1,false));
  for(const kind of ['delta','estuari','desembocadura']){
    for(const i of mouths)b.tiles[i].kind=kind;
    solve(b);
    for(const i of mouths){
      const t=b.tiles[i],m=t.hydro.mouth;
      if(kind==='desembocadura'){assert(!m);continue}
      const sample=landscapeSampler(t);
      const group=[];
      for(let x=0;x<=100;x++){
        const [h,water]=sample(...edges[m.edge](x/100));
        group.push(water&&h===m.h?'1':'0');
      }
      assert.equal(group.join('').match(/1+/g)?.length,kind==='delta'?3:1);
    }
    drainage(b,false);
  }
}
// v30. El punt mig de la costa coincideix a les quatre orientacions.
{
  const make=v=>landscape('random',8,24,43,'mixed',v,'continental',70);
  const old=make(29),b=make(30);
  for(const key of ['land','towns','roads','routes'])assert.deepEqual(b[key],old[key]);
  for(const board of [old,b])assert.deepEqual(deserialize(serialize(board)),board);
  drainage(b,false);
  const rims=b.tiles.map(t=>geometry(t).rim);
  const diagonal=b.tiles.map(landscapeSampler).map(s=>!!s.diagonal);
  let joints=0,centered=0;
  for(const [i,t] of b.tiles.entries()){
    for(const [d,j] of [[1,t.c===b.nx-1?-1:i+1],[2,i+b.nx]])if(rims[j]){
      assert(fits(rims[i],rims[j],0,d)&&fits(rims[j],rims[i],0,(d+2)%4),'unió '+i+' / '+j);
      joints++;
      if(!rims[i][d].midCoast)continue;
      centered++;
      const code=edgeCode(rims[i][d]);
      assert(code.endsWith('C')&&mate(code)===edgeCode(rims[j][(d+2)%4]));
      assert(!fits(rims[i],geometry(old.tiles[j]).rim,0,d));
    }
    if(!diagonal[i])continue;
    const sample=landscapeSampler(t);
    const ports=t.rim.edges.flatMap((e,d)=>e.midCoast?[d]:[]);
    assert.equal(ports.length,2);
    assert.equal(Math.abs(ports[0]-ports[1])%2,1);
    for(const d of ports){
      const water=q=>sample(...edges[d](q))[1];
      assert(water(.49)!==water(.51));
    }
  }
  assert.equal(joints,352);
  assert(centered>20&&diagonal.filter(Boolean).length>=25);
  for(const i of [9,20,90,107,165,173,174,181,182]){
    const t=b.tiles[i];check(t);
    for(const p of printParts(t,defaults(8)))checkPart(p);
  }
  check(region(b,165,2,2,false));
  for(const side of [50,60,70]){
    const board=resizeLandscape(b,8,24,side);
    const t=board.tiles[173],rim=geometry(t).rim;
    assert(landscapeSampler(t).diagonal);
    for(const variant of [1,8,15]){
      t.variant=variant;
      assert.deepEqual(geometry(t).rim,rim);
    }
    assert(fits(rim,geometry(board.tiles[181]).rim,2));
  }
}
// v31. El color de la sorra és compartit pel visor i per les plaques.
{
  const make=v=>landscape('random',8,24,43,'mixed',v,'continental',70);
  const old=make(30),b=make(31),profile=printProfile(b);
  const counts=[],rims=[];
  let changed=0;
  for(const [i,t] of b.tiles.entries()){
    const g=geometry(t);
    counts.push(coverage(g));rims.push(g.rim);
    if(!['peak','ridge'].includes(t.summit))continue;
    const prev=geometry(old.tiles[i]);
    assert.deepEqual(g.rim,prev.rim);
    if(t.hydro.segments.length){assert.deepEqual(g.positions,prev.positions);continue}
    assert(g.positions.some((z,k)=>k%3===2&&Math.abs(z-prev.positions[k])>2));
    check(t);for(const p of printParts(t,defaults(8)))checkPart(p);
    changed++;
  }
  assert.equal(changed,6);
  for(const [i,t] of b.tiles.entries()){
    for(const [d,j] of [[1,t.c===b.nx-1?-1:i+1],[2,i+b.nx]])if(rims[j])
      assert(fits(rims[i],rims[j],0,d)&&fits(rims[j],rims[i],0,(d+2)%4));
  }
  const plan=planAMS(b,1,1,false,profile,counts);
  const legacy=planAMS(old,1,1,false,printProfile(old),counts);
  const lost=p=>p.tileColors.filter(x=>x.beach&&x.merged.includes(0)).map(x=>x.name);
  assert.deepEqual(lost(legacy),['D11','F12','B14','C19','F21','C22','G22']);
  assert.deepEqual(lost(plan),[]);
  assert.equal(plan.tileColors.filter(x=>x.beach).length,61);
  assert.equal(plan.tileColors[93].assignments[3],3);
  for(const [i,item] of plan.tileColors.entries()){
    if(!item.beach)assert.deepEqual(item.assignments,legacy.tileColors[i].assignments);
    else assert.equal(item.assignments[0],0);
    for(const k of [1,5,7])if(counts[i].count[k])assert.equal(item.assignments[k],k);
  }
  assert.deepEqual(lost(planAMS(b,1,1,false,{...profile,sand:false},counts)),lost(legacy));
  for(const [w,h] of [[1,1],[2,1],[2,2],[3,3]]){
    const grouped=planAMS(b,w,h,false,profile,counts);
    assert.deepEqual(lost(grouped),[]);
    const placed=new Set();
    for(const lot of grouped.lots){
      assert(lot.colors.length<=4);
      for(const plate of lot.plates)for(const item of plate){
        assert(!placed.has(item));placed.add(item);
        assert.equal(lot.colors[item.localBase],profile.colors[item.base]);
        assert.deepEqual(item.local.map(slot=>lot.colors[slot]),item.assignments.map(slot=>profile.colors[slot]));
      }
    }
    assert.equal(placed.size,Math.ceil(b.nx/w)*Math.ceil(b.ny/h));
  }
  const protectedFour=choosePalette([100,2,2,2,2,2,2,2],profile,[1,2,4,5],true);
  assert.deepEqual(new Set(protectedFour.selected),new Set([1,2,4,5]));
  const custom={...b,print:{...defaults(8),auto:true,sand:false,protect:[0,1]}};
  assert.deepEqual(deserialize(serialize(custom)),custom);
  assert.throws(()=>deserialize(serialize({...b,print:{...custom.print,sand:'false'}})));
}
// Les crestes comparteixen el mateix coll independentment del gir o del costat.
{
  const b=glacialExample(42),old=glacialExample(41);
  assert.deepEqual(deserialize(serialize(b)),b);
  assert.deepEqual(deserialize(serialize(old)),old);
  const rims=b.tiles.map(t=>geometry(t).rim);
  for(const [i,t] of b.tiles.entries()){
    for(const [d,j] of [[1,t.c===7?-1:i+1],[2,i+8]])if(rims[j]){
      assert(fits(rims[i],rims[j],0,d)&&fits(rims[j],rims[i],0,(d+2)%4));
      if(t.rim.edges[d].pass)assert.equal(mate(edgeCode(rims[i][d])),edgeCode(rims[j][(d+2)%4]));
    }
  }
  for(const i of [17,25,33]){
    const t=b.tiles[i],at=landscapeSampler(t);
    if(i!==33){
      assert.equal(at(.5,1)[0],27);
      assert.equal(landscapeSampler(b.tiles[i+8])(.5,0)[0],27);
      assert(edgeCode(rims[i][2]).endsWith('A'));
    }
    assert(!fits(rims[i],geometry(old.tiles[i]).rim,0));
    check(t);for(const p of printParts(t,defaults(8)))checkPart(p);
  }
  assert(fits(rims[11],geometry(old.tiles[11]).rim,0));
  assert(geometry(b.tiles[11]).positions.some((z,k)=>k%3===2&&z>42));
  const flat=landscape('random',4,4,43,'mountains',42);
  flat.land.fill(3);flat.summits={};solve(flat);
  const stroke=startStroke('paint',{brush:'ridge'});
  for(const i of [4,5,6,10])extendStroke(flat,stroke,i);
  const chain=finishStroke(flat,stroke);
  assert.deepEqual(deserialize(serialize(chain)),chain);
  const run=geometry(chain.tiles[5]).rim,turn=geometry(chain.tiles[6]).rim;
  assert.equal(edgeCode(run[1]),'10A');
  assert.equal(edgeCode(turn[2]),'10A');
  assert(fits(run,run,2)&&fits(run,turn,0,1)&&fits(turn,run,0,3));
  assert(fits(run,turn,1,1)&&!fits(run,turn,2,1));
  const cut=paint(chain,5,3);
  assert(!cut.tiles[4].rim.edges[1].pass&&!cut.tiles[6].rim.edges[3].pass);
  chain.roads=[[5,6]];solve(chain);
  assert(!chain.tiles[5].rim.edges[1].pass&&chain.tiles[5].rim.edges[1].road);
  assert(fits(geometry(chain.tiles[5]).rim,geometry(chain.tiles[6]).rim,0,1));
}
// v32. La mateixa serralada amb un afluent i una carretera sobre els cims.
{
  function alpineNetwork(v){
    const b=terraceExample(v);
    b.roads=[[2,10],[10,11],[11,19],[18,19],[18,26],[25,26],[25,33],[33,41],[41,42]];
    b.routes.push([16,17,25,26,34]);
    solve(b);
    return b;
  }
  const b=alpineNetwork(32),old=alpineNetwork(31);
  const crossed=alpineNetwork(42);
  assert(!crossed.tiles[17].rim.edges[2].pass&&crossed.tiles[17].rim.edges[2].river!=null);
  assert(!crossed.tiles[25].rim.edges[2].pass&&crossed.tiles[25].rim.edges[2].road);
  checkNetwork(crossed);drainage(crossed,false);
  const geos=b.tiles.map(t=>geometry(t)),counts=geos.map(coverage);
  checkNetwork(b);drainage(b,false);
  const bridge=geos[25].bridges;
  assert.equal(bridge.length,1);
  assert(!bridge[0].vertical&&bridge[0].gap>=.99);
  assert(geos[25].tunnels.length);
  for(const [i,t] of b.tiles.entries())for(const tunnel of geos[i].tunnels){
    const {positions,indices}=surface(geos[i]);
    verifyPassage(geos[i],tunnel,positions,indices);
  }
  assert.deepEqual(b.zones.map(z=>b.tiles[z.cells[0]].lake.level),[19,16,11.25]);
  for(const [i,t] of b.tiles.entries()){
    const g=geos[i];
    for(const [d,j] of [[1,t.c===b.nx-1?-1:i+1],[2,i+b.nx]])if(geos[j]){
      assert(fits(g.rim,geos[j].rim,0,d)&&fits(geos[j].rim,g.rim,0,(d+2)%4));
    }
    const before=geometry(old.tiles[i]);
    assert.deepEqual(g.rim,before.rim);
    if(!t.links.length&&!t.hydro.segments.length&&!t.summit)continue;
    if([11,17,25,33,42].includes(i))assert(g.positions.some((z,k)=>k%3===2&&Math.abs(z-before.positions[k])>2));
    check(t);
    for(const p of printParts(t,defaults(8)))checkPart(p);
  }
  assert.notDeepEqual(reaches(b.tiles[17])[0].pieces,reaches(old.tiles[17])[0].pieces);
  assert.notDeepEqual(geos[10].built,geometry(old.tiles[10]).built);
  const colors=printProfile(b);
  for(const [w,h] of [[1,1],[2,2]]){
    const plan=planAMS(b,w,h,false,colors,counts);
    assert(plan.conflicts.length&&plan.preserve);
    assert(plan.conflicts.every(x=>x.required>4&&!x.merged.length));
    for(const lot of plan.lots)for(const item of lot.items){
      assert(item.required<=4?lot.colors.length<=4:lot.colors.length===item.required);
      assert.equal(item.selected.length,item.required);
      for(const t of item.area.tiles)counts[t.r*b.nx+t.c].count.forEach((n,i)=>{
        if(n)assert.equal(lot.colors[item.local[i]],colors.colors[colors.assignments[i]]);
      });
    }
    const limited=planAMS(b,w,h,false,{...colors,preserve:false},counts);
    assert(limited.lots.every(l=>l.colors.length<=4));
    assert(limited.conflicts.every(x=>x.merged.length));
  }
  // La capacitat és local. Amb més bobines només canvien les plaques
  // i els avisos, tret que s’hagi demanat reduir els colors.
  const snapshot=serialize(b);
  for(const limit of [1,2,4,5,6,7,8,12,16]){
    const plan=planAMS(b,1,1,false,colors,counts,limit);
    const reduced=planAMS(b,1,1,false,{...colors,preserve:false},counts,limit);
    assert.equal(plan.conflicts.length,plan.tileColors.filter(x=>x.required>limit).length);
    if(limit===4)assert.equal(plan.conflicts.length,11);
    if(limit===5)assert.deepEqual(plan.conflicts.map(x=>x.name),['B4']);
    if(limit>=6)assert.equal(plan.conflicts.length,0);
    if(limit>=8)assert.equal(plan.lots.length,1);
    assert(plan.tileColors.every(t=>!t.merged.length));
    for(const lot of plan.lots)for(const item of lot.items)
      assert(lot.colors.length<=limit||lot.colors.length===item.required);
    assert(reduced.lots.every(l=>l.colors.length<=limit));
    assert.deepEqual(new Set(reduced.conflicts.map(x=>x.name)),new Set(plan.conflicts.map(x=>x.name)));
    assert(reduced.tileColors.every(t=>t.selected.length===Math.min(limit,t.required)));
  }
  assert.equal(serialize(b),snapshot);
  for(const bad of [0,2.5,17,'8',NaN])assert.throws(()=>planAMS(b,1,1,false,colors,counts,bad));
  const profile={...defaults(8),auto:true,preserve:false};
  assert.deepEqual(deserialize(serialize({...b,print:profile})).print,profile);
  assert.throws(()=>deserialize(serialize({...b,print:{...profile,preserve:0}})));
  const current=landscape('island');
  assert.equal(current.version,36);
  drainage(current,false);checkNetwork(current);
  for(const t of current.tiles.filter(t=>t.links.length)){
    const g=geometry(t);
    for(const tunnel of g.tunnels){
      const {positions,indices}=surface(g);
      verifyPassage(g,tunnel,positions,indices);
    }
    check(t);
    for(const p of printParts(t,defaults(8)))checkPart(p);
  }
}
// v33. Un mateix riu travessa seccions diferents sense desplaçar els ports.
{
  const b=landformsExample(),original=structuredClone(b);
  original.summits={};solve(original);
  assert.equal(serialize(deserialize(serialize(b))),serialize(b));
  assert.throws(()=>paint(original,10,0,'fjord'));
  const closed=paint(b,6,1);
  assert.equal(closed.tiles[7].summit,null);
  assert.equal(paint(deserialize(serialize(closed)),6,0).tiles[7].summit,'fjord');
  for(const form of ['fluvial','gorge']){
    const dry=paint(original,10,2,form).tiles[10];
    assert.deepEqual(geometry(dry).rim,geometry(original.tiles[10]).rim);
    assert(!geometry(dry).water.some(Boolean));
    check(dry);
  }
  assert.throws(()=>paint(landscape('island',8,8,1,'mixed',32),27,3,'volcano'));
  const all=b.tiles.map(t=>geometry(t).rim);
  for(const [i,t] of b.tiles.entries()){
    for(const [d,j] of [[1,t.c===b.nx-1?-1:i+1],[2,i+b.nx]])if(all[j])
      assert(fits(all[i],all[j],0,d)&&fits(all[j],all[i],0,(d+2)%4));
    if(!t.summit)continue;
    assert.deepEqual(all[i],geometry(original.tiles[i]).rim);
    const painted=paint(original,i,b.land[i],t.summit);
    assert.deepEqual(stl(painted.tiles[i]),stl(t));
    check(t);
    for(const p of printParts(t,defaults(8)))checkPart(p);
  }
  for(const scale of Object.keys(scales)){
    b.scale=scale;solve(b);drainage(b,false);
    const [cone,inlet,table]=[3,7,10].map(i=>landscapeSampler(b.tiles[i]));
    assert(cone(.5,.32)[0]>cone(.5,.5)[0]+3&&cone(.5,.61)[0]>cone(.5,.5)[0]+3);
    const flat=[.4,.5,.6].map(u=>table(u,.5)[0]);
    assert(Math.max(...flat)-Math.min(...flat)<.7&&flat[0]>table(.03,.5)[0]+5);
    assert(inlet(0,.5)[1]&&inlet(.5,.5)[1]&&inlet(.5,.5)[0]===sea);
    assert(inlet(.5,.2)[0]>sea+6&&inlet(.5,.8)[0]>sea+6&&!inlet(.95,.5)[1]);
    const gorge=landscapeSampler(b.tiles[14]),v=landscapeSampler({...b.tiles[14],summit:'fluvial'});
    let steeper=0;
    for(let j=0;j<=100;j++){
      const [z,w]=gorge(.5,j/100),[h,wet]=v(.5,j/100);
      assert.equal(w,wet);
      if(w)assert.equal(z,h);
      if(z>h+3)steeper++;
    }
    assert(steeper>5);
  }
}
// Un gest ràpid ha de donar un traçat continu, també en sentit invers.
{
  const b=landscape('random',8,24,1,'mixed',33,'regional',50,true,{rivers:1,branches:0,towns:0,roads:0});
  assert(b.land.every(Boolean));
  const snapshot=serialize(b);
  const stroke=(board,tool,indices,options={})=>{
    const s=startStroke(tool,options);
    for(const i of indices)extendStroke(board,s,i);
    return s;
  };
  const diagonal=[9,...between(8,9,47)];
  assert.deepEqual(diagonal,[47,...between(8,47,9)].reverse());
  for(const [a,i] of diagonal.slice(1).entries())assert(canLink(b,diagonal[a],i));
  const seaStroke=stroke(b,'paint',[0,33,65,88],{radius:1});
  const seaBoard=finishStroke(b,seaStroke);
  assert(seaStroke.changes.size>25&&!seaBoard.land[0]&&seaBoard.land[7]);
  assert.deepEqual(seaBoard.routes,b.routes);
  assert.equal(serialize(b),snapshot);
  const range=finishStroke(seaBoard,stroke(seaBoard,'paint',[3,31],{brush:'3'}));
  assert.equal(range.land[3],3);assert.equal(range.land[31],3);
  const river=stroke(range,'river',[53,48],{draft:{path:[],routes:range.routes,branch:false}});
  const basin=finishStroke(range,river);
  assert.deepEqual(basin.routes.at(-1),[53,52,51,50]);
  const branch=stroke(basin,'river',[29,53],{draft:{path:[],routes:basin.routes,branch:true}});
  const withBranch=finishStroke(basin,branch);
  assert.deepEqual(withBranch.routes.at(-1),[29,37,45,53]);
  const road=stroke(withBranch,'road',[28,68]),linked=finishStroke(withBranch,road);
  assert.equal(linked.roads.length,5);
  assert.equal(finishStroke(linked,road),null);
  const reverse=stroke(linked,'road',[68,28],{erase:true});
  assert.deepEqual(finishStroke(linked,reverse).roads,[]);
  const protectedArea=stroke(linked,'paint',[51,53],{radius:1});
  assert(protectedArea.blocked.has(52)&&protectedArea.changes.size);
  assert.equal(finishStroke(linked,protectedArea).land[52],linked.land[52]);
  assert.equal(serialize(deserialize(serialize(linked))),serialize(linked));
  drainage(linked,false);checkNetwork(linked);
  for(const i of [1,3,33,50,52,68]){
    const t=linked.tiles[i];check(t);
    for(const p of printParts(t,defaults(8)))checkPart(p);
  }
}
// Sorpresa reserva la xarxa i només ocupa grups de plana contigus.
for(const scale of ['local','regional','continental']){
  const make=v=>landscape('random',8,24,43,'mixed',v,scale,70);
  const old=make(38),b=make(40);
  assert(!old.tiles.some(t=>arid(t.summit)));
  for(const key of ['land','towns','roads','routes','zones'])assert.deepEqual(b[key],old[key]);
  assert.deepEqual(make(40).summits,b.summits);
  assert.deepEqual(deserialize(serialize(b)),b);
  const dry=b.tiles.flatMap((t,i)=>arid(t.summit)?[i]:[]);
  assert(dry.length>=4);
  const connected=new Set([dry[0]]);
  for(const i of connected){
    const t=b.tiles[i],h=t.hydro;
    assert.equal(b.land[i],1);
    assert(!(t.zone||t.town||t.links.length||h.near.includes(0)||h.segments.length||h.mouth||h.fan||h.pool));
    for(const j of dry){
      const other=b.tiles[j];
      if(Math.abs(t.c-other.c)+Math.abs(t.r-other.r)===1)connected.add(j);
    }
  }
  assert.equal(connected.size,dry.length);
  for(const form of ['desert','dunes']){
    const t=b.tiles.find(t=>t.summit===form);
    const features=geometry(t).features[0];
    assert(!features?.farm&&!features?.path);
    check(t);
    for(const part of printParts(t,defaults(8)))checkPart(part);
  }
  const edited=paint(b,dry[0],1);
  assert(!deserialize(serialize(edited)).tiles[dry[0]].summit);
}
assert(!landscape('random',4,4,43,'mixed',40).tiles.some(t=>arid(t.summit)));
assert(!landscape('random',8,8,20,'mixed',40).tiles.some(t=>arid(t.summit)));
assert(landscape('random',8,8,43,'mixed',40).tiles.some(t=>arid(t.summit)));

// Enllaç de la plana amb les dunes, incloses les peces diagonals.
for(const scale of ['local','regional','continental']){
  const make=v=>landscape('random',8,8,43,'continent',v,scale,50,false);
  const b=make(41);
  b.land.fill(1);b.summits={27:'dunes',28:'desert',35:'desert',36:'dunes'};solve(b);
  const old=make(40);
  old.land.fill(1);old.summits={...b.summits};solve(old);
  assert.deepEqual(deserialize(serialize(b)),b);
  assert.deepEqual(deserialize(serialize(old)),old);
  assert(!old.tiles.some(t=>t.hydro.desertEdge));
  assert.equal(b.tiles.filter(t=>t.hydro.desertEdge).length,12);
  assert.deepEqual(stl(b.tiles[0]),stl(old.tiles[0]));
  const a=b.tiles[26],corner=b.tiles[18],core=b.tiles[27];
  assert(desertDistance(corner,1,1)<.31);
  assert(desertDistance(core,.5,.5)<0);
  for(const [t,east,south] of [[corner,b.tiles[19],a],[a,core,b.tiles[34]],[core,b.tiles[28],b.tiles[35]]]){
    for(let i=0;i<=80;i++){
      const f=i/80;
      for(const [u,v,next,U,V] of [[1,f,east,0,f],[f,1,south,f,0]]){
        assert(Math.abs(desertDistance(t,u,v)-desertDistance(next,U,V))<1e-10);
        assert.equal(woodland(t,u,v,7),woodland(next,U,V,7));
        assert.equal(surfaceType(t,u,v,7),surfaceType(next,U,V,7));
      }
    }
  }
  let before=0,after=0;
  for(let j=0;j<40;j++)for(let i=0;i<40;i++){
    const u=i/40,v=j/40;
    const h=woodland(a,u,v,7),prior=woodland(old.tiles[26],u,v,7);
    if(u<.18)assert.equal(h,prior);
    if(u>.7){before+=Math.max(0,prior);after+=Math.max(0,h)}
    assert.equal(surfaceType(a,u,v,7),2);
  }
  assert(after>0&&after<before);
  for(const t of [a,corner,core]){
    check(t);
    for(const part of printParts(t,defaults(8)))checkPart(part);
  }
}

// Les dues formes àrides comparteixen el mateix encaix que la plana.
for(const scale of ['local','regional','continental']){
  const b=landscape('random',4,4,43,'mixed',38,scale,50,false);
  b.land.fill(1);b.summits={};solve(b);
  for(const brush of ['dunes','desert']){
    const stroke=startStroke('paint',{brush});
    extendStroke(b,stroke,4);extendStroke(b,stroke,7);
    const next=finishStroke(b,stroke);
    assert.deepEqual(deserialize(serialize(next)),next);
    for(let i=4;i<=7;i++){
      const t=next.tiles[i],g=geometry(t);
      assert.equal(t.summit,brush);
      assert(fits(g.rim,geometry(b.tiles[i]).rim,0));
      assert(!sand(t,.5,0));
      assert.equal(sand(t,1,.5),i<7);
      assert.equal(sand(t,0,.5),i>4);
      assert(g.labels.includes(0));
      if(i===5){
        if(brush==='desert')assert(g.labels.includes(3));
        check(t);
        for(const part of printParts(t,defaults(8)))checkPart(part);
      }
      if(i<7){
        const east=geometry(next.tiles[i+1]).rim;
        assert(fits(g.rim,east,0,1)&&fits(east,g.rim,0,3));
      }
    }
  }
}
// Afegir franges conserva la posició, els traços i la cota de sortida.
{
  const island=landscape('island'),copy=serialize(island);
  const decorated=landscape('island',8,8,1,'mixed',38);
  decorated.rocks=4;solve(decorated);
  drainage(decorated,false);
  for(const i of [11,12,25,29,51]){
    check(decorated.tiles[i]);
    for(const part of printParts(decorated.tiles[i],defaults(8)))checkPart(part);
  }
  const northwest=growLandscape(island,9,9,1,1);
  for(const t of northwest.tiles)if(!t.c||!t.r)check(t);
  const wide=resizeLandscape(island,9,8,50),big=growLandscape(wide,9,9);
  assert.equal(serialize(island),copy);
  assert.equal(reuseIndices(island,big).filter(i=>i>=0).length,64);
  assert.equal(reuseIndices(big,island)[63],70);
  assert.deepEqual(deserialize(serialize(big)),big);
  const long=landscape('random',8,24,1,'mixed',33,'regional',50,true,{rivers:1,branches:0,towns:0,roads:0});
  assert.throws(()=>growLandscape(long,8,25));
  assert.throws(()=>growLandscape(long,11,24));
  assert.throws(()=>growLandscape(long,7,24));
  for(const src of [terraceExample(),long]){
    const b=growLandscape(src,src.ny===24?9:8,src.ny===24?24:10);
    assert.deepEqual(deserialize(serialize(b)),b);
    const path=src.routes.find(p=>['sud','est'].includes(src.exits[p.at(-1)]?.side));
    const grown=b.routes[src.routes.indexOf(path)];
    assert(grown.length>path.length);
    for(const [k,i] of path.entries())assert.equal(b.tiles[grown[k]].hydro.bottom,src.tiles[i].hydro.bottom);
    const end=grown.at(-1);
    assert.equal(b.tiles[end].hydro.top,b.tiles[end].hydro.bottom);
    check(b.tiles[end]);
    for(const p of printParts(b.tiles[end],defaults(8)))checkPart(p);
    if(src.ny===24)continue;
    drainage(b,false);
    const rims=b.tiles.map(t=>geometry(t).rim);
    for(const [i,t] of b.tiles.entries())for(const [d,j] of [[1,t.c===b.nx-1?-1:i+1],[2,i+b.nx]])
      if(rims[j])assert(fits(rims[i],rims[j],0,d)&&fits(rims[j],rims[i],0,(d+2)%4));
  }
}
{
  // Quatre orientacions. Aigua sense cap interrupció fins al cap del fiord.
  for(const [w,h,side] of [[2,3,0],[4,3,1],[3,4,2],[3,2,3]]){
    const src=landscape('random',6,6,9,'mountains');
    src.summits={};src.land.fill(2);
    const long=side%2?w:h;
    const at=i=>[1+[0,w-1-i,0,i][side],1+[i,0,h-1-i,0][side]];
    for(let i=-1;i<=0;i++){
      const [x,y]=at(i);src.land[y*6+x]=0;
    }
    solve(src);
    const rect={x:1,y:1,w,h};
    const b=convertZone(src,rect,'fjord');
    assert.equal(b.tiles[7].zone.side,side);
    assert.deepEqual(deserialize(serialize(b)),b);
    assert.deepEqual(convertZone(b,rect,'original'),src);
    for(let i=0;i<long;i++){
      const [x,y]=at(i),t=b.tiles[y*6+x],sample=landscapeSampler(t);
      for(let j=0;j<=40;j++){
        const s=i+j/40;
        if(s>long-.43)break;
        const q=.5+.16*Math.sin(Math.PI*s)*Math.cos(1.7*s+9);
        const [u,v]=[[q,j/40],[1-j/40,q],[q,1-j/40],[j/40,q]][side];
        const [z,wet]=sample(u,v);
        assert(wet&&z===sea,'fiord '+[w,h,side,s,z]);
      }
    }
  }
}
{
  const b=regionalExample();
  assert.deepEqual(deserialize(serialize(b)),b);
  const before=structuredClone(b);before.zones=[];solve(before);
  assert.throws(()=>convertZone(before,{x:1,y:0,w:2,h:2},'fjord'),/2 × 3/);
  assert.throws(()=>convertZone(before,{x:5,y:0,w:3,h:3},'fjord'),/mar obert/);
  assert.throws(()=>convertZone(before,{x:2,y:4,w:1,h:1},'gorge'),/consecutives/);
  const geos=b.tiles.map(t=>geometry(t));
  for(const i of b.routes[0]){
    assert.equal(b.tiles[i].hydro.top,before.tiles[i].hydro.top);
    if(i===35){
      const joins=geos[i].rim;
      assert(edgeCode(joins[1]).endsWith('G'));
      assert.equal(mate(edgeCode(joins[1])),edgeCode(geos[i+1].rim[3]));
      assert(landscapeSampler(b.tiles[i])(1,.30)[0]>=15);
    }
    assert.equal(b.tiles[i].hydro.bottom,before.tiles[i].hydro.bottom);
  }
  drainage(b,false);
  for(const [i,t] of b.tiles.entries()){
    for(const [d,j] of [[1,t.c===b.nx-1?-1:i+1],[2,i+b.nx]])if(geos[j]){
      const a=geos[i].rim,c=geos[j].rim;
      assert(fits(a,c,0,d)&&fits(c,a,0,(d+2)%4),'unió '+i+' / '+j);
    }
    if(t.zone){
      check(t);
      for(const p of printParts(t,defaults(8)))checkPart(p);
    }
  }
}
{
  // Sorpresa v36. La mateixa xarxa i el mateix perímetre a cada regió.
  const make=(v,network=true,modular=true)=>landscape('random',8,24,43,'mixed',v,'continental',70,network,normalDensity,modular);
  const before=make(35),b=make(36);
  assert.deepEqual(before.zones,[]);
  assert.deepEqual(deserialize(serialize(before)),before);
  assert.deepEqual(b.zones,[
    {x:2,y:21,w:2,h:3,kind:'fjord'},{x:6,y:10,w:2,h:3,kind:'gorge'}
  ]);
  assert.equal(serialize(b),serialize(make(36)));
  assert.deepEqual(deserialize(serialize(b)),b);
  for(const key of ['land','routes','roads','towns','exits','summits'])assert.deepEqual(b[key],before[key]);
  assert.deepEqual(make(36,true,false).zones,[]);
  assert(!make(36,false).zones.some(z=>z.kind==='gorge'));
  const empty=b.zones.reduce((world,z)=>convertZone(world,z,'original'),b);
  assert.deepEqual(deserialize(serialize(empty)),empty);
  drainage(b,false);
  const rims=b.tiles.map(t=>geometry(t).rim);
  let joints=0;
  for(const [i,t] of b.tiles.entries()){
    const old=before.tiles[i];
    for(const k of ['top','bottom'])assert.equal(t.hydro[k],old.hydro[k]);
    if(t.zone){
      assert(!t.town&&!t.links.length);
      check(t);
      for(const p of printParts(t,defaults(8)))checkPart(p);
    }
    for(const [d,j] of [[1,t.c===b.nx-1?-1:i+1],[2,i+b.nx]])if(rims[j]){
      const e=(d+2)%4,a=rims[i],c=rims[j];
      assert(fits(a,c,0,d)&&fits(c,a,0,e),'Sorpresa '+i+' / '+j);
      assert.equal(mate(edgeCode(a[d])),edgeCode(c[e]));
      if(t.zone?.kind!==b.tiles[j].zone?.kind)assert.deepEqual(t.rim.edges[d],old.rim.edges[d]);
      joints++;
    }
  }
  assert.equal(joints,352);
  assert(edgeCode(rims[171][2]).endsWith('F'));
  assert(edgeCode(rims[86][2]).endsWith('G'));
  for(const [w,h] of [[8,24],[24,8],[8,8],[4,4]])for(let seed=0;seed<8;seed++){
    const world=landscape('random',w,h,seed,'mixed',36,'regional',60);
    assert.deepEqual(deserialize(serialize(world)),world);
    for(const z of world.zones){
      const ids=world.tiles.flatMap((t,i)=>t.zone?.kind===z.kind?[i]:[]);
      assert.equal(ids.length,z.w*z.h);
      assert(ids.filter(i=>world.land[i]>=2).length>=2);
      if(z.kind==='fjord')assert(!ids.some(i=>world.tiles[i].hydro.segments.length));
      else assert(world.routes.some(p=>p.some((i,k)=>k&&ids.includes(i)&&ids.includes(p[k-1]))));
    }
  }
}
// Pas marítim complet, editable des de totes dues ribes i sense mig pont.
{
  for(const vertical of [false,true]){
    const b=landscape('random',4,4,43,'continent',43,'regional',50,false);
    b.land.fill(1);b.summits={};b.land[5]=0;solve(b);
    const step=vertical?4:1,d=vertical?2:1,op=(d+2)%4;
    const a=5-step,c=5+step;
    const stroke=startStroke('road');
    extendStroke(b,stroke,a);extendStroke(b,stroke,5);
    assert(!finishStroke(b,stroke));
    extendStroke(b,stroke,c);
    const next=finishStroke(b,stroke);
    assert.deepEqual(deserialize(serialize(next)),next);
    assert.equal(next.roads.length,2);
    assert(!canLink(next,5-(vertical?1:4),5+(vertical?1:4)));
    const [left,g,right]=[a,5,c].map(i=>geometry(next.tiles[i]));
    assert(fits(left.rim,g.rim,0,d)&&fits(g.rim,left.rim,0,op));
    assert(fits(g.rim,right.rim,0,d)&&fits(right.rim,g.rim,0,op));
    assert(edgeCode(g.rim[d]).endsWith('=P'));
    assert.equal(mate(edgeCode(g.rim[d])),edgeCode(right.rim[op]));
    assert.equal(g.bridges.length,4);
    for(const p of g.bridges){
      assert(p.marine&&p.gap>=1&&(p.hi-p.lo-2)*.625<=12);
      for(let s=p.lo+2;s<=p.hi-2;s++){
        assert(g.water[p.at(s,0)]);
        assert.equal(g.positions[3*p.at(s,0)+2],Math.fround(4.4));
      }
    }
    const t=next.tiles[5];
    check(t);for(const part of printParts(t,defaults(8)))checkPart(part);
    const erase=startStroke('road',{erase:true});
    extendStroke(next,erase,c);extendStroke(next,erase,a);
    assert.deepEqual(finishStroke(next,erase),b);
    const broken=structuredClone(next);broken.roads.pop();assert.throws(()=>solve(broken));
    next.bridges=false;solve(next);assert.equal(geometry(next.tiles[5]).bridges.length,0);
  }
  const b=landscape('random',8,24,43,'mixed',43,'regional',70);
  assert(b.tiles.some(t=>t.seaway));
  const rural=b.tiles.find(t=>t.links.length&&!t.town&&geometry(t).features[0]?.homes);
  assert(rural);
  const g=geometry(rural),f=g.features[0];
  const bare=geometry({...rural,details:{...rural.details,paths:false,farms:false}});
  assert(fits(g.rim,bare.rim,0)&&fits(bare.rim,g.rim,0));
  const [x,y]=f.path[0];
  assert.equal(bare.built[y*(g.nx+1)+x],1);
  for(const [x,y] of f.homes)assert.equal(g.built[y*(g.nx+1)+x],2);
  check(rural);for(const part of printParts(rural,defaults(8)))checkPart(part);
  assert.deepEqual(deserialize(serialize(b)),b);
}
// Les dues capes de detall tenen la mateixa planta en totes les combinacions.
{
  const {landRoute,replaceBridge}=await import('./detours.js');
  const old=landscape('random',8,24,43,'mixed',43,'regional',70);
  assert.deepEqual(deserialize(serialize(old)),old);
  assert.equal(landRoute(old,98),null);
  const route=landRoute(old,105);
  assert.deepEqual(route.path,[97,96,104,112,113]);
  const removed=structuredClone(old);
  replaceBridge(removed,105,null);solve(removed);
  assert.equal(removed.roads.length,old.roads.length-2);
  assert(removed.tiles[98].seaway&&!removed.tiles[105].seaway);
  replaceBridge(old,105,route);solve(old);
  const b=landscape('random',8,24,43,'mixed',44,'regional',70);
  assert.deepEqual(b.roads,old.roads);
  assert.deepEqual(b.land,old.land);
  assert.deepEqual(b.routes,old.routes);
  assert.deepEqual(b.towns,old.towns);
  assert.deepEqual(deserialize(serialize(b)),b);
  const stroke=startStroke('road');
  extendStroke(b,stroke,97);extendStroke(b,stroke,113);
  const manual=finishStroke(b,stroke);
  assert(deserialize(serialize(manual)).tiles[105].seaway);
  const malformed=JSON.parse(serialize(b));malformed.details.paths=4;
  assert.throws(()=>deserialize(JSON.stringify(malformed)));
  const t=b.tiles[76],levels=[0,1,2,3],at=(paths,farms)=>({...t,details:{...t.details,paths,farms}});
  const variations=levels.map(l=>geometry(at(l,l)));
  for(const [i,g] of variations.entries()){
    const f=g.features[0];
    assert.equal(f.paths?.length??0,i);
    if(i)assert(f.homes.length>(variations[i-1].features[0].homes?.length??0));
    for(const j of levels){
      const other=geometry(at(i,j));
      assert.deepEqual(other.features[0].paths,f.paths);
      assert.deepEqual(other.features[0].homes,variations[j].features[0].homes);
      assert(fits(other.rim,variations[0].rim,0)&&fits(variations[0].rim,other.rim,0));
    }
  }
  for(const tile of [at(3,3),...route.path.map(i=>b.tiles[i])]){
    check(tile);for(const part of printParts(tile,defaults(8)))checkPart(part);
  }
}
// La via arran de mar fa servir les dues boques de la peça. No hi ha
// cap obertura sota la calçada ni sortides noves per les vores laterals.
{
  const {shorePath}=await import('./strand.js');
  const b=landscape('random',8,24,43,'mixed',45,'regional',70);
  const t=b.tiles[105],g=geometry(t),coast=shorePath(t);
  assert(coast&&coast.point(.5)[0]<.35);
  assert.equal(g.bridges.length,0);
  assert(geometry(b.tiles[98]).bridges.length>0);
  assert.deepEqual(deserialize(serialize(b)),b);
  for(const [d,j] of [97,106,113,104].entries()){
    const r=geometry(b.tiles[j]).rim;
    assert(fits(g.rim,r,0,d)&&fits(r,g.rim,0,(d+2)%4));
    assert.equal(mate(edgeCode(g.rim[d])),edgeCode(r[(d+2)%4]));
  }
  for(let i=0;i<=g.nx;i++){
    const [x,y]=coast.point(i/g.nx);
    const k=Math.round(x*g.nx)+Math.round(y*g.nx)*(g.nx+1);
    assert(!g.water[k]&&g.built[k]===1);
    assert(Math.abs(g.positions[3*k+2]-6.73)<.001);
  }
  const rural=b.tiles[65],f=geometry(rural).features[0];
  assert.equal(f.connectors.length,1);
  for(const [x,y] of f.connectors[0])assert(Math.min(x,y,g.nx-x,g.nx-y)>4);
  for(const farms of [0,1,2,3]){
    const o=geometry({...rural,details:{...rural.details,farms}});
    assert.deepEqual(o.features[0].paths,f.paths);
    assert(fits(o.rim,geometry(rural).rim,0));
  }
  for(const tile of [t,b.tiles[97],b.tiles[113],rural]){
    check(tile);for(const part of printParts(tile,defaults(8)))checkPart(part);
  }
  delete t.coastRoad;solve(b);
  assert(geometry(t).bridges.length>0);
  assert.deepEqual(deserialize(serialize(b)),b);
}
// Carreteres consecutives de costa. Els dos extrems continuen sent
// intercanviables amb v45. Només les juntes internes són laterals.
{
  const b=landscape('random',8,24,43,'mixed',46,'regional',70);
  const old=landscape('random',8,24,43,'mixed',45,'regional',70);
  assert.deepEqual(deserialize(serialize(b)),b);
  assert.deepEqual(b.roads,old.roads);
  assert.deepEqual(b.land,old.land);
  assert.deepEqual(b.routes,old.routes);
  assert.deepEqual(stl(b.tiles[105]),stl(old.tiles[105]));
  const passages=[];
  for(const i of [83,113]){
    const [a,c]=[i,i+8].map(j=>geometry(b.tiles[j]));
    const [u,v]=[i,i+8].map(j=>geometry(old.tiles[j]));
    const wet=g=>g.water.slice(0,(g.nx+1)**2);
    assert.deepEqual(wet(a),wet(u));assert.deepEqual(wet(c),wet(v));
    assert.deepEqual(a.rim[0],u.rim[0]);assert.deepEqual(c.rim[2],v.rim[2]);
    assert(fits(a.rim,c.rim,0,2)&&fits(c.rim,a.rim,0,0));
    assert(!fits(a.rim,v.rim,0,2));
    const code=edgeCode(a.rim[2]);
    assert.equal(code,i===83?'4=→':'4=←');
    assert.equal(mate(code),edgeCode(c.rim[0]));
    assert.equal(mate(mate(code)),code);
    for(const g of [a,c]){
      for(const [x,y] of g.features[0].coastalPath){
        const k=Math.round(y*g.nx)*(g.nx+1)+Math.round(x*g.nx);
        assert(!g.water[k]&&g.built[k]===1);
        assert(Math.abs(g.positions[3*k+2]-6.73)<.001);
      }
    }
    passages.push(a.rim);
  }
  assert(fits(passages[0],passages[1],2,2));
  for(const t of [b.tiles[113],b.tiles[121],region(b,105,1,3)]){
    check(t);for(const part of printParts(t,defaults(8)))checkPart(part);
  }
  b.followCoast=false;solve(b);
  assert.deepEqual(deserialize(serialize(b)),b);
  for(const i of [83,91,113,121])assert.deepEqual(stl(b.tiles[i]),stl(old.tiles[i]));
  // Cinc peces de plana amb mar al nord, sense ponts ni vies automàtiques.
  const strip=landscape('random',7,4,91,'continent',46,'regional',50,false);
  strip.land.fill(1);strip.land.fill(0,0,7);strip.summits={};
  strip.roads=Array.from({length:6},(_,i)=>[7+i,8+i]);solve(strip);
  const run=strip.tiles.slice(8,13).map(t=>geometry(t));
  assert(run.every(g=>g.features[0]?.coastalPath));
  for(let i=1;i<run.length;i++){
    const a=run[i-1].rim,c=run[i].rim;
    assert(fits(a,c,0,1)&&fits(c,a,0,3));
    assert.equal(edgeCode(a[1]),'4=←');
    assert.equal(edgeCode(c[3]),'4=→');
  }
  strip.roads.splice(2,1);solve(strip);
  assert(!strip.tiles[9].rim.edges[1].lateral&&!strip.tiles[10].rim.edges[3].lateral);
}
// Conreus i catàleg. El gravat de la base no depèn del lloc al visor.
import {pieceCode,alphabet,decodePiece} from './piece-code.js';
import {catalogueJSON,mergeCatalogue,portableCode,restorePiece} from './catalogue.js';
{
  // Llegir primer el codi imprès, sense carregar ni el tauler ni un inventari.
  const {board,i}=restorePiece('35r69 uk5xj'),tile=board.tiles[i];
  assert.equal(i,49);assert.equal(board.seed,43);
  assert.equal(pieceCode(tile),'35R69UK5XJ');
  const prior=restorePiece('ADE7W-GTHPH-F');
  assert.equal(prior.i,i);
  assert.deepEqual(geometry(tile).positions,geometry(prior.board.tiles[i]).positions);
  assert.deepEqual(geometry(tile).rim,geometry(prior.board.tiles[i]).rim);
  const digest=t=>createHash('sha256').update(stl(t)).digest('hex');
  assert.equal(digest(deserialize(serialize(prior.board)).tiles[i]),'bc86de0898d4a38c02667678b0976e82f25b3a922cf02e7e669df812714bdecb');
  const old=JSON.parse(serialize(board));delete old.codeVersion;
  assert.equal(pieceCode(deserialize(JSON.stringify(old)).tiles[i]),'ADE7WGTHPHF');
  old.codeVersion=3;assert.throws(()=>deserialize(JSON.stringify(old)));
  const codes=board.tiles.map(pieceCode);
  assert.equal(new Set(codes).size,81);assert(codes.every(s=>s.length===10));
  for(const [seed,previous] of [[0,'66NV78HF'],[2047,'E2VXMVHD9HF'],[2048,'E2W9FNDJVHF'],[50000,'EM89U8RF2VHF'],[500000,'CHYWUVW9P8HHF'],[4294967295,'UY9D9HWK4CXGNHF']]){
    const b=landscape('random',9,9,seed,'mixed',47,'local',70);
    const code=pieceCode(b.tiles[i]);
    assert.equal(code.length,seed<2048?10:12);
    assert.equal(decodePiece(previous).board.seed,seed);
    const recovered=restorePiece(code.match(/.{1,4}/g).join('\n'));
    assert.equal(recovered.i,i);
    assert.deepEqual(stl(recovered.board.tiles[i]),stl(b.tiles[i]));
  }
  const extreme=landscape('random',9,9,4294967295,'mountains',47,'local',70);
  const word=pieceCode(extreme.tiles[i]);
  assert.equal(word.length,15);assert.equal(decodePiece(word).board.style,'mountains');
  for(const [w,h,seed,pos] of [[4,4,5000,0],[24,10,13500,239],[10,24,2048,111],[9,9,20000,49]]){
    const b=landscape('random',w,h,seed,'mountains',47,'continental',70);
    const text=pieceCode(b.tiles[pos]),copy=decodePiece(text);
    assert.equal(text.length,12);
    assert.deepEqual([copy.board.nx,copy.board.ny,copy.i,copy.board.seed],[w,h,pos,seed]);
  }
  const special=landscape('random',9,9,43,'mixed',47,'local',70,true,{rivers:0,branches:2,towns:3,roads:2,paths:1,farms:0});
  special.tiles[i].variant=special.tiles[i].variant%15+1;solve(special);
  const custom=pieceCode(special.tiles[i]);
  assert.equal(custom.length,12);
  assert.deepEqual(stl(decodePiece(custom).board.tiles[i]),stl(special.tiles[i]));
  const portable=structuredClone(board);portable.foot='P1C';solve(portable);
  assert.equal(restorePiece(portableCode(portable,i)).board.foot,'P1C');
}
{
  const b=landscape('random',8,24,43,'mixed',47,'local',70);
  const codes=b.tiles.map(pieceCode);
  assert.equal(new Set(codes).size,192);
  assert(codes.every(code=>code.length===5&&[...code].every(c=>alphabet.includes(c))));
  assert.deepEqual(deserialize(serialize(b)).tiles.map(pieceCode),codes);
  const t=b.tiles[112],g=geometry(t);
  assert.equal(pieceCode(t),'FV2F7');
  const recovered=restorePiece('fv2f7');
  assert.deepEqual(stl(recovered.board.tiles[recovered.i]),stl(t));
  assert.equal(decodePiece('0OIL1'),null);
  assert.equal(decodePiece('99999'),null);
  const saved=[serialize(b)];
  assert.deepEqual(mergeCatalogue([],catalogueJSON(saved)),saved);
  assert.deepEqual(mergeCatalogue(saved,catalogueJSON(saved)),saved);
  assert.throws(()=>mergeCatalogue(saved,catalogueJSON([...saved,'{}'])));
  assert(g.features[0].fields>2);
  assert(coverage(g).count.filter(Boolean).length<=4);
  const other=structuredClone(b);other.fields=0;solve(other);
  const original=geometry(other.tiles[112]);
  const options=pieceCode(other.tiles[112]);
  assert.equal(options.length,10);
  const adjusted=decodePiece(options);
  assert.deepEqual(check(other.tiles[112]),stl(adjusted.board.tiles[adjusted.i]));
  const edited=structuredClone(b);
  edited.land[112]=3;solve(edited);
  const full=portableCode(edited,112);
  assert(full.startsWith('TP1:'));
  const manual=restorePiece(full);
  assert.deepEqual(check(edited.tiles[112]),stl(manual.board.tiles[manual.i]));
  const large=landscape('random',11,14,4294967295,'mixed',47,'regional',60);
  const long=pieceCode(large.tiles[25]),copy=decodePiece(long);
  assert.equal(long.length,12);
  assert.deepEqual(check(large.tiles[25]),stl(copy.board.tiles[copy.i]));
  for(const part of printParts(large.tiles[25],defaults(8)))checkPart(part);
  assert.deepEqual(g.rim,original.rim);
  assert(coverage(g).count[0]>coverage(original).count[0]);
  assert.notEqual(pieceCode(t),pieceCode(other.tiles[112]));
  const grown=growLandscape(b,9,24,1,0);
  assert.equal(pieceCode(grown.tiles[127]),pieceCode(t));
  assert.deepEqual(stl(t),stl(grown.tiles[127]));
  const outlet=landscape('random',8,8,1,'mixed',47);
  const inland=deserialize(serialize(growLandscape(outlet,9,9,1,1)));
  assert.deepEqual(stl(outlet.tiles[6]),stl(inland.tiles[16]));
  const reduced=resizeLandscape(b,4,4,70);
  assert.equal(pieceCode(reduced.tiles[0]),codes[0]);
  const limited=structuredClone(b);limited.fields=3;solve(limited);
  assert(!geometry(limited.tiles[112]).features[0]?.fields);
  const plain=structuredClone(b);plain.fields=0;plain.engrave=false;delete plain.foot;delete plain.codeVersion;solve(plain);
  const previous=landscape('random',8,24,43,'mixed',46,'local',70);
  assert.deepEqual(stl(plain.tiles[112]),stl({...previous.tiles[112],engrave:false}));
  const classic=deserialize(serialize(plain));
  assert.deepEqual(stl(classic.tiles[112]),stl(plain.tiles[112]));
  assert.equal(pieceCode({...t,foot:'P1C'}),pieceCode(t));
  for(const tile of [t,large.tiles[25],other.tiles[112]]){
    const profile={...defaults(8),base:0};
    const sum=(target,p)=>Array.from(printParts(target,p),checkPart).reduce((a,b)=>a+b,0);
    const normal=sum(tile,profile);
    for(const foot of ['P1C','S1C']){
      const target={...tile,foot};
      const total=sum(target,{...profile,ink:{id:1,top:.6}});
      const removed=foot==='P1C'?4*6*(6.6+12)/2*2.6:0;
      assert(Math.abs(normal-total-removed)<.01,'volum de l’acabat '+foot);
      check(target);
    }
  }
  const example=landscape('island',8,8,1,'mixed',47,'local',50);
  const missing=new Set(alphabet);
  for(const tile of [t,...example.tiles,...b.tiles]){
    if(![...pieceCode(tile)].some(c=>missing.has(c)))continue;
    for(const c of pieceCode(tile))missing.delete(c);
    check(tile);
    for(const part of printParts(tile,defaults(8)))checkPart(part);
  }
  assert(!missing.size);
  check(region(b,112,2,2));
}
console.log({profiles:profiles.size,lakeSamples:area,bay:[countWater(1),countWater(15)]});
console.log({comparisons,solids});
