// Bambu Studio · resources/profiles/BBL/filament/filaments_color_codes.json
// Ordre de les categories del taller. El número identifica el to, no la ranura.
const catalogue=[
  ['#E8DBB7','Desert Tan','11401'],
  ['#56B7E6','Sky Blue','11603'],
  ['#61C680','Grass Green','11500'],
  ['#9B9EA0','Ash Gray','11102'],
  ['#68724D','Dark Green','11501'],
  ['#CBC6B8','Bone White','11103'],
  ['#B15533','Terracotta','11203'],
  ['#FFFFFF','Ivory White','11100']
];
export const matte=catalogue.map(([hex])=>hex);
export const legacy=['#D9B47C','#389CC1','#508851','#9B9490','#245b42','#faf0cb','#c05d3e','#FFFFFF'];
export const matteName=color=>{
  const entry=catalogue.find(([hex])=>hex===color.toUpperCase());
  return entry?entry[1]+' '+entry[2]:'';
};
export const spoolLabel=color=>[matteName(color),color.toUpperCase()].filter(Boolean).join(' · ');
