import {track} from './analytics.js';

const steps=[
  ['random','Comença amb un paisatge','Explora els exemples de la barra superior o crea un tauler nou. Amb Sorpresa pots triar les dimensions i la densitat de rius, poblacions i vies.'],
  ['scene','Explora el tauler','Arrossega per girar, amplia amb la roda o amb dos dits i toca una peça per provar-ne variants. Apropa’t a una vora per afegir o treure una franja.'],
  ['paint','Pinta el relleu','Tria el pinzell i arrossega sobre la maqueta o el mapa. Prova de crear un desert amb dunes. Les peces vermelles es conserven i Desfés anul·la tot el traç.','boardPanel'],
  ['toolbox','Connecta les peces','Amb Nou riu, traça un curs cap al mar o una vora. Uneix un afluent a un riu i fes servir Vies per dibuixar carreteres.','boardPanel'],
  ['tileControl','Decideix què hi cap','Ajusta el costat de les peces i l’escala del paisatge. A Detalls automàtics pots afegir roques si queden filaments lliures.','sizePanel'],
  ['filamentCount','Prepara els colors','Indica quants colors pot imprimir la màquina. Pots conservar tots els tons o reduir la paleta per adaptar cada peça als filaments disponibles.','materialsPanel'],
  ['scope','Tria què imprimir','Descarrega una sola peça per provar-ne l’encaix o prepara tot el tauler per lots. El format 3MF conserva els materials.','printPanel'],
  ['save','Guarda la feina','Desa el tauler en un fitxer JSON. Amb Obre el podràs reprendre o compartir amb la classe. Trobaràs aquesta guia al peu del taller.']
];
const key='terra.visita.v1';
export function setupTour($,sidePanel,editing){
  const dialog=$('tour'),next=$('tourNext'),back=$('tourBack'),ring=$('tourRing');
  let index,focus,restore,route,frame;
  const close=()=>{
    cancelAnimationFrame(frame);
    dialog.close();
    restore();
    focus?.focus({preventScroll:true});
  };
  function position(){
    if(!dialog.open)return;
    const pad=12,w=innerWidth,h=innerHeight;
    const card=$('tourCard'),cw=card.offsetWidth,ch=card.offsetHeight;
    let left=(w-cw)/2,top=(h-ch)/2;
    const rect=index>=0&&$(route[index][0]).getBoundingClientRect();
    ring.hidden=!rect||!rect.width;
    if(!ring.hidden){
      let {x,y,width,height}=rect;
      if(route[index][0]==='scene'){
        // Deixem visible la part central del visor també en vertical.
        width=Math.min(width*.76,w*.7);height=Math.min(height*.8,h*.5);
        x+=(rect.width-width)/2;y+=(rect.height-height)/2;
        if(w>=900){
          const right=Math.min(x+width,w-cw-40);
          if(x<cw+40&&right>x+220)width=right-x;
          else if(x<cw+40){x=cw+40;width=Math.min(width,w-x-15)}
        }else if(y+height+ch+40>h&&y<ch+40){
          y=Math.max(16,Math.min(y,h-ch-40-height));
          height=Math.min(height,h-y-ch-40);
        }
      }
      const gap=24;
      if(y+height+gap+ch+pad<h)top=y+height+gap;
      else if(y>ch+pad+gap)top=y-ch-gap;
      else if(x>cw+gap+pad)left=x-cw-gap;
      else if(x+width+gap+cw+pad<w)left=x+width+gap;
      else top=y+height/2>h/2?pad:h-ch-pad;
      Object.assign(ring.style,{left:x-6+'px',top:y-6+'px',width:width+12+'px',height:height+12+'px'});
    }
    dialog.classList.toggle('intro',ring.hidden);
    Object.assign(card.style,{left:left+'px',top:top+'px'});
  }
  function show(i){
    index=i;
    const [target,title,body,panel]=route[i]??[null,'Et donem la benvinguda a Terra a peces','Inventa un paisatge, modifica’n el relleu i prepara les peces per imprimir-les en 3D. Vols descobrir les eines amb una visita curta?'];
    if(panel){
      sidePanel($(panel).closest('aside').id==='printSide'?'print':'edit');
      $(panel).open=true;
    }
    $('tourStep').textContent=i<0?'Guia del taller':`Pas ${i+1} de ${route.length}`;
    $('tourTitle').textContent=title;
    $('tourBody').textContent=body;
    back.hidden=i===0;back.textContent=i<0?'Ara no':'Enrere';
    next.textContent=i<0?'Inicia la visita':i===route.length-1?'Acaba':'Següent';
    if(!dialog.open)dialog.showModal();
    if(i===0)track('visita_guiada','inici');
    if(back.hidden||i<=0)next.focus({preventScroll:true});
    cancelAnimationFrame(frame);
    const place=()=>{
      if(panel)$(target).scrollIntoView({block:'center',behavior:'instant'});
      position();
    };
    place();
    frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(place)});
  }
  function open(welcome){
    if(dialog.open)return;
    focus=document.activeElement;
    const side=$('dock').dataset.side;
    const panels=[...document.querySelectorAll('aside>.panel')],active=panels.filter(p=>p.open);
    const scroll=[...document.querySelectorAll('aside,.panel-content')].map(el=>[el,el.scrollTop]);
    restore=()=>{
      for(const panel of panels)panel.open=active.includes(panel);
      sidePanel(side||'edit');
      requestAnimationFrame(()=>{for(const [el,y] of scroll)el.scrollTop=y});
    };
    // No tanquem una edició que s'estigui fent en reprendre la guia.
    route=steps.filter(([target,,,panel])=>!panel||(!editing()||!['boardPanel','sizePanel'].includes(panel))&&!$(target).closest('[hidden]'));
    show(welcome?-1:0);
    try{localStorage.setItem(key,'1')}catch{}
  }
  next.onclick=()=>{
    if(index<route.length-1)show(index+1);
    else{track('visita_guiada','final');close()}
  };
  back.onclick=()=>index<0?close():show(index-1);
  $('tourClose').onclick=close;
  dialog.oncancel=e=>{e.preventDefault();close()};
  dialog.onkeydown=e=>{
    if(e.key==='ArrowRight')next.click();
    if(e.key==='ArrowLeft'&&index>0)back.click();
  };
  window.addEventListener('resize',position);
  $('tourOpen').onclick=()=>open(false);
  try{if(localStorage.getItem(key))return}catch{return}
  if($('loading').open)$('loading').addEventListener('close',()=>open(true),{once:true});
  else open(true);
}
