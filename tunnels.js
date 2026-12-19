// En un desmunt profund busquem seccions consecutives d'una sola calçada.
// Les coordenades locals (s, w) recorren el túnel i el travessen, respectivament.
// Totes les distàncies físiques són en mm. No obrim mai una vora modular.
export function findTunnels(n,side,at,native,z,wet,mask,main,bridges){
  const pitch=side/n, candidates=[];
  const keepOut=new Set();
  for(const {box:[x,y,r,b]} of bridges)
    for(let j=y-2;j<=b+2;j++)for(let i=x-2;i<=r+2;i++)keepOut.add(j*(n+1)+i);
  const free=k=>!wet[k]&&!mask[k]&&!keepOut.has(k);
  for(const vertical of [true,false]){
    const cell=(s,w)=>vertical?s*(n+1)+w:(n-w)*(n+1)+s;
    let runs=[];
    for(let s=3;s<=n-3;s++){
      const next=[];
      for(let w=1;w<n;w++){
        if(!main[cell(s,w)])continue;
        const l=w-1;
        while(w<n&&main[cell(s,w)])w++;
        const r=w;
        if(l<4||r>n-4||(r-l)*pitch>5.3)continue;
        const mid=cell(s,Math.round((l+r)/2)),level=z[mid];
        const depth=native[mid]-level;
        if(depth<2.35||!free(cell(s,l))||!free(cell(s,r)))continue;
        let clean=true;
        for(let i=l+1;i<r;i++){
          const k=cell(s,i);
          if(wet[k]||keepOut.has(k)||Math.abs(z[k]-level)>.48||native[k]-z[k]<1.45)clean=false;
        }
        if(!clean)continue;
        const row={s,l,r,level,depth};
        const run=runs.find(a=>{
          const p=a.at(-1);
          return Math.abs(l-p.l)<=1&&Math.abs(r-p.r)<=1&&Math.abs(level-p.level)<.65;
        })??[];
        run.push(row);next.push(run);
        if(run.length===1)candidates.push({rows:run,cell,vertical});
      }
      runs=next;
    }
  }
  const found=[],used=new Set();
  for(const {rows,cell,vertical} of candidates.sort((a,b)=>b.rows.length-a.rows.length)){
    if((rows.length-1)*pitch<3||Math.max(...rows.map(p=>p.depth))<3.15)continue;
    const L=Math.min(...rows.map(p=>p.l))-1,R=Math.max(...rows.map(p=>p.r))+1;
    const range=[];
    let clear=true;
    for(const {s,l,r} of rows){
      for(let w=l-1;w<=r+1;w++){
        const k=cell(s,w);
        if(used.has(k)||((w<=l||w>=r)&&!free(k)))clear=false;
        range.push(k);
      }
    }
    if(!clear)continue;
    // Si dues direccions descriuen el mateix traçat, conservem la més llarga.
    for(const k of range)for(const d of [0,1,-1,n+1,-n-1])used.add(k+d);
    const sections=rows.map(({s,l,r,level})=>{
      // Recupera el vessant que la rasant havia rebaixat als dos marges.
      for(const dir of [-1,1])for(let j=1;j*pitch<=3.6;j++){
        const w=(dir<0?l:r)+dir*j;
        if(w<2||w>n-2)break;
        const k=cell(s,w);
        if(!free(k))break;
        z[k]=Math.max(z[k],native[k]);
      }
      const section=[];
      for(let w=L;w<=R;w++){
        const k=cell(s,w),foot=w<=l||w>=r;
        const rise=Math.min(w-l,r-w)*pitch;
        const soffit=foot&&w!==l&&w!==r?null:level+1.12+rise*.95;
        const roof=soffit===null?native[k]:Math.max(native[k],soffit+.9);
        const outside=w<l-1||w>r+1,edge=w===l-1||w===r+1;
        section.push({k:at(k),foot,roof,soffit,edge,outside,native:native[k]});
      }
      return {section,left:l-L,right:r-L,level};
    });
    found.push({sections,vertical,length:(rows.length-1)*pitch});
  }
  return found;
}

