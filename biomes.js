import {noise} from './water.js';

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
export function woodland(t,u,v,z){
  const margin=t.rim?Math.min(u,v,1-u,1-v):1;
  const modular=t.revision>=21&&t.rim;
  const continuous=modular||t.revision>=19&&t.rim&&t.hydro.near[4]>=2;
  if(!margin&&!continuous)return 0;
  const x=t.c+u+t.seed%157,y=t.r+v+(t.seed>>>8)%127;
  const {frequency,spacing,height}=landscapesByScale[t.scale];
  const a=x*frequency,b=y*frequency;
  let patch=noise(a*.57,b*.57)+.56*noise(b*1.43,a*1.43)+.28*noise(a*3,b*3);
  if(modular&&margin<.29){
    // Mateixa coberta als dos sentits del tall, independentment de la
    // llavor, el gir o l'escala. El soroll global torna a l'interior.
    const along=Math.max(Math.min(u,1-u),Math.min(v,1-v));
    const border=-.02-.23*Math.cos(2*Math.PI*along);
    const reach=.20+.09*noise(6*x,6*y);
    patch=border+(patch-border)*smooth(margin/reach);
  }
  // El color del bosc pot travessar la junta, el volum de les capçades no.
  const density=smooth((z-5.45)/1.2)*smooth(((continuous?17.1:16)+1.65*patch-z)/4)*smooth((patch+.29)/.58)*(continuous?1:smooth(margin/.038));
  if(density<.13)return 0;
  if(!t.forest||!margin)return -1;
  const growth=continuous?smooth(margin/.038):1;
  const X=50*x/spacing,Y=50*y/spacing;
  if(t.revision>=10&&t.scale==='local'){
    const crown=localCrowns(X,Y,z,patch);
    return height*density*growth*(.045+crown);
  }
  const texture=t.scale==='continental'?.54+.29*noise(X,Y)+.17*noise(Y*1.6,X*1.6):
    .13+crowns(X,Y,z>10.5+.8*patch);
  return height*density*growth*texture;
}
