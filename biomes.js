import {noise} from './water.js';
import {profile as edgeElevation} from './modular.js';
import {sand as legacySand} from './landforms.js';

import {landscapesByScale} from './scales.js';
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const ridge=v=>(1-Math.abs(v))**2;

// Dominis girats i deformats. Les carenes principals es ramifiquen en
// vessants més fins i perden força a mesura que entren a la plana.
export function landform(x,y,level,profile){
  const f=profile.frequency;
  const u=(.82*x+.57*y+.18*noise(1.7*x,y*1.9))*f;
  const v=(.82*y-.57*x+.13*noise(y*2.1,x*1.6))*f;
  const bend=noise(.81*u,.76*v);
  const a=noise(u*.62+1.1*bend,v*1.17+.48*noise(u,v));
  const b=noise(u*1.4-v*.6,v*2.43+bend);
  const c=noise(3.55*u+b,4.2*v+a);
  const mask=.24+.76*smooth(level);
  return profile.roughness*mask*(2.45*(ridge(a)-.56)+
    (.45+.55*ridge(a))*(1.55*(ridge(b)-.55)+.66*(ridge(c)-.5))+.85*bend);
}

// Dispersió determinista al tauler sencer. Les capçades que travessen
// una vora es calculen igual des de les dues peces, fins i tot per separat.
function scatter(i,j){
  let h=Math.imul(i,1597334677)^Math.imul(j,3812015801);
  h=Math.imul(h^(h>>>16),2246822507);
  return ((h^(h>>>13))>>>0)/4294967296;
}
function crowns(x,y,alpine){
  const ix=Math.floor(x),iy=Math.floor(y);
  let canopy=0;
  for(let j=iy-1;j<=iy+1;j++)for(let i=ix-1;i<=ix+1;i++){
    const dx=x-i-.12-.76*scatter(i,j),dy=y-j-.12-.76*scatter(j+851,i);
    const size=scatter(i-13,j+61),r=.43+.32*size;
    const d=(dx*dx+dy*dy)/(r*r);
    if(d>=1)continue;
    const h=alpine?1-Math.sqrt(d):(1-d)**.65;
    canopy=Math.max(canopy,h*(.58+.52*size));
  }
  return canopy;
}
// Un centre per arbre i una transició gradual entre capçades i coníferes.
function localCrowns(x,y,z,patch){
  const ix=Math.floor(x),iy=Math.floor(y);
  let peak=0;
  for(let j=iy-1;j<=iy+1;j++)for(let i=ix-1;i<=ix+1;i++){
    const dx=x-i-.12-.76*scatter(i,j),dy=y-j-.12-.76*scatter(j+851,i);
    const size=scatter(i-13,j+61),shape=scatter(i+41,j-57);
    const alpine=smooth((z-8.6-shape*2.7-.8*patch)/2);
    const width=.38-.04*alpine+.16*size;
    const u=(dx+dy*(shape-.5)*.49)/width,v=dy/(width*(.85+.28*shape));
    const d=u*u+v*v;
    if(d>=1)continue;
    const crown=alpine*(1-Math.sqrt(d))**.81+
      (1-alpine)*(1-d)**.42*(1+.07*u-.05*v+.06*(u*u-v*v));
    const base=smooth((1-d)/.28);
    peak=Math.max(peak,(.17*base+.83*crown)*(.75+.46*size)*(1.04+.23*alpine));
  }
  return peak;
}
// L'aresta conserva la distribució de la v21. A dins, una deriva
// obliqua prolonga les clapes en la direcció del vessant. Els dos
// costats propers pesen alhora per evitar diagonals als vèrtexs.
function fringe(t,u,v,x,y,z,patch){
  const sx=Math.min(u,1-u),sy=Math.min(v,1-v);
  const dx=sx*sx,dy=sy*sy;
  const dist=sx*sy/Math.sqrt(dx+dy);
  if(dist>=.30)return [patch,z];
  const xWeight=dy*smooth((.5-sx)/.2),yWeight=dx*smooth((.5-sy)/.2);
  const w=xWeight/(xWeight+yWeight);
  const bend=noise(1.84*x+3.1*y,2.4*y-2.2*x);
  const grain=noise(9*x+6*y,7*y-5*x);
  const reach=.19+.065*bend+.045*grain;
  const f=smooth(dist/reach);
  if(f===1)return [patch,z];
  const drift=dist*(2.3*bend+.8*grain);
  const horizontal=Math.cos(2*Math.PI*(u+(1-2*v)*drift));
  const vertical=Math.cos(2*Math.PI*(v-(1-2*u)*drift));
  const border=-.02-.23*(horizontal+w*(vertical-horizontal));
  // El límit altitudinal es calcula amb la cota compartida a tocar
  // del tall. Evitem fils verds d'una sola mostra als pendents forts.
  const edges=t.rim.edges;
  const a=edgeElevation(edges[u<.5?3:1],u<.5?1-v:v);
  const b=edgeElevation(edges[v<.5?0:2],v<.5?u:1-u);
  const dz=Math.max(-2.6,Math.min(2.6,b+w*(a-b)-z));
  const lobe=noise(5.1*x-3.7*y,5*y+2.9*x);
  return [border+(patch-border)*f+(.19+1.25*lobe+.45*grain)*f*(1-f),z+dz*(1-f*f)];
}

