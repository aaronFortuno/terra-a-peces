import {typesFor} from './filaments.js';

// Petits afloraments en clapes seques. Triem una zona homogènia de la
// graella original, prou lluny de les unions i dels contorns refinats.
export function outcrops(tiles,n,cols,g,features){
  const {positions,labels,nx,ny}=g,stride=nx+1;
  const types=typesFor(g),used=tiles.map(()=>new Set());
  const {limit,slots,auto}=tiles[0].rockBudget;
  const side=tiles[0].side;
  if(!auto)for(const set of used)set.add(slots[0]);
  // Inclou també els punts nous de les ribes, els taulers i les boques.
  for(let k=0;k<types.length;k++){
    if(k>=labels.length){
      for(const set of used)set.add(slots[types[k]]);
      continue;
    }
    const u=positions[3*k]/side,v=ny/n-positions[3*k+1]/side;
    for(let r=Math.max(0,Math.ceil(v)-1);r<=Math.min(ny/n-1,Math.floor(v));r++)
      for(let c=Math.max(0,Math.ceil(u)-1);c<=Math.min(cols-1,Math.floor(u));c++)
        used[r*cols+c].add(slots[types[k]]);
  }
  for(const [index,t] of tiles.entries()){
    if(used[index].size>=limit||!t.hydro.near[4]||t.lake||t.zone||t.town)continue;
    let seed=t.seed^Math.imul(t.c+1,17431)^Math.imul(t.r+1,75853)^Math.imul(t.variant,13577)^894721;
    const roll=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    if(roll()>(t.hydro.near[4]>=2 ? .7 : .45)&&used[index].size>2)continue;
    const start=index%cols*n+Math.floor(index/cols)*n*stride;
    const at=(x,y)=>start+y*stride+x;
    for(let attempt=0;attempt<90;attempt++){
      const x=8+Math.floor(roll()*(n-16)),y=8+Math.floor(roll()*(n-16)),k=at(x,y);
      if(types[k]!==2&&types[k]!==3||positions[3*k+2]<5.7)continue;
      let safe=true;
      for(let j=-6;j<=6&&safe;j++)for(let i=-6;i<=6;i++){
        const p=at(x+i,y+j);
        if(types[p]!==types[k]||Math.abs(positions[3*p+2]-positions[3*k+2])>2.7){safe=false;break}
      }
      if(!safe)continue;
      const a=roll()*Math.PI,c=Math.cos(a),s=Math.sin(a),h=.85+roll()*.8;
      for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++){
        const u=c*i+s*j,v=c*j-s*i;
        const main=1-Math.hypot((u+.85)/3.3,v/2.1);
        const spur=.76-Math.hypot((u-2.4)/2.35,(v-.85)/1.9);
        const z=Math.max(main,spur);
        if(z<=0)continue;
        const p=at(x+i,y+j);
        positions[3*p+2]+=h*Math.pow(z,.65);
        labels[p]=3;
      }
      (features[index]??={}).rocks=[x,y];
      break;
    }
  }
}
