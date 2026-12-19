import {stages,stageHeight} from './river-levels.js';

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const mix=(a,b,f)=>a+(b-a)*f;

// La xarxa original queda íntegra sota la regió. En desfer-la es recuperen
// el traçat, les formes fluvials i els mateixos encaixos del perímetre.
export function joinLakes(b){
  for(const z of b.zones)if(z.kind==='lake'){
    if(z.cells){joinBasin(b,z.cells);continue}
    const x=z.x+1,y=z.y+1;
    const quadrants=b.tiles.filter(t=>t.zone?.kind==='lake'&&!t.zone.cells&&t.zone.x===z.x&&t.zone.y===z.y);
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

const delta=[[0,-1],[1,0],[0,1],[-1,0]];
const corners=[[0,0],[1,0],[1,1],[0,1]];
// Una aresta interior pot tenir aigua al mig, en un extrem o de punta
// a punta. Només s'inunda un vèrtex si hi participen les quatre peces.
function joinBasin(b,ids){
  const cells=new Set(ids),tiles=ids.map(i=>b.tiles[i]);
  const has=(x,y)=>x>=0&&x<b.nx&&y>=0&&y<b.ny&&cells.has(y*b.nx+x);
  const entries=[],exits=[];
  for(const t of tiles){
    const sides=delta.map(([dx,dy])=>has(t.c+dx,t.r+dy));
    const wet=corners.map(([x,y])=>corners.every(([u,v])=>has(t.c+x-u,t.r+y-v)));
    const links=[];
    for(let i=0;i<4;i++){
      if(wet[i])links.push(corners[i]);
      if(sides[i]&&!wet[i]&&!wet[(i+1)%4])links.push(delta[i].map(a=>(a+1)/2));
    }
    // Punt interior sobre la malla, desplaçat cap al cos del llac.
    const hub=[0,1].map(k=>.5+Math.round(42*links.reduce((s,p)=>s+p[k]-.5,0)/links.length)/80);
    t.lake={sides,wet,links,hub,segments:[]};
    for(const [a,d] of t.hydro.segments){
      for(const p of [a,d]){
        const x=p[0]-t.c,y=p[1]-t.r,side=[y,1-x,1-y,x].indexOf(0);
        if(side>=0&&!sides[side])(p===a?entries:exits).push({t,p});
      }
    }
  }
  if(!entries.length||exits.length!==1)
    throw Error('El llac necessita almenys una entrada de riu i una única sortida.');
  const inlets=entries.map(({p})=>p[2]).sort((a,b)=>a-b),outlet=exits[0].p[2];
  if(outlet>inlets[0])throw Error('La sortida queda per damunt d’un afluent. Revisa el contorn.');
  const level=stageHeight((inlets[0]+outlet)/2);
  for(const t of tiles)Object.assign(t.lake,{inlets,outlet,level});
  for(const {t,p} of [...entries,...exits]){
    const [u,v]=t.lake.hub,end=[t.c+u,t.r+v,level,.018];
    t.lake.segments.push(p===exits[0].p?[end,p]:[p,end]);
  }
}

function basinSurface(t,noise){
  const {sides,wet,level,links,hub:[x,y]}=t.lake;
  const s=t.variant*11+19*t.c+3*t.r+t.seed%73;
  const arms=links.map(([a,b])=>{
    const dx=a-x,dy=b-y;
    return {dx,dy,n:dx*dx+dy*dy,r:a===.5||b===.5?.21:.34};
  });
  return (u,v,base)=>{
    const gap=[v,1-u,1-v,u],along=[u,v,1-u,1-v];
    const m=Math.min(...gap),i=gap.indexOf(m),q=along[i];
    if(!m&&!sides[i])return [base,false];
    const first=wet[i],last=wet[(i+1)%4],both=first&&last;
    const edge=both?-.26:first?q-.34:last?.66-q:Math.abs(q-.5)-.21;
    // Les vores de cantonada reutilitzen el mateix perfil que la v19.
    const endpoint=q<.5?t.rim.edges[i].a:t.rim.edges[i].b;
    const bank=d=>level+2.3*smooth(d/.24);
    const rim=first||last?mix(bank(edge),endpoint,smooth((edge-.24)/.42)):
      mix(bank(edge),endpoint,smooth(edge/.29));
    if(!m)return edge<=0?[level,true]:[rim,false];
    // Unió de braços corbs, amb una única cubeta al punt d'encontre.
    const a=u-x,b=v-y;
    let d=Math.hypot(a,b)-.215;
    for(const arm of arms){
      const {dx,dy,n,r}=arm;
      const p=n?Math.min(1,Math.max(0,(a*dx+b*dy)/n)):0;
      d=Math.min(d,Math.hypot(a-p*dx,b-p*dy)-mix(.205,r,p));
    }
    for(let j=0;j<4;j++)if(wet[j]&&wet[(j+1)%4])d=Math.min(d,gap[j]-.25);
    // Variació sobretot angular per no formar basses separades a les vores.
    const theta=Math.atan2(b,a);
    const ripple=.046*noise(3*u+s,3*v)+.013*noise(7*v,7*u+s);
    d+=ripple+.038*Math.sin(3*theta+s)+.024*Math.sin(5*theta-2*s)+.012*Math.cos(8*theta+s);
    // Als extrems secs dues costures es troben. Esvaeix la influència
    // del perfil abans que la diagonal pugui marcar una cresta.
    const fade=smooth(m/.155),span=Math.min(q,1-q);
    const weight=(1-fade)*smooth((span-m)/.095);
    if(sides[i])d=mix(d,edge,weight);
    else d=Math.max(d,.096+.35*ripple-m);
    if(d<=0)return [level,true];
    const shore=mix(bank(d),Math.max(base,level+.55),smooth(d/.24));
    const local=mix(shore,base,smooth((d-.18)/.21));
    return [sides[i]?mix(local,rim,weight):mix(base,local,smooth(m/.09)),false];
  };
}

// Distàncies al vèrtex comú, en unitats de tessel·la. Les dues ribes
// interiors tenen una secció reversible. El contorn s'allibera entre eixos.
export function lakeSurface(t,noise){
  if(t.lake.sides)return basinSurface(t,noise);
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
  const n=stages.indexOf(lake)+1;
  if(waterFirst&&shape.at(-1)===1)return 'L'+n+'L';
  if(!waterFirst&&!shape.at(-1)){
    const mark=h=>h>210000?'+':h<138000?'-':'';
    return mark(shape[1])+n+'L'+n+mark(shape.at(-2));
  }
  const end=waterFirst?shape.at(-2):shape[1];
  const code='L'+(stages.indexOf(lake)+1)+(end>210000?'+':end<138000?'-':'');
  return waterFirst?code:[...code].reverse().join('');
}
export const reverseLake=code=>[...code].reverse().join('');
export function lakeLabel(code){
  const level=stages[Number(code.match(/\d/)[0])-1];
  if(code.startsWith('L')&&code.endsWith('L'))return 'Llac a '+level.toLocaleString('ca')+' mm · tota la vora';
  if(/\dL\d/.test(code))return 'Llac a '+level.toLocaleString('ca')+' mm · aigua al centre';
  const terrain=code.includes('+')?'cim':code.includes('-')?'plana':'muntanya';
  return 'Llac a '+level.toLocaleString('ca')+' mm · aigua a '+(code.startsWith('L')?'l’esquerra':'la dreta')+' · '+terrain;
}
