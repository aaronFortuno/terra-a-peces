// Cotes de la làmina d'aigua (mm) als contactes modulars, ordenades
// de la desembocadura a la capçalera. L'índex imprès comença per l'1.
export const stages=[4.95,5.85,6.8,9,11.25,14,16,19,21.5];
export function stageHeight(z){
  return stages.reduce((best,h)=>Math.abs(z-h)<Math.abs(z-best)?h:best);
}
export const halfWidth=z=>z>=10?.018:z>=6?.027:.034;
const defaults=[0,1,1,1,3,5,5,5,6,6,8,1,1,1,1,5,5];
export function stageMark(number,z){
  const n=stages.indexOf(z)+1;
  return n===defaults[number]?'':String(n);
}
export function readStage(code){
  const m=code.match(/[↑↓](\d?)G?$/);
  return m?stages[(Number(m[1])||defaults[parseInt(code)])-1]:undefined;
}
