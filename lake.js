import {stages,stageHeight} from './river-levels.js';

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const mix=(a,b,f)=>a+(b-a)*f;

// La xarxa original queda íntegra sota la regió. En desfer-la es recuperen
// el traçat, les formes fluvials i els mateixos encaixos del perímetre.
export function joinLakes(b){
  for(const z of b.zones)if(z.kind==='lake'){
    const x=z.x+1,y=z.y+1;
    const quadrants=b.tiles.filter(t=>t.zone?.kind==='lake'&&t.zone.x===z.x&&t.zone.y===z.y);
    const incoming=[],outgoing=[];
    for(const t of quadrants){
      for(const [a,d] of t.hydro.segments){
        for(const p of [a,d])if(Math.max(Math.abs(p[0]-x),Math.abs(p[1]-y))===1)
          (p===a?incoming:outgoing).push({t,p});
      }
    }
    if(incoming.length!==1||outgoing.length!==1||incoming[0].t===outgoing[0].t)
      throw Error('El riu ha d’entrar i sortir del rectangle una sola vegada, per peces diferents.');
    const from=incoming[0],to=outgoing[0];
    const level=stageHeight((from.p[2]+to.p[2])/2);
    if(level>from.p[2]||level<to.p[2])throw Error('La cota del llac no permet el desguàs.');
    for(const t of quadrants){
      const cx=x-t.c,cy=y-t.r;
      const end=[x+(cx?-.125:.125),y+(cy?-.125:.125),level,.018];
      const segments=t===from.t?[[from.p,end]]:t===to.t?[[end,to.p]]:[];
      t.lake={cx,cy,level,segments,inlet:from.p[2],outlet:to.p[2]};
    }
  }
}

// Distàncies al vèrtex comú, en unitats de tessel·la. Les dues ribes
// interiors tenen una secció reversible. El contorn s'allibera entre eixos.
export function lakeSurface(t,noise){
  const {cx,cy,level}=t.lake;
  const seed=t.variant*11+19*t.c+3*t.r+t.seed%73;
  const outerX=t.rim.edges[cy?2:0],outerY=t.rim.edges[cx?1:3];
  const endX=cx===cy?outerX.b:outerX.a,endY=cx===cy?outerY.a:outerY.b;
  return (u,v,base)=>{
    const x=Math.abs(u-cx),y=Math.abs(v-cy),r=Math.hypot(x,y);
    if(x===1||y===1)return [base,false];
    const m=Math.min(x,y),f=smooth(m/.19);
    const wobble=.105*Math.sin(seed+3*Math.atan2(y,x))+.09*noise(x*5+seed,y*5)+.047*noise(13*x,13*y+seed);
    const d=r-(.34+f*wobble);
    if(d<=0)return [level,true];
    const endpoint=x>y?endX:endY;
    const bank=level+2.3*smooth(d/.24);
    const axis=mix(bank,endpoint,smooth((r-.58)/.42));
    const shore=mix(bank,Math.max(base,level+.65),smooth(d/.23));
    const local=mix(shore,base,smooth((d-.18)/.21));
    const outside=1-Math.max(x,y);
    const blend=smooth(1-outside/.14)*smooth(m/(m+outside));
    return [mix(mix(axis,local,f),base,blend),false];
  };
}

// A la base L assenyala l'extrem d'aigua. El dígit és el mateix nivell
// que als rius. L'extrem de terra ordinari és muntanya.
export function lakeCode({shape,lake}){
  const waterFirst=shape[2]===1;
  const end=waterFirst?shape.at(-2):shape[1];
  const code='L'+(stages.indexOf(lake)+1)+(end>210000?'+':end<138000?'-':'');
  return waterFirst?code:[...code].reverse().join('');
}
export const reverseLake=code=>[...code].reverse().join('');
export function lakeLabel(code){
  const level=stages[Number(code.match(/\d/)[0])-1];
  const terrain=code.includes('+')?'cim':code.includes('-')?'plana':'muntanya';
  return 'Llac a '+level.toLocaleString('ca')+' mm · aigua a '+(code.startsWith('L')?'l’esquerra':'la dreta')+' · '+terrain;
}
