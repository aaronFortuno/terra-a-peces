// Parcel·les en coordenades de la peça. El signe del marge permet tallar
// els triangles exactament al límit dels camps, fins i tot en diagonal.
export function farmland(tiles,n,cols,stride,grid,features,bridges,tunnels){
  const {positions:p,labels,built}=grid;
  let borders;
  for(const [index,t] of tiles.entries()){
    const manual=t.coverPaint==='crop',budget=t.fieldBudget;
    if(t.coverPaint&&!manual||!manual&&(!budget||t.scale==='continental'||t.zone||t.summit)||t.hydro.near[4]!==1||t.lake||t.seaway)continue;
    let seed=(t.seed^Math.imul(t.c+1,90149)^Math.imul(t.r+1,55733)^Math.imul(t.variant,13577))>>>0;
    const roll=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const local=t.scale==='local';
    if(!local&&roll()>.47&&!manual)continue;
    const {slots,limit}=budget??{slots:[]},used=new Set([slots[0]]);
    if(bridges.length)used.add(slots[5]);
    if(tunnels.length)used.add(slots[3]);
    const start=index%cols*n+Math.floor(index/cols)*n*stride;
    const at=(x,y)=>start+y*stride+x;
    const width=n+1,space=new Float32Array(width*width);
    // Marge als rius, arbres, camins, cases, pendents i juntes.
    for(let y=0;y<=n;y++)for(let x=0;x<=n;x++){
      const k=at(x,y),z=p[3*k+2];
      used.add(slots[built[k]?built[k]+4:labels[k]]);
      if(x<4||y<4||x>n-4||y>n-4||built[k]||labels[k]!==2||z<5.55||z>9.7)continue;
      if(Math.hypot(p[3*k+5]-p[3*k-1],p[3*(k+stride)+2]-p[3*(k-stride)+2])<.43)
        space[y*width+x]=10;
    }
    if(!manual&&used.size>limit)continue;
    for(const dir of [1,-1])for(let i=dir===1?width:space.length-width-1;i>=width&&i<space.length-width;i+=dir){
      if(space[i])space[i]=Math.min(space[i],1+space[i-dir],1+space[i-dir*width],
        1.414+space[i-dir*width-1],1.414+space[i-dir*width+1]);
    }
    const angle=(.12+roll()*.76)*Math.PI,c=Math.cos(angle),s=Math.sin(angle);
    const pitch=t.side/n,half=n/2,step=(local?15:11)/pitch;
    let parcels=0;
    // Cada filera té divisions desplaçades i un pendent propi. Els camins
    // entre feixes queden en el prat original, sense crear cap material.
    for(let row=-Math.ceil(n/step);row<Math.ceil(n/step);row++){
      let left=-n+roll()*step,skew=roll()*.6-.3;
      const bottom=row*step,top=bottom+step;
      while(left<n){
        const right=left+step*(.53+roll()*.95),slope=roll()*.6-.3;
        const a=left,b=skew;
        left=right;skew=slope;
        if(roll()>(manual?.97:local?.77:.56))continue;
        const cross=roll()<.35,phase=roll()*5,period=2.1+roll()*.75;
        const cx=half+c*(a+right)/2-s*(bottom+top)/2,cy=half+s*(a+right)/2+c*(bottom+top)/2;
        const candidates=new Map(),outside=new Map();
        const reach=step*1.18;
        for(let y=Math.max(2,Math.floor(cy-reach));y<=Math.min(n-2,cy+reach);y++)
          for(let x=Math.max(2,Math.floor(cx-reach));x<=Math.min(n-2,cx+reach);x++){
            const i=y*width+x;
            if(!space[i])continue;
            const u=c*(x-half)+s*(y-half),v=c*(y-half)-s*(x-half),dv=v-bottom-step/2;
            const d=Math.min(u-a-b*dv,right+slope*dv-u,v-bottom,top-v)-1.12;
            if(d< -1.5)continue;
            const margin=Math.min(d,space[i]-2.15);
            if(margin>0)candidates.set(i,{margin,furrow:cross?v:u-b*dv});
            else outside.set(i,margin);
          }
        while(candidates.size){
          const first=candidates.keys().next().value,patch=[[first,candidates.get(first)]];
          candidates.delete(first);
          for(const [i] of patch)for(const j of [i-1,i+1,i-width,i+width]){
            if(candidates.has(j)){patch.push([j,candidates.get(j)]);candidates.delete(j)}
          }
          if(patch.length<65||!patch.some(([,v])=>v.margin>3))continue;
          borders??=new Float32Array(labels.length);
          parcels++;
          for(const [i,{margin,furrow}] of patch){
            const k=at(i%width,Math.floor(i/width));
            labels[k]=0;borders[k]=margin;
            for(const dy of [-width,0,width])for(const dx of [-1,0,1]){
              const j=i+dy+dx;
              if(outside.has(j))borders[at(j%width,Math.floor(j/width))]=outside.get(j);
            }
            p[3*k+2]+=Math.min(1,margin)*(.11+.105*Math.cos(furrow*pitch*Math.PI*2/period+phase));
          }
        }
      }
    }
    if(parcels)(features[index]??={}).fields=parcels;
  }
  return borders;
}
