import {sea} from './land.js';
import {connections,profile} from './modular.js';
import {noise} from './water.js';

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const point=(d,q,s)=>d===0?[q,s]:d===1?[1-s,q]:d===2?[q,1-s]:[s,q];
const kinds=['cap','punta','istme','illots','penya-segat'];

export const shoreNames={beach:'Platja',cove:'Cala',bay:'Badia profunda',promontory:'Costa irregular'};

// Només les peces amb dos passos de costa oposats poden prolongar la
// sorra. L'estat derivat es recalcula després d'editar el relleu o un riu.
export function planBeaches(board){
  const directions=[1,5,7,3];
  for(const t of board.tiles){
    if(t.kind!=='mar'||!t.rim||t.hydro.fan||t.hydro.segments.length)continue;
    // Una regió tapa la costa original. Conservar-ne el pla evita que
    // en restaurar el JSON canviïn les peces del voltant de la regió.
    const {edges}=t.zone?connections({...t,zone:null},board):t.rim;
    const side=edges.findIndex(({a,b},d)=>{
      const far=edges[(d+2)%4];
      return t.hydro.near[directions[d]]&&a>sea&&b>sea&&far.a<sea&&far.b<sea;
    });
    if(side>=0)t.hydro.shoreSide=side;
  }
  for(const [i,t] of board.tiles.entries()){
    const d=t.hydro.shoreSide;
    if(d===undefined||(!(d%2)&&t.c===0))continue;
    const previous=board.tiles[i-(d%2?board.nx:1)];
    if(previous?.hydro.shoreSide===d){
      if(!t.singleBeach)t.hydro.longBeach=true;
      if(!previous.singleBeach)previous.hydro.longBeach=true;
    }
  }
}

// Coordenades locals: x ressegueix la platja, y avança cap a mar.
// La cota del cap de platja es dedueix de la secció modular, no de la
// llavor ni de la peça que es col·locarà a l'altre costat.
function shoreline(t,base,d,kind){
  const beach=kind==='beach',bay=kind==='bay';
  const seed=t.seed%173+31*t.c+113*t.r+53*t.variant;
  const rand=i=>noise(seed,i);
  const center=.5+.103*rand(1),slant=.12*rand(2);
  const start=t.rim.edges[(d+3)%4],end=t.rim.edges[(d+1)%4];
  let lo=0,hi=.5;
  for(let n=0;n<16;n++){
    const mid=(lo+hi)/2;
    if(profile(end,mid)>sea)lo=mid;else hi=mid;
  }
  const variety=t.revision>=48?1.8:1;
  const width=bay ? .207+.036*variety*rand(3) : .094+.02*variety*rand(3);
  const reach=bay ? .36+.06*variety*rand(4) : .182+.044*variety*rand(4);
  const back=bay ? .091+.021*rand(5) : .118+.022*rand(5);
  const radius=width*(.79+.15*rand(6));
  const tilt=.52*rand(7),sweep=.043*rand(8);
  const bias=.026+.019*rand(9);
  function sample(u,v){
    if(u===0||u===1||v===0||v===1)return base(u,v);
    const x=d===0?u:d===1?v:d===2?1-u:1-v,y=d===0?v:d===1?1-u:d===2?1-v:u;
    const edge=Math.min(x,1-x);
    const grit=noise(x*17+seed,y*9)+.36*noise(x*32,seed+y*19);
    const warp=.031*noise(x*6,seed)+.012*grit;
    let depth,sand,high;
    if(beach){
      // L'amplada varia dins la peça però la sorra es manté contínua
      // al pas de costa, encara que la veïna pertanyi a un altre tauler.
      const bend=bias+1.4*warp+.035*variety*Math.sin(x*5+seed);
      depth=lo+smooth(edge/.29)*(.017+.061*Math.tanh((bend-.017)*14))-y;
      sand=.049+.12*Math.max(0,bend)+.009*noise(x*6,seed+7);
      high=2.08+.18*grit;
    }else{
      // Retallem una entrada amb fons el·líptic al massís. A partir
      // del fons, la boca s'eixampla cap a mar entre dos braços desiguals.
      const along=y-back-radius;
      const offset=x-center-slant*y+sweep*Math.sin(7*y)+.014*grit+.015*noise(seed,y*10);
      const mouth=width+Math.max(0,along)*(bay ? .30 : .12);
      const inlet=width*(Math.hypot(offset/mouth,Math.min(0,along)/radius)-1);
      const tongue=smooth(edge/(.22+tilt*(x-.5)*.24));
      const outer=lo+tongue*(reach*(1+tilt*offset)+1.4*warp+.054*noise(x*5,seed+1))-y;
      // Suavitzem la unió dels dos contorns per evitar puntes de ganivet.
      const round=Math.max(0,.098-Math.abs(outer-inlet));
      depth=Math.min(outer,inlet)-round*round/(4*.098);
      const arm=smooth((y-back)/(.8*reach));
      sand=.065-.041*arm;
      high=2.1+arm*(1.55+.81*grit+tilt*offset);
    }
    const dune=smooth((depth-sand)/(beach ? .065 : .102));
    const h=sea+.8*Math.min(1,depth/sand)+(high-.8)*dune;
    const land=profile(t.rim.edges[d],x);
    const interior=land+(h-land)*smooth(y/.048);
    const border=x<.5?profile(start,1-y):profile(end,y);
    const z=border+(interior-border)*smooth(edge/.094);
    return z<=sea?[sea,true]:[z,false];
  }
  sample.coast=shoreNames[kind].toLowerCase();
  return sample;
}

