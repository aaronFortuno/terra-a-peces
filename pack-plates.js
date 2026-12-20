import {analyse,bestBase,better,combine,withBase} from './print-height.js';

// Agrupació determinista. Cada intent es fa amb els perfils d'alçada del
// visor. No tornem a construir les malles ni a laminar els triangles.
export function packPlates(items,capacity,slots,spec){
  function plate(members,prev,partial=prev?.raw){
    const t=members.at(-1);
    const raw=partial?combine(partial,t.raw):members.map(t=>t.raw).reduce(combine);
    const colors=prev?prev.colors|t.colors:members.reduce((v,t)=>v|t.colors,0);
    const result=bestBase(raw,colors,slots,spec,members[0].base);
    return {members,raw,colors,...result};
  }
  for(const t of items){
    t.colors=t.selected.reduce((v,s)=>v|(1<<s),0);
    t.single=plate([t]);
  }
  // Preferim evitar canvis manuals. A igualtat de canvis, comptem com
  // a mínim n−1 transicions de filament en una capa amb n colors.
  function place(plates,t,hard,allowNew,preferSame=false){
    let best;
    for(const [i,p] of plates.entries()){
      if(p.members.length===capacity)continue;
      const next=plate([...p.members,t],p);
      if(!hard&&!next.ok)continue;
      const score=[next.peak>slots?next.peak:0,next.excess-p.excess,next.changes-p.changes,
        next.transitions-p.transitions,-Math.min(50,next.slack),-p.members.length];
      if(!best||better(score,best.score))best={i,next,score};
    }
    if(best&&!(preferSame&&best.score[2]>t.single.changes))plates[best.i]=best.next;
    else if(allowNew)plates.push(t.single);
    else return false;
    return true;
  }
  function score(plates){
    const totals=[plates.length,0,0,0,0,0,0];
    for(const p of plates){
      totals[1]+=Math.max(0,p.peak-slots);
      totals[2]+=p.excess;
      totals[3]+=p.changes;
      totals[4]+=p.members.length===1?1:0;
      totals[5]+=p.transitions;
      totals[6]-=Math.min(50,p.slack);
    }
    return totals;
  }
  function group(parts,hard){
    if(!parts.length)return [];
    const difficult=(a,b)=>b.single.peak-a.single.peak||b.required-a.required||
      b.single.transitions-a.single.transitions;
    const orders=[difficult,(a,b)=>b.required-a.required||b.colors-a.colors||difficult(a,b),
      (a,b)=>b.single.transitions-a.single.transitions||difficult(a,b)];
    let winner;
    for(const [index,order] of [...orders,...orders].entries()){
      let plates=[];
      for(const t of parts.slice().sort(order))place(plates,t,hard,true,index>=orders.length&&!hard);
      // Desfer una placa poc plena només si totes les peces es poden
      // recol·locar. Cap peça compatible acaba barrejada amb incidències.
      plates.sort((a,b)=>a.members.length-b.members.length);
      for(let i=0;i<plates.length&&plates.length>Math.ceil(parts.length/capacity);i++){
        const spare=plates.filter((_,k)=>k!==i);
        if(plates[i].members.slice().sort(difficult).every(t=>place(spare,t,hard,false))){
          plates=spare;i--;
        }
      }
      if(!winner||better(score(plates),score(winner)))winner=plates;
    }
    // Evitem una tirada d'una sola peça i millorem el cost reubicant-ne
    // d'altres, sense crear més plaques ni augmentar els canvis manuals.
    for(const [i,p] of winner.entries()){
      if(p.members.length===capacity)continue;
      let best=score(winner),move;
      for(const [j,q] of winner.entries()){
        if(i===j||q.members.length<2)continue;
        for(const t of q.members){
          const a=plate([...p.members,t],p);
          if(!hard&&!a.ok)continue;
          const b=plate(q.members.filter(x=>x!==t));
          if(!hard&&!b.ok)continue;
          const test=winner.slice();test[i]=a;test[j]=b;
          const cost=score(test);
          if(better(cost,best)){move={a,b,j};best=cost}
        }
      }
      if(move){winner[i]=move.a;winner[move.j]=move.b}
    }
    // Intercanvis entre plaques plenes. Revisem primer les que obliguen a
    // canviar més bobines. Acotem el treball al fil de la interfície.
    if(!hard){
      let budget=1200;
      winner.sort((a,b)=>b.changes-a.changes);
      for(let i=0;i<winner.length&&budget>0;i++)for(let j=i+1;j<winner.length&&budget>0;j++){
        const a=winner[i],b=winner[j];
        if(!a.changes&&!b.changes)continue;
        let best=score([a,b]);
        const without=p=>p.members.map((_,k)=>p.members.length===1?null:p.members.filter((_,l)=>l!==k).map(t=>t.raw).reduce(combine));
        const ax=without(a),bx=without(b);
        for(let x=0;x<a.members.length;x++)for(let y=0;y<b.members.length;y++){
          const left=a.members[x],right=b.members[y];
          if(left.colors===right.colors||budget<=0)continue;
          budget--;
          const sa=a.members.slice(),sb=b.members.slice();
          sa.splice(x,1);sa.push(right);sb.splice(y,1);sb.push(left);
          const first=plate(sa,null,ax[x]);
          if(!first.ok||first.changes>best[3])continue;
          const second=plate(sb,null,bx[y]);
          if(!second.ok)continue;
          const value=score([first,second]);
          if(better(value,best)){best=value;winner[i]=first;winner[j]=second}
        }
      }
    }
    return winner;
  }
  const plates=[...group(items.filter(t=>t.single.ok),false),...group(items.filter(t=>!t.single.ok),true)];
  plates.sort((a,b)=>Number(!a.ok)-Number(!b.ok)||a.changes-b.changes||b.members.length-a.members.length);
  const lots=[];
  for(const p of plates){
    const members=p.members.sort((a,b)=>a.area.r-b.area.r||a.area.c-b.area.c);
    for(const t of members){
      // L'avís individual es refereix a la peça sola. La guia de la placa
      // es calcula després amb la base comuna i els filaments locals.
      t.report=analyse(withBase(t.raw,t.single.base),slots,spec);
      t.base=p.base;
      t.masks=withBase(t.raw,p.base);
      delete t.single;delete t.raw;delete t.colors;
    }
    const kind=p.ok?(p.changes?'swap':'auto'):'review';
    const palette=new Set(members.flatMap(t=>t.selected));
    const prev=lots.find(l=>l.kind===kind&&l.items.length%capacity===0&&l.slots.size===palette.size&&[...palette].every(s=>l.slots.has(s)));
    if(prev)prev.items.push(...members);
    else lots.push({items:members,slots:palette,kind});
  }
  return lots;
}
