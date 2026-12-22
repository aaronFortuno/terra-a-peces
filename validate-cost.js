import assert from 'node:assert/strict';
import {estimate,grams,measure,tileMeasure,trayModules,overviewMeasures} from './print-cost.js';
import {landscape} from './landscape.js';
import {geometry,surface,mesh} from './mesh.js';
import {skin} from './cover.js';
import {overview} from './world-mesh.js';
import {intervals} from './sizes.js';
import {tray} from './tray.js';

// Comprovació independent per tetraedres sobre els triangles exportats.
function solidVolume(p){
  let sum=0;
  for(let i=0;i<p.length;i+=9){
    const [a,b,c,d,e,f,g,h,j]=p.subarray(i,i+9);
    sum+=a*(e*j-f*h)+b*(f*g-d*j)+c*(d*h-e*g);
  }
  return sum/6;
}
const close=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b);
const opt={density:1.24,price:20,purge:25,infill:20,shell:1};
const cube={volume:1000,area:600};
close(grams(cube,opt),.8432);
close(grams(cube,{...opt,infill:100}),1.24);
close(grams(cube,{...opt,infill:0}),.744);
close(grams(cube,{...opt,shell:5}),1.24);
const mods=trayModules(5,3,{cols:2,rows:2,side:70,gap:.1,divider:1});
assert.deepEqual(mods.map(m=>m.count),[2,2,1,1]);
assert.equal(mods.reduce((n,m)=>n+m.w*m.h*m.count,0),15);
for(const m of mods)close(m.shape.volume,solidVolume(tray(m.w,m.h,.1,1,70)));
const a=estimate([cube,cube],[],opt),b=estimate([cube,cube],mods,opt);
close(a.total,2.108);close(a.waste,b.waste);close(b.total-a.total,b.trays);
close(b.cost,b.total*.02);
assert.equal(estimate([cube],mods,{...opt,price:0,purge:0}).cost,0);

for(const side of [50,60,70]){
  const board=landscape('island',8,8,1,'mixed',48,'regional',side);
  const {position,faces,count}=overview(board,8,12,4);
  const light=overviewMeasures(position,faces,count,side);
  for(const i of [8,9,10,11,25,36]){
    const tile=board.tiles[i],g=geometry(tile,intervals(tile),skin);
    for(let k=2;k<g.positions.length;k+=3)g.positions[k]+=skin;
    const m=tileMeasure(surface(g),g.walls,4*side*skin);
    const triangles=mesh(tile),reference=solidVolume(triangles);
    assert(reference>0);
    close(m.volume,reference,.02);
    close(m.area,measure(triangles).area,.02);
    if(i<12){
      const simple=light[i-8];
      assert(simple.area>=2*side*side-.1);
      assert(Math.abs(simple.volume/reference-1)<.25);
    }
  }
}
console.log('Cost · Volums de 18 peces, safates parcials, vista simplificada, farciment i purga correctes');
