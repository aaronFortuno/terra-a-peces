import {track} from './analytics.js';

const steps=[
  ['examples','Tria un paisatge','Obre un exemple de la barra superior o crea el teu amb «Nou tauler».'],
  ['scene','Explora el tauler','Toca una peça per veure’n les variants. Arrossega per girar el tauler o amplia’l amb la roda o amb dos dits.'],
  ['paint','Pinta el relleu','Obre el pinzell. Tria una forma de relleu i pinta una o més peces al visor o al mapa.','boardPanel'],
  ['toolbox','Connecta les peces','Amb «Vies», uneix dues peces de terra. O traça un riu des de la muntanya fins al mar.','boardPanel'],
  ['dimensionsGuide','Canvia la mida i l’escala','Canvia el costat de la peça i prova una altra escala. Compara com varia el detall del paisatge.','sizePanel'],
  ['filamentCount','Prepara els colors','Prova de reduir els filaments del 3MF i mira quins colors canvien al visor. Pots tornar a conservar-los tots.','materialsPanel'],
  ['scope','Tria què imprimir','Alterna entre «Peça o bloc» i «Tot el tauler» per comparar els formats disponibles.','printPanel'],
  ['save','Guarda la feina','Prem «Desa» per descarregar el tauler en JSON. Amb «Obre» el podràs reprendre més endavant.']
];
const key='terra.visita.v1';

