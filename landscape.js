import {surprise,surpriseRegions,placeDeserts} from './surprise.js';
import {worldTile,readFrame} from './coordinates.js';
import {mouthSurface} from './mouth.js';
import {coastalDetail,shoreNames} from './coast.js';
import {populate,normalDensity,readDensity} from './networks.js';
import {preferLand} from './detours.js';
import {validForm} from './glacial.js';
import {scales} from './places.js';
import {sea} from './land.js';
import {fjordSide,reliefProfile} from './landforms.js';
import {solve,example,ocean} from './hydrology.js';
import {noise,rock,channel} from './water.js';
import {palette} from './cover.js';
import {matte} from './matte.js';
import {landform} from './biomes.js';
import {zoneHeight,convertZone,selectionBox} from './zones.js';
import {lakeSurface} from './lake.js';
import {fjordHeight} from './inlets.js';
import {modularGround,passHeight} from './modular.js';
import {terraces} from './terraces.js';
import {landscapesByScale} from './scales.js';

export const landscapes={mixed:'Sorpresa',island:'Illa',peninsula:'Península',continent:'Continent',mountains:'Alta muntanya'};
import {sizeError,sides,validContext} from './sizes.js';
import {worldRecipe} from './world-config.js';
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const mix=(a,b,t)=>a+(b-a)*t;
const types=Object.keys(landscapes).slice(1);
export const sceneType=b=>b.style==='mixed'&&b.version<25?types[b.seed%types.length]:b.style;

