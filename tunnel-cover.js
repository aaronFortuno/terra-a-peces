import {woodland} from './biomes.js';
import {groundType} from './cover.js';

// Retornem la superfície de la muntanya a la malla de cobertes. El terra
// del túnel es queda a la seva cota, amb els mateixos índexs de carretera.
// La volta i les parets interiors tanquen el nucli per sota de la pell.
export function integrateRoof(g,vault,tunnels,tiles,n,cols,nx){
  const count=g.labels.length,top=new Map(),arch=new Map(),vertices=[];
  const xyz=[],labels=[],canopy=[];
  const midpoint=new Map(),edges=[];
  for(const {sections} of tunnels){
    for(const [j,{section,left,right}] of sections.entries()){
      const end=Math.min(j,sections.length-1-j);
      for(const [i,p] of section.entries()){
        if(p.outside)continue;
        const k=p.k,x=k%(nx+1),y=Math.floor(k/(nx+1));
        const col=Math.floor(x/n),row=Math.floor(y/n),t=tiles[row*cols+col];
        const u=x/n-col,v=y/n-row;
        const h=woodland(t,u,v,p.roof);
        const type=h?4:groundType(t.c+u,t.r+v,p.roof);
        const crown=Math.max(0,h)*Math.min(1,end*.6);
        if(p.edge){
          edges.push(k);
          g.positions[3*k+2]=p.roof+crown;
          g.labels[k]=type;g.canopy[k]=crown;
          continue;
        }
        // El front és vertical perquè el recobriment i el nucli encaixin
        // també quan el laminador els separa en filaments diferents.
        top.set(p.top,count+labels.length);
        xyz.push(g.positions[3*k],g.positions[3*k+1],p.roof+crown);
        labels.push(type);canopy.push(crown);
        arch.set(p.arch,vertices.length/3);
        vertices.push(g.positions[3*k],g.positions[3*k+1],Math.fround(p.soffit));
        if(i>left){
          const a=section[i-1];
          const z=(a.soffit+p.soffit)/2+(i===left+1||i===right ? .12 : .035);
          const m=vertices.length/3;
          vertices.push((g.positions[3*a.k]+g.positions[3*k])/2,(g.positions[3*a.k+1]+g.positions[3*k+1])/2,Math.fround(z));
          midpoint.set(a.arch+','+p.arch,m);midpoint.set(p.arch+','+a.arch,m);
        }
      }
    }
  }
  // El refinament anterior ha retallat les transicions de roca als marges
  // provisionals. Si el vessant hi continua, desfem també aquest filet.
  const stride=nx+1;
  for(const k of edges){
    for(const delta of [-stride-1,-stride,-stride+1,-1,1,stride-1,stride,stride+1]){
      const b=k+delta;
      if(g.built[b]||g.water[b]||g.labels[b]!==g.labels[k])continue;
      const points=g.between?.(k,b);
      if(points?.length!==2)continue;
      for(const j of points)g.labels[j]=g.labels[k];
    }
  }
  const append=(base,more)=>{
    const a=new base.constructor(base.length+more.length);a.set(base);a.set(more,base.length);return a;
  };
  g.positions=append(g.positions,xyz);
  g.labels=append(g.labels,labels);g.canopy=append(g.canopy,canopy);
  g.built=append(g.built,new Uint8Array(labels.length));
  g.water=append(g.water,new Uint8Array(labels.length));
  const size=g.labels.length;
  const resolve=i=>i>=0?i:top.get(i)??size+arch.get(i);
  // Reutilitzar els triangles de contacte manté els índexs dels ponts.
  let start=0;
  const roof=vault.roof.map(resolve);
  for(const i of vault.contacts){
    g.indices.set(roof.slice(start,start+3),3*i);
    start+=3;
  }
  g.indices=append(g.indices,roof.slice(start));
  const faces=[];
  for(let i=0;i<vault.faces.length;i+=3){
    const tri=vault.faces.slice(i,i+3);
    const j=tri.findIndex((a,k)=>midpoint.has(a+','+tri[(k+1)%3]));
    if(j<0)faces.push(...tri.map(resolve));
    else{
      const a=tri[j],b=tri[(j+1)%3],c=tri[(j+2)%3],m=size+midpoint.get(a+','+b);
      faces.push(resolve(a),m,resolve(c),m,resolve(b),resolve(c));
    }
  }
  return {core:true,faces,vertices,contacts:new Set()};
}

// A la vista multicolor es veuen el nucli i el cantell del recobriment
// tant als portals com a la línia on la calçada troba els murs.
export function exposedCore(g,skin){
  const {vault,positions,walls}=g;
  if(!vault?.core)return walls;
  const out=[],rim=new Map(),count=positions.length/3;
  const point=(k,dz=0)=>{
    const i=k<count?k:k-count,p=k<count?positions:vault.vertices;
    out.push(p[3*i],p[3*i+1],p[3*i+2]+dz);
  };
  for(let i=0;i<vault.faces.length;i+=3)for(let j=0;j<3;j++){
    const a=vault.faces[i+j],b=vault.faces[i+(j+1)%3];
    point(a);
    if(a<count&&b<count&&!rim.delete(b*count+a))rim.set(a*count+b,[a,b]);
  }
  for(const [a,b] of rim.values()){
    point(b);point(a);point(a,skin);
    point(b);point(a,skin);point(b,skin);
  }
  const result=new Float32Array(walls.length+out.length);
  result.set(walls);result.set(out,walls.length);
  return result;
}
