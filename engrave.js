import {codeColumns} from './piece-code.js';
// Les quatre bandes resten dins del quadrat central, també a les bases P1.
// Gravat de 0,4 mm. La v15 conserva la matriu original de nou caràcters.
const font={
  '←':[4,12,31,12,4],'→':[4,6,31,6,4],
  A:[7,5,7,5,5],F:[7,4,6,4,4],P:[7,5,7,4,4],
  G:[7,4,5,5,7],C:[7,4,4,4,7],D:[14,11,9,11,14],E:[7,4,6,4,7],L:[4,4,4,4,7],
  0:[7,5,5,5,7],1:[2,6,2,2,7],2:[7,1,7,4,7],3:[7,1,7,1,7],
  4:[5,5,7,1,1],5:[7,4,7,1,7],6:[7,4,7,5,7],7:[7,1,1,1,1],
  8:[7,5,7,5,7],9:[7,5,7,1,7],'+':[0,2,7,2,0],'-':[0,0,7,0,0],' ':[0,0,0,0,0],
  '=':[0,7,0,7,0],'↑':[4,14,31,4,4],'↓':[4,4,31,14,4]
};
export const opening=[[7,7,0],[43,7,0],[43,43,0],[7,43,0]];

// Una làmina contínua fa de sostre dels buits. Al nucli li traiem exactament
// aquest volum. La pell de sota, les parets de les lletres i les dimensions
// són comunes al 3MF i a l’STL. Les cares interiors tenen sentits oposats.
function inkLayer(tri,outline,top){
  const vertices=[];
  const both=(a,b,c)=>{vertices.push(...a,...b,...c);tri(c,b,a)};
  const corners=z=>outline.map(([x,y])=>[x,y,z]);
  const low=corners(.4),high=corners(top);
  both(high[0],high[1],high[2]);both(high[0],high[2],high[3]);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    both(low[i],low[j],high[j]);both(low[i],high[j],high[i]);
  }
  function face(a,b,c){
    if(a[2]===0&&b[2]===0&&c[2]===0){
      const up=p=>[p[0],p[1],.4];
      both(up(a),up(b),up(c));
    }
    if(a[2]===.4&&b[2]===.4&&c[2]===.4)vertices.push(...a,...b,...c);
    else tri(a,b,c);
  }
  return {face,vertices};
}
// Acabat nou. Només s’imprimeix la referència de la peça. El marc d’1 mm
// continua la base fins a la matriu i dona suport a la làmina de color.
export function centerStamp(code,pad,tri,inkTop,compact=false){
  const columns=codeColumns(code,compact);
  const width=6*columns+1;
  const rows=8*Math.ceil(code.length/columns)+3,half=rows===11?4:rows===19?7:10;
  const turn=(x,y)=>[x+pad,y+pad];
  const low=25-half,high=25+half;
  const outline=[[14,low-1],[36,low-1],[36,high+1],[14,high+1]].map(([x,y])=>[...turn(x,y),0]);
  const ink=inkTop>.4?inkLayer(tri,outline,inkTop):null;
  const face=ink?.face??tri;
  const p=(i,j)=>[...turn(15+20*i/width,high-2*half*j/rows),0];
  const edges=[i=>p(i,rows),i=>p(width,rows-i),i=>p(width-i,0),i=>p(0,i)];
  for(const [d,edge] of edges.entries()){
    const n=d%2?rows:width,a=outline[d],b=outline[(d+1)%4];
    for(let i=0;i<n;i++)face(a,edge(i),edge(i+1));
    face(a,edge(n),b);
  }
  stamp(code,turn,face,rows,half,columns);
  return {outline,ink:ink&&Float32Array.from(ink.vertices)};
}
export function engrave(codes,turns,tri,old=false,piece=''){
  const m=7;
  const rows=8*Math.ceil(piece.length/5)+3,half=rows===11?4:rows===19?7:10;
  for(let d=0;d<4;d++){
    // La vora sud és el primer gir de la malla. Mirant des de sota
    // cal invertir l'eix horitzontal per llegir d'esquerra a dreta.
    const code=codes[(6-d)%4].padEnd(old?9:0);
    const columns=[0];
    for(const ch of [...code].reverse()){
      const width='↑↓←→'.includes(ch)?5:ch==='D'?4:3;
      for(let x=0;x<width;x++)columns.push(font[ch].reduce((mask,row,y)=>mask|((row>>x)&1)<<y,0));
      columns.push(0);
    }
    const n=columns.length;
    const at=(x,y,z=0)=>[...turns[d](x,y),z];
    const p=(i,j,z)=>old?at(12+26*i/n,12-4.5*j/m,z):
      at(i===0?14:i===n?36:25+(i-n/2)*.96,14-6.5*j/m,z);
    function depth(i,j){
      return columns[i]&(1<<(j-1))?.4:0;
    }
    const a=at(7,7),b=at(43,7),center=at(25,25);
    for(let i=0;i<n;i++){
      if(!piece)tri(center,p(i+1,0),p(i,0));
      tri(a,p(i,m),p(i+1,m));
    }
    tri(a,p(n,m),b);
    if(piece){
      // Trapezi entre el text de la vora i el rectangle central.
      const horizontal=d%2===0,steps=horizontal?31:rows;
      const q=i=>horizontal?at(15+20*i/31,25-half):at(25-half+2*half*i/rows,15);
      for(let i=0;i<n;i++)tri(q(0),p(i+1,0),p(i,0));
      for(let i=0;i<steps;i++)tri(q(i),q(i+1),p(n,0));
    }
    for(let j=0;j<m;j++){
      tri(a,p(0,j),p(0,j+1));
      tri(b,p(n,j+1),p(n,j));
      for(let i=0;i<n;i++){
        const z=depth(i,j);
        const points=[p(i,j,z),p(i+1,j,z),p(i+1,j+1,z),p(i,j+1,z)];
        tri(points[0],points[1],points[2]);tri(points[0],points[2],points[3]);
        if(!z)continue;
        const adjacent=[depth(i,j-1),depth(i+1,j),depth(i,j+1),depth(i-1,j)];
        for(let k=0;k<4;k++)if(!adjacent[k]){
          const u=points[k],v=points[(k+1)%4],U=[u[0],u[1],0],V=[v[0],v[1],0];
          tri(v,u,U);tri(v,U,V);
        }
      }
    }
  }
  if(piece)stamp(piece,turns[0],tri,rows,half);
}