// Les cotes de control es troben als centres de les peces. Les vores del
// continent continuen fora del tauler. Només les illes es tanquen amb mar.
function generate(b){
  const {nx,ny,seed}=b,type=sceneType(b);
  if(type==='mixed')return surprise(b);
  const a=seed%233,bias=seed%41;
  return Array.from({length:nx*ny},(_,i)=>{
    let x=2*(i%nx+.5)/nx-1,y=2*(Math.floor(i/nx)+.5)/ny-1;
    for(let n=0;n<(seed>>>2)%4;n++)[x,y]=[y,-x];
    const rough=rock(1.3*x+a,1.3*y+bias);
    const ridge=1-Math.abs(noise(x*2.3+bias,y*2.1+a));
    const distance=Math.hypot(x,y);
    let z;
    if(type==='island'){
      const border=i%nx===0||i%nx===nx-1||i<nx||i>=nx*(ny-1);
      if(border)return 0;
      z=.82-distance+.24*rough;
      if(distance<.42)z=Math.max(z,.4);
    }else if(type==='peninsula'){
      z=.42-Math.abs(y-.17*Math.sin(4*x+bias))-.22*x+.18*rough;
      if(x>.7)return 0;
    }else if(type==='continent')z=.51-.8*x+.32*rough+.22*y;
    else return ridge+.35*rough>.77?3:2;
    if(z<0)return 0;
    const elevation=z*.87+.3*ridge+.23*rough;
    return elevation>.95?3:elevation>.54?2:1;
  });
}
function validateSize(nx,ny,seed,version,side,context){
  if((context?!validContext(nx,ny):sizeError(nx,ny))||!sides.includes(side)||version<23&&(nx>12||ny>12||side!==50)||
    !Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('Mida o llavor invàlida');
}
export function landscape(preset='random',nx=8,ny=8,seed=1,style='mixed',version=36,scale='regional',side=50,autoNetwork=true,density=normalDensity,modular=version>=21,context=false){
  if(preset==='island'){nx=ny=8;style='island'}
  if(preset==='basin'){nx=6;ny=4;style='continent'}
  validateSize(nx,ny,seed,version,side,context);
  return generateBoard(preset,nx,ny,seed,style,version,scale,side,autoNetwork,density,modular,context);
}

// Via separada del lector de taulers i dels codis portàtils de 240 peces.
export function worldLandscape(input){
  const recipe=worldRecipe(input);
  const {nx,ny,seed,style,scale,side,autoNetwork,density}=recipe;
  const b=generateBoard('random',nx,ny,seed,style,48,scale,side,autoNetwork,density,true,false);
  b.worldRecipe=recipe;
  return b;
}

function generateBoard(preset,nx,ny,seed,style,version,scale,side,autoNetwork,density,modular,context){
  if(!Object.hasOwn(landscapes,style)||!['island','random','basin'].includes(preset))throw Error('Paisatge desconegut');
  const board={version,preset,nx,ny,seed,style,routes:[]};
  if(version>=23)board.side=side;
  if(version>=6)Object.assign(board,{forest:true,colors:version>=47?matte.slice(0,4):[...palette],exits:{}});
  if(version>=7)Object.assign(board,{scale,roads:[],towns:{}});
  if(version>=9)board.bridges=true;
  if(version>=24)board.tunnels=true;
  if(version>=46)board.followCoast=true;
  if(version>=47){board.fields=4;board.foot='S1C';board.codeVersion=2}
  if(version>=12)board.details={streams:true,farms:true,paths:true};
  if(version>=44){
    for(const k of ['paths','farms']){
      const value=style==='mixed'&&autoNetwork?density[k]??2:2;
      if(![0,1,2,3].includes(value))throw Error('Densitat local invàlida');
      board.details[k]=value;
    }
  }
  if(version>=13)board.zones=[];
  if(version>=14)board.modular=modular;
  if(version>=15)board.engrave=true;
  const kinds={};
  if(preset==='island'){
    board.land=['00000000','00111000','01222110','01233210','01232210','01122100','00111000','00000000'].join('').split('').map(Number);
    board.routes=[[27,26,25,24],[18,26],[28,20,12,4],[36,37,38,39],[35,43,51,59]];
    Object.assign(kinds,{24:'delta',4:'estuari',39:'estuari',59:'delta',20:'cascada',43:'estanyol',37:'meandre'});
    if(version>=7){
      kinds[28]='capcalera';
      board.towns={17:'village',41:'city',44:'village',30:'city',21:'village'};
      if(version>=13)board.towns[30]='metro';
      board.roads=[[17,25],[25,33],[33,41],[41,42],[42,50],[50,51],[51,52],[44,52],
        [44,45],[37,45],[29,37],[29,30],[22,30],[21,22]];
    }
  }else if(preset==='basin'){
    board.land=Array.from({length:24},(_,i)=>[3,3,2,1,1,0][i%6]);
    board.routes=example();
    Object.assign(kinds,{1:'cascada',7:'estanyol',8:'embassament',15:'llacada',16:'meandre',18:'estanyol'});
    if(version>=7){
      kinds[0]='capcalera';
      board.towns={9:'village',22:'city'};
      board.roads=[[9,10],[10,16],[16,22],[21,22]];
    }
  }else board.land=generate(board);
  if(version>=17){
    board.summits={};
    if(preset==='random'&&['mixed','mountains'].includes(sceneType(board))){
      const high=board.land.flatMap((h,i)=>h===3?[i]:[]);
      const count=Math.min(high.length,Math.max(2,Math.round(nx*ny/(sceneType(board)==='mixed'?24:10))));
      for(let j=0;j<count;j++){
        const i=high[(seed+Math.floor(j*high.length/count))%high.length];
        board.summits[i]=j%2?'ridge':'peak';
      }
    }
  }
  board.tiles=board.land.map((_,i)=>({c:i%nx,r:Math.floor(i/nx),seed,basin:true,revision:version,edges:[],
    variant:1+((i*7+seed)%15),kind:kinds[i]}));
  if(version>=26&&style==='mixed'&&autoNetwork){
    board.autoNetwork=true;
    if(version>=27)board.density=readDensity(density);
    populate(board);
  }
  solve(board);
  if(version>=36&&style==='mixed'&&board.modular){
    board.zones=surpriseRegions(board,landscapeSampler);
    if(board.zones.length)solve(board);
  }
  if(version>=40&&style==='mixed'&&!context&&placeDeserts(board))solve(board);
  if(version>=44&&board.autoNetwork&&board.modular&&preferLand(board))solve(board);
  return board;
}

// El mateix massís de la llavor 42. Només s'hi editen les formes interiors
// i es tracen les conques amb les mateixes opcions que ofereix el taller.
export function glacialExample(version=35,side=50){
  const b=landscape('random',8,8,42,'mountains',version,'regional',side);
  b.modular=true;
  b.routes=[[27,35,43,51,59],[34,35]];
  b.exits={59:{side:'sud',mode:'valley'}};
  Object.assign(b.summits,{19:'cirque',27:'tarn',34:'tarn',35:'valley',43:'tarn',51:'valley',59:'valley'});
  b.tiles[51].kind='cascada';
  solve(b);
  if(version>=20)return convertZone(b,selectionBox(b,[35,36,37,43,44,50,51]),'lake');
  return version>=19?convertZone(b,{x:3,y:5,w:2,h:2},'lake'):b;
}

// Mateix massís i mateixes formes que pot dibuixar l'usuari. Els llacs
// comparteixen una xarxa i les cotes les resol el motor de conques.
export function terraceExample(version=35,side=50){
  const b=landscape('random',8,8,42,'mountains',version,'regional',side);
  b.routes=[[4,12,20,28,36,35,43,51,59],[27,35],[34,35]];
  b.exits={59:{side:'sud',mode:'valley'}};
  Object.assign(b.summits,{4:'tarn',19:'cirque',20:'valley',27:'tarn',34:'tarn',35:'valley',36:'valley',59:'valley'});
  solve(b);
  return terraces(b,[12,13,28,29,30,43,44,50,51,52]);
}

// Cinc formes reproduïbles amb els pinzells i un sol riu de muntanya.
export function regionalExample(version=36,side=50){
  const b=landscape('random',8,6,42,'mountains',version,'regional',side);
  b.land=['00222111','00232321','00233222','02222223','01222223','00111222'].join('').split('').map(Number);
  b.summits={5:'volcano',14:'plateau',38:'fluvial'};
  b.routes=[[39,38,37,36,35,34,33,32]];
  b.tiles[39].kind='font';
  b.zones=[{x:1,y:0,w:4,h:3,kind:'fjord'},{x:2,y:3,w:4,h:3,kind:'gorge'}];
  solve(b);
  return b;
}

export function landformsExample(){
  const b=landscape('random',6,4,42,'mountains',34);
  b.land=['022111','002121','012223','011122'].join('').split('').map(Number);
  b.summits={3:'volcano',7:'fjord',10:'plateau',14:'gorge',16:'fluvial'};
  b.routes=[[17,16,15,14,13,12]];
  b.tiles[17].kind='font';
  b.tiles[12].kind='estuari';
  solve(b);
  return b;
}

export function restoreLandscape(raw,context=false){
  const {preset,nx,ny,seed,style,land,tiles,routes}=raw;
  const b=landscape(preset,nx,ny,seed,style,raw.version,raw.scale,raw.side,false,normalDensity,false,context);
  // La geometria de la cara inferior es versiona a part del paisatge.
  if(raw.foot!==undefined){
    if(raw.version<47||!['S1','S1C','P1','P1C'].includes(raw.foot))throw Error('Base incompatible.');
    b.foot=raw.foot;
  }else delete b.foot;
  if(raw.codeVersion===undefined)delete b.codeVersion;
  else if(raw.version<47||raw.codeVersion!==2||!b.foot)throw Error('Versió de codi incompatible.');
  if(raw.frame)b.frame=readFrame(raw.frame);
  if(raw.version>=26&&style==='mixed'){
    if(raw.autoNetwork!==undefined&&typeof raw.autoNetwork!=='boolean')throw Error('Opció de xarxes invàlida');
    if(raw.autoNetwork)b.autoNetwork=true;
    if(b.autoNetwork&&raw.version>=27)b.density=readDensity(raw.density??normalDensity);
  }
  if(raw.version>=6){
    const {forest,colors,exits}=raw;
    if(typeof forest!=='boolean'||!Array.isArray(colors)||colors.length!==4||
      !colors.every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c))||
      !exits||typeof exits!=='object'||Array.isArray(exits))throw Error('Acabats o sortides invàlids');
    Object.assign(b,{forest,colors,exits});
  }
  if(nx!==b.nx||ny!==b.ny||seed!==b.seed||style!==b.style||preset!==b.preset||
     !Array.isArray(land)||land.length!==nx*ny||!land.every(n=>[0,1,2,3].includes(n))||
     !Array.isArray(tiles)||tiles.length!==nx*ny)throw Error('Tauler invàlid');
  if(raw.version>=7)Object.assign(b,{scale:raw.scale,roads:raw.roads,towns:raw.towns});
  if(raw.version>=46){
    if(typeof raw.followCoast!=='boolean')throw Error('Opció de carretera costanera invàlida');
    b.followCoast=raw.followCoast;
  }
  if(raw.version>=47){
    if(raw.initial){
      const {nx,ny,preset}=raw.initial;
      if(!raw.frame||sizeError(nx,ny)||!['island','basin','random'].includes(preset))throw Error('Origen invàlid');
      b.initial={preset,nx,ny};
    }
    if(!Number.isInteger(raw.fields)||raw.fields<0||raw.fields>16)throw Error('Límit de conreus invàlid');
    b.fields=raw.fields;
  }
  if(raw.version>=9){
    if(typeof raw.bridges!=='boolean')throw Error('Opció de ponts invàlida');
    b.bridges=raw.bridges;
  }
  if(raw.version>=24){
    if(typeof raw.tunnels!=='boolean')throw Error('Opció de túnels invàlida');
    b.tunnels=raw.tunnels;
  }
  if(raw.version>=12)for(const key of Object.keys(b.details)){
    const level=raw.version>=44&&key!=='streams';
    if(level?![0,1,2,3].includes(raw.details?.[key]):typeof raw.details?.[key]!=='boolean')
      throw Error('Detalls locals invàlids');
    b.details[key]=raw.details[key];
  }
  b.land=land;b.routes=routes;
  if(raw.version>=13)b.zones=raw.zones;
  if(raw.version>=14){
    if(typeof raw.modular!=='boolean')throw Error('Encaix invàlid');
    b.modular=raw.modular;
  }
  if(raw.version>=15){
    if(typeof raw.engrave!=='boolean')throw Error('Gravat invàlid');
    b.engrave=raw.engrave;
  }
  if(raw.version>=17){
    const s=raw.summits;
    if(!s||typeof s!=='object'||Array.isArray(s)||Object.entries(s).some(([i,k])=>
      String(+i)!==i||!validForm(raw.version,land[i],k)))throw Error('Cims invàlids');
    b.summits=s;
  }
  b.tiles.forEach((t,i)=>{
    const {variant,kind}=tiles[i];
    if(!Number.isInteger(variant)||variant<1||variant>15)throw Error('Variant invàlida');
    t.variant=variant;t.kind=kind;
    if(tiles[i].coverPaint!==undefined){
      if(raw.version<47||!['wood','crop','grass'].includes(tiles[i].coverPaint))throw Error('Coberta invàlida');
      t.coverPaint=tiles[i].coverPaint;
    }
    if(raw.version>=45&&tiles[i].coastRoad===true)t.coastRoad=true;
    if(b.frame&&tiles[i].singleBeach===true)t.singleBeach=true;
    if(raw.version>=28&&tiles[i].shore!==undefined){
      const {shore}=tiles[i];
      if(typeof shore!=='string'||!Object.hasOwn(shoreNames,shore))throw Error('Forma de costa invàlida');
      t.shore=shore;
    }
  });
  solve(b);
  if(b.tiles.some((t,i)=>t.kind!==tiles[i].kind))throw Error('Forma incompatible');
  return b;
}

