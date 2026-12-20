import earcut from 'earcut';
import {binarySTL} from './mesh.js';
import {sides,defaultSide} from './sizes.js';
import {strToU8,zipSync} from 'fflate';

// Prototip S1. Les coordenades són mm. La paret exterior és mitja
// divisòria. El joc de la peça i el de la clau són independents.
export const dividers=[1,1.5,2],floor=3.8,lip=3.2,depth=2.6;
export const gaps=[.1,.2,.3],fits=[.05,.15,.25];
export const defaultGap=gaps[0],defaultDivider=dividers[0];
const throat=3.3,tip=6,reach=6,slope=(tip-throat)/reach;
export function traySize(cols,rows,gap=defaultGap,divider=defaultDivider,side=defaultSide){
  if(![cols,rows].every(n=>Number.isInteger(n)&&n>=1&&n<=4)||!gaps.includes(gap)||!dividers.includes(divider)||!sides.includes(side))
    throw Error('Mida o joc de safata invàlids.');
  // Mateixa franja de suport de 8 mm sota cada peça i mateixes ranures S1.
  const pitch=side+2*gap+divider,radius=side/2-8;
  return {cols,rows,gap,divider,side,radius,wall:divider/2,pitch,width:cols*pitch,height:rows*pitch};
}

// Tots els contorns es recorren en sentit antihorari vistos des de dalt.
const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
const at=(p,z)=>[p[0],p[1],z];
function solid(){
  const pts=[];
  const tri=(a,b,c)=>pts.push(...a,...b,...c);
  function cap(outline,holes,z,up){
    const points=[...outline],starts=[];
    for(const hole of holes){starts.push(points.length);points.push(...hole)}
    const indices=earcut(points.flat(),starts);
    for(let i=0;i<indices.length;i+=3){
      const a=at(points[indices[i]],z),b=at(points[indices[i+1]],z),c=at(points[indices[i+2]],z);
      if(up)tri(a,b,c);else tri(a,c,b);
    }
  }
  function band(loop,low,high,inside=false,upper=loop){
    for(let i=0;i<loop.length;i++){
      const j=(i+1)%loop.length;
      const a=at(loop[i],low),b=at(loop[j],low),c=at(upper[j],high),d=at(upper[i],high);
      if(inside){tri(a,c,b);tri(a,d,c)}
      else{tri(a,b,c);tri(a,c,d)}
    }
  }
  return {tri,cap,band,mesh:()=>Float32Array.from(pts)};
}

export function tray(cols,rows,gap=defaultGap,divider=defaultDivider,side=defaultSide){
  const {pitch,wall,radius,width:w,height:h}=traySize(cols,rows,gap,divider,side);
  const {tri,cap,band,mesh}=solid();
  const outline=rect(0,0,w,h),base=[],holes=[];
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const cell=rect(x*pitch+wall,y*pitch+wall,pitch-divider,pitch-divider);
    const hole=Array.from({length:48},(_,k)=>{
      const a=k*Math.PI/24;
      return [(x+.5)*pitch+radius*Math.cos(a),(y+.5)*pitch+radius*Math.sin(a)];
    });
    holes.push(hole);
    cap(rect(x*pitch,y*pitch,pitch,pitch),[cell],floor+lip,true);
    band(hole,0,floor,true);
    cap(cell,[hole],floor,true);
    band(cell,floor,floor+lip,true);
  }
  const turns=[(x,y)=>[x,y],(x,y)=>[w-y,x],(x,y)=>[w-x,h-y],(x,y)=>[y,h-x]];
  for(const [d,turn] of turns.entries()){
    const start=outline[d],end=outline[(d+1)%4],rim=[start];
    base.push(start);
    for(let i=0;i<(d%2?rows:cols);i++){
      const x=(i+.5)*pitch;
      const socket=[turn(x-throat,0),turn(x-tip,reach),turn(x+tip,reach),turn(x+throat,0)];
      base.push(...socket);rim.push(socket[0],socket[3]);
      cap(socket,[],depth,false);
    }
    // Els llavis de cada entrada divideixen només l'aresta de baix.
    rim.push(end);
    for(let i=1;i<rim.length;i++)tri(at(rim[i-1],depth),at(rim[i],depth),at(start,floor+lip));
    for(let i=0;i<(d%2?rows:cols);i++)
      tri(at(end,depth),at(turn((i+1)*pitch,0),floor+lip),at(turn(i*pitch,0),floor+lip));
  }
  band(base,0,depth);
  cap(base,holes,0,false);
  return mesh();
}