// La muntanya s'uneix per dues franges laterals. El paviment ja calculat
// continua per sota i els dos fronts només tanquen la roca per damunt del pas.
function prepareTunnels(tunnels,{positions,labels,canopy,indices},nx){
  const contacts=new Set(),triangles=[],topFaces=new Set();
  const triangle=(a,b,c)=>triangles.push([a,b,c]);
  const quad=(a,b,c,d)=>{triangle(a,b,c);triangle(a,c,d)};
  for(const {sections} of tunnels){
    for(const [j,{section,left,right,level}] of sections.entries()){
      const last=section.length-1;
      for(const p of section){
        if(!p.foot||p.outside)continue;
        const k=p.k;
        canopy[k]=0;labels[k]=3;
        positions[3*k+2]=p.edge?p.roof:level;
      }
      if(!j)continue;
      const prev=sections[j-1],before=prev.section;
      // La diagonal segueix els peus dels dos murs quan la via gira.
      for(let i=0;i<last;i++){
        const a=before[i],b=section[i],c=section[i+1],d=before[i+1];
        const low=Math.min(a.k,b.k,c.k,d.k),start=6*(low-Math.floor(low/(nx+1)));
        if(a.outside&&b.outside&&c.outside&&d.outside)continue;
        const forward=left===prev.left+1&&(i===prev.left||i===prev.left-1)||
          right===prev.right+1&&(i===prev.right||i===prev.right+1);
        const faces=forward?[[a,b,c],[a,c,d]]:[[a,b,d],[d,b,c]];
        for(const [q,face] of faces.entries()){
          const offset=start+3*q;
          indices.set(face.map(v=>v.k),offset);
          if(face.some(v=>v.outside))continue;
          topFaces.add(triangles.length);
          triangle(...face.map(v=>v.top));
          if(face.every(v=>v.foot))contacts.add(offset/3);
          else triangle(...face.map(v=>v.arch).reverse());
        }
      }
      const a=before[prev.left],b=section[left],c=before[prev.right],d=section[right];
      quad(a.k,a.arch,b.arch,b.k);quad(c.k,d.k,d.arch,c.arch);
    }
    for(const end of [0,sections.length-1]){
      const {section,left,right}=sections[end];
      const cap=(a,b,c)=>{
        if(a!==b&&a!==c&&b!==c)triangle(a,end?b:c,end?c:b);
      };
      for(let i=left-1;i<=right;i++){
        const a=section[i],b=section[i+1];
        if(i===left-1){
          cap(a.k,b.k,b.arch);cap(a.k,b.arch,b.top);cap(a.k,b.top,a.top);
        }else if(i===right){
          cap(a.k,b.k,a.arch);cap(a.arch,b.k,b.top);cap(a.arch,b.top,a.top);
        }else{
          const u=a.arch??a.k,v=b.arch??b.k;
          cap(u,v,b.top);cap(u,b.top,a.top);
        }
      }
    }
  }
  return {contacts,triangles,topFaces};
}

// Referències ajornades fins que el refinament de ribes i camins ha fixat
// el nombre de vèrtexs. Cada nou punt pertany a la capa de roca.
export function tunnelSurface(tunnels,grid,nx,modern){
  const vertices=[];
  const add=(k,z)=>{
    const index=-1-vertices.length/3;
    vertices.push(grid.positions[3*k],grid.positions[3*k+1],Math.fround(z));
    return index;
  };
  for(const {sections} of tunnels)for(const {section,left,right,level} of sections){
    if(modern){
      // Volta arrodonida amb la mateixa llum als brancals. La clau no
      // necessita seguir els petits salts d'amplada de la malla.
      const a=section[left].k,b=section[right].k;
      const span=Math.hypot(grid.positions[3*a]-grid.positions[3*b],grid.positions[3*a+1]-grid.positions[3*b+1]);
      for(let j=left;j<=right;j++){
        const p=section[j],t=(2*j-left-right)/(right-left);
        p.soffit=level+1.12+Math.min(1.38,span*.4)*Math.sqrt(1-t*t);
        // El punt intermedi de la volta guanya fins a 0,12 mm.
        p.roof=Math.max(p.native,p.soffit+1.02);
      }
    }
    for(const p of section){
      if(p.outside)continue;
      p.top=p.edge?p.k:add(p.k,p.roof);
      if(p.soffit!==null)p.arch=add(p.k,p.soffit);
    }
  }
  const {contacts,triangles,topFaces}=prepareTunnels(tunnels,grid,nx);
  if(!modern)return {vertices,contacts,faces:triangles.flat()};
  const roof=[],faces=[];
  triangles.forEach((face,i)=>(topFaces.has(i)?roof:faces).push(...face));
  return {vertices,contacts,faces,roof};
}
