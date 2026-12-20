// Costats N, E, S, O, tots llegits en sentit horari. Comparem la vora
// final, inclosos els punts addicionals de ribes i calçades. La quantització
// a 0,0001 mm només absorbeix diferències d'arrodoniment de Float32.
import {stageMark,readStage} from './river-levels.js';
import {lakeCode,lakeLabel,reverseLake} from './lake.js';
const round=x=>Math.round(x*10000);
export function rimOf(g,tile){
  const side=tile.side??50;
  const points=[[],[],[],[]],flow=['','','',''];
  for(const [a,b] of tile.lake?.segments??tile.hydro?.segments??[])for(const p of [a,b]){
    const x=p[0]-tile.c,y=p[1]-tile.r;
    const d=[y,1-x,1-y,x].indexOf(0);
    if(d>=0)flow[d]=p===a?'in':'out';
  }
  const p=g.positions;
  for(let k=0;k<g.labels.length;k++){
    const x=p[3*k],y=p[3*k+1];
    if(x!==0&&x!==side&&y!==0&&y!==side)continue;
    const h=round(p[3*k+2]),m=g.water[k]?1:g.built[k]===1?2:0;
    if(y===side)points[0].push([round(x),h,m]);
    if(x===side)points[1].push([round(side-y),h,m]);
    if(y===0)points[2].push([round(side-x),h,m]);
    if(x===0)points[3].push([round(y),h,m]);
  }
  return points.map((list,d)=>{
    list.sort((a,b)=>a[0]-b[0]);
    const shape=Int32Array.from(list.flat());
    // La frontera entre roca i neu pot introduir punts al mig d'un
    // segment recte. El color no altera el perfil físic de l'encaix.
    const physical=list.filter(([x,h,m],k)=>{
      if(x%6250===0||!k||k===list.length-1)return true;
      const [x0,h0,m0]=list[k-1],[x1,h1,m1]=list[k+1];
      return m!==m0||m!==m1||x0===x1||Math.abs(h-h0-(h1-h0)*(x-x0)/(x1-x0))>1;
    });
    const level=tile.revision>=17&&tile.rim&&flow[d]?tile.rim.edges[d].river:null;
    const lake=tile.lake&&(tile.lake.sides?.[d]??(shape[2]===1||shape.at(-1)===1))?tile.lake.level:null;
    const mouth=tile.hydro?.mouth;
    const mark=mouth?.edge===d?{mouth:mouth.kind==='delta'?'D':'E'}:{};
    if(tile.rim?.edges[d].midCoast)mark.midCoast=true;
    if(tile.rim?.edges[d].canyon)mark.canyon=true;
    if(tile.rim?.edges[d].pass)mark.pass=true;
    const lateral=tile.rim?.edges[d].lateral;
    if(lateral)mark.lateral=(lateral<.5)===(d<2)?'←':'→';
    if(tile.links?.includes(d)&&(tile.seaway||tile.landings?.includes(d))&&!tile.rim?.edges[d].coastalRoad)mark.marine=true;
    if(tile.rim?.edges[d].inlet)mark.inlet=true;
    return {...mark,shape,profile:physical.length===list.length?shape:Int32Array.from(physical.flat()),flow:flow[d],level,lake};
  });
}
function equal(a,b,reverse=false){
  const length=a.at(-3);
  if(a.length!==b.length||length!==b.at(-3))return false;
  for(let i=0;i<a.length;i+=3){
    const j=reverse?b.length-i-3:i;
    if(Math.abs(a[i]-(reverse?length-b[j]:b[j]))>1||
       Math.abs(a[i+1]-b[j+1])>1||a[i+2]!==b[j+2])return false;
  }
  return true;
}
export function fits(a,b,turn,d=-1){
  if(d>=0){
    const first=a[d],other=b[(d+6-turn)%4];
    return equal(first.profile,other.profile,true)&&(!first.flow&&!other.flow||
      first.flow==='in'&&other.flow==='out'||first.flow==='out'&&other.flow==='in');
  }
  return a.every(({profile,flow},i)=>{
    const other=b[(i+4-turn)%4];
    return equal(other.profile,profile)&&flow===other.flow;
  });
}
export function optionsFor(rims,origin,side=-1){
  return rims.map((b,i)=>[0,1,2,3].filter(turn=>
    (origin!==i||side<0&&turn>0)&&fits(rims[origin],b,turn,side)));
}

