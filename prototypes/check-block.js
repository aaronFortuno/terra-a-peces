// node prototypes/check-block.js [--stl] des de l'arrel del repositori.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {landscape} from '../landscape.js';
import {region,geometry,surface} from '../mesh.js';
import {traySize,lip,dividers,gaps} from '../tray.js';
import {sides} from '../sizes.js';
import {blockSize,trayBlock} from '../tray-block.js';

const size=blockSize();
assert.equal(size.gap,.1);assert.equal(size.divider,1);
const near=(x,y)=>assert(Math.abs(x-y)<.00002,`${x} ≠ ${y}`);
function check(bytes,top,size){
  const {side,width,depth,pitch,gap,divider}=size;
  const tray=traySize(2,2,gap,divider,side);
  const offset=(tray.width-width)/2;
  near(offset-tray.wall,gap);
  near(tray.pitch-tray.wall-(offset+side),gap);
  near(offset+pitch-(tray.pitch+tray.wall),gap);
  near(tray.width-tray.wall-(offset+width),gap);
  near(depth-lip,.3);
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const vertices=new Map(),edges=new Map();
  const n=view.getUint32(80,true);
  const area=[0,0,0,0];
  let volume=0,ceiling=0,minimum=Infinity;
  assert.equal(84+50*n,bytes.length);
  for(let i=0;i<n;i++){
    const face=[0,1,2].map(j=>[0,1,2].map(k=>view.getFloat32(96+50*i+12*j+4*k,true)));
    const ids=face.map(p=>{
      const key=p.join();
      if(!vertices.has(key))vertices.set(key,vertices.size);
      return vertices.get(key);
    });
    for(let k=0;k<3;k++){
      const a=ids[k],b=ids[(k+1)%3],id=Math.min(a,b)*2**24+Math.max(a,b);
      const sign=a<b?1:-1;
      if(edges.has(id)){assert.equal(edges.get(id),-sign,'Aresta mal orientada o repetida');edges.set(id,0)}
      else edges.set(id,sign);
    }
    const [a,b,c]=face;
    const signed=((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2;
    volume+=signed*(a[2]+b[2]+c[2])/3;
    if(top&&i<top.indices.length/3)for(let j=0;j<3;j++){
      const z=top.positions[3*top.indices[3*i+j]+2];
      assert.equal(face[j][2],z);
      minimum=Math.min(minimum,z);
    }
    if(signed>=0)continue;
    if(face.every(p=>p[2]===0)){
      const x=+(a[0]>side),y=+(a[1]>side);
      for(const p of face)for(const [k,q] of [x,y].entries())
        assert(p[k]>=q*pitch-.00002&&p[k]<=q*pitch+side+.00002);
      area[2*y+x]-=signed;
    }else if(face.every(p=>p[2]===depth)){
      assert([0,1].some(k=>face.every(p=>p[k]>=side-.00002&&p[k]<=pitch+.00002)));
      ceiling-=signed;
    }
  }
  assert([...edges.values()].every(value=>value===0),'Hi ha arestes obertes');
  assert.equal(vertices.size-edges.size+n,top?2:0);
  assert(volume>0);
  for(const a of area)assert(Math.abs(a-(top?side*side:side*side-(side-5)**2))<.003);
  assert(Math.abs(ceiling-(top?width*width-4*side*side:20*size.slot))<.005);
  if(top){
    assert(minimum-depth>1.5);
    console.log(side,'mm ·',n,'triangles, volum',volume.toFixed(1),'mm³, sostre de ranures',ceiling.toFixed(2),'mm²');
  }
}

for(const side of sides)for(const gap of gaps)for(const divider of dividers){
  const fit=blockSize(side,gap,divider);
  check(trayBlock(null,fit),null,fit);
}
for(const [side,gap,divider] of [[50,.1,1.5],[60,.3,2]]){
  const fit=blockSize(side,gap,divider);
  const b=landscape('random',8,24,43,'mixed',47,'local',side);
  const area=region(b,64,2,2,true);
  check(trayBlock(area,fit),surface(geometry(area)),fit);
}
const board=landscape('random',8,24,43,'mixed',47,'local',70);
const sample=region(board,64,2,2);
assert.throws(()=>trayBlock(region(board,0,1,2),size));
assert.throws(()=>trayBlock(sample,blockSize(50)));
for(const [name,input] of [['marc',null],['bloc',sample]]){
  const bytes=trayBlock(input,size);
  check(bytes,input&&surface(geometry(input)),size);
  if(process.argv.includes('--stl')){
    mkdirSync('tmp',{recursive:true});
    writeFileSync(`tmp/${name}-B1-2x2-70mm-separador-1mm-joc-${size.gap}mm.stl`,bytes);
  }
}