export function checkPaint(board,i,level,summit=null){
  if(summit&&!validForm(board.version,level,summit))throw Error('Forma de muntanya incompatible');
  if(summit==='fjord'&&(!ocean(board).has(i)||fjordSide(board.tiles[i])<0))
    throw Error('Per fer un fiord, tria una peça de mar modular tocant a terra, amb sortida al mar i sense desembocadura.');
  if(board.tiles[i].zone)throw Error('Recupera primer el terreny des de «Regió».');
  if(board.tiles[i].seaway||!level&&board.tiles[i].landings)throw Error('Retira primer el pont marítim amb «Vies».');
  if(!level&&(board.tiles[i].town||board.tiles[i].links?.length))throw Error('Retira primer la població i les carreteres d’aquesta peça.');
  if(board.routes.some(path=>path.includes(i))&&(!level||!board.land[i]))
    throw Error('Retira primer el curs que passa per aquesta peça.');
}

export function paint(board,i,level,summit=null){
  checkPaint(board,i,level,summit);
  return applyPaint(board,new Map([[i,{level,summit}]]));
}

// Les peces es validen sobre el tauler de partida. Resolem una sola
// vegada el conjunt perquè l’ordre del gest no alteri la línia de costa.
export function applyPaint(board,changes){
  const next=structuredClone(board);
  for(const [i,{level,summit,coverPaint}] of changes){
    delete next.tiles[i].coverPaint;
    if(coverPaint){
      if(coverPaint!=='auto')next.tiles[i].coverPaint=coverPaint;
      continue;
    }
    next.land[i]=level;
    if(next.summits){
      if(summit)next.summits[i]=summit;
      else delete next.summits[i];
    }
  }
  try{solve(next)}catch{throw Error('Deixa la desembocadura connectada al mar o retira primer el riu.')}
  return next;
}

