import {connectors,shuffle} from './shuffle.js';

const $=id=>document.getElementById(id);
// La geometria té l'origen al cantó sud-oest. Conserva el centre en girar.
export function positionTile(obj,x,y,half,turn){
  obj.rotation.z=-turn*Math.PI/2;
  obj.position.set(x+(turn<2?-half:half),y+(turn===0||turn===3?-half:half),0);
}

export function shuffleViewer({pose,draw,fit,project,finish}){
  const dialog=$('mixDialog'),view=$('mixView'),tags=$('mixTags'),step=$('mixStep');
  let state,layout,frame=0,number=0,plan=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function labels(){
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
      obj.children[2].visible=!done&&k===n-1;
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
    layout=result;
    const {w,h,items,joins}=layout;
    $('mixTitle').textContent='Barreja '+(++number);
    $('mixInfo').textContent=items.length+' peces · '+joins+' unions · '+w+' × '+h+' posicions';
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
    camera(plan);
    show(reduced.matches?items.length:1);
    if(!reduced.matches)play();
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
    pause();resize.disconnect();
    const {canvas,stage,restore}=state;
    state=layout=null;
    tags.replaceChildren();stage.append(canvas);
    finish(restore);
  };
  return {
    get active(){return !!state},
    get layout(){return layout},
    view,labels,
    open(options){
      if(state)return;
      state=options;number=0;plan=state.restore.top;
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
