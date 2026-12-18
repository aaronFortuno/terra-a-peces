import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {board,sea} from './land.js';
import {newBoard,choices,names,levels,heights,refresh,profiles,available,directions,keys} from './terrain.js';
import {geometry,region,stl} from './mesh.js';
import {courses,pond} from './water.js';
import {zipSync,strToU8} from 'fflate';
import {serialize,deserialize,sameBoard} from './composition.js';
const $=id=>document.getElementById(id);
const scene=new T.Scene(),stage=$('scene');
const perspective=new T.PerspectiveCamera(36,1,.25,4000);
const orthographic=new T.OrthographicCamera(-1,1,1,-1,.25,4000);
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
const floor=new T.Mesh(new T.PlaneGeometry(2000,2000),new T.ShadowMaterial({opacity:.2}));
floor.position.z=-.1;floor.receiveShadow=true;scene.add(floor);
const group=new T.Group();scene.add(group);
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.88});
const side=new T.MeshStandardMaterial({color:0xb98d5b,roughness:.95,flatShading:true});
const filament=new T.MeshStandardMaterial({color:0xe9e5d9,roughness:.93,flatShading:true});
const lineMaterial=new T.LineBasicMaterial({color:0x684d2e,opacity:.27,transparent:true});
const ringMaterial=new T.LineBasicMaterial({color:0xff7d19});
const white=new T.Color('#ffffff'),blue=new T.Color('#3189a6');
const ramp=[[4.4,'#75c6bf'],[4.6,'#ebd69b'],[4.89,'#efcf89'],[5.4,'#a8bd6b'],[6.15,'#7fa866'],[7.4,'#4e8957'],[9,'#467958'],[12,'#8e9866'],[14,'#968765'],[17,'#958574'],[20,'#b3a996'],[24,'#f1e8d4']].map(([z,c])=>[z,new T.Color(c)]);
function shade(z){
  for(let i=1;i<ramp.length;i++){
    const [a,c]=ramp[i-1],[b,d]=ramp[i];
    if(z<=b)return c.clone().lerp(d,Math.max(0,(z-a)/(b-a)));
  }
  return white;
}
let data,active,spread=false,mono=false,solo=null,preset,large,frame=0;
const draw=()=>renderer.render(scene,camera);
function fit(reset=false){
  const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h||!data)return;
  renderer.setSize(w,h);
  const x=solo?solo.userData.cols*50:data.nx*(spread?56:50);
  const y=solo?solo.userData.rows*50:data.ny*(spread?56:50);
  const aspect=w/h,half=Math.max(x/aspect,y)*.56;
  Object.assign(orthographic,{top:half,bottom:-half,left:-half*aspect,right:half*aspect});
  perspective.aspect=aspect;
  camera.updateProjectionMatrix();
  if(camera===perspective){
    // Enquadra les vuit cantonades de la capsa en perspectiva, inclosa la fila més propera.
    const look=new T.Vector3(.26,-1,1.05).normalize(),right=new T.Vector3().crossVectors(camera.up,look).normalize();
    const up=new T.Vector3().crossVectors(look,right),tan=Math.tan(camera.fov*Math.PI/360);
    let distance=0;
    for(const a of [-x/2,x/2])for(const b of [-y/2,y/2])for(const z of [-8,solo?28:20]){
      const corner=new T.Vector3(a,b,z);
      distance=Math.max(distance,corner.dot(look)+1.08*Math.max(Math.abs(corner.dot(right))/aspect,Math.abs(corner.dot(up)))/tan);
    }
    const ratio=reset||!frame?1:camera.position.distanceTo(controls.target)/frame;
    frame=distance;
    controls.minDistance=distance/9;controls.maxDistance=distance*2.7;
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
  controls.enableRotate=!plan;controls.minZoom=.65;controls.maxZoom=8;
  controls.maxPolarAngle=solo?Math.PI-.001:1.48;
  controls.addEventListener('change',draw);
  $('angle').setAttribute('aria-pressed',String(!plan));$('top').setAttribute('aria-pressed',String(plan));
  fit(true);
}
function place(){
  const pitch=spread?56:50;
  for(const [i,tile] of data.tiles.entries())group.children[i].position.set((tile.c-data.nx/2)*pitch+(pitch-50)/2,(data.ny/2-1-tile.r)*pitch+(pitch-50)/2,0);
  $('spread').setAttribute('aria-pressed',String(spread));
}
function tileObject(tile,index){
  const {positions,indices,water,walls,nx,ny}=geometry(tile);
  const colors=new Float32Array(positions.length);
  for(let k=0;k<water.length;k++)(water[k]?blue:shade(positions[k*3+2])).toArray(colors,k*3);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(positions,3));
  geo.setAttribute('color',new T.BufferAttribute(colors,3));geo.setIndex(new T.BufferAttribute(indices,1));geo.computeVertexNormals();
  const top=new T.Mesh(geo,mat);
  top.castShadow=top.receiveShadow=true;
  const wallGeo=new T.BufferGeometry();
  wallGeo.setAttribute('position',new T.BufferAttribute(walls,3));wallGeo.computeVertexNormals();
  const under=new T.Mesh(wallGeo,side);
  under.castShadow=under.receiveShadow=true;
  const part=new T.Group();part.add(top,under);part.userData={index,water,positions,nx,cols:nx/80,rows:ny/80};
  const path=[];
  for(const [len,f] of [[nx,i=>i],[ny,i=>nx+i*(nx+1)],[nx,i=>water.length-1-i],[ny,i=>(ny-i)*(nx+1)]]){
    for(let i=0;i<len;i++){
      const a=f(i)*3;
      path.push(new T.Vector3(positions[a],positions[a+1],positions[a+2]+.08));
    }
  }
  part.add(new T.LineLoop(new T.BufferGeometry().setFromPoints(path),lineMaterial));
  return part;
}
function appearance(){
  const plain=solo||mono;
  group.children.forEach((g,k)=>{
    g.children[0].material=plain?filament:mat;
    g.children[1].material=plain?filament:side;
    g.children[2].visible=!plain&&(spread||k===active);
    g.children[2].material=k===active?ringMaterial:lineMaterial;
  });
  group.visible=!solo;floor.visible=!solo;
  $('legend').hidden=!!plain;
  $('mono').setAttribute('aria-pressed',String(!!plain));
  $('spread').disabled=!!solo;
  $('isolate').textContent=solo?'Torna al tauler':'Previsualitza la peça';
  $('size').textContent=solo?solo.userData.cols*50+' × '+solo.userData.rows*50+' mm · Gira per veure la base':
    data.tiles.length+' peces · '+data.nx*5+' × '+data.ny*5+' cm';
  draw();
}
function dispose(obj){obj.traverse(child=>child.geometry?.dispose());}
function replace(i){
  const old=group.children[i],item=tileObject(data.tiles[i],i);
  dispose(old);group.remove(old);group.add(item);group.children.pop();group.children.splice(i,0,item);item.position.copy(old.position);
}
const map=$('map'),ctx=map.getContext('2d'),gap=12;
function selection(){
  const [cols,rows]=$('block').value.split('x').map(Number);
  return region(data,active,cols,rows,$('mark').checked);
}
function mapDraw(){
  const {nx,ny,tiles,grid}=data,z=map.clientWidth,cell=(z-gap*2)/nx;
  if(cell<=0)return;
  const h=cell*ny+2*gap;
  map.width=z*2;map.height=Math.round(h*2);map.style.height=h+'px';ctx.scale(2,2);
  for(const [i,t] of tiles.entries()){
    const {water,positions}=group.children[i].userData,x=gap+t.c*cell,y=gap+t.r*cell,n=large?16:32;
    for(let v=0;v<n;v++)for(let u=0;u<n;u++){
      const k=Math.round((v+.5)*80/n)*81+Math.round((u+.5)*80/n),height=positions[3*k+2];
      ctx.fillStyle=water[k]?'#419ab4':height<4.96?'#eed097':height<8?'#89ae70':height<13?'#507e57':height<22?'#998773':'#dfdac8';
      ctx.fillRect(x+u*cell/n,y+v*cell/n,cell/n+.6,cell/n+.6);
    }
    ctx.lineWidth=1;ctx.strokeStyle='#ffffffa0';ctx.strokeRect(x,y,cell,cell);
  }
  const t=selection();ctx.lineWidth=3;ctx.strokeStyle='#e87520';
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
function preview(on,reset=false){
  const was=!!solo;
  if(solo){scene.remove(solo);dispose(solo);solo=null}
  const area=selection(),multiple=area.tiles.length>1;
  $('markRow').hidden=!multiple;
  $('one').textContent='Descarrega '+(multiple?id(area.tiles[0])+'–'+id(area.tiles.at(-1)):'la peça')+' · STL';
  if(on){
    solo=tileObject(area,-1);
    solo.position.set(-area.cols*25,-area.rows*25,0);
    solo.children[0].material=solo.children[1].material=filament;
    solo.children[2].visible=false;scene.add(solo);
  }
  if(reset||was!==on)pose();
  appearance();mapDraw();
}
function choose(i){
  active=i;
  const t=data.tiles[i],list=choices(t.code,t.edges,t);
  $('name').textContent=names[t.kind];$('id').textContent=id(t);
  $('type').replaceChildren(...list.map(v=>new Option(names[v],v)));
  $('type').value=t.kind;$('type').disabled=list.length===1;
  $('prev').disabled=$('next').disabled=t.kind==='mar';
  $('count').textContent=t.kind==='mar'?'Mar en calma':'Variant '+t.variant+' de 15';
  const segments=courses(t),pool=pond(t);
  const mm=z=>z.toLocaleString('ca',{maximumFractionDigits:2});
  const water=segments.map(([a,b])=>mm(a[2])+' → '+mm(b[2])+' mm');
  if(pool&&t.basin)water.unshift('Làmina d’aigua a '+mm(pool[2])+' mm');
  $('note').textContent=t.basin?water.join(' · ')||'Vessant de la conca. Canvia la variant per modelar el relleu.':
    t.kind==='mar'?'Aquí també hi encaixen una illa o un arxipèlag.':t.kind==='badia'&&data.version>=2?'Amb les últimes variants el mar entra més terra endins.':'Canvia la forma interior sense modificar les vores compartides.';
  $('edgePanel').hidden=!t.edges||!!t.basin;
  if(t.edges)$('edges').replaceChildren(...directions.map((label,d)=>{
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
  preview(!!solo);
}
const presets=['demo','island','alpine','river','basin','random'],boards=new Map();
function init(key,restored){
  if(data)boards.set(preset,data);
  preset=key;data=restored??boards.get(key)??newBoard(key);large=data.nx===8;
  active=key==='alpine'||key==='basin'?0:large?6:1;
  $('message').textContent='';
  if(solo){scene.remove(solo);dispose(solo);solo=null}
  for(const obj of group.children)dispose(obj);
  group.clear();data.tiles.forEach((t,i)=>group.add(tileObject(t,i)));
  const span=large?340:key==='basin'?245:170;Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span});sun.shadow.camera.updateProjectionMatrix();
  for(const k of presets)$(k).setAttribute('aria-pressed',String(key===k));
  $('seedInfo').textContent=key==='random'?'Llavor '+data.seed:key==='basin'?'Estany 21,5 mm → mar 4,4 mm':!data.version?'Pilot original':'';
  $('seedInfo').hidden=!$('seedInfo').textContent;
  $('edit').parentElement.hidden=key==='basin';
  $('level').replaceChildren(...levels.slice(0,data.version>=2?5:3).map((label,i)=>new Option(label+' · '+(data.version>=2?heights[i]:[sea,6.35,17.55][i]).toLocaleString('ca')+' mm',i)));
  $('level').value='1';
  const sizes=['1x1','2x1','1x2','3x1','1x3','4x1','1x4','2x2'].filter(s=>+s[2]<=data.ny);
  $('block').replaceChildren(...sizes.map(s=>new Option(s.replace('x',' × ')+' · '+s[0]*50+' × '+s[2]*50+' mm',s)));
  mono=spread=false;$('edit').checked=$('mark').checked=false;
  place();pose();choose(active);updateHelp();
}
let start;
const canvas=renderer.domElement;
canvas.onpointerdown=e=>{start=e.isPrimary?[e.clientX,e.clientY]:null};
canvas.onpointerup=e=>{
  if(solo||!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return;
  const box=canvas.getBoundingClientRect(),ray=new T.Raycaster();
  ray.setFromCamera(new T.Vector2((e.clientX-box.x)*2/box.width-1,1-(e.clientY-box.y)*2/box.height),camera);
  const hit=ray.intersectObjects(group.children.map(obj=>obj.children[0]),false)[0];
  if(hit)choose(hit.object.parent.userData.index);
};
function updateHelp(){
  $('editor').hidden=!$('edit').checked;
  $('help').textContent=preset==='basin'?'Segueix l’aigua des d’A1 o A4 fins al mar a F3. Tria una peça per veure’n les cotes. Les connexions són fixes per mantenir el descens.':$('edit').checked?'Tria la cota i toca un vèrtex. Les peces veïnes s’adapten i els perfils incompatibles es restableixen.':'Tria una peça. Arrossega la maqueta per girar-la i fes zoom amb la roda.';
  mapDraw();
}
$('edit').onchange=updateHelp;
map.onclick=e=>{
  const box=map.getBoundingClientRect(),cell=(box.width-gap*2)/data.nx;
  const x=(e.clientX-box.x-gap)/cell,y=(e.clientY-box.y-gap)/cell;
  if($('edit').checked){
    const c=Math.round(x),r=Math.round(y);
    if(Math.hypot(x-c,y-r)*cell>13||data.grid[r]?.[c]===undefined)return;
    data.grid[r][c]=$('level').value;
    refresh(data).forEach(replace);choose(active);
  }else if(x>=0&&y>=0&&x<data.nx&&y<data.ny)choose(Math.floor(x)+Math.floor(y)*data.nx);
};
function change(delta){
  const t=data.tiles[active];
  t.variant=(t.variant-1+delta+15)%15+1;
  t.kind=$('type').value;replace(active);choose(active);
}
$('type').onchange=()=>change(0);$('prev').onclick=()=>change(-1);$('next').onclick=()=>change(1);
$('spread').onclick=()=>{spread=!spread;place();fit()};
$('angle').onclick=()=>pose(false);$('top').onclick=()=>pose(true);
$('mono').onclick=()=>{if(solo){mono=false;preview(false)}else{mono=!mono;appearance()}};
function inspect(on){
  preview(on,true);
  if(matchMedia('(max-width:760px)').matches)$('work').scrollIntoView({block:'start'});
}
$('isolate').onclick=()=>inspect(!solo);
$('block').onchange=()=>inspect(true);
$('mark').onchange=()=>preview(true);
for(const key of presets)$(key).onclick=()=>{if(preset!==key)init(key)};
function needsConfirmation(key){
  const old=key===preset?data:boards.get(key);
  return old&&!sameBoard(old,newBoard(key,old.seed,old.version));
}
$('random').onclick=()=>{
  if(preset!=='random'&&boards.has('random')){init('random');return}
  $('seed').value=crypto.getRandomValues(new Uint32Array(1))[0];$('generate').showModal();
};
$('cancel').onclick=()=>$('generate').close();
$('randomForm').onsubmit=e=>{
  e.preventDefault();
  if(needsConfirmation('random')&&!confirm('Vols substituir l’illa aleatòria? Es perdran els canvis sense desar.'))return;
  $('generate').close();init('random',newBoard('random',$('seed').valueAsNumber));
};
$('reset').onclick=()=>{
  if(confirm('Vols recuperar el tauler inicial? Es perdran els canvis d’aquest tauler.'))
    init(preset,data.version>=2?newBoard(preset,data.seed,data.version):board(large));
};
function save(bytes,name){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes]));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
const filename=t=>id(t)+'-'+t.kind+'-'+t.variant+'.stl';
const title=()=> 'terra-a-peces-'+({demo:'costa',island:'illa',river:'riu',basin:'conca',alpine:'alta-muntanya',random:'illa-'+data.seed})[preset];
$('save').onclick=()=>save(serialize(data),title()+'.json');
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  try{
    if(file.size>100000)throw new Error('Fitxer massa gran');
    const restored=deserialize(await file.text()),key=restored.preset??(restored.nx===8?'island':'demo');
    if(needsConfirmation(key)&&!confirm('Vols substituir el tauler? Es perdran els canvis sense desar.'))return;
    init(key,restored);
    $('message').textContent='Tauler recuperat.';
  }catch{
    $('message').textContent='No s’ha pogut obrir el tauler. Tria un JSON de Terra a peces compatible.';
  }
};
$('one').onclick=()=>{
  const area=selection(),tiles=area.tiles;
  const name=tiles.length===1?filename(tiles[0]):id(tiles[0])+'-'+id(tiles.at(-1))+(area.groove?'-solc':'')+'.stl';
  save(stl(area),title()+'-'+name);
};
$('all').onclick=async()=>{
  const btn=$('all'),text=btn.textContent,copy=structuredClone(data),files={},name=title();
  btn.disabled=true;
  try{
    for(const [i,t] of copy.tiles.entries()){
      btn.textContent='Preparant '+(i+1)+' / '+copy.tiles.length;
      files[filename(t)]=stl(t);
      if(i%4===0)await new Promise(r=>setTimeout(r,0));
    }
    files['composicio.json']=strToU8(serialize(copy));
    save(zipSync(files,{level:1}),name+'.zip');
  }finally{btn.textContent=text;btn.disabled=false}
};
init('demo');new ResizeObserver(()=>{fit();mapDraw()}).observe(stage);
