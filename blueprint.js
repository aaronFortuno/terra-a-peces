import * as T from 'three';

const $=id=>document.getElementById(id);
const fmt=z=>z.toLocaleString('ca',{maximumFractionDigits:2});
export function deckPoints(g){
  const deck=new Map();
  for(const p of g.bridges)for(let s=p.lo;s<=p.hi;s++)
    for(let w=-p.half;w<=p.half;w++)deck.set(p.at(s,w),p.level);
  return deck;
}

// Les corbes es calculen sobre les cares visibles del mateix objecte 3D.
// El filtre només modifica els materials del visor, mai els d'impressió.
function contours(water=false){
  return new T.ShaderMaterial({
    uniforms:{water:{value:water}},
    vertexShader:`
      varying float z;
      void main(){
        z=position.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying float z;
      uniform bool water;
      void main(){
        float dz=max(.001,fwidth(z));
        float distanceToLine=abs(mod(z+1.,2.)-1.);
        float line=(1.-smoothstep(.15,.95,distanceToLine/dz))*smoothstep(.001,.025,dz);
        vec3 base=mix(vec3(.045,.15,.25),vec3(.23,.45,.56),clamp(z/32.,0.,1.));
        vec3 blue=mix(vec3(.085,.35,.48),vec3(.27,.85,.98),smoothstep(4.4,4.9,z));
        gl_FragColor=vec4(water?blue:base+line*.15,1.);
      }`
  });
}
function sample(g,k){
  const z=g.positions[3*k+2],deck=g.deckPoints?.get(k);
  return {z,via:deck??(g.mapTypes[k]===5?z:null),wet:!!g.water[k]};
}

// Prioritza les unions. Conserva punts interiors per quan s'amplia la vista.
function anchors(g){
  const edges=[],inside=[],n=g.nx;
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const edge=!j||!i||i===n||j===n;
    if(!edge&&i%8&&j%8)continue;
    const k=j*(n+1)+i,{z,via,wet}=sample(g,k);
    if(via==null&&(!wet||z<=4.401))continue;
    const x=g.positions[3*k],y=g.positions[3*k+1],list=edge?edges:inside;
    if(via!=null)list.push({x,y,z:via,road:true});
    if(wet&&z>4.401)list.push({x,y,z,road:false});
  }
  return [edges,inside];
}

export function blueprint({each,project,refresh}){
  const bar=$('bpBar'),marks=$('bpMarks'),note=$('bpNote'),layer=$('bpLayer');
  const terrain=contours(),road=new T.MeshBasicMaterial({color:0xffd373});
  const water=contours(true),wall=new T.MeshBasicMaterial({color:0x092034});
  const cache=new WeakMap(),v=new T.Vector3();
  const hint=()=>note.textContent='Toca un punt per llegir-ne la cota en mm';
  function toggle(on){
    bar.hidden=marks.hidden=!on;
    $('work').classList.toggle('chart',on);
    $('bpOpen').setAttribute('aria-pressed',String(on));
    hint();
  }
  layer.onchange=()=>{hint();refresh()};
  function material(type){
    if(type===5&&layer.value!=='water')return road;
    if(type===1&&layer.value!=='road')return water;
    return terrain;
  }
  function labels(){
    const w=marks.clientWidth,h=marks.clientHeight;
    const occupied=new Set(),tiles=[];
    let used=0;
    each(obj=>{
      if(!obj.visible||!obj.userData.mapTypes)return;
      if(!cache.has(obj))cache.set(obj,anchors(obj.userData));
      tiles.push(obj);
    });
    for(const level of [0,1])for(const obj of tiles){
      for(const a of cache.get(obj)[level]){
        if(layer.value===(a.road?'water':'road'))continue;
        v.set(a.x,a.y,a.z).applyMatrix4(obj.matrixWorld);
        const p=project(v.x,v.y,v.z,w,h);
        if(!p||p[0]<25||p[1]<16||p[0]>w-25||p[1]>h-10)continue;
        const key=Math.floor(p[0]/39)+Math.floor(p[1]/20)*10000;
        if(occupied.has(key))continue;
        for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)occupied.add(key+i+j*10000);
        const el=marks.children[used++]??marks.appendChild(document.createElement('span'));
        el.className=a.road?'road':'';
        const text=fmt(a.z);
        if(el.textContent!==text)el.textContent=text;
        el.style.left=p[0]+'px';el.style.top=(p[1]-7)+'px';
      }
    }
    while(marks.children.length>used)marks.lastChild.remove();
  }
  function inspect(ray){
    const surfaces=[],names=new Map();
    each((obj,i,name)=>{
      if(obj.visible&&obj.userData.mapTypes){surfaces.push(obj.children[0]);names.set(obj,name)}
    });
    const hit=ray.intersectObjects(surfaces,true)[0];
    if(!hit){hint();return}
    const obj=hit.object.parent.parent,g=obj.userData,n=g.nx;
    const local=obj.worldToLocal(hit.point),step=g.positions[3*n]/n;
    const x=Math.round(local.x/step),y=n-Math.round(local.y/step);
    let s=null,dist=Infinity;
    for(let j=Math.max(0,y-4);j<=Math.min(n,y+4);j++)for(let i=Math.max(0,x-4);i<=Math.min(n,x+4);i++){
      const point=sample(g,j*(n+1)+i),d=(i-x)**2+(j-y)**2;
      if(d<dist&&(point.wet&&layer.value!=='road'||point.via!=null&&layer.value!=='water')){s=point;dist=d}
    }
    note.textContent=names.get(obj)+' · '+[
      s?.wet?'Aigua '+fmt(s.z)+' mm':'',s?.via!=null?'Via '+fmt(s.via)+' mm':'',
      !s?'Superfície '+fmt(local.z)+' mm':''
    ].filter(Boolean).join(' · ');
  }
  return {get active(){return !bar.hidden},toggle,labels,inspect,material,wall};
}
