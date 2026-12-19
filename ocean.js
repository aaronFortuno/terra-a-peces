export const adjacent=(a,b,nx=6)=>Math.abs(a%nx-b%nx)+Math.abs(Math.floor(a/nx)-Math.floor(b/nx))===1;
export function ocean(board){
  const {nx,ny,land}=board,open=new Set();
  for(let i=0;i<land.length;i++)if(!land[i]&&(i<nx||i>=nx*(ny-1)||i%nx===0||i%nx===nx-1))open.add(i);
  for(const i of open)for(const j of [i-1,i+1,i-nx,i+nx])
    if(land[j]===0&&adjacent(i,j,nx))open.add(j);
  return open;
}
