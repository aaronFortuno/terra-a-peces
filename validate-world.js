import assert from 'node:assert/strict';
import {strFromU8,unzipSync} from 'fflate';
import {worldLandscape,landscape} from './landscape.js';
import {sector,worldRecipe} from './world-config.js';
import {overview,chunkSize} from './world-mesh.js';
import {normalDensity} from './networks.js';
import {geometry,stl} from './mesh.js';
import {serialize,deserialize} from './composition.js';
import {bambuLot} from './bambu.js';
import {fits} from './fits.js';

const input={nx:30,ny:50,seed:42,side:70,style:'mixed',scale:'regional',autoNetwork:true,density:normalDensity};
assert.throws(()=>worldRecipe({...input,nx:65}));
assert.throws(()=>worldRecipe({...input,ny:0}));
assert.throws(()=>worldRecipe({...input,seed:1.5}));
assert.throws(()=>landscape('random',30,50,42,'mixed',48));
const small=worldLandscape({...input,nx:8,ny:24});
assert.deepEqual(small.tiles,landscape('random',8,24,42,'mixed',48,'regional',70).tiles);
const world=worldLandscape(input),saved=serialize(world);
assert.throws(()=>deserialize(saved)); // Mai al taller de 240 peces.
const rebuilt=worldLandscape(JSON.parse(saved));
assert.deepEqual(world.tiles,rebuilt.tiles);
let bytes=0;
for(let i=0;i<world.tiles.length;i+=chunkSize){
  const {color,position,faces,count}=overview(world,i);
  assert.equal(position.length,color.length);
  assert.equal(faces.length%count,0);
  assert(position.every(Number.isFinite));
  assert(faces.every(k=>k<position.length/3));
  bytes+=position.byteLength+color.byteLength+faces.byteLength;
}
assert(bytes<10e6);
assert.equal(sector(world,0,3).ids[0],0);
const {ids}=sector(world,1499,3);
assert.equal(ids.at(-1),1499);
const rims=ids.map(i=>geometry(world.tiles[i]).rim);
for(let i=0;i<9;i++){
  for(const [d,j] of [[1,i+1],[2,i+3]])if(d===1?i%3<2:i<6){
    assert(fits(rims[i],rims[j],0,d)&&fits(rims[j],rims[i],0,(d+2)%4));
  }
}
assert.deepEqual(stl(world.tiles[1499]),stl(rebuilt.tiles[1499]));
const file=await bambuLot(world,ids,4,true);
const zip=unzipSync(new Uint8Array(await file.arrayBuffer()));
assert.equal(strFromU8(zip['Metadata/composicio.json']),saved);
const lot=JSON.parse(strFromU8(zip['Metadata/lot.json']));
assert.deepEqual(lot.items.map(t=>t.i),ids);
assert.equal(lot.items.at(-1).name,'C30-F50');
assert(lot.colors.length<=4);
console.log('Món immens · 1.500 peces, '+bytes+' bytes de malla, 12 juntes, reobertura i placa de 9 peces correctes');
