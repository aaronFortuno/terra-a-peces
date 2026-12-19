import {sea} from './land.js';
import {noise} from './water.js';

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const point=(d,q,s)=>d===0?[q,s]:d===1?[1-s,q]:d===2?[q,1-s]:[s,q];
const kinds=['cap','punta','istme','illots','penya-segat'];

// Busquem una franja real de terra dins de la peça d'aigua. El perfil
// original es manté al perímetre, a les desembocadures i a les zones pintades.
export function coastalDetail(t,base){
  const {near,segments,fan}=t.hydro;
  if(!t.rim||t.zone||near[4]||segments.length||fan||!near.some(Boolean))return base;
  let state=(t.seed+Math.imul(t.c+1,6971)+Math.imul(t.r+1,7817)+521*t.variant)>>>0;
  const roll=()=>{
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    return state/4294967296;
  };
  const kind=kinds[Math.floor(roll()*kinds.length)];
  let root,score=0;
  for(let d=0;d<4;d++){
    if(!near[[1,5,7,3][d]])continue;
    for(let i=0;i<9;i++){
      const q=.23+.0675*i;
      let s=0;
      while(s<.31&&!base(...point(d,q,s))[1])s+=.025;
      if(s<.1||s>.3||!base(...point(d,q,s+.13))[1])continue;
      const weight=.6*roll()+s-Math.abs(q-.5)*.8;
      if(weight>score){root={d,q,s};score=weight}
    }
  }
  if(!root)return base;
  const {d,q,s}=root,seed=roll()*73,sign=q>.5?-1:1;
  const length=Math.min(.54-s,.22+.15*roll()),angle=sign*(.21+roll()*.52);
  const height=1.35+roll()*1.45;
  const headWidth=.081+.067*roll(),skew=roll()-.5;
  const rocks=Array.from({length:3+Math.floor(roll()*2)},(_,i)=>({
    x:(i-1)*.137*sign,y:.12+roll()*.16,
    rx:.035+.026*roll(),ry:.04+.045*roll(),z:.7+1.6*roll()
  }));
  function sample(u,v){
    const original=base(u,v);
    const edge=Math.min(u,v,1-u,1-v);
    if(edge<=.045)return original;
    const x=(d%2?v:u)-q,y=(d===0?v:d===1?1-u:d===2?1-v:u)-s;
    if(Math.abs(x)>.52||y>.49)return original;
    const grit=noise(u*15+seed,v*15)+.43*noise(v*31,u*31+seed);
    const detail=noise(u*26+seed,v*26)+.51*noise(u*44,v*44+seed);
    const warp=.027*noise(u*6,v*6+seed)+.012*grit;
    const along=y/length,side=x-angle*y-.034*Math.sin(along*4)+warp;
    let rise=0;
    if(kind==='illots'){
      for(const r of rocks){
        const dx=x-r.x,dy=y-r.y;
        const radius=Math.hypot((dx+.33*dy)/r.rx,dy/r.ry);
        rise=Math.max(rise,r.z*smooth(1.05-radius+.22*grit+.18*detail));
      }
    }else if(kind==='penya-segat'){
      const lip=.075+.034*Math.cos(21*x)+warp;
      const ledge=smooth((lip-y)/.038)*smooth((.25-Math.abs(x)+warp)/.12);
      rise=ledge*(3.3+height+grit*.85+.45*Math.sin(x*63));
    }else{
      const neck=kind==='istme',width=neck ? .039 : kind==='punta' ? .091 : .159;
      const taper=neck?1:1-.66*Math.max(0,along);
      const radius=Math.hypot(side/(width*Math.max(.28,taper)),Math.max(0,along-.76)/.29);
      rise=(neck ? .95 : height)*smooth((1-radius+.12*grit)*1.5);
      if(neck||kind==='cap'){
        const dx=x-angle*length+warp,dy=y-length;
        const bulb=Math.hypot((dx+skew*dy)/headWidth,dy/(neck ? .109 : .086));
        const spur=Math.hypot((dx+sign*.076)/.081,(dy-.036)/.07);
        const outline=Math.min(bulb,spur)+.2*grit+.115*detail;
        rise=Math.max(rise,height*smooth(1.12-outline));
      }
    }
    const fade=smooth((edge-.045)/.067)*smooth((y+.14)/.11)*smooth((.49-y)/.08)*smooth((.52-Math.abs(x))/.1);
    const z=original[0]+fade*Math.max(0,sea+rise-original[0]);
    return z>original[0]?[z,false]:original;
  }
  sample.coast=kind;
  return sample;
}
