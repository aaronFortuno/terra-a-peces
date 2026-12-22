import {bambuLot,lotPlan} from './bambu.js';
import {settings,categories} from './filaments.js';
import {spoolLabel} from './matte.js';
import {perPlate,sideOf} from './sizes.js';
import {guidance,layerSummary,incompatible,instructions,windowText,inkLabel} from './print-height.js';

const $=id=>document.getElementById(id);
const coord=t=>String.fromCharCode(65+t.c)+(t.r+1);

function timeline(report,colors){
  const end=Math.max(1,...report.windows.map(w=>w.at(-1)?.[1]??0));
  const chart=$('lotTimeline');
  chart.replaceChildren();
  for(const [k,ranges] of report.windows.entries()){
    if(!ranges.length)continue;
    const label=document.createElement('span'),row=document.createElement('div'),text=document.createElement('span');
    label.textContent='F'+(k+1);
    text.textContent=ranges.map(([a,b])=>a===b?a:a+'–'+b).join(', ');
    for(const [a,b] of ranges){
      const bar=document.createElement('i');
      Object.assign(bar.style,{left:100*(a-1)/end+'%',width:100*(b-a+1)/end+'%',background:colors[k]});
      row.append(bar);
    }
    chart.append(label,row,text);
  }
}

// Mostreig zenital de la malla que ja hi ha al visor. La placa fa servir
// la paleta comuna del lot, encara que el mapa conservi els colors d'origen.
export function thumbnail(mesh,profile){
  const {positions,nx:n,mapTypes,water}=mesh;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(n,n);
  const colors=profile.assignments.map(i=>parseInt(profile.colors[i].slice(1),16));
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=y*(n+1)+x,p=4*(y*n+x),z=3*k+2;
    const type=mapTypes?.[k]??(water[k]?1:0);
    const shade=Math.max(.6,Math.min(1.3,1+.24*(positions[z+3]+positions[z+3*(n+1)]-2*positions[z])));
    const rgb=colors[type];
    image.data[p]=(rgb>>16)*shade;
    image.data[p+1]=(rgb>>8&255)*shade;
    image.data[p+2]=(rgb&255)*shade;
    image.data[p+3]=255;
  }
  ctx.putImageData(image,0,0);
  return canvas;
}

