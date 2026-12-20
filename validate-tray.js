import assert from 'node:assert/strict';
import {unzipSync} from 'fflate';
import {tray,traySize,butterfly,trayKit,testPlate,gaps,fits,floor,lip,depth,wall,divider,radius} from './tray.js';
import {binarySTL} from './mesh.js';

// Comprovem el fitxer que rebrà el laminador, amb les coordenades Float32.
function check(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const n=view.getUint32(80,true),edges=new Map();
  assert.equal(bytes.length,84+n*50);
  const vertices=[];
  let volume=0;
  for(let i=0;i<n;i++){
    const face=[0,1,2].map(j=>[0,1,2].map(k=>view.getFloat32(96+50*i+12*j+4*k,true)));
    vertices.push(...face);
    const [a,b,c]=face;
    volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
    for(let k=0;k<3;k++){
      const p=face[k].join(),q=face[(k+1)%3].join();
      const key=p<q?p+' / '+q:q+' / '+p;
      const list=edges.get(key)??[];list.push(p<q?1:-1);edges.set(key,list);
    }
  }
  for(const [key,pair] of edges)assert(pair.length===2&&pair[0]===-pair[1],key);
  assert(volume>0);
  return {vertices,volume};
}

for(const gap of gaps)for(let cols=1;cols<=4;cols++)for(let rows=1;rows<=4;rows++){
  const {width:w,height:h,pitch}=traySize(cols,rows,gap);
  const {vertices,volume}=check(binarySTL(tray(cols,rows,gap)));
  const approx=(a,b)=>Math.abs(a-b)<.00002;
  for(const [k,max] of [w,h,7].entries()){
    assert.equal(Math.min(...vertices.map(v=>v[k])),0);
    assert(approx(Math.max(...vertices.map(v=>v[k])),max));
  }
  const hole=24*radius**2*Math.sin(Math.PI/24);
  const expected=w*h*(floor+lip)-cols*rows*(hole*floor+(50+2*gap)**2*lip)-2*(cols+rows)*6*(6+3.3)*depth;
  assert(Math.abs(volume-expected)<.04);
  assert(approx(pitch-2*gap-50,divider)&&divider===2*wall);
  for(const [axis,len,across] of [[0,cols,h],[1,rows,w]])for(const side of [0,across]){
    for(let i=0;i<len;i++){
      const center=(i+.5)*pitch;
      for(const sign of [-1,1])for(const z of [0,depth]){
        for(const [offset,d] of [[3.3,0],[6,6]]){
          assert(vertices.some(v=>approx(v[axis],center+sign*offset)&&approx(v[1-axis],Math.abs(side-d))&&approx(v[2],z)));
        }
      }
    }
  }
}
for(const j of fits){
  const {vertices}=check(binarySTL(butterfly(j)));
  for(const [x,y,z] of vertices){
    const d=Math.abs(y-6);
    assert(d<=6-j+.00001&&z<depth);
    const gap=(3.3+.45*d-Math.abs(x-6))/Math.hypot(1,.45);
    assert(gap>=j-.00001);
    if(z>.1&&z<2.2)assert(Math.abs(gap-j)<.00001);
  }
}
assert.throws(()=>tray(5,1));assert.throws(()=>tray(2,2,-.1));assert.throws(()=>butterfly(0));
for(const gap of gaps){
  const {pitch}=traySize(1,1,gap);
  const {vertices}=check(binarySTL(testPlate(gap)));
  const pieces=Array.from({length:5},()=>[]);
  for(const [x,y,z] of vertices){
    const i=y>=17?Number(x>pitch+2.5):3+Math.round((x-pitch-2.5)/20);
    pieces[i].push([x,y,z]);
  }
  for(const part of pieces){
    assert.equal(Math.min(...part.map(p=>p[2])),0);
    check(binarySTL(Float32Array.from(part.flat())));
  }
  const extent=p=>Math.max(...p.map(v=>v[0]))-Math.min(...p.map(v=>v[0]));
  assert(extent(pieces[2])>extent(pieces[3])&&extent(pieces[3])>extent(pieces[4]));
}
for(const n of [1,2]){
  const kit=unzipSync(trayKit(n,n).bytes);
  assert.equal(Object.keys(kit).length,6);
  for(const [name,bytes] of Object.entries(kit))if(name.endsWith('.stl'))check(bytes);
}
console.log('Safates S1 · 48 formats, 3 papallones i 2 paquets STL correctes');
