import * as T from 'three';
import {worldView} from './world-view.js';
import {worldSizeError,worldFormat,worldLimit} from './world-config.js';
import {bindDrawing} from './drawing.js';
import {bindTrays} from './tray-ui.js';
import {bindLot} from './lot-ui.js';
import {tileMeasure} from './print-cost.js';
import {bindCost} from './cost-ui.js';
import {bindPlates,describePlan} from './plates-ui.js';
import {bandCollector,layerSpec,layerSummary,guidance,incompatible,windowText} from './print-height.js';
import {blockGeometry,blockSize,trayBlock} from './tray-block.js';
import {createPalette} from './palette.js';
import {startStroke,extendStroke,finishStroke} from './strokes.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {board,sea} from './land.js';
import {newBoard,choices,names,levels,heights,refresh,profiles,available,directions,keys} from './terrain.js';
import {fjordSide,reliefNames} from './landforms.js';
import {desertDistance} from './biomes.js';
import {track} from './analytics.js';
import {setupTour} from './tour.js';
import {setupHelp,miniMap} from './help.js';
import {blueprint,deckPoints} from './blueprint.js';
import {worldTile} from './coordinates.js';
import {alpineNames} from './glacial.js';
import {exposedCore} from './tunnel-cover.js';
import {shoreNames} from './coast.js';
import {normalDensity} from './networks.js';
import {banks,landRoute,replaceBridge} from './detours.js';
import {coastSide,shorePath} from './strand.js';
import {landscape,landscapes,landscapeSampler,sceneType,glacialExample,terraceExample,regionalExample} from './landscape.js';
import {terraces,lakeGroups} from './terraces.js';
import {zoneTypes,bounds,contains,convertZone,selectionBox} from './zones.js';
import {optionsFor,edgeCode,mate} from './fits.js';
import {shuffleViewer,positionTile} from './shuffle-ui.js';
import {fitSheet} from './fit-sheet.js';
import {inventory} from './inventory-ui.js';
import {pieceCode,displayCode} from './piece-code.js';
import {geometry,surface,region,regions,stl,binarySTL} from './mesh.js';
import {flexKey} from './tray.js';
import {courses,pond} from './water.js';
import {exitSides,canAdd,connectShore,finished,coast,setRoutes,example,solve} from './hydrology.js';
import {zipSync,strToU8} from 'fflate';
import {scales,canLink,roadPairs,profileFor} from './places.js';
import {outerLayers} from './layers.js';
import {palette,skin} from './cover.js';
import {landscapesByScale} from './scales.js';
import {coverage,planAMS,validCapacity,defaultCapacity,maxCapacity} from './ams.js';
import {categories,defaults,settings,automatic,namesFor,keepSand} from './filaments.js';
import {matte,matteName,spoolLabel} from './matte.js';
import {bambuProject,bambuBlock,plateLayout} from './bambu.js';
import {finishBoard,serialize,deserialize,sameBoard} from './composition.js';
import {sideOf,intervals,kmPerTile,perPlate,sizeError,defaultSide} from './sizes.js';
import {resizeLandscape,growLandscape,cropLandscape,reuseIndices} from './resize.js';
import {boardActions,growthEdges} from './board-actions.js';
const $=id=>document.getElementById(id);
let ink=true;
const scene=new T.Scene(),stage=$('scene');
const point=new T.Vector3();
function project(x,y,z,w,h){
  point.set(x,y,z).project(camera);
  return Math.abs(point.z)<=1?[(1+point.x)*w/2,(1-point.y)*h/2]:null;
}
const actions=boardActions(stage,project,(index,w,h)=>{
  const obj=group.children[index],path=obj?.children[2]?.geometry.attributes.position;
  const points=[];
  if(path)for(let k=0;k<path.count;k+=4)
    points.push(project(obj.position.x+path.getX(k),obj.position.y+path.getY(k),path.getZ(k),w,h));
  return points;
},()=>{
  sidePanel('edit');$('piecePanel').open=true;
  $('piecePanel').querySelector('summary').focus({preventScroll:true});
});
const perspective=new T.PerspectiveCamera(36,1,.25,16000);
const orthographic=new T.OrthographicCamera(-1,1,1,-1,.25,16000);
let camera=perspective,controls;
const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(2,window.devicePixelRatio));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
stage.append(renderer.domElement);
const sun=new T.DirectionalLight(0xfff4db,2.18);
sun.position.set(-300,140,270);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
sun.shadow.normalBias=.065;
Object.assign(sun.shadow.camera,{near:10,far:1100});scene.add(sun,new T.HemisphereLight(0xe4f6ff,0xd7b589,1.72));
const floor=new T.Mesh(new T.PlaneGeometry(4200,4200),new T.ShadowMaterial({opacity:.2}));
floor.position.z=-.1;floor.receiveShadow=true;scene.add(floor);
const group=new T.Group();scene.add(group);
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.88});
const side=new T.MeshStandardMaterial({color:matte[0],roughness:.95,flatShading:true});
const filament=new T.MeshStandardMaterial({color:0xe9e5d9,roughness:.93,flatShading:true});
const lineMaterial=new T.LineBasicMaterial({color:0x684d2e,opacity:.27,transparent:true});
const baseLines=new T.LineBasicMaterial({color:0x493720,opacity:.65,transparent:true});
const ringMaterial=new T.LineBasicMaterial({color:0xff7d19});
const white=new T.Color(matte[7]);
const ramp=[[4.4,1],[4.6,0],[4.89,0],[6.15,2],[9,4],[14,3],[20,3],[24,7]].map(([z,i])=>[z,new T.Color(matte[i])]);
const printMaterials=categories.map(()=>new T.MeshStandardMaterial({roughness:.92}));
const natural=matte.map((color,i)=>[0,2,3].includes(i)?null:new T.MeshStandardMaterial({color,roughness:.92}));
function shade(z){
  for(let i=1;i<ramp.length;i++){
    const [a,c]=ramp[i-1],[b,d]=ramp[i];
    if(z<=b)return c.clone().lerp(d,Math.max(0,(z-a)/(b-a)));
  }
  return white;
}
let data,active,spread=false,mono=false,solo=null,preset,large,frame=0;
let matching=false,trial=null,matches=[];
// Els avisos pertanyen al visor i segueixen el centre del bloc quan
// es mou la càmera. No afegeixen cap triangle ni cap color al 3MF.
const alerts=$('tileAlerts'),showAlerts=$('showAlerts');
const printerKey='terra-a-peces:printer:v1';
const colorCount=n=>n+(n===1?' color':' colors');
const filamentLabel=n=>n+(n===1?' filament':' filaments');
let slotsAvailable=defaultCapacity,knownPrinter=false,alertsEnabled=true;
let layers=layerSpec();
try{
  const saved=JSON.parse(localStorage.getItem(printerKey));
  if(validCapacity(saved?.capacity)){
    slotsAvailable=saved.capacity;knownPrinter=true;alertsEnabled=saved.alerts!==false;
    $('allowSwaps').checked=saved.swaps!==false;
    layers=layerSpec(saved.height,saved.first);
  }
}catch{/* La tria també funciona sense emmagatzematge persistent. */}
function savePrinter(){
  knownPrinter=true;
  try{localStorage.setItem(printerKey,JSON.stringify({capacity:slotsAvailable,alerts:alertsEnabled,swaps:$('allowSwaps').checked,...layers}))}
  catch{/* En navegació privada la preferència pot durar només aquesta sessió. */}
}
const printerFields=[$('printerCapacity'),$('printerSetting')];
function updateLayers(){
  if(knownPrinter)savePrinter();
  syncMaterials();batchInfo();appearance();
}
$('allowSwaps').onchange=updateLayers;
for(const [key,fields] of [['height',[$('layerHeight'),$('lotHeight')]],['first',[$('layerFirst'),$('lotFirst')]]]){
  for(const field of fields){
    for(let i=4;i<=40;i++)field.add(new Option((i/100).toFixed(2).replace('.',','),i/100));
    field.value=layers[key];
    field.onchange=()=>{
      layers={...layers,[key]:+field.value};
      for(const f of fields)f.value=field.value;
      updateLayers();
    };
  }
}
function setPrinter(n){
  if(!validCapacity(n))return;
  slotsAvailable=n;savePrinter();
  for(const field of printerFields)field.value=n;
  if(data.rocks&&data.rocks!==n||data.fields&&data.fields!==n){
    const next=structuredClone(data);
    if(next.rocks)next.rocks=n;
    if(next.fields)next.fields=n;
    solve(next);applyBasin(next,active,false);
    return;
  }
  syncMaterials();batchInfo();appearance();
}
for(const field of printerFields){
  for(let n=1;n<=maxCapacity;n++)field.add(new Option(colorCount(n),n));
  field.value=slotsAvailable;
  field.onchange=()=>setPrinter(+field.value);
}
$('confirmPrinter').onclick=()=>{setPrinter(slotsAvailable);$('printerCapacity').focus({preventScroll:true})};
let pins=[];
function projectAlerts(){
  if(!pins.length||alerts.hidden)return;
  const w=stage.clientWidth,h=stage.clientHeight;
  const pos=new T.Vector3(),first=new T.Vector3();
  for(const {node,a,b} of pins){
    const from=group.children[a],to=group.children[b];
    if(!from||!to){node.hidden=true;continue}
    const middle=obj=>{
      const {positions,nx}=obj.userData;
      return positions[3*(Math.floor(nx/2)*(nx+2))+2];
    };
    pos.copy(from.position).lerp(to.position,.5);
    const half=sideOf(data)/2;
    pos.add(first.set(half,half,(middle(from)+middle(to))/2));
    first.copy(pos).addScaledVector(cameraRight,half).project(camera);
    pos.project(camera);
    node.hidden=Math.abs(pos.x)>1||Math.abs(pos.y)>1||Math.abs(pos.z)>1;
    if(node.hidden)continue;
    const width=Math.abs(first.x-pos.x)*w;
    node.classList.toggle('compact',width<46);
    node.style.transform='translate('+((pos.x+1)*w/2)+'px,'+((1-pos.y)*h/2)+'px) translate(-50%,-50%)';
  }
}
const cameraRight=new T.Vector3();
function markColors(plan){
  const visible=ink&&!mono&&!solo&&!trial&&!draft&&!zoning&&!painting&&!roadEdit&&!matching;
  const conflicts=plan?.conflicts??[];
  const ask=visible&&!knownPrinter&&(!!conflicts.length||plan?.lots.some(l=>l.reports?.some(r=>r.status==='swap')));
  $('printerBar').hidden=!visible;
  $('printerBar').classList.toggle('ask',ask);
  $('printerQuestion').hidden=$('confirmPrinter').hidden=!ask;
  showAlerts.hidden=!visible||ask||!conflicts.length;
  showAlerts.setAttribute('aria-pressed',String(alertsEnabled));
  alerts.hidden=showAlerts.hidden||!alertsEnabled;
  pins=[];
  showAlerts.textContent=(alertsEnabled?'⚠ '+conflicts.length+' · Amaga avisos':'Mostra avisos');
  if(alerts.hidden){alerts.replaceChildren();return}
  const index=t=>t.r*data.nx+t.c;
  pins=conflicts.map(item=>{
    const a=index(item.area.tiles[0]),b=index(item.area.tiles.at(-1));
    const node=document.createElement('button');
    node.className='colorPin';
    node.classList.toggle('chosen',plan.tileColors[active]===item);
    const mapping=item.report?.status==='mapping';
    node.textContent=mapping?'!':item.report?.peak??item.required;
    node.dataset.limit=mapping?'':'/'+slotsAvailable;
    node.title=item.name+' · '+(item.report?layerSummary(item.report):item.required+' colors '+(plan.preserve?'per a '+filamentLabel(slotsAvailable):'reduïts a '+slotsAvailable)+'. Revisa els materials');
    node.setAttribute('aria-label',node.title);
    node.onclick=()=>{
      choose(a);revealColors();
      $('conflictSelect').focus({preventScroll:true});
      $('colorNotice').scrollIntoView({block:'nearest'});
    };
    return {node,a,b};
  });
  alerts.replaceChildren(...pins.map(p=>p.node));
}
showAlerts.onclick=()=>{
  alertsEnabled=!alertsEnabled;savePrinter();
  markColors(currentPlan());draw();
};
const draw=()=>{
  if(world.active)return;
  renderer.render(scene,camera);
  if(bp.active)bp.labels();
  if(mix.active){mix.labels();return}
  if(bp.active){actions.reset();return}
  if(solo?.userData.width){
    const below=camera.position.z<controls.target.z;
    const text=below?'Veure el relleu':'Veure la base';
    if($('blockBase').textContent!==text)$('blockBase').textContent=text;
  }
  cameraRight.setFromMatrixColumn(camera.matrixWorld,0);
  projectAlerts();
  if(!data||building||exporting||solo||trial||matching||zoning||roadEdit||draft||(painting&&hovered==null)){
    actions.reset();return;
  }
  const length=sideOf(data);
  actions.render(data,active,boardPitch(),length,!!data.land&&data.version>=23&&!painting,hovered);
};
function fit(reset=false){
  if(world.active){world.fit();return}
  if(building&&group.children.length!==data.tiles.length)return;
  // En la primera càrrega per lots el visor es pot redimensionar abans de pose().
  if(!controls)return;
  const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h||!data)return;
  renderer.setSize(w,h);
  const pair=trial&&trial.side>=0;
  const length=sideOf(data),pitch=boardPitch();
  const x=pair?(trial.side%2?2:1)*length:solo?solo.userData.cols*length:(mix.layout?.w??data.nx)*pitch;
  const y=pair?(trial.side%2?1:2)*length:solo?solo.userData.rows*length:(mix.layout?.h??data.ny)*pitch;
  const expandable=!mix.active&&!solo&&!trial&&data.land&&data.version>=23;
  const extraX=expandable&&!sizeError(data.nx+1,data.ny)?pitch:0;
  const extraY=expandable&&!sizeError(data.nx,data.ny+1)?pitch:0;
  const aspect=w/h,half=Math.max(x*.56/aspect,y*.56,(x/2+extraX)*1.02/aspect,(y/2+extraY)*1.02);
  Object.assign(orthographic,{top:half,bottom:-half,left:-half*aspect,right:half*aspect});
  perspective.aspect=aspect;
  camera.updateProjectionMatrix();
  if(camera===perspective){
    // Enquadra les vuit cantonades de la capsa en perspectiva, inclosa la fila més propera.
    const look=new T.Vector3(.26,-1,1.05).normalize(),right=new T.Vector3().crossVectors(camera.up,look).normalize();
    const up=new T.Vector3().crossVectors(look,right),tan=Math.tan(camera.fov*Math.PI/360);
    let distance=0;
    for(const a of [-x/2-extraX,x/2+extraX])for(const b of [-y/2-extraY,y/2+extraY])for(const z of [-8,solo?28:20]){
      const corner=new T.Vector3(a,b,z);
      distance=Math.max(distance,corner.dot(look)+1.08*Math.max(Math.abs(corner.dot(right))/aspect,Math.abs(corner.dot(up)))/tan);
    }
    const ratio=reset||!frame?1:camera.position.distanceTo(controls.target)/frame;
    frame=distance;
    controls.minDistance=distance/Math.max(9,data.nx,data.ny);controls.maxDistance=distance*2.7;
    if(reset)camera.position.copy(look).multiplyScalar(distance).add(controls.target);
    else camera.position.sub(controls.target).setLength(distance*ratio).add(controls.target);
  }
  controls.update();draw();
}
function pose(plan=false){
  controls?.dispose();
  camera=plan?orthographic:perspective;
  camera.up.set(0,0,1);camera.position.set(0,-.00001,800);camera.zoom=1;
  controls=new OrbitControls(camera,renderer.domElement);
  controls.target.set(0,0,8);
  controls.enableRotate=!plan&&!painting;controls.minZoom=.65;controls.maxZoom=Math.max(8,data.nx,data.ny);
  controls.maxPolarAngle=solo?Math.PI-.001:1.48;
  controls.addEventListener('change',draw);
  controls.addEventListener('start',()=>tour?.('scene'));
  $('angle').setAttribute('aria-pressed',String(!plan));$('top').setAttribute('aria-pressed',String(plan));
  fit(true);
}
function boardPitch(){
  return trial?sideOf(data):spread?sideOf(data)+6:fitSize().pitch;
}
function place(){
  const half=sideOf(data)/2,pitch=boardPitch();
  for(const [i,tile] of data.tiles.entries()){
    const obj=group.children[i],side=trial?.side??-1,other=trial?.index;
    const selected=i===active||i===other;
    obj.visible=side<0||selected;
    const target=trial&&selected?data.tiles[i===active?other:active]:tile;
    const turns=i===other?trial.turn:trial&&i===active&&side<0?(4-trial.turn)%4:0;
    const dir=i===active?-half:half;
    const x=side<0?(target.c+.5-data.nx/2)*pitch:dir*[0,1,0,-1][side];
    const y=side<0?(data.ny/2-.5-target.r)*pitch:dir*[1,0,-1,0][side];
    positionTile(obj,x,y,half,turns);
  }
  $('spread').setAttribute('aria-pressed',String(spread&&!trial));
}
// Les normals unitàries i les tintes de pantalla no necessiten 32 bits
// per component. Les coordenades i la geometria d'impressió no canvien.
function compactNormals(geo){
  geo.computeVertexNormals();
  const normal=geo.getAttribute('normal');
  const packed=new Int8Array(normal.array.length);
  for(let i=0;i<packed.length;i++)packed[i]=Math.round(normal.array[i]*127);
  geo.setAttribute('normal',new T.BufferAttribute(packed,3,true));
}
function tileObject(tile,index){
  const single=index===-1,n=intervals(tile),g=geometry(tile,n,single?0:skin);
  const rim=g.rim;
  const {water,walls,nx,ny,counts,positions}=g;
  const coreWalls=single?walls:exposedCore(g,skin);
  const collector=single?null:bandCollector(g,skin);
  const top=new T.Group();
  function addMesh(geo,material,type){
    const object=new T.Mesh(geo,material);
    object.castShadow=object.receiveShadow=true;
    object.userData={index,type};
    object.name=categories[type]??'STL';top.add(object);
  }
  if(single){
    const outer=surface(g),geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(outer.positions,3));
    geo.setIndex(new T.BufferAttribute(outer.indices,1));
    geo.computeVertexNormals();addMesh(geo,filament);
  }else{
    for(const {vertices,faces,type} of outerLayers(g,collector)){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geo.setIndex(faces);compactNormals(geo);
      if(!natural[type]){
        const colors=new T.BufferAttribute(new Uint8Array(vertices.length),3,true);
        for(let i=2;i<vertices.length;i+=3){
          const c=shade(vertices[i]);colors.setXYZ((i-2)/3,c.r,c.g,c.b);
        }
        geo.setAttribute('color',colors);
      }
      addMesh(geo,printMaterials[type],type);
    }
    for(let i=2;i<positions.length;i+=3)positions[i]+=skin;
  }
  const wallGeo=new T.BufferGeometry();
  wallGeo.setAttribute('position',new T.BufferAttribute(coreWalls,3));compactNormals(wallGeo);
  const under=new T.Mesh(wallGeo,single?filament:side);
  under.castShadow=under.receiveShadow=true;
  const part=new T.Group();part.add(top,under);part.userData={index,samples:coverage(g),water,positions,rim,tunnels:g.tunnels.map(t=>t.length),bridges:tile.seaway&&g.bridges.length?[g.bridges[0].gap]:g.bridges.map(b=>b.gap),houses:counts[0]??0,features:g.features[0],nx,cols:nx/n,rows:ny/n};
  if(!single){
    // La pell superior ja és a la cota final. Al nucli li falta la
    // faixa vertical que hi ha entre aquesta pell i les parets.
    part.userData.measure=tileMeasure(surface(g),walls,4*sideOf(tile)*skin);
    part.userData.samples.bands=collector.bands;
    part.userData.mapTypes=miniMap(g,tile);
    if(g.bridges.length)part.userData.deckPoints=deckPoints(g);
  }
  const path=[];
  for(const [len,f] of [[nx,i=>i],[ny,i=>nx+i*(nx+1)],[nx,i=>ny*(nx+1)+nx-i],[ny,i=>(ny-i)*(nx+1)]]){
    for(let i=0;i<len;i++){
      const a=f(i)*3;
      path.push(new T.Vector3(positions[a],positions[a+1],positions[a+2]+.08));
    }
  }
  part.add(new T.LineLoop(new T.BufferGeometry().setFromPoints(path),lineMaterial));
  return part;
}
const countsForView=()=>group.children.map(obj=>obj.userData.samples);
const groupingSpec=()=>$('allowSwaps').checked?{...layers,repair:$('fixColors').checked}:undefined;
let cachedPlan;
const skipPrint=new Set();
function lockBatch(busy){
  const empty=skipPrint.size===data.tiles.length&&+$('batchX').value*+$('batchY').value===1;
  $('all').disabled=$('threeMF').disabled=busy||empty;
}
function printData(board=data){
  if(+$('batchX').value*+$('batchY').value!==1||!skipPrint.size)return board;
  return Object.defineProperty({...board},'skipPrint',{value:new Set(skipPrint)});
}
function batchPlan(){
  const b=printData();
  if(b===data||!settings(b).auto)return currentPlan();
  return planAMS(b,1,1,false,settings(b),countsForView(),slotsAvailable,groupingSpec());
}
$('togglePrint').onclick=()=>{
  if(skipPrint.has(active))skipPrint.delete(active);else skipPrint.add(active);
  batchInfo();
};
$('allPrint').onclick=()=>{skipPrint.clear();batchInfo()};
function printChoice(){
  $('togglePrint').textContent=(skipPrint.has(active)?'Inclou ':'Exclou ')+id(data.tiles[active])+' del lot';
  $('allPrint').hidden=!skipPrint.size;
}
function currentPlan(){
  const profile=settings(data);
  if(!profile.auto)return null;
  const x=+$('batchX').value,y=+$('batchY').value,spec=groupingSpec(),counts=countsForView();
  const key=JSON.stringify([x,y,spec,slotsAvailable,profile]);
  if(cachedPlan?.board===data&&cachedPlan.key===key&&counts.length===cachedPlan.counts.length&&
      counts.every((c,i)=>c===cachedPlan.counts[i]))return cachedPlan.plan;
  const plan=planAMS(data,x,y,false,profile,counts,slotsAvailable,spec);
  cachedPlan={board:data,key,counts,plan};
  return plan;
}
function paintColors(){
  const {colors,assignments}=settings(data);
  printMaterials.forEach((m,slot)=>m.color.set(colors[slot]??colors[0]));
  side.color.set(ink?colors[assignments[0]]:matte[0]);
  if(!ink)$('legend').innerHTML=['Aigua','Platja','Plana','Muntanya','Via','Nucli'].slice(0,data.scale?6:4)
    .map((name,i)=>'<span><i style="background:'+matte[[1,0,2,3,5,6][i]]+'"></i>'+name+'</span>').join('');
  else $('legend').replaceChildren(...colors.map((color,i)=>{
    const name=settings(data).auto?namesFor(settings(data))[i]:'F'+(i+1);
    const label=document.createElement('span'),chip=document.createElement('i');
    chip.style.background=colors[i];label.append(chip,name);
    label.title=categories.filter((_,k)=>assignments[k]===i).join(', ')+' · '+spoolLabel(color);
    return label;
  }));

}
function dress(g,k,plan,profile){
  const plain=solo||mono,item=plan?.tileColors[k],slots=item?.assignments??profile.assignments;
  for(const part of g.children[0].children){
    const {type}=part.userData;
    part.material=bp.active?bp.material(type):plain?filament:ink?printMaterials[slots[type]]:natural[type]??mat;
  }
  g.children[1].material=bp.active?bp.wall:plain?filament:ink&&item?printMaterials[item.base]:side;
}
function appearance(){
  clearHover();
  const editing=solo||trial||draft||painting||roadEdit||zoning||matching;
  if(editing&&bp.active)bp.toggle(false);
  $('bpOpen').disabled=!!editing||exporting;
  const plain=solo||mono;
  const area=!$('oneScope').hidden&&!$('block').disabled&&$('block').value!=='1x1'?selection():null;
  const plan=currentPlan(),profile=settings(data);
  if(mix.active)mix.each((g,k)=>dress(g,k,plan,profile));
  else group.children.forEach((g,k)=>{
    dress(g,k,plan,profile);
    const marked=zoning?rect&&contains(rect,data.tiles[k],data.nx):area?area.tiles.includes(data.tiles[k]):k===active||trial?.index===k;
    g.children[2].visible=!bp.active&&!plain&&(spread||!!draft||!!marked);
    g.children[2].material=marked?ringMaterial:lineMaterial;
  });
  markColors(plan);
  group.visible=!solo;floor.visible=!solo;
  $('legend').hidden=!!plain;
  $('mono').setAttribute('aria-pressed',String(!bp.active&&!!plain));
  $('landscapeView').setAttribute('aria-pressed',String(!bp.active&&!ink&&!plain));
  $('ink').setAttribute('aria-pressed',String(!bp.active&&ink&&!plain));
  $('spread').disabled=!!solo||!!trial;
  $('mixOpen').hidden=!data.modular||!!solo||!!trial||!!draft||painting||roadEdit||zoning||matching;
  $('isolate').textContent=solo?'Torna al tauler':fittedBlock()?'Veure el bloc':'Previsualitza la peça';
  const dims=solo?.userData;
  $('size').textContent=solo?fmt(dims.width??dims.cols*sideOf(data))+' × '+fmt(dims.width??dims.rows*sideOf(data))+' mm'+(dims.width?' · Bloc per a safata':' · Gira per veure la base'):
    trial?'Prova d’encaix · El tauler original es conserva':
    data.tiles.length+' peces · '+fmt(data.nx*fitSize().pitch/10)+' × '+fmt(data.ny*fitSize().pitch/10)+' cm amb safata';
  draw();
}
function dispose(obj){obj.traverse(child=>child.geometry?.dispose());}
function replace(i){
  const old=group.children[i],item=tileObject(data.tiles[i],i);
  dispose(old);group.remove(old);group.add(item);group.children.pop();group.children.splice(i,0,item);item.position.copy(old.position);
}
const map=$('map'),ctx=map.getContext('2d'),gap=12;
let draft=null,painting=false,roadEdit=false,roadStart=null,history=[],exporting=false;
let detour=null;
let zoning=false,corner=null,rect=null,editingZone=null;
const allowed=i=>canAdd(draft.routes,draft.path,i,data,draft.branch);
const histories=new Map(),guide=new T.Group();
scene.add(guide);
const routeInk=new T.LineBasicMaterial({color:0x00485c,depthTest:false});
const destination=new T.MeshBasicMaterial({color:0xff9f37,depthTest:false});
const origin=new T.MeshBasicMaterial({color:0xffffff,depthTest:false});
function guide3d(){
  dispose(guide);guide.clear();
  if(!draft)return;
  const coords=i=>{
    const obj=group.children[i];
    const n=obj.userData.nx,half=sideOf(data)/2;
    return new T.Vector3(obj.position.x+half,obj.position.y+half,obj.userData.positions[n*(n+2)/2*3+2]+.3);
  };
  if(draft.path.length>1){
    const line=new T.Line(new T.BufferGeometry().setFromPoints(draft.path.map(coords)),routeInk);
    line.renderOrder=10;guide.add(line);
  }
  for(let i=0;i<data.tiles.length;i++){
    const selected=draft.path.includes(i);
    if(!selected&&!allowed(i))continue;
    const dot=new T.Mesh(new T.SphereGeometry(selected?3:2,12,8),selected?origin:destination);
    dot.position.copy(coords(i));dot.renderOrder=11;guide.add(dot);
  }
}
function pathMap(cell){
  const {path,routes}=draft;
  const xy=i=>[gap+(i%data.nx+.5)*cell,gap+(Math.floor(i/data.nx)+.5)*cell];
  if(path.length){
    ctx.beginPath();path.forEach(i=>ctx.lineTo(...xy(i)));
    ctx.strokeStyle='#fff';ctx.lineWidth=7;ctx.stroke();
    ctx.strokeStyle='#005369';ctx.lineWidth=4;ctx.stroke();
  }
  for(let i=0;i<data.tiles.length;i++){
    const [x,y]=xy(i),valid=allowed(i),selected=path.includes(i);
    if(!valid&&!selected){
      ctx.fillStyle='#15382e66';ctx.fillRect(x-cell/2,y-cell/2,cell,cell);continue;
    }
    const end=valid&&(coast(i,data)||data.tiles[i].lake||routes.some(route=>route.includes(i)));
    ctx.beginPath();ctx.arc(x,y,selected||end?9:5,0,Math.PI*2);
    ctx.fillStyle=selected?'#005369':'#f18b30';ctx.fill();
    ctx.strokeStyle='#fff';ctx.lineWidth=1.6;ctx.stroke();
    if(selected||end){
      ctx.fillStyle='#fff';ctx.font='bold 11px system-ui';ctx.textAlign='center';
      ctx.fillText(end?'✓':path.indexOf(i)+1,x,y+4);ctx.textAlign='start';
    }
  }
}
function fittedBlock(){return $('block').value==='tray2x2'}
function fitSize(){return blockSize(sideOf(data),+$('blockGap').value,+$('blockDivider').value)}
function selection(){
  const [cols,rows]=fittedBlock()?[2,2]:$('block').value.split('x').map(Number);
  return region(data,active,cols,rows,$('mark').checked);
}
function mapDraw(){
  if(building||!data||group.children.length!==data.tiles.length)return;
  const {nx,ny,tiles,grid}=data,z=map.clientWidth,cell=(z-gap*2)/nx;
  if(cell<=0)return;
  const h=cell*ny+2*gap;
  map.width=z*2;map.height=Math.round(h*2);map.style.height=h+'px';ctx.scale(2,2);
  for(const [i,t] of tiles.entries()){
    const {water,positions}=group.children[i].userData,x=gap+t.c*cell,y=gap+t.r*cell,n=large?16:32;
    const dry=(t.hydro?.sand||t.hydro?.desertEdge)&&worldTile(t);
    for(let v=0;v<n;v++)for(let u=0;u<n;u++){
      const step=intervals(t),k=Math.round((v+.5)*step/n)*(step+1)+Math.round((u+.5)*step/n),height=positions[3*k+2];
      ctx.fillStyle=matte[water[k]&&(!draft||draft.routes.length||coast(i,data))?1:height<4.96?0:height<8?2:height<13?4:height<22?3:7];
      if(dry&&!water[k]&&desertDistance(dry,(u+.5)/n,(v+.5)/n)<0)ctx.fillStyle=matte[t.summit==='desert'&&height>9?3:0];
      ctx.fillRect(x+u*cell/n,y+v*cell/n,cell/n+.6,cell/n+.6);
    }
    ctx.lineWidth=1;ctx.strokeStyle='#ffffffa0';ctx.strokeRect(x,y,cell,cell);
  }
  if(draft){pathMap(cell);return}
  if(data.scale){
    const xy=i=>[gap+(i%nx+.5)*cell,gap+(Math.floor(i/nx)+.5)*cell];
    ctx.save();ctx.lineCap='round';
    ctx.beginPath();
    const coasts=tiles.map((t,i)=>{
      const path=group.children[i].userData.features?.coastalPath;
      return path?{point:s=>path[Math.round(s*24)]}:shorePath(t);
    });
    for(const [a,b] of data.roads){
      if(coasts[a]&&coasts[b])continue;
      const start=xy(a),end=xy(b);
      const mid=[(start[0]+end[0])/2,(start[1]+end[1])/2];
      const horizontal=b-a===1,offset=tiles[a].rim?.edges[horizontal?1:2].lateral;
      if(offset)mid[horizontal?1:0]+=(offset-.5)*cell;
      ctx.moveTo(...(coasts[a]?mid:start));
      if(offset)ctx.lineTo(...mid);
      ctx.lineTo(...(coasts[b]?mid:end));
    }
    for(const [i,coast] of coasts.entries()){
      if(!coast)continue;
      const t=tiles[i];
      for(let j=0;j<=24;j++){
        const [u,v]=coast.point(j/24),x=gap+(t.c+u)*cell,y=gap+(t.r+v)*cell;
        if(j)ctx.lineTo(x,y);else ctx.moveTo(x,y);
      }
    }
    if(data.crop)for(const [i,t] of tiles.entries())for(const d of t.links){
      if(coasts[i])continue;
      if([t.r, nx-1-t.c, ny-1-t.r, t.c][d])continue;
      const [x,y]=xy(i);
      ctx.moveTo(x,y);ctx.lineTo(x+[0,1,0,-1][d]*cell/2,y+[-1,0,1,0][d]*cell/2);
    }
    ctx.lineWidth=4;ctx.strokeStyle='#594637';ctx.stroke();
    ctx.lineWidth=2;ctx.strokeStyle=matte[5];ctx.stroke();
    if(detour){
      ctx.save();ctx.beginPath();
      detour.path.forEach((i,k)=>k?ctx.lineTo(...xy(i)):ctx.moveTo(...xy(i)));
      ctx.setLineDash([5,3]);ctx.lineWidth=3;ctx.strokeStyle='#ea5612';ctx.stroke();ctx.restore();
    }
    for(const [i,t] of data.tiles.entries()){
      const target=roadEdit&&canLink(data,roadStart,i);
      if(!t.town&&!target&&roadStart!==i)continue;
      ctx.beginPath();ctx.arc(...xy(i),Math.min(cell*.34,t.town==='metro'?8:t.town==='city'?6:4),0,Math.PI*2);
      ctx.fillStyle=roadStart===i?'#213e37':target?'#fe9835':matte[6];ctx.fill();
      ctx.strokeStyle='#fffef9';ctx.lineWidth=1.5;ctx.stroke();
    }
    ctx.restore();
  }
  if(matching){
    drawMatches(cell);return;
  }
  if(zoning){
    if(rect){
      const {x,y,w,h}=rect;
      ctx.fillStyle='#ffae3944';ctx.strokeStyle='#e87520';ctx.lineWidth=3;
      if(rect.cells){
        const has=(u,v)=>u>=0&&u<nx&&rect.cells.includes(v*nx+u);
        ctx.beginPath();
        for(const i of rect.cells){
          const u=i%nx,v=Math.floor(i/nx),a=gap+u*cell,b=gap+v*cell;
          ctx.fillRect(a,b,cell,cell);
          for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]])if(!has(u+dx,v+dy)){
            ctx.moveTo(a+(1+dx+dy)*cell/2,b+(1+dy-dx)*cell/2);
            ctx.lineTo(a+(1+dx-dy)*cell/2,b+(1+dy+dx)*cell/2);
          }
        }
        ctx.stroke();
      }else{
        ctx.fillRect(gap+x*cell,gap+y*cell,cell*w,cell*h);
        ctx.strokeRect(gap+x*cell,gap+y*cell,cell*w,cell*h);
      }
    }
    return;
  }
  const bx=+$('batchX').value,by=+$('batchY').value;
  if((bx>1||by>1)&&!painting&&$('oneScope').hidden){
    ctx.save();ctx.strokeStyle='#213e37';ctx.lineWidth=1.5;ctx.setLineDash([4,3]);
    ctx.beginPath();
    for(let i=bx;i<nx;i+=bx){ctx.moveTo(gap+cell*i,gap);ctx.lineTo(gap+cell*i,gap+ny*cell)}
    for(let j=by;j<ny;j+=by){ctx.moveTo(gap,gap+cell*j);ctx.lineTo(gap+nx*cell,gap+cell*j)}
    ctx.stroke();ctx.restore();
  }
  const t=roadEdit||$('oneScope').hidden?region(data,active,1,1):selection();ctx.lineWidth=3;ctx.strokeStyle='#e87520';
  ctx.strokeRect(gap+t.c*cell,gap+t.r*cell,cell*t.cols,cell*t.rows);
  if(t.tiles.length>1){
    const a=tiles[active];ctx.lineWidth=1.5;ctx.strokeRect(gap+a.c*cell,gap+a.r*cell,cell,cell);
  }
  if($('edit').checked)grid.forEach((row,j)=>row.forEach((q,i)=>{
    ctx.beginPath();ctx.arc(gap+i*cell,gap+j*cell,large?6:8,0,Math.PI*2);
    ctx.fillStyle=['#2484a1','#69964f','#846044','#424451','#55d4ec'][q];ctx.fill();
    ctx.strokeStyle='#fffef9';ctx.lineWidth=2;ctx.stroke();
  }));
}
function id(t){return String.fromCharCode(65+t.c)+(t.r+1)}
function fittedPreview(area,size){
  const {positions,indices,walls}=blockGeometry(area,size);
  const obj=new T.Group();
  obj.userData={cols:2,rows:2,width:size.width};
  for(const points of [positions,walls]){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(points,3));
    if(points===positions)geo.setIndex(new T.BufferAttribute(indices,1));
    geo.computeVertexNormals();
    const part=new T.Mesh(geo,filament);
    if(points===walls)part.add(new T.LineSegments(new T.EdgesGeometry(geo,45),baseLines));
    part.castShadow=part.receiveShadow=true;obj.add(part);
  }
  obj.position.set(-size.width/2,-size.width/2,0);
  return obj;
}
function blockError(err){
  $('blockError').hidden=false;
  $('blockError').textContent=err.message+' Revisa la regió o tria un bloc sense ranures.';
}
function preview(on,reset=false){
  const was=!!solo;
  if(solo){scene.remove(solo);dispose(solo);solo=null}
  const area=selection(),multiple=area.tiles.length>1;
  const size=fittedBlock()?fitSize():null;
  $('blockError').hidden=true;
  $('blockFit').hidden=!size;
  $('block3mf').hidden=!size;
  $('one').classList.toggle('primary',!size);
  syncBlockPrint();
  $('blockBase').hidden=!size;
  $('blockBase').textContent='Veure la base';
  const t=data.tiles[active],range=id(area.tiles[0])+'–'+id(area.tiles.at(-1));
  $('singleTitle').textContent=multiple?range+' · '+area.tiles.length+' tessel·les':id(t)+' · '+$('name').textContent+(data.modular?' · '+displayCode(t):'');
  if(size){
    $('blockSize').textContent=fmt(size.width)+' × '+fmt(size.width)+' mm · Una peça';
    $('blockSlots').textContent='Ranures de '+fmt(size.slot)+' × '+fmt(size.depth)+' mm. '+(on?'Mateix ajust que a Safates modulars.':'Toca una tessel·la per moure la selecció.');
  }
  $('markRow').hidden=!multiple;
  $('one').textContent='Descarrega '+(multiple?id(area.tiles[0])+'–'+id(area.tiles.at(-1)):'la peça')+' · STL';
  if(on&&size){
    try{solo=fittedPreview(area,size);scene.add(solo)}
    catch(err){blockError(err);on=false}
  }else if(on){
    solo=tileObject(area,-1);
    solo.position.set(-area.cols*sideOf(data)/2,-area.rows*sideOf(data)/2,0);

    solo.children[2].visible=false;scene.add(solo);
  }
  if(reset||was!==on)pose();
  appearance();mapDraw();
}
function choose(i){
  active=i;
  syncTools();
  $('forest').checked=!!data.forest;
  syncMaterials();
  const t=data.tiles[i],list=choices(t.code,t.edges,t);
  $('name').textContent=t.summit?alpineNames[t.summit]+(t.hydro.segments.length&&t.summit!=='tarn'?' · '+names[t.kind]:''):names[t.kind];$('id').textContent=id(t);
  $('type').replaceChildren(...list.map(v=>new Option(names[v],v)));
  $('type').value=t.kind;$('type').disabled=list.length===1;
  const coastal=t.revision>=27&&t.rim&&!t.zone&&
    (t.kind==='mar'||t.rim.edges.some(e=>e.midCoast))&&landscapeSampler(t);
  const diagonal=coastal?.diagonal;
  const shore=diagonal||coastal&&t.kind==='mar'&&[1,3,5,7].some(k=>t.hydro.near[k]);
  const coastalChoice=t.summit!=='fjord'&&shore&&t.hydro.shoreSide!==undefined;
  if(coastalChoice){
    $('type').replaceChildren(new Option('Automàtica',''),...Object.entries(shoreNames).map(([v,label])=>new Option(label,v)));
    $('type').value=t.shore??'';$('type').disabled=false;
  }
  const feature=shore&&coastal.coast;
  if(diagonal&&list.length===1)$('type').options[0].text='Costa · '+feature;
  if(feature)$('name').textContent='Costa · '+feature;
  const calm=t.kind==='mar'&&!shore;
  $('prev').disabled=$('next').disabled=calm;
  $('count').textContent=calm?'Mar en calma':'Variant '+t.variant+' de 15';
  const segments=courses(t),pool=pond(t);
  const mm=z=>z.toLocaleString('ca',{maximumFractionDigits:2});
  const water=segments.map(([a,b])=>mm(a[2])+' → '+mm(b[2])+' mm');
  if(t.hydro&&segments.length)water.splice(0,water.length,mm(t.hydro.top)+' → '+mm(t.hydro.bottom)+' mm');
  if(t.scale&&segments.length&&!t.hydro.forms.includes('delta')){
    const w=segments.at(-1)[1][3]*2*sideOf(t);
    water.push('Amplada de sortida ≈ '+mm(w)+' mm');
  }
  if(pool&&t.basin){
    water.unshift('Làmina d’aigua a '+mm(pool[2])+' mm');
    if(t.revision>=18)water.push('Longitud orientativa ≈ '+mm(2*pool[3]*kmPerTile(scales[t.scale].km,sideOf(t)))+' km'+(t.scale==='continental'?' (símbol ampliat)':''));
  }
  $('note').textContent=t.basin?water.join(' · ')||'Vessant de la conca. Canvia la variant per modelar el relleu.':
    t.kind==='mar'?'Aquí també hi encaixen una illa o un arxipèlag.':t.kind==='badia'&&data.version>=2?'Amb les últimes variants el mar entra més terra endins.':'Canvia la forma interior sense modificar les vores compartides.';
  $('edgePanel').hidden=!t.edges||!!t.basin;
  if(t.edges&&!t.basin)$('edges').replaceChildren(...directions.map((label,d)=>{
    const control=document.createElement('select'),wrap=document.createElement('label');
    wrap.append(label,control);
    const list=available(t.code,d);
    for(const v of list)control.add(new Option(profiles[v],v));
    control.disabled=list.length===1;control.value=t.edges[d];
    control.onchange=()=>{
      const key=keys(t.c,t.r)[d];
      if(control.value==='natural')delete data.edges[key];else data.edges[key]=control.value;
      refresh(data).forEach(replace);choose(i);
    };
    return wrap;
  }));
  if(t.basin){
    $('undoPaint').disabled=$('undoRiver').disabled=!history.length;
    const prev=history.at(-1)?.board;
    $('undoGrowth').hidden=!prev||prev.nx===data.nx&&prev.ny===data.ny;
    const space=data.tiles.some((_,j)=>canAdd(data.routes??example(),[],j,data));
    $('tributary').disabled=!space||data.routes?.length===0;
    $('drawRiver').disabled=!!data.land&&!space;
    const index=removable(i);
    $('removeBranch').hidden=index<0||painting||roadEdit||zoning||matching;
    if(index>=0)$('removeBranch').textContent=isMain(index)?'Retira aquesta conca':'Retira aquest afluent';
    if(data.land){
      const count=data.routes.filter((_,index)=>isMain(index)).length;
      const label=tab==='openRelief'?'Relleus · ':preset==='random'?landscapes[sceneType(data)]+' · '+data.seed+' · ':'';
      const bridges=group.children.reduce((sum,g)=>sum+g.userData.bridges.length,0);
      const tunnels=group.children.reduce((sum,g)=>sum+g.userData.tunnels.length,0);
      $('seedInfo').textContent=label+count+(count===1?' conca':' conques')+
        (bridges?' · '+bridges+(bridges===1?' pont':' ponts'):'')+
        (tunnels?' · '+tunnels+(tunnels===1?' túnel':' túnels'):'');
      $('seedInfo').hidden=false;
      if(pool&&!segments.length)$('note').textContent+=' · Estany tancat. Inicia un riu aquí per donar-li sortida.';
      else if(!segments.length)$('note').textContent=coast(i,data)?'Peça d’aigua. Hi pots fer desembocar un riu si connecta amb el mar.':'Canvia la variant per modelar el relleu.';
      if(coastalChoice)$('note').textContent='Per allargar la platja, tria «Platja» a les peces veïnes compatibles. Les fletxes varien el contorn sense canviar les vores.';
      else if(diagonal){
        const codes=group.children[i].userData.rim.filter(e=>e.midCoast).map(edgeCode);
        const pairs=new Set(codes.map(c=>[c,mate(c)].sort().join(' ↔ ')));
        $('note').textContent='La costa uneix dos costats contigus. Les fletxes canvien el contorn interior. Encaixos · '+[...pairs].join(' i ');
      }
      else if(shore)$('note').textContent='Canvia la variant per explorar altres formes de costa amb les mateixes vores.';
      if(t.revision>=42&&t.rim&&!t.zone&&['peak','ridge'].includes(t.summit)){
        const passes=group.children[i].userData.rim.filter(e=>e.pass).map(edgeCode);
        $('note').textContent=passes.length?'Carena compartida · '+passes.join(' · ')+'. Consulta les vores a «Com funciona?».':
          'Pinta «Cresta alpina» a la peça del costat per allargar la carena per una vora lliure.';
      }
      for(const gap of group.children[i].userData.bridges)$('note').textContent+=(t.seaway?' · Pont marítim amb ':' · Pont amb ')+mm(gap)+' mm de pas lliure sobre l’aigua';
      for(const span of group.children[i].userData.tunnels)$('note').textContent+=' · Túnel de '+mm(span)+' mm entre boques';
      if(data.exits?.[i])$('note').textContent+=' · Sortida pel costat '+data.exits[i].side+'.';
      if(t.hydro.mouth){
        const m=t.hydro.mouth;
        const inside=[t.r,data.nx-1-t.c,data.ny-1-t.r,t.c][m.edge]>0;
        const neighbor=inside&&data.tiles[i+[-data.nx,1,data.nx,-1][m.edge]];
        $('note').textContent+=' · '+(m.kind==='delta'?'Delta de dues peces amb tres braços (D).':'Estuari de dues peces amb una llera ampla (E).')+
          (!neighbor?' Continua fora del retall.':m.upper?' Canvia la forma a '+id(neighbor)+'.':' S’uneix a '+id(neighbor)+'. Les fletxes varien les ribes i els aiguamolls.');
      }else if(t.revision>=29&&t.rim&&['delta','estuari'].includes(t.kind)){
        $('note').textContent+=' · Desembocadura compacta. Per ocupar dues peces cal un tram final de plana lliure i una sortida oberta al mar.';
      }else if(t.hydro.forms.includes('delta'))$('note').textContent+=' · Tria un delta per dividir el curs o un estuari per eixamplar-lo.';
      if(t.zone){
        $('name').textContent=zoneTypes[t.zone.kind];
        $('note').textContent='Regió de '+t.zone.w+' × '+t.zone.h+' peces. Per modificar-la, obre «Regió».';
        if(t.lake){
          const {inlet,level,outlet,inlets=[inlet]}=t.lake;
          const label=inlets.length===1?'Entrada':inlets.length+' afluents';
          $('name').textContent+=' · '+(t.zone.cells?.length??4)+' peces';
          $('note').textContent=label+' a '+[...new Set(inlets)].map(mm).join(' i ')+' mm · Llac a '+mm(level)+' mm · Sortida a '+mm(outlet)+' mm. Canvia la riba amb les fletxes. La L marca l’aigua.';
        }else{
          $('count').textContent='Regió';$('prev').disabled=$('next').disabled=true;
        }
      }
    }else if(data.routes){
      const top=Math.max(...data.tiles.map(tile=>tile.hydro.top??0));
      $('seedInfo').textContent='Capçalera '+mm(top)+' mm → mar '+mm(sea)+' mm';
    }
  }
  if(t.seaway)$('name').textContent=shorePath(t)?'Carretera costanera':'Pont marítim';
  $('name').title=$('name').textContent;
  preview(!!solo);
}
const generator=48;
const boards=new Map(),examples={
  island:()=>landscape('island',8,8,1,'mixed',generator,'regional',defaultSide),
  basin:()=>landscape('basin',6,4,1,'mixed',generator,'regional',defaultSide),
  openTerraces:()=>terraceExample(generator,defaultSide),
  openMassif:()=>glacialExample(generator,defaultSide),
  openRelief:()=>regionalExample(generator,defaultSide),
  openDesert:()=>landscape('random',8,8,43,'mixed',generator,'regional',defaultSide)
};
const fmt=n=>n.toLocaleString('ca',{maximumFractionDigits:2});
const tabFor=key=>examples[key]?key:'personal';
let tab,building=false;
$('loading').oncancel=e=>e.preventDefault();
function configureSize(){
  const side=sideOf(data),limit=perPlate(data);
  const sizes=['1x1','2x1','1x2','3x1','1x3','4x1','1x4','2x2'].filter(s=>+s[2]<=Math.min(limit,data.ny)&&+s[0]<=Math.min(limit,data.nx));
  $('block').replaceChildren(...sizes.map(s=>new Option(s.replace('x',' × ')+' · '+s[0]*side+' × '+s[2]*side+' mm',s)));
  if(sizes.includes('2x2'))$('block').add(new Option('2 × 2 · Amb ranures per a safata','tray2x2'),1);
  for(const axis of ['batchX','batchY']){
    $(axis).replaceChildren(...Array.from({length:limit},(_,i)=>new Option((i+1)+' · '+(i+1)*side+' mm',i+1)));
  }
  configureLight();
}
function configureLight(){
  const span=Math.max(170,Math.max(mix.layout?.w??data.nx,mix.layout?.h??data.ny)*sideOf(data)*.86);
  sun.position.set(-300,140,270).multiplyScalar(Math.max(1,span/340));
  Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,far:Math.max(1100,span*3)});
  sun.shadow.camera.updateProjectionMatrix();
}
// Generem en lots curts per poder actualitzar el progrés també en mòbil.
function buildTiles(indices,append,finish){
  const count=indices.length;
  const slow=count*intervals(data)**2>420000;
  if(slow){
    building=true;$('loadProgress').max=count;$('loadProgress').value=0;
    $('loadCount').textContent='0 de '+count+' peces';$('loading').showModal();
  }
  let done=0;
  function batch(){
    const start=performance.now();
    while(done<count){
      const i=indices[done++];
      if(append)group.add(tileObject(data.tiles[i],i));else replace(i);
      if(slow&&performance.now()-start>110)break;
    }
    if(slow){
      $('loadProgress').value=done;$('loadCount').textContent=done+' de '+count+' peces';
      if(done<count){setTimeout(batch,0);return}
      $('loading').close();building=false;
    }
    finish();
  }
  if(slow)setTimeout(batch,0);else batch();
}
function init(key,restored,focusPiece){
  if(mix.active)mix.close();
  if(bp.active)bp.toggle(false);
  cancelStroke();
  if(building)return;
  skipPrint.clear();
  resetLot();
  $('fixColors').checked=false;
  actions.dismiss();
  matching=false;trial=null;matches=[];
  zoning=false;corner=rect=null;
  if(draft)stopDrawing();
  if(painting)setPaint(false);
  roadEdit=false;roadStart=null;
  if(data)boards.set(tab,data);
  tab=tabFor(key);
  sidePanel('edit');$('boardPanel').open=true;
  if(!histories.has(tab)||restored)histories.set(tab,[]);
  history=histories.get(tab);
  data=restored??boards.get(tab)??examples[tab]();
  if(key!=='personal'||!restored)adaptRocks(data);
  preset=data.preset??(data.nx===8?'island':'demo');large=Math.max(data.nx,data.ny)>=8;
  const firstTown=data.tiles.findIndex(t=>t.town);
  active=data.land?(data.routes[0]?.at(-1)??0):preset==='alpine'||preset==='basin'?0:large?6:1;
  if(tab==='openRelief'&&data.tiles.some(t=>t.summit==='volcano'))active=data.tiles.findIndex(t=>t.summit==='volcano');
  else if(tab==='openDesert'&&data.tiles.some(t=>t.hydro.sand))active=data.tiles.findIndex(t=>t.hydro.sand);
  else if(data.scale)active=firstTown>=0?firstTown:Math.max(0,data.land.findIndex(Boolean));
  $('message').textContent='';
  if(solo){scene.remove(solo);dispose(solo);solo=null}
  for(const obj of group.children)dispose(obj);
  group.clear();
  for(const k of [...Object.keys(examples),'personal'])$(k).setAttribute('aria-pressed',String(tab===k));
  $('personal').hidden=tab!=='personal'&&!boards.has('personal');
  $('seedInfo').textContent=preset==='random'?'Llavor '+data.seed:preset==='basin'?'Estany 21,5 mm → mar 4,4 mm':!data.version?'Pilot original':'';
  $('seedInfo').hidden=!$('seedInfo').textContent;
  const editable=preset==='basin'||!!data.land;
  $('editor').hidden=true;
  $('edit').parentElement.hidden=editable;
  $('basinTools').hidden=$('touchGrid').hidden=!editable;
  $('coastTools').hidden=!data.land;
  if(editable)buildGrid();
  $('mapBox').style.maxWidth=Math.min(330,490*data.nx/data.ny)+'px';
  $('removeBranch').hidden=true;
  $('level').replaceChildren(...levels.slice(0,data.version>=2?5:3).map((label,i)=>new Option(label+' · '+(data.version>=2?heights[i]:[sea,6.35,17.55][i]).toLocaleString('ca')+' mm',i)));
  $('level').value='1';
  configureSize();
  mono=spread=false;$('edit').checked=$('mark').checked=false;
  $('batchX').value=$('batchY').value='1';$('batchMark').checked=false;
  buildTiles(data.tiles.map((_,i)=>i),true,()=>{
    paintColors();place();pose();choose(active);updateHelp();batchInfo();
    if(focusPiece!==undefined)inspectPiece(focusPiece);
    tour?.('examples');
  });
}
const canvas=renderer.domElement,grid=$('touchGrid'),ray=new T.Raycaster();
let start;
function hitTile(e){
  const box=canvas.getBoundingClientRect();
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)return null;
  ray.setFromCamera(new T.Vector2((e.clientX-box.x)*2/box.width-1,1-(e.clientY-box.y)*2/box.height),camera);
  const hit=ray.intersectObjects(group.children.map(obj=>obj.children[0]),true)[0];
  return hit?.object.userData.index??null;
}
canvas.onpointerdown=e=>{
  if(world.active)return;
  if(mix.active&&!bp.active)return;
  start=e.isPrimary&&e.button===0?[e.clientX,e.clientY]:null;
  if(painting&&start&&e.pointerType==='touch')hoverTile(hitTile(e));
};
canvas.onpointerup=e=>{
  if(world.active)return;
  if(mix.active&&!bp.active)return;
  const origin=start;start=null;
  clearHover();
  if(solo||trial||building||exporting||!origin||Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>5)return;
  if(bp.active){
    const box=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX-box.x)*2/box.width-1,1-(e.clientY-box.y)*2/box.height),camera);
    bp.inspect(ray);return;
  }
  const i=hitTile(e);
  if(i!=null)pick(i);
  else{actions.dismiss();draw()}
};
function drawingMode(){
  if(world.active||mix.active||solo||trial||building||exporting)return null;
  if(painting)return {tool:'paint',brush:brushes.value};
  if(roadEdit)return {tool:'road',erase:$('roadMode').value==='erase'};
  if(draft)return {tool:'river',draft};
  return null;
}
function drawingTools(){
  const tool=drawingMode()?.tool;
  if(tool||painting||zoning||matching)actions.dismiss();
  grid.classList.toggle('drawing',!!tool);
  $('scene').classList.toggle('drawing',!!tool);
  grid.classList.toggle('painting',painting);
  stage.classList.toggle('painting',painting);
  $('strokeTip').hidden=tool!=='river';
  $('strokeTip').textContent='Arrossega o toca les peces per traçar el riu.';
}
// Pinta només la vista mentre es mou el punter. Les malles i els
// materials d’impressió no canvien fins a validar el gest complet.
const tints=new Map(),painted=new Map(),marks=new Set();
function tint(color){
  if(!tints.has(color))tints.set(color,new T.MeshStandardMaterial({color,roughness:.92}));
  return tints.get(color);
}
// Traç provisional en píxels perquè també sigui llegible amb 24 files.
// El visor el projecta sobre el centre real de cada peça, inclosa la cota.
function pathOverlay(parent){
  const element=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag);
  const svg=element('svg'),outline=element('polyline'),line=element('polyline'),tip=element('circle');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('fill','none');
  svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
  svg.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2';
  outline.setAttribute('stroke','#143834');tip.setAttribute('stroke','#143834');
  svg.append(outline,line,tip);
  return (points,color,width)=>{
    if(!points.length){svg.remove();return}
    const path=points.join(' '),[x,y]=points.at(-1);
    outline.setAttribute('points',path);outline.setAttribute('stroke-width',width+2);
    line.setAttribute('points',path);line.setAttribute('stroke-width',width);line.setAttribute('stroke',color);
    tip.setAttribute('cx',x);tip.setAttribute('cy',y);tip.setAttribute('r',width+1);tip.setAttribute('fill',color);
    if(!svg.isConnected)parent.append(svg);
  };
}
const scenePath=pathOverlay(stage),gridPath=pathOverlay(grid);
function showPath(path,color){
  const w=stage.clientWidth,h=stage.clientHeight,half=sideOf(data)/2;
  scenePath(path.map(i=>{
    const obj=group.children[i],n=obj.userData.nx;
    const z=obj.userData.positions[n*(n+2)/2*3+2];
    const p=new T.Vector3(obj.position.x+half,obj.position.y+half,z).project(camera);
    return [(1+p.x)*w/2,(1-p.y)*h/2];
  }),color,4);
  const cell=grid.clientWidth/data.nx;
  gridPath(path.map(i=>[(data.tiles[i].c+.5)*cell,(data.tiles[i].r+.5)*cell]),color,Math.max(1.5,Math.min(4,cell*.24)));
}
let savedSize=null;
function showStroke(s){
  const status=$('strokeStatus');
  if(!s){
    for(const [obj,original] of painted)obj.material=original;
    for(const i of marks)grid.children[i]?.style.removeProperty('background-color');
    painted.clear();marks.clear();status.hidden=true;guide.visible=true;
    scenePath([]);gridPath([]);
    if(savedSize!==null){$('size').textContent=savedSize;savedSize=null}
    draw();return;
  }
  guide.visible=false;
  const terrain=s.tool==='paint';
  const color=terrain?({0:'#299cc9',1:'#9aca64',2:'#c58a56',3:'#fffef2',fjord:'#299cc9',tarn:'#299cc9'}[s.brush]??'#edba66'):
    s.tool==='river'?'#23b4ee':s.erase?'#e46544':'#ffce69';
  const label=terrain?brushes.label:s.tool==='river'?(draft.branch?'Afluent':'Riu'):s.erase?'Esborra vies':'Carretera';
  const highlight=(i,shade)=>{
    if(marks.has(i))return;
    marks.add(i);
    grid.children[i].style.backgroundColor=shade+'cc';
    for(const obj of group.children[i].children[0].children){
      painted.set(obj,obj.material);obj.material=tint(shade);
    }
  };
  if(terrain){
    for(const i of s.changes.keys())highlight(i,color);
    for(const i of s.blocked)highlight(i,'#df694c');
    highlight(s.last,color);
  }else showPath(s.crossing==null?s.path:[...s.path,s.crossing],color);
  const n=terrain?s.changes.size:s.path.length;
  status.hidden=false;
  status.textContent=terrain&&n+s.blocked.size<=1?id(data.tiles[s.last])+' · '+(s.blocked.size?'Peça protegida':label):
    label+' · '+n+(n===1?' peça':' peces')+(s.blocked.size?' · 🔒 '+s.blocked.size:'');
  if(s.crossing!=null)status.textContent='Pont · continua fins a '+id(data.tiles[s.crossing]);
  if(innerWidth<=760){
    savedSize??=$('size').textContent;
    $('size').textContent=status.textContent;
  }
  draw();
}
function commitStroke(s){
  if(s.tool==='road'&&!s.path.length&&data.tiles[s.last]?.seaway){pickRoad(s.last);return}
  const end=s.path.at(-1);
  if(s.tool==='road'&&s.path.length===1&&!s.error){pickRoad(end);return}
  let next;
  try{next=finishStroke(data,s)}
  catch(error){$('help').textContent=error.message;return}
  if(next){
    track('edita_paisatge',s.tool);
    if(s.tool==='paint')tour?.('paint');
  }
  if(s.tool==='river'){
    if(next){stopDrawing();applyBasin(next,s.path[0]);return}
    draft.path=s.path;updateDraft();
    if(s.error)$('help').textContent=s.error;
    return;
  }
  if(s.tool==='road'&&end!=null)roadStart=end;
  const index=s.tool==='paint'?s.last:end??active;
  const note=s.blocked.size&&s.changes.size?
    'S’han conservat les peces protegides ('+s.blocked.size+').':s.error;
  if(next)applyBasin(next,index,true,note);
  else{
    choose(index);updateHelp();
    if(note)$('help').textContent=note;
  }
}
const cancelStroke=bindDrawing({canvas,grid,board:()=>data,mode:drawingMode,hit:hitTile,
  begin:()=>{start=null;clearHover()},preview:showStroke,commit:commitStroke});
