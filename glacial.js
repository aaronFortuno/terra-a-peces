import {reliefNames,arid} from './landforms.js';

// Distàncies en fraccions de peça. A les escales petites el límit el posa
// el traç imprimible del riu, que també ha de cabre dins de l’estany.
const radii={
  local:      {tarn:.112,capcalera:.145,estanyol:.088,embassament:.207},
  regional:   {tarn:.061,capcalera:.070,estanyol:.053,embassament:.119},
  continental:{tarn:.040,capcalera:.042,estanyol:.037,embassament:.068}
};
export const alpineNames={peak:'Pic alpí',ridge:'Cresta alpina',valley:'Vall glacial',cirque:'Circ glacial',tarn:'Estany alpí',...reliefNames};
export function validForm(version,level,form){
  if(arid(form))return version>=38&&level===1;
  if(typeof form==='string'&&Object.hasOwn(reliefNames,form))return version>=33&&
    (form==='fjord'?level===0:level>=1&&level<=3);
  if(version<17)return false;
  if(form==='peak'||form==='ridge')return level===3;
  return version>=18&&(level===2||level===3)&&['valley','cirque','tarn'].includes(form);
}
const phase=t=>t.variant*2.39+17*t.c+3*t.r+t.seed%37;
export function lakeSize(t){
  const p=phase(t.frame?{...t,c:t.c+t.frame.x,r:t.r+t.frame.y}:t);
  const r=radii[t.scale][t.summit==='tarn'?'tarn':t.kind]*(1+.12*Math.sin(p));
  return [r,Math.max(.022,r*(.5+.11*Math.cos(3*p)))];
}
const mix=(a,b,k)=>a+(b-a)*k;
const smooth=k=>k<=0?0:k>=1?1:k*k*(3-2*k);
const {abs,sin,cos,hypot}=Math;

// L’eix longitudinal apunta al sobreeixidor. En un circ sec s’obre
// cap a un dels vessants més baixos de la corona de peces.
function bearing(t,p){
  const end=t.hydro.segments.at(-1)?.[1];
  if(end)return Math.atan2(end[1]-t.r-.5,end[0]-t.c-.5);
  const a=[5,7,3,1].map((k,i)=>t.hydro.near[k]+.3*cos(p+i*1.7));
  return a.indexOf(Math.min(...a))*Math.PI/2+.24*sin(p);
}
export function lakeShore(t){
  const [x,y,,rx,ry]=t.hydro.pool,p=phase(t);
  const theta=bearing(t,p)+.39*sin(p*1.7),c=cos(theta),s=sin(theta);
  const bend=.34*cos(p),taper=.27*sin(p*3);
  // Lòbuls, estrets i petits esperons. El centre sempre queda submergit.
  return (u,v)=>{
    const a=((u-x)*c+(v-y)*s)/rx,b=((v-y)*c-(u-x)*s)/ry;
    const far=smooth((hypot(a,b)-1.4)/.8);
    if(far===1)return hypot(u-x,v-y)-ry;
    const lateral=b-bend*sin(2.9*a)-.13*sin(6*a)*sin(p);
    const w=1+taper*a+.17*sin(5*a+p)+.08*cos(9*a+2*p);
    const q=Math.atan2(lateral,a);
    const r=1+.088*sin(3*q+p)+.052*cos(5*q+3*p)+.039*sin(9*q-p);
    return mix((hypot(a,lateral/Math.max(.45,w))-r)*ry,hypot(u-x,v-y)-ry,far);
  };
}

// A la vall, el fons ample segueix la cota i els revolts de la llera.
// Al circ, una paret en ferradura envolta la capçalera i deixa lliure la sortida.
export function glacier(t,noise){
  const {segments,pool,near}=t.hydro;
  const valley=t.summit==='valley'||t.summit==='tarn'&&segments.length>1;
  const p=phase(t),theta=bearing(t,p),c=cos(theta),s=sin(theta);
  const z0=pool?.[2]??(near[4]===3?19:11.25);
  return (u,v,base,d,h)=>{
    const edge=Math.min(u,v,1-u,1-v);
    if(edge<=.035)return base;
    const x=u-.5,y=v-.5,a=x*c+y*s,b=y*c-x*s;
    const crags=noise(9*u+p,9*v)+.45*noise(22*u,22*v+p);
    // Els contraforts s'esvaeixen a distàncies diferents segons la roca.
    // Una franja quadrada de transició faria visible el perímetre de la peça.
    const organic=t.revision>=19;
    const shift=organic?.085*sin(p):0;
    const reach=organic?hypot(x+shift,y+.074*cos(p))+.065*crags:hypot(x,y)+.036*crags;
    const taper=organic?smooth(16*u*v*(1-u)*(1-v)*1.25):smooth((edge-.035)/.085);
    const weight=taper*(1-smooth((reach-.24)/.236));
    if(!weight)return base;
    let bed,wall;
    if(valley){
      const cross=segments.length?Math.max(0,d):abs(b+.045*sin(a*5+p));
      bed=segments.length?h:z0-2*a;
      wall=smooth((cross-.053)/(.19+.04*noise(a*5,p)));
    }else{
      const radius=organic?hypot((a+.035)*.84,(b+shift*.6)*1.14)+.058*crags:
        hypot((a+.035)*.94,b*1.08)+.035*crags;
      const gap=smooth((a-.035)/.15)*(1-smooth((abs(b)-.08)/.14));
      bed=z0;
      wall=smooth((radius-.128)/.152)*(1-gap);
    }
    const floor=bed+.45+.15*crags;
    const rock=organic?Math.max(base+1,bed+(valley?6.5:9)+4.8*crags+2.7*sin(9*a+4*b+p)):
      Math.max(base+1.6,bed+(valley?8:11)+3.6*crags);
    return mix(base,mix(floor,rock,wall),weight);
  };
}
