// Detalls del paisatge. Es calculen després de les vies i dels nuclis,
// només a l'interior de la peça. Les coordenades són mostres de la malla.
function randomFor(t,salt){
  let seed=t.seed^Math.imul(t.c+1,17431)^Math.imul(t.r+1,75853)^Math.imul(t.variant,13577)^salt;
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
const mix=(a,b,q)=>a+q*(b-a);
const clamp=x=>Math.max(0,Math.min(1,x));

// Retalla els angles sense desplaçar els extrems ni canviar el sentit
// del pendent. Cada punt guarda també la cota de la làmina d'aigua.
function curve(points){
  for(let pass=0;pass<2;pass++){
    const next=[points[0]];
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      for(const q of [.25,.75])next.push(a.map((x,j)=>mix(x,b[j],q)));
    }
    next.push(points.at(-1));points=next;
  }
  return points;
}
function trace(points){
  const segments=points.slice(1).map(([X,Y,Z],i)=>{
    const [x,y,z]=points[i],dx=X-x,dy=Y-y;
    return {x,y,z,dx,dy,dz:Z-z,len:dx*dx+dy*dy||1};
  });
  return (u,v)=>{
    let best=Infinity,level=0,f=0,ax=0,ay=0;
    for(let i=0;i<segments.length;i++){
      const {x,y,z,dx,dy,dz,len}=segments[i];
      const q=clamp(((u-x)*dx+(v-y)*dy)/len);
      const d=(u-x-q*dx)**2+(v-y-q*dy)**2;
      if(d<best){best=d;level=z+q*dz;f=(i+q)/segments.length;ax=u-x-q*dx;ay=v-y-q*dy}
    }
    return [Math.sqrt(best),level,f,ax,ay];
  };
}
export function localFeatures(t,n,z,wet,mask,verge,at,source,primary){
  const side=t.side??50,pitch=side/n,stride=n+1,settings=t.details;
  const extra=(side/50)**2-1;
  const natural=t.revision>=38,local=t.scale==='local';
  const factor=!natural||local?1:t.scale==='regional'?.85:.72;
  const key=(x,y)=>Math.round(y)*stride+Math.round(x);
  const inside=(x,y,r)=>Math.min(x,y,n-x,n-y)>r;
  const occupied=(x,y,r,water=true)=>{
    for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
      const k=key(x+i,y+j);
      if(mask[k]||water&&wet[k])return true;
    }
    return false;
  };
  const features={sample:source};
  // Busca una línia de drenatge remuntant des del marge. Descartem
  // contraforts massa abruptes, travessies de camins i terrenys plans.
  function tributary(second=false){
    const roll=randomFor(t,second?23857:23501);
    const chance=natural?(second ? .33+extra*.45 : .88):(second?extra:.72);
    if(!t.hydro.segments.length||roll()>chance)return;
    const mouths=[];
    for(let y=7;y<n-6;y++)for(let x=7;x<n-6;x++){
      const k=key(x,y);
      if(!wet[k]||z[k]<4.7||occupied(x,y,3,false))continue;
      if(second&&features.stream?.some(([u,v])=>Math.hypot(u-x,v-y)<14))continue;
      for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]])
        if(!wet[key(x+dx,y+dy)])mouths.push([x,y,Math.atan2(dy,dx)]);
    }
    let best=0,line;
    for(let attempt=0;attempt<Math.min(natural?96:64,mouths.length);attempt++){
      let [x,y,heading]=mouths[Math.floor(roll()*mouths.length)];
      const root=z[key(x,y)],points=[[x,y,root]],aim=heading;
      const length=natural?5+Math.floor(roll()*n/10):6+Math.floor(roll()*6);
      for(let j=1;j<=length;j++){
        let chosen,cost=Infinity;
        for(let l=-3;l<=3;l++){
          const a=heading+.28*l+(roll()-.5)*.24;
          const u=x+3*Math.cos(a),v=y+3*Math.sin(a);
          if(Math.cos(a-aim)<.2||!inside(u,v,4)||occupied(u,v,2))continue;
          const h=z[key(u,v)],delta=h-points.at(-1)[2];
          if(delta<-.09||delta>1.3)continue;
          const score=.2*Math.abs(l)+Math.abs(delta-.32)+roll()*.45;
          if(score<cost){cost=score;chosen=[u,v,Math.max(h-.06,points.at(-1)[2]+.025),a]}
        }
        if(!chosen)break;
        [x,y,,heading]=chosen;
        points.push(chosen.slice(0,3));
      }
      const rise=points.at(-1)[2]-root;
      if(points.length<(natural?5:6)||rise<(natural ? .18 : .5))continue;
      const score=points.length+Math.min(rise,3);
      if(score>best){best=score;line=points}
    }
    if(!line)return;
    const channel=curve(line),nearest=trace(channel);
    const offset=(u,v)=>{
      const [d,h,f]=nearest(u,v);
      return [d*pitch-Math.max(.45,factor*mix(.64,.46,f)),h];
    };
    const cells=[];
    for(let j=2;j<n-1;j++)for(let i=2;i<n-1;i++){
      const k=key(i,j);
      if(wet[k]||mask[k])continue;
      const [d,h]=offset(i,j);
      if(d<=0){
        if(Math.abs(z[k]-h)>1.65)return;
        cells.push([k,h]);
      }
    }
    if(!cells.length)return;
    // Un traç prim pot quedar connectat només per una diagonal o crear
    // un clot en discretitzar-lo. Cada mostra ha de desguassar per una
    // aresta fins a la boca original, també a la resolució d'impressió.
    const pending=new Map(cells),mouth=key(...line[0]),queue=[[mouth,z[mouth]]];
    for(const [k,current] of queue){
      for(const p of [k-1,k+1,k-stride,k+stride]){
        if(!pending.has(p)||pending.get(p)<current)continue;
        queue.push([p,pending.get(p)]);pending.delete(p);
      }
    }
    if(pending.size)return;
    for(const [k,h] of cells){wet[k]=1;z[k]=h}
    if(features.stream)features.secondStream=channel;
    else features.stream=channel;
    const previous=features.sample;
    features.sample=(u,v)=>{
      const original=previous(u,v);
      if(original[1])return original;
      const [d,h]=offset(u*n,v*n);
      return d<=0?[h,true]:original;
    };
  }
  function farm(second=false){
    const roll=randomFor(t,second?94217:94187);
    if(t.town||roll()>(second?extra*.62:.45))return;
    let site,score=Infinity;
    for(let j=0;j<90;j++){
      const x=Math.round(n*(.14+.72*roll())),y=Math.round(n*(.14+.72*roll()));
      if(second&&features.farm&&Math.hypot(features.farm[0]-x,features.farm[1]-y)<20)continue;
      if(occupied(x,y,5)||z[key(x,y)]<5.55||z[key(x,y)]>13.5)continue;
      let lo=Infinity,hi=-Infinity;
      for(let b=y-2;b<=y+2;b++)for(let a=x-3;a<=x+3;a++){
        lo=Math.min(lo,z[key(a,b)]);hi=Math.max(hi,z[key(a,b)]);
      }
      const cost=hi-lo+.22*roll();
      if(cost<score&&hi-lo<.82){site=[x,y,hi];score=cost}
    }
    if(!site)return;
    const [x,y,base]=site;
    for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){
      const k=key(x+i,y+j);
      z[k]=base+1.15+(j===0 ? .62 : 0);mask[k]=2;
    }
    if(features.farm)features.secondFarm=[x,y];
    else features.farm=[x,y];
  }
  // Cerca en amplada des de la façana. Deixem lliures la franja exterior,
  // les ribes i les cases. Cap veí ha de continuar aquest sender.
  function access([x,y]){
    const queue=[],from=new Map();
    const dry=k=>!wet[k]&&![1,-1,stride,-stride].some(d=>wet[k+d]);
    for(let i=-2;i<=2;i++)for(const d of [-1,1]){
      const k=key(x+i,y+2*d);
      if(!mask[k]&&dry(k)){queue.push(k);from.set(k,key(x+i,y+d))}
    }
    for(const k of queue){
      if(primary[k]){
        const path=[];
        for(let p=k;p!==undefined;p=from.get(p))path.push([p%stride,Math.floor(p/stride),0]);
        return path;
      }
      for(const d of [1,-1,stride,-stride,stride+1,stride-1,-stride-1,1-stride]){
        const p=k+d;
        if(from.has(p)||!inside(p%stride,Math.floor(p/stride),4)||mask[p]===2||!dry(p)||
           Math.abs(z[p]-z[k])>.82)continue;
        from.set(p,k);queue.push(p);
      }
    }
  }
  function trail(second=false){
    const roll=randomFor(t,second?717251:717231);
    const link=!second&&primary&&features.farm;
    const chance=natural&&primary?(second ? .28+extra*.4 : .86):(features.farm ? .68 : .34);
    if(roll()>chance&&!link)return;
    // Un sender curt segueix el vessant. Pot sortir d'una masia o
    // d'una via existent i acaba dins la mateixa peça.
    const roads=[];
    for(let y=6;y<n-5;y++)for(let x=6;x<n-5;x++)
      if((primary??mask)[key(x,y)]===1&&!wet[key(x,y)])roads.push([x,y]);
    if(primary&&!roads.length)return;
    for(let attempt=0;attempt<(link?1:30);attempt++){
      const [x,y]=(!second?features.farm:null)??roads[Math.floor(roll()*roads.length)]??
        [Math.round(n*(.2+.6*roll())),Math.round(n*(.2+.6*roll()))];
      if(second&&features.path.some(([u,v])=>Math.hypot(u-x,v-y)<12))continue;
      const a=roll()*Math.PI*2,length=16+roll()*22;
      const points=link?access(features.farm):[[x,y,0]];
      if(!points)return;
      for(let j=1;!link&&j<=10;j++){
        const angle=a+.56*Math.sin(.85*j+attempt)+.18*(roll()-.5);
        const [px,py]=points.at(-1),u=px+length*Math.cos(angle)/10,v=py+length*Math.sin(angle)/10;
        if(!inside(u,v,4)||z[key(u,v)]>15||z[key(u,v)]<5.3||
           (j>=3&&occupied(u,v,2))||wet[key(u,v)]||
           (j>2&&Math.abs(z[key(u,v)]-z[key(px,py)])>.7))break;
        points.push([u,v,0]);
      }
      if(!link&&points.length<(natural&&primary?6:8))continue;
      const path=curve(points),nearest=trace(path),cells=[];
      let safe=true;
      for(let j=2;j<n-1;j++)for(let i=2;i<n-1;i++){
        const k=key(i,j),[d,,,ax,ay]=nearest(i,j),dist=d*pitch-.46*factor;
        if(dist>1)continue;
        if(wet[k]&&(!link||dist<=.32))safe=false;
        if(!mask[k])cells.push([k,dist,ax,ay]);
      }
      if(!safe||primary&&!cells.some(([,d])=>d<=0))continue;
      for(const [k,d,ax,ay] of cells){
        const p=at(k);
        if(d<=0){mask[k]=1;z[k]+=.1}
        if(d<verge.distance[p]){
          verge.distance[p]=d;verge.height[p]=z[k]+(d>0 ? .1 : 0);
          verge.dx[p]=ax*pitch;verge.dy[p]=ay*pitch;
        }
      }
      if(second)features.secondPath=path;else features.path=path;
      return;
    }
  }
  if(settings.streams){tributary();if(extra)tributary(true)}
  const dry=t.revision>=40&&t.hydro.sand;
  if(local&&settings.farms&&!dry){farm();if(extra)farm(true)}
  if(settings.paths&&((local&&!dry)||primary)){
    trail();
    if(natural&&primary&&features.path)trail(true);
  }
  return features;
}
