import {valleyWall} from './landforms.js';
import {glacier,lakeShore} from './glacial.js';
import {sea} from './land.js';
import {landscapesByScale} from './scales.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const mix=(a,b,t)=>a+(b-a)*t;
const {abs,hypot,min,max}=Math;

// Soroll de valor continu. Les coordenades són del tauler sencer.
function hash(x,y){
  let h=Math.imul(x,374761393)+Math.imul(y,668265263);
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/2147483648-1;
}
export function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
  return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
}
export function rock(x,y){
  const a=1.53*x+.83*y+1.86,b=1.53*y-.83*x+7.13;
  return noise(a,b)+.54*noise(2.6*b,-2.6*a)+.24*noise(6*a,6*b)+.09*noise(14*b,14*a);
}

// Cada pas té una única posició global, cota en mm i semiamplada en unitats de peça.
const nodes={
  cirque:[.39,.45,21.5,.032],lip:[1,.43,20.6,.032],
  pool:[1.42,1,15.8,.034],outlet:[2,1.61,14.8,.036],
  dam:[2.58,2,11.25,.04],spring:[.39,3.54,17.6,.027],
  brook:[1,3.45,16.65,.027],gorge:[1.43,3,12.35,.028],
  fork:[2,2.42,10.15,.03],join:[2.55,2.64,8.3,.048],
  plain:[3,2.70,7.65,.05],loop:[4,2.64,6.55,.055],
  delta:[5,2.38,4.95,.061],sea:[5.84,2.56,sea,.098]
};
export const basinRows=['3332210','3332210','3321110','3321110','3332110'];
// Afluent i curs principal comparteixen el mateix node de confluència.
const network={
  A1:['capcalera',['cirque','lip']],
  B1:['cascada',['lip','pool']],
  B2:['estanyol',['pool','outlet']],
  C2:['embassament',['outlet','dam']],
  A4:['estanyol',['spring','brook']],
  B4:['torrent',['brook','gorge']],
  B3:['afluent',['gorge','fork']],
  C3:['confluencia',['dam','join'],['fork','join'],['join','plain']],
  D3:['llacada',['plain','loop']],
  E3:['meandre',['loop','delta']],
  F3:['desembocadura',['delta','sea']]
};
export const waterNames={tarn:'Estany alpí',font:'Font',capcalera:'Estany de capçalera',estanyol:'Estany petit',cascada:'Cascada',embassament:'Embassament',torrent:'Torrent',afluent:'Afluent',confluencia:'Confluència',llacada:'Meandre en llaç',desembocadura:'Desembocadura'};
const key=t=>String.fromCharCode(65+t.c)+(t.r+1);
Object.assign(waterNames,{delta:'Delta',estuari:'Estuari',sortida:'Sortida del mapa'});
export function feature(tile){return tile.hydro?tile.hydro.forms[0]:tile.basin?network[key(tile)]?.[0]:undefined}
export function courses(tile){
  if(tile.lake)return tile.lake.segments;
  if(tile.hydro)return tile.hydro.segments;
  return tile.basin?(network[key(tile)]?.slice(1)??[]).map(([a,b])=>[nodes[a],nodes[b]]):[];
}
export function pond(tile){
  if(tile.lake)return;
  if(tile.zone&&tile.summit==='tarn')return;
  if(tile.hydro)return tile.hydro.pool;
  switch(tile.kind){
    case 'capcalera':return [.39,.45,21.5,.28,.24];
    case 'estanyol':return tile.r===1?[.49,.53,15.5,.21,.17]:[.39,.54,17.6,.2,.16];
    case 'embassament':return [.54,.55,11.8,.28,.23];
  }
}
export function waterChoices(tile){
  if(tile.hydro)return tile.hydro.forms.length?tile.hydro.forms:null;
  const kind=feature(tile);
  if(kind==='llacada'||kind==='meandre')return [kind,'riu',kind==='llacada'?'meandre':'llacada'];
  if(kind==='embassament'||kind==='estanyol'&&tile.r===1)return [kind,'riu'];
  return kind?[kind]:null;
}

