import {sea} from './land.js';
import {adjacent,ocean} from './ocean.js';

// Dos accessos oposats i una riba contínua a un sol costat. No tanquem
// estrets entre dues masses de terra ni ocupem desembocadures.
export function coastSide(t){
  if(!(t.revision>=45&&t.seaway&&t.rim&&t.links.length===2))return -1;
  const edges=t.rim.edges;
  for(const d of [1-t.links[0],3-t.links[0]]){
    const bank=edges[d],open=edges[(d+2)%4];
    if(Math.min(bank.a,bank.b,bank.crest)>sea&&Math.max(open.a,open.b,open.crest)<sea&&
       !bank.pass&&bank.river===null&&open.river===null)return d;
  }
  return -1;
}

const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
// Coordenades locals amb el costat de terra a x=0. L'eix i la franja
// de terra comparteixen la mateixa corba, perpendicular als dos talls.
export function shorePath(t){
  if(!t.coastRoad)return null;
  const d=coastSide(t);
  if(d<0)return null;
  const vertical=d%2===1,reverse=d===1||d===2;
  const phase=t.variant*2.4,side=t.side;
  const axis=s=>.5-Math.sin(Math.PI*s)**2*(.21+.035*Math.sin(phase+8*s)+.018*Math.cos(13*s));
  const point=s=>{
    const x=reverse?1-axis(s):axis(s);
    return vertical?[x,s]:[s,x];
  };
  function surface(u,v,original){
    const s=vertical?v:u,a=vertical?u:v,x=reverse?1-a:a;
    if(x<=0||x>=1||s<=0||s>=1)return original;
    const edge=Math.min(s,1-s)*side,w=(x-axis(s))*side;
    const beach=6+1.15*Math.sin(phase+s*13)+.6*Math.cos(35*s);
    const outer=1-smooth((w-2.7)/(beach-2.7));
    const fill=outer*smooth(x*side/5)*smooth(edge/3);
    const z=sea-.65+2.6*fill;
    return z>sea&&z>original[0]?[z,false]:original;
  }
  return {point,surface};
}

// El recorregut es decideix sobre la xarxa sencera, també si després
// només imprimim una peça. Els extrems del tram conserven el port inicial.
export function planCoastalRoads(board){
  const {tiles,nx}=board;
  for(const t of tiles)delete t.littoral;
  if(!board.modular||!board.followCoast)return;
  const water=ocean(board),offset=[-nx,1,nx,-1];
  const sides=tiles.map((t,i)=>{
    if(t.coastRoad&&coastSide(t)>=0)return (coastSide(t)+2)%4;
    if(board.land[i]!==1||t.zone||t.town||t.summit||t.hydro.segments.length||
       t.links.length!==2||t.links[1]!==t.links[0]+2)return -1;
    if(t.links.some(d=>t.rim.edges[d].crest!==6.35))return -1;
    const facing=[1-t.links[0],3-t.links[0]].filter(d=>{
      const j=i+offset[d];
      return adjacent(i,j,nx)&&water.has(j)&&!tiles[j].zone&&!tiles[j].hydro.segments.length;
    });
    return facing.length===1?facing[0]:-1;
  });
  for(const [i,t] of tiles.entries()){
    const side=sides[i];
    if(side<0||t.seaway)continue;
    const delta=side%2?nx:1;
    const before=sides[i-delta]===side,after=sides[i+delta]===side;
    if(!before&&!after)continue;
    t.littoral=side;
    // Un únic perfil lateral reversible entre dues planes. Als extrems,
    // les ribes mixtes, els ponts i les cruïlles mantenen l'accés habitual.
    const d=side%2?2:1,edge=t.rim.edges[d];
    if(after&&!tiles[i+delta].seaway&&edge.a===6.35&&edge.b===6.35){
      const offset=(side===0||side===3) ? .25 : .75;
      edge.lateral=offset;
      tiles[i+delta].rim.edges[(d+2)%4].lateral=offset;
    }
  }
}

// Mostregem la riba real de la peça. Si queda més enllà de la junta
// lateral, ens acostem a aquesta vora sense obrir-hi un accés nou.
export function coastalLane(t,n,wet,z){
  if(t.littoral===undefined)return null;
  const side=t.littoral;
  const vertical=side%2===1,reverse=side===0||side===3;
  const start=t.rim.edges[vertical?0:3].lateral ? .75 : .5;
  const end=t.rim.edges[vertical?2:1].lateral ? .75 : .5;
  const xy=(s,r)=>{
    const a=reverse?1-r:r;
    return vertical?[a,s]:[s,a];
  };
  const index=(s,r)=>{
    const [x,y]=xy(s,r);
    return Math.round(y*n)*(n+1)+Math.round(x*n);
  };
  const phase=t.variant*2.4+t.seed%17;
  const count=16,targets=[];
  for(let i=0;i<=count;i++){
    const s=i/count;
    let shore=1;
    for(let k=Math.floor(.31*n);k<=n;k++){
      if(wet[index(s,k/n)]){shore=k/n;break}
    }
    const margin=(7+1.6*Math.sin(phase+7*s)+.85*Math.sin(phase-13*s))/t.side;
    // Si la costa queda fora de la peça, mantenim la línia del pas
    // lateral. Buscar sempre la vora generaria una ona a cada junta.
    const limit=.76+.035*Math.sin(phase+6*s)+.015*Math.cos(phase-9*s);
    targets.push(Math.max(.26,Math.min(limit,shore-margin)));
  }
  // Suavitzem la línia observada i reservem una tangent recta en cada
  // tall. La transició és més llarga a l'entrada i la sortida del tram.
  const clamp=k=>Math.min(count,Math.max(0,k));
  const knots=targets.map((_,i)=>[1,2,3,2,1].reduce((sum,w,j)=>sum+w*targets[clamp(i+j-2)],0)/9);
  function point(s){
    const a=s*count,i=Math.floor(a),q=a-i;
    const [p,r,u,v]=[-1,0,1,2].map(j=>knots[clamp(i+j)]);
    const target=r+.5*q*(u-p+q*(2*p-5*r+4*u-v+q*(3*(r-u)+v-p)));
    const entry=smooth(s/(start===.5 ? .68 : .4)),exit=smooth((1-s)/(end===.5 ? .68 : .4));
    const middle=start+(target-start)*entry;
    return xy(s,end+(middle-end)*exit);
  }
  // Una cala massa profunda o un penya-segat es resolen amb el motor
  // ordinari. No guanyem terreny al mar per apropar-hi la carretera.
  const radius=Math.ceil(2*n/t.side);
  for(let j=0;j<=2*n;j++){
    const [u,v]=point(j/(2*n)),x=Math.round(u*n),y=Math.round(v*n);
    for(let k=-radius;k<=radius;k++){
      const p=y*(n+1)+x+k*(vertical?1:n+1);
      if(wet[p]||z[p]>10)return null;
    }
  }
  return {point};
}