// Exclusivament per reproduir la cara inferior dels fitxers v15.
export function legacyCode({shape,flow}){
  const direct=[],back=[];
  for(let i=0;i<shape.length;i+=3){
    const j=shape.length-3-i;
    direct.push(Math.round(shape[i]/100),Math.round(shape[i+1]/100),shape[i+2]);
    back.push(Math.round((500000-shape[j])/100),Math.round(shape[j+1]/100),shape[j+2]);
  }
  const a=direct.join(','),b=back.join(',');
  const sign=flow?flow==='out'?'+':'-':equal(shape,shape,true)?'':a<b?'+':'-';
  const text=(flow?'R':'T')+(sign==='-'?b:a);
  let hash=2166136261;
  for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
  return String((hash>>>0)%100000000).padStart(8,'0')+sign;
}
// Lectura amb la base cap amunt i el costat que volem llegir a baix.
// Les parelles contenen els dos extrems, en ordre d'esquerra a dreta.
const terrain=['Mar','Plana','Muntanya','Cim'];
const ends=[null,[0,0],[0,1],[1,0],[1,1],[1,2],[2,1],[2,2],[2,3],[3,2],[3,3],
  [0,2],[2,0],[0,3],[3,0],[1,3],[3,1]];
const special=['Illa entre dos trams de mar','Entrada de mar','Coll de muntanya'];
const level=z=>z<53500?0:z<138000?1:z<210000?2:3;
export function edgeCode({shape,flow,level:waterLevel,lake,mouth,midCoast,canyon,inlet,pass,marine,lateral}){
  if(lake!=null)return lakeCode({shape,lake});
  const left=level(shape[1]),right=level(shape.at(-2));
  let number=ends.findIndex(pair=>pair&&pair[0]===left&&pair[1]===right);
  let road=false,high=0,low=3;
  for(let i=1;i<shape.length;i+=3){
    road||=shape[i+1]===2;
    high=Math.max(high,level(shape[i]));low=Math.min(low,level(shape[i]));
  }
  if(!flow&&left===right){
    if(!left&&high)number=17;
    else if(left===1&&!low)number=18;
    else if(left===2&&low<2)number=19;
  }
  const mark=marine?'P':pass?'A':inlet?'F':midCoast?'C':mouth??(waterLevel==null?'':stageMark(number,waterLevel));
  return String(number)+(road?'=':'')+(flow==='in'?'↑':flow==='out'?'↓':'')+mark+(canyon?'G':'')+(lateral??'');
}
export function mate(code){
  if(code.includes('L'))return reverseLake(code);
  const n=parseInt(code),pair=ends[n];
  const opposite=pair?ends.findIndex(p=>p&&p[0]===pair[1]&&p[1]===pair[0]):n;
  return opposite+code.slice(String(n).length).replace(/[↑↓←→]/,s=>({'↑':'↓','↓':'↑','←':'→','→':'←'})[s]);
}
export function describe(code,standard=false){
  if(code.includes('L'))return lakeLabel(code);
  const n=parseInt(code),pair=ends[n];
  const name=n===2?'Mar a l’esquerra':n===3?'Mar a la dreta':!pair?special[n-17]:
    pair[0]===pair[1]?terrain[pair[0]]:terrain[pair[0]]+' → '+terrain[pair[1]].toLowerCase();
  const z=standard&&readStage(code);
  if(code.endsWith('←')||code.endsWith('→'))return name+' · carretera a '+(code.endsWith('←')?'l’esquerra':'la dreta');
  const mouth=code.endsWith('D')?' · delta':code.endsWith('E')?' · estuari':'';
  return name+mouth+(code.endsWith('P')?' · pont marítim':'')+(code.endsWith('A')?' · coll alpí':'')+(code.endsWith('F')?' · fiord':'')+(code.endsWith('G')?' · congost':'')+(code.endsWith('C')?' · costa centrada':'')+(code.includes('=')?' · carretera':'')+
    (code.includes('↑')?' · entra el riu':code.includes('↓')?' · surt el riu':'')+
    (z?' · '+z.toLocaleString('ca')+' mm':'');
}
export function edgeCodes(rims){
  return rims.map(rim=>rim.map(edgeCode));
}
