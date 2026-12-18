import {woodland} from './biomes.js';

// Refina només les arestes que travessen la riba o una capçada. Cada aresta
// té un sol conjunt de punts, compartit pels dos triangles i per les parets.
export function refine(grid,tiles,samples,n,cols,nx){
  const {positions:p,indices,labels,canopy,built,water,margin}=grid;
  const stride=nx+1,count=water.length,trees=tiles[0].scale==='local'&&tiles[0].forest;
  const extra=[],types=[],heights=[],faces=[],edges=new Map();
  const key=(a,b)=>a<b?a*count+b:b*count+a;
  const z=i=>p[3*i+2];
  function add(a,b,f,h,type,crown=0){
    const i=count+types.length;
    for(let d=0;d<2;d++)extra.push(p[3*a+d]+f*(p[3*b+d]-p[3*a+d]));
    extra.push(h);types.push(type);heights.push(crown);
    return i;
  }
  function split(a,b){
    const shore=water[a]!==water[b];
    if(!shore&&(!trees||water[a]||built[a]||built[b]||(!canopy[a]&&!canopy[b])))return;
    const id=key(a,b);
    if(edges.has(id))return edges.get(id);
    if(shore?water[b]:a>b)[a,b]=[b,a];
    const x=a%stride,y=Math.floor(a/stride),dx=b%stride-x,dy=Math.floor(b/stride)-y;
    const col=Math.min(cols-1,Math.floor((x+dx/2)/n));
    const row=Math.min(tiles.length/cols-1,Math.floor((y+dy/2)/n));
    const block=row*cols+col,u=x-col*n,v=y-row*n;
    let points;
    if(shore){
      // Orientació fixa d'aigua a terra. Cerquem la intersecció al camp
      // continu i la flanquegem amb dues mostres de material inequívoc.
      let lo=0,hi=1,level=z(a);
      for(let j=0;j<8;j++){
        const f=(lo+hi)/2;
        const [h,wet]=samples[block]((u+dx*f)/n,(v+dy*f)/n);
        if(wet){lo=f;level=h}else hi=f;
      }
      const f=Math.max(.035,Math.min(.965,(lo+hi)/2)),pad=Math.min(.04,f*.5,(1-f)*.5);
      const wet=add(a,b,f-pad,level,1);
      const dry=add(a,b,f+pad,level,labels[b]===4?2:labels[b]);
      points=[wet,dry];
    }else{
      const ground=(z(a)-canopy[a]+z(b)-canopy[b])/2;
      const h=woodland(tiles[block],(u+dx/2)/n,(v+dy/2)/n,ground)*(margin[a]+margin[b])/2;
      points=[add(a,b,.5,ground+h,h?4:2,h)];
    }
    edges.set(id,points);
    return points;
  }

  // El primer triangle de cada subdivisió conserva l'índex original. Els
  // estreps dels ponts, completament secs i construïts, no es subdivideixen.
  for(let i=0;i<indices.length;i+=3){
    let a=indices[i],b=indices[i+1],c=indices[i+2];
    if(water[a]!==water[b]||water[b]!==water[c]){
      if(water[a]===water[b])[a,b,c]=[c,a,b];
      else if(water[a]===water[c])[a,b,c]=[b,c,a];
      const ab=split(a,b),ac=split(a,c),bc=split(b,c),k=water[a]?0:1;
      const l=ab[k],r=ac[k],L=ab[1-k],R=ac[1-k];
      indices.set([a,l,r],i);
      faces.push(l,L,R,l,R,r);
      if(bc)faces.push(L,b,bc[0],L,bc[0],R,R,bc[0],c);
      else faces.push(L,b,c,L,c,R);
      continue;
    }
    if(!trees||(!canopy[a]&&!canopy[b]&&!canopy[c]))continue;
    let ab=split(a,b)?.[0],bc=split(b,c)?.[0],ca=split(c,a)?.[0];
    if(!ab&&!bc&&!ca)continue;
    if(ab&&bc&&ca){
      indices.set([a,ab,ca],i);
      faces.push(ab,b,bc,bc,c,ca,ab,bc,ca);
    }else{
      // Rota fins que AB sigui tallada i CA no. BC pot tenir un altre punt.
      while(!ab||ca){[a,b,c]=[b,c,a];[ab,bc,ca]=[bc,ca,ab]}
      indices.set([a,ab,c],i);
      if(bc)faces.push(ab,b,bc,ab,bc,c);
      else faces.push(ab,b,c);
    }
  }
  if(!extra.length)return grid;
  const append=(base,more)=>{
    const out=new base.constructor(base.length+more.length);
    out.set(base);out.set(more,base.length);return out;
  };
  return {
    positions:append(p,extra),indices:append(indices,faces),
    labels:append(labels,types),canopy:append(canopy,heights),
    water:append(water,types.map(t=>+(t===1))),built:append(built,new Uint8Array(types.length)),
    between(a,b){
      const ids=edges.get(key(a,b));
      return ids?.length===2&&!water[a]?[ids[1],ids[0]]:ids;
    }
  };
}
