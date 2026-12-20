import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {landscape} from './landscape.js';
import {region} from './mesh.js';
import {blockSize,blockGeometry} from './tray-block.js';
import {bambuBlock} from './bambu.js';
import {defaults} from './filaments.js';

// Comprovem les coordenades escrites a l'XML, després de l'arrodoniment.
function volume(v,indices){
  let total=0;
  for(let i=0;i<indices.length;i+=3){
    const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
    total+=((v[b]-v[a])*(v[c+1]-v[a+1])-(v[b+1]-v[a+1])*(v[c]-v[a]))*(v[a+2]+v[b+2]+v[c+2])/6;
  }
  return total;
}

async function check(board,index,size,filaments,groove=false){
  const area=region(board,index,2,2,groove);
  const blob=await bambuBlock(board,area,size,4);
  const files=unzipSync(new Uint8Array(await blob.arrayBuffer()));
  const read=path=>strFromU8(files[path]);
  const xml=read('3D/3dmodel.model'),config=read('Metadata/model_settings.config');
  const project=JSON.parse(read('Metadata/project_settings.config'));
  const meta=JSON.parse(read('Metadata/bloc.json'));
  assert.equal(meta.c,area.c);assert.equal(meta.r,area.r);assert.equal(meta.groove,groove);
  assert.equal(meta.width,size.width);assert.equal(meta.slot,size.slot);
  assert.equal(meta.colors.length,filaments);
  assert.deepEqual(project.filament_colour,meta.colors.map(c=>c.toUpperCase()));
  assert.equal(project.flush_volumes_matrix.length,filaments**2);
  assert.equal(config.match(/<plate>/g).length,1);
  assert.equal(xml.match(/<item /g).length,1);
  const offset=((256-size.width)/2).toFixed(6);
  assert(xml.includes('1 '+offset+' '+offset+' 0" printable="1"'));
  const used=new Set();
  let sum=0;
  for(const [,id,slot,mesh] of xml.matchAll(/<object id="(\d+)" [^>]+pindex="(\d+)"><mesh>([\s\S]*?)<\/mesh>/g)){
    const part=config.split('<part id="'+id+'"')[1].split('</part>')[0];
    assert(part.includes('key="extruder" value="'+(+slot+1)+'"'));
    assert(+slot<filaments);
    used.add(+slot);
    const v=[],f=[],edges=new Set();
    for(const [,x,y,z] of mesh.matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/g))v.push(+x,+y,+z);
    const n=v.length/3;
    function edge(a,b){
      assert(a<n&&b<n&&a!==b);
      if(!edges.delete(b*n+a)){assert(!edges.has(a*n+b));edges.add(a*n+b)}
    }
    for(const [,a,b,c] of mesh.matchAll(/<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"/g)){
      edge(+a,+b);edge(+b,+c);edge(+c,+a);
      f.push(+a,+b,+c);
    }
    assert.equal(edges.size,0,'Aresta oberta al volum '+id);
    const solid=volume(v,f);assert(solid>0);sum+=solid;
  }
  assert.equal(used.size,filaments);
  const {positions,indices,walls}=blockGeometry(area,size);
  const reference=volume(positions,indices)+volume(walls,Uint32Array.from({length:walls.length/3},(_,i)=>i));
  assert(Math.abs(reference-sum)<.05,'Diferència de volum de '+(reference-sum)+' mm³');
  console.log('Bloc B1 ·',size.width,'mm ·',used.size,'filaments · diferència de volum',Math.abs(reference-sum).toFixed(4),'mm³');
}
const sample=side=>landscape('random',8,24,43,'mixed',47,'local',side);
const board=sample(70);
await check(board,64,blockSize(70),4);
assert.equal(await bambuBlock(board,region(board,64,2,2),blockSize(70),4,false,()=>false),null);
board.print=defaults(4);
await check(board,128,blockSize(70,.2,1.5),4,true);
const mono=sample(50);
mono.print=defaults(1);
await check(mono,0,blockSize(50,.3,2),1);
