import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {chunkSize,worldPitch} from './world-mesh.js';
import {worldRecipe,sector} from './world-config.js';
import {matte} from './matte.js';
import {overviewMeasures} from './print-cost.js';

const $=id=>document.getElementById(id);
const label=(c,r)=>'C'+(c+1)+' · F'+(r+1);
const terrain=new T.MeshStandardMaterial({vertexColors:true,flatShading:true});
const palette=matte.map(color=>new T.MeshStandardMaterial({color,roughness:.92}));
const stroke=new T.LineBasicMaterial({color:0xff871e,depthTest:false,transparent:true});
const dispose=o=>o.traverse(m=>m.geometry?.dispose());

export function worldView({renderer,stage,tileObject,suspend,resume,save,showCost,capacity}){
  let current;
  const canvas=renderer.domElement,status=$('worldStatus'),detail=$('worldDetail');
  const print=$('worldPrint'),panel=$('worldPanel'),progress=$('worldProgress');
  function open(input){
    const recipe=worldRecipe(input);
    const {nx,ny,side,seed}=recipe,total=nx*ny,pitch=worldPitch(side);
    const url=URL.createObjectURL(new Blob([WORLD_WORKER],{type:'text/javascript'}));
    let worker;
    try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
    suspend();
    panel.hidden=false;panel.closest('main').classList.add('immense');
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.5,60000);
    camera.up.set(0,0,1);
    const light=new T.DirectionalLight(0xfff4db,2.18);
    light.position.set(-300,140,270);
    scene.add(light,new T.HemisphereLight(0xe4f6ff,0xd7b589,1.72));
    const orbit=new OrbitControls(camera,canvas);
    orbit.zoomToCursor=true;orbit.screenSpacePanning=false;
    orbit.minDistance=side*1.35;orbit.maxPolarAngle=1.38;
    const groups=[],sharp=new Map(),ray=new T.Raycaster();
    const measures=[];
    let around=new Set();
    let ready=false,busy=false,frame=0,timer=0,settle=0,request=[],queue=[],anchor,down;
    let active=Math.floor(ny/2)*nx+Math.floor(nx/2),area;
    const title='terra-mon-'+nx+'x'+ny+'-'+seed;
    const draw=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;renderer.render(scene,camera)})};
    function overview(){
      const d=Math.max(nx/camera.aspect,ny)*pitch*1.96;
      orbit.maxDistance=d*2.7;
      orbit.target.set(0,0,6);
      camera.position.set(0,-.52,1).setLength(d).add(orbit.target);
      orbit.update();draw();
    }
    function fit(){
      const w=stage.clientWidth,h=stage.clientHeight;
      if(!w||!h)return;
      renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();draw();
    }
    function locate(x,y){
      return new T.Vector3((x-nx/2)*pitch,(ny/2-y)*pitch,0);
    }
    function selection(){
      area=sector(recipe,active,+$('worldSpan').value);
      const {x,y,n}=area;
      $('worldSelection').textContent=label(x,y)+(n>1?' – '+label(x+n-1,y+n-1):'');
      if(anchor){scene.remove(anchor);dispose(anchor)}
      const points=[[x,y],[x+n,y],[x+n,y+n],[x,y+n]].map(([u,v])=>locate(u,v).setZ(7));
      anchor=new T.LineLoop(new T.BufferGeometry().setFromPoints(points),stroke);
      anchor.renderOrder=10;scene.add(anchor);draw();
    }
    function focus(){
      const {x,y,n}=area;
      const dir=camera.position.clone().sub(orbit.target).normalize();
      orbit.target.copy(locate(x+n/2,y+n/2)).setZ(9);
      camera.position.copy(dir).multiplyScalar(Math.max(2.5,n*2.05/Math.min(1,camera.aspect))*pitch).add(orbit.target);
      orbit.update();refresh();
    }
    // Oculta només les cares substituïdes. En allunyar-se, recupera els
    // índexs originals i allibera immediatament la geometria de detall.
    function release(i){
      const {obj,index,start,backup}=sharp.get(i);
      index.array.set(backup,start);index.needsUpdate=true;
      scene.remove(obj);dispose(obj);sharp.delete(i);
    }
    function replace(i,obj,full){
      const part=groups[Math.floor(i/chunkSize)],index=part.geometry.index;
      const size=index.count/part.userData.count,start=(i%chunkSize)*size;
      obj.userData.worldIndex=i;
      sharp.set(i,{obj,index,start,full,backup:index.array.slice(start,start+size)});
      index.array.fill(0,start,start+size);index.needsUpdate=true;
      scene.add(obj);draw();
    }
    function refine(){
      timer=0;
      const item=queue.shift();
      if(!item||!current)return;
      const [i,tile]=item;
      if(request.includes(i)&&!sharp.has(i)){
        const obj=tileObject(tile,i);
        for(const m of obj.children[0].children)m.material=palette[m.userData.type];
        obj.children[1].material=palette[0];obj.children[2].visible=false;
        obj.position.copy(locate(tile.c,tile.r+1)).add(new T.Vector3(.6,.6,0));
        replace(i,obj,true);
        detail.textContent='Detall complet · '+request.filter(k=>sharp.has(k)).length+' de '+request.length;
      }
      if(queue.length)timer=setTimeout(refine,12);
    }
    function refresh(){
      if(!ready)return;
      const target=orbit.target;
      const x=Math.floor(target.x/pitch+nx/2),y=Math.floor(ny/2-target.y/pitch);
      const span=camera.position.distanceTo(target)*Math.tan(camera.fov*Math.PI/360)*2/pitch;
      const onMap=x>=0&&y>=0&&x<nx&&y<ny;
      const width=span*Math.min(1,camera.aspect),near=onMap&&width<6;
      request=near?sector(recipe,y*nx+x,3).ids:[];
      around=new Set(onMap&&width<11?sector(recipe,y*nx+x,Math.min(7,nx,ny)).ids:[]);
      for(const i of request)around.delete(i);
      for(const [i,t] of sharp)if(t.full?!request.includes(i):!around.has(i))release(i);
      const missing=request.filter(i=>!sharp.has(i));
      const others=[...around].filter(i=>!sharp.has(i));
      if(!near)detail.textContent=around.size?'Detall intermedi':'Vista lleugera';
      else if(missing.length)detail.textContent='Afinant el centre…';
      if(missing.length||others.length)worker.postMessage({type:'detail',ids:missing,around:others});
      draw();
    }
    orbit.addEventListener('change',()=>{
      draw();clearTimeout(settle);settle=setTimeout(refresh,175);
    });
    function start(e){down=e.isPrimary&&e.button===0?[e.clientX,e.clientY]:null}
    function pick(e){
      if(!ready||busy||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
      down=null;
      const box=canvas.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2((e.clientX-box.x)*2/box.width-1,1-(e.clientY-box.y)*2/box.height),camera);
      const hit=ray.intersectObjects([...groups,...Array.from(sharp.values(),s=>s.obj)],true)[0];
      if(!hit)return;
      let obj=hit.object;
      while(obj.parent!==scene)obj=obj.parent;
      const {first,count,worldIndex}=obj.userData;
      active=worldIndex??first+Math.floor(hit.faceIndex*3*count/obj.geometry.index.count);
      selection();
    }
    function addPart({position,color,faces,first,count,type}){
      if(type==='around'&&(!around.has(first)||sharp.has(first)))return;
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(position,3));
      geo.setAttribute('color',new T.BufferAttribute(color,3,true));
      geo.setIndex(new T.BufferAttribute(faces,1));
      const part=new T.Mesh(geo,terrain);
      if(type==='around'){replace(first,part,false);return}
      const batch=overviewMeasures(position,faces,count,side);
      for(let i=0;i<count;i++)measures[first+i]=batch[i];
      part.userData={first,count};groups.push(part);scene.add(part);
      progress.value=first+count;status.textContent='Preparant '+progress.value+' de '+total;draw();
    }
    function lock(value){
      busy=value;
      $('worldCost').disabled=print.disabled=$('worldSpan').disabled=$('worldFocus').disabled=value||!ready;
    }
    function fail(message){lock(false);progress.hidden=true;status.textContent=message}
    worker.onerror=()=>fail('No s’ha pogut preparar el món. Prova una mida més petita.');
    worker.onmessage=({data})=>{
      if(current?.worker!==worker)return;
      switch(data.type){
        case 'part':case 'around':addPart(data);break;
        case 'ready':
          ready=true;lock(false);progress.hidden=true;
          status.textContent='Tria una peça i amplia la zona per veure’n el detall.';
          selection();refresh();break;
        case 'detail':
          queue=data.tiles.filter(([i])=>request.includes(i)&&!sharp.has(i));
          if(queue.length){clearTimeout(timer);refine()}
          break;
        case 'progress':status.textContent='Preparant el 3MF · '+data.k+' de '+data.n;break;
        case 'file':
          save(data.file,title+'-C'+(area.x+1)+'-F'+(area.y+1)+'-'+area.n+'x'+area.n+'.3mf');
          lock(false);status.textContent='Placa preparada amb el detall d’impressió.';break;
        case 'error':fail(data.message);break;
      }
    };
    function close(){
      worker.terminate();clearTimeout(timer);clearTimeout(settle);cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown',start);canvas.removeEventListener('pointerup',pick);
      orbit.dispose();dispose(scene);scene.clear();renderer.renderLists.dispose();
      panel.hidden=true;panel.closest('main').classList.remove('immense');
      for(const id of ['worldClose','worldHome','worldFocus','worldTop','worldPrint','worldCost'])$(id).onclick=null;
      $('worldSpan').onchange=null;
      current=null;resume();
    }
    current={worker,fit,close,save:()=>save(JSON.stringify(recipe),title+'.json')};
    $('worldClose').onclick=close;
    $('worldHome').onclick=overview;
    $('worldTop').onclick=()=>{
      const d=camera.position.distanceTo(orbit.target);
      camera.position.copy(orbit.target).add(new T.Vector3(0,-.001,d));orbit.update();
    };
    $('worldFocus').onclick=focus;
    $('worldCost').onclick=()=>showCost(side,[
      {name:'Tot el món',pieces:measures,nx,ny,coarse:true},
      {name:'Zona seleccionada',pieces:area.ids.map(i=>measures[i]),nx:area.n,ny:area.n,coarse:true}
    ]);
    $('worldSpan').value='3';$('worldSpan').onchange=selection;
    print.onclick=()=>{
      lock(true);status.textContent='Calculant els materials…';
      worker.postMessage({type:'print',ids:area.ids,capacity:capacity()});
    };
    $('worldSize').textContent=nx+' × '+ny+' · '+total+' peces de '+side/10+' cm';
    $('worldSeed').textContent='Llavor '+seed;
    $('worldColors').textContent='Una placa de peces independents, amb un màxim de '+capacity()+' colors. La vista general és aproximada.';
    progress.hidden=false;progress.max=total;progress.value=0;
    status.textContent='Calculant el territori…';detail.textContent='Vista lleugera';
    $('worldSelection').textContent='';lock(false);
    canvas.addEventListener('pointerdown',start);canvas.addEventListener('pointerup',pick);
    fit();overview();worker.postMessage({type:'start',recipe});
  }
  return {open,get active(){return !!current},fit:()=>current?.fit(),close:()=>current?.close(),save:()=>current?.save()};
}
