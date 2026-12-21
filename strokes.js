import {checkPaint,applyPaint} from './landscape.js';
import {alpineNames} from './glacial.js';
import {reliefNames,arid} from './landforms.js';
import {canLink,roadPairs} from './places.js';
import {canAdd,finished,connectShore,setRoutes,solve} from './hydrology.js';

// Recorre les cel·les entre dos esdeveniments, també si el punter salta
// diverses files. Als vèrtexs preferim el costat transitable. En empat,
// el mateix gest en sentit contrari ha de trepitjar les mateixes peces.
export function between(nx,a,b,usable=()=>true){
  if(a==null)return [b];
  const dx=b%nx-a%nx,dy=Math.floor(b/nx)-Math.floor(a/nx);
  const x=Math.sign(dx),y=Math.sign(dy)*nx,steps=[];
  for(let i=0,j=0;a!==b;){
    const t=(2*i+1)*Math.abs(dy)-(2*j+1)*Math.abs(dx);
    if(t<0||t===0&&(usable(a+x)===usable(a+y)?x>0:usable(a+x))){
      a+=x;i++;
    }else{a+=y;j++}
    steps.push(a);
  }
  return steps;
}

function formAt(board,i,brush){
  const summit=Object.hasOwn(alpineNames,brush)?brush:null;
  const level=summit==='fjord'?0:arid(summit)?1:Object.hasOwn(reliefNames,summit)?Math.max(1,board.land[i]):
    ['valley','cirque','tarn'].includes(summit)?Math.max(2,board.land[i]):summit?3:Number(brush);
  return {level,summit};
}

export function startStroke(tool,{brush='0',radius=0,erase=false,draft}={}){
  return {tool,brush,radius,erase,draft,last:null,path:draft?[...draft.path]:[],
    changes:new Map(),blocked:new Set(),error:'',complete:false};
}

function dab(b,s,i){
  const {nx,ny}=b,x=i%nx,y=Math.floor(i/nx),r=s.radius;
  for(let v=Math.max(0,y-r);v<=Math.min(ny-1,y+r);v++)
    for(let u=Math.max(0,x-r);u<=Math.min(nx-1,x+r);u++){
      const k=v*nx+u;
      if((u-x)**2+(v-y)**2>(r+.25)**2||s.changes.has(k)||s.blocked.has(k))continue;
      if(['wood','crop','grass','auto'].includes(s.brush)){
        const t=b.tiles[k];
        if(s.brush!=='auto'&&(!b.land[k]||arid(t.summit)||b.land[k]>(s.brush==='wood'?2:1))){
          s.blocked.add(k);s.error='Pinta els conreus i els prats a la plana, i el bosc a la plana o la muntanya.';continue;
        }
        if((t.coverPaint??'auto')!==s.brush)s.changes.set(k,{coverPaint:s.brush});
        continue;
      }
      const change=formAt(b,k,s.brush),{level,summit}=change;
      if(b.land[k]===level&&(b.summits?.[k]??null)===summit)continue;
      try{checkPaint(b,k,level,summit);s.changes.set(k,change)}
      catch(err){s.blocked.add(k);s.error=err.message}
    }
}

export function extendStroke(b,s,i){
  if(s.complete||i===s.last||!b.tiles[i])return;
  const {tool,path,draft}=s;
  const start=s.last;
  s.last=i;
  const usable=k=>tool==='paint'||(!b.tiles[k].zone&&(!b.land||b.land[k]>0));
  for(const k of between(b.nx,start,i,usable)){
    if(tool==='paint'){dab(b,s,k);continue}
    const prev=path.at(-1);
    if(k===prev)continue;
    if(tool==='road'){
      if(s.crossing!=null){
        if(k!==s.crossing){s.error='Travessa el mar en línia recta fins a la riba oposada.';s.complete=true;break}
        s.crossing=null;s.error='';
      }
      if(prev!=null&&b.land[k]===0&&canLink(b,prev,2*k-prev)){
        s.crossing=2*k-prev;
        s.error='Continua fins a l’altra riba per completar el pont.';
        continue;
      }
      if(!usable(k)||prev!=null&&!canLink(b,prev,k)){
        s.error='La via s’atura aquí. Cal unir peces de terra veïnes fora de les regions.';
        s.complete=true;break;
      }
    }else{
      if(!canAdd(draft.routes,path,k,b,draft.branch)){
        s.error='Continua des de l’última peça del riu per un costat lliure.';
        break;
      }
      s.error='';
    }
    path.push(k);
    if(draft&&(b.tiles[k].lake||finished(draft.routes,path,b))){s.complete=true;break}
  }
}

export function finishStroke(b,s){
  if(s.tool==='paint')return s.changes.size?applyPaint(b,s.changes):null;
  if(s.tool==='river')return s.complete?
    setRoutes(b,[...s.draft.routes,connectShore(b,s.path)],!s.draft.routes.length):null;
  const roads=new Map(b.roads.map(pair=>[pair.join(),pair]));
  for(let j=1;j<s.path.length;j++){
    for(const pair of roadPairs(b,s.path[j-1],s.path[j])){
      if(s.erase)roads.delete(pair.join());else roads.set(pair.join(),pair);
    }
  }
  if(roads.size===b.roads.length)return null;
  const next=structuredClone(b);
  next.roads=[...roads.values()];solve(next);
  return next;
}
