import {noise} from './water.js';

// Els camps es mesuren en peces. En un format llarg hi caben més
// regions, en comptes d'estirar una sola serralada de punta a punta.
export function surprise({nx,ny,seed,side,scale}){
  let state=(seed^0x75a4c921)>>>0;
  const roll=()=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return state/4294967296;
  };
  const x0=roll()*320,y0=roll()*320,angle=roll()*Math.PI*2;
  const a=Math.cos(angle),b=Math.sin(angle);
  const reach=({local:7,regional:5.7,continental:4.5})[scale]*50/side;
  const coastal=roll(),inland=coastal<.2,sea=inland?0:.08+roll()*.34;
  const alpine=.055+roll()*.105,low=.43+roll()*.26;
  const cells=Array.from({length:nx*ny},(_,i)=>{
    const x=i%nx,y=Math.floor(i/nx);
    const u=x0+(x*a-y*b)/reach,v=y0+(y*a+x*b)/reach;
    const w=u+.29*noise(v*1.1,u*.9),h=v+.28*noise(u*1.1,v*1.3);
    const coast=noise(w*.71,h*.86)+.36*noise(h*1.6,w*1.75)+.11*noise(u*4,v*4);
    const belt=noise(w*.94,h*1.5)+.28*noise(h*2.7,w*1.35);
    const range=.52*coast+.78*belt+.22*(1-Math.abs(noise(u*2.5,v*2.8)));
    return {i,coast,range};
  });
  const land=Array(cells.length).fill(0);
  // El nivell del mar i les proporcions de plana i carena canvien amb
  // la llavor. Els màxims locals de la mateixa franja comparteixen cota.
  const dry=cells.sort((a,b)=>a.coast-b.coast).slice(Math.round(sea*cells.length));
  dry.sort((a,b)=>b.range-a.range);
  for(const [j,{i}] of dry.entries())
    land[i]=j<Math.round(dry.length*alpine)?3:j<dry.length*(1-low)?2:1;
  // Evitem que un massís aïllat salti directament del mar a l'alta muntanya.
  for(const {i} of dry){
    if(land[i]!==3)continue;
    const near=[i>=nx?i-nx:-1,i%nx?i-1:-1,i+nx,i%nx<nx-1?i+1:-1];
    if(near.some(k=>land[k]===0))land[i]=2;
    else for(const k of near)if(land[k]===1)land[k]=2;
  }
  return land;
}
