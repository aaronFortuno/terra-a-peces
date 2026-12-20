import assert from 'node:assert/strict';
import {landscape,glacialExample,regionalExample,terraceExample,paint} from './landscape.js';
import {cropLandscape,growLandscape,resizeLandscape,reuseIndices} from './resize.js';
import {serialize,deserialize} from './composition.js';
import {geometry,stl,regions} from './mesh.js';
import {fits} from './fits.js';
import {coverage} from './ams.js';
import {solve} from './hydrology.js';
import {convertZone} from './zones.js';
import {bambuProject} from './bambu.js';
import {unzipSync,strFromU8} from 'fflate';

const reopen=b=>deserialize(serialize(b));
const island=scale=>landscape('island',8,8,1,'mixed',38,scale);
let checked=0;
const identical=(a,b)=>{
  assert.equal(Buffer.compare(stl(a),stl(b)),0,'Canvi al retall '+a.c+','+a.r);
  checked++;
};
// El camp de dunes ha de conservar la fase del vent en moure l'origen.
{
  const b=landscape('random',8,8,43,'mixed',41);
  const cut=reopen(cropLandscape(b,7,7,1,1));
  const grown=reopen(growLandscape(b,9,9,1,1));
  for(const t of b.tiles.filter(t=>t.hydro.sand||t.hydro.desertEdge)){
    identical(t,cut.tiles[(t.r-1)*7+t.c-1]);
    identical(t,grown.tiles[(t.r+1)*9+t.c+1]);
  }
}
for(const scale of ['regional','local','continental']){
  const b=island(scale),copy=serialize(b);
  let a=b;
  for(const [w,h,left,top] of [[8,7,0,1],[7,7,1,0],[6,7,0,0],[6,6,0,0]]){
    a=reopen(cropLandscape(a,w,h,left,top));
    assert.equal(reuseIndices(b,a).filter(i=>i>=0).length,w*h);
  }
  assert.equal(serialize(b),copy);
  assert.equal(regions(a,1,1).length,36);
  assert(Object.values(a.exits).some(e=>e.outside));
  const rims=[],counts={stream:0,path:0};
  for(const [j,t] of a.tiles.entries()){
    const old=b.tiles[(1+t.r)*8+t.c+1];
    identical(old,t);
    const g=geometry(t);
    rims.push(g.rim);
    for(const k in counts)if(g.features[0]?.[k])counts[k]++;
    if(t.c)assert(fits(rims[j-1],rims[j],0,1)&&fits(rims[j],rims[j-1],0,3));
    if(t.r)assert(fits(rims[j-6],rims[j],0,2)&&fits(rims[j],rims[j-6],0,0));
  }
  assert(counts.stream>0&&counts.path>0);
  assert.deepEqual(growLandscape(a,8,8,1,1),b);
  a.details.streams=a.details.paths=false;solve(a);
  assert.deepEqual(reopen(a),a);
  for(const t of a.tiles){
    const info=geometry(t).features[0];
    assert(!info?.stream&&!info?.path);
  }
}
for(const b of [glacialExample(),terraceExample(),regionalExample()]){
  const a=reopen(cropLandscape(b,4,4,2,2));
  solve(a);
  for(const t of a.tiles)identical(b.tiles[(t.r+2)*8+t.c+2],t);
  assert.deepEqual(growLandscape(a,b.nx,b.ny,2,2),b);
  assert.throws(()=>cropLandscape(a,3,4));
}
const sample=island('regional');
const view=cropLandscape(sample,5,5,2,2);
assert(view.tiles.some(t=>t.links.some(d=>[t.r,4-t.c,4-t.r,t.c][d]===0)));
const shifted=growLandscape(reopen(cropLandscape(landscape('random',8,24,43),8,23,0,1)),8,24);
assert.equal(shifted.crop.source.ny,25);
assert.deepEqual(reopen(shifted),shifted);
const empty=landscape('random',8,8,47,'mountains',38);
const edited=paint(cropLandscape(empty,6,6,1,1),0,1);
const zoned=convertZone(edited,{x:1,y:1,w:2,h:2},'pair');
assert.equal(growLandscape(reopen(zoned),8,8,1,1).land[9],1);
assert.equal(reopen(zoned).zones[0].kind,'pair');
assert.equal(resizeLandscape(view,6,4,50).tiles.length,24);
assert.throws(()=>deserialize(JSON.stringify({...JSON.parse(serialize(view)),window:{x:-1,y:0,nx:4,ny:4}})));

// El pressupost es comprova sobre les categories presents, incloses les
// unions refinades. Un filament lliure permet roca, un límit ple la descarta.
const rockTile=sample.tiles[11];
assert(!geometry(rockTile).features[0]?.rocks);
for(const limit of [2,3,4]){
  const b=structuredClone(sample);b.rocks=limit;solve(b);
  const g=geometry(reopen(b).tiles[11]);
  assert.equal(!!g.features[0]?.rocks,limit>2);
  assert(coverage(g).count.filter(Boolean).length<=limit);
  assert.deepEqual(g.rim,geometry(rockTile).rim);
  if(limit===2)identical(rockTile,b.tiles[11]);
}
const model=cropLandscape(sample,4,4,1,1);
model.rocks=4;solve(model);
const archive=unzipSync(new Uint8Array(await (await bambuProject(model,1,1)).arrayBuffer()));
const packages=archive['3D/3dmodel.model']?[archive]:
  Object.keys(archive).filter(k=>k.endsWith('.3mf')).map(k=>unzipSync(archive[k]));
const instances=packages.reduce((n,files)=>n+strFromU8(files['Metadata/model_settings.config']).match(/<model_instance>/g).length,0);
assert.equal(instances,16);
assert.deepEqual(deserialize(strFromU8(archive['composicio.json']??archive['Metadata/composicio.json'])),model);
console.log('Retall · '+checked+' STL idèntics, 16 peces al 3MF, tres escales, rius, vies, regions i pressupost de filaments correctes');
