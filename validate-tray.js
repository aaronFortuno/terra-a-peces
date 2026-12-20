import assert from 'node:assert/strict';
import {unzipSync} from 'fflate';
import {tray,traySize,butterfly,trayKit,testPlate,gaps,fits,floor,lip,depth,dividers} from './tray.js';
import {sides} from './sizes.js';
import {binarySTL} from './mesh.js';
import {flexKey,flexPlate,preloads} from './tray.js';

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

for(const side of sides)for(const divider of dividers)for(const gap of gaps)for(let cols=1;cols<=4;cols++)for(let rows=1;rows<=4;rows++){
  const {width:w,height:h,pitch,wall,radius}=traySize(cols,rows,gap,divider,side);
  const {vertices,volume}=check(binarySTL(tray(cols,rows,gap,divider,side)));
  const approx=(a,b)=>Math.abs(a-b)<.00002;
  for(const [k,max] of [w,h,7].entries()){
    assert.equal(Math.min(...vertices.map(v=>v[k])),0);
    assert(approx(Math.max(...vertices.map(v=>v[k])),max));
  }
  const hole=24*radius**2*Math.sin(Math.PI/24);
  assert.equal(side/2-radius,8);
  assert(pitch/2-radius-6>2);
  const expected=w*h*(floor+lip)-cols*rows*(hole*floor+(side+2*gap)**2*lip)-2*(cols+rows)*6*(6+3.3)*depth;
  // La quantificació Float32 de l'STL creix amb la mida de la placa.
  assert(Math.abs(volume-expected)<Math.max(.04,expected*3e-7));
  assert(approx(pitch-2*gap-side,divider)&&divider===2*wall);
  for(const [axis,len] of [[0,cols],[1,rows]])for(let i=0;i<len;i++)
    for(const edge of [i*pitch+wall,(i+1)*pitch-wall])
      assert(vertices.some(v=>approx(v[axis],edge)&&approx(v[2],floor+lip)));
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
assert.throws(()=>tray(2,2,.2,0));
assert.throws(()=>tray(2,2,.2,1,65));
for(const side of sides)for(const divider of dividers)for(const gap of gaps){
  const {pitch}=traySize(1,1,gap,divider,side);
  const {vertices}=check(binarySTL(testPlate(gap,divider,side)));
  for(const flexible of [true,false]){
    const files=unzipSync(trayKit(2,2,gap,flexible,divider,side).bytes);
    const file=Object.keys(files).find(k=>k.startsWith('safata-'));
    assert(file.includes('-'+side+'mm-'));
    assert.deepEqual(files[file],binarySTL(tray(2,2,gap,divider,side)));
    if(flexible)assert.deepEqual(files['prova-safata-1x1.stl'],binarySTL(tray(1,1,gap,divider,side)));
    else assert.deepEqual(files['prova-encaix.stl'],binarySTL(testPlate(gap,divider,side)));
  }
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
// En repòs, només sobresurten quatre ressalts. Mesurem la distància
// perpendicular a cada flanc de la ranura en tots dos sentits d'unió.
function checkFlex(bytes,delta){
  const {vertices,volume}=check(bytes);
  assert(Math.abs(volume-(delta===.06?192.697:193.187))<.001);
  assert.equal(new Set(vertices.map(v=>v.join())).size,vertices.length/6); // Un ull passant.
  for(const turn of [false,true]){
    const peaks=[-Infinity,-Infinity,-Infinity,-Infinity];
    for(const [u,v,z] of vertices){
      const [x,y]=turn?[v-6,6-u]:[u-6,v-6];
      const d=Math.abs(turn?x:y),width=Math.abs(turn?y:x);
      const offset=(width-3.3-.45*d)/Math.hypot(1,.45);
      assert(d<=5.82001&&z>=0&&z<=2.40001&&z<depth);
      if(!z)assert(offset<=-.13999);
      if(offset>0)assert(d>3.69&&d<5.55);
      const index=Number(x>0)+2*Number(y>0);
      peaks[index]=Math.max(peaks[index],offset);
    }
    for(const p of peaks)assert(Math.abs(p-delta)<.00001);
  }
  for(const [z,r] of [[0,1.16],[2.4,.84]]){
    const radii=vertices.filter(v=>Math.abs(v[2]-z)<.00001).map(([x,y])=>Math.hypot(x-6,y-6));
    assert(Math.abs(Math.min(...radii)-r)<.00001);
  }
}
assert.throws(()=>flexKey(0));
assert.deepEqual(tray(2,2),tray(2,2,.1,1,70));
assert.equal(traySize(2,2).wall,.5);
assert.equal(traySize(2,2).pitch,71.2);
const flex=unzipSync(trayKit(2,2,.2,true,2,50).bytes);
for(const name of ['safata-S1-2x2-50mm-joc-0-20.stl','prova-safata-1x1.stl'])
  assert.deepEqual(flex[name],binarySTL(name.startsWith('prova')?tray(1,1,.2,2,50):tray(2,2,.2,2,50)));
checkFlex(flex['A-flex-006.stl'],.06);
checkFlex(flex['B-flex-012.stl'],.12);
assert.deepEqual(flex['prova-flex-A-B.stl'],binarySTL(flexPlate()));
const plate=check(flex['prova-flex-A-B.stl']);
const parts=[[],[],[],[]];
for(const [x,y,z] of plate.vertices){
  const col=Number(x>14),row=Number(y>14);
  parts[col*2+row].push(x-16*col,y-16*row,z);
}
for(const [i,part] of parts.entries())checkFlex(binarySTL(Float32Array.from(part)),preloads[Math.floor(i/2)]);
console.log('Safates S1 · 432 formats, 3 papallones rígides, 2 de flexibles i placa A/B correctes');