// Dos bisells faciliten l'entrada i deixen marge a la primera capa.
// El joc es mesura en perpendicular als flancs inclinats.
export function butterfly(clearance){
  if(!fits.includes(clearance))throw Error('Joc de papallona invàlid.');
  const {cap,band,mesh}=solid();
  const shape=bevel=>{
    const j=clearance+bevel,r=reach-j,a=throat-j*Math.hypot(1,slope),b=a+r*slope;
    return [[-b,-r],[b,-r],[a,0],[b,r],[-b,r],[-a,0]].map(([x,y])=>[x+tip,y+reach]);
  };
  const bottom=shape(.2),body=shape(0),top=shape(.3);
  cap(bottom,[],0,false);band(bottom,0,.2,false,body);
  band(body,.2,2.1);band(body,2.1,2.4,false,top);cap(top,[],2.4,true);
  return mesh();
}

// Flex F1. Quatre braços independents i una rampa d'entrada a la cara
// de la placa. Només els coixinets han de superar el contorn nominal S1.
export const preloads=[.06,.12];
function flexSection(delta,z){
  const {sin,cos,hypot,PI}=Math;
  const k=hypot(1,slope),slot=.94,beam=.92,gap=.14;
  const flank=x=>throat+slope*x-gap*k;
  const root=1.38,center=flank(root)-(beam+slot/2)*k;
  const tilt=Math.atan(slope),pad=4.62,span=.93;
  const path=[[0,flank(0)]];
  const rise=Math.min(1,z/.8)*(delta+gap+.01)-.01;
  for(let i=0;i<=14;i++){
    const x=pad+span*(i/7-1);
    path.push([x,flank(x)+k*rise*sin(i*PI/14)**2]);
  }
  path.push([5.72,flank(5.72)-.11],[5.72,flank(5.72)-beam*k+.16],[5.56,flank(5.56)-beam*k]);
  // Arrodonim el fons de l'escletxa per evitar una aresta viva a l'arrel.
  for(let i=0;i<=14;i++){
    const a=PI/2+tilt+i*PI/14;
    path.push([root+slot/2*cos(a),center+slot/2*sin(a)]);
  }
  path.push([5.61,flank(5.61)-(beam+slot)*k],[5.82,flank(5.82)-(beam+slot)*k-.2]);
  const right=path.concat(path.slice(1).reverse().map(([x,y])=>[x,-y]),[[0,-flank(0)]]);
  const ring=right.concat(right.slice(1,-1).reverse().map(([x,y])=>[-x,y])).reverse();
  // L'ull cònic permet agafar la clau per sota amb unes pinces.
  const r=1.16-Math.max(0,z-1.6)*.4;
  const hole=Array.from({length:40},(_,i)=>[r*cos(-i*PI/20),r*sin(-i*PI/20)]);
  return [ring,hole].map(loop=>loop.map(([x,y])=>[Math.fround(tip-y),Math.fround(reach+x)]));
}
export function flexKey(delta){
  if(!preloads.includes(delta))throw Error('Ressalt de papallona invàlid.');
  const {cap,band,mesh}=solid();
  let prev=flexSection(delta,0),low=0;
  cap(prev[0],[prev[1]],0,false);
  for(const z of [.8,1.6,2.4]){
    const next=flexSection(delta,z);
    // L'ull ja es recorre en sentit horari.
    for(const [i,loop] of prev.entries())band(loop,low,z,false,next[i]);
    prev=next;low=z;
  }
  cap(prev[0],[prev[1]],low,true);
  return mesh();
}

// Dues A a l'esquerra i dues B a la dreta, sense haver de repetir la safata.
export function flexPlate(){
  const keys=preloads.map(flexKey),points=new Float32Array(4*keys[0].length);
  let i=0;
  for(const [col,key] of keys.entries())for(const y of [0,16]){
    for(let j=0;j<key.length;j+=3){
      points[i++]=key[j]+col*16;points[i++]=key[j+1]+y;points[i++]=key[j+2];
    }
  }
  return points;
}

export const mm=n=>Number(n.toFixed(2)).toLocaleString('ca');
const label=j=>j.toFixed(2).replace('.','-');

// Cinc cossos separats en un sol STL. El marge de 5 mm deixa espai
// entre les dues bases. Les claus van ordenades de més justa a més ampla de joc.
export function testPlate(gap=defaultGap,divider=defaultDivider,side=defaultSide){
  const {pitch}=traySize(1,1,gap,divider,side);
  const sample=tray(1,1,gap,divider,side);
  const parts=[sample,sample,...fits.map(butterfly)];
  const points=new Float32Array(parts.reduce((n,p)=>n+p.length,0));
  let k=0;
  for(const [i,p] of parts.entries()){
    const x=i<2?i*(pitch+5):pitch+2.5-tip+20*(i-3);
    const y=i<2?17:0;
    for(let j=0;j<p.length;j+=3){
      points[k++]=p[j]+x;points[k++]=p[j+1]+y;points[k++]=p[j+2];
    }
  }
  return points;
}

