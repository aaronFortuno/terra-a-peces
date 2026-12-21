import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {landscape} from './landscape.js';
import {geometry} from './mesh.js';
import {coverage,planAMS} from './ams.js';
import {printProfile} from './filaments.js';
import {lotPlan,bambuLot,localPlate} from './bambu.js';
import {outerLayers} from './layers.js';
import {skin} from './cover.js';
import {analyse,bandCollector,incompatible,layerSpec,maskFor,heightBands,standardLayers,inkReport} from './print-height.js';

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
  if(report.ink){
    masks=masks.slice();masks[report.ink.layer-1]|=1<<report.ink.id;
  }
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
assert.equal(lot.profile.base,3); // Amb el bosc al nucli, el verd clar només ocupa les capes 20–36.
assert.deepEqual(lot.report.windows[2].filter(([a])=>a>3),[[20,36]]);
assert.equal(lot.report.ink.layer,3);
assert.equal(lot.report.ink.top,.6);
assert.notEqual(lot.report.ink.id,lot.profile.base);
const light=['#ffffff','#ffeeee','#102040'];
assert.equal(inkReport([1,1,1,1,7],light,0,3,standardLayers,true).ink.id,2);
assert.equal(inkReport([1,1,1,1,7],light,0,3,layerSpec(.1,.2),true).ink.layer,4);
assert(!inkReport([1,1,1,1,1],light,0,4,standardLayers,true).ink);
assert(!inkReport([1,1,1,1,7],light,0,3,standardLayers,false).ink);
const bands=ids.map(i=>samples[i].bands);
verify(lot.report,maskFor(bands,lot.profile));
assert.equal(analyse(maskFor(bands,{...lot.profile,base:0}),4).peak,5);
assert.deepEqual(lotPlan(coast,ids,4,false).report,lot.report);
const blob=await bambuLot(coast,ids,4,false,samples);
const files=unzipSync(new Uint8Array(await blob.arrayBuffer()),{filter:x=>x.name.startsWith('Metadata/')});
const metadata=JSON.parse(strFromU8(files['Metadata/lot.json']));
assert.equal(strFromU8(files['Metadata/model_settings.config']).match(/Fons del gravat/g).length,9);
assert.equal(metadata.colors.length,6);assert.equal(metadata.base,lot.profile.base);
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

const grid=landscape('random',9,9,43,'mixed',47,'local',70);
const sampleGrid=grid.tiles.map(t=>{const g=geometry(t);return {...coverage(g),bands:heightBands(g)}});
const run=repair=>planAMS(grid,1,1,false,printProfile(grid),sampleGrid,4,{...standardLayers,repair});
const exact=run(false),adjusted=run(true);
assert(exact.plates<=10);
assert.equal(exact.conflicts.length,8);
assert.equal(adjusted.plates,9);
assert.equal(adjusted.conflicts.length,0);
assert.deepEqual(new Set(adjusted.tileColors.filter(t=>t.merged.length).map(t=>t.name)),new Set(exact.conflicts.map(t=>t.name)));
for(const group of [exact,adjusted]){
  const names=[];
  let previous=[];
  for(const {colors} of group.lots){
    if(colors.length<=4)for(const [i,c] of previous.entries()){
      if(i<colors.length&&colors.includes(c))assert.equal(colors[i],c);
    }
    previous=colors.length<=4?colors:[];
  }
  for(const lot of group.lots)for(const [p,blocks] of lot.plates.entries()){
    if(group===adjusted)assert.equal(blocks.length,9);
    for(const t of localPlate(lot,p)){
      names.push(t.name);
      assert(t.localBase>=0&&t.localBase<lot.colors.length&&t.localBase===blocks[0].localBase);
      assert(t.x>=0&&t.y>=0&&t.x+70<=256&&t.y+70<=256);
    }
    const masks=blocks.map(t=>maskFor([sampleGrid[t.area.r*9+t.area.c].bands],{assignments:t.local,base:t.localBase}));
    verify(lot.reports[p],Array.from({length:Math.max(...masks.map(m=>m.length))},(_,j)=>masks.reduce((m,a)=>m|a[j],0)));
  }
  assert.equal(names.length,81);assert.equal(new Set(names).size,81);
}
console.log('Tauler de 9 × 9 · '+exact.plates+' plaques amb colors originals, '+adjusted.plates+' amb ajust selectiu.');
