import {thumbnail} from './lot-ui.js';
import {spoolLabel} from './matte.js';
import {bambuPlate,localPlate} from './bambu.js';
import {incompatible,instructions,layerSummary,inkLabel} from './print-height.js';
import {sideOf} from './sizes.js';

const $=id=>document.getElementById(id);
const label=(n,s,p)=>n+' '+(n===1?s:p);
const kind=r=>incompatible(r)?'review':r.status;
const state={auto:'Automàtica',swap:'Amb pauses',review:'Per revisar'};
const symbol={auto:'',swap:'Ⅱ ',review:'! '};

export function describePlan(plan){
  const plates=plan.lots.flatMap(l=>l.reports);
  const review=plates.filter(incompatible).length,changes=plates.reduce((n,r)=>n+r.changes.length,0);
  return [label(plates.length,'placa','plaques'),label(changes,'canvi manual','canvis manuals'),
    review?review+' per revisar':'Sense conflictes previstos'].join(' · ');
}

export function bindPlates({read,save,refresh,download,guide}){
  const dialog=$('platesDialog'),fix=$('fixColors'),choices=$('plateChoices');
  let session,selected,busy=false;
  function show(entry){
    selected=entry;
    const {board,meshes}=session;
    const {lot,p,report,number,file}=entry;
    const blocks=localPlate(lot,p),size=sideOf(board);
    for(const button of choices.children)button.setAttribute('aria-pressed',String(button===entry.button));
    const bed=$('plannedBed');
    bed.replaceChildren();
    bed.setAttribute('aria-label','Placa '+number+' · '+blocks.map(t=>t.name).join(', '));
    const pct=v=>100*v/256+'%';
    for(const t of blocks){
      const cell=document.createElement('div'),id=document.createElement('span');
      Object.assign(cell.style,{width:pct(size),left:pct(t.x),bottom:pct(t.y)});
      id.textContent=t.name;
      cell.append(thumbnail(meshes[t.area.r*board.nx+t.area.c],{colors:lot.colors,assignments:t.local}),id);
      bed.append(cell);
    }
    $('plateTitle').textContent='Placa '+number+' · '+label(blocks.length,'peça','peces')+' · '+state[kind(report)];
    $('plateLegend').replaceChildren(...lot.colors.map((c,i)=>{
      const s=document.createElement('span'),dot=document.createElement('i');
      dot.style.background=c;s.append(dot,'F'+(i+1));s.title=spoolLabel(c)+' · '+lot.names[i];return s;
    }));
    $('plateGuide').textContent=[layerSummary(report),inkLabel(report),instructions(report)].filter(Boolean).join('\n');
    $('plateGuide').className=kind(report);
    const changed=blocks.filter(t=>t.merged.length).map(t=>t.name);
    $('plateBase').textContent='Lot '+file+' · Placa '+(p+1)+' del 3MF · Base F'+(blocks[0].localBase+1)+
      (changed.length?' · Colors reduïts a '+changed.join(', '):'');
    $('onePlate').textContent='Descarrega la placa '+number+' · 3MF';
  }
  function render(){
    session=read();
    const {plan,capacity,layers}=session;
    const changed=plan.tileColors.filter(t=>t.merged.length).length;
    const n=changed||plan.conflicts.length;
    $('plateSummary').textContent=plan.tileColors.filter(Boolean).length+' peces · '+describePlan(plan);
    $('plateWarning').hidden=!n;
    $('fixLabel').textContent=n===1?'Redueix els colors només de la peça amb conflicte':'Redueix els colors només de les '+n+' peces amb conflictes';
    $('fixHint').textContent=changed?'Repartiment recalculat. Les peces ajustades poden canviar de color a les vores.':
      'Ara es conserven els colors. Les peces que superen la capacitat van a part.';
    $('plateError').hidden=true;
    choices.replaceChildren();
    let number=0,first;
    plan.lots.forEach((lot,i)=>lot.reports.forEach((report,p)=>{
      const button=document.createElement('button'),entry={lot,p,report,button,number:++number,file:i+1};
      first??=entry;
      button.className=kind(report);button.textContent=symbol[kind(report)]+number;
      button.title='Placa '+number+' · '+state[kind(report)]+' · '+lot.plates[p].map(t=>t.name).join(', ');
      button.setAttribute('aria-label',button.title);
      button.onclick=()=>show(entry);
      choices.append(button);
    }));
    $('plateEstimate').textContent='Estimació amb '+capacity+' ranures i capes de '+layers.height.toLocaleString('ca')+
      ' mm (primera de '+layers.first.toLocaleString('ca')+' mm). R = ranura, F = filament. Revisa la torre de purga i programa les pauses al laminador.';
    $('allPlates').textContent=plan.lots.length>1?'Descarrega-ho tot · ZIP':'Descarrega-ho tot · 3MF';
    show(first);
  }
  function lock(value){
    busy=value;
    dialog.querySelector('.info-body').inert=value;
    for(const key of ['platesClose','allPlates','platesGuide'])$(key).disabled=value;
  }
  $('onePlate').onclick=async()=>{
    const {report,lot,p,number}=selected;
    if(incompatible(report)&&!confirm(layerSummary(report)+' Vols exportar igualment aquesta placa?'))return;
    if(report.status==='swap'&&!confirm('Caldrà programar les pauses a mà al laminador. Vols continuar?'))return;
    const button=$('onePlate'),text=button.textContent;
    lock(true);
    try{
      const blob=await bambuPlate(session.board,lot,p,(_p,_n,i,n)=>{
        button.textContent='Preparant '+i+' de '+n+'…';return new Promise(done=>setTimeout(done,15));
      });
      save(blob,session.name+'-placa-'+number+'.3mf');
    }catch(error){fail(error)}
    finally{button.textContent=text;lock(false)}
  };
  function fail(error){
    console.error(error);
    $('plateError').textContent='No s’ha pogut preparar la descàrrega. Prova amb una sola placa.';
    $('plateError').hidden=false;
  }
  $('allPlates').onclick=async()=>{
    const button=$('allPlates'),text=button.textContent;
    lock(true);
    try{if(await download(button))dialog.close()}
    catch(error){fail(error)}
    finally{button.textContent=text;lock(false)}
  };
  $('platesGuide').onclick=guide;
  $('platesClose').onclick=()=>dialog.close();
  dialog.oncancel=e=>{if(busy)e.preventDefault()};
  dialog.onclose=()=>{session=selected=null;choices.replaceChildren();$('plannedBed').replaceChildren()};
  fix.onchange=()=>{refresh();render()};
  return ()=>{render();dialog.showModal();dialog.querySelector('.info-body').scrollTop=0};
}