export function trayKit(cols,rows,gap=defaultGap,flex=false,divider=defaultDivider,side=defaultSide){
  const {width,height,pitch,wall}=traySize(cols,rows,gap,divider,side);
  const files={},name='safata-S1-'+cols+'x'+rows+'-'+side+'mm-joc-'+label(gap)+(divider===2?'':'-separador-'+label(divider));
  const info=`Separadors de ${mm(divider)} mm i vores de ${mm(wall)} mm. Amb les peces centrades queden ${mm(divider+2*gap)} mm entre elles.
Pas de ${mm(pitch)} mm. Combina safates per a la mateixa mida de peça, separador i joc per banda (${mm(gap)} mm).${divider===1?'\nComprova al laminador que la paret de 0,5 mm sigui contínua.':''}`;
  files[name+'.stl']=binarySTL(tray(cols,rows,gap,divider,side));
  if(flex){
    if(cols!==1||rows!==1)files['prova-safata-1x1.stl']=binarySTL(tray(1,1,gap,divider,side));
    files['prova-flex-A-B.stl']=binarySTL(flexPlate());
    files['A-flex-006.stl']=binarySTL(flexKey(preloads[0]));
    files['B-flex-012.stl']=binarySTL(flexKey(preloads[1]));
    files['Muntatge.txt']=strToU8(`Terra a peces · Safata S1 · Papallones Flex F1 · Prototip pendent de prova física

Si ja tens safates S1, imprimeix només prova-flex-A-B.stl.
La safata de ${cols} × ${rows} cel·les fa ${mm(width)} × ${mm(height)} × 7 mm.
Per a tessel·les soltes de ${side} × ${side} mm.
${info}
Si no en tens, imprimeix dues còpies de l’STL d’1 × 1 amb les ranures cap a la placa.

1. Imprimeix la prova al 100 %, en mm, sense girar ni redistribuir els quatre cossos.
   Vist des de dalt amb X cap a la dreta, tens dues A a l’esquerra i dues B a la dreta.
   Separa-les en retirar-les. Els STL individuals serveixen per repetir la variant escollida.
   Amb broquet de 0,4 mm, prova capes de 0,2 mm, línies de 0,45 mm, dues parets,
   farciment complet i sense suports. Revisa que els quatre braços de 0,92 mm siguin
   continus i les escletxes de 0,94 mm, obertes. Retira les rebaves.
2. Deixa les safates cap per avall sobre la taula. Alinea les mitges ranures.
   Comença amb A (ressalt de 0,06 mm). Introdueix primer la cara que tocava la placa.
   L’ull estret queda a la vista. Prem el centre amb els dits, sense forçar.
   Posa una clau a cada unió. Si balla o cau, prova B (0,12 mm) a totes les unions.
3. Per separar les safates, estira perpendicularment amb unes pinces fines de punta
   roma obertes suaument dins de l’ull. No facis palanca sobre les aletes.
   Prova cinc muntatges i desmuntatges. Descarta les claus deformades, blanques o esquerdades.

La retenció vertical depèn de la fricció. No aixequis les safates carregades ni hi pengis pes.
Peces petites. Muntatge i desmuntatge a càrrec d’un adult i fora de l’abast dels més petits.
`);
    return {name:name+'-flex-F1.zip',bytes:zipSync(files)};
  }
  files['prova-encaix.stl']=binarySTL(testPlate(gap,divider,side));
  for(const j of fits)files['papallona-'+label(j)+'.stl']=binarySTL(butterfly(j));
  files['Muntatge.txt']=strToU8(`Terra a peces · Safata S1 · Prototip pendent de prova física

${cols} × ${rows} cel·les per a tessel·les individuals de ${side} × ${side} mm.
Exterior de ${mm(width)} × ${mm(height)} × 7 mm. Joc de ${mm(gap)} mm per banda.
${info}
No hi encaixen els blocs de diverses tessel·les ni les peces d’una altra mida.

1. Imprimeix primer prova-encaix.stl. Inclou dues safates d’1 × 1 i tres papallones.
   Amb les papallones davant teu, d’esquerra a dreta tenen 0,05, 0,15 i 0,25 mm de joc.
   Mantén els STL al 100 %, en mil·límetres i en l’orientació original.
   Les ranures miren cap a la placa. Revisa els petits ponts sobre les ranures al laminador.
2. Amb les safates cap per avall, ajunta les vores i prem una papallona al centre de la unió.
   Comença amb 0,15 mm. Si balla, prova 0,05 mm. Si costa, prova 0,25 mm sense forçar-la.
   Per separar-les, retira la clau per sota abans d’apartar les safates.
3. Gira el conjunt sobre la taula. Comprova que queda pla i que la tessel·la entra sense pressió.
   Per treure-la, empeny-la pel forat de sota. Les dues vores juntes sumen ${mm(divider)} mm.
4. Quan tinguis l’ajust, imprimeix els mòduls finals i una papallona per cada parella de ranures en contacte.
   Per exemple, dues safates de 2 × 2 unides per un costat necessiten dues papallones.

Les claus són peces petites. Fes el muntatge amb supervisió adulta i mantén-les fora de l’abast dels més petits.
`);
  return {name:name+'.zip',bytes:zipSync(files)};
}
