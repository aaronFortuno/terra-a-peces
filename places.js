import {crossings,approach,alignMouths,fitAbutments,seaDeck} from './bridges.js';
import {localFeatures} from './details.js';
import {shorePath,coastalLane} from './strand.js';
import {findTunnels} from './tunnels.js';
import {urban} from './urban.js';
import {settings} from './filaments.js';

// Distàncies horitzontals en km i símbols en mm d'impressió.
// La malla de 0,625 mm fixa un mínim per als traços, fins i tot a escala continental.
export const scales={
  local:{name:'Local',km:2,road:2.9,river:1.13,trees:1,relief:1.08,houses:[7,14],height:3.2},
  regional:{name:'Regional',km:10,road:2,river:1,trees:.69,relief:1,houses:[5,10],height:2.35},
  continental:{name:'Continental',km:50,road:1.36,river:.77,trees:.32,relief:.76,houses:[2,4],height:1.35}
};

export const edgeKey=(a,b)=>a<b?[a,b]:[b,a];
export function profileFor(t){
  const profile=scales[t.scale];
  if(t.revision<12||t.scale==='local')return profile;
  return t.scale==='regional'?{...profile,road:1.6,height:1.75}:
    {...profile,road:.9};
}
// Un pas de mar es desa com dues arestes ordinàries i s'edita com un sol tram.
// Cap mig pont ni bifurcació pot quedar damunt de l'aigua.
export function strait(b,a,c){
  if(!(b.version>=43)||!b.land[a]||!b.land[c])return false;
  const m=(a+c)/2,step=Math.abs(c-a)/2;
  if(!(step===b.nx||step===1&&Math.floor(a/b.nx)===Math.floor(c/b.nx))||b.land[m]!==0)return false;
  if([a,m,c].some(i=>b.tiles[i].zone||b.routes.some(p=>p.includes(i)))||b.summits?.[m])return false;
  return true;
}
export function roadPairs(b,a,c){
  const [lo,hi]=edgeKey(a,c),m=(lo+hi)/2;
  return strait(b,a,c)?[[lo,m],[m,hi]]:[[lo,hi]];
}
export function canLink(b,a,c){
  if(!Number.isInteger(a)||!Number.isInteger(c)||!b.land[a]||!b.land[c]||b.tiles[a].zone||b.tiles[c].zone)return false;
  if(strait(b,a,c)){
    const m=(a+c)/2,existing=b.roads.filter(p=>p.includes(m));
    return existing.length?existing.some(p=>p.includes(a)):b.bridges&&b.modular;
  }
  return Math.abs(a-c)===b.nx||Math.abs(a-c)===1&&Math.floor(a/b.nx)===Math.floor(c/b.nx);
}
export function syncPlaces(b){
  const {scale,roads,towns,tiles,nx}=b;
  if(!Object.hasOwn(scales,scale)||typeof scale!=='string'||!Array.isArray(roads)||roads.length>2*tiles.length||
    !towns||typeof towns!=='object'||Array.isArray(towns))throw Error('Escala o xarxa invàlida');
  const profile=b.rocks||b.fields?settings(b):null;
  const budget=profile&&{limit:b.rocks,auto:!!profile.auto,slots:profile.assignments.map(s=>
    profile.auto?profile.colors[s].toUpperCase():s)};
  for(const t of tiles){
    if(b.version>=47){
      const {preset,nx,ny}=b.initial??b;
      t.series={preset,nx,ny,style:b.style,network:!!b.autoNetwork,density:b.density,follow:b.followCoast};
      if(b.codeVersion)t.series.codeVersion=b.codeVersion;
    }
    if(b.rocks)t.rockBudget=budget;else delete t.rockBudget;
    if(b.fields)t.fieldBudget={limit:b.fields,slots:budget.slots};else delete t.fieldBudget;
    t.scale=scale;t.links=[];t.town=null;
    delete t.seaway;delete t.landings;
    if(b.version>=43)t.noHamlets=b.version===43&&b.density?.towns===0;
    if(b.version>=9)t.bridges=b.bridges;
    if(b.version>=24)t.tunnels=b.tunnels;
    if(b.version>=12)t.details=b.details;
  }
  for(const [key,kind] of Object.entries(towns)){
    if(String(+key)!==key||!b.land[+key]||!['village','city'].includes(kind)&&!(b.version>=13&&kind==='metro'))throw Error('Població invàlida');
    tiles[key].town=kind;
  }
  for(const pair of roads){
    if(!Array.isArray(pair)||pair.length!==2)throw Error('Via invàlida');
    const [a,c]=pair;
    const adjacent=c-a===nx||c-a===1&&Math.floor(a/nx)===Math.floor(c/nx);
    const seaLink=b.version>=43&&Boolean(b.land[a])!==Boolean(b.land[c]);
    if(!Number.isInteger(a)||!Number.isInteger(c)||!tiles[a]||!tiles[c]||
       !adjacent||!seaLink&&!canLink(b,a,c))
      throw Error('Les carreteres han d’unir peces veïnes.');
    const d=c-a===nx?2:1;
    if(tiles[a].links.includes(d))throw Error('Via duplicada');
    tiles[a].links.push(d);tiles[c].links.push((d+2)%4);
  }
  for(const t of tiles)t.links.sort();
  if(b.version>=43)for(const [m,t] of tiles.entries()){
    if(b.land[m]||!t.links.length){delete t.coastRoad;continue}
    const [d,end]=t.links,step=d===0?nx:1;
    if(t.links.length!==2||end!==d+2||!strait(b,m-step,m+step))
      throw Error('El pont necessita dues ribes oposades i una sola peça de mar lliure de rius i regions.');
    t.seaway=true;
    for(const [bank,side] of [[tiles[m-step],step===1?1:2],[tiles[m+step],step===1?3:0]]){
      (bank.landings??=[]).push(side);
      if(!b.bridges||!b.modular)bank.links=bank.links.filter(k=>k!==side);
    }
    if(!b.bridges||!b.modular)t.links=[];
  }
}
const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=v=>clamp(v)**2*(3-2*clamp(v));
const mix=(a,b,t)=>a+(b-a)*t;
const vectors=[[0,-1],[1,0],[0,1],[-1,0]];

