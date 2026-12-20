import {sea} from './land.js';

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const mix=(a,b,k)=>a+(b-a)*k;
const margin=(u,v)=>Math.min(u,v,1-u,1-v);
const across=[1,5,7,3];
export const reliefNames={volcano:'Volcà',plateau:'Altiplà',fluvial:'Vall fluvial en V',gorge:'Congost',fjord:'Fiord',dunes:'Dunes',desert:'Desert rocós'};
export const arid=form=>form==='dunes'||form==='desert';

// La sorra s'acosta a les vores sense canviar el perfil modular de plana.
export function sand(t,u,v){
  const near=t.hydro?.sand;
  if(!near)return false;
  const x=u<.5?0:2,y=v<.5?0:6,a=Math.min(u,1-u),b=Math.min(v,1-v);
  if(a>.19&&b>.19)return true;
  const d=Math.min(near[3+x]?1:a,near[1+y]?1:b,near[x+y]?1:Math.hypot(a,b));
  const X=t.c+u,Y=t.r+v,p=t.seed%17;
  return d>.092+.036*Math.sin(X*14+Y*9+p)+.027*Math.cos(X*7-Y*17-p);
}

// Distància des de la riba en fraccions de peça. La cota de referència
// segueix el curs resolt, inclosos els revolts i les confluències.
export function valleyWall(t,noise){
  if(t.zone||!['gorge','fluvial'].includes(t.summit))return null;
  const narrow=t.summit==='gorge',gain=[0,.73,1,1.21][t.hydro.near[4]];
  return (u,v,base,d,bed)=>{
    const m=margin(u,v);
    if(!m||d<0||!Number.isFinite(d))return base;
    const grit=noise(u*8+t.variant,v*8)+.24*noise(u*21,v*21+t.variant);
    const dist=d*(1+.18*grit);
    const rise=narrow?12.4*smooth((dist-.026)/.094)+Math.min(1,d*14):
      Math.min(1,dist/.32)*11.8;
    const weight=smooth(m/.15)*(1-smooth((d-(narrow?.16:.285))/.18));
    return mix(base,bed+gain*rise*(1+.13*grit),weight);
  };
}

// Una boca orientada cap a mar obert i un cap de vall tancat. El mar
// entra per una connexió existent, mai per una nova osca al lateral.
export function fjordSide(t){
  if(!t.rim||t.zone||t.hydro.segments.length||t.hydro.fan)return -1;
  const near=t.hydro.near;
  if(near[4]||!across.some(k=>near[k]))return -1;
  let best=-1,score=-1;
  for(const [d,e] of t.rim.edges.entries()){
    if(near[across[d]]||e.crest>=sea)continue;
    const rank=near[across[(d+2)%4]]*4+Number(e.a<sea)+Number(e.b<sea);
    if(rank>score){best=d;score=rank}
  }
  return best;
}