// Les arestes apunten cap als vèrtexs alts del massís. El soroll es
// calcula al llarg de la carena i les cotes d'encaix no es desplacen.
// La divisòria es traça des de cada coll fins a un nucli descentrat.
// Les ondulacions s'esvaeixen als extrems, tant en un revolt com en una bifurcació.
function alpineSpine(t,seed,peak,shift,c,s){
  const cx=.5+.088*Math.sin(seed)-s*shift,cy=.5+.092*Math.cos(seed*3)+c*shift;
  const top=(peak?46:36)+2*Math.sin(1.7*seed);
  const arms=[];
  for(const [d,edge] of t.rim.edges.entries())if(edge.pass){
    const x=[.5,1,.5,0][d],y=[0,.5,1,.5][d],dx=cx-x,dy=cy-y,length=Math.hypot(dx,dy);
    arms.push({x,y,c:dx/length,s:dy/length,length,phase:seed+d*3.7});
  }
  if(!arms.length&&!peak)return null;
  return (u,v,z)=>{
    const m=Math.min(u,v,1-u,1-v);
    if(m<=0)return z;
    const x=u-cx,y=v-cy,a=x*c+y*s,b=y*c-x*s;
    const crags=noise(12*a+seed,9*b)+.4*noise(26*a,31*b+seed);
    const spur=Math.abs(b+.044*noise(6*a,seed)-.028*Math.sin(9*a));
    let target=top-Math.hypot(49*a,81*spur);
    for(const arm of arms){
      const U=u-arm.x,V=v-arm.y;
      const p=clamp((U*arm.c+V*arm.s)/arm.length);
      const weight=4*p*(1-p);
      const bend=weight*(.055*Math.sin(arm.phase+4*p)+.028*crags);
      const d=Math.hypot(U-p*arm.length*arm.c+bend*arm.s,V-p*arm.length*arm.s-bend*arm.c);
      const crest=mix(passHeight,top,p)+weight*1.9*Math.sin(arm.phase+12*p);
      target=Math.max(target,crest-62*d);
    }
    const weight=smooth(m/.155);
    return z+weight*Math.max(0,target+2.25*crags-z);
  };
}

