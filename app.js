import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {board,codeAt,options,kinds,family,sea,surface,sampler} from './land.js';
import {mesh,stl} from './mesh.js';
import {zipSync,strToU8} from 'fflate';
import {serialize,deserialize} from './composition.js';
const $=id=>document.getElementById(id);
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,4000),stage=$('scene');
camera.up.set(0,0,1);
const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(2,window.devicePixelRatio));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
stage.append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);
controls.maxPolarAngle=1.48;
controls.minZoom=.65;controls.maxZoom=7;
const sun=new T.DirectionalLight(0xfff4db,2.18);
sun.position.set(-300,140,270);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
sun.shadow.normalBias=.065;
Object.assign(sun.shadow.camera,{near:10,far:1100});scene.add(sun,new T.HemisphereLight(0xe4f6ff,0xd7b589,1.72));
const floor=new T.Mesh(new T.PlaneGeometry(2000,2000),new T.ShadowMaterial({opacity:.2}));
floor.position.z=-.1;floor.receiveShadow=true;scene.add(floor);
const group=new T.Group();scene.add(group);
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.88});
const side=new T.MeshStandardMaterial({color:0xb98d5b,roughness:.95,flatShading:true});
const lineMaterial=new T.LineBasicMaterial({color:0x684d2e,opacity:.27,transparent:true});
const ringMaterial=new T.MeshBasicMaterial({color:0xff9d36,side:T.DoubleSide});
const white=new T.Color('#ffffff');
const ramp=[[4.4,'#3189a6'],[4.41,'#75c6bf'],[4.6,'#ebd69b'],[4.89,'#efcf89'],[5.4,'#a8bd6b'],[6.15,'#7fa866'],[7.4,'#4e8957'],[9,'#467958'],[12,'#8e9866'],[14,'#968765'],[17,'#958574'],[20,'#b3a996'],[21.6,'#f1e8d4']].map(([z,c])=>[z,new T.Color(c)]);
function shade(z){
  for(let i=1;i<ramp.length;i++){
    const [a,c]=ramp[i-1],[b,d]=ramp[i];
    if(z<=b)return c.clone().lerp(d,Math.max(0,(z-a)/(b-a)));
  }
  return white.clone();
}
let data,active,plan=false,spread=false,large=false;
const draw=()=>renderer.render(scene,camera);
controls.addEventListener('change',draw);
function fit(){
  const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h||!data)return;
  renderer.setSize(w,h);
  const x=data.nx*(spread?56:50),y=data.ny*(spread?56:50);
  const half=Math.max((plan?x:x*.98+y*.23)*h/w,plan?y:(y+.24*x)*.78+18)*.565;
  Object.assign(camera,{top:half,bottom:-half,left:-half*w/h,right:half*w/h});camera.updateProjectionMatrix();draw();
}
function pose(){
  controls.target.set(0,0,5);
  camera.position.set(...(plan?[0,-.00001,800]:[138,-565,606]));
  camera.zoom=1;
  controls.update();fit();
  $('angle').setAttribute('aria-pressed',String(!plan));$('top').setAttribute('aria-pressed',String(plan));
}
function place(){
  const pitch=spread?56:50;
  for(const [i,tile] of data.tiles.entries())group.children[i].position.set((tile.c-data.nx/2)*pitch+(pitch-50)/2,(data.ny/2-1-tile.r)*pitch+(pitch-50)/2,0);
  $('spread').setAttribute('aria-pressed',String(spread));fit();
}
function tileObject(tile,index){
  const n=80,s=n+1,points=surface(tile,n),positions=[],colors=[],indices=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const k=j*s+i,z=points[k];
    positions.push(i*50/n,50-j*50/n,z);
    colors.push(...shade(z).toArray());
    if(i<n&&j<n){
      if(Math.abs(z-points[k+s+1])<Math.abs(points[k+s]-points[k+1]))indices.push(k,k+s,k+s+1,k,k+s+1,k+1);
      else indices.push(k,k+s,k+1,k+1,k+s,k+s+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
  const top=new T.Mesh(geo,mat);
  top.castShadow=top.receiveShadow=true;
  const walls=new T.BufferGeometry();
  walls.setAttribute('position',new T.BufferAttribute(mesh(tile,n).slice(n*n*18),3));
  walls.computeVertexNormals();
  const under=new T.Mesh(walls,side);
  under.castShadow=under.receiveShadow=true;
  const part=new T.Group();part.add(top,under);part.userData.index=index;
  const path=[],band=[];
  for(const f of [(i)=>i,i=>n+i*s,i=>s*s-1-i,i=>(n-i)*s]){
    for(let i=0;i<n;i++){
      const a=f(i)*3,b=f(i+1)*3;
      const A=[positions[a],positions[a+1],positions[a+2]+.095],B=[positions[b],positions[b+1],positions[b+2]+.095];
      const ix=(B[1]-A[1])*n/50*.36,iy=(A[0]-B[0])*n/50*.36;
      const C=[A[0]+ix,A[1]+iy,A[2]],D=[B[0]+ix,B[1]+iy,B[2]];
      path.push(new T.Vector3(...A));band.push(...A,...B,...C,...C,...B,...D);
    }
  }
  const outline=new T.LineLoop(new T.BufferGeometry().setFromPoints(path),lineMaterial);
  const ring=new T.BufferGeometry();ring.setAttribute('position',new T.Float32BufferAttribute(band,3));
  const selected=new T.Mesh(ring,ringMaterial);
  selected.visible=index===active;
  part.add(outline,selected);return part;
}
function dispose(obj){obj.traverse(child=>child.geometry?.dispose());}
function replace(i){
  const old=group.children[i],item=tileObject(data.tiles[i],i);
  dispose(old);group.remove(old);group.add(item);group.children.pop();group.children.splice(i,0,item);item.position.copy(old.position);
}
const map=$('map'),ctx=map.getContext('2d'),gap=12;
function mapDraw(){
  const {nx,ny,tiles,grid}=data,z=map.clientWidth,cell=(z-gap*2)/nx;
  if(cell<=0)return;
  const h=cell*ny+2*gap;
  map.width=z*2;map.height=Math.round(h*2);map.style.height=h+'px';ctx.scale(2,2);
  for(const [i,t] of tiles.entries()){
    const fn=sampler(t),x=gap+t.c*cell,y=gap+t.r*cell,n=large?14:28;
    for(let v=0;v<n;v++)for(let u=0;u<n;u++){
      const height=fn((u+.5)/n,(v+.5)/n);
      ctx.fillStyle=height<=sea+.001?'#419ab4':height<4.96?'#eed097':height<8?'#89ae70':height<13?'#507e57':'#998773';
      ctx.fillRect(x+u*cell/n,y+v*cell/n,cell/n+.6,cell/n+.6);
    }
    ctx.lineWidth=1;ctx.strokeStyle='#ffffffa0';ctx.strokeRect(x,y,cell,cell);
  }
  const t=tiles[active];ctx.lineWidth=3;ctx.strokeStyle='#e87520';
  ctx.strokeRect(gap+t.c*cell,gap+t.r*cell,cell,cell);
  if($('edit').checked)grid.forEach((row,j)=>row.forEach((q,i)=>{
    ctx.beginPath();ctx.arc(gap+i*cell,gap+j*cell,large?6:8,0,Math.PI*2);
    ctx.fillStyle=['#2484a1','#69964f','#846044'][q];ctx.fill();
    ctx.strokeStyle='#fffef9';ctx.lineWidth=2;ctx.stroke();
  }));
}
function id(t){return String.fromCharCode(65+t.c)+(t.r+1)}
function choose(i){
  active=i;
  const t=data.tiles[i],list=options(t.code);
  group.children.forEach((g,k)=>g.children[3].visible=k===i);
  $('name').textContent=kinds[t.kind];$('id').textContent=id(t);
  $('type').replaceChildren(...list.map(v=>new Option(kinds[v],v)));
  $('type').value=t.kind;$('type').disabled=list.length===1;
  $('prev').disabled=$('next').disabled=t.kind==='mar';
  $('count').textContent=t.kind==='mar'?'Mar en calma':'Variant '+t.variant+' de 15';
  $('note').textContent=t.kind==='mar'?'Aquí també hi encaixen una illa o un arxipèlag.':'Canvia la forma interior sense modificar les vores compartides.';
  mapDraw();draw();
}
function init(full, restored){
  large=full;data=restored??board(full);active=large?6:1;
  $('message').textContent='';
  for(const obj of group.children)dispose(obj);
  group.clear();data.tiles.forEach((t,i)=>group.add(tileObject(t,i)));
  const span=large?340:170;Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span});sun.shadow.camera.updateProjectionMatrix();
  $('demo').setAttribute('aria-pressed',String(!large));$('island').setAttribute('aria-pressed',String(large));
  $('size').textContent=large?'64 peces · 40 × 40 cm':'8 peces · 20 × 10 cm';
  plan=spread=false;$('edit').checked=false;updateHelp();place();choose(active);pose();
}
let start;
const canvas=renderer.domElement;
canvas.onpointerdown=e=>{start=e.isPrimary?[e.clientX,e.clientY]:null};
canvas.onpointerup=e=>{
  if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return;
  const box=canvas.getBoundingClientRect(),ray=new T.Raycaster();
  ray.setFromCamera(new T.Vector2((e.clientX-box.x)*2/box.width-1,1-(e.clientY-box.y)*2/box.height),camera);
  const hit=ray.intersectObjects(group.children.map(obj=>obj.children[0]),false)[0];
  if(hit)choose(hit.object.parent.userData.index);
};
function updateHelp(){
  $('help').textContent=$('edit').checked?'Toca un punt per passar de mar a plana, de plana a muntanya i de muntanya a mar. Les peces veïnes s’adapten.':'Tria una peça. Arrossega la maqueta per girar-la i fes zoom amb la roda.';
  mapDraw();
}
$('edit').onchange=updateHelp;
map.onclick=e=>{
  const box=map.getBoundingClientRect(),cell=(box.width-gap*2)/data.nx;
  const x=(e.clientX-box.x-gap)/cell,y=(e.clientY-box.y-gap)/cell;
  if($('edit').checked){
    const c=Math.round(x),r=Math.round(y);
    if(Math.hypot(x-c,y-r)*cell>13||data.grid[r]?.[c]===undefined)return;
    data.grid[r][c]=String((+data.grid[r][c]+1)%3);
    data.tiles.forEach((t,i)=>{
      const code=codeAt(data.grid,t.c,t.r);
      if(t.code!==code){
        t.code=code;if(!options(code).includes(t.kind))t.kind=family(code);
        replace(i);
      }
    });choose(active);
  }else if(x>=0&&y>=0&&x<data.nx&&y<data.ny)choose(Math.floor(x)+Math.floor(y)*data.nx);
};
function change(delta){
  const t=data.tiles[active];
  t.variant=(t.variant-1+delta+15)%15+1;
  t.kind=$('type').value;replace(active);choose(active);
}
$('type').onchange=()=>change(0);$('prev').onclick=()=>change(-1);$('next').onclick=()=>change(1);
$('spread').onclick=()=>{spread=!spread;place()};
$('angle').onclick=()=>{plan=false;pose()};$('top').onclick=()=>{plan=true;pose()};
const boards=new Map();
function switchBoard(full){
  if(large===full)return;
  boards.set(large,data);
  init(full,boards.get(full));
}
$('demo').onclick=()=>switchBoard(false);$('island').onclick=()=>switchBoard(true);
$('reset').onclick=()=>{if(confirm('Vols recuperar el tauler inicial? Es perdran els canvis d’aquest tauler.'))init(large)};
function save(bytes,name){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes]));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
const filename=t=>id(t)+'-'+t.kind+'-'+t.variant+'.stl';
$('save').onclick=()=>save(serialize(data),'terra-a-peces-'+data.nx+'x'+data.ny+'.json');
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  try{
    if(file.size>100000)throw new Error('Fitxer massa gran');
    const restored=deserialize(await file.text()),full=restored.nx===8;
    const previous=full===large?data:boards.get(full);
    if(previous&&serialize(previous)!==serialize(board(full))&&
       !confirm('Vols substituir el tauler de '+restored.nx+' × '+restored.ny+'? Es perdran els canvis sense desar.'))return;
    boards.set(large,data);init(full,restored);
    $('message').textContent='Tauler recuperat.';
  }catch{
    $('message').textContent='No s’ha pogut obrir el tauler. Tria un JSON de Terra a peces compatible.';
  }
};
$('one').onclick=()=>{const t=data.tiles[active];save(stl(t),filename(t))};
$('all').onclick=async()=>{
  const btn=$('all'),text=btn.textContent,copy=structuredClone(data),files={};
  btn.disabled=true;
  try{
    for(const [i,t] of copy.tiles.entries()){
      btn.textContent='Preparant '+(i+1)+' / '+copy.tiles.length;
      files[filename(t)]=stl(t);
      if(i%4===0)await new Promise(r=>setTimeout(r,0));
    }
    files['composicio.json']=strToU8(serialize(copy));
    save(zipSync(files,{level:1}),'terra-a-peces-'+copy.nx+'x'+copy.ny+'.zip');
  }finally{btn.textContent=text;btn.disabled=false}
};
new ResizeObserver(()=>{fit();mapDraw()}).observe(stage);init(false);
