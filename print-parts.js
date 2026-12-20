import {geometry,surface} from './mesh.js';
import {partition} from './layers.js';
import {skin} from './cover.js';
import {categories,defaults,typesFor,namesFor} from './filaments.js';

// Cada triangle queda cobert exactament una vegada. Quan els seus vèrtexs
// tenen colors diferents, dividim l'aresta per la meitat. Als punts triples
// afegim el baricentre. Així dues taques del mateix color no s'uneixen
// únicament per una aresta vertical.
export function* printParts(area,profile=defaults(),prepared){
  if(profile.colors.length===1){
    const g=prepared??geometry(area);
    yield core({...g,...surface(g)},0);
    return;
  }
  const g=prepared??geometry(area,undefined,skin,profile.ink?.top);
  const {assignments,names=namesFor(profile)}=profile;
  const coreMesh=g.vault?.core?surface({...g,deck:{vertices:[],faces:[],contacts:new Set()}}):null;
  yield core(coreMesh?{...g,...coreMesh}:g,profile.base??assignments[0]);
  if(g.ink){
    const insert=core({positions:[],indices:[],walls:g.ink},profile.ink.id);
    insert.name='Fons del gravat';
    yield insert;
  }
  // En v11 conservem els volums per tipus, encara que comparteixin filament.
  const separate=(area.tiles?.[0]??area).revision>=11;
  const count=g.labels.length,types=typesFor(g).subarray(0,count);
  const labels=separate?types:types.map(type=>assignments[type]);
  const xyz=Array.from(g.positions);
  const parts=(separate?categories:names).map((name,id)=>({name,id:separate?assignments[id]:id,vertices:[],faces:[],lookup:new Map(),rim:new Map()}));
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
  partition(g,labels,xyz,polygon);
  // Cosim el pont a la superfície del filament de les vies pels mateixos
  // índexs de contacte de l’STL. La cara inferior del recobriment no canvia.
  for(const [type,patch] of [[5,g.deck],[3,g.vault?.core?null:g.vault]]){
    if(!patch?.faces.length)continue;
    const {lookup,vertices,faces}=parts[separate?type:assignments[type]],start=vertices.length/3;
    vertices.push(...patch.vertices);
    for(const i of patch.faces)faces.push(i<count?lookup.get(i):start+i-count);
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