function summitProfile(t){
  if(t.revision<31||!t.rim||t.zone||t.revision===31&&(t.hydro.segments.length||t.links.length)||
     (t.summit!=='peak'&&t.summit!=='ridge'))return null;
  const seed=t.variant+17*t.c+3*t.r+t.seed%37;
  const peak=t.summit==='peak',near=t.hydro.near;
  const heights=t.rim.edges.map((e,i)=>e.a+near[[0,2,8,6][i]]);
  const bias=heights[0]+heights[2]-heights[1]-heights[3];
  const sign=Math.sign(bias)||(Math.sin(seed)>0?1:-1);
  const angle=sign*(Math.PI/4+.22*Math.sin(2.4*seed));
  const c=Math.cos(angle),s=Math.sin(angle);
  const offset=.095*Math.cos(seed),nose=.145*Math.sin(3*seed);
  const fork=Math.cos(5*seed)>0?1:-1;
  // Desplacem la divisòria cap al flanc lliure. La llera i la rasant
  // es resolen després, cadascuna amb les cotes dels seus propis ports.
  const modern=t.revision>=32;
  let shift=0;
  if(modern){
    let pressure=0;
    for(const [i,e] of t.rim.edges.entries()){
      const projection=[-c,-s,c,s][i];
      pressure+=projection*((e.road?.8:0)+(e.river!==null?1:0));
    }
    const occupied=t.hydro.segments.length||t.links.length;
    shift=occupied?(Math.abs(pressure)<.2?fork*.145:-Math.sign(pressure)*.15):0;
  }
  if(t.revision>=42){
    const spine=alpineSpine(t,seed,peak,shift,c,s);
    if(spine)return spine;
  }
  return (u,v,z)=>{
    const edge=Math.min(u,v,1-u,1-v);
    if(edge<=0)return z;
    const x=u-.5,y=v-.5,a=x*c+y*s,b=y*c-x*s;
    const crags=noise(13*a+seed,9*b)+.43*noise(31*a,23*b+seed);
    const bend=offset+.071*noise(5*a,seed)+.022*crags;
    const along=a-nose,across=b-bend;
    const shoulder=1.5*Math.cos(23*a+seed)+.82*Math.sin(41*a+seed);
    const spine=peak?17-24*Math.abs(along):13-22*along*along;
    const crest=spine+shoulder-(peak?52:46)*Math.abs(across);
    // Un contrafort secundari obre una coma en un vessant i allarga
    // la neu cap a un coll, amb una alçada inferior a la del pic.
    const branch=11-24*Math.abs(along+.09)-41*Math.abs(across-fork*(along+.03)*.74);
    const rise=Math.max(crest,branch)+2.35*crags;
    if(modern){
      // Una talaia fora de centre i una segona aresta deixen una coma
      // més baixa dins de la peça. El pes nul a la junta conserva els girs.
      const cross=across-shift+.045*Math.sin(7*a+seed);
      const rib=along+.065*noise(6*cross,seed);
      const main=(peak?17.4-26*Math.abs(rib):13.2-23*rib*rib)+shoulder
        -(peak?51:44)*Math.abs(cross);
      const spur=12.3-20*Math.abs(rib+.13)-42*Math.abs(cross-fork*(rib+.025)*.83);
      const saddle=12.2-34*Math.abs(rib-.235)-46*Math.abs(cross+fork*.065);
      const height=Math.max(main,spur,saddle)+2.4*crags;
      // Evitem una rasa paral·lela als encaixos alts. Als flancs,
      // la neu s'endinsa d'acord amb el plec que ja porta el massís.
      const hollow=2.8*smooth((Math.abs(cross)-.09)/.25);
      const high=smooth((z-16)/7);
      const rise=Math.max(-2.2,Math.min(17,height))-hollow-.24*(z-16);
      const flank=1.6*noise(4*a+seed,4*b)+.65*crags;
      const w=smooth(edge/(.18+.055*noise(3*a+seed,3*b)));
      const taper=smooth(edge/.36);
      const gain=Math.max(0,rise)+Math.min(0,rise)*taper*(1-.82*high);
      return Math.max(sea+.5,z+w*(gain+flank));
    }
    const weight=smooth(edge/.21);
    return z+weight*(Math.max(-2.8,Math.min(17,rise))-.3*(z-16));
  };
}