// Cada peça es calcula aïllada. Un port depèn exclusivament de la vora comuna,
// en ordre oest-est o nord-sud. Totes dues meitats hi arriben perpendicularment.
function port(d,n,t,z,wet){
  const [dx,dy]=vectors[d],horizontal=!!dy;
  if(t.rim&&t.revision>=17){
    // La via se situa al mateix marge del riu vist aigües avall,
    // independentment del gir de cadascuna de les dues peces.
    const edge=t.rim.edges[d],out=t.hydro.segments.at(-1)?.[1];
    const downstream=out&&[out[1]-t.r,1-out[0]+t.c,1-out[1]+t.r,out[0]-t.c][d]===0;
    const f=edge.lateral??(edge.river===null?.5:downstream===(d<2)?.25:.75);
    const x=horizontal?Math.round(f*n):(1+dx)*n/2,y=horizontal?(1+dy)*n/2:Math.round(f*n);
    return [x,y,z[y*(n+1)+x]];
  }
  const phase=t.seed+17*(t.c+(dx===1))+31*(t.r+(dy===1));
  const preferred=t.rim?(t.rim.edges[d].river===null ? .5:.23):.5+.16*Math.sin(phase*7.37);
  let best=Infinity,point;
  for(let i=Math.ceil(.2*n);i<=.8*n;i++){
    const x=horizontal?i:(1+dx)*n/2,y=horizontal?(1+dy)*n/2:i;
    const k=y*(n+1)+x,step=horizontal?1:n+1;
    let score=Math.abs(i/n-preferred)*3;
    for(let j=-Math.round(.07*n);j<=.07*n;j++){
      const p=k+j*step;
      score+=wet[p]?100:.12*Math.abs(z[k]-z[p]);
    }
    if(score<best){point=[x,y,z[k]];best=score}
  }
  return point;
}

