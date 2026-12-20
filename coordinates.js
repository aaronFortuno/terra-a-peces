// La graella de l'editor comença sempre a A1. La generació conserva
// l'origen i el pas d'indexació del tauler anterior a la primera ampliació.
export function readFrame({x,y,stride}={}){
  if(![x,y,stride].every(Number.isInteger)||Math.abs(x)>100000||Math.abs(y)>100000||
     stride<4||stride>24)throw Error('Origen del tauler invàlid.');
  return {x,y,stride};
}

export function previousIndex(before,after,t){
  const c=t.c+(after.frame?.x??0)-(before.frame?.x??0);
  const r=t.r+(after.frame?.y??0)-(before.frame?.y??0);
  return c<0||r<0||c>=before.nx||r>=before.ny?-1:r*before.nx+c;
}

// Vista d'una peça en coordenades de generació. No modifiquem el graf de
// l'editor ni els punts que comparteixen els dos costats d'una mateixa junta.
export function worldTile(tile){
  if(!tile.frame)return tile;
  const {frame:{x,y},...t}=tile;
  if(t.fullZone){t.zone=t.fullZone;delete t.fullZone}
  return translateTile(t,x,y);
}

export function translateTile(t,x,y){
  if(!x&&!y)return t;
  t={...t};
  t.c+=x;t.r+=y;
  const move=([u,v,...rest])=>[u+x,v+y,...rest];
  const shift=paths=>paths.map(pair=>pair.map(move));
  const h=t.hydro;
  t.hydro={...h,anchors:h.anchors.map(move),segments:shift(h.segments)};
  if(h.fan)t.hydro.fan=move(h.fan);
  if(t.zone)t.zone={...t.zone,x:t.zone.x+x,y:t.zone.y+y};
  if(t.lake)t.lake={...t.lake,segments:shift(t.lake.segments)};
  return t;
}
