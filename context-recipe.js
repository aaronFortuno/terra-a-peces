import {sea} from './land.js';
import {stages,halfWidth} from './river-levels.js';
import {matte} from './matte.js';

export const alphabet='ACDEFGHJKMNPRTUVWXY23456789';
export const levels=[sea-.85,6.35,16,23];
const scales=['regional','local','continental'];
const ports=[[.5,0],[1,.5],[.5,1],[0,.5]];
const radix=BigInt(alphabet.length);

// J + 11 dígits. Cada costat codifica la cantonada inicial, la secció,
// el sentit del flux i la via. La cantonada final és la inicial del següent.
export function contextCode({edges,seed,side,scale,forest,center}){
  let n=BigInt(seed);
  function put(base,v){
    if(!Number.isInteger(v)||v<0||v>=base)throw Error('Perfil fora del repertori modular.');
    n=n*BigInt(base)+BigInt(v);
  }
  put(3,side/10-5);put(3,scales.indexOf(scale));put(2,+forest);put(4,center);
  for(const e of edges){
    put(4,levels.indexOf(e.a));
    const stage=stages.indexOf(e.river);
    if(e.river!=null&&stage<0)throw Error('Cota fluvial especial.');
    put(48,e.mouth?44+(e.mouth==='D'?0:2)+(e.flow==='out'?1:0):stage>=0?8+stage+(e.flow==='out'?9:0)+(e.canyon?18:0):
      e.pass?4:e.midCoast?5:e.inlet?6:e.islet?7:levels.indexOf(e.crest));
    put(4,!e.road?0:e.lateral===.25?2:e.lateral===.75?3:1);
  }
  let code='';
  for(let i=0;i<11;i++){code=alphabet[Number(n%radix)]+code;n/=radix}
  if(n)throw Error('Fora de rang');
  return 'J'+code;
}

export function contextBoard(code,foot='S1C'){
  if(typeof code!=='string'||code.length!==12||code[0]!=='J'||!['S1C','S1','P1','P1C'].includes(foot))throw Error('Peça invàlida');
  let n=0n;
  for(const c of code.slice(1)){
    if(!alphabet.includes(c))throw Error('Codi invàlid');
    n=n*radix+BigInt(alphabet.indexOf(c));
  }
  const take=b=>{const r=Number(n%BigInt(b));n/=BigInt(b);return r};
  const edges=[],starts=[],ends=[],links=[];
  for(let d=3;d>=0;d--){
    const road=take(4),p=take(48),a=levels[take(4)];
    const e={a,road:!!road,river:null,islet:p===7,crest:levels[p]??levels[0]};
    if(p===4){e.pass=true;e.crest=27}
    if(p===5)e.midCoast=true;
    if(p===6)e.inlet=true;
    if(road)links.unshift(d);
    if(road>1)e.lateral=road===2?.25:.75;
    if(p>=8){
      const z=p>=44?4.95:stages[(p-8)%9];
      if(p>=44)e.mouth=p<46?'D':'E';
      e.river=z;e.canyon=p>=26&&p<44;
      e.crest=e.canyon?Math.max(16,z+5):Math.max(6.35,z+1.15);
      const out=p>=44?p%2:Math.floor((p-8)/9)%2;
      e.flow=out?'out':'in';
      (out?ends:starts).push([...ports[d],z,halfWidth(z)]);
    }
    edges[d]=e;
  }
  edges.forEach((e,d)=>e.b=edges[(d+1)%4].a);
  const center=take(4),forest=!!take(2),scale=scales[take(3)],side=50+10*take(3),seed=Number(n);
  if(seed>=192||ends.length>1)throw Error('Sortides incompatibles.');
  const wet=starts.length+ends.length>0;
  const near=Array(9).fill(center);
  for(let d=0;d<4;d++){
    near[[0,2,8,6][d]]=levels.indexOf(edges[d].a);
    near[[1,5,7,3][d]]=Math.max(0,levels.findLastIndex(h=>h<=edges[d].crest));
  }
  const hydro={near,forms:[],segments:[],anchors:[]};
  let kind=center>1?'serralada':center?'plana':near.some(Boolean)?'costa':'mar';
  if(wet){
    const top=starts.length?Math.min(...starts.map(p=>p[2])):ends[0][2]+.85;
    const bottom=ends[0]?.[2]??Math.max(sea,top-.8);
    if(top<bottom)throw Error('El riu hauria de pujar.');
    const mid=[.5,.5,(top+bottom)/2,.027];
    kind=starts.length>1?'confluencia':'riu';
    Object.assign(hydro,{top,bottom,sources:Math.max(1,starts.length),anchors:[mid.slice(0,3)]});
    if(starts.length===1&&ends.length)hydro.segments=[[starts[0],ends[0]]];
    else{
      hydro.segments=starts.map(p=>[p,mid]);
      if(ends.length)hydro.segments.push([mid,ends[0]]);
      else hydro.pool=[.5,.5,mid[2],.14,.095];
    }
  }
  const mouth=edges.findIndex(e=>e.mouth);
  if(mouth>=0){
    const e=edges[mouth],upper=e.flow==='out';
    const form=e.mouth==='D'?'delta':'estuari';
    if(!upper){
      kind=form;delete hydro.pool;
      hydro.segments=[[starts[0],[.5,.5,sea,.08]]];
    }
    hydro.mouth={kind:form,h:4.95,edge:mouth,upper,variant:1+seed%15};
  }
  const tile={c:0,r:0,seed,side,scale,foot,forest,revision:48,variant:1+seed%15,kind,hydro,
    edges:[],basin:true,engrave:true,contextCode:code,rim:{edges,isle:null},links,
    bridges:true,tunnels:true,details:{streams:true,farms:1,paths:1},town:null};
  return {version:48,preset:'context',contextCode:code,modular:true,nx:1,ny:1,seed,side,scale,foot,forest,
    colors:matte.slice(0,4),tiles:[tile]};
}
