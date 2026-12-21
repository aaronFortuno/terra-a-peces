import {connectors,shuffle} from './shuffle.js';
import {propose,gaps,extraBatch} from './context.js';
import {storageKey,readLot} from './catalogue.js';
import {serialize} from './composition.js';
import {bambuLot,bambuProject} from './bambu.js';

const $=id=>document.getElementById(id);
// La geometria té l'origen al cantó sud-oest. Conserva el centre en girar.
export function positionTile(obj,x,y,half,turn){
  obj.rotation.z=-turn*Math.PI/2;
  obj.position.set(x+(turn<2?-half:half),y+(turn===0||turn===3?-half:half),0);
}

export function shuffleViewer({pose,draw,fit,project,finish,add,remove}){
  const dialog=$('mixDialog'),view=$('mixView'),tags=$('mixTags'),step=$('mixStep');
  let state,layout,frame=0,number=0,plan=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const cells=$('mixCells'),note=$('mixMessage');
  let editing=false,selected=null,seed=0;
  function markers(){
    if(!editing||!layout)return;
    const w=view.clientWidth,h=view.clientHeight;
    for(const el of cells.children){
      const {x,y}=el.cell;
      const cx=(x-layout.x+.5-layout.w/2)*state.pitch,cy=(layout.h/2-.5-y+layout.y)*state.pitch;
      const p=project(cx,cy,0,w,h),q=project(cx+state.pitch,cy,0,w,h);
      el.hidden=!p||!q||!plan;
      if(el.hidden)continue;
      el.style.left=p[0]+'px';el.style.top=p[1]+'px';
      el.style.width=el.style.height=Math.max(9,Math.min(32,.82*Math.abs(q[0]-p[0])))+'px';
    }
  }
  function controls(message){
    const candidate=selected?.draft;
    const count=queue().length;
    $('mixBatch').hidden=!count||!!candidate;
    $('mixBatch').textContent='Baixa el lot ('+count+')';
    $('mixInclude').hidden=!selected||!!candidate;
    $('mixInclude').textContent=selected?.skip?'Inclou al lot':'Exclou del lot';
    note.textContent=message??(selected?selected.board.contextCode.match(/.{4}/g).join(' ')+(candidate?' · Proposta':selected.skip?' · Fora del lot':' · Desada'):'Tria un + per completar la barreja. Les peces acceptades es desen a l’inventari.');
    $('mixKeep').hidden=$('mixVariant').hidden=!candidate;
    $('mixDrop').hidden=$('mixPrint').hidden=!selected;
    $('mixDrop').textContent=candidate?'Descarta':'Retira';
    $('mixFill').disabled=$('mixAgain').disabled=!!candidate;
    cells.replaceChildren();
    if(!editing||candidate)return;
    for(const p of [...gaps(layout.items),...layout.items.filter(t=>t.board)]){
      const el=document.createElement('button');
      el.cell=p;el.textContent=p.board?p.skip?'−':'✓':'+';
      el.title=p.board?p.board.contextCode:'Crea una peça · '+p.count+' vores fixades';
      el.setAttribute('aria-label',el.title);
      el.className=p.board?'added':p.count>1?'inner':'';
      el.onclick=()=>{if(p.board){selected=p;controls();show(layout.items.length)}else generate(p)};
      cells.append(el);
    }
    markers();
  }
  function generate({x,y}){
    if(selected?.draft)discard(selected);
    selected=null;
    try{
      seed=(seed+71)%192;
      const board=propose({items:layout.items,board:state.board,tiles:state.tiles,rims:state.objects.map(o=>o?.userData.rim)},x,y,seed);
      const i=state.objects.length,obj=add(board.tiles[0]);
      state.objects.push(obj);state.tiles.push(board.tiles[0]);state.names.push('+'+(i-state.original+1));
      selected={x,y,i,turn:0,board,draft:true};layout.items.push(selected);
    }catch(error){controls(error.message);arrange();return}
    controls();arrange();
  }
  function discard(p){
    remove(state.objects[p.i]);state.objects[p.i]=state.tiles[p.i]=null;
    layout.items.splice(layout.items.indexOf(p),1);
  }
  function clearExtras(){
    for(const p of layout?.items.slice(state.original)??[])discard(p);
    state.objects.length=state.tiles.length=state.names.length=state.original;
    selected=null;
  }
  function saveStock(keep){
    try{
      const stock=JSON.parse(localStorage.getItem(storageKey)??'[]');
      if(!Array.isArray(stock)||stock.some(s=>!readLot(s).modular))throw Error();
      const record=serialize(selected.board),i=stock.indexOf(record);
      if(keep){
        if(i<0)stock.push(record);
        selected.owned=i<0;
      }else if(i>=0&&selected.owned)stock.splice(i,1);
      localStorage.setItem(storageKey,JSON.stringify(stock));return true;
    }catch{note.textContent='No s’ha pogut actualitzar l’inventari. Comprova l’espai del navegador.';return false}
  }
  $('mixKeep').onclick=()=>{
    if(!saveStock(true))return;
    selected.draft=false;controls();show(layout.items.length);
  };
  $('mixVariant').onclick=()=>generate(selected);
  function queue(){return layout?.items.filter(t=>t.board&&!t.skip&&!t.draft).map(t=>t.board)??[]}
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
    if(!selected.draft&&(!confirm('Vols retirar la peça de la barreja i, si era nova, de l’inventari?')||!saveStock(false)))return;
    discard(selected);selected=null;controls();arrange();
  };
  $('mixPrint').onclick=async()=>{
    const b=selected.board,save=state.save;
    $('mixPrint').disabled=true;
    try{save(await bambuLot(b,[0],state.capacity,false),'terra-'+b.contextCode+'.3mf')}
    catch{note.textContent='No s’ha pogut preparar el 3MF.'}
    finally{$('mixPrint').disabled=false}
  };
  function edit(on){
    editing=on;selected=null;pause();guide(false);
    $('mixFill').setAttribute('aria-pressed',String(on));
    $('mixEdit').hidden=!on;$('mixActions').hidden=$('mixGuide').hidden=on;
    $('mixFill').textContent=on?'Fet':'Completa';
    controls();
    if(on)camera(true);
    if(layout){fit();show(layout.items.length)}
  }
  $('mixFill').onclick=()=>edit(!editing);
  function labels(){
    markers();
    if(tags.hidden||!layout)return;
    const w=view.clientWidth,h=view.clientHeight;
    const scale=Math.abs(project(state.pitch,0,0,w,h)[0]-project(0,0,0,w,h)[0]);
    tags.style.fontSize=Math.min(15,Math.max(8,scale*.26))+'px';
    tags.classList.toggle('tight',scale<32);
    for(const [k,item] of layout.items.entries()){
      const el=tags.children[k],p=project(item.cx,item.cy,0,w,h);
      el.hidden=k>=+step.value||!p||scale<21&&k!==+step.value-1;
      if(!el.hidden){el.style.left=p[0]+'px';el.style.top=p[1]+'px'}
    }
    $('mixGuideNote').textContent=scale<21?'Amplia el tauler per llegir les etiquetes de les peces.':
      'La lletra i el número indiquen la posició original. La fletxa assenyala on ha de mirar el costat nord de la peça.';
  }
  function guide(on){
    tags.hidden=$('mixGuideNote').hidden=!on;
    $('mixGuide').setAttribute('aria-pressed',String(on));
  }
  function camera(top){
    plan=top;
    if(!top)guide(false);
    $('mixTop').setAttribute('aria-pressed',String(top));
    pose(top);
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
    $('mixTitle').textContent='Barreja '+(++number);
    arrange(true);
  }
  function arrange(animate=false){
    const xx=layout.items.map(p=>p.x),yy=layout.items.map(p=>p.y);
    layout.x=Math.min(...xx);layout.y=Math.min(...yy);
    layout.w=Math.max(...xx)-layout.x+1;layout.h=Math.max(...yy)-layout.y+1;
    const {w,h,items,joins}=layout;
    $('mixInfo').textContent=items.length+' peces · '+(items.length===state.original?joins+' unions · ':'')+w+' × '+h+' posicions';
    tags.replaceChildren(...items.map(t=>{
      t.cx=(t.x-layout.x+.5-w/2)*state.pitch;
      t.cy=(h/2-.5-t.y+layout.y)*state.pitch;
      const obj=state.objects[t.i];
      positionTile(obj,t.cx,t.cy,state.half,t.turn);
      obj.visible=false;obj.children[2].material=state.outline;
      const mark=document.createElement('span');
      mark.textContent=state.names[t.i]+'↑→↓←'[t.turn];
      return mark;
    }));
    step.max=items.length;
    if(animate)camera(plan);else fit();
    show(!animate||reduced.matches?items.length:1);
    if(animate&&!reduced.matches)play();
  }
  $('mixTop').onclick=()=>camera(!plan);
  $('mixGuide').onclick=()=>{guide(tags.hidden);if(!plan)camera(true);else draw()};
  $('mixAgain').onclick=next;
  $('mixClose').onclick=()=>dialog.close();
  $('mixPlay').onclick=()=>frame?pause():play();
  $('mixEnd').onclick=()=>show(layout.items.length);
  step.oninput=()=>{pause();show(+step.value)};
  const resize=new ResizeObserver(()=>{if(state)fit()});
  dialog.onclose=()=>{
    pause();resize.disconnect();clearExtras();editing=false;cells.replaceChildren();
    const {canvas,stage,restore}=state;
    state=layout=null;
    tags.replaceChildren();stage.append(canvas);
    finish(restore);
  };
  return {
    get active(){return !!state},
    chart(){
      pause();
      const {x,y,w:nx,h:ny}=layout,tiles=Array(nx*ny);
      for(const p of layout.items){
        tiles[(p.y-y)*nx+p.x-x]={...state.objects[p.i].userData,turn:p.turn,ref:state.names[p.i]};
      }
      return {nx,ny,tiles};
    },
    get layout(){return editing&&layout?{w:layout.w+2,h:layout.h+2}:layout},
    view,labels,
    open(options){
      if(state)return;
      state=options;number=0;plan=state.restore.top;
      state.original=state.objects.length;state.tiles=[...state.board.tiles];seed=Math.floor(Math.random()*8192);
      edit(false);
      state.types=connectors(state.objects.map(o=>o.userData.rim));
      guide(false);
      view.append(state.canvas);
      dialog.showModal();resize.observe(view);
      next();
      if(!layout){
        // Respecta el muntatge anterior fins i tot en un conjunt rígid.
        dialog.close();
        return false;
      }
      return true;
    }
  };
}
