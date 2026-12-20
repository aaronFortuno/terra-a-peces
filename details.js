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
  function farm(second=false,bonus=false){
    const roll=randomFor(t,bonus?30103:second?94217:94187);
    if(t.town||roll()>(bonus?.69:second?extra*.62:.45))return;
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
    if(plan)plan.farms.push({x,y,rx:2,bonus});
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
  // El ramal neix en una via real i serpenteja fins a una clariana. No
  // necessita cap sortida nova a la vora, ni tan sols si es gira la peça.
  function hamlet(second,bonus=false){
    const roll=randomFor(t,bonus?71813:second?39823:9377);
    const continental=t.scale==='continental';
    const chance=local?.84:continental?.34:.69;
    if(roll()>(bonus?1:second?.22+extra*.4:chance+extra*.18))return;
    const roots=[];
    for(let y=7;y<n-6;y++)for(let x=7;x<n-6;x++){
      const k=key(x,y);
      if(primary[k]&&mask[k]===1&&z[k]<14.5&&
        (!second||!features.path.some(([a,b])=>Math.hypot(a-x,b-y)<13)))roots.push([x,y]);
    }
    if(!roots.length)return;
    const rx=local?2:1,ry=1;
    function site(x,y){
      if(!inside(x,y,7)||occupied(x,y,rx+2))return;
      let hi=-Infinity,lo=Infinity;
      for(let j=y-ry-1;j<=y+ry+1;j++)for(let i=x-rx-1;i<=x+rx+1;i++){
        const h=z[key(i,j)];hi=Math.max(hi,h);lo=Math.min(lo,h);
      }
      if(lo>5.3&&hi<14.5&&hi-lo<.92)return [x,y,hi,hi-lo];
    }
    let best,cost=Infinity;
    for(let i=0;i<64;i++){
      const [x,y]=roots[Math.floor(roll()*roots.length)],angle=roll()*Math.PI*2;
      const dx=Math.cos(angle),dy=Math.sin(angle),length=(.19+.23*roll())*n;
      const plot=site(Math.round(x+dx*length),Math.round(y+dy*length));
      if(!plot)continue;
      const [u,v,h,slope]=plot,bend=(roll()-.5)*length*.54;
      const points=[[x,y,0]];
      for(const q of [.32,.66]){
        const offset=bend*(q===.32?1:.5)+length*.17*(roll()-.5);
        points.push([mix(x,u,q)-dy*offset,mix(y,v,q)+dx*offset,0]);
      }
      points.push([u,v,0]);
      const path=curve(points);
      let valid=true,rough=0,previous=z[key(x,y)],dry=0;
      for(const [a,b] of path){
        const k=key(a,b),step=Math.abs(z[k]-previous);
        if(!inside(a,b,5)||wet[k]||mask[k]===2||step>.85||
          dry>2&&occupied(a,b,1)){valid=false;break}
        if(!mask[k])dry++;
        rough+=step;previous=z[k];
      }
      const score=slope+rough*.25+Math.abs(h-z[key(x,y)])*.4+roll()*.65;
      if(valid&&score<cost){best={path,plot};cost=score}
    }
    if(!best)return;
    const {path,plot}=best,nearest=trace(path),cells=[];
    const radius=local?.56:continental?.45:.49;
    const xs=path.map(p=>p[0]),ys=path.map(p=>p[1]);
    for(let j=Math.floor(Math.min(...ys))-3;j<=Math.ceil(Math.max(...ys))+3;j++)
      for(let i=Math.floor(Math.min(...xs))-3;i<=Math.ceil(Math.max(...xs))+3;i++){
        const k=key(i,j),[r,,,ax,ay]=nearest(i,j),d=r*pitch-radius;
        if(d>1)continue;
        if(wet[k]||mask[k]===2)return;
        if(!mask[k])cells.push([k,d,ax,ay]);
      }
    if(plan||settings.paths){
      lay(cells,path,bonus);
      if(second)features.secondPath=path;else features.path=path;
    }
    if(!plan&&(!settings.farms||t.noHamlets))return;
    const houses=[plot],count=continental?1:roll()<.48?1:2+Math.floor(roll()*3);
    for(let i=0;i<36&&houses.length<count;i++){
      const [a,b]=path[Math.floor((.53+.42*roll())*path.length)];
      const angle=roll()*Math.PI*2,dist=rx+2+roll()*3;
      const x=Math.round(a+dist*Math.cos(angle)),y=Math.round(b+dist*Math.sin(angle));
      if(houses.some(([u,v])=>Math.abs(x-u)<2*rx+3&&Math.abs(y-v)<2*ry+3))continue;
      const p=site(x,y);
      if(p)houses.push(p);
    }
    for(const [x,y,base] of houses){
      const height=(local?1.12:continental?.65:.84)+roll()*.28;
      for(let i=-rx;i<=rx;i++)for(let j=-ry;j<=ry;j++){
        const k=key(x+i,y+j);
        z[k]=base+height+(local&&!j?.58:0);mask[k]=2;
      }
      (features.homes??=[]).push([x,y]);
    }
    if(plan)plan.groups.push({houses,rx,bonus,path});
  }
  function lay(cells,path,bonus){
    if(plan){
      plan.lanes.push({cells,path,bonus});
      for(const [k,d] of cells)if(d<=0){mask[k]=1;z[k]+=.1}
      return;
    }
    for(const [k,d,ax,ay] of cells){
      const p=at(k);
      if(d<=0){mask[k]=1;z[k]+=.1}
      if(d<verge.distance[p]){
        verge.distance[p]=d;verge.height[p]=z[k]+(d>0 ? .1 : 0);
        verge.dx[p]=ax*pitch;verge.dy[p]=ay*pitch;
      }
    }
  }
  function trail(second=false,bonus=false){
    const roll=randomFor(t,bonus?95143:second?717251:717231);
    const link=!second&&primary&&features.farm;
    const chance=t.revision>=43&&primary?(second ? .63+extra*.35 : .96):
      natural&&primary?(second ? .28+extra*.4 : .86):(features.farm ? .68 : .34);
    if(roll()>chance&&!link&&!bonus)return;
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
      lay(cells,path,bonus);
      if(second)features.secondPath=path;else features.path=path;
      return;
    }
  }
  // Enllacem els accessos dels dos veïnats, abans de les façanes. La
  // carretera principal, les cases i les ribes no es poden travessar.
  function connectGroups(bonusOnly){
    const groups=plan.groups;
    for(let i=1;i<groups.length;i++){
      const {path,bonus}=groups[i];
      if(bonus!==bonusOnly)continue;
      let best;
      for(const other of groups.slice(0,i)){
        for(const q of [.84,.72,.61]){
          const access=p=>p[Math.round(q*(p.length-1))];
          const [x,y]=access(path),[u,v]=access(other.path);
          const length=Math.hypot(u-x,v-y);
          if(length<9||length>.6*n)continue;
          for(const bend of [.09,-.09,.21,-.21,0]){
            const points=[[x,y,0]];
            for(const f of [.26,.54,.78]){
              const a=bend*Math.sin(f*Math.PI);
              points.push([mix(x,u,f)-a*(v-y),mix(y,v,f)+a*(u-x),0]);
            }
            points.push([u,v,0]);
            const line=curve(points),nearest=trace(line),cells=[];
            const radius=local?.56:t.scale==='continental'?.45:.49;
            let prev=z[key(x,y)],cost=length*(1+Math.abs(bend)),ok=true;
            for(let j=1;j<line.length&&ok;j++){
              const [a,b]=line[j-1],[c,d]=line[j],steps=Math.ceil(Math.hypot(c-a,d-b)*2);
              for(let s=1;s<=steps;s++){
                const h=mix(a,c,s/steps),k=mix(b,d,s/steps),p=key(h,k);
                const diff=Math.abs(z[p]-prev);
                if(!inside(h,k,5)||wet[p]||primary[p]||mask[p]===2||diff>.65){ok=false;break}
                prev=z[p];cost+=diff*2;
              }
            }
            if(!ok||best&&cost>=best.cost)continue;
            const xs=line.map(p=>p[0]),ys=line.map(p=>p[1]);
            let fresh=0;
            for(let b=Math.floor(Math.min(...ys))-3;b<=Math.ceil(Math.max(...ys))+3&&ok;b++)
              for(let a=Math.floor(Math.min(...xs))-3;a<=Math.ceil(Math.max(...xs))+3;a++){
                const [r,,,ax,ay]=nearest(a,b),d=r*pitch-radius;
                if(d>1)continue;
                const k=key(a,b);
                if(wet[k]||primary[k]||mask[k]===2&&d<.1){ok=false;break}
                if(!mask[k]){cells.push([k,d,ax,ay]);if(d<=0)fresh++}
              }
            if(ok&&fresh>length*.7)best={cells,line,cost};
          }
        }
      }
      if(best){
        lay(best.cells,best.line,bonus);
        plan.lanes.at(-1).connector=true;
      }
    }
  }
  if(settings.streams){tributary();if(extra)tributary(true)}
  const dry=t.revision>=40&&t.hydro.sand;
  const rural=t.revision>=43&&primary&&t.links.length&&!t.town&&!dry&&!t.zone;
  let plan=null;
  if(t.revision>=44){
    if(!(settings.paths||settings.farms)||!primary&&(!local||dry))return features;
    // Reservem l'espai de totes dues capes en una còpia local. Amagar
    // edificis no desplaça cap camí i treure camins no mou cap veïnat.
    const baseZ=z,baseMask=mask;
    z=z.slice();mask=mask.slice();
    plan={lanes:[],groups:[],farms:[]};
    if(rural){
      hamlet(false);
      if(features.path)hamlet(true);
    }else if(local&&!dry){farm();if(extra)farm(true)}
    if(!features.path)trail();
    if(primary&&features.path&&!features.secondPath)trail(true);
    if(t.revision>=45)connectGroups(false);
    if(settings.paths===3||settings.farms===3){
      const before=plan.lanes.length;
      if(rural)hamlet(!!features.path,true);
      else if(local&&!dry&&!features.secondFarm)farm(!!features.farm,true);
      if(plan.lanes.length===before)trail(!!features.path,true);
    }
    if(t.revision>=45)connectGroups(true);
    const {lanes,groups,farms}=plan,heights=z;
    plan=null;z=baseZ;mask=baseMask;
    const result={sample:features.sample,stream:features.stream,secondStream:features.secondStream};
    const keep=(level,index,bonus)=>level>=(bonus?3:index===0&&randomFor(t,27493)()<.62?1:2);
    const build=(x,y,rx)=>{
      for(let i=-rx;i<=rx;i++)for(let j=-1;j<=1;j++){
        const k=key(x+i,y+j);
        z[k]=heights[k];mask[k]=2;
      }
    };
    for(const [i,{cells,path,bonus,connector}] of lanes.entries())if(keep(settings.paths,i,bonus)){
      lay(cells);
      (result.paths??=[]).push(path);
      if(connector)(result.connectors??=[]).push(path);
    }
    if(result.paths)[result.path,result.secondPath]=result.paths;
    for(const [i,{houses,rx,bonus}] of groups.entries())if(keep(settings.farms,i,bonus)){
      for(const [x,y] of houses){build(x,y,rx);(result.homes??=[]).push([x,y])}
    }
    for(const [i,{x,y,rx,bonus}] of farms.entries())if(keep(settings.farms,i,bonus)){
      build(x,y,rx);result[i?'secondFarm':'farm']=[x,y];
    }
    return result;
  }
  if(rural&&(settings.paths||settings.farms)){
    hamlet(false);
    if(features.path)hamlet(true);
  }else if(local&&settings.farms&&!dry){farm();if(extra)farm(true)}
  if(settings.paths&&((local&&!dry)||primary)){
    if(!features.path)trail();
    if(natural&&primary&&features.path&&!features.secondPath)trail(true);
  }
  return features;
}
