// Costats N, E, S, O, tots llegits en sentit horari. Comparem la vora
// final, inclosos els punts addicionals de ribes i calçades. La quantització
// a 0,0001 mm només absorbeix diferències d'arrodoniment de Float32.
const round=x=>Math.round(x*10000);
export function rimOf(g,tile){
  const points=[[],[],[],[]],flow=['','','',''];
  for(const [a,b] of tile.hydro?.segments??[])for(const p of [a,b]){
    const x=p[0]-tile.c,y=p[1]-tile.r;
    const d=[y,1-x,1-y,x].indexOf(0);
    if(d>=0)flow[d]=p===a?'in':'out';
  }
  const p=g.positions;
  for(let k=0;k<g.labels.length;k++){
    const x=p[3*k],y=p[3*k+1];
    if(x!==0&&x!==50&&y!==0&&y!==50)continue;
    const h=round(p[3*k+2]),m=g.water[k]?1:g.built[k]===1?2:0;
    if(y===50)points[0].push([round(x),h,m]);
    if(x===50)points[1].push([round(50-y),h,m]);
    if(y===0)points[2].push([round(50-x),h,m]);
    if(x===0)points[3].push([round(y),h,m]);
  }
  return points.map((list,d)=>{
    list.sort((a,b)=>a[0]-b[0]);
    return {shape:Int32Array.from(list.flat()),flow:flow[d]};
  });
}
function equal(a,b,reverse=false){
  if(a.length!==b.length)return false;
  for(let i=0;i<a.length;i+=3){
    const j=reverse?b.length-i-3:i;
    if(Math.abs(a[i]-(reverse?500000-b[j]:b[j]))>1||
       Math.abs(a[i+1]-b[j+1])>1||a[i+2]!==b[j+2])return false;
  }
  return true;
}
export function fits(a,b,turn,d=-1){
  if(d>=0){
    const first=a[d],other=b[(d+6-turn)%4];
    return equal(first.shape,other.shape,true)&&(!first.flow&&!other.flow||
      first.flow==='in'&&other.flow==='out'||first.flow==='out'&&other.flow==='in');
  }
  return a.every(({shape,flow},i)=>{
    const other=b[(i+4-turn)%4];
    return equal(other.shape,shape)&&flow===other.flow;
  });
}
export function optionsFor(rims,origin,side=-1){
  return rims.map((b,i)=>[0,1,2,3].filter(turn=>
    (origin!==i||side<0&&turn>0)&&fits(rims[origin],b,turn,side)));
}

// Codis de perfil per al full de muntatge. Un signe únicament indica
// el sentit de lectura d'una vora asimètrica, sempre en sentit horari.
export function edgeCodes(rims){
  const classes=[];
  return rims.map(rim=>rim.map(({shape,flow})=>{
    let index=classes.findIndex(s=>equal(s,shape)||equal(s,shape,true));
    if(index<0){index=classes.length;classes.push(shape)}
    const ref=classes[index];
    const sense=equal(ref,ref,true)?'':equal(ref,shape)?'+':'−';
    return (index+1)+sense+(flow==='in'?' entra':flow==='out'?' surt':'');
  }));
}