function oblique(t){
  return t.revision>=32&&t.rim&&!t.town&&t.links.length===2&&(t.links[0]+t.links[1])%2;
}
// A la vora compartida, si la via ha de canviar de riba, situem
// el revolt després del pont. Així deixem rectes els dos estreps.
function crossingArm(t){
  if(!oblique(t)||t.hydro.segments.length!==1)return -1;
  return t.links.findIndex((d,i)=>t.rim.edges[d].river!==null&&
    t.rim.edges[(t.links[1-i]+2)%4].river!==null);
}
function junction(n,z,wet,ports,t){
  // Entre dos costats consecutius es pot retallar el revolt en diagonal.
  // Conservem els dos ports i la zona de cerca dels passos sobre l'aigua.
  const shortcut=t.revision>=13&&ports.length===2&&!t.hydro.segments.length&&!t.town;
  const diagonal=oblique(t);
  const shared=crossingArm(t);
  const aim=shortcut||diagonal?ports[0].map((v,i)=>(v+ports[1][i])/2):[n/2,n/2];
  if(diagonal){
    const shift=.042*n*Math.sin(t.variant*2.7+t.seed%73);
    for(let i=0;i<2;i++)aim[i]+=Math.sign(n/2-aim[i])*shift;
  }
  if(shared>=0){
    const [dx,dy]=vectors[t.links[shared]];
    aim[0]=ports[shared][0]-.44*n*dx;
    aim[1]=ports[shared][1]-.44*n*dy;
  }
  let score=Infinity,best;
  const inset=diagonal?.13:.26;
  for(let y=Math.ceil(n*inset);y<=n*(1-inset);y+=Math.max(1,Math.round(n/20)))
    for(let x=Math.ceil(n*inset);x<=n*(1-inset);x+=Math.max(1,Math.round(n/20))){
      const k=y*(n+1)+x,h=z[k],r=Math.round(n*.065);
      let cost=Math.hypot(x/n-aim[0]/n,y/n-aim[1]/n)*(diagonal?27:5)+(wet[k]?100:0);
      // Quan la carretera i el riu comparteixen costat, la boca de la
      // via queda a un quart. Evitem recular per arribar a un nus central.
      if(diagonal){
        for(let i=0;i<2;i++){
          const [dx,dy]=vectors[t.links[i]];
          const advance=dx*(ports[i][0]-x)+dy*(ports[i][1]-y);
          if(advance<n*.11)cost+=100;
          const across=dy*(ports[i][0]-x)+dx*(ports[i][1]-y);
          const target=dy*(ports[i][0]-ports[1-i][0])+dx*(ports[i][1]-ports[1-i][1]);
          if(across*target<0)cost+=30;
        }
      }
      for(const p of [k-r,k+r,k-r*(n+1),k+r*(n+1)])cost+=wet[p]?3:.18*Math.abs(h-z[p]);
      for(const [a,b,c] of ports)cost+=.22*Math.abs(h-c)+Math.hypot(x-a,y-b)/n;
      // Si hi ha diverses rasants possibles, preferim un pas curt i franc
      // a resseguir la riba o travessar el mateix revolt diverses vegades.
      if(t?.revision>=9&&t.hydro.segments.length){
        const plans=[];
        for(const [p,port] of ports.entries()){
          const curve=arm(t,n,p,port,[x,y,h]);
          let dry=6,crossed=false;
          for(let j=1;j<n;j++){
            const [u,v]=curve(j/n),k=Math.round(v)*(n+1)+Math.round(u);
            if(!wet[k]){dry++;continue}
            cost+=.036+(dry>=5?2.5:0);
            crossed=true;
            dry=0;
          }
          if(crossed&&t.rim&&t.bridges){
            // Amb els ports fixos cal avaluar també si a les dues ribes
            // del gir hi cabran els estreps, amb la mateixa cerca del pont.
            const steps=Math.max(16,Math.ceil(Math.hypot(port[0]-x,port[1]-y)*2));
            const samples=Array.from({length:steps+1},(_,j)=>curve(j/steps));
            if(crossings(samples,n,wet,z,scales[t.scale].road/2,plans,t.side).length)cost+=20;
          }
        }
      }
      if(cost<score){score=cost;best=[x,y,h]}
    }
  if(shared>=0){
    const [a,b]=ports;
    const r=Math.hypot(a[0]-best[0],a[1]-best[1]);
    const s=Math.hypot(b[0]-best[0],b[1]-best[1]);
    best[2]=mix(a[2],b[2],r/(r+s));
  }
  return best;
}

