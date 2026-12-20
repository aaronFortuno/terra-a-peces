import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {tray,butterfly,flexKey,flexPlate,gaps,dividers,mm,testPlate,trayKit,traySize,floor,depth,defaultGap,defaultDivider} from './tray.js';
import {binarySTL} from './mesh.js';
import {sideOf,sides,defaultSide} from './sizes.js';

const $=id=>document.getElementById(id);
const views=['trayAbove','trayBelow','trayJoin','trayTest'];
export function bindTrays(save,current,refreshBlock){
  const dialog=$('trayDialog'),columns=$('trayColumns'),rows=$('trayRows'),gap=$('trayGap');
  for(const field of [columns,rows]){
    for(let i=1;i<=4;i++)field.add(new Option(i,i));
    field.value='2';
  }
  for(const j of gaps)gap.add(new Option(mm(j)+' mm',j));
  gap.value=String(defaultGap);
  const separation=$('trayDivider');
  for(const d of dividers)separation.add(new Option(mm(d)+' mm · vores de '+mm(d/2)+' mm',d));
  separation.value=String(defaultDivider);
  // El taller i la safata comparteixen el mateix ajust físic. Si es canvia
  // al diàleg, refem la vista del bloc una sola vegada en tancar-lo.
  const blockGap=$('blockGap'),blockDivider=$('blockDivider');
  for(const d of dividers)blockDivider.add(new Option(mm(d)+' mm',d));
  for(const j of gaps)blockGap.add(new Option(mm(j)+' mm',j));
  const syncBlock=()=>{
    blockGap.value=gap.value;
    blockDivider.value=separation.value;
  };
  syncBlock();
  blockGap.onchange=blockDivider.onchange=()=>{
    gap.value=blockGap.value;
    separation.value=blockDivider.value;
    refreshBlock();
  };
  const tileSize=$('traySide');
  for(const s of sides)tileSize.add(new Option(s/10+' × '+s/10+' cm',s));
  tileSize.value=String(defaultSide);
  const values=()=>[+columns.value,+rows.value,+gap.value,+separation.value,+tileSize.value];
  const flexible=()=>$('trayKey').value==='flex';
  let view,preview;
  function update(){
    const size=traySize(...values());
    const {cols,rows,width,height,pitch,gap,divider,wall,side}=size;
    const {board,index,objects}=current(),boardSide=sideOf(board);
    const fits=side===boardSide&&cols<=board.nx&&rows<=board.ny;
    $('trayFill').hidden=!fits||view!=='trayAbove';
    const fill=fits&&view==='trayAbove'&&$('trayTiles').checked;
    for(const id of views)$(id).setAttribute('aria-pressed',String(id===view));
    $('traySize').innerHTML='Mida exterior d’una safata<strong>'+mm(width)+' × '+mm(height)+' × 7 mm</strong>'+
      cols*rows+(cols*rows===1?' cel·la':' cel·les')+' de '+mm(side+2*gap)+' mm · Pas de '+mm(pitch)+' mm<br>'+
      mm(divider+2*gap)+' mm entre peces centrades, amb el joc inclòs.';
    const warnings=[];
    if(divider===1)warnings.push('Revisa al laminador que la vora de 0,5 mm sigui contínua.');
    if(side!==boardSide)warnings.push('El tauler té peces de '+boardSide+' mm. La safata es generarà per a peces de '+side+' mm.');
    const limit=[256,220,200].find(n=>Math.max(width,height)>n);
    if(limit)warnings.push('Supera els '+limit+' mm. Comprova l’espai útil de la placa.');
    $('trayNotice').hidden=!warnings.length;
    $('trayNotice').textContent=warnings.join(' ');
    const n=Math.max(cols,rows),flex=flexible();
    $('traySample').hidden=view!=='trayTest';
    $('trayAdvice').textContent=flex?
      'Ja tens safates S1? A «Prova» pots baixar només les quatre papallones. Comença amb A i prova B si queda fluixa. Introdueix primer la cara que tocava la placa.':
      'Imprimeix prova-encaix.stl. Uneix les dues safates d’1 × 1 per sota amb la papallona central, de 0,15 mm de joc.';
    const caption=flex?'A (taronja) a l’esquerra, 0,06 mm de ressalt. B (verd) a la dreta, 0,12 mm. Conserva la disposició de l’STL.':
      'Amb les papallones al davant, d’esquerra a dreta tenen 0,05, 0,15 i 0,25 mm de joc.';
    $('trayCaption').textContent=view==='trayTest'?caption:
      view==='trayAbove'?'Separadors de '+mm(divider)+' mm i vores de '+mm(wall)+' mm. Empeny les peces pel forat de sota per treure-les.':
      view==='trayBelow'?'Una mitja ranura per costat de cada cel·la. Combina safates amb la mateixa mida de peça, joc i separador.':
      'Dues safates vistes per sota, amb '+(n===1?'una papallona':n+' papallones')+' en taronja. Les vores juntes sumen '+mm(divider)+' mm.';
    const pieces=[];
    if(fill){
      const x=Math.min(index%board.nx,board.nx-cols),y=Math.min(Math.floor(index/board.nx),board.ny-rows);
      for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)pieces.push(objects[(y+r)*board.nx+x+c]);
      const address=(u,v)=>String.fromCharCode(65+u)+(v+1);
      const range=address(x,y)+(pieces.length===1?'':'–'+address(x+cols-1,y+rows-1));
      $('trayCaption').textContent=range+' · Peces centrades amb '+mm(divider+2*gap)+' mm entre elles. El ZIP de la safata no inclou les tessel·les.';
    }
    if(preview)preview.show(size,view,pieces,flex);
    else $('trayCaption').textContent='No s’ha pogut obrir el visor 3D. Pots descarregar els STL igualment.';
  }
  $('openTray').onclick=()=>{
    tileSize.value=String(sideOf(current().board));
    view=views[0];dialog.showModal();
    try{preview=trayPreview($('trayScene'))}
    catch{preview=null}
    update();
  };
  for(const id of views)$(id).onclick=()=>{view=id;update()};
  for(const field of [columns,rows,gap,separation,tileSize,$('trayTiles')])field.onchange=update;
  $('trayKey').onchange=()=>{view='trayTest';update()};
  $('traySample').onclick=()=>flexible()?save(binarySTL(flexPlate()),'prova-flex-A-B.stl'):
    save(binarySTL(testPlate(+gap.value,+separation.value,+tileSize.value)),'prova-encaix-'+tileSize.value+'mm-separador-'+separation.value+'mm.stl');
  $('closeTray').onclick=()=>dialog.close();
  dialog.onclose=()=>{
    preview?.dispose();preview=null;
    if(blockGap.value!==gap.value||blockDivider.value!==separation.value){
      syncBlock();refreshBlock();
    }
  };
  $('trayDownload').onclick=()=>{
    const [cols,rows,gap,divider,side]=values();
    const {bytes,name}=trayKit(cols,rows,gap,flexible(),divider,side);
    save(bytes,name);
  };
}

