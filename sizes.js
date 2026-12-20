// Costat físic en mm. Les peces antigues mantenen la graella de 80 intervals.
export const sides=[50,60,70];
// Mida inicial del taller. Els arxius antics sense mida continuen sent de 50 mm.
export const defaultSide=70;
export const maxTiles=240;
// Marge de context per desplaçar el retall fins i tot en un tauler de 24 files.
export const validContext=(nx,ny)=>[nx,ny].every(n=>Number.isInteger(n)&&n>=4&&n<=48)&&nx*ny<=960;
export const sideOf=item=>item.side??item.tiles?.[0]?.side??50;
export const intervals=item=>sideOf(item)*8/5;
export const perPlate=item=>Math.min(4,Math.floor(260/(sideOf(item)+4)));
export const kmPerTile=(km,side)=>km*side/50;
export function sizeError(nx,ny){
  if(![nx,ny].every(n=>Number.isInteger(n)&&n>=4&&n<=24))return 'Tria entre 4 i 24 peces per costat.';
  if(nx*ny>maxTiles)return 'El màxim és de '+maxTiles+' peces. Amb '+nx+' columnes pots fer fins a '+Math.floor(maxTiles/nx)+' files.';
  return '';
}