// En una cantonada de terra o de mar, les dues vores mixtes tallen
// costats contigus. La diagonal és la corda entre aquests dos passos.
// La deformació s'anul·la als extrems, fins i tot si girem la peça.
function diagonalCoast(t,base){
  const edges=t.rim.edges;
  const corner=edges.findIndex((e,i)=>e.midCoast&&edges[(i+3)%4].midCoast);
  if(corner<0||edges.filter(e=>e.midCoast).length!==2)return null;
  const dry=edges[corner].a>sea;
  // No tanquem un braç de mar que travessa un dels altres costats.
  if(dry?t.hydro.near[4]:[1,2].some(k=>edges[(corner+k)%4].crest<sea))return null;
  const seed=t.seed%241+71*t.c+163*t.r+37*t.variant;
  const bend=.17*noise(seed,2),skew=.115*noise(seed,3);
  const hook=noise(seed,6),peak=.28+.38*(.5+.5*noise(seed,4));
  function sample(u,v){
    const x=corner===1||corner===2?1-u:u,y=corner>=2?1-v:v;
    const edge=Math.min(u,v,1-u,1-v);
    if(edge<=0)return base(u,v);
    if(dry&&x+y>1.2)return [sea,true];
    // p és la posició al llarg de la línia, de nord a sud en el marc local.
    const p=.5+y-x;
    const warp=noise(p*3.1,seed)+.42*noise(p*8.2,seed+7);
    const grit=noise(x*19+seed,y*17)+.46*noise(x*39,y*38+seed);
    const spur=hook*Math.exp(-(((p-peak)/.135)**2));
    const lobe=t.revision>=48?.16*Math.sin(6*p+seed)*Math.exp(-(((p-peak)/.32)**2))+.06*noise(seed,12*p):0;
    const wave=bend+skew*(2*p-1)+.09*warp+.024*grit+.18*spur+lobe;
    const reach=.5-x-y+smooth(Math.min(x,y)/.158)*smooth((1.2-x-y)/.32)*wave;
    const depth=(dry?1:-1)*reach;
    const natural=base(u,v)[0];
    const shore=sea+Math.max(-.85,Math.min(.8,depth*8));
    const high=Math.max(natural,6.17+.28*warp+.12*grit);
    const z=shore+(high-shore)*smooth((depth-.1)/.23);
    // Les vores s'interpolen amb cotes submergides per mantenir la riba
    // al centre i evitar una franja seca allà on només hi ha mar.
    const d=v===edge?0:1-u===edge?1:1-v===edge?2:3;
    const border=profile(edges[d],[u,v,1-u,1-v][d]);
    // Terra endins, recuperem les cotes del massís sobre una plana
    // contínua. El mar del perfil antic no pot crear basses interiors.
    const h=border+(z-border)*smooth(edge/(edges[d].midCoast ? .065 : .125));
    return h<=sea?[sea,true]:[h,false];
  }
  sample.diagonal=true;
  sample.coast=dry?'punta en diagonal':'entrant en diagonal';
  return sample;
}

// Busquem una franja real de terra dins de la peça d'aigua. El perfil
// original es manté al perímetre, a les desembocadures i a les zones pintades.
export function coastalDetail(t,base){
  const {near,segments,fan}=t.hydro;
  if(t.revision>=30&&t.rim&&!t.zone&&!t.lake&&!t.summit&&!segments.length&&!fan){
    const diagonal=diagonalCoast(t,base);
    if(diagonal)return diagonal;
  }
  if(!t.rim||t.zone||near[4]||segments.length||fan||!near.some(Boolean))return base;
  const {shoreSide,longBeach}=t.hydro;
  if(shoreSide!==undefined){
    const pick=noise(t.seed%317+t.variant*19+t.c,31*t.r);
    const mode=t.shore??(longBeach?'beach':pick<(t.revision>=48?-.32:-.51)?'bay':pick>(t.revision>=48?.32:.49)?'cove':'promontory');
    if(mode!=='promontory')return shoreline(t,base,shoreSide,mode);
  }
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