// Corba amb retorn. Les dues ribes queden separades fins i tot al coll del llaç.
function bends(kind,variant,inY,outY){
  const sign=variant%2?1:-1,k=hash(variant,3),j=hash(variant,7);
  if(kind==='llacada'){
    const y=sign>0?.77:.23;
    return [[.18,y],[.43+k*.04,y],[.39,y-sign*.17],[.17,y-sign*.34],
      [.21,y-sign*(.58+j*.04)],[.51+k*.09,y-sign*.67],[.8,y-sign*.58],
      [.86,y-sign*.34],[.61+k*.025,y-sign*.19],[.59+k*.025,y],[.83,y]];
  }
  if(kind==='meandre')return [[.19,inY-sign*.05],[.3,.5-sign*(.32+k*.07)],
    [.48,.5-sign*.26],[.63,.5+sign*(.39+j*.035)],[.81,.5+sign*.22]];
  return [[.27,inY+.09*k],[.46,.5+j*.15],[.75,outY-.1*k]];
}
function rounded(points){
  for(let n=0;n<3;n++){
    const result=[points[0]];
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[u,v]=points[i];
      for(const t of [.25,.75])result.push([mix(x,u,t),mix(y,v,t)]);
    }
    result.push(points.at(-1));points=result;
  }
  return points;
}
function controlPoints(t,a,b,branch){
  const j=hash(t.variant,17)*.055,k=hash(4,t.variant)*.065;
  if(branch===1)return [[.21,.46+j],[.34,.55+k]];
  if(branch===2)return [[.72,.74+j]];
  switch(key(t)){
    case 'B1':return [[.26,.39+j],[.55+j,.33],[.67,.55+k],[.39,.8]];
    case 'B2':return [[.49,.22],[.49,.53],[.76,.66+k]];
    case 'C2':return [[.22,.54+k],[.39,.48+j],[.54,.55],[.61,.82]];
    case 'B4':return [[.24,.45],[.42,.61+k],[.61+j,.38],[.43,.2]];
    case 'B3':return [[.43,.8],[.27+j,.63],[.42,.34+k],[.72,.42]];
    case 'C3':return [[.58,.22],[.7+k,.42]];
    case 'F3':return [[.24,.38],[.41,.59+j],[.67,.5]];
    case 'D3':case 'E3':return bends(t.kind,t.variant,a[1],b[1]);
    default:return [[.6,a[1]+k],[.79,b[1]+k-.05]];
  }
}
function stub([x,y,z]){
  const dx=x===0?.085:x===1?-.085:0,dy=y===0?.085:y===1?-.085:0;
  const slope=z===5.45?0:hash(Math.round(100*z),22)*.48;
  return [x+dx+dy*slope,y+dy+dx*slope];
}
function pathBetween(a,b,via,kind,level,editable=false,flatLength=.74){
  const pts=rounded([a.slice(0,2),stub(a),...via,stub(b),b.slice(0,2)]);
  const pieces=[];
  let length=0;
  for(let i=1;i<pts.length;i++){
    const [x,y]=pts[i-1],dx=pts[i][0]-x,dy=pts[i][1]-y,len=hypot(dx,dy);
    if(len<1e-8)continue;
    pieces.push({x,y,dx,dy,len,start:length});
    length+=len;
  }
  function grade(t){
    if(kind==='cascada')return mix(a[2],b[2],.14*smooth(t)+.86*smooth((t-.43)/.105));
    if(editable){
      // Làmina plana al centre de l'estany o al nus de la confluència.
      const flat=level===undefined?.22:flatLength;
      if(a[0]===.5&&a[1]===.5)return mix(a[2],b[2],smooth((t-flat)/(1-flat)));
      if(b[0]===.5&&b[1]===.5)return mix(a[2],b[2],smooth(t/(1-flat)));
    }
    if(level!==undefined){
      if(a[2]===level)return mix(level,b[2],smooth((t-.54)/.46));
      const start=kind==='embassament'?.25:.27,end=kind==='embassament'?.8:.78;
      return mix(a[2],level,smooth(t/start))+(b[2]-level)*smooth((t-end)/(1-end));
    }
    return mix(a[2],b[2],smooth(t/(kind==='desembocadura'?.46:1)));
  }
  return {a,b,pieces,length,grade};
}
function routedPoints(t,a,b){
  if(t.revision>=5&&t.hydro.forms.includes('delta'))return [];
  if(t.kind==='desembocadura')return [[.24,a[1]],[.44,.48],[.64,.52]];
  if(t.kind==='meandre'||t.kind==='llacada'){
    const vertical=a[1]===0||a[1]===1,axis=vertical?1:0,cross=1-axis;
    return bends(t.kind,t.variant,a[cross],b[cross]).map(([s,y])=>{
      const x=a[axis]===1?1-s:s;
      return vertical?[y,x]:[x,y];
    });
  }
  const j=hash(t.variant,17),k=hash(4,t.variant);
  if(t.hydro.segments.length>1||t.hydro.forms.includes('font')){
    return [[(a[0]+b[0])/2+j*.04,(a[1]+b[1])/2+k*.04]];
  }
  if(t.revision>=13&&[0,1].includes(a[0])!==[0,1].includes(b[0])){
    // Traçat oblic entre dos costats contigus, sense recórrer el vèrtex.
    return [.32,.68].map(q=>[mix(a[0],b[0],q)+.045*j,mix(a[1],b[1],q)+.045*k]);
  }
  return [[.5+(a[0]-.5)*.49+.08*j,.5+(a[1]-.5)*.49+.08*k],
    [.5-.14*j,.5-.14*k],[.5+(b[0]-.5)*.53+.06*j,.5+(b[1]-.5)*.53+.06*k]];
}
export function reaches(t,profile=t.revision>=9?landscapesByScale[t.scale]:null){
  if(t.basin)return courses(t).map(([from,to],i)=>{
    const local=([x,y,z,w])=>[x-t.c,y-t.r,z,w];
    const a=local(from),b=local(to);
    if(t.lake){
      const input=a[0]===0||a[1]===0||a[0]===1||a[1]===1;
      const [x,y]=input?a:b;
      const middle=[x===0?.34:x===1?.66:x,y===0?.34:y===1?.66:y];
      const path=pathBetween(a,b,[middle],'riu');
      path.grade=q=>mix(a[2],b[2],smooth((input?q:q-.55)/.45));
      return path;
    }
    if(t.hydro){
      let via=routedPoints(t,a,b);
      if(profile&&via.length&&!['llacada','meandre'].includes(t.kind)){
        // Revolts secundaris perpendiculars a l'eix fluvial. Mantenim
        // immòbils els ports de les vores, la font i les confluències.
        const dx=b[0]-a[0],dy=b[1]-a[1],length=hypot(dx,dy);
        const phase=t.variant+31*t.c+71*t.r+t.seed%311;
        const amount=profile.bend*(length<.7?.85:1);
        via=via.map(([x,y],j)=>{
          const d=amount*hash(phase,j+12)/length;
          return [clamp(x-dy*d),clamp(y+dx*d)];
        });
        if(via.length===1&&!pond(t)){
          const sign=hash(phase,i)<0?-1:1;
          const offset=(s,d)=>[a[0]+s*dx-dy*d/length,a[1]+s*dy+dx*d/length];
          via=[offset(.29,sign*amount),offset(.55,-sign*amount*.8),offset(.8,-sign*amount*.25)];
          if(t.kind==='confluencia'&&!t.hydro.formerExit&&i<courses(t).length-1){
            // La tangent de l'afluent ja apunta aigües avall abans de la unió.
            const [start,end]=courses(t).at(-1);
            const ux=end[0]-start[0],uy=end[1]-start[1];
            const normal=(dx*uy-dy*ux)/length;
            if(Math.abs(normal)>.25){
              via[1]=offset(.53,-normal*.23);
              via[2]=[b[0]-.21*ux-.09*dx,b[1]-.21*uy-.09*dy];
            }
          }
        }
      }
      // Alineem la sortida amb el ventall o l'estuari abans de la junta.
      const approach=t.hydro.mouth?.upper&&i===t.hydro.segments.length-1;
      if(approach){
        const dx=2*(b[0]-.5),dy=2*(b[1]-.5);
        via=[.41,.28,.13].map(q=>[b[0]-dx*q,b[1]-dy*q]);
      }
      const lake=pond(t);
      const flat=t.revision>=18&&lake?min(.74,(1.28*lake[3]+.012)/hypot(a[0]-b[0],a[1]-b[1])):undefined;
      // Entre costats adjacents el riu retalla el revolt. El tram curt
      // normal a cada vora queda intacte per poder girar la peça.
      if(t.revision>=32&&t.rim&&!approach&&!lake&&courses(t).length===1&&
         !['meandre','llacada','desembocadura','estuari','delta'].includes(t.kind)&&
         [a,b].every(([x,y])=>x===0||x===1||y===0||y===1)&&
         (a[0]===0||a[0]===1)!==(b[0]===0||b[0]===1)){
        const dx=b[0]-a[0],dy=b[1]-a[1],length=hypot(dx,dy);
        const phase=t.variant+31*t.c+71*t.r+t.seed%311;
        const arc=.078*hash(phase,15);
        via=[.24,.5,.76].map(q=>{
          const bend=Math.sin(Math.PI*q)*(arc+.027*Math.sin(2*Math.PI*q+phase))/length;
          return [a[0]+q*dx-bend*dy,a[1]+q*dy+bend*dx];
        });
      }
      const path=pathBetween(a,b,via,t.kind,lake?.[2],true,flat);
      if(approach)path.grade=q=>mix(a[2],b[2],smooth(q/Math.max(.15,1-.42/path.length)));
      if(profile)path.phase=t.seed%173+31*t.c+71*t.r+t.variant;
      // L'estuari comença al tram anterior. En un meandre en llaç,
      // espera a superar el coll abans d'eixamplar la llera.
      if(t.revision>=5&&b[3]>.1)path.flareStart=t.kind==='llacada'?.82:.32;
      return path;
    }
    return pathBetween(a,b,controlPoints(t,a,b,i),t.kind,pond(t)?.[2]);
  });
  const ends=[[.5,0],[1,.5],[.5,1],[0,.5]].filter((_,i)=>t.edges[i]==='riu');
  if(ends.length!==2)return [];
  const [a,b]=ends.sort(([x,y],[u,v])=>x-u||y-v);
  const straight=a[0]===b[0]||a[1]===b[1];
  let via=straight?bends(t.kind,t.variant,.5,.5):[[.5,.5]];
  if(a[0]===b[0])via=via.map(([x,y])=>[y,x]);
  return [pathBetween([...a,5.45,.038],[...b,5.45,.038],via,t.kind)];
}

