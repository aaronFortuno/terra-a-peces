import {sea} from './land.js';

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
