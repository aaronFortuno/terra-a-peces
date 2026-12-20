import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {landscape} from './landscape.js';
import {geometry} from './mesh.js';
import {coverage,planAMS} from './ams.js';
import {printProfile} from './filaments.js';
import {lotPlan,bambuLot} from './bambu.js';
import {outerLayers} from './layers.js';
import {skin} from './cover.js';
import {analyse,bandCollector,incompatible,layerSpec,maskFor,heightBands,standardLayers} from './print-height.js';

const schedule=analyse([3,5,3],2);
assert.equal(schedule.status,'swap');
assert.deepEqual(schedule.changes.map(c=>[c.layer,c.from,c.to]),[[2,1,2],[3,2,1]]);
assert.equal(analyse([3,5,6],2).status,'mapping');
assert.equal(analyse([1,2,4,0,1],1).changes.length,3);
assert.deepEqual(analyse([1,7,7,1,7],2).problems,[{start:2,end:3},{start:5,end:5}]);
assert.equal(analyse([1,2,3],2).status,'auto');
assert.throws(()=>layerSpec(0,.2));
const artificial=[[0,.2,.4,.6],[.2,.4]];
assert.deepEqual([...maskFor([artificial],{assignments:[0,1]},layerSpec(.2,.2))],[1,2,1]);
assert.deepEqual([...maskFor([artificial],{assignments:[0,1]},layerSpec(.1,.2))],[1,2,2,1,1]);

const verify=(report,masks)=>{
  assert.equal(report.peak,Math.max(...masks.map(m=>m.toString(2).replaceAll('0','').length)));
  if(report.status!=='swap')return;
  const loaded=report.initial.slice();
  assert.equal(loaded.length,report.capacity);
  for(const [i,m] of masks.entries()){
    for(const c of report.changes.filter(x=>x.layer===i+1)){
      assert.equal(loaded[c.slot],c.from);
      loaded[c.slot]=c.to;
    }
    assert.equal(m&loaded.reduce((v,s)=>v|(1<<s),0),m);
  }
};
const coast=landscape('random',8,24,43,'mixed',47,'local',70);
const ids=[53,162,2,132,62,104,8,9,10],samples=[];
for(const i of ids){
  const g=geometry(coast.tiles[i],undefined,skin),collector=bandCollector(g,skin);
  outerLayers(g,collector);
  samples[i]={...coverage(g,skin),bands:collector.bands};
}
const lot=lotPlan(coast,ids,4,false,samples);
assert.equal(lot.report.total,6);
assert.equal(lot.report.peak,4);
assert.equal(lot.report.changes.length,2);
assert.equal(lot.profile.base,2);
const bands=ids.map(i=>samples[i].bands);
verify(lot.report,maskFor(bands,lot.profile));
assert.equal(analyse(maskFor(bands,{...lot.profile,base:0}),4).peak,5);
assert.deepEqual(lotPlan(coast,ids,4,false).report,lot.report);
const blob=await bambuLot(coast,ids,4,false,samples);
const files=unzipSync(new Uint8Array(await blob.arrayBuffer()),{filter:x=>x.name.startsWith('Metadata/')});
const metadata=JSON.parse(strFromU8(files['Metadata/lot.json']));
assert.equal(metadata.colors.length,6);assert.equal(metadata.base,2);
assert.match(strFromU8(files['Metadata/capes.txt']),/2 canvis manuals/);
const b=landscape('island',8,8,1,'mixed',47,'regional',70);
const counts=b.tiles.map(t=>{const g=geometry(t);return {...coverage(g),bands:heightBands(g)}});
const plan=spec=>planAMS(b,1,1,false,printProfile(b),counts,4,spec);
const previous=plan(),next=plan(standardLayers);
assert(next.plates<previous.plates);
assert(next.conflicts.length<previous.conflicts.length);
const seen=new Set();
for(const lot of next.lots)for(const [p,blocks] of lot.plates.entries()){
  assert(blocks.length<=9);
  const ms=blocks.map(t=>{
    assert(!seen.has(t.name));seen.add(t.name);
    const {r,c}=t.area.tiles[0];
    return maskFor([counts[r*b.nx+c].bands],{assignments:t.local,base:t.localBase});
  });
  const all=Array.from({length:Math.max(...ms.map(m=>m.length))},(_,j)=>ms.reduce((m,a)=>m|a[j],0));
  const result=lot.reports[p];
  verify(result,all);
  if(incompatible(result))assert(blocks.every(t=>next.conflicts.includes(t)));
}
assert.equal(seen.size,64);
console.log('Capes · costa de 9 peces amb 6 filaments, 4 ranures, 2 canvis. Illa de 64 peces · '+previous.plates+' → '+next.plates+' plaques.');
