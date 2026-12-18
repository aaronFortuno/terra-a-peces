import * as legacy from './land.js';
import {example,solve} from './hydrology.js';
import {landscapeSampler} from './landscape.js';
import {basinRows,basinSampler,channel,waterNames,waterChoices,rock} from './water.js';
const {sea,codeAt}=legacy;
const {sin,cos,hypot,PI,abs}=Math;
export const lake=15.5;
export const levels=['Mar','Plana','Muntanya','Alta muntanya','Estany de muntanya'];
export const heights=[sea,6.35,14,23,lake];
export const names={...legacy.kinds,...waterNames,cim:'Cim',coll:'Coll de muntanya',glacial:'Vall glacial',estany:'Estany de muntanya',riu:'Riu',meandre:'Meandre'};
export const profiles={natural:'Natural',terra:'Més terra',mar:'Més mar',escarpat:'Penya-segat',vall:'Vall en U',coll:'Coll',riu:'Riu'};
export const directions=['Nord','Est','Sud','Oest'];
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const mix=(a,b,t)=>a+(b-a)*t;
const blend=(q,x,y)=>mix(mix(q[0],q[1],x),mix(q[3],q[2],x),y);
const mountain=a=>a==='2'||a==='3';
export function keys(c,r){
  return ['h'+c+','+r,'v'+(c+1)+','+r,'h'+c+','+(r+1),'v'+c+','+r];
}
export function available(code,d){
  const a=code[d],b=code[(d+1)%4];
  const list=['natural'];
  if(a===b&&a==='1')list.push('riu');
  if(mountain(a)&&mountain(b))list.push('vall','coll');
  if((a==='0')!==(b==='0')&&a!=='4'&&b!=='4')list.push('terra','mar','escarpat');
  return list;
}
export function choices(code,edges,tile){
  if(tile?.revision===5)return tile.hydro.forms.length?tile.hydro.forms:[tile.kind];
  if(!edges)return legacy.options(code);
  if(tile?.basin)return waterChoices(tile)??[legacy.family(code.replaceAll('3','2'))];
  if(code.includes('4'))return ['estany'];
  if(tile?.revision===3&&['riu,natural,riu,natural','natural,riu,natural,riu'].includes(edges.join()))return ['riu','meandre','llacada'];
  if(edges.includes('riu'))return ['riu','meandre'];
  if(edges.includes('vall'))return ['glacial'];
  if(code.includes('2')||code.includes('3')){
    if(code.includes('0'))return ['penya-segat','costa'];
    return code.includes('3')?['cim','serralada','coll']:['serralada','cim','coll'];
  }
  return legacy.options(code);
}
// Les dues còpies d'una aresta es deriven de la mateixa entrada del tauler.
export function refresh(data){
  const changed=[];
  data.tiles.forEach((t,i)=>{
    const code=codeAt(data.grid,t.c,t.r);
    if(data.version>=3){
      t.revision=data.version;
      if(data.preset==='basin')t.basin=true;
    }
    const edges=data.version>=2?keys(t.c,t.r).map((key,d)=>{
      if(!available(code,d).includes(data.edges[key]))delete data.edges[key];
      return data.edges[key]??'natural';
    }):undefined;
    if(t.code===code&&String(t.edges)===String(edges))return;
    t.code=code;
    if(edges)t.edges=edges;
    if(data.version===4)return;
    const list=choices(code,edges,t);
    if(!list.includes(t.kind))t.kind=list[0];
    changed.push(i);
  });
  if(data.version===4){solve(data);return data.tiles.map((_,i)=>i)}
  return changed;
}
export function newBoard(preset='demo',seed=1,version=preset==='basin'?4:3){
  const large=preset==='island'||preset==='random';
  let state=seed;
  const roll=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  let rows=large?legacy.island:legacy.demo;
  const edges={};
  if(preset==='basin')rows=basinRows;
  if(preset==='alpine'){
    rows=['33333','34332','23232'];
    edges['h2,0']=edges['h2,1']=edges['h2,2']='vall';
  }
  if(preset==='river'){
    rows=['11111','11111','11223'];
    for(let i=0;i<=4;i++)edges['v'+i+',0']='riu';
  }
  if(preset==='island')rows=rows.map((row,i)=>i===4?'001232110':row);
  if(preset==='random'){
    const a=roll()*PI*2,b=roll()*PI*2;
    rows=Array.from({length:9},(_,r)=>Array.from({length:9},(_,c)=>{
      const x=c-4,y=r-4,theta=Math.atan2(y,x);
      const d=hypot(x,y)+.52*sin(3*theta+a)+.43*cos(5*theta+b)+roll()*.8;
      if(!c||!r||c===8||r===8||d>3.64)return '0';
      if(d<1.6)return '3';
      return d<2.4?'2':'1';
    }).join(''));
    if(roll()<.5)rows[4]=rows[4].slice(0,4)+'4'+rows[4].slice(5);
  }
  const grid=rows.map(s=>s.split('')),nx=grid[0].length-1,ny=grid.length-1,tiles=[];
  const data={version,preset,seed,grid,nx,ny,tiles,edges};
  if(version===4)data.routes=example();
  if(preset==='random'){
    // Tria un sol perfil per costat i conserva'l per a totes dues peces.
    for(let r=0;r<=ny;r++)for(let c=0;c<=nx;c++){
      for(const [key,b] of [['h',grid[r][c+1]],['v',grid[r+1]?.[c]]]){
        if(!b)continue;
        const code=grid[r][c]+b;
        const list=available(code,0);
        if(list.includes('terra')&&roll()<.52)edges[key+c+','+r]=list[1+Math.floor(roll()*3)];
        if(list.includes('coll')&&roll()<.32)edges[key+c+','+r]=roll()<.5?'coll':'vall';
      }
    }
  }
  for(let r=0;r<ny;r++)for(let c=0;c<nx;c++){
    const variant=preset==='random'?1+Math.floor(roll()*15):1+(r*7+c*3)%15;
    tiles.push({c,r,variant});
  }
  if(version===4){
    for(const [i,kind] of [[1,'cascada'],[7,'estanyol'],[8,'embassament'],[15,'llacada'],[16,'meandre'],[18,'estanyol']])tiles[i].kind=kind;
  }
  refresh(data);
  const demo=legacy.board();
  for(const [i,t] of tiles.entries()){
    if(preset==='demo')t.kind=demo.tiles[i].kind;
    if(preset==='river'&&t.r===0)t.kind=i===0?'riu':'meandre';
    if(version===3&&preset==='river'&&i===2)t.kind='llacada';
    if(large){
      const list=choices(t.code,t.edges);
      if(list.includes('badia'))t.kind=list[Math.floor(roll()*list.length)];
      if(t.code==='0000'&&((!t.r&&t.c===6)||(preset==='random'&&roll()<.05)))t.kind='arxipelag';
    }
  }
  return data;
}

