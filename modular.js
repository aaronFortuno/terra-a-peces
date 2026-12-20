import {sea} from './land.js';
import {fjordCrossing} from './inlets.js';
import {noise} from './water.js';

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const mix=(a,b,f)=>a+(b-a)*f;
const levels=[sea-.85,6.35,16,23];
export const passHeight=27;
export const modularHeights=[sea,...levels.slice(1)];
const corners=[[0,1,3,4],[1,2,4,5],[4,5,7,8],[3,4,6,7]];
const across=[1,5,7,3];

// El vèrtex pertany a quatre peces. La majoria fixa un dels quatre pisos.
// Només el perfil central d'una cara pot tenir un port de riu o de via.
function vertex(near,indices){
  const v=indices.map(k=>near[k]);
  if(v.every(z=>z===3))return 3;
  if(v.filter(z=>z>=2).length>=3)return 2;
  return v.filter(z=>z>0).length>=2?1:0;
}

// Agrupem parelles en l'eix llarg. Les dues meitats d'una illa
// comparteixen un únic perfil de costa, encara que canviï el contorn.
function islandSide(t){
  const {w,h,x,y,kind}=t.zone;
  const horizontal=w>=h,along=horizontal?t.c-x:t.r-y,cross=horizontal?t.r-y:t.c-x;
  const l=Math.max(w,h),rows=Math.min(w,h),pairs=Math.floor(l/2);
  const total=kind==='trio'?3:2;
  const order=Math.floor(along/2)*rows+cross;
  const joined=Math.min(total,pairs*rows,l*rows-total);
  if(order<joined)return (horizontal?1:2)+(along%2?2:0);
  const single=along===l-1&&l%2?2*(pairs*rows-joined)+cross:2*(order-joined)+along%2;
  if(single<total-joined)return -1;
  return -2;
}

// Un pas alpí només ocupa una vora lliure entre dues peces de carena.
// Els pics aïllats mantenen els quatre perfils normals d'alta muntanya.
function sharedPass(t,d,board){
  if(t.zone||t.lake||!['ridge','peak'].includes(t.summit))return false;
  const c=t.c+[0,1,0,-1][d],r=t.r+[-1,0,1,0][d];
  if(c<0||c>=board.nx||r<0||r>=board.ny)return false;
  const next=board.tiles[r*board.nx+c];
  return !next.zone&&!next.lake&&(next.summit==='ridge'||t.summit==='ridge'&&next.summit==='peak');
}

export function connections(t,board){
  const near=t.hydro.near,zone=t.lake?null:t.zone,ports=Array(4).fill(null);
  for(const seg of t.lake?.segments??t.hydro.segments)for(const p of seg){
    const u=p[0]-t.c,v=p[1]-t.r;
    const d=[v,1-u,1-v,u].indexOf(0);
    if(d>=0)ports[d]=p[2];
  }
  const islands=zone&&['pair','trio'].includes(zone.kind),isle=islands?islandSide(t):null;
  const floor=!zone?null:islands?0:['range','fjord','gorge'].includes(zone.kind)?2:1;
  const local=(u,v)=>zone&&u+t.c>zone.x&&u+t.c<zone.x+zone.w&&v+t.r>zone.y&&v+t.r<zone.y+zone.h;
  const ends=corners.map((indices,d)=>local(+(d===1||d===2),+(d>=2))?floor:vertex(near,indices));
  const edges=across.map((other,d)=>{
    const a=ends[d],b=ends[(d+1)%4],road=t.links.includes(d),river=ports[d];
    const inside=local([.5,1,.5,0][d],[0,.5,1,.5][d]);
    let center;
    if(inside&&zone.kind==='fjord'&&fjordCrossing(zone,t.c+[.5,1,.5,0][d],t.r+[0,.5,1,.5][d]))center=0;
    else if(inside)center=floor;
    else if(near[4]&&near[other])center=Math.max(1,Math.min(a,b));
    else center=near[4]+near[other]>0&&a&&b?1:0;
    // A l'interior del congost, continua el massís pels dos marges.
    // La cota de la llera i els ports exteriors conserven el valor original.
    const canyon=inside&&zone.kind==='gorge'&&river!==null;
    const crest=canyon?Math.max(16,river+5):river!==null?Math.max(6.35,river+1.15):levels[center];
    const edge={a:levels[a],b:levels[b],crest,road,river,islet:d===isle};
    if(t.revision>=42&&!road&&river===null&&sharedPass(t,d,board)){
      edge.pass=true;
      edge.crest=passHeight;
    }
    // Dues ribes de cotes diferents, amb mar entre elles. Una costa
    // ordinària només té una riba i submergiria el vèrtex més baix.
    if(t.revision>=36&&crest<sea&&a&&b&&a!==b)edge.inlet=true;
    if(canyon)edge.canyon=true;
    // Un únic pas centrat i reversible per a totes les vores mixtes.
    // Les especials conserven el port que requereixen les altres capes.
    if(t.revision>=30&&!road&&river===null&&!edge.islet&&crest<sea&&(a===0)!==(b===0))edge.midCoast=true;
    return edge;
  });
  return {edges,isle};
}