// En una corba, els dos braços arriben al nus amb tangents oposades.
// Als encreuaments mantenim una entrada per cada direcció.
function arm(t,n,p,port,hub){
  const [x,y]=port,[u,v]=hub,[dx,dy]=vectors[t.links[p]];
  const bend=t.links.length===2&&(t.links[0]+t.links[1])%2;
  const [bx,by]=bend?vectors[t.links[1-p]]:[0,0];
  const diagonal=oblique(t);
  const reach=Math.min(n*(diagonal?.083:.24),Math.hypot(x-u,y-v)*.43);
  const tangent=diagonal?Math.min(n*.086,Math.hypot(x-u,y-v)*.27):bend?n*.115:reach;
  // Amb un pas compartit la corda pot ser més llarga en un dels eixos.
  // El punt de control no ha de passar a l’altra banda del port.
  const shared=crossingArm(t);
  const straight=shared===p?1:-1;
  const [sx,sy]=shared<0?[0,0]:vectors[t.links[shared]];
  const tx=shared>=0?straight*sx*n*.12:(dx-bx)*(diagonal?Math.min(tangent,Math.abs(x-u)*.55):tangent);
  const ty=shared>=0?straight*sy*n*.12:(dy-by)*(diagonal?Math.min(tangent,Math.abs(y-v)*.55):tangent);
  const point=(a,b,c,d,q)=>a*(1-q)**3+3*b*q*(1-q)**2+3*c*q*q*(1-q)+d*q**3;
  return q=>[point(x,x-dx*reach,u+tx,u,q),
             point(y,y-dy*reach,v+ty,v,q)];
}