// Distància signada en fraccions de peça. A les dues bandes d'una junta
// es veuen els mateixos rectangles fins a una peça de distància.
export function desertDistance(t,u,v){
  if((t.revision??0)<41)return legacySand(t,u,v)?-1:1;
  const mask=t.hydro?.sand??t.hydro?.desertEdge;
  if(!mask)return 1;
  let d2=1;
  for(let i=0;i<9;i++){
    if(mask[i]===mask[4])continue;
    const dx=Math.max(0,Math.abs(u+1-i%3-.5)-.5);
    const dy=Math.max(0,Math.abs(v+1-Math.floor(i/3)-.5)-.5);
    d2=Math.min(d2,dx*dx+dy*dy);
  }
  const d=(mask[4]?-1:1)*Math.sqrt(d2);
  if(d>.82||d<-.31)return d;
  const x=t.c+u+t.seed%157,y=t.r+v+(t.seed>>>8)%127;
  // La sorra queda dins la peça àrida. Així una veïna amb quatre
  // materials pot aclarir el bosc sense necessitar un cinquè filament.
  const bend=.17*noise(x*3+y*2,y*3-x*2)+.078*noise(x*8-y*5,y*8+x*5)+.04*noise(17*x,17*y);
  return d+.10+Math.max(-.09,Math.min(.20,bend));
}

export function woodland(t,u,v,z,distance=desertDistance(t,u,v)){
  if(distance<.035)return 0;
  const margin=t.rim?Math.min(u,v,1-u,1-v):1;
  const modular=t.revision>=21&&t.rim;
  const continuous=modular||t.revision>=19&&t.rim&&t.hydro.near[4]>=2;
  if(!margin&&!continuous)return 0;
  const x=t.c+u+t.seed%157,y=t.r+v+(t.seed>>>8)%127;
  const {frequency,spacing,height}=landscapesByScale[t.scale];
  const a=x*frequency,b=y*frequency;
  let patch=noise(a*.57,b*.57)+.56*noise(b*1.43,a*1.43)+.28*noise(a*3,b*3);
  let altitude=z;
  const organic=modular&&t.revision>=22;
  if(organic&&margin>0){
    if(margin<.425)[patch,altitude]=fringe(t,u,v,x,y,z,patch);
  }else if(modular&&margin<.29){
    // Mateixa coberta als dos sentits del tall, independentment de la
    // llavor, el gir o l'escala. El soroll global torna a l'interior.
    const along=Math.max(Math.min(u,1-u),Math.min(v,1-v));
    const border=-.02-.23*Math.cos(2*Math.PI*along);
    const reach=.20+.09*noise(6*x,6*y);
    patch=border+(patch-border)*smooth(margin/reach);
  }
  if(t.coverPaint){
    const f=smooth((margin-.024)/(.11+.045*noise(7*x,7*y)));
    patch+=f*((t.coverPaint==='wood'?.77:-1.1)-.62*patch);
  }
  const moisture=smooth((distance-.035)/.67);
  if(moisture<1){
    // Als prats secs només sobreviuen petites mates disperses. Més
    // enllà es retroba la mateixa massa forestal del paisatge humit.
    const scrub=noise(12*x+7*y,12*y-7*x)+.38*noise(25*x,25*y);
    patch=moisture*patch+(1-moisture)*(.83*scrub-.43);
  }
  const growthLimit=moisture===1?1:(.26+.74*moisture)*smooth((distance-.035)/.075);
  const density=smooth((z-5.45)/1.2)*smooth(((continuous?17.1:16)+1.65*patch-altitude)/4)*smooth((patch+.29)/.58)*(continuous?1:smooth(margin/.038))*growthLimit;
  if(density<.13)return 0;
  // El color del bosc pot travessar la junta, el volum de les capçades no.
  if(!t.forest||!margin)return -1;
  const growth=organic?smooth(margin/.019):continuous?smooth(margin/.038):1;
  const side=t.side??50,X=side*x/spacing,Y=side*y/spacing;
  if(t.revision>=10&&t.scale==='local'){
    const crown=localCrowns(X,Y,z,patch);
    return height*density*growth*(.045+crown);
  }
  const texture=t.scale==='continental'?.54+.29*noise(X,Y)+.17*noise(Y*1.6,X*1.6):
    .13+crowns(X,Y,z>10.5+.8*patch);
  return height*density*growth*texture;
}