// Mateixos triangles que a l'STL. Només reservem el visor secundari
// mentre el diàleg és obert i el redibuixem quan canvia la vista.
function trayPreview(host){
  const scene=new T.Scene(),group=new T.Group();
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  host.append(renderer.domElement);
  const camera=new T.PerspectiveCamera(32,1,.1,3000);
  camera.up.set(0,0,1);
  const orbit=new OrbitControls(camera,renderer.domElement);
  orbit.enablePan=false;
  const sun=new T.DirectionalLight('#fff8e6',2.15);
  sun.position.set(-3,-4,6);
  scene.add(group,sun,new T.HemisphereLight('#f6fffe','#d8e6db',1.8));
  function add(points,color,x,y,turn=0){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(points,3));
    geo.computeVertexNormals();
    const part=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.88}));
    part.position.set(x,y,-3.5);part.rotation.z=turn;
    const outline=new T.LineSegments(new T.EdgesGeometry(geo,32),
      new T.LineBasicMaterial({color:0x183e36,transparent:true,opacity:.36}));
    part.add(outline);group.add(part);
  }
  function clear(){
    group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
    group.clear();
  }
  const render=()=>renderer.render(scene,camera);
  orbit.addEventListener('change',render);
  let angle;
  function fit(){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h||!angle)return;
    renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    camera.position.copy(angle);camera.lookAt(0,0,0);
    const box=new T.Box3().setFromObject(group),rotation=camera.quaternion.clone().invert();
    const tan=Math.tan(camera.fov*Math.PI/360);
    let distance=0;
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
      const p=new T.Vector3(x,y,z).applyQuaternion(rotation);
      distance=Math.max(distance,p.z+1.12*Math.max(Math.abs(p.x)/camera.aspect,Math.abs(p.y))/tan);
    }
    orbit.minDistance=distance*.13;orbit.maxDistance=distance*2;
    camera.position.setLength(distance);orbit.update();render();
  }
  const observer=new ResizeObserver(fit);observer.observe(host);
  return {
    show({cols,rows,gap,divider,side,pitch,width:w,height:h},view,pieces,flex){
      clear();
      group.position.z=view==='trayTest'&&flex?3.5-1.2:0;
      if(view==='trayTest'){
        group.rotation.x=0;
        const plate=flex?flexPlate():testPlate(gap,divider,side);
        if(flex){
          add(plate.subarray(0,plate.length/2),0xff9a32,-14,-14);
          add(plate.subarray(plate.length/2),0x449a83,-14,-14);
        }else{
          const end=2*tray(1,1,gap,divider,side).length;
          add(plate.subarray(0,end),0x65a18a,-pitch-2.5,-(pitch+17)/2);
          add(plate.subarray(end),0xff9a32,-pitch-2.5,-(pitch+17)/2);
        }
        angle=new T.Vector3(0,-.52,1.4);
        fit();return;
      }
      const under=view!=='trayAbove',join=view==='trayJoin',across=w<=h;
      const points=tray(cols,rows,gap,divider,side);
      group.rotation.x=under?Math.PI:0;
      if(join){
        add(points,0x68a48a,across?-w:-w/2,across?-h/2:-h);
        add(points,0x4b8886,across?0:-w/2,across?-h/2:0);
        const key=flex?flexKey(.06):butterfly(.15);
        // Encaixada amb la cara d'entrada al fons i l'ull estret a la vista.
        if(flex)for(let k=0;k<key.length;k+=3){
          key[k+1]=12-key[k+1];key[k+2]=depth-key[k+2];
        }
        for(let i=0;i<Math.max(cols,rows);i++){
          const center=(i+.5)*pitch-Math.max(w,h)/2;
          if(across)add(key,0xff9a32,-6,center+6,-Math.PI/2);
          else add(key,0xff9a32,center-6,-6);
        }
      }else add(points,0x65a18a,-w/2,-h/2);
      // Reutilitzem les dades dels triangles del tauler. El visor només
      // allibera els seus contenidors locals, mai les malles de l'editor.
      for(const [i,tile] of pieces.entries()){
        const x=(i%cols+.5)*pitch-w/2-side/2,y=h/2-(Math.floor(i/cols)+.5)*pitch-side/2;
        tile.traverse(obj=>{
          if(!obj.isMesh)return;
          const geo=new T.BufferGeometry();
          for(const [k,a] of Object.entries(obj.geometry.attributes))geo.setAttribute(k,a);
          geo.setIndex(obj.geometry.index);
          const part=new T.Mesh(geo,obj.material.clone());
          part.position.set(x,y,floor-3.5);
          group.add(part);
        });
      }
      angle=under?new T.Vector3(.13,-.45,1.6):new T.Vector3(.46,-1,1.25);
      fit();
    },
    dispose(){
      observer.disconnect();orbit.dispose();clear();renderer.dispose();
      renderer.forceContextLoss();renderer.domElement.remove();
    }
  };
}