// Corredor de rasant suau, amb cota compartida al nus i als extrems.
// La v7 manté els guals originals per reimprimir taulers desats.
function roads(t,n,z,wet,mask,ports,hub,profile,verge,at,coast){
  const pitch=(t.side??50)/n,radius=profile.road/2,reach=(radius+2.6)/pitch;
  const distance=new Float32Array(z.length).fill(Infinity),grade=new Float32Array(z.length);
  const [u,v,h]=hub,plans=[];
  const approachToSea=coast&&t.seaway||t.landings&&t.bridges&&t.rim;
  for(const [p,[x,y,start]] of ports.entries()){
    const far=t.links[p]===1||t.links[p]===2;
    const curve=coast?q=>coast.point(far?1-q/2:q/2).map(x=>x*n):arm(t,n,p,ports[p],hub);
    const steps=Math.max(16,Math.ceil(Math.hypot(x-u,y-v)*2));
    // Quan la carretera creua un riu afegim la cota real dels guals al perfil.
    const samples=Array.from({length:steps+1},(_,i)=>curve(i/steps));
    const anchors=[[0,start]];
    // Conservem l'espai de seguretat de la detecció encara que estrenyem el tauler.
    if(t.bridges??t.revision>=8){
      if(!approachToSea)anchors.push(...crossings(samples,n,wet,z,scales[t.scale].road/2,plans,t.side));
    }else for(let i=1;i<steps;i++){
      const [x,y]=samples[i],k=Math.round(y)*(n+1)+Math.round(x);
      if(wet[k])anchors.push([i,z[k]]);
    }
    anchors.push([steps,h]);
    let segment=0;
    for(let i=0;i<=steps;i++){
      if(i>anchors[segment+1][0])segment++;
      const [a,za]=anchors[segment],[b,zb]=anchors[segment+1];
      const [X,Y]=samples[i],level=mix(za,zb,smooth((i-a)/(b-a)));
      for(let j=Math.max(0,Math.ceil(Y-reach));j<=Math.min(n,Y+reach);j++)
        for(let l=Math.max(0,Math.ceil(X-reach));l<=Math.min(n,X+reach);l++){
          const k=j*(n+1)+l;
          let ax=l-X,ay=j-Y,dist=Math.hypot(ax,ay)*pitch,altitude=level;
          if(verge&&i){
            // Projecció sobre el segment continu. La rasant no depèn
            // del pendent transversal del terreny.
            const [px,py]=samples[i-1],dx=X-px,dy=Y-py;
            const q=clamp(((l-px)*dx+(j-py)*dy)/(dx*dx+dy*dy||1));
            ax=l-px-q*dx;ay=j-py-q*dy;
            dist=Math.hypot(ax,ay)*pitch;
            altitude=mix(za,zb,smooth((i-1+q-a)/(b-a)));
          }
          if(dist>=distance[k])continue;
          distance[k]=dist;grade[k]=altitude;
          if(verge?.dx){
            const p=at(k);
            verge.dx[p]=ax*pitch;verge.dy[p]=ay*pitch;
          }
        }
    }
  }
  // La secció de tall és exacta fins i tot si la corba gira molt a prop de la vora.
  for(const [p,[x,y,start]] of ports.entries()){
    const horizontal=t.links[p]%2===0;
    for(let i=0;i<=n;i++){
      const k=horizontal?y*(n+1)+i:i*(n+1)+x;
      distance[k]=Math.abs(i-(horizontal?x:y))*pitch;grade[k]=start;
      if(verge?.dx){
        verge.dx[at(k)]=horizontal?(i-x)*pitch:0;
        verge.dy[at(k)]=horizontal?0:(i-y)*pitch;
      }
    }
  }
  if(t.rim&&t.revision>=17){
    // 1,6 mm a la unió. Recupera suaument l'amplada de l'escala.
    for(let k=0;k<distance.length;k++){
      const x=k%(n+1),y=Math.floor(k/(n+1));
      distance[k]+=(radius-.8)*(1-smooth(Math.min(x,y,n-x,n-y)/6));
    }
  }
  if(t.revision>=12)alignMouths(plans,n,distance,radius,t.side);
  // Prolonguem l'estrep fins a terra ferma seguint la corba de l'accés.
  // Les peces amb cursos d'aigua queden excloses en validar el pas marítim.
  if(approachToSea)for(let y=1;y<n;y++)for(let x=1;x<n;x++){
    const k=y*(n+1)+x,margin=distance[k]-radius;
    if(!wet[k]||margin>1.1)continue;
    wet[k]=0;
    z[k]=grade[k]+.38;
  }
  for(let k=0;k<distance.length;k++){
    if(wet[k]||distance[k]>radius+2.6)continue;
    const road=distance[k]<=radius;
    const lift=road ? .38 : .38*(1-smooth((distance[k]-radius)/.68));
    // Atenua el desmunt als marges d'un gual, sense modificar cap mostra d'aigua.
    const x=k%(n+1),y=Math.floor(k/(n+1));
    let bank=1;
    if(Math.min(x,y,n-x,n-y)>3){
      for(const offset of [1,-1,n+1,-n-1])for(let j=1;j<=3;j++)
        if(wet[k+offset*j])bank=Math.min(bank,j/4);
    }
    z[k]=mix(z[k],grade[k]+lift,bank*(1-smooth((distance[k]-radius)/2.6)));
    if(road)mask[k]=1;
  }
  approach(plans,n,z,wet,mask,distance,grade,radius,t.side);
  if(verge)for(let k=0;k<distance.length;k++){
    if(!Number.isFinite(distance[k]))continue;
    const p=at(k),offset=distance[k]-radius;
    verge.distance[p]=offset;
    // Recupera la rasant fins al marge. Als estreps mana el tauler.
    verge.height[p]=mask[k]?z[k]:grade[k]+.38;
  }
  return plans;
}