const brushes=createPalette($('paintBar'),stage,$('toolbox'),()=>{clearHover();updateHelp()});
let hovered=null;
function clearHover(){
  if(hovered===null)return;
  hovered=null;
  showStroke(null);
}
function dab(i){
  const s=startStroke('paint',{brush:brushes.value});
  extendStroke(data,s,i);
  return s;
}
function hoverTile(i){
  if(!painting||building||exporting||hovered===i)return;
  clearHover();
  if(i==null)return;
  hovered=i;
  showStroke(dab(i));
}
canvas.addEventListener('pointermove',e=>{
  if(world.active||!painting||building||exporting)return;
  if(start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)start=null;
  hoverTile(e.buttons||e.pointerType==='touch'?null:hitTile(e));
});
canvas.addEventListener('pointerleave',clearHover);
canvas.addEventListener('pointercancel',()=>{start=null;clearHover()});
grid.addEventListener('pointerleave',clearHover);
grid.addEventListener('focusout',clearHover);
window.addEventListener('blur',clearHover);
function updateHelp(){
  if(matching){
    $('help').textContent='Toca una peça al mapa per estudiar-la. El cercle indica la peça triada i els números, el gir horari de cada candidata.';
    mapDraw();return;
  }
  if(zoning){
    $('help').textContent=freeLake()?'Toca les peces del llac al mapa o al visor. Torna a tocar una peça per treure-la.':'Tria dues cantonades oposades al mapa o al visor. Només el llac pot ocupar un tram de riu.';
    mapDraw();return;
  }
  if(roadEdit){
    const sea=data.version>=43&&data.modular&&data.bridges;
    $('help').textContent=roadStart===null?(sea?'Dibuixa per terra o travessa una peça de mar en línia recta fins a l’altra riba.':'Toca o arrossega per peces de terra. La via pot passar per sobre d’un riu.'):
      'Des de '+id(data.tiles[roadStart])+', toca un punt taronja per '+($('roadMode').value==='add'?'unir les peces.':'esborrar el tram.')+' Toca l’origen per començar un altre traçat.';
    mapDraw();return;
  }
  if(data.land){
    $('help').textContent=painting&&data.version>=33?brushHint():
      painting?(data.version>=18?'Pinta una vall, un circ o un estany sobre la muntanya. Si hi passa un riu, l’estany hi desguassa.':data.version>=17?'Toca una peça per pintar-la. El pic i la cresta conserven els encaixos de l’alta muntanya.':'Tria el terreny i toca les peces al mapa o al visor. Els cursos existents queden protegits.'):
      '';
    mapDraw();return;
  }
  $('editor').hidden=!$('edit').checked;
  $('help').textContent=preset==='basin'?(data.routes?'Tria una peça del riu per afegir-hi un estany o una cascada. Les cotes s’ajusten soles.':'Conca de la beta 0.3. Si hi dibuixes un riu o un afluent, es recalcularà amb el motor nou.'):$('edit').checked?'Tria la cota i toca un vèrtex. Les peces veïnes s’adapten i els perfils incompatibles es restableixen.':'Tria una peça. Arrossega la maqueta per girar-la i fes zoom amb la roda.';
  mapDraw();
}
$('edit').onchange=updateHelp;
function buildGrid(){
  $('touchGrid').replaceChildren();
  $('touchGrid').style.gridTemplateColumns='repeat('+data.nx+',1fr)';
  for(let i=0;i<data.tiles.length;i++){
    const button=document.createElement('button');
    button.setAttribute('aria-label',id(data.tiles[i]));
    button.onpointerenter=button.onfocus=()=>hoverTile(i);
    button.onclick=()=>pick(i);
    $('touchGrid').append(button);
  }
}
function isMain(index){
  const last=data.routes[index].at(-1);
  return coast(last,data)||!!data.exits?.[last]&&data.routes.findIndex(path=>path.includes(last))===index;
}
function removable(i){
  if(!data.routes)return -1;
  const index=data.routes.findIndex(path=>path.slice(0,-1).includes(i)||data.land&&path.at(-1)===i);
  if(data.land)return index;
  if(index<1)return -1;
  const branch=data.routes[index].slice(0,-1);
  return data.routes.some(path=>branch.includes(path.at(-1)))?-1:index;
}
function remapMeshes(previous){
  const indices=reuseIndices(previous,data),old=[...group.children];
  const keep=new Set(indices),changed=[];
  pins=[];
  group.clear();
  old.forEach((obj,i)=>{if(!keep.has(i))dispose(obj)});
  indices.forEach((j,i)=>{
    if(j<0){
      changed.push(i);
      group.add(new T.Group());
      return;
    }
    const obj=old[j];
    obj.userData.index=i;
    for(const part of obj.children[0].children)part.userData.index=i;
    group.add(obj);
  });
  return changed;
}
function enlarge(nx,ny,west=0,north=0){
  const next=growLandscape(data,nx,ny,west,north);
  actions.dismiss();
  const index=(Math.floor(active/data.nx)+north)*nx+active%data.nx+west;
  if(solo)preview(false);
  $('message').textContent='';
  applyBasin(next,index);
}
function trimBoard(nx,ny,west,north){
  const next=cropLandscape(data,nx,ny,west,north);
  const x=Math.max(0,Math.min(nx-1,active%data.nx-west));
  const y=Math.max(0,Math.min(ny-1,Math.floor(active/data.nx)-north));
  actions.dismiss();
  if(solo)preview(false);
  $('message').textContent='';
  applyBasin(next,y*nx+x);
}
for(const {button,dx,dy,cut} of growthEdges){
  $(button).onclick=()=>{
    try{
      const sign=cut?-1:1;
      (cut?trimBoard:enlarge)(data.nx+sign*Math.abs(dx),data.ny+sign*Math.abs(dy),Math.max(0,-dx),Math.max(0,-dy));
    }
    catch(e){$('message').textContent=e.message;draw()}
  };
}
function adaptRocks(board){
  let changed=false;
  for(const k of ['rocks','fields'])if(board[k]&&board[k]!==slotsAvailable){board[k]=slotsAvailable;changed=true}
  if(changed)solve(board);
}
function applyBasin(next,index,record=true,note=''){
  if(next.nx!==data.nx||next.ny!==data.ny)skipPrint.clear();
  adaptRocks(next);
  clearHover();
  if(record){
    history.push({board:data,index:active});
    if(history.length>20)history.shift();
  }
  const previous=data;data=next;
  const resized=sideOf(previous)!==sideOf(data);
  const shape=previous.nx!==data.nx||previous.ny!==data.ny;
  if(shape)resetLot();
  const changed=shape?remapMeshes(previous):[];
  if(!shape)data.tiles.forEach((t,i)=>{
    // Fora de l'escala local cal una via per generar camins o veïnats.
    // No reconstruïm la resta del tauler quan només canvia la densitat.
    const old=previous.tiles[i];
    const skipDensity=t.revision>=44&&t.scale!=='local'&&!t.links.length&&t.details.streams===old.details?.streams;
    // El contrast només afecta la partició interna del 3MF.
    const sameBase=old.foot&&t.foot&&old.foot.slice(0,2)===t.foot.slice(0,2);
    const comparable=skipDensity?{...old,details:t.details}:old;
    if(JSON.stringify(sameBase&&old.foot!==t.foot?{...comparable,foot:t.foot}:comparable)!==JSON.stringify(t))changed.push(i);
  });
  buildTiles(changed,false,()=>{
    if(!data.routes)$('seedInfo').textContent='Estany 21,5 mm → mar 4,4 mm';
    if(!!previous.scale!==!!data.scale||ink&&JSON.stringify(settings(previous))!==JSON.stringify(settings(data)))paintColors();
    if(shape){
      large=Math.max(data.nx,data.ny)>=8;preset=data.preset;
      buildGrid();
      if(resized)configureSize();else configureLight();
      $('mapBox').style.maxWidth=Math.min(330,490*data.nx/data.ny)+'px';
      place();fit();
    }else if(resized){configureSize();place();fit(true)}
    choose(index);updateHelp();batchInfo();
    if(record){
      if(previous.side!==next.side)tour?.('sideLength');
      if(previous.scale!==next.scale)tour?.('scale');
      if((roadEdit&&previous.roads.length!==next.roads.length)||next.routes?.length>previous.routes?.length)tour?.('toolbox');
    }
    if(note)$('help').textContent=note;
  });
}
function updateDraft(){
  const {path,routes}=draft;
  const branch=draft.branch;
  const sides=!branch&&path.length>=2?exitSides(data,path.at(-1)):[];
  $('exitTools').hidden=!sides.length;
  $('sideOut').replaceChildren(...sides.map(s=>new Option(s[0].toUpperCase()+s.slice(1),s)));
  $('drawing').textContent=branch?'Afluent':'Nou riu';
  $('name').textContent=path.length?'Tria el tram següent':'Tria la capçalera';
  $('id').textContent=path.length?id(data.tiles[path.at(-1)]):'';
  $('backRiver').disabled=!path.length;
  const valid=data.tiles.map((_,i)=>allowed(i));
  $('help').textContent=!path.length?(branch?'Tria la capçalera en una peça lliure. Acaba el traçat sobre el riu o un altre afluent.':data.land?'Tria una peça lliure al mapa o al visor i avança fins al mar o una vora exterior.':'Tria la capçalera al mapa o al visor. Quan arribis al mar, el nou curs substituirà tota la xarxa actual.'):
    sides.length?'Pots acabar aquí o continuar per un punt taronja. El curs baix surt a '+(data.modular&&data.version>=17?'4,95':'4,6')+' mm de la base.':
    !valid.some(Boolean)?'El traçat ha quedat tancat. Torna un pas per buscar una altra sortida.':
    'Des de '+id(data.tiles[path.at(-1)])+', tria un punt taronja fins a arribar '+(branch?(data.zones?.some(z=>z.cells)?'al riu o a la riba del llac.':'al curs existent.'):data.land?'al mar o a una vora.':'al mar, a la columna F.');
  Array.from($('touchGrid').children).forEach((el,i)=>el.setAttribute('aria-disabled',String(!valid[i])));
  guide3d();mapDraw();draw();
}
for(const [key,{km,name}] of Object.entries(scales)){
  for(const id of ['scale','newScale'])$(id).add(new Option(name+' · 1:'+(km*20000).toLocaleString('ca'),key));
}
$('scale').add(new Option('Escala anterior','legacy'));
$('newScale').value='regional';
// Enquadra el relleu amb les peces veïnes i els colors d’impressió.
$('findForm').onchange=()=>{
  const select=$('findForm'),value=select.value;
  select.value='';
  if(solo)preview(false);
  pose();
  if(value==='all'||!value)return;
  const i=Number(value),t=data.tiles[i],half=sideOf(data)/2;
  choose(i);
  const target=group.children[i].position;
  const zone=t.zone;
  const w=zone?.w??1,h=zone?.h??1;
  controls.target.set(target.x+half*w,target.y+half*(2-h),12);
  const direction=new T.Vector3(.26,-1,1.14);
  if(zone?.kind==='fjord'||t.summit==='fjord'){
    const side=zone?.side??fjordSide(t);
    direction.set([.25,1,-.25,-1][side],[1,.25,-1,-.25][side],1.12);
  }else if(t.hydro.segments.length){
    const [[a,b]]=t.hydro.segments;
    direction.set(b[0]-a[0],a[1]-b[1],1).applyAxisAngle(camera.up,.23);
  }
  const span=1.28*half*Math.max(w,h)/Math.tan(camera.fov*Math.PI/360);
  direction.setLength(span/Math.min(1,camera.aspect));
  camera.position.copy(controls.target).add(direction);
  controls.update();draw();
};
function syncTools(){
  drawingTools();
  const modern=!!data.scale,t=data.tiles[active];
  const bridge=t.seaway&&!matching&&!draft&&!zoning&&!painting;
  $('bridgeTools').hidden=!bridge;
  detour=bridge?landRoute(data,active):null;
  if(bridge){
    const clipped=banks(data,active).length!==2;
    const coastal=!!shorePath(t);
    $('bridgeTitle').textContent=(coastal?'Carretera costanera':'Pont marítim')+' · '+id(t);
    $('switchCoast').hidden=clipped||coastSide(t)<0;
    $('switchCoast').textContent=coastal?'Substitueix-la per un pont':'Voreja la costa dins la peça';
    $('goAround').textContent=coastSide(t)>=0?'Passa per les peces veïnes':'Desvia per terra';
    $('removeSpan').textContent=coastal?'Retira el tram costaner':'Retira només el pont';
    $('removeSpan').disabled=clipped;
    $('goAround').disabled=!detour;
    $('detourHint').textContent=clipped?'Cal veure les dues ribes per editar el pas.':
      detour?'Volta per terra de '+(detour.path.length-1)+' trams · '+detour.path.map(k=>id(data.tiles[k])).join(' → '):
      'No hi ha cap volta per les peces veïnes. Si retires el tram, les ribes quedaran separades.';
  }
  const editing=!!draft||painting||roadEdit||zoning||matching;
  $('matchBar').hidden=!matching;
  $('joinTools').hidden=!(data.version>=13);
  $('modular').checked=!!data.modular;
  const supportsFoot=data.version>=47;
  $('engraveRow').hidden=!supportsFoot&&(!data.modular||data.version<15);
  $('engraveOption').hidden=!data.modular;
  $('newFoot').hidden=!supportsFoot||data.codeVersion===2;
  $('newFoot').textContent=data.foot?'Actualitza els codis al format compacte':'Passa a la base nova sense codis de vora';
  $('engraveLabel').textContent=data.foot?'Grava el codi central':'Mantén els gravats originals';
  $('clipOption').hidden=!supportsFoot;
  $('clipFoot').checked=!data.foot||data.foot.startsWith('P1');
  $('clipSTL').hidden=!$('clipFoot').checked;
  $('inkOption').hidden=$('inkHint').hidden=!data.foot||!data.modular||!data.engrave;
  $('inkCode').checked=!!data.foot?.endsWith('C');
  $('upgradeCodes').hidden=!data.land||data.version<13||data.version>=33;
  brushes.sync(data.version);
  $('engrave').checked=!!data.engrave;
  $('inventory').hidden=!data.modular;
  $('joinText').textContent=data.modular?(data.version>=30?'La C marca una costa centrada. Combina 2C amb 3C i 11C amb 12C. Als rius, ajunta fletxes oposades amb la mateixa xifra o lletra final. D indica un delta, E un estuari i G un congost.':data.version>=29?'Ajunta fletxes oposades amb la mateixa xifra o lletra final. D indica un delta, E un estuari i G un congost.':data.version>=17?'Peces d’1 × 1. Ajunta fletxes oposades amb la mateixa xifra final, o totes dues sense. Per exemple, 4↓1 amb 4↑1.':'Lot antic. Comprova els rius a l’inventari abans de barrejar peces.'):'Activa els perfils comuns abans d’imprimir per tenir més combinacions.';
  if(data.modular&&data.version>=42)$('joinText').textContent+=' La A marca un coll alpí. Combina, per exemple, 8A amb 9A.';
  if(data.modular&&data.version>=43)$('joinText').textContent+=' La P marca els accessos d’un pont marítim.';
  if(data.modular&&data.version>=46&&data.followCoast)$('joinText').textContent+=' A la costa, uneix 4=← amb 4=→.';
  if(matching)refreshMatches();
  $('scalePanel').hidden=!data.land;
  $('sizePanel').hidden=!data.land;
  $('fitsPanel').hidden=!(data.version>=13);
  $('landSettings').hidden=!modern;
  $('roadTool').hidden=!modern;
  $('outputCount').textContent=data.nx+' × '+data.ny+' peces';
  $('findForm').disabled=!!draft;
  const formTiles=data.version>=33?data.tiles.flatMap((t,i)=>!t.zone&&Object.hasOwn(reliefNames,t.summit)?[i]:[]):[];
  const regions=(data.zones??[]).filter(z=>z.kind==='fjord'||z.kind==='gorge');
  $('findForm').hidden=editing||!formTiles.length&&!regions.length;
  if(!$('findForm').hidden)$('findForm').replaceChildren(new Option('Explora els accidents…',''),new Option('Tot el tauler','all'),
    ...regions.map(z=>new Option(zoneTypes[z.kind]+' · '+id(data.tiles[z.y*data.nx+z.x])+'–'+id(data.tiles[(z.y+z.h-1)*data.nx+z.x+z.w-1]),z.y*data.nx+z.x)),
    ...formTiles.map(i=>new Option(id(data.tiles[i])+' · '+reliefNames[data.tiles[i].summit],i)));
  $('zoneBar').hidden=!zoning;
  $('riverActions').hidden=!!draft||zoning||matching||painting;
  $('scale').value=data.scale??'legacy';
  $('scale').lastElementChild.hidden=$('scale').lastElementChild.disabled=modern;
  if(modern){
    const {km}=scales[data.scale],span=kmPerTile(km,sideOf(data));
    $('tileControl').hidden=$('boardSize').hidden=data.version<17;
    $('boardSummary').textContent=data.nx+' × '+data.ny+' peces';
    $('growBoard').hidden=data.version<23;
    for(const {button,id,dx,dy,cut} of growthEdges){
      const sign=cut?-1:1;
      const error=sizeError(data.nx+sign*Math.abs(dx),data.ny+sign*Math.abs(dy));
      $(button).disabled=!!error;
      $(button).title=error||$(id).title;
    }
    $('sideLength').value=sideOf(data);
    const area=fmt(span*data.nx)+' × '+fmt(span*data.ny)+' km';
    $('dimensionsGuide').dataset.area=area;
    $('extent').textContent='1:'+(km*20000).toLocaleString('ca')+' · '+area+' · Altures i símbols exagerats';
    if(data.version>=9)$('extent').textContent+=' · '+landscapesByScale[data.scale].description;
    $('bridges').checked=data.bridges??data.version>=8;
    $('followCoast').parentElement.hidden=data.version<46||!data.modular;
    $('followCoast').checked=!!data.followCoast;
    $('tunnels').parentElement.hidden=data.version<24;
    $('tunnels').checked=!!data.tunnels;
    $('localOptions').hidden=data.version<12||data.version<23&&data.scale!=='local';
    $('streams').parentElement.hidden=data.version<38&&data.scale!=='local';
    $('paths').parentElement.hidden=data.version>=44||data.version<38&&data.scale!=='local';
    $('farms').parentElement.hidden=data.version>=44||data.scale!=='local'&&data.version<43;
    $('smallDensity').hidden=data.version<44;
    if(data.version>=44)for(const key of ['paths','farms'])$(key+'Density').value=data.details[key];
    $('farms').nextSibling.textContent=data.version<43?' Masies aïllades':data.scale==='local'?' Masies i veïnats':' Petits nuclis vora les vies';
    $('rocks').parentElement.hidden=data.version<23;
    $('fields').parentElement.hidden=data.version<47||data.scale==='continental';
    $('fields').checked=!!data.fields;
    const fields=group.children.filter(g=>g.userData.features?.fields).length;
    $('fieldCount').textContent=!data.fields?'':fields?' · '+fields+(fields===1?' peça':' peces'):' · Cap plana apta';
    $('rocks').checked=!!data.rocks;
    const rocks=group.children.filter(g=>g.userData.features?.rocks).length;
    $('rockCount').textContent=!data.rocks?'':rocks?' · '+rocks+(rocks===1?' peça':' peces'):' · Cap peça apta';
    if(data.details)for(const key of ['streams','farms','paths'])$(key).checked=data.details[key];
    if(data.version>=12)$('extent').textContent+=' Vies de '+profileFor(t).road.toLocaleString('ca')+' mm.';
    $('town').value=t.town??'';
    $('zoneTool').hidden=data.version<13;
    $('town').lastElementChild.disabled=$('town').lastElementChild.hidden=data.version<13;
    $('town').disabled=!data.land[active]||!!t.zone;
    const {houses:count,features}=group.children[active].userData;
    const what=data.scale==='local'?' edificis':data.version>=12&&data.scale==='continental'?(count===1?' nucli':' illes urbanes'):' agrupacions';
    $('townInfo').textContent=t.town?(count?count+what+' · '+id(t):'Sense espai prou planer. Prova una altra peça.'):
      t.zone?zoneTypes[t.zone.kind]+' · '+(t.zone.cells?.length??(t.zone.w+' × '+t.zone.h))+' peces':data.land[active]?'Pots afegir un nucli a '+id(t)+'.':'Tria una peça de terra per afegir-hi un nucli.';
    $('detailInfo').textContent=[features?.secondStream?'2 torrents':features?.stream&&'Torrent',features?.homes?.length?features.homes.length+(data.scale==='local'?(features.homes.length===1?' casa':' cases'):(features.homes.length===1?' agrupació':' agrupacions')):features?.secondFarm?'2 masies':features?.farm&&'Masia',features?.paths?.length>1?features.paths.length+' camins':features?.secondPath?'2 senders':features?.path&&'Sender',features?.rocks&&'Roques'].filter(Boolean).join(' · ');
  }else $('extent').textContent='Tria una escala per activar poblacions i vies amb el generador nou.';
  $('places').hidden=!modern||editing;
  $('zoneShortcut').hidden=!t.zone;
  $('town').hidden=$('town').labels[0].hidden=!!t.zone;
  $('roadBar').hidden=!roadEdit;
  $('coastTools').hidden=editing||!data.land;
  $('drawRiver').hidden=$('tributary').hidden=painting||roadEdit||zoning;
  $('type').parentElement.hidden=editing||!!t.zone&&!t.lake;
  $('type').hidden=$('type').labels[0].hidden=!!t.lake;
  $('blockBase').disabled=$('isolate').disabled=$('block').disabled=!!draft||painting||roadEdit||zoning||matching;
}
function editPlaces(change,index=active){
  const next=structuredClone(data);
  change(next);solve(next);applyBasin(next,index);
}
$('modular').onchange=()=>{
  try{
    editPlaces(b=>{
      b.version=Math.max(35,b.version);if(b.autoNetwork)b.density??={...normalDensity};b.side??=50;b.tunnels??=true;b.summits??={};b.modular=$('modular').checked;b.engrave??=true;
      for(const tile of b.tiles)tile.revision=b.version;
    });
  }catch(error){$('modular').checked=!!data.modular;$('help').textContent=error.message}
};
$('engrave').onchange=()=>editPlaces(b=>{b.engrave=$('engrave').checked});
$('newFoot').onclick=()=>editPlaces(b=>{b.foot??='S1C';b.codeVersion=2});
$('clipFoot').onchange=$('inkCode').onchange=()=>editPlaces(b=>{
  if(!b.foot)b.codeVersion=2;
  b.foot=($('clipFoot').checked?'P1':'S1')+($('inkCode').checked||!b.foot?'C':'');
});
$('clipSTL').onclick=()=>save(binarySTL(flexKey(.06)),'papallona-flex-A-006.stl');
$('upgradeCodes').onclick=()=>editPlaces(b=>{
  b.version=35;if(b.autoNetwork)b.density??={...normalDensity};b.side??=50;b.tunnels??=true;b.summits??={};b.modular??=true;b.engrave??=true;
  for(const t of b.tiles)t.revision=35;
});
const rims=()=>group.children.map(obj=>obj.userData.rim);
const bp=blueprint({project,refresh:appearance,each(visit){
  if(mix.active)mix.each(visit);
  else group.children.forEach((g,i)=>visit(g,i,id(data.tiles[i])));
}});
$('bpOpen').onclick=()=>{
  start=null;actions.dismiss();bp.toggle(!bp.active);appearance();
};
const mix=shuffleViewer({
  add(tile){
    const obj=tileObject(tile,data.tiles.length);
    dress(obj,data.tiles.length,null,settings(data));
    scene.add(obj);return obj;
  },
  remove(obj){scene.remove(obj);dispose(obj)},
  draw,fit,project,pose:top=>{configureLight();pose(top)},
  finish(restore){
    spread=restore.spread;
    place();configureLight();pose(restore.top);
    camera.position.copy(restore.eye);camera.zoom=restore.zoom;
    camera.updateProjectionMatrix();controls.target.copy(restore.target);controls.update();
    appearance();
  }
});
$('mixOpen').onclick=()=>{
  if(mix.active){mix.close();return}
  if(building||exporting||!data.modular)return;
  start=null;actions.dismiss();actions.reset();
  const restore={top:camera===orthographic,eye:camera.position.clone(),target:controls.target.clone(),zoom:camera.zoom,spread};
  if(!mix.open({board:data,objects:[...group.children],names:data.tiles.map(id),nx:data.nx,save,capacity:slotsAvailable,
    half:sideOf(data)/2,pitch:boardPitch(),restore,outline:ringMaterial}))
    alert('Aquestes peces tenen pocs encaixos compatibles. No s’ha trobat cap altra disposició completa.');
};
function inspectPiece(i){
  $('block').value='1x1';
  choose(i);sidePanel('print');$('printPanel').open=true;outputScope(true);preview(true,true);
}
const offerLot=inventory(()=>({data,active,capacity:slotsAvailable,tiles:group.children.map(obj=>obj.userData)}),save,(board,i)=>{
  if(board===data){$('library').close();inspectPiece(i);return}
  if(needsConfirmation('personal')&&!confirm('Vols substituir el tauler personal? Es perdran els canvis sense desar.'))return;
  $('library').close();
  // Només cal un entorn petit per inspeccionar i reimprimir la peça.
  // La finestra conserva el context complet del generador sense carregar
  // al visor centenars de malles que quedarien amagades.
  if(board.version>=47&&board.tiles.length>16){
    const {c,r}=board.tiles[i],x=Math.max(0,Math.min(c-1,board.nx-4)),y=Math.max(0,Math.min(r-1,board.ny-4));
    init('personal',cropLandscape(board,4,4,x,y),(r-y)*4+c-x);
  }else init('personal',board,i);
});
const fitSide=()=>Number($('matchSide').value);
const turnText=n=>n?n*90+'° ↻':'sense gir';
function candidate(){
  const [index,turn]=$('matchPiece').value.split('/').map(Number);
  return {index,turn,side:fitSide()};
}
function matchText(){
  const {index,turn,side}=candidate();
  const a=id(data.tiles[active]),b=id(data.tiles[index]);
  if(active===index)return 'Gira '+a+' '+turnText(turn)+' al mateix lloc.';
  if(side>=0)return 'Situa '+b+[' al nord',' a l’est',' al sud',' a l’oest'][side]+' de '+a+' ('+turnText(turn)+').';
  return 'Posa '+b+' a '+a+' ('+turnText(turn)+') i '+a+' a '+b+' ('+turnText((4-turn)%4)+').';
}
function refreshMatches(){
  const side=fitSide(),list=$('matchPiece');
  matches=optionsFor(rims(),active,side);
  const pieces=matches.filter((a,i)=>i!==active&&a.length).length;
  $('matchTitle').textContent='Encaixos de '+id(data.tiles[active]);
  $('matchCount').textContent=pieces+(pieces===1?' altra peça compatible':' altres peces compatibles')+
    (matches[active].length?' · admet girs':'');
  list.replaceChildren();
  for(const [i,turns] of matches.entries())for(const turn of turns){
    const option=new Option(id(data.tiles[i])+' · '+turnText(turn),i+'/'+turn);
    list.add(option);
  }
  list.hidden=$('matchTry').hidden=!list.length;
  $('matchHint').textContent=list.length?matchText():side<0?'Prova un sol costat per construir una altra disposició.':'Cap altra peça té aquesta vora compatible.';
  $('matchTry').textContent='Prova al visor';
}
function drawMatches(cell){
  const chosen=$('matchPiece').value?candidate():null;
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold '+Math.min(12,Math.floor(cell*.38))+'px system-ui';
  for(const [i,t] of data.tiles.entries()){
    const x=gap+cell*t.c,y=gap+cell*t.r,turns=matches[i]??[];
    const selected=i===active,target=chosen?.index===i;
    const button=$('touchGrid').children[i];
    button.setAttribute('aria-label',id(t)+(selected?', seleccionada':turns.length?', compatible, '+turns.map(turnText).join(', '):', incompatible'));
    if(!selected&&!turns.length){
      ctx.fillStyle='#fffef9aa';ctx.fillRect(x,y,cell,cell);continue;
    }
    ctx.fillStyle=selected?'#aa480f':target?'#174b3e':'#f3fff5';
    const u=x+cell/2,v=y+cell/2;
    ctx.beginPath();ctx.arc(u,v,cell*.46,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=selected||target?'white':'#174b3e';
    ctx.fillText(selected?id(t):(target?chosen.turn:turns[0])*90+'°',u,v,cell*.79);
  }
  ctx.restore();
}
function clearTrial(){
  if(!trial)return;
  const {side}=trial;trial=null;
  place();appearance();
  if(side>=0)pose(camera===orthographic);
  $('matchTry').textContent='Prova al visor';
}
function inspectFits(on){
  clearTrial();
  if(on&&solo)preview(false);
  matching=on;
  if(on){mono=false;$('matchSide').value='-1'}
  else for(const [i,button] of Array.from($('touchGrid').children).entries())
    button.setAttribute('aria-label',id(data.tiles[i]));
  choose(active);updateHelp();
}
$('matches').onclick=()=>{$('boardPanel').open=true;inspectFits(true)};
$('matchClose').onclick=()=>inspectFits(false);
$('matchSide').onchange=()=>{clearTrial();refreshMatches();mapDraw()};
$('matchPiece').onchange=()=>{clearTrial();$('matchHint').textContent=matchText();mapDraw()};
$('matchTry').onclick=()=>{
  if(trial){clearTrial();return}
  trial=candidate();place();appearance();
  if(trial.side>=0)pose(camera===orthographic);
  $('matchTry').textContent='Torna a l’original';
};
$('fitChange').onclick=()=>{
  const profiles=rims();
  for(let offset=1;offset<=profiles.length;offset++){
    const i=(active+offset)%profiles.length;
    if(!data.land[i]&&!data.tiles[i].zone&&!data.tiles[i].hydro.segments.length)continue;
    if(optionsFor(profiles,i,fitSide()).some((a,j)=>j!==i&&a.length)){pick(i);return}
  }
  $('help').textContent=data.modular?'No hi ha més exemples sobre terra. Prova un lateral.':'Activa «Peces modulars» per tenir més combinacions.';
};
$('matchSheet').onclick=()=>save(fitSheet(data,rims()),title()+'-encaixos.html');
$('scale').onchange=()=>editPlaces(b=>{
  if(!b.scale){
    if(b.version===5)finishBoard(b,false,palette);
    b.version=35;if(b.autoNetwork)b.density??={...normalDensity};b.side??=50;b.tunnels??=true;b.summits??={};b.modular=true;b.engrave=true;b.bridges=true;b.towns={};b.roads=[];b.details={streams:true,farms:true,paths:true};b.zones=[];
    for(const tile of b.tiles)tile.revision=35;
  }
  b.scale=$('scale').value;
});
for(const key of ['streams','farms','paths'])$(key).onchange=()=>editPlaces(b=>{
  b.details[key]=$(key).checked;
});
$('rocks').onchange=()=>editPlaces(b=>{
  if($('rocks').checked)b.rocks=slotsAvailable;
  else delete b.rocks;
});
$('tunnels').onchange=()=>editPlaces(b=>{b.tunnels=$('tunnels').checked});
$('followCoast').onchange=()=>editPlaces(b=>{b.followCoast=$('followCoast').checked});
$('fields').onchange=()=>editPlaces(b=>{b.fields=$('fields').checked?slotsAvailable:0});
$('bridges').onchange=()=>editPlaces(b=>{
  if(b.version>=9){b.bridges=$('bridges').checked;return}
  b.version=$('bridges').checked?8:7;
  for(const t of b.tiles)t.revision=b.version;
});
$('town').onchange=()=>editPlaces(b=>{
  if($('town').value)b.towns[active]=$('town').value;
  else delete b.towns[active];
});
for(const [value,name] of Object.entries({...zoneTypes,terraces:'Estanys en terrasses',original:'Recupera el terreny original'}))
  $('zoneType').add(new Option(name,value));
const terracing=()=>$('zoneType').value==='terraces';
const freeLake=()=>data.version>=20&&($('zoneType').value==='lake'||terracing());
function describeZone(){
  const lake=$('zoneType').value==='lake',restore=$('zoneType').value==='original';
  const kind=$('zoneType').value;
  const regional=kind==='fjord'||kind==='gorge';
  $('lakeHint').hidden=!lake&&!terracing()&&!regional;
  $('lakeHint').textContent=terracing()?'Marca grups de dues peces o més al mateix riu de muntanya. Deixa almenys una peça de riu entre grups. Si hi ha prou desnivell, s’hi formarà una cascada.':
    freeLake()?'Tria peces contigües de muntanya sense vies ni poblacions. El llac admet diversos afluents i una sola sortida.':
    'Tria 2 × 2 peces modulars de muntanya amb una entrada i una sortida de riu per peces diferents.';
  if(kind==='fjord')$('lakeHint').textContent='Tria una costa lliure de vies i rius. Inclou mar obert en un extrem i muntanya cap a dins, almenys 2 × 3 peces.';
  if(kind==='gorge')$('lakeHint').textContent='Inclou almenys dues peces consecutives d’un riu a terra, sense estanys, carreteres ni nuclis.';
  $('zoneClear').hidden=!rect;
  $('zoneApply').textContent=restore?'Recupera':freeLake()?(editingZone?'Actualitza el llac':'Crea el llac'):'Converteix';
  $('zoneApply').disabled=!rect||corner!==null||freeLake()&&rect.cells.length<2;
  $('zoneHint').textContent=!rect?(freeLake()?'Tria la primera peça.':'Tria la primera cantonada o una regió existent.'):
    rect.cells?rect.cells.length+' '+(rect.cells.length===1?'peça seleccionada':'peces seleccionades'):
    corner!==null?id(data.tiles[corner])+' · Tria la cantonada oposada.':
    id({c:rect.x,r:rect.y})+' – '+id({c:rect.x+rect.w-1,r:rect.y+rect.h-1})+' · '+rect.w+' × '+rect.h+' peces';
  if(terracing()){
    const groups=lakeGroups(data,rect?.cells??[]);
    $('zoneApply').textContent='Crea les terrasses';
    $('zoneApply').disabled=groups.length<2||groups.some(g=>g.length<2);
    if(rect)$('zoneHint').textContent+=groups.length===1?' · 1 grup':' · '+groups.length+' grups';
  }
  appearance();updateHelp();
}
$('zoneClear').onclick=()=>{rect=corner=editingZone=null;describeZone()};
$('zoneType').onchange=()=>{
  if(terracing()&&editingZone)editingZone=rect=null;
  if($('zoneType').value==='original'&&editingZone)rect=editingZone;
  else if(freeLake()&&rect&&!rect.cells)
    rect=selectionBox(data,data.tiles.flatMap((t,i)=>contains(rect,t,data.nx)?[i]:[]));
  else if(!freeLake()&&rect?.cells)rect=editingZone=null;
  if(freeLake())corner=null;
  describeZone();
};
function editZone(on){
  if(on&&solo)preview(false);
  if(on)mono=false;
  zoning=on;corner=rect=editingZone=null;
  if(on){
    $('zoneType').value='pair';
    for(const option of $('zoneType').options)if(['fjord','gorge'].includes(option.value))
      option.disabled=option.hidden=!data.modular||data.version<33;
    const lake=$('zoneType').querySelector('[value="lake"]');
    const chain=$('zoneType').querySelector('[value="terraces"]');
    chain.hidden=chain.disabled=data.version<21||!data.modular;
    lake.hidden=lake.disabled=data.version<19;
    lake.textContent=data.version>=20?'Llac de muntanya · forma lliure':'Llac de muntanya · 2 × 2';
    describeZone();
    if(data.tiles[active].zone)pickZone(active);
  }
  choose(active);updateHelp();
}
function pickZone(i){
  const existing=data.tiles[i].zone;
  if(terracing()&&existing){$('zoneHint').textContent='Aquesta peça ja és dins d’una regió. Tria una peça lliure.';return}
  if(freeLake()&&(rect||!existing||editingZone)){
    const cells=new Set(rect?.cells);
    if(cells.has(i))cells.delete(i);else cells.add(i);
    rect=selectionBox(data,[...cells]);
  }else if(corner===null&&existing){
    editingZone=rect=existing;$('zoneType').value=existing.kind;
    $('zoneType').onchange();return;
  }else if(corner===null){
    editingZone=null;
    corner=i;rect=bounds(data,i,i);
    if($('zoneType').value==='original')$('zoneType').value='pair';
  }else{
    rect=bounds(data,corner,i);corner=null;
  }
  describeZone();
}
$('zoneShortcut').onclick=()=>{$('boardPanel').open=true;editZone(true)};
$('zoneTool').onclick=()=>editZone(true);
$('zoneCancel').onclick=()=>editZone(false);
$('zoneApply').onclick=()=>{
  let next;
  try{next=terracing()?terraces(data,rect.cells):convertZone(data,rect,$('zoneType').value,editingZone??rect)}
  catch(error){$('zoneHint').textContent=error.message;return}
  const index=rect.cells?.[0]??rect.y*data.nx+rect.x;
  zoning=false;corner=rect=null;
  applyBasin(next,index);
};
function editRoad(on){
  if(on&&solo)preview(false);
  roadEdit=on;roadStart=null;
  $('roadMode').value='add';
  choose(active);updateHelp();
}
$('roadTool').onclick=()=>editRoad(true);
$('roadEnd').onclick=()=>editRoad(false);
$('roadMode').onchange=()=>{roadStart=null;updateHelp()};
function changeBridge(around){
  if(building||around&&!detour)return;
  const next=structuredClone(data);
  try{replaceBridge(next,active,around?detour:null);solve(next)}
  catch(error){$('detourHint').textContent=error.message;return}
  roadStart=null;
  applyBasin(next,active,true,around?'Carretera desviada per terra.':'Tram retirat.');
}
$('switchCoast').onclick=()=>{
  if(building||coastSide(data.tiles[active])<0)return;
  editPlaces(b=>{
    const t=b.tiles[active];
    if(t.coastRoad)delete t.coastRoad;
    else t.coastRoad=true;
  });
};
$('goAround').onclick=()=>changeBridge(true);
$('removeSpan').onclick=()=>changeBridge(false);
function selectBridge(i){
  roadStart=null;
  sidePanel('edit');
  $('boardPanel').open=true;
  choose(i);updateHelp();
  requestAnimationFrame(()=>$('bridgeTools').scrollIntoView({block:'nearest'}));
}
function pickRoad(i){
  if(data.tiles[i].seaway){selectBridge(i);return}
  if(data.tiles[i].zone){$('help').textContent='Recupera primer el terreny de la regió.';return}
  if(!data.land[i]){$('help').textContent=data.version>=43?'Tria dues ribes oposades amb una sola peça de mar lliure al mig. Activa «Ponts» i «Peces modulars».':'Les vies només poden unir peces de terra.';return}
  if(!canLink(data,roadStart,i)){
    roadStart=roadStart===i?null:i;choose(i);updateHelp();return;
  }
  const pairs=roadPairs(data,roadStart,i),erase=$('roadMode').value==='erase';
  const matches=([u,v])=>pairs.some(([a,b])=>a===u&&b===v);
  roadStart=i;
  if(erase===data.roads.some(matches))editPlaces(next=>{
    if(erase)next.roads=next.roads.filter(p=>!matches(p));
    else next.roads.push(...pairs);
  },i);
  else{choose(i);updateHelp()}
}
function brushHint(){
  switch(brushes.value){
    case 'wood':case 'crop':case 'grass':case 'auto':return 'Pinta la coberta en terreny apte. «Natural» recupera la vegetació i els camps automàtics.';
    case 'fluvial':return 'Toca una peça amb riu per seguir la llera. Sense riu, hi haurà una vall seca.';
    case 'volcano':case 'plateau':return 'Toca una peça de terra. A «Forma de la peça» pots provar altres variants amb les mateixes vores.';
    case 'dunes':case 'desert':return 'Arrossega per pintar sorra amb vores de plana. Les peces vermelles es conserven.';
    default:return 'Toca una peça o arrossega per pintar-ne unes quantes. Les vermelles estan protegides.';
  }
}
function setPaint(on){
  cancelStroke();clearHover();
  painting=on;
  controls.enableRotate=!on&&camera===perspective;
  if(on&&solo)preview(false);
  $('coastTools').hidden=on||!data.land;
  $('drawRiver').hidden=$('tributary').hidden=on;
  $('type').parentElement.hidden=on;
  if(on)mono=false;
  choose(active);updateHelp();
  brushes.show(on);
  if(!on)$('paint').focus({preventScroll:true});
}
$('paint').onclick=()=>setPaint(true);
$('finishPaint').onclick=()=>setPaint(false);
function toggleDrawing(on){
  if(on)$('scalePanel').hidden=$('places').hidden=true;
  $('coastTools').hidden=on||!data.land;
  $('findForm').hidden=true;
  $('outputHelp').hidden=!on;
  $('printPanel').querySelector('.download').hidden=on;
  $('materialsPanel').hidden=on;
  if(on)$('printPanel').open=true;
  $('piecePanel').hidden=$('sizePanel').hidden=$('fitsPanel').hidden=on;
  $('exitTools').hidden=true;
  $('riverActions').hidden=on;$('riverDraft').hidden=!on;
  for(const key of ['save','one','all','block','mark','isolate','blockBase','mono'])$(key).disabled=on;
  $('openLot').disabled=on||exporting;
  lockBatch(on||exporting);
  $('type').parentElement.hidden=on;
  $('id').setAttribute('aria-label',on?'Dibuixa el curs':'Peça seleccionada');
  $('removeBranch').hidden=on||removable(active)<1;
}
function beginDrawing(branch){
  if(solo)preview(false);
  $('gradeOut').value='valley';
  draft={path:[],branch,routes:branch||data.land?(data.routes??example()):[]};
  mono=false;appearance();drawingTools();
  toggleDrawing(true);updateDraft();
}
function stopDrawing(){
  draft=null;toggleDrawing(false);
  for(const el of $('touchGrid').children)el.removeAttribute('aria-disabled');
  guide3d();choose(active);updateHelp();
}
function pick(i){
  if(matching){clearTrial();choose(i);return}
  if(zoning){pickZone(i);return}
  if(roadEdit){pickRoad(i);return}
  if(painting){
    clearHover();commitStroke(dab(i));return;
  }
  if(!draft&&fittedBlock()&&!$('oneScope').hidden){actions.dismiss();choose(i);return}
  if(!draft&&data.tiles[i].seaway){actions.dismiss();selectBridge(i);tour?.('scene');return}
  if(!draft){actions.select();choose(i);tour?.('scene');return}
  const {routes,path}=draft;
  if(!allowed(i)){
    $('help').textContent='Tria una peça marcada en taronja. Cal avançar per un costat, sense repetir peces.';
    return;
  }
  path.push(i);
  if(!data.tiles[i].lake&&!finished(routes,path,data)){updateDraft();return}
  let next;
  try{next=setRoutes(data,[...routes,connectShore(data,path)],!routes.length)}
  catch(error){path.pop();updateDraft();$('help').textContent=error.message;return}
  stopDrawing();applyBasin(next,path[0]);
}
$('exitRiver').onclick=()=>{
  const {path,routes}=draft;
  const b=data.version===5?finishBoard(structuredClone(data),false,palette):data;
  const exits={...b.exits,[path.at(-1)]:{side:$('sideOut').value,mode:$('gradeOut').value}};
  const next=setRoutes(b,[...routes,path],!routes.length,exits);
  stopDrawing();applyBasin(next,path.at(-1));
};
$('drawRiver').onclick=()=>beginDrawing(false);
$('tributary').onclick=()=>beginDrawing(true);
$('cancelRiver').onclick=stopDrawing;
$('backRiver').onclick=()=>{draft.path.pop();updateDraft()};
$('removeBranch').onclick=()=>{
  const index=removable(active);
  if(index<0)return;
  const removed=new Set(),routes=[],exits=data.exits&&{...data.exits};
  data.routes.forEach((path,i)=>{
    if(i===index||removed.has(path.at(-1))){
      if(isMain(i)&&exits){removed.add(path.at(-1));delete exits[path.at(-1)]}
      for(const cell of path.slice(0,-1))removed.add(cell);
    }else routes.push(path);
  });
  try{applyBasin(setRoutes(data,routes,false,exits),active)}
  catch(error){$('help').textContent=error.message+' Recupera primer el terreny original de la regió.'}
};
$('undoGrowth').onclick=$('undoPaint').onclick=$('undoRiver').onclick=()=>{
  const last=history.pop();
  if(last){
    if(roadEdit&&!last.board.scale)roadEdit=false;
    roadStart=null;
    applyBasin(last.board,last.index,false);
  }
};
document.addEventListener('keydown',e=>{if(!world.active&&e.key==='Escape'&&!document.querySelector('dialog[open]')){if(draft)stopDrawing();else if(roadEdit)editRoad(false);else if(painting)setPaint(false);else if(zoning)editZone(false);else if(matching)inspectFits(false)}});
map.onclick=e=>{
  const box=map.getBoundingClientRect(),cell=(box.width-gap*2)/data.nx;
  const x=(e.clientX-box.x-gap)/cell,y=(e.clientY-box.y-gap)/cell;
  if($('edit').checked){
    const c=Math.round(x),r=Math.round(y);
    if(Math.hypot(x-c,y-r)*cell>13||data.grid[r]?.[c]===undefined)return;
    data.grid[r][c]=$('level').value;
    refresh(data).forEach(replace);choose(active);
  }else if(x>=0&&y>=0&&x<data.nx&&y<data.ny)pick(Math.floor(x)+Math.floor(y)*data.nx);
};
function change(delta){
  if(data.routes){
    const next=structuredClone(data),tile=next.tiles[active];
    tile.variant=(tile.variant-1+delta+15)%15+1;
    if(tile.lake){solve(next);applyBasin(next,active);return}
    if(tile.summit!=='fjord'&&tile.hydro.shoreSide!==undefined){
      if($('type').value)tile.shore=$('type').value;
      else delete tile.shore;
    }else tile.kind=$('type').value;
    if(tile.kind==='tarn')next.summits[active]='tarn';
    else if(tile.summit==='tarn'&&tile.hydro.segments.length)
      next.summits[active]=tile.hydro.segments.length>1?'valley':'cirque';
    solve(next);applyBasin(next,active);return;
  }
  const t=data.tiles[active];
  t.variant=(t.variant-1+delta+15)%15+1;
  t.kind=$('type').value;replace(active);choose(active);
}
$('type').onchange=()=>change(0);$('prev').onclick=()=>change(-1);$('next').onclick=()=>change(1);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!document.querySelector('dialog[open]')){
    if(world.active)world.close();
    else if(bp.active)$('bpOpen').click();
    else if(mix.active)mix.close();
    else{actions.dismiss();draw()}
  }
});
$('spread').onclick=()=>{
  spread=!spread;
  if(mix.active){$('spread').setAttribute('aria-pressed',String(spread));mix.spacing(boardPitch());return}
  place();guide3d();fit();
};
$('angle').onclick=()=>pose(false);$('top').onclick=()=>pose(true);
function showInk(on){
  bp.toggle(false);
  ink=on;mono=false;
  paintColors();if(solo)preview(false);else appearance();
}
$('ink').onclick=()=>showInk(true);
$('landscapeView').onclick=()=>showInk(false);
function finish(forest,colors){
  const next=finishBoard(structuredClone(data),forest,colors);
  if(data.routes)applyBasin(next,active);
  else{
    const prev=data;data=next;
    if(prev.forest!==forest)data.tiles.forEach((_,i)=>replace(i));
    choose(active);
  }
  if(!ink||mono||solo||!data.routes)showInk(true); if(!data.routes)batchInfo();
}
function assignPrint(profile){
  const next=structuredClone(data);
  next.print=profile;
  if(next.rocks||next.fields)solve(next);
  if(data.routes)applyBasin(next,active);
  else{data=next;choose(active);batchInfo()}
  showInk(true);
}
const swatches=categories.map((name,i)=>{
  $('filamentCount').add(new Option(i+1,i+1));
  const label=document.createElement('label'),input=document.createElement('input');
  input.type='color';input.setAttribute('aria-label','Color del filament '+(i+1));
  input.onchange=()=>{
    const profile=structuredClone(settings(data));
    profile.colors[i]=input.value.toUpperCase();assignPrint(profile);
  };
  label.append(input,'F'+(i+1));$('paints').append(label);
  const row=document.createElement('label'),chip=document.createElement('i'),select=document.createElement('select');
  select.setAttribute('aria-label',name);
  select.onchange=()=>{
    const profile=structuredClone(settings(data));
    profile.assignments[i]=+select.value;assignPrint(profile);
  };
  row.append(name,chip,select);$('assignments').append(row);
  return {label,input,row,select,chip};
});
$('sand').onchange=()=>assignPrint({...settings(data),sand:$('sand').checked});
const priorityInputs=categories.map(name=>{
  const label=document.createElement('label'),input=document.createElement('input');
  input.type='checkbox';
  input.onchange=()=>{
    const protect=priorityInputs.flatMap((box,i)=>box.checked?[i]:[]);
    assignPrint({...settings(data),protect});
  };
  label.append(input,name);$('protectedColors').append(label);
  return input;
});
$('conflictSelect').onchange=e=>{
  if(e.target.value!=='')choose(Number(e.target.value));
};
$('reviewColors').onclick=()=>{
  revealColors();
  $('conflictSelect').focus();
};
function syncPriorities(profile,plan,item){
  $('priorityPanel').hidden=!plan||plan.preserve||slotsAvailable>=categories.length;
  const conflicts=plan?.conflicts??[],count=knownPrinter?conflicts.length:0;
  $('colorBadge').hidden=$('colorNotice').hidden=$('reviewColors').hidden=!count;
  if(!plan)return;
  $('sand').checked=keepSand(data,profile);
  const protect=plan.priorities,limit=Math.min(4,slotsAvailable);
  $('priorityCount').textContent='· '+protect.length+'/'+limit;
  $('priorityHelp').textContent='Prioritza fins a '+limit+(limit===1?' categoria.':' categories.')+' Només ocupen una bobina on apareixen.';
  priorityInputs.forEach((box,i)=>{
    box.checked=protect.includes(i);
    box.disabled=!box.checked&&protect.length>=limit;
  });
  if(!count)return;
  const blocks=+$('batchX').value>1||+$('batchY').value>1;
  const units=count===1?(blocks?'1 bloc':'1 peça'):count+(blocks?' blocs':' peces');
  $('colorBadge').textContent=count;
  $('colorBadge').title=units+(item.report?' amb conflictes de capes':' amb més de '+colorCount(slotsAvailable));
  $('reviewColors').textContent='Revisa els colors de '+units;
  $('conflictText').textContent=$('colorBadge').title;
  const firstIndex=x=>x.area.tiles[0].r*data.nx+x.area.tiles[0].c;
  const select=$('conflictSelect');
  select.replaceChildren(new Option('Tria una peça per revisar…',''),
    ...conflicts.slice().sort((a,b)=>firstIndex(a)-firstIndex(b)).map(x=>new Option(x.name+' · '+(x.report?(x.report.status==='mapping'?'Revisa les ranures':x.report.peak+' colors a la capa '+x.report.peakLayer):x.required+(plan.preserve?' colors':' colors → '+slotsAvailable)),firstIndex(x))));
  select.value=conflicts.includes(item)?firstIndex(item):'';
  if(plan.preserve){
    $('mergeInfo').textContent=item.report?layerSummary(item.report):item.required>slotsAvailable?item.name+' necessita '+item.required+' filaments. Es conservaran tots al 3MF.':'';
    return;
  }
  $('mergeInfo').textContent=item.merged.map(k=>(k===0&&item.beach?'Sorra i terra':categories[k])+' → C'+(item.assignments[k]+1)).join(' · ');
}
function syncMaterials(){
  printChoice();
  syncBlockPrint();
  const profile=settings(data),{colors,assignments}=profile,count=colors.length;
  const plan=currentPlan(),item=plan?.tileColors[active],prefix=plan?'C':'F';
  syncPriorities(profile,plan,item);
  const names=namesFor(profile);
  const target=Math.min(slotsAvailable,categories.length);
  $('filamentCount').querySelector('[value=auto]').textContent=target===categories.length?'Tots els colors':'Redueix a '+target;
  $('filamentCount').value=profile.auto?(plan.preserve?'exact':'auto'):count;
  $('autoInfo').hidden=!plan;
  $('mattePalette').disabled=colors.every((c,i)=>c.toUpperCase()===matte[i]);
  $('mattePalette').textContent=$('mattePalette').disabled?'✓ Bambu PLA Matte':'Aplica Bambu PLA Matte';
  $('spoolList').replaceChildren(...colors.map((c,i)=>{
    const line=document.createElement('div');
    line.textContent=prefix+(i+1)+' · '+(matteName(c)||c.toUpperCase());
    return line;
  }));
  $('colorHint').hidden=!plan&&count<=slotsAvailable;
  if(!plan)$('colorHint').textContent='El 3MF manual tindrà '+filamentLabel(count)+' i la impressora en pot gestionar '+slotsAvailable+'.';
  if(plan){
    $('colorHint').textContent=!knownPrinter&&plan.conflicts.length?'Confirma la capacitat de la impressora per revisar els colors.':
      slotsAvailable>=categories.length?'La impressora admet tota la paleta.':
      item.report?'Els avisos indiquen les peces amb conflictes de capa o de ranura. '+item.name+' · '+layerSummary(item.report):
      plan.preserve?'El 3MF conserva els colors del visor. Els avisos marquen les peces o blocs que superen la capacitat de la impressora.':
      'Cada peça o bloc es limita a '+filamentLabel(target)+'. Els colors poden canviar a les juntes.';
    $('autoInfo').textContent=item.name+' · '+item.selected.map(s=>prefix+(s+1)).join(', ')+'. Base amb '+prefix+(item.base+1)+'.';
    $('autoInfo').prepend(...item.selected.map(s=>{const dot=document.createElement('i');dot.style.background=colors[s];dot.title=names[s];return dot}));
  }
  $('assignmentPanel').hidden=count===1;
  $('assignmentPanel').querySelector('summary').textContent=plan?'Assigna els colors del tauler':'Assigna els filaments';
  $('printHint').textContent=plan?(!knownPrinter&&plan.conflicts.length?'Confirma la capacitat de la impressora al visor. ':plan.preserve&&plan.conflicts.length?'Hi ha plaques amb més de '+filamentLabel(slotsAvailable)+'. ':'Fins a '+filamentLabel(Math.max(...plan.lots.map(l=>l.colors.length)))+' per placa. ')+(plan.lots.length>1?'El ZIP inclou un 3MF per combinació i la guia de filaments.':'Un sol 3MF.')+' Plaques de 256 × 256 mm.':count+(count===1?' filament':' filaments')+' · plaques de 256 × 256 mm.'+(count>1?' Revisa l’espai de purga al laminador.':'');
  swatches.forEach(({label,input,row,select,chip},i)=>{
    label.hidden=i>=count;
    if(i<count){
      input.value=colors[i];label.lastChild.textContent=prefix+(i+1);
      label.title=names[i]+' · '+spoolLabel(colors[i]);input.setAttribute('aria-label',prefix+(i+1)+' · '+label.title);
    }
    row.hidden=i>=5&&(!data.scale||i===7&&data.version<9);
    if(select.length!==count||select.options[0]?.text!==prefix+'1')
      select.replaceChildren(...colors.map((_,j)=>new Option(prefix+(j+1),j)));
    select.value=assignments[i];chip.style.background=colors[assignments[i]];
  });
}
$('filamentCount').onchange=()=>{
  const prior=settings(data);
  if(['auto','exact'].includes($('filamentCount').value)){
    const preserve=$('filamentCount').value==='exact';
    if(prior.auto)return assignPrint({...prior,preserve});
    const profile={...automatic(data.colors),preserve};
    prior.colors.forEach((c,i)=>profile.colors[i]=c);
    return assignPrint(profile);
  }
  const count=+$('filamentCount').value;
  const profile=defaults(count),old=defaults(prior.colors.length);
  for(let i=0;i<Math.min(count,prior.colors.length);i++)profile.colors[i]=prior.colors[i];
  prior.assignments.forEach((slot,i)=>{
    if(slot<count&&slot!==old.assignments[i])profile.assignments[i]=slot;
  });
  assignPrint(profile);
};
$('resetColors').onclick=()=>assignPrint(settings(data).auto?automatic():defaults());
$('mattePalette').onclick=()=>{
  const profile=settings(data);
  assignPrint({...profile,colors:matte.slice(0,profile.colors.length)});
};
$('forest').onchange=()=>finish($('forest').checked,data.colors??palette);
$('mono').onclick=()=>{if(solo){mono=false;preview(false)}else{mono=bp.active||!mono;bp.toggle(false);appearance()}};
function inspect(on){
  preview(on,true);

}
$('isolate').onclick=()=>inspect(!solo);
$('blockBase').onclick=()=>{
  if(!solo)inspect(true);
  if(!solo)return;
  const below=camera.position.z<controls.target.z;
  pose(false);
  if(!below){
    const distance=camera.position.distanceTo(controls.target);
    controls.target.z=0;
    camera.position.set(.2,-.48,-1).setLength(distance*1.12).add(controls.target);
    controls.update();
  }
};
$('block').onchange=()=>fittedBlock()?preview(false):inspect(true);
$('mark').onchange=()=>preview(fittedBlock()?!!solo:true);
const picker=$('examplePicker');
$('pickExample').onclick=()=>{
  picker.showModal();
  picker.querySelector('.info-body').scrollTop=0;
};
$('closeExamples').onclick=()=>picker.close();
picker.onclick=e=>{
  if(e.target!==picker)return;
  const {left,right,top,bottom}=picker.getBoundingClientRect();
  if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)picker.close();
};
for(const key of [...Object.keys(examples),'personal'])$(key).onclick=()=>{
  picker.close();
  if(tab!==key)init(key);
  else tour?.('examples');
};
function original(b,key){
  if(examples[key])return examples[key]();
  if(b.land)return landscape(b.preset,b.nx,b.ny,b.seed,b.style,b.version,b.scale,sideOf(b),!!b.autoNetwork,b.density,b.modular);
  return b.version>=2?newBoard(b.preset,b.seed,b.version):board(b.nx===8);
}
function needsConfirmation(key){
  const k=tabFor(key),old=k===tab?data:boards.get(k);
  return old&&!sameBoard(old,original(old,k));
}
for(const [key,name] of Object.entries(landscapes))$('style').add(new Option(name,key));
const densityNames={rivers:'Rius',branches:'Afluents',towns:'Poblacions',roads:'Carreteres',paths:'Camins',farms:'Petits nuclis'};
const densityLevels=['Cap','Baixa','Normal','Alta'];
for(const key of ['paths','farms']){
  const input=$(key+'Density');
  densityLevels.forEach((title,i)=>input.add(new Option(title,i)));
  input.onchange=()=>editPlaces(b=>{b.details[key]=+input.value});
}
const densityInputs=Object.entries(densityNames).map(([key,title])=>{
  const group=document.createElement('div'),name=document.createElement('span');
  group.className='density';group.setAttribute('role','radiogroup');
  name.textContent=title;name.id='density-'+key;group.setAttribute('aria-labelledby',name.id);group.append(name);
  const buttons=densityLevels.map((level,i)=>{
    const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span');
    input.type='radio';input.name=key;input.value=i;input.checked=i===(normalDensity[key]??2);
    text.textContent=level;label.append(input,text);group.append(label);
    return input;
  });
  $('densityControls').append(group);
  return {key,buttons};
});
function densityValues(){
  return Object.fromEntries(densityInputs.map(({key,buttons})=>[key,buttons.findIndex(input=>input.checked)]));
}
function newLandscape(x,y,side){
  return landscape('random',x,y,$('seed').valueAsNumber,$('style').value,generator,$('newScale').value,side,$('newNetwork').checked,densityValues(),$('newModular').checked);
}
let resizing=false;
const inputs=()=>[$('columns').valueAsNumber,$('rows').valueAsNumber,+$('randomForm').elements.millimetres.value];
// Esquema de les cotes i connexions. El diàleg no necessita cap malla 3D.
function sketchNetwork(ctx,b,step){
  const {nx,ny,land,towns,roads,routes}=b;
  const x=i=>(216-nx*step)/2+(i%nx+.5)*step;
  const y=i=>(152-ny*step)/2+(Math.floor(i/nx)+.5)*step;
  land.forEach((h,i)=>{
    const form=b.summits?.[i];
    ctx.fillStyle=matte[form==='dunes'||form==='desert'?0:[1,2,4,3][h]];
    ctx.fillRect(x(i)-step/2,y(i)-step/2,step-.5,step-.5);
  });
  for(const z of b.zones){
    const start=z.y*nx+z.x,left=x(start)-step/2,top=y(start)-step/2;
    ctx.strokeStyle='#fffcde';ctx.lineWidth=1.3;
    ctx.strokeRect(left+.5,top+.5,z.w*step-1,z.h*step-1);
    if(z.kind!=='fjord')continue;
    const {side,lane,length,branch,fork}=b.tiles[start].zone;
    const point=(s,q)=>[left+step*[q,z.w-s,q,s][side],top+step*[s,q,z.h-s,q][side]];
    ctx.strokeStyle=matte[1];ctx.lineWidth=Math.max(2,step*.3);ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(...point(0,lane));ctx.lineTo(...point(length-.5,lane));
    if(branch){ctx.moveTo(...point(fork,lane));ctx.lineTo(...point(fork,lane+branch))}
    ctx.stroke();
  }
  function lines(paths,color,width){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';
    for(const path of paths){
      ctx.beginPath();ctx.moveTo(x(path[0]),y(path[0]));
      for(const i of path.slice(1))ctx.lineTo(x(i),y(i));
      ctx.stroke();
    }
  }
  lines(routes,'#075c92',Math.max(1.6,step*.15));
  lines(roads,matte[5],Math.max(1,step*.11));
  for(const i of Object.keys(towns)){
    ctx.fillStyle=matte[6];ctx.beginPath();
    ctx.arc(x(i),y(i),Math.max(1.7,step*.2),0,2*Math.PI);ctx.fill();
  }
}
function dimensions(){
  $('networkOption').hidden=resizing||$('style').value!=='mixed';
  $('densityControls').hidden=$('densityNote').hidden=$('networkOption').hidden||!$('newNetwork').checked;
  const rivers=densityValues().rivers;
  for(const {key,buttons} of densityInputs)if(key==='branches')for(const input of buttons)input.disabled=!rivers;
  const [x,y,mm]=inputs(),span=kmPerTile(scales[$('newScale').value].km,mm);
  const huge=$('huge').checked;
  const error=huge?worldSizeError(x,y):sizeError(x,y);
  $('sizeError').textContent=error;$('generateSubmit').disabled=!!error;
  const canvas=$('gridPreview'),ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,216,152);
  for(const el of document.querySelectorAll('[data-form]'))el.setAttribute('aria-pressed',el.dataset.form===x+'x'+y);
  if(error){$('dimensions').textContent=huge?'De 4 a 64 per costat · fins a 4.096 peces':'De 4 a 24 per costat · fins a 240 peces';return}
  const step=Math.min(216/x,152/y);
  const sketch=!huge&&!$('networkOption').hidden&&$('seed').validity.valid?
    newLandscape(x,y,mm):null;
  if(sketch)sketchNetwork(ctx,sketch,step);
  else{
    ctx.fillStyle='#457861';
    for(let i=0;i<x;i++)for(let j=0;j<y;j++)
      ctx.fillRect((216-x*step)/2+i*step,(152-y*step)/2+j*step,step-1,step-1);
  }
  $('dimensions').innerHTML='<strong>'+x*mm/10+' × '+y*mm/10+' cm</strong>'+x*y+' peces de '+mm/10+' × '+mm/10+' cm<br>'+fmt(span*x)+' × '+fmt(span*y)+' km de territori';
  if(sketch?.autoNetwork){
    const rivers=sketch.routes.filter(path=>!sketch.land[path.at(-1)]||sketch.exits[path.at(-1)]).length;
    const count=(n,label)=>n+' '+label+(n===1?'':'s');
    $('dimensions').append(document.createElement('br'),count(rivers,'riu')+' · '+count(sketch.routes.length-rivers,'afluent')+' · '+count(Object.keys(sketch.towns).length,'nucli'),document.createElement('br'),count(sketch.roads.length,'tram')+' de carretera');
  }
  if(sketch?.zones.length)$('dimensions').append(document.createElement('br'),sketch.zones.map(z=>zoneTypes[z.kind]).join(' · '));
  const dry=sketch?.tiles.filter(t=>t.hydro.sand).length;
  if(dry)$('dimensions').append(document.createElement('br'),dry+' peces de dunes i desert');
  $('sizeNote').textContent=huge?'Fins a 4.096 peces modulars. Explora amb zoom i imprimeix per zones de fins a 3 × 3. L’edició queda al taller habitual.':(resizing?'Es conserven les edicions dins del nou contorn. ':'')+
    (x*y>144?'Tauler gran. Pot trigar més a carregar. ':'')+'Amb peces més grans hi cap més territori i més detall a la mateixa escala.';
}
function worldMode(on){
  $('huge').checked=on;
  $('columns').max=$('rows').max=on?worldLimit:24;
  $('newModular').parentElement.hidden=on;
  const formats=on?['20x20','30x50','64x64']:['8x8','10x20','8x24'];
  document.querySelectorAll('[data-form]').forEach((el,i)=>{
    el.dataset.form=formats[i];el.textContent=formats[i].replace('x',' × ');
  });
  if(!resizing){
    $('columns').value=$('rows').value=on?32:8;
    $('generateSubmit').textContent=on?'Explora el món':'Genera el tauler';
  }
}
$('randomForm').oninput=e=>{
  if(e.target===$('huge'))worldMode(e.target.checked);
  dimensions();
};
for(const el of document.querySelectorAll('[data-form]'))el.onclick=()=>{
  [$('columns').value,$('rows').value]=el.dataset.form.split('x');dimensions();
};
$('transpose').onclick=()=>{[$('columns').value,$('rows').value]=[$('rows').value,$('columns').value];dimensions()};
function setup(resize){
  resizing=resize;
  $('worldChoice').hidden=resize;worldMode(false);
  $('randomTitle').textContent=resize?'Mida del tauler':'Nou tauler';
  $('generateSubmit').textContent=resize?'Aplica la mida':'Genera el tauler';
  $('newSettings').hidden=$('newOptions').hidden=resize;
  $('seed').disabled=resize;$('newScale').value=data.scale??'regional';
  $('style').value=resize?data.style:'mixed';
  $('columns').value=resize?data.nx:8;$('rows').value=resize?data.ny:8;
  $('randomForm').elements.millimetres.value=resize?sideOf(data):defaultSide;
  $('newModular').checked=true;$('newNetwork').checked=true;
  for(const {key,buttons} of densityInputs)buttons[data.density?.[key]??normalDensity[key]??(data.version>=44?data.details[key]:2)].checked=true;
  $('seed').value=resize?data.seed:crypto.getRandomValues(new Uint32Array(1))[0]%2048;
  dimensions();$('generate').showModal();
}
$('resizeBoard').onclick=()=>setup(true);
$('random').onclick=()=>setup(false);
$('cancel').onclick=()=>$('generate').close();
$('sideLength').onchange=()=>{
  try{applyBasin(resizeLandscape(data,data.nx,data.ny,+$('sideLength').value),active)}
  catch(e){$('sideLength').value=sideOf(data);$('message').textContent=e.message}
};
$('randomForm').onsubmit=e=>{
  e.preventDefault();
  const [x,y,side]=inputs();
  try{
    if(!resizing&&$('huge').checked){
      world.open({nx:x,ny:y,side,seed:$('seed').valueAsNumber,style:$('style').value,
        scale:$('newScale').value,autoNetwork:$('newNetwork').checked,density:densityValues()});
      $('generate').close();return;
    }
    if(sizeError(x,y))return;
    if(resizing&&x===data.nx&&y===data.ny){
      $('generate').close();
      if(side!==sideOf(data))applyBasin(resizeLandscape(data,x,y,side),active);
      return;
    }
    if(resizing&&data.version>=23){
      const next=resizeLandscape(data,x,y,side);
      const index=Math.min(y-1,Math.floor(active/data.nx))*x+Math.min(x-1,active%data.nx);
      actions.dismiss();if(solo)preview(false);
      applyBasin(next,index);$('generate').close();return;
    }
    const next=resizing?resizeLandscape(data,x,y,side):newLandscape(x,y,side);
    if(resizing&&tab==='personal'){
      if((x<data.nx||y<data.ny)&&!confirm('Es perdran les peces que quedin fora del tauler. Vols retallar-lo?'))return;
    }else if(needsConfirmation('personal')&&!confirm('Vols substituir el tauler personal? Es perdran els canvis sense desar.'))return;
    $('generate').close();init('random',next);
    if(!resizing)track('genera_tauler',next.scale);
  }catch(err){$('sizeError').textContent=err.message}
};
$('reset').onclick=()=>{
  if(confirm('Vols recuperar el tauler inicial? Es perdran els canvis d’aquest tauler.'))
    init(tab,original(data,tab));
};
function save(bytes,name){
  track('descarrega',name.split('.').at(-1).toLowerCase());
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes]));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
bindTrays(save,()=>({board:data,index:active,objects:group.children}),()=>{
  place();guide3d();fit();
  if(fittedBlock())preview(!!solo);else appearance();
});
const fitName=(s,ext='stl')=>'B1-2x2-'+s.side+'mm-separador-'+s.divider+'mm-joc-'+s.gap+'mm.'+ext;
function setExporting(active){
  exporting=active;
  $('bpOpen').disabled=active||!!(solo||trial||draft||painting||roadEdit||zoning||matching);
  $('togglePrint').disabled=$('allPrint').disabled=active;
  $('mixOpen').disabled=active;
  for(const key of ['openLot','block3mf'])$(key).disabled=active||!!draft;
  lockBatch(active||!!draft);
}
function syncBlockPrint(){
  const auto=!!settings(data).auto;
  $('blockLimitRow').hidden=!fittedBlock()||!auto||slotsAvailable>=categories.length;
  $('blockLimitText').textContent='Limita el bloc a '+filamentLabel(slotsAvailable);
  $('block3mf').disabled=exporting||!!draft;
}
function blockName(area,size,ext){
  return title()+'-'+id(area.tiles[0])+'-'+id(area.tiles.at(-1))+(area.groove?'-solc':'')+'-'+fitName(size,ext);
}
$('block3mf').onclick=async()=>{
  if(exporting||draft||!fittedBlock())return;
  const btn=$('block3mf'),label=btn.textContent;
  const area=selection(),size=fitSize(),name=blockName(area,size,'3mf');
  const limit=$('blockLimit').checked,capacity=slotsAvailable;
  $('blockError').hidden=true;
  setExporting(true);
  btn.textContent='Preparant el bloc…';
  try{
    const snapshot=structuredClone({board:data,area});
    await new Promise(resolve=>setTimeout(resolve,30));
    const blob=await bambuBlock(snapshot.board,snapshot.area,size,capacity,limit,
      (_,report)=>confirm(guidance(report)+'\nVols continuar?'),layers);
    if(blob)save(blob,name);
  }catch(err){blockError(err)}
  finally{
    setExporting(false);btn.textContent=label;
    syncBlockPrint();draw();
  }
};
$('blockFrame').onclick=()=>{
  const size=fitSize();
  save(trayBlock(null,size),'marc-'+fitName(size));
};
const filename=t=>id(t)+'-'+t.kind+'-'+t.variant+(t.revision>=47&&t.rim?'-'+pieceCode(t):'')+'.stl';
const showCost=bindCost();
$('openCost').onclick=()=>{
  const {tiles,cols,rows}=selection();
  const metrics=group.children.map(obj=>obj.userData.measure);
  const all=printData(),skip=all.skipPrint;
  const block=+$('batchX').value*+$('batchY').value>1;
  showCost(sideOf(data),[
    {name:'Tot el tauler',nx:data.nx,ny:data.ny,pieces:metrics.filter((_,i)=>!skip?.has(i)),block,excluded:skip?.size},
    {name:tiles.length===1?'Peça '+id(tiles[0]):'Bloc '+id(tiles[0])+' – '+id(tiles.at(-1)),
      nx:cols,ny:rows,pieces:tiles.map(t=>metrics[t.r*data.nx+t.c]),block:tiles.length>1}
  ],$('oneScope').hidden?0:1);
};
const resetLot=bindLot(()=>building||exporting||draft?null:{
  board:data,capacity:slotsAvailable,meshes:group.children.map(g=>g.userData),name:title(),spec:()=>layers,swaps:$('allowSwaps').checked
},save,showCost);
const title=()=> 'terra-a-peces-'+({demo:'costa',island:'illa',river:'riu',basin:'conca',alpine:'alta-muntanya',random:(data.land?sceneType(data)+'-'+data.nx+'x'+data.ny:'illa')+'-'+data.seed})[preset];
$('save').onclick=()=>world.active?world.save():save(serialize(data),title()+'.json');
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  try{
    if(file.size>256000)throw new Error('Fitxer massa gran');
    const text=await file.text(),recipe=JSON.parse(text);
    if(recipe?.format===worldFormat){world.open(recipe);return}
    const restored=deserialize(text);
    if(needsConfirmation('personal')&&!confirm('Vols substituir el tauler personal? Es perdran els canvis sense desar.'))return;
    init('personal',restored);
    $('message').textContent='Tauler recuperat.';
  }catch{
    $('message').textContent='No s’ha pogut obrir el tauler. Tria un JSON de Terra a peces compatible.';
  }
};
$('one').onclick=()=>{
  const area=selection(),tiles=area.tiles;
  if(fittedBlock()){
    const size=fitSize();
    $('blockError').hidden=true;
    try{save(trayBlock(area,size),blockName(area,size,'stl'))}
    catch(err){blockError(err)}
    return;
  }
  const name=tiles.length===1?filename(tiles[0]):id(tiles[0])+'-'+id(tiles.at(-1))+(area.groove?'-solc':'')+'.stl';
  save(stl(area),title()+'-'+name);
};
for(const axis of ['batchX','batchY'])$(axis).onchange=()=>{batchInfo();syncMaterials();appearance()};
function layerReview(plan){
  const reports=plan?.lots.flatMap(l=>l.reports??[])??[];
  if(!reports.length)return '';
  const problems=reports.filter(incompatible).length,changes=reports.filter(r=>r.status==='swap').length;
  return [changes?changes+(changes===1?' placa amb pauses':' plaques amb pauses'):'',problems?problems+(problems===1?' placa amb conflictes':' plaques amb conflictes'):''].filter(Boolean).join(' · ');
}
$('layerReport').onclick=()=>{
  const plan=batchPlan();
  if(!plan)return;
  let number=0;
  const text=plan.lots.map((lot,i)=>'Lot '+(i+1)+'\n'+lot.colors.map((c,k)=>'F'+(k+1)+' '+spoolLabel(c)).join('\n')+'\n'+
    lot.reports.map((r,j)=>'Placa '+(++number)+' ('+(j+1)+' dins del lot) · Base F'+(lot.plates[j][0].localBase+1)+' · '+
      lot.plates[j].map(t=>t.name+(t.merged.length?' (colors reduïts)':'')).join(', ')+'\n'+guidance(r)+'\nCapes per filament\n'+windowText(r)).join('\n\n')).join('\n\n');
  save(new Blob([text],{type:'text/plain;charset=utf-8'}),title()+'-capes.txt');
};
function batchInfo(){
  const x=+$('batchX').value,y=+$('batchY').value;
  const count=Math.ceil(data.nx/x)*Math.ceil(data.ny/y)-(x*y===1?skipPrint.size:0);
  $('printChoice').hidden=x*y!==1;printChoice();
  lockBatch(exporting||!!draft);
  $('excludedList').hidden=x*y!==1||!skipPrint.size;
  $('excludedList').textContent=skipPrint.size?'Fora del lot · '+[...skipPrint].map(i=>id(data.tiles[i])).join(', '):'';
  if(!count){
    $('batchInfo').textContent='Cap peça seleccionada.';
    $('batchReview').hidden=$('planHint').hidden=true;return;
  }
  $('batchInfo').textContent=count+(x*y===1?' peces':' blocs')+' · '+x*sideOf(data)+' × '+y*sideOf(data)+' mm'+(data.nx%x||data.ny%y?' com a màxim. Ajustem les vores.':'');
  $('batchMarkRow').hidden=x*y===1;
  const plan=batchPlan(),plates=plan?.plates??plateLayout(printData(),x,y).length;
  const review=layerReview(plan);
  const planned=!!plan?.lots[0].reports;
  $('batchReview').hidden=!planned;
  $('batchStatus').textContent=planned?describePlan(plan):review;
  $('planHint').hidden=!planned||!plan.tileColors.some(t=>t.merged.length);
  $('planHint').textContent='Reducció de colors activa a les peces amb conflictes.';
  if(!exporting)$('threeMF').textContent=planned?'Prepara les plaques · 3MF':(plan?.lots.length>1?'ZIP · '+plan.lots.length+' 3MF · ':'3MF Bambu Studio · ')+plates+(plates===1?' placa':' plaques');
  if(planned)$('threeMF').setAttribute('aria-haspopup','dialog');
  else $('threeMF').removeAttribute('aria-haspopup');
  if(!exporting)$('all').textContent=x*y===1?'STL per peces · ZIP':'STL per blocs · ZIP';
  mapDraw();
}
const showPlates=bindPlates({
  read:()=>({board:printData(),plan:batchPlan(),meshes:group.children.map(g=>g.userData),capacity:slotsAvailable,layers,name:title()}),
  save,refresh:()=>{batchInfo();syncMaterials();appearance();draw()},
  guide:()=>$('layerReport').click(),download:downloadBoard
});
$('threeMF').onclick=()=>{
  if(exporting||draft||building)return;
  if(batchPlan()?.lots[0].reports)showPlates();
  else downloadBoard($('threeMF'));
};
async function downloadBoard(btn){
  if(exporting||draft)return;
  const plan=batchPlan();
  const max=plan?Math.max(...plan.lots.map(l=>l.colors.length)):settings(data).colors.length;
  const review=layerReview(plan);
  if(review&&!confirm(review+'. Revisa la guia de capes. El 3MF no programa pauses. Vols continuar?'))return;
  if(!plan?.lots[0].reports&&max>slotsAvailable&&!confirm('El 3MF necessita fins a '+filamentLabel(max)+' i la impressora en pot gestionar '+slotsAvailable+'. Vols continuar? Per ajustar els colors, cancel·la i revisa Colors i materials.'))return;
  const copy=printData(structuredClone(data)),name=title();
  const x=+$('batchX').value,y=+$('batchY').value,groove=x*y>1&&$('batchMark').checked;
  setExporting(true);
  actions.reset();
  try{
    const blob=await bambuProject(copy,x,y,groove,(p,n,i,count)=>{
      btn.textContent='Placa '+p+' de '+n+(count>1?' · Peça '+i+' de '+count:'');
      return new Promise(r=>setTimeout(r,20));
    },countsForView(),slotsAvailable,groupingSpec(),layers);
    save(blob,name+'-'+x+'x'+y+(blob.type==='application/zip'?'-AMS.zip':'.3mf'));
    offerLot(copy,x*y);
    return true;
  }catch(err){
    if($('platesDialog').open)throw err;
    $('message').textContent='No s’ha pogut preparar el 3MF. Prova blocs més petits.';
    console.error(err);
  }finally{setExporting(false);batchInfo();draw()}
}
$('all').onclick=async()=>{
  const btn=$('all'),copy=printData(structuredClone(data)),files={},name=title();
  const x=+$('batchX').value,y=+$('batchY').value,groove=x*y>1&&$('batchMark').checked;
  const parts=regions(copy,x,y,groove);
  setExporting(true);
  actions.reset();
  try{
    for(const [i,area] of parts.entries()){
      btn.textContent='Preparant '+(i+1)+' / '+parts.length;
      const tiles=area.tiles;
      const file=tiles.length===1?filename(tiles[0]):id(tiles[0])+'-'+id(tiles.at(-1))+'.stl';
      files[file]=stl(area);
      if(i%4===0||x*y>1)await new Promise(r=>setTimeout(r,0));
    }
    files['composicio.json']=strToU8(serialize(copy));
    if(x*y>1)files['blocs.json']=strToU8(JSON.stringify({cols:x,rows:y,groove,
      blocks:parts.map(({c,r,cols,rows})=>({c,r,cols,rows}))},null,2));
    save(zipSync(files,{level:1}),name+(x*y>1?'-blocs-'+x+'x'+y:'')+'.zip');
    offerLot(copy,x*y);
  }finally{setExporting(false);batchInfo();draw()}
};
setupHelp(()=>({data,active,tiles:group.children,id}));
for(const [trigger,name] of [['about','project'],['versions','historyDialog']]){
  const dialog=$(name);
  $(trigger).onclick=()=>{dialog.showModal();dialog.querySelector('.info-body').scrollTop=0};
  dialog.querySelector('.info-head button').onclick=()=>dialog.close();
}
$('copyAddress').onclick=async()=>{
  const code=$('lightning'),button=$('copyAddress');
  try{
    await navigator.clipboard.writeText(code.textContent);
    button.textContent='Copiada';
  }catch{
    const range=document.createRange();range.selectNodeContents(code);
    const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
    button.textContent='Copia el text';
  }
  setTimeout(()=>button.textContent='Copia',2200);
};
// En mòbil reservem l'espai central per a la maqueta.
$('outputHeader').after($('printerAnchor'));
const compactView=matchMedia('(max-width:760px)');
function placeLegend(){
  if(compactView.matches)$('paints').after($('legend'));
  else $('size').before($('legend'));
}
compactView.addEventListener('change',placeLegend);
placeLegend();
function sidePanel(side){
  $('dock').dataset.side=side;
  $('showEdit').setAttribute('aria-pressed',String(side==='edit'));
  $('showPrint').setAttribute('aria-pressed',String(side==='print'));
  if(side==='edit')mapDraw();
  else if(compactView.matches)$('printSide').scrollTop=0;
}
$('showEdit').onclick=()=>sidePanel('edit');
$('showPrint').onclick=()=>sidePanel('print');
function outputScope(single){
  $('scopeOne').setAttribute('aria-pressed',String(single));
  $('scopeAll').setAttribute('aria-pressed',String(!single));
  $('oneScope').hidden=!single;
  $('batch').hidden=single;
  if(!single&&solo)preview(false);
  else{appearance();mapDraw()}
}
$('scopeOne').onclick=()=>outputScope(true);
$('scopeAll').onclick=()=>outputScope(false);
function revealColors(){
  sidePanel('print');
  $('materialsPanel').open=true;
}
for(const panel of document.querySelectorAll('aside>.panel')){
  panel.addEventListener('toggle',()=>{
    if(panel.id==='boardPanel'&&!panel.open){
      if(matching)inspectFits(false);
      if(painting)setPaint(false);
      if(roadEdit)editRoad(false);
      if(zoning)editZone(false);
      if(draft)$('boardPanel').open=true;
    }
    if(!panel.open)return;
    if(panel.id==='boardPanel')mapDraw();
    if(!$('tour').hidden)return;
    if(matchMedia('(max-width:760px),(max-height:520px)').matches){
      const bar=panel.parentElement;
      if(bar.id==='printSide')bar.scrollTop=0;
      else bar.scrollTop+=panel.getBoundingClientRect().top-bar.getBoundingClientRect().top;
    }
  });
}
const world=worldView({renderer,stage,tileObject,save,showCost,capacity:()=>slotsAvailable,
  suspend(){
    if(mix.active)mix.close();
    cancelStroke();clearHover();actions.dismiss();start=null;
    if(solo)preview(false);
    if(bp.active)bp.toggle(false);
    controls.dispose();
    for(const obj of group.children)dispose(obj);
    group.clear();cachedPlan=null;renderer.renderLists.dispose();
  },
  resume(){
    buildTiles(data.tiles.map((_,i)=>i),true,()=>{
      place();pose();appearance();mapDraw();
    });
  }
});
let tour;
init('island');new ResizeObserver(()=>{fit();mapDraw()}).observe(stage);
tour=setupTour($,sidePanel,()=>painting?'paint':draft?'river':roadEdit?'road':null,()=>{
  if(mix.active)mix.close();
  if(bp.active){bp.toggle(false);appearance()}
  if(draft?.path.length)return false;
  if(draft)stopDrawing();
  if(painting)setPaint(false);
  if(roadEdit)editRoad(false);
  return true;
});
