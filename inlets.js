import {sea} from './land.js';

// Coordenades locals mesurades des de la boca, amb independència
// de l'orientació del rectangle. q creix cap a l'est o el sud.
function axes(z,x,y){
  const u=x-z.x,v=y-z.y;
  return [[v,u],[z.w-u,v],[z.h-v,u],[u,v]][z.side];
}
export function fjordPlan(b,z,open){
  if(Math.min(z.w,z.h)<2||Math.max(z.w,z.h)<3)
    throw Error('Per fer un fiord calen almenys 2 × 3 peces.');
  let best;
  for(let side=0;side<4;side++){
    const length=side%2?z.w:z.h,width=side%2?z.h:z.w;
    if(length<3)continue;
    for(let k=0;k<width;k++){
      const index=d=>{
        const x=z.x+[k,z.w-1-d,k,d][side],y=z.y+[d,k,z.h-1-d,k][side];
        return x<0||x>=b.nx||y<0||y>=b.ny?-1:y*b.nx+x;
      };
      const outside=index(-1);
      if(b.land[index(0)]!==0||outside>=0&&!open.has(outside))continue;
      let height=0;
      for(let d=1;d<length;d++)height+=b.land[index(d)];
      if(!height)continue;
      const lane=k+.5,score=height+length-2*Math.abs(lane-width/2);
      if(!best||best.score<score)best={side,length,width,lane,score};
    }
  }
  if(!best)throw Error('Inclou una peça de mar obert a un extrem i allarga la selecció cap a terra almenys tres peces.');
  const {side,length,width,lane}=best;
  const branch=width>=3?(lane<=width/2?1:-1):0;
  return {side,length,lane,branch,fork:Math.floor(length*.48)+.5};
}

// Les llengües de mar travessen sempre pel mig de la cara compartida.
export function fjordCrossing(z,x,y){
  const [s,q]=axes(z,x,y);
  return q===z.lane||s===z.fork&&(q-z.lane)*z.branch===.5;
}
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function fjordHeight(t,x,y,base,noise,ground){
  const z=t.zone,[s,q]=axes(z,x,y);
  const a=t.seed%71;
  const n=noise(x*4+a,y*4),grit=noise(x*11,y*11+a);
  const bend=.16*Math.sin(Math.PI*s)*Math.cos(1.7*s+a);
  const width=.123+.105*(1-smooth(s/.92))+.025*n+.012*grit;
  let d=Math.hypot(q-z.lane-bend,Math.max(0,s-z.length+.38))-width;
  if(z.branch){
    const l=(q-z.lane)*z.branch;
    const axis=z.fork+.085*Math.cos(Math.PI*l);
    d=Math.min(d,Math.hypot(s-axis,Math.max(0,-l,l-1.08))-.085-.018*n);
  }
  const ridge=1-Math.abs(noise(x*1.6+a,y*1.9));
  const top=14+6*ridge+3*n+1.35*grit+3*Math.sin(q*5+s*2+a);
  const wall=sea-.85+(top-sea+.85)*smooth(d/.235);
  const border=Math.min(x-z.x,z.x+z.w-x,y-z.y,z.y+z.h-y);
  const k=smooth(border/.34);
  // No tanquem amb una barra de roca la connexió amb la mar oberta.
  const h=ground(base+(wall-base)*k);
  // El perfil compartit és exacte al tall. Cap a dins evitem que la
  // interpolació d'una paret lateral aixequi una barra al mig de l'aigua.
  if(Number.isInteger(x)||Number.isInteger(y))return h;
  const shore=smooth(d/.075);
  return sea+(h-sea)*shore;
}