// Traços de 0,65 mm o més. No ajuntem píxels només pel vèrtex, ja
// que produirien quatre cares verticals sobre una mateixa aresta.
const glyph={
  A:[14,27,17,31,17,17,17],C:[15,24,16,16,16,24,15],D:[30,19,17,17,17,19,30],
  E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],G:[15,24,16,23,17,25,15],
  H:[17,17,17,31,17,17,17],J:[7,1,1,1,17,27,14],K:[17,19,22,28,22,19,17],
  M:[17,27,31,21,17,17,17],N:[17,25,29,21,23,19,17],P:[30,19,17,19,30,16,16],
  R:[30,19,17,19,30,19,17],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,27,14],
  V:[17,17,17,27,10,14,4],W:[17,17,17,21,31,27,17],X:[17,27,14,4,14,27,17],
  Y:[17,17,27,14,4,4,4],2:[30,3,1,15,24,16,31],3:[30,3,1,15,1,3,30],
  4:[18,18,18,31,2,2,2],5:[31,16,30,3,1,3,30],6:[15,24,16,30,19,27,14],
  7:[31,1,3,6,12,8,8],8:[14,27,17,31,17,27,14],9:[14,27,17,31,1,3,30]
};
function stamp(code,turn,tri,rows,half,columns=5){
  const width=6*columns+1;
  const mark=(x,y)=>{
    if(x<1||x>width-2)return 0;
    if(y===rows-2)return .4; // línia de lectura sota el codi
    const row=glyph[code[columns*Math.floor(y/8)+columns-1-Math.floor((x-1)/6)]]?.[y%8-1];
    return row&(1<<((x-1)%6))?.4:0;
  };
  const p=(x,y,h)=>[...turn(15+20*x/width,25+half-2*half*y/rows),h];
  for(let y=0;y<rows;y++)for(let x=0;x<width;x++){
    const h=mark(x,y),pts=[p(x,y,h),p(x+1,y,h),p(x+1,y+1,h),p(x,y+1,h)];
    tri(pts[0],pts[1],pts[2]);tri(pts[0],pts[2],pts[3]);
    if(!h)continue;
    const adjacent=[mark(x,y-1),mark(x+1,y),mark(x,y+1),mark(x-1,y)];
    for(let i=0;i<4;i++)if(!adjacent[i]){
      const a=pts[i],b=pts[(i+1)%4],A=[a[0],a[1],0],B=[b[0],b[1],0];
      tri(b,a,A);tri(b,A,B);
    }
  }
}