export function bindLot(current,save,showCost){
  const dialog=$('lotDialog'),grid=$('lotGrid'),plate=$('lotPlate'),filter=$('lotFilter');
  const download=$('lotDownload'),limit=$('lotLimit'),selected=new Set();
  let context,busy=false;
  const same=new Option('Sense colors nous','same');
  filter.add(same);
  filter.add(new Option('Compatibles per capa','layers'));
  for(const [k,label] of categories.entries())filter.add(new Option(k===0?'Terra o sorra':label,k));

  function reset(){
    selected.clear();filter.value='';limit.checked=false;
    $('openLot').querySelector('span').textContent='Lot a mida · 3MF';
  }
  function cell(i,profile,remove=false){
    const {board,meshes}=context,name=coord(board.tiles[i]);
    const button=document.createElement('button'),label=document.createElement('span');
    label.className='lotLabel';label.textContent=name;
    button.append(thumbnail(meshes[i],profile),label);
    button.setAttribute('aria-label',remove?'Treu '+name+' del lot':name);
    button.title=remove?'Treu '+name+' del lot':name+' · '+categories.filter((_,k)=>meshes[i].samples.count[k]).join(', ');
    button.onclick=()=>{
      if(busy||button.getAttribute('aria-disabled')==='true')return;
      if(!selected.delete(i))selected.add(i);
      render();
      if(remove)grid.children[i].focus({preventScroll:true});
    };
    return button;
  }
  function render(){
    const {board,capacity,samples}=context,n=selected.size,max=perPlate(board)**2;
    const spec=context.spec(),source=settings(board);
    const plan=n?lotPlan(board,selected,capacity,limit.checked,samples,spec):null;
    const profile=plan?.profile,colors=profile?.colors??[];
    same.disabled=!n||!source.auto;
    if(same.disabled&&filter.value==='same')filter.value='';
    const palette=new Set(colors.map(c=>c.toUpperCase()));
    $('lotError').hidden=true;
    $('lotCount').textContent=n+' de '+max+' peces';
    $('lotCost').disabled=!n;
    $('openLot').querySelector('span').textContent='Lot a mida · '+(n?n+(n===1?' peça':' peces'):'3MF');
    $('lotClear').disabled=!n;
    download.disabled=!n;
    let matches=0;
    for(const [i,button] of Array.from(grid.children).entries()){
      const on=selected.has(i);
      const match=filter.value==='layers'
        ?on||n<max&&!incompatible(lotPlan(board,[...selected,i],capacity,false,samples,spec).report)
        :filter.value==='same'
        ?samples[i].count.every((v,k)=>!v||palette.has(source.colors[source.assignments[k]].toUpperCase()))
        :filter.value===''||samples[i].count[+filter.value]>0;
      if(match&&!on)matches++;
      button.setAttribute('aria-pressed',String(on));
      button.setAttribute('aria-disabled',String(!on&&(!match||n===max)));
    }
    $('lotTip').textContent=n===max?'Placa plena. Treu una peça per afegir-ne una altra.':
      filter.value!==''?(matches===1?'1 peça disponible':matches+' peces disponibles')+' amb aquest filtre.':
      'Toca les peces per afegir-les o treure-les.';
    plate.replaceChildren();
    if(plan)for(const {i,x,y} of plan.items){
      const button=cell(i,profile,true);
      const pct=v=>100*v/plan.bed+'%';
      Object.assign(button.style,{width:pct(plan.side),left:pct(x),bottom:pct(y)});
      plate.append(button);
    }
    const summary=document.createElement('b');
    summary.textContent=n?colors.length+(colors.length===1?' filament':' filaments'):'Sense peces';
    $('lotColors').replaceChildren(summary,...colors.map((color,i)=>{
      const dot=document.createElement('i');dot.style.background=color;dot.textContent='F'+(i+1);
      const rgb=parseInt(color.slice(1),16);
      dot.style.color=(rgb>>16)*.299+(rgb>>8&255)*.587+(rgb&255)*.114>145?'#132c26':'white';
      dot.title='F'+(i+1)+' · '+spoolLabel(color)+' · '+categories.filter((_,k)=>plan.count[k]&&profile.assignments[k]===i).join(', ');
      dot.setAttribute('role','img');dot.setAttribute('aria-label',dot.title);
      return dot;
    }));
    const note=$('lotNote');
    const tight=colors.length>1&&plan.items.some(t=>t.y+plan.side>215);
    const report=plan?.report;
    $('lotLayers').hidden=!report;
    $('lotHeightLabel').textContent='Estimació · '+spec.height.toLocaleString('ca')+' mm · 1a de '+spec.first.toLocaleString('ca')+' mm';
    if(report){
      $('lotLayers').className=incompatible(report)?'problem':report.status;
      $('lotPeak').textContent=layerSummary(report);
      $('lotSteps').querySelector('summary').textContent=report.status==='swap'?'Canvis de bobina i capes':'Capes per filament';
      const guide=[instructions(report),report.status==='swap'?'R = ranura · F = filament del 3MF. Programa les pauses al laminador.':'',
        inkLabel(report),'Base · F'+(profile.base+1)+' · Capes per filament'].filter(Boolean).join('\n');
      $('lotGuide').textContent=guide;
      timeline(report,colors);
      $('lotGuideSave').onclick=()=>{
        const legend=colors.map((c,i)=>'F'+(i+1)+' · '+spoolLabel(c)+' · '+categories.filter((_,k)=>plan.count[k]&&profile.assignments[k]===i).join(', '));
        const text=[plan.items.map(t=>t.name).join(', '),legend.join('\n'),guidance(report),'Base · F'+(profile.base+1)+'\nCapes per filament\n'+windowText(report)].join('\n\n');
        save(text,context.name+'-lot-capes.txt');
      };
    }
    note.classList.toggle('warning',tight);
    note.textContent=report?.status==='swap'?'Comprova el laminat abans de programar les pauses.':
      report&&incompatible(report)?'Treu alguna peça o redueix els colors.':
      !source.auto?'Es mantenen els filaments manuals i el seu ordre.':
      plan?.merged.length?'Colors agrupats · '+plan.merged.map(k=>categories[k]+' → F'+(profile.assignments[k]+1)).join(', ')+'.':
      n?'Cada peça es podrà moure per separat al laminador.':'Les peces poden ser de qualsevol zona del tauler.';
    if(tight)note.textContent+=' Revisa l’espai de la torre de purga al laminador.';
  }
  $('openLot').onclick=()=>{
    const state=current();
    if(!state)return;
    const {board,capacity,meshes}=state,profile=settings(board);
    context={...state,samples:meshes.map(m=>m.samples)};
    if(!selected.size)limit.checked=!state.swaps||!(profile.preserve??board.version>=32);
    $('lotLimitRow').hidden=!profile.auto||capacity>=profile.colors.length;
    $('lotLimitText').textContent='Limita a '+capacity+(capacity===1?' filament':' filaments');
    $('lotBottomInfo').textContent='1 placa · Peces de '+sideOf(board)+' mm';
    grid.style.setProperty('--nx',board.nx);
    grid.style.setProperty('--ratio',board.nx/board.ny);
    grid.replaceChildren(...board.tiles.map((_,i)=>cell(i,profile)));
    render();dialog.showModal();
    dialog.querySelector('.info-body').scrollTop=0;
  };
  filter.onchange=()=>{
    if(filter.value==='layers')limit.checked=false;
    render();
  };
  limit.onchange=()=>{
    if(limit.checked&&filter.value==='layers')filter.value='';
    render();
  };
  for(const key of ['lotHeight','lotFirst'])$(key).addEventListener('change',()=>{if(context)render()});
  $('lotClear').onclick=()=>{selected.clear();render()};
  $('lotCost').onclick=()=>showCost(sideOf(context.board),[{
    name:'Lot a mida',pieces:[...selected].map(i=>context.meshes[i].measure)
  }]);
  $('lotClose').onclick=()=>dialog.close();
  dialog.oncancel=e=>{if(busy)e.preventDefault()};
  dialog.onclose=()=>{grid.replaceChildren();plate.replaceChildren();$('lotGuideSave').onclick=null;context=null};
  download.onclick=async()=>{
    if(busy||!selected.size)return;
    const {board,capacity,samples,name}=context;
    const ids=[...selected],reduce=limit.checked;
    const spec=context.spec(),{report,items}=lotPlan(board,ids,capacity,reduce,samples,spec);
    if(report.status!=='auto'&&!confirm(guidance(report)+'\nVols continuar?'))return;
    const label=download.textContent;
    busy=download.disabled=$('lotClose').disabled=true;
    dialog.querySelector('.info-body').inert=true;
    try{
      const file=await bambuLot(board,ids,capacity,reduce,samples,(_p,_n,i,total)=>{
        download.textContent='Preparant '+i+' de '+total+'…';
        return new Promise(r=>setTimeout(r,20));
      },spec);
      save(file,name+'-lot-'+items.map(item=>item.name).join('-')+'.3mf');
    }catch(error){
      $('lotError').textContent='No s’ha pogut preparar el lot. Prova amb menys peces.';
      $('lotError').hidden=false;console.error(error);
    }finally{
      busy=download.disabled=$('lotClose').disabled=false;
      dialog.querySelector('.info-body').inert=false;
      download.textContent=label;
    }
  };
  return reset;
}
