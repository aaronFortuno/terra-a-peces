import earcut from 'earcut';
import {binarySTL} from './mesh.js';
import {strToU8,zipSync} from 'fflate';

// Prototip S1. Les coordenades són mm. La paret exterior és mitja
// divisòria. El joc de la peça i el de la clau són independents.
export const divider=2,wall=divider/2,floor=3.8,lip=3.2,depth=2.6,radius=17;
export const gaps=[.1,.2,.3],fits=[.05,.15,.25];
const throat=3.3,tip=6,reach=6,slope=(tip-throat)/reach;
export function traySize(cols,rows,gap=.2){
  if(![cols,rows].every(n=>Number.isInteger(n)&&n>=1&&n<=4)||!gaps.includes(gap))
    throw Error('Mida o joc de safata invàlids.');
  const pitch=50+2*gap+divider;
  return {cols,rows,gap,pitch,width:cols*pitch,height:rows*pitch};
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

export function tray(cols,rows,gap=.2){
  const {pitch,width:w,height:h}=traySize(cols,rows,gap);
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

export const mm=n=>Number(n.toFixed(2)).toLocaleString('ca');
const label=j=>j.toFixed(2).replace('.','-');

// Cinc cossos separats en un sol STL. El marge de 5 mm deixa espai
// entre les dues bases. Les claus van ordenades de més justa a més ampla de joc.
export function testPlate(gap){
  const {pitch}=traySize(1,1,gap);
  const sample=tray(1,1,gap);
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

export function trayKit(cols,rows,gap=.2){
  const {width,height,pitch}=traySize(cols,rows,gap);
  const files={},name='safata-S1-'+cols+'x'+rows+'-50mm-joc-'+label(gap);
  files[name+'.stl']=binarySTL(tray(cols,rows,gap));
  files['prova-encaix.stl']=binarySTL(testPlate(gap));
  for(const j of fits)files['papallona-'+label(j)+'.stl']=binarySTL(butterfly(j));
  files['Muntatge.txt']=strToU8(`Terra a peces · Safata S1 · Prototip pendent de prova física

${cols} × ${rows} cel·les per a tessel·les individuals de 50 × 50 mm.
Exterior de ${mm(width)} × ${mm(height)} × 7 mm. Joc de ${mm(gap)} mm per banda.
Pas de ${mm(pitch)} mm. Combina safates amb el mateix joc de tessel·la.
Els blocs de diverses tessel·les i les peces de 60 o 70 mm no hi caben.

1. Imprimeix primer prova-encaix.stl. Inclou dues safates d’1 × 1 i tres papallones.
   Amb les papallones davant teu, d’esquerra a dreta tenen 0,05, 0,15 i 0,25 mm de joc.
   Mantén els STL al 100 %, en mil·límetres i en l’orientació original.
   Les ranures miren cap a la placa. Revisa els petits ponts sobre les ranures al laminador.
2. Amb les safates cap per avall, ajunta les vores i prem una papallona al centre de la unió.
   Comença amb 0,15 mm. Si balla, prova 0,05 mm. Si costa, prova 0,25 mm sense forçar-la.
   Per separar-les, retira la clau per sota abans d’apartar les safates.
3. Gira el conjunt sobre la taula. Comprova que queda pla i que la tessel·la entra sense pressió.
   Per treure-la, empeny-la pel forat de sota. La paret d’1 mm de cada safata suma un separador de 2 mm.
4. Quan tinguis l’ajust, imprimeix els mòduls finals i una papallona per cada parella de ranures en contacte.
   Per exemple, dues safates de 2 × 2 unides per un costat necessiten dues papallones.

Les claus són peces petites. Fes el muntatge amb supervisió adulta i mantén-les fora de l’abast dels més petits.
`);
  return {name:name+'.zip',bytes:zipSync(files)};
}