// El relleu alpí es fon amb la muntanya abans de la franja d’encaix.
// La carena serpenteja amb el gra de la roca i concentra els cims a l’interior.
function alpine(t,u,v,z){
  const weight=t.revision>=19?smooth(16*u*v*(1-u)*(1-v)*1.5):smooth((Math.min(u,v,1-u,1-v)-.07)/.19);
  if(!weight)return z;
  const seed=t.variant+17*t.c+3*t.r+t.seed%37,angle=seed*2.4;
  const shift=t.revision>=19?1.9:1;
  const x=u-.5+.075*shift*Math.sin(seed),y=v-.5+.095*shift*Math.cos(seed);
  const a=x*Math.cos(angle)+y*Math.sin(angle),b=y*Math.cos(angle)-x*Math.sin(angle);
  const lateral=b+.055*noise(7*a,seed)+.03*Math.sin(13*a+seed);
  const ribs=noise(14*a+seed,9*b)+.45*noise(29*a,19*b+seed);
  const rise=t.summit==='peak'?
    17-44*Math.hypot(.84*a,lateral)+1.4*Math.cos(5*Math.atan2(lateral,a)+seed)*smooth(Math.hypot(a,b)*12):
    13-38*Math.abs(lateral)-46*a*a+2.1*Math.cos(33*a+seed);
  return z+weight*Math.max(0,Math.min(17,rise+1.9*ribs));
}