export function profile(edge,q){
  const {a,b,crest,islet}=edge;
  const dist=Math.abs(q-.5);
  if(edge.pass)return mix(crest,q<.5?a:b,smooth(2*dist));
  if(edge.midCoast){
    const land=Math.max(a,b),depth=.5-(a>b?q:1-q);
    if(depth<=0)return sea+Math.max(-.85,depth*11);
    return sea+Math.min(.8,depth*11)+(land-sea-.8)*smooth((depth-.073)/.24);
  }
  if(islet)return levels[0]+4.2*smooth((.34-dist)/.25)+((q<.5?a:b)-levels[0])*smooth((dist-.34)/.16);
  if(crest===levels[0]&&a!==b&&!edge.inlet)return mix(Math.max(a,b),crest,smooth((a>b?q:1-q)/.137));
  // Secció reversible. La punta de cada costat sempre arriba a la
  // mateixa cota encara que la peça es giri un quart de volta.
  const blend=smooth((dist-.115)/.385);
  return mix(crest,q<.5?a:b,blend);
}

export function modularGround(t,u,v,base){
  const {edges,isle}=t.rim;
  const distances=[v,1-u,1-v,u],along=[u,v,1-u,1-v];
  const d=distances.indexOf(Math.min(...distances)),m=distances[d];
  let height=base<=sea?levels[0]:base;
  if(!m)return Math.max(sea,profile(edges[d],along[d]));
  const alpine=t.revision>=19&&t.hydro.near[4]>=2&&(!t.zone||t.lake);
  if(alpine){
    // Plecs oblics en coordenades del massís. El fons d'una coma pot
    // travessar el centre i els punts culminants queden als contraforts.
    const x=t.c+u,y=t.r+v,s=t.seed%241;
    const a=.81*x+.59*y,b=.81*y-.59*x;
    const warp=noise(a*2+s,b*1.6)+.28*noise(6*x,6*y+s);
    const offset=b+.22*warp+.12*Math.sin(3*a+s);
    const fold=Math.abs(Math.sin(3.4*offset+s));
    const rib=1-Math.abs(noise(a*4.5+s,offset*8));
    const gain=t.hydro.near[4]===3?1:.64;
    // Partim de les quatre seccions reals. El pes del plec és continu
    // fins als vèrtexs, sense cap replà paral·lel a la vora.
    let sum=0,total=0;
    for(let i=0;i<4;i++){
      const w=1/(distances[i]**2);
      sum+=w*profile(edges[i],along[i]);total+=w;
    }
    const ground=sum/total;
    const spur=fold**5*(.42+.58*rib);
    const rise=(11*spur-4.1*(1-fold)+1.8*warp+1.6*noise(a*7,offset*11+s))*gain;
    const residual=Math.tanh((height-ground)/7)*(1.8+3.7*spur);
    const weight=16*u*v*(1-u)*(1-v);
    return Math.max(sea,ground+weight*(residual+rise));
  }
  if(isle!==null){
    height=levels[0];
    if(isle!==-2){
      const a=isle===-1?u-.5:along[isle]-.5;
      const b=isle===-1?v-.5:distances[isle];
      const seed=t.variant+17*t.c+3*t.r+t.seed%37;
      const rough=noise(5*u+seed,5*v);
      const r=Math.hypot((a+.075*Math.sin(seed+6*b))/.36,b/(isle===-1?.38:.76));
      height+=(3.6+1.5*Math.sin(seed)+1.4*rough)*smooth((1+.23*rough-r)*1.6);
    }
  }
  if(m>=.4)return Math.max(sea,height);
  // Mescla dels dos costats més propers, sense una aresta diagonal
  // artificial a la cantonada. A l'interior es recupera el terreny lliure.
  const h=u<.5?3:1,k=v<.5?0:2;
  const sx=distances[h],sy=distances[k];
  const x=profile(edges[h],along[h]),y=profile(edges[k],along[k]);
  const z=mix(x,y,sx*sx/(sx*sx+sy*sy));
  let span=.205+.05*noise((u+t.c)*4,(v+t.r)*4)+.14*smooth((Math.max(z,height)-8)/6);
  if(t.revision>=15&&isle===null&&Math.min(z,height)<=sea&&Math.max(z,height)<9){
    const shift=t.variant*19+t.seed%137;
    const a=along[d],arc=noise(a*2.7+shift,t.c+7*t.r+d);
    const ripple=noise(a*8+t.r,shift+d);
    span=Math.max(.08,Math.min(.395,span+.18*arc+.07*ripple));
  }
  return Math.max(sea,mix(z,height,smooth(m/span)));
}
