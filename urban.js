// Cada parcel·la ocupa un rectangle de mostres de la peça. Es conserva
// l'eix d'entrada i la rasant de les vies que ja existeixen.
const plans={
  // Radi, mida aproximada d'illa, alçada i quantitat màxima de volums.
  local:[[10,6,2.4,8],[15,6,3,22],[21,6,3.8,50]],
  regional:[[6,5,1.3,5],[11,5,1.65,16],[16,5,2.1,37]],
  continental:[[2,4,.45,1],[5,4,.65,6],[9,4,.95,17]]
};

export function urban(t,n,z,wet,mask,[cx,cy],verge,at){
  const rank=['village','city','metro'].indexOf(t.town);
  const local=t.scale==='local',continental=t.scale==='continental';
  const [range,size,height,count]=plans[t.scale][rank],side=t.side??50,pitch=side/n;
  const radius=range*side/50,limit=Math.round(count*(side/50)**2);
  let seed=(t.seed+97*t.variant+541*t.c+239*t.r)>>>0;
  const roll=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const idx=(x,y)=>y*(n+1)+x,base=z.slice(),existing=mask.slice();
  const maxSlope=local?1.8:continental ? .9:1.35;
  const phase=roll()*Math.PI*2;
  const spread=(x,y)=>{
    const a=Math.atan2(y-cy,x-cx);
    return Math.hypot(x-cx,y-cy)*pitch/(radius*(1+.15*Math.sin(3*a+phase)+.1*Math.cos(5*a-phase)));
  };
  // Dues famílies de carrers, amb amplades i llargades variables.
  const lots=(origin,wide)=>{
    const result=[];
    for(const dir of [-1,1]){
      let edge=origin+dir;
      while(edge>=1&&edge<n){
        const length=Math.max(2,Math.round(size*(.6+.55*roll())*(wide?1.15:.87)));
        const end=edge+dir*(length-1);
        result.push([Math.min(edge,end),Math.max(edge,end)]);
        edge=end+dir*(local&&rank>0&&roll()<.24?3:2);
      }
    }
    return result;
  };
  const xs=lots(cx,roll()<.5),ys=lots(cy,false),candidates=[];
  for(const [a,b] of xs)for(const [c,d] of ys){
    if(spread((a+b)/2,(c+d)/2)>1.3)continue;
    // Busquem el rectangle sec més gran que respecti les carreteres,
    // les ribes i el pendent admissible. En un vessant queden terrasses.
    let best;
    for(let x=Math.max(4,a);x<b;x++)for(let y=Math.max(4,c);y<d;y++){
      let right=Math.min(b,n-4),low=Infinity,high=-Infinity;
      for(let j=y;j<=Math.min(d,n-4);j++){
        let lo=low,hi=high;
        for(let i=x;i<=right;i++){
          const k=idx(i,j);
          lo=Math.min(lo,base[k]);hi=Math.max(hi,base[k]);
          if(existing[k]||wet[k]||hi-lo>maxSlope||[k-1,k+1,k-n-1,k+n+1].some(p=>wet[p])){
            right=i-1;break;
          }
          high=hi;low=lo;
        }
        if(right<=x)break;
        const area=(right-x+1)*(j-y+1);
        if(j===y||best&&best.area>=area)continue;
        const distance=spread((x+right)/2,(y+j)/2);
        if(distance>1.1&&!(rank===0&&distance<1.6))continue;
        best={x,y,r:right,b:j,area,distance};
      }
    }
    if(!best||best.area<(local?9:4))continue;
    best.score=best.distance-.012*best.area+.17*roll();
    candidates.push(best);
  }
  candidates.sort((a,b)=>a.score-b.score);
  const blocks=candidates.slice(0,limit);
  const lanes=new Set();
  for(const [i,{x,y,r,b,distance}] of blocks.entries()){
    let high=-Infinity;
    for(let j=y;j<=b;j++)for(let l=x;l<=r;l++)high=Math.max(high,base[idx(l,j)]);
    const central=Math.max(0,1-distance);
    const tower=rank===2&&i<3;
    const rise=height*(.34+.5*roll()+central*rank*.24+(tower ? .48+.7*roll():0));
    const pitched=local&&!tower&&(!rank||roll()<(rank===2 ? .18:.55));
    for(let j=y;j<=b;j++)for(let l=x;l<=r;l++){
      const k=idx(l,j),s=r-x>b-y?(j-y)/(b-y):(l-x)/(r-x);
      z[k]=high+rise+(pitched ? .8*(1-Math.abs(2*s-1)):0);mask[k]=2;
    }
    // Només obrim carrers a tocar de les façanes, sense anelles exteriors.
    if(rank||local){
      for(let j=y-1;j<=b+1;j++)for(let l=x-1;l<=r+1;l++){
        if((l>=x&&l<=r)===(j>=y&&j<=b))continue;
        const k=idx(l,j);
        if(spread(l,j)<.89&&Math.abs(base[k]-high)<maxSlope)lanes.add(k);
      }
    }
  }
  // Les interseccions també són carrer, sense clapes de bosc al mig.
  const corners=new Set();
  for(const k of lanes)for(const p of [k-1,k+1,k-n-1,k+n+1]){
    if((lanes.has(p-1)||lanes.has(p+1))&&(lanes.has(p-n-1)||lanes.has(p+n+1)))corners.add(p);
  }
  for(const k of corners)lanes.add(k);
  for(const k of lanes){
    if(mask[k]||wet[k]||[k-1,k+1,k-n-1,k+n+1].some(p=>wet[p]))continue;
    const p=at(k);
    mask[k]=1;z[k]+=.08;
    verge.distance[p]=-pitch/2;verge.height[p]=z[k];
    verge.dx[p]=verge.dy[p]=0;
  }
  return blocks.length;
}
