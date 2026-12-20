import {typesFor,categories} from './filaments.js';
import {skin} from './cover.js';

// Tall únic per al visor i el 3MF. Els vèrtexs compartits es calculen una
// sola vegada fins i tot a les unions de tres tipus de superfície.
export function partition(g,labels,xyz,polygon){
  const {indices}=g,midpoints=new Map(),count=labels.length;
  function midpoint(a,b){
    const key=Math.min(a,b)*count+Math.max(a,b);
    let i=midpoints.get(key);
    if(i===undefined){
      i=xyz.length/3;
      // El canvi de filament es fa al peu de la façana, sense pintar
      // mitja paret del color del carrer. El punt continua dins l'aresta.
      if(g.revision>=13&&(labels[a]===6||labels[b]===6)){
        const [low,high]=labels[a]===6?[b,a]:[a,b];
        for(let j=0;j<3;j++)xyz.push(.95*xyz[3*low+j]+.05*xyz[3*high+j]);
      }else for(let j=0;j<3;j++)xyz.push((xyz[3*a+j]+xyz[3*b+j])/2);
      midpoints.set(key,i);
    }
    return i;
  }
  for(let i=0;i<indices.length;i+=3){
    let a=indices[i],b=indices[i+1],c=indices[i+2];
    if(labels[a]===labels[b]&&labels[b]===labels[c]){
      polygon(labels[a],[a,b,c],g.deck.contacts.has(Math.floor(i/6))||g.vault?.contacts.has(i/3));continue;
    }
    if(labels[a]===labels[b])[a,b,c]=[c,a,b];
    else if(labels[a]===labels[c])[a,b,c]=[b,c,a];
    const ab=midpoint(a,b),ca=midpoint(c,a);
    if(labels[b]===labels[c]){
      polygon(labels[a],[a,ab,ca]);polygon(labels[b],[ab,b,c,ca]);
    }else{
      const bc=midpoint(b,c),m=xyz.length/3;
      for(let j=0;j<3;j++)xyz.push((xyz[3*a+j]+xyz[3*b+j]+xyz[3*c+j])/3);
      polygon(labels[a],[a,ab,m,ca]);polygon(labels[b],[b,bc,m,ab]);polygon(labels[c],[c,ca,m,bc]);
    }
  }
}

// Només les cares visibles. Cada capa té el seu índex i les seves normals.
// El nucli ja aporta la paret fins a la cota inferior del recobriment.
export function outerLayers(g,collector){
  const xyz=Array.from(g.positions),count=g.labels.length;
  const layers=categories.map((name,type)=>({type,name,vertices:[],faces:[],lookup:new Map()}));
  const width=xyz[g.nx*3],height=xyz[1];
  function vertex(layer,p){
    let idx=layer.lookup.get(p);
    if(idx===undefined){
      idx=layer.vertices.length/3;
      layer.lookup.set(p,idx);
      layer.vertices.push(xyz[3*p],xyz[3*p+1],xyz[3*p+2]+skin);
    }
    return idx;
  }
  partition(g,typesFor(g).subarray(0,count),xyz,(type,points,contact)=>{
    collector?.polygon(type,points,xyz);
    const layer=layers[type],{faces,vertices}=layer;
    const ids=points.map(p=>vertex(layer,p));
    if(!contact)for(let i=2;i<ids.length;i++)faces.push(ids[0],ids[i-1],ids[i]);
    for(let i=0;i<ids.length;i++){
      const a=ids[i],b=ids[(i+1)%ids.length],x=vertices[a*3],y=vertices[a*3+1];
      if(!((x===0||x===width)&&x===vertices[b*3]||(y===0||y===height)&&y===vertices[b*3+1]))continue;
      // Duplica la normal a l'aresta vertical perquè la cara superior resti neta.
      const k=vertices.length/3;
      for(const j of [i,(i+1)%ids.length]){
        const p=points[j]*3;
        vertices.push(xyz[p],xyz[p+1],xyz[p+2]+skin,xyz[p],xyz[p+1],xyz[p+2]);
      }
      faces.push(k+2,k,k+1,k+2,k+1,k+3);
    }
  });
  for(const [type,patch] of [[5,g.deck],[3,g.vault?.core?null:g.vault]]){
    if(!patch)continue;
    const layer=layers[type],start=layer.vertices.length/3;
    layer.vertices.push(...patch.vertices);
    for(const p of patch.faces)layer.faces.push(p<count?layer.lookup.get(p):start+p-count);
  }
  for(const layer of layers)delete layer.lookup;
  return layers.filter(l=>l.faces.length);
}