// Interpolació comuna a banda i banda de cada unió. El soroll és global i
// s'atenua prop dels centres per conservar les decisions de l'editor.
export function landscapeSampler(t){
  t=worldTile(t);
  const {near,anchors,segments,fan}=t.hydro;
  const detailFactor=t.scale?scales[t.scale].relief:1;
  const base=t.revision>=9?landscapesByScale[t.scale]:null;
  const profile=t.side>50?{...base,frequency:base.frequency*t.side/50}:base;
  const glacial=!t.zone&&['valley','cirque','tarn'].includes(t.summit);
  const pool=t.lake?lakeSurface(t,noise):null;
  const mouth=t.hydro.mouth;
  const summit=summitProfile(t)??reliefProfile(t,noise);
  const flow=mouth&&!mouth.upper?null:((t.lake?.segments??segments).length||glacial?channel(t,profile):null);
  const ox=t.seed%173,oy=(t.seed>>>8)%127;
  const sample=(u,v)=>{
    const x=t.c+u,y=t.r+v,k=(u<.5?0:1)+(v<.5?0:3);
    const a=near[k],b=near[k+1],c=near[k+3],d=near[k+4];
    const fx=smooth(u<.5?u+.5:u-.5),fy=smooth(v<.5?v+.5:v-.5);
    const blend=(a,b,c,d)=>mix(mix(a,b,fx),mix(c,d,fx),fy);
    const h=rock(x+ox,y+oy)*detailFactor,detail=noise(x*5+oy,y*5-ox)*detailFactor;
    const land=blend(Math.sign(a),Math.sign(b),Math.sign(c),Math.sign(d));
    let coast=land-.42+.15*h+.072*detail;
    if(t.rim&&t.revision>=15&&land>0&&land<1){
      // Variació local del contorn, sense desplaçar les connexions.
      const shift=t.variant*11+ox;
      const headland=noise(2.6*x+shift,2.6*y+oy);
      const inlet=noise(6*x+oy,6*y+shift);
      coast+=4*land*(1-land)*(.24*headland+.095*inlet);
    }
    const elevation=blend(a,b,c,d);
    const local=smooth(16*u*(1-u)*v*(1-v))*noise(u*4+t.variant,v*4)*detailFactor;
    const ridge=1-Math.abs(noise(2.4*x+.28*h+ox,y*2.4+oy));
    const level=Math.max(0,elevation-1);
    let height=6.4+.68*h+.32*local+level*(6.55+1.9*h+2.6*ridge+.96*local);
    let sum=0,weight=0;
    for(const [a,b,z] of anchors){
      const w=Math.max(0,1-((x-a)**2+(y-b)**2)/2.25)**3;
      sum+=z*w;weight+=w;
    }
    if(weight){
      const bed=sum/weight;
      const relief=mix(.85,4.2,smooth((bed-5)/14));
      height=mix(height,bed+relief*(1+.48*h+.38*ridge+.25*local),smooth(2.4*weight));
    }
    if(profile&&coast>0){
      height+=landform(x+ox,y+oy,level,profile);
    }
    let z=sea+smooth(coast/.51)*Math.max(.4,height-sea);
    if(fan){
      // El lòbul de sediments comença a terra i ocupa les dues peces.
      const [a,b,dx,dy,variant]=fan;
      const s=(x-a)*dx+(y-b)*dy;
      const l=dx?y-t.r:x-t.c;
      const center=mix(dx?b-t.r:a-t.c,.5,smooth(s/.43));
      const offset=l-center;
      const spread=.235+.105*smooth((s+.03)/.32)+.03*noise(s*10,variant);
      const reach=.47-.95*offset**2+.044*noise(l*16,variant);
      const silt=smooth((reach-s)/.1)*smooth((spread-Math.abs(offset))/.08)*smooth((s+.38)/.3);
      z=Math.max(z,sea+silt*(.83+.24*noise(l*13,s*12)));
    }
    if(t.zone?.kind==='fjord'){
      z=fjordHeight(t,x,y,z,noise,h=>modularGround(t,u,v,h));
      return [z,z===sea];
    }
    if(t.zone&&!pool&&t.rim?.isle==null)z=zoneHeight(t,x,y,z);
    if(t.rim)z=modularGround(t,u,v,z);
    if(pool){
      const [bed,wet]=pool(u,v,z);
      if(wet)return [bed,true];
      z=bed;
    }
    if(summit)z=summit(u,v,z);
    else if(!t.zone&&(t.summit==='peak'||t.summit==='ridge'))z=alpine(t,u,v,z);
    return flow?flow(u,v,z):[z,z===sea];
  };
  if(t.summit==='fjord'&&summit)return sample;
  if(mouth)return mouthSurface(t,sample,noise);
  return t.revision>=27?coastalDetail(t,sample):sample;
}
