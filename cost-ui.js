import {estimate,trayModules} from './print-cost.js';

const $=id=>document.getElementById(id);
const money=new Intl.NumberFormat('ca',{style:'currency',currency:'EUR'});
const fmt=new Intl.NumberFormat('ca',{maximumFractionDigits:1});
const weight=g=>fmt.format(g)+' g';
const key='terra-a-peces.cost.v1';

export function bindCost(){
  const dialog=$('costDialog'),picker=$('costScope'),trays=$('costTrays');
  const fields=['price','purge','infill','shell','density'].map(k=>[k,$('cost_'+k)]);
  let side,choices,modules;
  try{
    const options=JSON.parse(localStorage.getItem(key));
    if(options){
      for(const [k,input] of fields){
        if(!Number.isFinite(options[k]))continue;
        input.value=options[k];
        if(!input.validity.valid)input.value=input.defaultValue;
      }
      trays.checked=options.trays===true;
    }
  }catch{/* Es pot estimar sense accés a l’emmagatzematge local. */}

  function calculate(){
    const scope=choices[picker.selectedIndex],{pieces,nx,ny}=scope,n=pieces.length;
    $('costCount').textContent=n+(n===1?' peça':' peces')+' · '+side+' mm';
    $('costHint').textContent=[
      scope.coarse?'Estimació sobre el relleu simplificat de la vista general.':'Estimació a partir del volum i la superfície del model.',
      scope.block?'Els blocs es compten com a peces individuals.':'',
      scope.excluded?'S’han descomptat les peces excloses del lot.':'',
      'No inclou connectors, suports, energia ni temps. Confirma el consum al laminador.'
    ].filter(Boolean).join(' ');
    $('costTrayRow').hidden=$('costTrayInfo').hidden=!trays.checked;
    const invalid=fields.find(([,input])=>!input.validity.valid);
    $('costTable').hidden=!!invalid||!n;
    if(invalid||!n){
      $('costWeight').textContent='';$('costPrice').textContent='—';
      modules=null;$('costTrayInfo').textContent='';
      $('costPer').textContent=invalid?'Revisa el camp «'+invalid[1].labels[0].textContent+'». Valor entre '+invalid[1].min+' i '+invalid[1].max+'.':
        'Has exclòs totes les peces. Inclou-ne alguna al lot o tria una peça.';
      return;
    }
    const options=Object.fromEntries(fields.map(([k,input])=>[k,input.valueAsNumber]));
    try{localStorage.setItem(key,JSON.stringify({...options,trays:trays.checked}))}catch{}
    if(trays.checked&&!modules){
      const cols=+$('trayColumns').value,rows=+$('trayRows').value;
      const gap=+$('trayGap').value,divider=+$('trayDivider').value;
      // En un lot lliure les peces no tenen una disposició obligatòria.
      // Omplim safates senceres i ajustem l’última al rectangle necessari.
      const fit=(x,y)=>trayModules(x,y,{side,cols,rows,gap,divider});
      if(nx)modules=fit(nx,ny);
      else{
        const rest=n%(cols*rows);
        modules=fit(cols,Math.floor(n/(cols*rows))*rows);
        if(rest)modules.push(...fit(Math.min(rest,cols),Math.ceil(rest/cols)));
      }
      const count=modules.reduce((sum,m)=>sum+m.count,0);
      $('costTrayLabel').textContent=count+(count===1?' safata':' safates');
      $('costTrayInfo').textContent=(scope.excluded?'Per a tot el tauler. ':'')+
        modules.map(m=>m.count+' de '+m.w+' × '+m.h).join(', ')+
        '. Amb '+fmt.format(divider)+' mm de separador i '+fmt.format(gap)+' mm de joc per banda. Ajusta-ho a «Safates modulars».';
    }
    const {tiles,waste,trays:trayGrams,total,cost}=estimate(pieces,trays.checked?modules:[],options);
    for(const [label,g] of [['tile',tiles],['purge',waste],['tray',trayGrams]]){
      $(label+'Grams').textContent=weight(g);
      $(label+'Price').textContent=money.format(g*options.price/1000);
    }
    $('costPrice').textContent='≈ '+money.format(cost);
    $('costWeight').textContent=weight(total);
    $('costPer').textContent=n>1?'Mitjana de '+money.format(cost/n)+' per peça, amb els extres triats.':'Cost estimat per a aquesta peça.';
  }

  $('costClose').onclick=()=>dialog.close();
  $('costReset').onclick=()=>{
    for(const [,input] of fields)input.value=input.defaultValue;
    trays.checked=false;
    calculate();
  };
  dialog.onclose=()=>{choices=modules=null};
  picker.onchange=()=>{modules=null;calculate()};
  trays.onchange=calculate;
  for(const [,input] of fields)input.oninput=calculate;
  return (mm,scopes,index=0)=>{
    choices=scopes;side=mm;modules=null;
    picker.replaceChildren(...choices.map((s,i)=>new Option(s.name,i)));
    picker.selectedIndex=index;picker.disabled=choices.length===1;
    calculate();
    dialog.showModal();
    dialog.querySelector('.info-body').scrollTop=0;
  };
}