export function setupTour($,sidePanel,mode,finishTool){
  const welcome=$('tourWelcome'),bar=$('tour'),next=$('tourNext'),back=$('tourBack'),ring=$('tourRing');
  const done=new Set();
  let current,frame,blocked=false;
  const target=()=>{
    if(blocked)return $('riverDraft');
    if(current==='paint'&&mode()==='paint')return $('paintBar');
    if(current==='toolbox'){
      if(mode()==='river')return $('riverDraft');
      if(mode()==='road')return $('roadBar');
    }
    return $(current);
  };
  // El marc no captura el punter. Limitem el ressaltat a la part visible
  // del control quan l'usuari desplaça el contingut del panell.
  function position(){
    if(!current)return;
    const el=target(),box=el.getBoundingClientRect();
    let {left,right,top,bottom}=box;
    for(const parent of [el.closest('.panel-content'),el.closest('aside')]){
      if(!parent)continue;
      const rect=parent.getBoundingClientRect();
      top=Math.max(top,rect.top);bottom=Math.min(bottom,rect.bottom);
    }
    ring.hidden=bottom<=top||right<=left;
    if(ring.hidden)return;
    const gap=current==='scene'?-3:5;
    left=Math.max(3,left-gap);top=Math.max(3,top-gap);
    right=Math.min(innerWidth-3,right+gap);bottom=Math.min(bar.getBoundingClientRect().top-3,bottom+gap);
    Object.assign(ring.style,{left:left+'px',top:top+'px',width:right-left+'px',height:bottom-top+'px'});
  }
  function queue(){
    if(!current)return;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(position);
  }
  const sizing=new ResizeObserver(queue);
  function guide(){
    if(!current)return;
    if(mode()!=='river')blocked=false;
    const i=steps.findIndex(([id])=>id===current),last=i===steps.length-1;
    const complete=done.has(current)&&!blocked,tool=mode();
    let text=steps[i][2];
    if(blocked)text='Acaba el riu o prem «Cancel·la» abans de canviar de pas. Pots sortir de la guia i continuar el traç.';
    else if(current==='paint'&&tool==='paint')text=complete?
      'Has pintat el relleu. Continua pintant o prem «Desfés» per recuperar tota la passada.':
      'Tria un pinzell, com ara «Dunes», i arrossega sobre el tauler. Les peces vermelles es conserven.';
    else if(current==='toolbox'&&tool==='river')text='Traça el riu fins al mar, un afluent fins a un riu o acaba el curs en una vora del tauler.';
    else if(current==='toolbox'&&tool==='road')text='Arrossega entre dues peces de terra veïnes. Afegeix més trams o prem «Fet» per tancar l’eina.';
    else if(current==='dimensionsGuide'){
      if(complete)text='Cada peça fa '+$('sideLength').selectedOptions[0].text+' de costat i el tauler representa '+$('dimensionsGuide').dataset.area+'. Pots tornar als valors inicials.';
      else if(done.has('scale'))text='Ara canvia el costat de la tessel·la. Mira com varien els centímetres del tauler sota el visor.';
      else if(done.has('sideLength'))text='Ara tria una altra escala. Observa com canvien els rius, els boscos i els nuclis de població.';
    }else if(current==='save'&&complete)text='Has iniciat la descàrrega. Per repetir el recorregut, prem «Guia» al peu del taller.';
    bar.classList.toggle('done',complete);
    $('tourStep').textContent=(complete?'✓ ':'')+'Pas '+(i+1)+' de '+steps.length;
    $('tourTitle').textContent=steps[i][1];
    $('tourBody').textContent=text;
    back.hidden=!i;
    next.textContent=blocked?'Mostra el riu':last?'Acaba':complete?'Següent':'Salta el pas';
    sizing.disconnect();sizing.observe(target());sizing.observe(bar);
    queue();
  }
  function reveal(){
    const panel=blocked?'boardPanel':steps.find(([id])=>id===current)[3];
    if(panel){
      sidePanel($(panel).closest('aside').id==='printSide'?'print':'edit');
      $(panel).open=true;
      target().scrollIntoView({block:'center',behavior:'instant'});
    }
    guide();
  }
  function close(){
    current=null;bar.hidden=true;
    cancelAnimationFrame(frame);sizing.disconnect();
    $('tourOpen').focus({preventScroll:true});
  }
  function move(delta){
    const i=steps.findIndex(([id])=>id===current);
    if(i+delta===steps.length){track('visita_guiada','final');close();return}
    if(i+delta<0)return;
    if(!finishTool()){blocked=true;reveal();return}
    let j=i+delta;
    // Els taulers antics poden no tenir eines de terreny o d'impressió.
    while(steps[j][3]&&$(steps[j][0]).closest('[hidden]'))j+=delta;
    current=steps[j][0];reveal();
    if(back.hidden)next.focus({preventScroll:true});
  }
  function start(){
    done.clear();blocked=false;
    const tool=mode();
    current=tool==='paint'?'paint':tool==='road'||tool==='river'?'toolbox':'examples';
    bar.hidden=false;reveal();next.focus({preventScroll:true});
    track('visita_guiada','inici');
  }
  function did(id){
    if(!current)return;
    if(id==='examples'&&current!=='examples'){
      done.clear();
      current='examples';
    }
    if(current==='dimensionsGuide'&&(id==='scale'||id==='sideLength')){
      done.add(id);
      if(done.has('scale')&&(done.has('sideLength')||$('boardSize').hidden))done.add(current);
    }else if(id===current)done.add(id);
    else return;
    guide();
  }
  for(const id of ['filamentCount','printerSetting','printerCapacity'])
    $(id).addEventListener('change',()=>did('filamentCount'));
  $('examples').addEventListener('click',e=>{
    if(current==='examples'&&e.target.closest('button'))did('examples');
  });
  for(const id of ['scopeOne','scopeAll'])$(id).addEventListener('click',()=>did('scope'));
  $('save').addEventListener('click',()=>did('save'));
  for(const id of ['top','angle','spread'])$(id).addEventListener('click',()=>did('scene'));
  // Les eines substitueixen els botons per la paleta o pels controls de traç.
  const tools=new MutationObserver(changes=>{
    if(!current)return;
    if((current==='paint'||current==='toolbox'||blocked)&&changes.some(c=>c.attributeName==='hidden'))guide();
    else queue();
  });
  for(const id of ['paintBar','roadBar','riverDraft'])tools.observe($(id),{attributes:true,attributeFilter:['hidden','style']});
  $('tourOpen').onclick=start;
  $('tourStart').onclick=()=>{welcome.close();start()};
  $('tourLater').onclick=()=>welcome.close();
  next.onclick=()=>move(1);back.onclick=()=>move(-1);
  $('tourClose').onclick=close;
  $('tourTitle').onclick=()=>{
    reveal();
    const el=target();
    const control=el.matches('button,select')?el:el.querySelector('button:not(:disabled),select:not(:disabled)');
    control?.focus({preventScroll:true});
  };
  window.addEventListener('resize',queue);
  document.addEventListener('scroll',queue,true);
  document.addEventListener('keydown',e=>{
    if(!current||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close()}
    else if(bar.contains(e.target)){
      if(e.key==='ArrowRight')next.click();
      if(e.key==='ArrowLeft'&&!back.hidden)back.click();
    }
  },true);
  try{
    if(!localStorage.getItem(key)){
      localStorage.setItem(key,'1');
      if($('loading').open)$('loading').addEventListener('close',()=>welcome.showModal(),{once:true});
      else welcome.showModal();
    }
  }catch{/* La guia continua disponible sense emmagatzematge persistent. */}
  return did;
}