export function reliefProfile(t,noise){
  if(t.zone||!Object.hasOwn(reliefNames,t.summit))return null;
  const p=t.variant*2.39+17*t.c+3*t.r+t.seed%37;
  if(arid(t.summit)){
    // Mateixa fase del vent en coordenades de món, també després de retallar.
    const shared=t.revision>=40;
    const wind=shared ? .48+.32*Math.sin(t.seed) : .48+.36*Math.sin(p);
    const c=Math.cos(wind),s=Math.sin(wind);
    const phaseOffset=shared?t.seed%37:p;
    return (u,v,z)=>{
      const m=margin(u,v);
      const w=shared?smooth((m-.012)/(.093+.03*Math.sin(11*u+16*v+p))):smooth((m-.025)/.16);
      if(!w)return z;
      const U=shared?t.c+u:u,V=shared?t.r+v:v;
      const x=U*c+V*s,y=V*c-U*s;
      const n=noise(x*6+phaseOffset,y*6),bend=.058*Math.sin(7*y+phaseOffset)+.022*n;
      const phase=21*(x+bend)+phaseOffset;
      const crest=.5+.5*Math.sin(phase+.54*Math.sin(phase));
      const dune=6.6+(.95+.42*Math.cos(8*y-phaseOffset))*2.2*crest+.33*n;
      if(t.summit==='dunes')return mix(z,dune,w);
      const rock=shared?smooth((noise(x*4+p,y*4)+.24*n-.09)*3)*smooth((m-.06+.055*n)/.18):
        smooth((noise(x*3+p,y*3)+.25*n-.14)*3);
      return mix(z,6.8+.65*n+rock*(4.7+n)+.32*crest,w);
    };
  }
  const dx=.055*Math.sin(p),dy=.05*Math.cos(3*p);
  if(t.summit==='fjord'){
    const side=fjordSide(t);
    if(side<0)return null;
    const edge=t.rim.edges[side],entry=edge.a<sea?(edge.b<sea?.5:.31):.69;
    const length=.74+.075*Math.cos(p);
    return (u,v,base)=>{
      const m=margin(u,v);
      if(!m)return base;
      const s=[v,1-u,1-v,u][side],q=[u,v,1-u,1-v][side];
      const axis=mix(entry,.5+dx,smooth(s/.65))+.073*Math.sin(7*s+p)*smooth(s/.3);
      const n=noise(u*8+p,v*8);
      const width=.083+.12*(1-smooth(s/.37))+.013*n;
      const d=Math.hypot(q-axis,Math.max(0,s-length))-width;
      // Dues llengües de roca amb puntes arrodonides de llargada desigual.
      // Un perfil submergit fora de les puntes evita dues ribes quadrades.
      const flank=q<axis?-1:1;
      const tip=.11+.067*flank*Math.sin(p)+.04*n;
      const cap=Math.hypot((q-(entry+flank*.284))*.88,Math.max(0,tip+.14-s))-.145;
      const outside=mix(cap,Math.abs(q-.5)-.38-.043*n,smooth((s-.18)/.34));
      const ramp=smooth(d/.145)*smooth((.028-outside)/.108);
      const wall=sea-.65+ramp*(13.6+3*n+2.7*Math.sin(q*15+s*5+p));
      // El nucli submergit arriba fins a la boca fins i tot a les costes mixtes.
      if(d<=0&&s<.15&&Math.abs(q-entry)<.12)return sea;
      const strength=1-smooth((outside-.024)/.085);
      return Math.max(sea,mix(base,wall,smooth(m/.13)*strength));
    };
  }
  const wall=valleyWall(t,noise);
  if(wall){
    if(t.hydro.segments.length)return null;
    // Sense curs dibuixat, una vall seca. En traçar-ne un, la secció
    // passa a seguir-ne la llera real al motor d’aigua.
    const vertical=Math.cos(p)>0,bed=[0,5.4,6.6,11][t.hydro.near[4]];
    return (u,v,z)=>{
      const x=vertical?v:u,y=vertical?u:v;
      const d=Math.abs(y-.5-dx-.095*Math.sin(5*x+p));
      return wall(u,v,z,d,bed+2*x);
    };
  }
  const cone=t.summit==='volcano',high=t.hydro.near[4]===3;
  const top=(high?29:22)+1.2*Math.sin(p);
  return (u,v,base)=>{
    const m=margin(u,v);
    if(!m)return base;
    const x=(u-.5-dx)*(1+dy),y=(v-.5-dy)*(1-dy);
    const a=Math.atan2(y,x),r=Math.hypot(x,y);
    const grit=noise(8*u+p,v*8)+.26*noise(17*u,17*v+p);
    if(cone){
      const radius=r*(1+.049*Math.sin(3*a+p)+.032*Math.sin(9*a-p)+.035*grit);
      const lip=.122+.014*Math.cos(p);
      const crater=(high?7.8:6.4)*(1-smooth((radius-.035)/(lip-.035)));
      const flank=(high?19:15)*Math.max(0,(radius-lip)/.36)**.88;
      const z=top-crater-flank+grit*smooth(r/.14);
      return mix(base,Math.max(sea+.6,z),smooth(m/.15)*(1-smooth((radius-.33)/.22)));
    }
    const radius=r*(1+.09*Math.sin(4*a+p)+.11*grit);
    const flat=1-smooth((radius-.248)/.14);
    return mix(base,top-3.8+.28*grit,flat*smooth(m/.12));
  };
}
