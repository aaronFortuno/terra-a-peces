import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {landscape} from './landscape.js';
import {geometry} from './mesh.js';
import {coverage} from './ams.js';
import {defaults} from './filaments.js';
import {serialize} from './composition.js';
import {lotPlan,bambuLot} from './bambu.js';

const island=side=>landscape('island',8,8,1,'mixed',47,'regional',side);
const board=island(70),ids=[25,16,24,17],before=serialize(board);
const samples=[];
for(const i of ids)samples[i]=coverage(geometry(board.tiles[i]));
const plan=lotPlan(board,ids,4,true,samples);
assert.deepEqual(plan,lotPlan(board,ids));
assert.deepEqual(plan.items.map(t=>[t.name,t.x,t.y]),[['A3',56,130],['B3',130,130],['A4',56,56],['B4',130,56]]);
assert.equal(plan.profile.colors.length,4);
assert(plan.merged.length>0);
assert(lotPlan(board,ids,4,false,samples).profile.colors.length>4);
for(const invalid of [[],[1,1],[0,64],[-1],[.3],Array.from({length:10},(_,i)=>i)])
  assert.throws(()=>lotPlan(board,invalid));
for(const side of [50,60,70]){
  const b=island(side),n=side===70?9:16;
  const selected=Array.from({length:n},(_,k)=>k*3);
  const {items,bed}=lotPlan(b,selected);
  if(side!==60)assert(items.every(t=>t.y>=5&&t.y+side<=bed-33));
  for(const a of items){
    for(const v of [a.x,a.y])assert(v>=0&&v+side<=bed);
    for(const z of items)if(z!==a)assert(Math.max(Math.abs(a.x-z.x),Math.abs(a.y-z.y))>=side+4);
  }
}
async function check(picks,capacity){
  const expected=lotPlan(board,picks,capacity);
  const bytes=await (await bambuLot(board,picks,capacity)).arrayBuffer();
  const files=unzipSync(new Uint8Array(bytes));
  const read=k=>strFromU8(files['Metadata/'+k]);
  const model=strFromU8(files['3D/3dmodel.model']),config=read('model_settings.config');
  const lot=JSON.parse(read('lot.json'));
  assert.equal(read('composicio.json'),serialize(board));
  assert.deepEqual(lot.items,expected.items);
  assert.deepEqual(lot.colors,expected.profile.colors);
  assert.equal(config.match(/<plate>/g).length,1);
  assert.equal(config.match(/<model_instance>/g).length,picks.length);
  assert.equal(model.match(/<item /g).length,picks.length);
  for(const {name,x,y} of lot.items){
    assert(model.includes('name="'+name+'" type="model"><components>'));
    assert(model.includes('1 '+x.toFixed(6)+' '+y.toFixed(6)+' 0" printable="1"'));
  }
  for(const [,slot] of config.matchAll(/key="extruder" value="(\d+)"/g))assert(+slot>=1&&+slot<=lot.colors.length);
}
await check(ids,4);
await check([0,31,42],1);
assert.equal(serialize(board),before);
board.print=defaults(4);
assert.deepEqual(lotPlan(board,ids,2).profile.assignments,board.print.assignments);
await check([9,47],2);
console.log('Lot a mida · 1 placa, objectes independents, paletes, límits i posicions correctes');
