// Matriu 3 × 5. Les quatre bandes resten fora de les ranures de papallona.
// Els traços continus fan 0,68 mm i s'enfonsen 0,4 mm des de la cara inferior.
const font={
  0:[7,5,5,5,7],1:[2,6,2,2,7],2:[7,1,7,4,7],3:[7,1,7,1,7],
  4:[5,5,7,1,1],5:[7,4,7,1,7],6:[7,4,7,5,7],7:[7,1,1,1,1],
  8:[7,5,7,5,7],9:[7,5,7,1,7],'+':[0,2,7,2,0],'-':[0,0,7,0,0],' ':[0,0,0,0,0]
};
export const opening=[[7,7,0],[43,7,0],[43,43,0],[7,43,0]];
export function engrave(codes,turns,tri){
  const n=37,m=7;
  for(let d=0;d<4;d++){
    // La vora sud és el primer gir de la malla. Mirant des de sota
    // cal invertir l'eix horitzontal per llegir d'esquerra a dreta.
    const code=codes[(6-d)%4].padEnd(9);
    const at=(x,y,z=0)=>[...turns[d](x,y),z];
    const p=(i,j,z)=>at(12+26*i/n,12-4.5*j/m,z);
    function depth(i,j){
      if(i%4===0||j===0||j===m-1)return 0;
      const row=font[code[8-Math.floor(i/4)]][j-1];
      return row&(1<<(i%4-1))?.4:0;
    }
    const a=at(7,7),b=at(43,7),center=at(25,25);
    for(let i=0;i<n;i++){
      tri(center,p(i+1,0),p(i,0));
      tri(a,p(i,m),p(i+1,m));
    }
    tri(a,p(n,m),b);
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
}