// A 1:1.000.000 cada volum resumeix un barri. Les vies existents i dos
// corredors interiors separen les illes, sense teulades individuals.
function districts(t,n,z,wet,mask,[cx,cy]){
  const city=t.town==='city',pitch=(t.side??50)/n,radius=city?3.7:1.65;
  const index=(x,y)=>y*(n+1)+x,free=new Set();
  const phase=t.variant+t.seed%37;
  const reach=Math.ceil(radius*1.3/pitch);
  for(let y=Math.max(2,cy-reach);y<=Math.min(n-2,cy+reach);y++)
    for(let x=Math.max(2,cx-reach);x<=Math.min(n-2,cx+reach);x++){
      const k=index(x,y),u=x-cx,v=y-cy;
      if(mask[k]||wet[k]||Math.abs(z[k]-z[index(cx,cy)])>1.1)continue;
      if([k-1,k+1,k-n-1,k+n+1].some(p=>wet[p]))continue;
      const angle=Math.atan2(v,u);
      if(Math.hypot(u,v)*pitch>radius*(1+.14*Math.sin(3*angle+phase)+.1*Math.cos(5*angle-phase)))continue;
      if(city&&(v===-2||u===2&&v>=-2))continue;
      free.add(k);
    }
  const blocks=[];
  for(const start of free){
    const cells=[start];free.delete(start);
    for(const k of cells)for(const p of [k-1,k+1,k-n-1,k+n+1])if(free.delete(p))cells.push(p);
    if(cells.length>=4)blocks.push(cells);
  }
  blocks.sort((a,b)=>b.length-a.length);
  let count=0;
  for(const cells of blocks.slice(0,city?6:1)){
    const high=Math.max(...cells.map(k=>z[k]));
    const rise=city ? .46+.22*Math.cos(phase+count*2) : .4;
    for(const k of cells){z[k]=Math.max(z[k]+.22,Math.min(z[k]+.88,high+rise));mask[k]=2}
    count++;
  }
  return count;
}

function houses(t,n,z,wet,mask,hub,profile){
  if(t.revision>=12&&t.scale==='continental')return districts(t,n,z,wet,mask,hub);
  const [cx,cy]=hub,step=(t.side??50)/n;
  let seed=(t.seed+97*t.variant+541*t.c+239*t.r)>>>0;
  const roll=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const city=t.town==='city',count=profile.houses[+city];
  const taken=new Uint8Array(mask.length);
  const candidates=[];
  for(let j=0;j<320;j++){
    const a=roll()*Math.PI*2,r=(3+15*roll())/step;
    const x=Math.round(cx+r*Math.cos(a)),y=Math.round(cy+r*Math.sin(a));
    const size=t.scale==='local'?2.15:t.revision>=12?1.12:t.scale==='regional'?1.65:1.35;
    const w=Math.max(1,Math.round(size*(.8+.45*roll())/step));
    const l=Math.max(1,Math.round(size*(.85+.5*roll())/step));
    if(x-w<3||x+w>n-3||y-l<3||y+l>n-3)continue;
    let lo=Infinity,hi=-Infinity,near=12;
    for(let b=y-l-1;b<=y+l+1;b++)for(let a=x-w-1;a<=x+w+1;a++){
      const k=b*(n+1)+a;
      if(wet[k]||mask[k])lo=-Infinity;
      lo=Math.min(lo,z[k]);hi=Math.max(hi,z[k]);
    }
    if(!Number.isFinite(lo)||hi-lo>2.6)continue;
    if(t.links.length)for(let b=y-10;b<=y+10;b++)for(let a=x-10;a<=x+10;a++){
      if(a>=0&&a<=n&&mask[b*(n+1)+a])near=Math.min(near,Math.hypot(a-x,b-y));
    }
    candidates.push({x,y,w,l,hi,score:r*step+3*(hi-lo)+near*.55});
  }
  let placed=0;
  for(const {x,y,w,l,hi} of candidates.sort((a,b)=>a.score-b.score)){
    let busy=false;
    for(let j=y-l;j<=y+l;j++)for(let i=x-w;i<=x+w;i++)if(taken[j*(n+1)+i])busy=true;
    if(busy)continue;
    const eave=hi+profile.height*(.5+.32*roll()+(city&&placed===0 ? .55 : 0));
    const pitched=t.scale!=='continental'&&(!city||roll()>.28);
    for(let j=y-l-2;j<=y+l+2;j++)for(let i=x-w-2;i<=x+w+2;i++){
      const k=j*(n+1)+i;
      taken[k]=1;
      if(Math.abs(i-x)>w||Math.abs(j-y)>l)continue;
      const ridge=w>l?1-Math.abs(j-y)/l:1-Math.abs(i-x)/w;
      z[k]=eave+(pitched?ridge*profile.height*.4:0);mask[k]=2;
    }
    if(++placed===count)break;
  }
  return placed;
}