function closest(path,u,v){
  let d=Infinity,at=0;
  for(const s of path.pieces){
    const x=u-s.x,y=v-s.y;
    const k=clamp((x*s.dx+y*s.dy)/(s.len*s.len));
    const dist=(x-k*s.dx)**2+(y-k*s.dy)**2;
    if(dist<d){d=dist;at=(s.start+k*s.len)/path.length}
  }
  const start=path.flareStart??0;
  let width=mix(path.a[3],path.b[3],smooth((at-start)/(1-start)));
  if(path.phase!==undefined){
    const fade=smooth(min(at,1-at)/.17);
    const ripple=.19*noise(at*6,path.phase)+.075*noise(at*14,path.phase+23);
    width+=max(0,width-.012)*ripple*fade;
  }
  return [Math.sqrt(d)-width,path.grade(at)];
}

export function channel(t,profile){
  const paths=reaches(t,profile),lake=pond(t);
  const shore=lake&&t.revision>=18?lakeShore(t):null;
  const wall=valleyWall(t,noise);
  const ice=!t.zone&&['valley','cirque','tarn'].includes(t.summit)?glacier(t,noise):null;
  const ports=paths.flatMap(p=>[p.a,p.b]).filter(([x,y])=>x===0||x===1||y===0||y===1);
  return (u,v,base)=>{
    let distance=Infinity,z=0;
    const margin=min(u,1-u,v,1-v);
    // Delta, estuari i curs ordinari comparteixen la mateixa secció
    // al tall. L'eixamplament dels braços es fa dins de la peça.
    if(t.rim&&t.revision>=17&&margin===0){
      for(const [x,y,h,w] of ports){
        const vertical=x===0||x===1;
        if(vertical?u!==x:v!==y)continue;
        const d=abs(vertical?v-y:u-x)-w;
        if(d<=0)return [h,true];
        if(d>=.18)continue;
        const rim=h+min(.48,d*6);
        const bank=mix(h,max(rim,base),smooth(d/.18));
        const value=mix(bank,base,smooth((d-.09)/.09));
        return [max(sea,value),value<=sea];
      }
      return [base,base<=sea];
    }
    for(const path of paths){
      const [d,h]=closest(path,u,v);
      if(d<distance){distance=d;z=h}
    }
    // Mateixa secció i cota als dos costats, encara que el riu entri en diagonal.
    let bank=smooth(margin/.12);
    for(const [x,y,h,w] of ports){
      const cross=x===0||x===1?abs(v-y):abs(u-x);
      const along=x===0||x===1?abs(u-x):abs(v-y);
      if(along>=.12||cross>(t.revision>=5?.35:.27))continue;
      const m=smooth(along/.039);
      distance=mix(cross-w,distance,m);
      z=mix(h,z,m);
      bank=1;
    }
    if(ice)base=ice(u,v,base,distance,z);
    if(!paths.length&&!lake)return [base,base<=sea];
    if(lake){
      const [x,y,h,rx,ry]=lake;
      const d=shore?shore(u,v):(hypot((u-x)/rx,(v-y)/ry)-1+.21*noise(u*8+t.variant,v*8)+.11*noise(u*17,v*17))*ry;
      if(d<=0)return [h,true];
      if(!paths.length){
        const height=mix(h,base,smooth(d/.035));
        return [height,height<=sea];
      }
      if(d<distance){
        if(t.hydro){
          const influence=smooth(margin/.12);
          distance=mix(distance,d,influence);z=mix(z,h,influence);
        }else{distance=d;z=h}
      }
    }
    if(t.revision>=5&&t.hydro.forms.includes('delta')){
      // Marc local orientat de la vora d'entrada fins al mar. Els braços
      // comparteixen el mateix perfil longitudinal fins a la cota marina.
      const [x,y,h,w]=ports[0],vertical=y===0||y===1;
      const s=vertical?abs(v-y):abs(u-x),l=vertical?u:v,at=vertical?x:y;
      const lateral=l-mix(at,.5,smooth(s/.43));
      const fan=smooth((s-.12)/.33);
      if(s>=.62)return [base,base<=sea];
      // Després del port recte podem corbar la llera i formar una barra
      // de sorra en un dels marges, sense modificar cap altre costat.
      const phase=t.seed%173+t.variant*37+11*t.c+71*t.r;
      const free=t.revision>=48?smooth(s/.17)*smooth((.62-s)/.16)*smooth(margin/.1):0;
      const bend=free*noise(phase,12),spread=free*noise(phase,25);
      z=mix(h,sea,smooth(s/.27));
      if(t.kind==='delta'){
        const arm=(.21+.068*spread)*fan,half=mix(w,.024,smooth(s/.24));
        const sway=.04*noise(s*13,t.variant)*fan+.048*bend;
        distance=min(abs(lateral+sway),abs(lateral-arm-sway),abs(lateral+arm*.91-sway))-half;
      }else{
        const flare=t.kind==='estuari'?.16:.055;
        const drift=profile ? .09*noise(s*5,t.variant)*fan+.129*bend*Math.sin(6*s) : 0;
        distance=abs(lateral+drift)-w-flare*(1+.55*spread)*smooth(s/.44);
      }
      if(distance<=0)return [z,true];
      if(free&&s>.12&&abs(lateral)<.41){
        const bankSide=noise(phase,4)>0?1:-1;
        const along=(s-.27-.055*spread)/.205;
        const across=(lateral*bankSide-.15-.068*Math.sin(8*s+phase))/.105;
        const spit=1-Math.hypot(along,across)+.16*noise(l*17+phase,13*s);
        if(spit>0)base=max(base,sea+free*smooth(spit/.64)*.81);
      }
      const width=mix(.18,.062,smooth(s/.11));
      const rim=z+min(.48,distance*6);
      const ground=mix(z,max(rim,base),smooth(distance/width));
      const value=mix(ground,base,smooth((distance-width/2)/(width/2)));
      const bankHeight=mix(value,base,smooth((s-.51)/.11));
      const shore=base<=sea?mix(bankHeight,sea,smooth(s/.11)):bankHeight;
      return [shore,shore<=sea];
    }
    if(t.hydro&&margin===0&&bank===0)return [max(base,sea),base<=sea];
    if(distance<=0)return [z,true];
    if(!t.basin){
      const value=mix(base,mix(z,base,smooth(distance/.077)),bank);
      return Math.fround(value)<=Math.fround(sea)?[sea,true]:[value,false];
    }
    if(t.kind==='desembocadura'&&base<=sea)return [sea,true];
    const span=profile?mix(.18,profile.valley*(1+.26*noise((u+t.c)*6,(v+t.r)*6)),smooth(margin/.17)):.18;
    const rim=z+min(.48,distance*6);
    const alpine=t.revision>=32&&t.rim&&(t.summit==='peak'||t.summit==='ridge');
    const slope=t.zone?.kind==='gorge'?mix(.18,.096+.025*noise((u+t.c)*5,(v+t.r)*5),smooth(margin/.21)):
      alpine?mix(span,max(span,.24),smooth(margin/.17)):span;
    const ground=mix(z,max(rim,base),smooth(distance/slope));
    const value=mix(base,mix(ground,base,smooth((distance-slope/2)/(slope/2))),bank);
    const height=wall?wall(u,v,value,distance,z):value;
    return height<=sea?[sea,true]:[height,false];
  };
}