// Altura virtual negativa respecte al mar per poder desplaçar la costa.
const z0=a=>a==='0'?sea-1.95:heights[a];
function edge(a,b,mode,t,modern){
  if(a>b)return edge(b,a,mode,1-t,modern);
  const f=4*t*(1-t),mid=abs(2*t-1);
  if(mode==='escarpat')return mix(z0(a),z0(b),smooth((t-.44)/.13));
  if(mode==='mar'||mode==='terra'){
    const crossing=mode==='mar'?.7:.3;
    return t<crossing?mix(z0(a),sea,smooth(t/crossing)):mix(sea,z0(b),smooth((t-crossing)/(1-crossing)));
  }
  const line=mix(z0(a),z0(b),smooth(t));
  if(mode==='vall')return mix(10.2,line,smooth((mid-.19)/.81));
  if(mode==='coll')return mix(12,line,smooth(mid));
  const ridge=mountain(a)&&mountain(b);
  if(modern){
    // La signatura depèn dels extrems, mai de la posició dins del tauler.
    const s=a===b?Math.min(t,1-t):t;
    const rough=rock(+a+3.1*s,+b+.91*s);
    return line+smooth(f)*(ridge?2.45:.37)*rough;
  }
  return line+f*(ridge?(-2.2+1.1*cos(4*PI*t)+.32*cos(10*PI*t)):
    a==='0'&&b==='0'?0:.27*cos(4*PI*t)+.12*cos(10*PI*t));
}
export function sampleFor(tile){
  if(tile.revision===5)return landscapeSampler(tile);
  if(tile.basin)return basinSampler(tile);
  if(!tile.edges){
    const sample=legacy.sampler(tile);
    return (u,v)=>{const z=sample(u,v);return [z,z===sea]};
  }
  const {code,kind,variant,edges}=tile;
  if(kind==='mar')return ()=>[sea,true];
  const corners=[...code],alt=corners.map(z0),wet=corners.map(a=>+(a==='4'));
  const p=variant*2.39996323;
  const hash=k=>.5+.5*sin(p*1.7+k*34.7);
  const coast=code.includes('0'),high=code.includes('3');
  const shore=corners.findIndex((a,i)=>a!=='0'&&corners[(i+1)%4]!=='0');
  const river=edges.map(e=>e==='riu'),valley=edges.map(e=>e==='vall');
  const modern=tile.revision===3;
  const flow=modern&&!code.includes('4')&&river.filter(Boolean).length===2?channel(tile):null;
  const weight=corners.map(a=>a==='0'?0:mountain(a)?2.4:.43);
  const amplitude=(kind==='meandre'?.18+.13*hash(6):.04+.055*hash(1))*(variant%2?1:-1);
  const twist=hash(7)-.5;
  const lobes=kind==='illa'?[[.5,.5,.26+.12*hash(2),.24+.14*hash(3)]]:[
    [.28+.048*sin(p),.34+.055*cos(p),.1+.095*hash(1),.115+.09*hash(0)],
    [.69+.042*cos(p),.575+.05*sin(p),.13+.055*hash(3),.115+.03*hash(4)],
    [.38+.028*cos(p),.78+.03*sin(p),.05+.045*hash(5),.05+.027*hash(6)]
  ];
  return (u,v)=>{
    const x=smooth(u),y=smooth(v),f=16*u*(1-u)*v*(1-v);
    const w=modern?smooth(f*2.15):smooth(f*1.55);
    const noise=.49*sin(11*u+5*v+p)*cos(9*v-3*u-p)+.26*sin(20*u-18*v+2*p)+.16*cos(37*u+23*v-p)+.09*sin(63*u-42*v+3*p);
    if(kind==='arxipelag'||kind==='illa'){
      let d=0;
      for(const [a,b,rx,ry] of lobes)d=Math.max(d,1-hypot((u-a)/rx,(v-b)/ry)+.37*noise);
      return [sea+smooth(d)*w*(3+noise),!d||!w];
    }
    const [a,b,c,d]=corners;
    let z=mix(edge(a,b,edges[0],u,modern),edge(d,c,edges[2],u,modern),y)
         +mix(edge(a,d,edges[3],v,modern),edge(b,c,edges[1],v,modern),x)-blend(alt,x,y);
    if(modern){
      const fade=smooth(2*f);
      const rough=rock(tile.c+u,tile.r+v);
      z+=fade*blend(weight,x,y)*rough;
    }
    const h=blend(wet,x,y);
    if(coast){
      z+=w*(1.12*noise+.54*sin(6*u+p)+.37*cos(8*v-p));
      if(kind==='badia'||kind==='platja'||kind==='costa'){
        const t=[u,v,1-u,1-v][shore]??u;
        const axis=t-.5-.14*sin(p)-.08*noise;
        if(kind==='badia'){
          const depth=(variant-1)/14;
          z+=w*(1.65-3.6*depth-(2.05+depth*4.8)*Math.exp(-axis*axis/(.018+.12*depth)));
        }else{
          z+=w*(hash(5)-.5)*3.1;
          if(kind==='platja')z=mix(z,sea+(z-sea)*.36,w);
        }
      }
      if(kind==='cap')z+=w*(.95+2.9*hash(6));
      if(kind==='cala')z-=w*(.8+2.6*hash(3));
      if(kind==='estret')z-=w*(.55+1.6*hash(3));
    }
    const ridge=1-abs(sin((u*1.28-v*.86)*PI+p+.92*noise));
    if(kind==='cim'||kind==='serralada'||kind==='coll'||kind==='penya-segat'||kind==='estany'){
      const summit=hypot(u-.5-.14*cos(p),v-.5-.14*sin(p));
      const peak=kind==='cim'?10*Math.max(0,1-summit*2):kind==='coll'?-5*f:4.7*ridge;
      if(kind==='penya-segat')z=mix(z,sea-1.6+smooth((z-sea-.5)/1.9)*(high?19:11),w);
      z+=w*(high?1:.8)*(peak+2.3*ridge+2.6*noise)*smooth((z-sea)/2);
    }else if(!coast)z+=w*(.55+noise);
    if(flow)return flow(u,v,z);
    if(valley.some(Boolean)||river.some(Boolean)){
      const down=[v,1-u,1-v,u],across=[u,v,u,v];
      for(const [ports,isRiver] of [[valley,false],[river,true]]){
        let distance=2;
        for(let i=0;i<4;i++)if(ports[i]){
          // Cada braç acaba al centre. Els trams oposats comparteixen la tangent.
          const s=Math.min(.5,down[i]);
          const bend=amplitude*sin(2*PI*s)*(sin(PI*s)**2+twist*sin(2*PI*s)**2*.55);
          const offset=across[i]-.5+(i<2?1:-1)*bend;
          distance=Math.min(distance,hypot(offset,Math.max(0,down[i]-.5)));
        }
        if(isRiver&&distance<.115){
          const bed=5.45;
          if(distance<=.038)return [bed,true];
          z=mix(bed,z,smooth((distance-.038)/.077));
        }
        if(!isRiver&&distance<.52){
          const wall=smooth((distance-.09)/.36);
          z=mix(z,10.2+wall*(z-10.2+3.4*ridge+2*noise),w);
        }
      }
    }
    if(h>0){
      const basin=h+w*.095*noise+(modern?w*.085*rock(tile.c+u,tile.r+v):0);
      if(basin>=.61)return [lake,true];
      z=mix(z,lake+(.61-basin)*8,smooth((basin-.31)/.3));
    }
    // Mateixa precisió que l'STL als punts exactes de contacte amb el mar.
    if(Math.fround(z)<=Math.fround(sea))return [sea,true];
    return [z,false];
  };
}