export function buildPlaces(tiles,positions,water,n,cols,stride,samples){
  const built=new Uint8Array(water.length),counts=[],bridges=[],tunnels=[],features=[];
  const local=tiles[0].revision>=12&&tiles[0].scale==='local';
  const verge=tiles[0].revision>=11&&(local||tiles.some(t=>t.links?.length||t.revision>=13&&t.town))?
    {distance:new Float32Array(water.length).fill(Infinity),height:new Float32Array(water.length)}:null;
  // Llegim totes les vores abans d'aplicar-hi els canvis. En un bloc una vora
  // només té una fila de vèrtexs, compartida per les dues peces.
  if(verge&&tiles[0].revision>=12){
    verge.dx=new Float32Array(water.length);
    verge.dy=new Float32Array(water.length);
  }
  const changes=[];
  for(const [index,t] of tiles.entries()){
    const network=t.revision>=38&&(t.links?.length||t.hydro.segments.length);
    const decorate=(local||network)&&(!t.zone||t.revision>=38&&t.zone.kind==='gorge')&&t.hydro.near[4]>0&&n>=60;
    if(!t.links?.length&&!t.town&&!decorate)continue;
    const start=index%cols*n+Math.floor(index/cols)*n*stride;
    const at=k=>start+k%(n+1)+Math.floor(k/(n+1))*stride;
    const z=new Float32Array((n+1)**2),wet=new Uint8Array(z.length),mask=new Uint8Array(z.length);
    for(let k=0;k<z.length;k++){const a=at(k);z[k]=positions[3*a+2];wet[k]=water[a]}
    const profile=profileFor(t),ports=t.links.map(d=>port(d,n,t,z,wet));
    const lane=coastalLane(t,n,wet,z);
    const coast=lane??shorePath(t);
    const hub=coast?[...coast.point(.5).map(x=>x*n),6.35]:
      !t.seaway&&(ports.length||t.town)?junction(n,z,wet,ports,t):null;
    const native=t.tunnels&&ports.length&&!t.seaway&&n>=60?z.slice():null;
    const plans=t.seaway&&!coast?seaDeck(t,n,z,wet,mask,verge,at,profile.road):ports.length?roads(t,n,z,wet,mask,ports,hub,profile,verge,at,coast):[];
    if(coast&&t.seaway||t.landings&&t.bridges&&t.rim){
      // Desa la màscara abans de bolcar els canvis a la graella comuna.
      const sample=samples[index],filled=wet.map((w,k)=>!w&&water[at(k)]);
      samples[index]=(u,v)=>{
        const point=sample(u,v);
        if(!point[1]||u===0||u===1||v===0||v===1)return point;
        const k=Math.round(v*n)*(n+1)+Math.round(u*n);
        return filled[k]?[z[k],false]:point;
      };
    }
    for(const plan of plans){
      bridges.push({...plan,at:(s,w)=>at(plan.key(s,w))});
    }
    const primary=native||decorate&&t.revision>=13&&ports.length?mask.slice():null;
    counts[index]=!t.town?0:t.revision>=13?urban(t,n,z,wet,mask,hub,verge,at):houses(t,n,z,wet,mask,hub,profile);
    if(decorate){
      const {sample,...info}=localFeatures(t,n,z,wet,mask,verge,at,samples[index],primary);
      samples[index]=sample;features[index]=info;
    }
    if(lane)(features[index]??={}).coastalPath=Array.from({length:25},(_,j)=>lane.point(j/24));
    if(native)tunnels.push(...findTunnels(n,t.side,at,native,z,wet,mask,primary,plans));
    for(let k=0;k<z.length;k++){
      const a=at(k);
      if(mask[k]||positions[3*a+2]!==z[k]||wet[k]!==water[a])changes.push([a,z[k],mask[k],wet[k]]);
    }
  }
  for(const [a,z,m,w] of changes){positions[a*3+2]=z;built[a]=m;water[a]=w}
  fitAbutments(bridges,positions,verge);
  return {built,counts,bridges,tunnels,verge,features};
}
