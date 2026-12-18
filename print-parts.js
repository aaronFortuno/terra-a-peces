import {geometry,surface} from './mesh.js';
import {skin} from './cover.js';
import {defaults,typesFor,namesFor} from './filaments.js';

// Cada triangle queda cobert exactament una vegada. Quan els seus vèrtexs
// tenen colors diferents, dividim l'aresta per la meitat. Als punts triples
// afegim el baricentre. Així dues taques del mateix color no s'uneixen
// únicament per una aresta vertical.
export function* printParts(area,profile=defaults()){
  if(profile.colors.length===1){
    const g=geometry(area);
    yield core({...g,...surface(g)},0);
    return;
  }
  const g=geometry(area,80,skin);
  const {assignments,names=namesFor(profile)}=profile;
  yield core(g,assignments[0]);
  const {indices,positions}=g;
  const labels=typesFor(g).subarray(0,g.labels.length).map(type=>assignments[type]);
  const xyz=Array.from(positions),midpoints=new Map(),count=labels.length;
  const parts=names.map((name,id)=>({name,id,vertices:[],faces:[],lookup:new Map(),rim:new Map()}));
  function midpoint(a,b){
    const key=Math.min(a,b)*count+Math.max(a,b);
    let i=midpoints.get(key);
    if(i===undefined){
      i=xyz.length/3;
      for(let j=0;j<3;j++)xyz.push((xyz[3*a+j]+xyz[3*b+j])/2);
      midpoints.set(key,i);
    }
    return i;
  }
  function polygon(label,points,contact=false){
    const {lookup,rim,faces,vertices}=parts[label];
    for(let i=0;i<points.length;i++){
      const p=points[i];
      let v=lookup.get(p);
      if(v===undefined){
        v=vertices.length/3;
        const x=xyz[p*3],y=xyz[p*3+1],z=xyz[p*3+2];
        vertices.push(x,y,z+skin,x,y,z);
        lookup.set(p,v);
      }
      points[i]=v;
    }
    for(let i=2;i<points.length;i++){
      const a=points[0],b=points[i-1],c=points[i];
      if(!contact)faces.push(a,b,c);
      faces.push(a+1,c+1,b+1);
    }
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      if(!rim.delete(b*10000000+a))rim.set(a*10000000+b,1);
    }
  }
  for(let i=0;i<indices.length;i+=3){
    let a=indices[i],b=indices[i+1],c=indices[i+2];
    if(labels[a]===labels[b]&&labels[b]===labels[c]){
      polygon(labels[a],[a,b,c],g.deck.contacts.has(Math.floor(i/6)));continue;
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
  // Cosim el pont a la superfície del filament de les vies pels mateixos
  // índexs de contacte de l’STL. La cara inferior del recobriment no canvia.
  if(g.deck.faces.length){
    const {lookup,vertices,faces}=parts[assignments[5]],start=vertices.length/3;
    vertices.push(...g.deck.vertices);
    for(const i of g.deck.faces)faces.push(i<count?lookup.get(i):start+i-count);
  }
  while(parts.length){
    const p=parts.shift();
    if(!p.faces.length)continue;
    for(const key of p.rim.keys()){
      const a=Math.floor(key/10000000),b=key%10000000;
      p.faces.push(b,a,a+1,b,a+1,b+1);
    }
    p.lookup.clear();p.rim.clear();
    yield p;
  }
}

function core({positions,indices,walls,nx,ny},id){
  const v=Array.from(positions),f=Array.from(indices),border=new Map();
  for(let i=0;i<positions.length;i+=3){
    const k=i/3;
    if(v[i]===0||v[i+1]===0||v[i]===positions[nx*3]||v[i+1]===positions[1])
      border.set([v[i],v[i+1],v[i+2]].join(),k);
  }
  for(let i=0;i<walls.length;i+=3){
    const p=[walls[i],walls[i+1],walls[i+2]],key=p.join();
    if(!border.has(key)){border.set(key,v.length/3);v.push(...p)}
    f.push(border.get(key));
  }
  return {id,name:'Base',vertices:v,faces:f};
}