// Una sola superfície travessa tota la conca. Les variants locals s'esvaeixen
// a la vora, però el pendent, les carenes i els detalls de fons la travessen.
export function basinSampler(tile){
  const flow=feature(tile)?channel(tile):null;
  return (u,v)=>{
    const x=tile.c+u,y=tile.r+v;
    const h=rock(x,y),low=smooth((x-2.6)/2.4);
    const offset=noise(x*1.6+7,y*1.6)*.17+noise(x*5,y*5)*.043;
    const ridge=1-abs(noise(x*2.7+.3*h,y*2.7));
    const basin=23-3.63*x+2.6*abs(y-2.25);
    const plains=9.9-.83*x+.34*abs(y-2.5);
    const local=smooth(16*u*(1-u)*v*(1-v))*noise(u*4+tile.variant,v*4);
    let z=mix(basin+3.1*h+3.8*ridge+1.5*local,plains+.43*h+.24*local,low)
        -smooth((x-5.22-offset)/.48)*4;
    if(tile.hydro&&x<5.35){
      let sum=0,weight=0;
      for(const [a,b,height] of tile.hydro.anchors){
        const w=max(0,1-((x-a)**2+(y-b)**2)/2.25)**3;
        sum+=w*height;weight+=w;
      }
      if(weight){
        const bed=sum/weight;
        const relief=mix(.65,3.8,smooth((bed-5)/14));
        const target=bed+relief*(1+.48*h+.38*ridge+.25*local);
        z=mix(z,target,smooth(weight*2.7)*smooth((5.35-x)/.6));
      }
    }
    return flow?flow(u,v,z):[max(sea,z),z<=sea];
  };
}
