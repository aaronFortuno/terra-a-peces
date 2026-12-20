import {woodland} from './biomes.js';
import {surfaceType} from './cover.js';

// Refina només les arestes que travessen la riba o una capçada. Cada aresta
// té un sol conjunt de punts, compartit pels dos triangles i per les parets.
export function refine(grid,tiles,samples,n,cols,nx){
  const {positions:p,indices,labels,canopy,built,water,margin}=grid;
  const stride=nx+1,count=water.length,trees=tiles[0].scale==='local'&&tiles[0].forest;
  const extra=[],types=[],heights=[],faces=[],edges=new Map(),structures=[];
  const layered=tiles[0].revision>=11;
  // La classe més alta es retalla primer en els triangles de tres cobertes.
  const priority=[0,7,1,2,4,6,5,3];
  const rank=i=>layered?priority[built[i]?built[i]+4:labels[i]]:water[i];
  const key=(a,b)=>a<b?a*count+b:b*count+a;
  const z=i=>p[3*i+2];
  function add(a,b,f,h,type,crown=0,structure=0){
    const i=count+types.length;
    for(let d=0;d<2;d++)extra.push(p[3*a+d]+f*(p[3*b+d]-p[3*a+d]));
    extra.push(h);types.push(type);heights.push(crown);structures.push(structure);
    return i;
  }
  function split(a,b){
    const boundary=rank(a)!==rank(b);
    if(!boundary&&(!trees||water[a]||built[a]||built[b]||(!canopy[a]&&!canopy[b])))return;
    const id=key(a,b);
    if(edges.has(id))return edges.get(id);
    if(boundary?rank(b)>rank(a):a>b)[a,b]=[b,a];
    const x=a%stride,y=Math.floor(a/stride),dx=b%stride-x,dy=Math.floor(b/stride)-y;
    const col=Math.min(cols-1,Math.floor((x+dx/2)/n));
    const row=Math.min(tiles.length/cols-1,Math.floor((y+dy/2)/n));
    const block=row*cols+col,u=x-col*n,v=y-row*n;
    let points;
    if(boundary&&water[a]){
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
      const dry=add(a,b,f+pad,level,!layered&&labels[b]===4?2:labels[b]);
      points=[wet,dry];
    }else if(boundary&&built[a]===1){
      // Intersecció amb el marge de la plataforma, no amb el punt mig
      // entre la calçada i una mostra del bosc o del vessant.
      const {distance,height,dx:ax,dy:ay}=grid.verge;
      const outside=distance[b];
      let inside=distance[a];
      // Si una diagonal travessa l'eix d'una via estreta, la mostra
      // interior té el signe contrari respecte al marge que retallem.
      if(ax&&ax[a]*ax[b]+ay[a]*ay[b]<0&&inside<0){
        inside-=2*Math.hypot(ax[a],ay[a]);
      }
      const root=inside<=0&&outside>0&&Number.isFinite(outside)?inside/(inside-outside):.5;
      const f=Math.max(.04,Math.min(.96,root)),pad=Math.min(.035,f/2,(1-f)/2);
      const dz=Number.isFinite(outside)?height[b]-z(a):0;
      const level=z(a)+f*Math.max(-.25,Math.min(.25,dz));
      const outsideZ=ax&&built[b]===2?z(b):level;
      points=[add(a,b,f-pad,level,0,0,1),add(a,b,f+pad,outsideZ,labels[b],0,built[b])];
    }else if(boundary&&built[a]===2){
      // La façana segueix la petjada rectangular. La vegetació no pot
      // enfilar-se per la paret quan l'edifici limita amb el bosc.
      points=[add(a,b,.46,z(a),0,0,2),add(a,b,.54,z(b)-canopy[b],labels[b])];
    }else if(boundary&&grid.fields?.[b]>0){
      const da=grid.fields[a],db=grid.fields[b];
      const f=Math.max(.04,Math.min(.96,da/(da-db))),pad=Math.min(.035,f/2,(1-f)/2);
      const h=q=>z(a)+q*(z(b)-z(a));
      points=[add(a,b,f-pad,h(f-pad),labels[a]),add(a,b,f+pad,h(f+pad),0)];
    }else if(boundary){
      const base=z(a)-canopy[a],slope=z(b)-base;
      const t=tiles[block],forest=labels[a]===4;
      let lo=0,hi=1;
      for(let j=0;j<8;j++){
        const f=(lo+hi)/2,U=(u+dx*f)/n,V=(v+dy*f)/n,h=base+f*slope;
        if(forest?woodland(t,U,V,h):surfaceType(t,U,V,h)===labels[a])lo=f;
        else hi=f;
      }
      const f=Math.max(.04,Math.min(.96,(lo+hi)/2)),pad=Math.min(.035,f/2,(1-f)/2);
      points=[add(a,b,f-pad,base+slope*(f-pad),labels[a]),add(a,b,f+pad,base+slope*(f+pad),labels[b])];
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
    const A=rank(a),B=rank(b),C=rank(c);
    if(A!==B||B!==C){
      if(A===B||A!==C&&C>A&&C>B)[a,b,c]=[c,a,b];
      else if(A===C||B>A&&B>C)[a,b,c]=[b,c,a];
      const ab=split(a,b),ac=split(a,c),bc=split(b,c),k=rank(a)>rank(b)?0:1;
      const l=ab[k],r=ac[k],L=ab[1-k],R=ac[1-k];
      indices.set([a,l,r],i);
      faces.push(l,L,R,l,R,r);
      if(bc?.length===2){
        const [u,v]=rank(b)>rank(c)?bc:[bc[1],bc[0]];
        faces.push(L,b,u,L,u,v,L,v,R,R,v,c);
      }else if(bc)faces.push(L,b,bc[0],L,bc[0],R,R,bc[0],c);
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
    water:append(water,types.map(t=>+(t===1))),built:append(built,structures),
    between(a,b){
      const ids=edges.get(key(a,b));
      return ids?.length===2&&rank(a)<rank(b)?[ids[1],ids[0]]:ids;
    }
  };
}
