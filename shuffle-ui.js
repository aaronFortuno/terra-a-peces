import {connectors,shuffle} from './shuffle.js';
import {propose,gaps,extraBatch} from './context.js';
import {storageKey} from './catalogue.js';
import {serialize} from './composition.js';
import {bambuLot,bambuProject} from './bambu.js';

const $=id=>document.getElementById(id);
// La geometria té l'origen al cantó sud-oest. Conserva el centre en girar.
export function positionTile(obj,x,y,half,turn){
  obj.rotation.z=-turn*Math.PI/2;
  obj.position.set(x+(turn<2?-half:half),y+(turn===0||turn===3?-half:half),0);
}

export function shuffleViewer({pose,draw,fit,project,finish,add,remove}){
  const view=$('scene'),tags=$('mixTags'),step=$('mixStep'),tools=$('mixTools');
  const panel=$('mixPanel'),cells=$('mixCells'),note=$('mixMessage'),pointer=$('mixPointer');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let state,layout,frame=0,number=0,editing=false,selected=null,seed=0;
  let choices=[],cursor=0;
  const owned=new Set();
  function each(visit){
    for(const t of layout?.items??[])visit(state.objects[t.i],t.i,state.names[t.i]);
  }
  function center(t){
    const {positions,nx}=state.objects[t.i].userData;
    return positions[3*Math.floor(nx/2)*(nx+2)+2];
  }
  function pin(el,p){
    el.style.left=p[0]+'px';el.style.top=p[1]+'px';
  }
  function markers(){
    tools.hidden=pointer.hidden=true;
    if(!editing||!layout)return;
    const w=view.clientWidth,h=view.clientHeight,obstacles=[];
    for(const el of cells.children){
      const t=el.cell,cx=(t.x-layout.ox)*state.pitch,cy=(layout.oy-t.y)*state.pitch;
      const z=t.board?center(t):3,p=project(cx,cy,z,w,h);
      el.hidden=!p||t===selected;
      if(el.hidden)continue;
      pin(el,p);
      obstacles.push(p);
      const spans=[[1,0],[0,1]].map(([x,y])=>{
        const q=project(cx+x*state.pitch,cy+y*state.pitch,z,w,h);
        return q?Math.hypot(q[0]-p[0],q[1]-p[1]):40;
      });
      const size=Math.max(17,Math.min(t.board?23:32,.86*Math.min(...spans)));
      el.style.fontSize=Math.min(19,size*.76)+'px';
      el.style.width=el.style.height=size+'px';
    }
    if(!selected)return;
    const p=project(selected.cx,selected.cy,center(selected),w,h);
    if(!p||p[0]<0||p[0]>w||p[1]<0||p[1]>h)return;
    tools.hidden=pointer.hidden=false;
    // Cerca una posició propera que no intercepti els botons dels buits.
    let best=Infinity,x,y;
    for(const dx of [0,-54,54,-92,92,-130,130])for(const dy of [-47,47,-77,77,-110,110,0]){
      const cx=Math.max(54,Math.min(w-54,p[0]+dx)),cy=Math.max(21,Math.min(h-21,p[1]+dy));
      if(Math.abs(cx-p[0])<78&&Math.abs(cy-p[1])<39)continue;
      let cost=Math.hypot(cx-p[0],cy-p[1]);
      for(const [a,b] of obstacles)if(Math.abs(a-cx)<70&&Math.abs(b-cy)<36)cost+=200;
      if(cost<best){best=cost;x=cx;y=cy}
    }
    if(!Number.isFinite(best)){x=w/2;y=22}
    pin(tools,[x,y]);
    pin(pointer,p);
    pointer.style.width=Math.hypot(x-p[0],y-p[1])+'px';
    pointer.style.transform='rotate('+Math.atan2(y-p[1],x-p[0])+'rad)';
  }
  function select(t){
    selected=t;choices=t?[t.board]:[];cursor=0;
  }
  function controls(message){
    const count=queue().length;
    $('mixBatch').hidden=!count;
    $('mixBatch').textContent='Baixa el lot ('+count+')';
    $('mixInclude').hidden=$('mixPrint').hidden=!selected;
    $('mixInclude').textContent=selected?.skip?'Inclou al lot':'Exclou del lot';
    note.textContent=message??(selected?selected.board.contextCode.match(/.{4}/g).join(' ')+(selected.skip?' · Fora del lot':' · Desada'):
      'Prem + per afegir una peça a la barreja i a l’inventari. Amb les fletxes en pots canviar el disseny.');
    cells.replaceChildren();
    tools.hidden=pointer.hidden=true;
    if(!editing||!layout)return;
    for(const p of [...gaps(layout.items),...layout.items.filter(t=>t.board)]){
      const el=document.createElement('button');
      el.cell=p;el.textContent=p.board?p.skip?'−':'✓':'+';
      el.title=p.board?p.board.contextCode:'Afegeix una peça · '+p.count+(p.count===1?' vora fixada':' vores fixades');
      el.setAttribute('aria-label',el.title);
      el.className=p.board?'added':p.count>1?'inner':'';
      el.onclick=()=>{if(p.board){select(p);controls();show(layout.items.length)}else generate(p)};
      cells.append(el);
    }
    markers();
  }
  // Una sola escriptura per substitució. No eliminem registres anteriors
  // a aquesta barreja ni els compartits per una altra posició.
  function stock(previous,board){
    const records=JSON.parse(localStorage.getItem(storageKey)??'[]');
    if(!Array.isArray(records)||records.some(s=>typeof s!=='string'))throw Error();
    const before=previous&&serialize(previous.board),after=board&&serialize(board);
    const drop=before&&owned.has(before)&&!layout.items.some(t=>t!==previous&&t.board&&serialize(t.board)===before);
    if(drop&&records.includes(before))records.splice(records.indexOf(before),1);
    const fresh=after&&!records.includes(after);
    if(fresh)records.push(after);
    localStorage.setItem(storageKey,JSON.stringify(records));
    if(drop)owned.delete(before);
    if(fresh)owned.add(after);
  }
  function generate({x,y},delta=0){
    const old=delta?selected:null;
    const context={items:layout.items.filter(t=>t!==old),board:state.board,tiles:state.tiles,rims:state.objects.map(o=>o?.userData.rim)};
    let board=old&&choices[cursor+delta],obj;
    try{
      if(board)obj=add(board.tiles[0]);
      else{
        for(let i=0;i<6;i++){
          seed=(seed+71)%192;
          board=propose(context,x,y,seed);
          if(old&&choices.some(b=>b.contextCode===board.contextCode))continue;
          obj=add(board.tiles[0]);
          if(!old)break;
          // Un codi diferent pot donar exactament el mateix mar pla.
          const a=state.objects[old.i].userData,b=obj.userData;
          if(a.positions.length!==b.positions.length||
            a.positions.some((z,k)=>k%3===2&&Math.abs(z-b.positions[k])>.001)||
            a.mapTypes.some((type,k)=>type!==b.mapTypes[k]))break;
          remove(obj);obj=null;
        }
      }
      if(!obj){note.textContent='No s’ha trobat cap altre disseny compatible.';return}
    }catch(error){note.textContent=error.message;return}
    try{stock(old,board)}catch{
      remove(obj);note.textContent='No s’ha pogut actualitzar l’inventari. Comprova l’espai del navegador.';return;
    }
    const i=old?.i??state.objects.length;
    if(old){
      remove(state.objects[i]);
      if(cursor+delta<0)choices.unshift(board);
      else{cursor+=delta;choices[cursor]=board}
      old.board=board;
    }else{
      state.names[i]='+'+(i-state.original+1);
      select({x,y,i,turn:0,board});layout.items.push(selected);
    }
    state.objects[i]=obj;state.tiles[i]=board.tiles[0];
    arrange();controls();
  }
  function discard(p){
    remove(state.objects[p.i]);state.objects[p.i]=state.tiles[p.i]=null;
    layout.items.splice(layout.items.indexOf(p),1);
  }
  function clearExtras(){
    for(const p of layout?.items.slice(state.original)??[])discard(p);
    state.objects.length=state.tiles.length=state.names.length=state.original;
    select(null);owned.clear();
  }
  $('mixPrev').onclick=()=>generate(selected,-1);
  $('mixNext').onclick=()=>generate(selected,1);
  function queue(){return layout?.items.filter(t=>t.board&&!t.skip).map(t=>t.board)??[]}
  $('mixInclude').onclick=()=>{selected.skip=!selected.skip;controls()};
  $('mixBatch').onclick=async()=>{
    const list=queue(),save=state.save,btn=$('mixBatch');
    btn.disabled=true;
    try{
      const file=await bambuProject(extraBatch(list),1,1,false,()=>new Promise(r=>setTimeout(r,0)),undefined,state.capacity);
      save(file,'terra-'+list.length+'-peces-noves.'+(file.type==='application/zip'?'zip':'3mf'));
    }catch{note.textContent='No s’ha pogut preparar el lot.'}
    finally{btn.disabled=false}
  };
  $('mixDrop').onclick=()=>{
    if(!confirm('Vols retirar la peça de la barreja i, si era nova, de l’inventari?'))return;
    try{stock(selected,null)}catch{note.textContent='No s’ha pogut actualitzar l’inventari.';return}
    discard(selected);select(null);controls();arrange();
  };
  $('mixPrint').onclick=async()=>{
    const b=selected.board,save=state.save;
    $('mixPrint').disabled=true;
    try{save(await bambuLot(b,[0],state.capacity,false),'terra-'+b.contextCode+'.3mf')}
    catch{note.textContent='No s’ha pogut preparar el 3MF.'}
    finally{$('mixPrint').disabled=false}
  };
  function edit(on){
    editing=on;select(null);pause();guide(false);
    $('mixFill').setAttribute('aria-pressed',String(on));
    $('mixEdit').hidden=!on;$('mixActions').hidden=on;
    $('mixFill').textContent=on?'Fet':'+ Afegeix peces';
    controls();
    if(layout){fit();show(layout.items.length)}
  }
  $('mixFill').onclick=()=>edit(!editing);
  function labels(){
    markers();
    if(tags.hidden||!layout)return;
    const w=view.clientWidth,h=view.clientHeight,used=[];
    let crowded=false;
    const font=Math.max(10,Math.min(14,w/layout.w*.27));
    tags.style.fontSize=font+'px';
    for(const [k,item] of layout.items.entries()){
      const el=tags.children[k],p=project(item.cx,item.cy,center(item),w,h);
      el.hidden=k>=+step.value||!p||p[0]<0||p[1]<0||p[0]>w||p[1]>h;
      if(el.hidden)continue;
      if(used.some(([x,y])=>Math.abs(p[0]-x)<el.textContent.length*font*.87+6&&Math.abs(p[1]-y)<font*1.5)){
        el.hidden=crowded=true;continue;
      }
      used.push(p);pin(el,p);
    }
    const help='La referència indica la posició original i la fletxa, el nord de la peça.'+(crowded?' Amplia per veure totes les etiquetes.':'');
    if($('mixGuideNote').textContent!==help)$('mixGuideNote').textContent=help;
  }
  function guide(on){
    tags.hidden=$('mixGuideNote').hidden=!on;
    $('mixGuide').setAttribute('aria-pressed',String(on));
  }
  function pause(){
    cancelAnimationFrame(frame);frame=0;
    $('mixPlay').textContent=step.value===step.max?'Repeteix':'Continua';
  }
  function show(n){
    step.value=n;
    const done=n===layout.items.length;
    for(const [k,t] of layout.items.entries()){
      const obj=state.objects[t.i];
      obj.visible=k<n;
      obj.children[2].visible=!done&&k===n-1||t===selected;
    }
    $('mixCount').textContent=n+' / '+layout.items.length;
    $('mixEnd').disabled=done;
    if(done||!frame)pause();
    draw();
  }
  function play(){
    const n=+step.value,delay=Math.max(42,Math.min(190,5800/layout.items.length));
    let last=performance.now();
    function tick(now){
      frame=requestAnimationFrame(tick);
      if(now-last<delay)return;
      last=now;show(+step.value+1);
    }
    if(n===layout.items.length)show(1);
    $('mixPlay').textContent='Pausa';
    frame=requestAnimationFrame(tick);
  }
  function next(){
    pause();
    const result=shuffle(state.types,state.nx,layout?.id);
    if(!result){
      $('mixInfo').textContent='No s’ha trobat cap altra combinació completa. Torna-ho a provar.';
      return;
    }
    clearExtras();layout=result;
    layout.ox=layout.x+(layout.w-1)/2;layout.oy=layout.y+(layout.h-1)/2;
    $('mixTitle').textContent='Barreja '+(++number);
    arrange(true);
    if(editing)edit(true);
  }
  function arrange(animate=false){
    const xx=layout.items.map(p=>p.x),yy=layout.items.map(p=>p.y);
    layout.w=Math.max(...xx)-Math.min(...xx)+1;layout.h=Math.max(...yy)-Math.min(...yy)+1;
    layout.spanX=1+2*Math.max(...xx.map(x=>Math.abs(x-layout.ox)));
    layout.spanY=1+2*Math.max(...yy.map(y=>Math.abs(y-layout.oy)));
    const {w,h,items,joins}=layout;
    $('mixInfo').textContent=items.length+' peces · '+(items.length===state.original?joins+' unions · ':'')+w+' × '+h+' posicions';
    tags.replaceChildren(...items.map(t=>{
      t.cx=(t.x-layout.ox)*state.pitch;
      t.cy=(layout.oy-t.y)*state.pitch;
      const obj=state.objects[t.i];
      positionTile(obj,t.cx,t.cy,state.half,t.turn);
      obj.visible=false;obj.children[2].material=state.outline;
      const mark=document.createElement('span');
      mark.textContent=state.names[t.i]+'↑→↓←'[t.turn];
      return mark;
    }));
    step.max=items.length;
    if(animate)pose(state.top);
    show(!animate||reduced.matches?items.length:1);
    if(animate&&!reduced.matches)play();
  }
  $('mixGuide').onclick=()=>{if(editing)edit(false);guide(tags.hidden);draw()};
  $('mixAgain').onclick=()=>{state.top=$('top').getAttribute('aria-pressed')==='true';next()};
  $('mixClose').onclick=close;
  $('mixPlay').onclick=()=>frame?pause():play();
  $('mixEnd').onclick=()=>show(layout.items.length);
  step.oninput=()=>{pause();show(+step.value)};
  function toggle(on){
    panel.hidden=!on;
    panel.closest('main').classList.toggle('mixing',on);
    $('mixOpen').setAttribute('aria-pressed',String(on));
    $('mixOpen').title=on?'Torna a l’original':'Barreja les mateixes peces';
    $('mixOpen').setAttribute('aria-label',$('mixOpen').title);
  }
  function close(){
    if(!state)return;
    pause();clearExtras();editing=false;cells.replaceChildren();tools.hidden=pointer.hidden=true;
    const {restore}=state;
    state=layout=null;
    tags.replaceChildren();toggle(false);
    finish(restore);
  }
  return {
    get active(){return !!state},
    get layout(){const extra=editing?2:0;return layout&&{w:layout.spanX+extra,h:layout.spanY+extra}},
    labels,each,close,
    spacing(pitch){
      const n=+step.value;state.pitch=pitch;pause();arrange();show(n);fit();
    },
    open(options){
      if(state)return;
      state=options;number=0;state.top=state.restore.top;
      state.original=state.objects.length;state.tiles=[...state.board.tiles];seed=Math.floor(Math.random()*192);
      state.types=connectors(state.objects.map(o=>o.userData.rim));
      toggle(true);edit(false);next();
      if(!layout){close();return false}
      return true;
    }
  };
}
