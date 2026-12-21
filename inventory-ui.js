import {serialize} from './composition.js';
import {readLot as deserialize,lotText,removeFromLot} from './catalogue.js';
import {bambuLot} from './bambu.js';
import {geometry,stl} from './mesh.js';
import {scales} from './places.js';
import {alpineNames} from './glacial.js';
import {names} from './terrain.js';
import {indexTile,position,angle,directions,reuse,searchEdge,nextVariant} from './inventory.js';
import {describe,mate} from './fits.js';
import {fits} from './fits.js';
import {pieceCode,displayCode,alphabet} from './piece-code.js';
import {catalogueJSON,mergeCatalogue,locatePiece,portableCode,restorePiece,storageKey as key} from './catalogue.js';
import {settings,typesFor} from './filaments.js';

const $=id=>document.getElementById(id);
const title=b=>b.contextCode?'Peça '+b.contextCode+' · '+b.side/10+' cm':
  ({island:'Illa',basin:'Conca',random:'Aleatori'}[b.preset]+' · '+(b.omit?b.tiles.length-b.omit.length+' peces':b.nx+' × '+b.ny)+' · '+((b.side??50)/10)+' cm · '+scales[b.scale].name+' · Llavor '+b.seed);
const button=(text,handler)=>{
  const el=document.createElement('button');el.textContent=text;el.onclick=handler;return el;
};
const wait=()=>new Promise(resolve=>setTimeout(resolve,0));

function draw(tile,board){
  const g=geometry({...tile,engrave:false}),ctx=$('sample').getContext('2d');
  const {colors,assignments}=settings(board),types=typesFor(g);
  const stride=g.nx+1;
  ctx.canvas.width=ctx.canvas.height=2*stride;
  for(let k=0;k<stride*stride;k++){
    const z=g.positions[3*k+2],x=k%stride,y=Math.floor(k/stride);
    ctx.fillStyle=colors[assignments[types[k]]];
    ctx.fillRect(x*2,y*2,2,2);
    const slope=z-g.positions[3*Math.max(0,k-stride-1)+2];
    ctx.fillStyle=slope<0?'#142e24':'white';ctx.globalAlpha=Math.min(.33,Math.abs(slope)*.3);
    ctx.fillRect(x*2,y*2,2,2);ctx.globalAlpha=1;
  }
  return indexTile(tile,g);
}

export function inventory(getBoard,save,openPiece){
  const dialog=$('library'),lot=$('lot'),mode=$('filterBy'),input=$('edgeInput');
  let saved=[],current,source,active,target,stock,selected,preview,run=0,plan=[],anchor;
  const notice=text=>{$('stockNotice').textContent=text;$('stockNotice').hidden=!text};
  const label=i=>position(source.tiles[i]);
  function codes(el,ref,entry,origin){
    el.replaceChildren(...entry.codes.map((c,d)=>{
      const item=button(ref+' · '+directions[d]+' '+c,()=>{
        anchor={...origin,rim:entry.rim,d,ref};mode.value='edge';input.value=c;filter();
      });
      item.title=describe(c,entry.rim[d].level!=null)+' · Busca '+mate(c);
      return item;
    }));
  }
  function display(board){
    preview=board;
    $('variant').hidden=$('inWorkshop').hidden=!!board.contextCode;
    $('removePiece').hidden=board!==source||+lot.value<0||saved[+lot.value]!==lotText(board);
    $('removePiece').textContent=board.contextCode?'Retira de l’inventari':'Retira la peça del lot';
    const t=board.tiles[selected],sample=draw(t,board);
    const code=pieceCode(t);
    $('stockCode').textContent=displayCode(t,code);
    $('portableText').hidden=true;
    $('portableNote').textContent=code.length===6?'Referència local. Per transferir les edicions, copia el codi portàtil amb el tauler inclòs.':
      board.print||board.foot!=='S1C'?'El codi gravat reprodueix el paisatge. El portàtil inclou també l’acabat de la base i la paleta.':'Aquest codi reprodueix la peça sense inventari.';
    $('stockTitle').textContent=label(selected)+' · '+(t.lake?'Llac de muntanya':t.summit&&!t.zone?alpineNames[t.summit]:names[t.kind])+' · Variant '+t.variant;
    codes($('sampleCodes'),label(selected),sample,source===board?{source,i:selected}:null);
    $('variantNote').textContent=board===source?'Vista sense gir.':'Mateixes quatre vores. La peça del lot es conserva.';
    $('sampleBoard').hidden=board===source;
    $('pieceInfo').hidden=false;
  }
  function filter(){
    dialog.classList.remove('recovered');
    const type=mode.value,edge=type==='edge',code=input.value;
    input.hidden=!edge;$('targetCodes').hidden=!edge;$('tryCurrent').hidden=true;
    $('planFile').hidden=type!=='plan'||!stock;
    const shelf=$('shelf');shelf.replaceChildren();shelf.scrollTop=0;
    $('pieceInfo').hidden=true;
    if(!stock)return;
    let list,summary;
    if(type==='plan'){
      list=plan.map(({i,j,turn})=>({i,note:'→ '+position(current.tiles[j])+' · '+angle(turn)}));
      const land=plan.filter(x=>target[x.j].land).length;
      summary=list.length+' de '+target.length+' posicions cobertes alhora. '+land+' amb terra i '+(list.length-land)+' de mar. Falten '+(target.length-list.length)+' peces. La guia indica quines cal imprimir.';
    }else if(type==='replace'){
      list=stock.flatMap(({rim},i)=>{
        if(source===current&&i===active)return [];
        const turns=[0,1,2,3].filter(r=>fits(target[active].rim,rim,r));
        return turns.length?[{i,note:turns.map(r=>90*r+'°').join(' / ')}]:[];
      });
      summary=list.length+' substitutes per a '+position(current.tiles[active])+' amb les quatre vores compatibles. Girs en sentit horari.';
    }else if(edge){
      list=searchEdge(code,stock,anchor)
        .filter(x=>source!==anchor?.source||x.i!==anchor.i)
        .map(x=>({...x,note:x.sides.map(d=>directions[d]).join(' · ')}));
      $('tryCurrent').hidden=source===current||list.length>0||!searchEdge(code,target,anchor).length;
      summary=!code?'Tria un tipus de vora o prem un costat de la peça per comprovar-ne l’encaix exacte.':
        code+' encaixa amb '+mate(code)+'. '+(anchor?
          list.length+' encaixos comprovats per a '+anchor.ref+' · '+directions[anchor.d]+'.':
          current.version>=17&&source.version>=17&&/[↑↓]/.test(code)?
          list.length+' peces amb la cota i l’amplada del riu compatibles.':
          list.length+' candidates per família. Prem una vora concreta per comprovar les cotes i les amplades.');
    }else{
      list=stock.flatMap((x,i)=>[{i,note:source.tiles[i].town?'Amb població':x.land?'Amb terra':'Mar'}]);
      summary='Tria una peça per consultar-ne les vores o generar una altra forma interior.';
    }
    $('summaryStock').textContent=summary;
    for(const {i,note} of list){
      const t=source.tiles[i];
      const row=button(label(i)+' · '+displayCode(t)+' · '+names[t.kind],()=>{
        shelf.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
        row.setAttribute('aria-pressed','true');selected=i;display(source);
      });
      row.dataset.index=i;
      const span=document.createElement('span');span.textContent=note;row.append(span);
      shelf.append(row);
    }
    const focus=type==='all'&&source===current?shelf.querySelector('[data-index="'+active+'"]'):null;
    (focus??shelf.firstChild)?.click();
    if(focus)shelf.scrollTop=focus.offsetTop-shelf.firstChild.offsetTop;
  }
  async function load(){
    const n=++run;
    $('foundLots').hidden=true;
    const idx=+lot.value;
    $('removeLot').hidden=idx<0;
    stock=null;plan=[];filter();notice('');
    source=idx<0?current:deserialize(saved[idx]);
    if(source===current&&mode.value==='plan')mode.value='all';
    if(source.contextCode)mode.value='all';
    else if(source!==current&&mode.value==='all'&&!source.omit)mode.value='plan';
    const board=source,entries=[];
    for(const [i,t] of board.tiles.entries()){
      if(board.omit?.includes(i))continue;
      if(n!==run)return;
      if(board!==current&&i%4===0){
        $('summaryStock').textContent='Comprovant les vores · '+i+' / '+board.tiles.length;
        await wait();if(n!==run)return;
      }
      entries[i]=board===current?target[i]:indexTile(t);
    }
    stock=entries;plan=reuse(target,stock);
    const previous=input.value;
    const families=new Set(target.concat(stock).flatMap(a=>a.codes));
    for(const c of families)families.add(mate(c));
    const sorted=[...families].sort((a,b)=>parseInt(a)-parseInt(b)||a.length-b.length||a.localeCompare(b));
    input.replaceChildren(new Option('Tria el tipus de vora',''),...sorted.map(c=>new Option(c+' · '+describe(c,current.version>=17&&source.version>=17),c)));
    if(families.has(previous))input.value=previous;
    else anchor=null;
    if((board.side??50)!==(current.side??50))notice('Les mides de peça són diferents. Pots consultar el lot, però les peces no són intercanviables.');
    else if(board.scale!==current.scale)notice('Les escales són diferents. Comprovem l’encaix físic, però els símbols i les distàncies poden variar.');
    filter();
  }
  function populate(index){
    $('exportLots').disabled=!saved.length;
    lot.replaceChildren(new Option('Tauler actual',-1),...saved.map((s,i)=>new Option('Lot '+(i+1)+' · '+title(deserialize(s)),i)));
    lot.value=String(index);return load();
  }
  const read=()=>{
    const list=JSON.parse(localStorage.getItem(key)??'[]');
    if(!Array.isArray(list)||!list.every(s=>typeof s==='string'&&deserialize(s).modular))throw Error();
    return list;
  };
  function persist(next){
    try{localStorage.setItem(key,JSON.stringify(next));saved=next;return true}
    catch{notice('No s’ha pogut desar al navegador. Comprova l’espai i els permisos.');return false}
  }
  async function keep(board){
    if(!board.modular)throw Error('Cal un tauler amb «Peces modulars» activat.');
    const text=serialize(board),i=saved.indexOf(text);
    if(i>=0){await populate(i);notice('Aquest lot ja era a l’inventari.');return}
    if(persist([...saved,text]))await populate(saved.length-1);
  }
  $('inventory').onclick=()=>{
    const info=getBoard();current=info.data;active=info.active;
    target=info.tiles.map((g,i)=>indexTile(current.tiles[i],g));
    const ref=position(current.tiles[active]);
    $('destination').textContent='Destí · '+title(current)+' · Peça '+ref;
    mode.options[1].textContent='Substitueix '+ref;
    codes($('targetCodes'),ref,target[active],{source:current,i:active});
    anchor=null;
    input.value='';mode.value='all';
    let inaccessible=false;
    try{saved=read()}catch{saved=[];inaccessible=true}
    $('stockInput').value='';
    $('keepLot').disabled=$('importLot').disabled=inaccessible;
    dialog.showModal();
    populate(-1);
    if(inaccessible)notice('L’emmagatzematge local no està disponible.');
  };
  $('closeLibrary').onclick=()=>dialog.close();
  $('inWorkshop').onclick=()=>openPiece(preview,selected);
  $('copyPiece').onclick=async()=>{
    const text=portableCode(preview,selected),box=$('portableText');
    try{
      await navigator.clipboard.writeText(text);
      $('portableNote').textContent=text.startsWith('TP1:')?'Codi amb el tauler copiat. Enganxa’l a «Codi de peça».':'Codi copiat. Pots usar-lo en un altre dispositiu.';
    }catch{
      box.hidden=false;box.value=text;box.select();
      $('portableNote').textContent='Copia el text seleccionat.';
    }
  };
  $('exportLots').onclick=()=>save(catalogueJSON(saved),'terra-a-peces-inventari.json');
  $('findPiece').onsubmit=e=>{
    e.preventDefault();
    const text=$('stockInput').value.trim(),code=text.toUpperCase().replace(/[\s-]/g,'');
    const found=$('foundLots');found.hidden=true;found.replaceChildren();
    if(!/^X[A-Z0-9]{5}$/.test(code)){
      try{
        const result=restorePiece(text);
        if(!result)throw Error();
        const {board,i}=result;
        run++;stock=null;plan=[];mode.value='all';filter();notice('');
        source=board;selected=i;dialog.classList.add('recovered');
        $('summaryStock').textContent='Peça reconstruïda · '+label(i)+' · '+title(board);
        display(board);
        $('shelf').replaceChildren(button('Torna a l’inventari',()=>populate(-1)));
        $('pieceInfo').scrollIntoView({block:'nearest'});
      }catch{notice('No es pot reconstruir aquesta peça. Comprova el codi i l’ordre de les files.')}
      return;
    }
    if([...code].some(c=>!alphabet.includes(c))){notice('Revisa la referència local.');return}
    const hits=locatePiece(code,current,saved);
    if(!hits.length){notice('No trobo '+code+'. Importa el tauler o l’inventari on es va desar la peça.');return}
    function show({lot:idx,i}){
      // Accés directe sense triangular tot el lot per consultar una peça.
      run++;lot.value=String(idx);source=idx<0?current:deserialize(saved[idx]);
      $('removeLot').hidden=idx<0;
      mode.value='all';stock=null;plan=[];filter();notice('');
      $('summaryStock').textContent='Peça '+label(i)+' · '+title(source);
      dialog.classList.add('recovered');
      selected=i;display(source);
      const list=button('Mostra tot el lot',()=>load());
      $('shelf').replaceChildren(list);
      $('pieceInfo').scrollIntoView({block:'nearest'});
    }
    if(hits.length===1){show(hits[0]);return}
    notice('Hi ha més d’una coincidència. Tria el lot per comprovar la peça.');
    found.hidden=false;
    for(const hit of hits)found.append(button(lot.options[hit.lot+1].textContent,()=>show(hit)));
  };
  dialog.onclose=()=>{run++;source=stock=target=current=preview=null;plan=[]};
  $('keepLot').onclick=()=>keep(current);
  $('removePiece').onclick=()=>{
    const idx=+lot.value;
    if(idx<0||preview!==source||!confirm('Vols retirar aquesta peça de l’inventari local? Es conservarà el tauler original.'))return;
    const next=removeFromLot(saved,idx,selected);
    const last=next.length<saved.length;
    if(persist(next)){mode.value='all';populate(last?-1:idx)}
  };
  $('removeLot').onclick=()=>{
    const idx=+lot.value;
    if(idx>=0&&confirm('Vols retirar aquest lot de l’inventari local? Es conservaran els fitxers descarregats.')&&persist(saved.filter((_,i)=>i!==idx)))populate(-1);
  };
  $('importLot').onclick=()=>$('lotFile').click();
  $('lotFile').onchange=async e=>{
    const f=e.target.files[0];if(!f)return;e.target.value='';
    try{
      if(f.size>12*1024*1024)throw Error();
      const text=await f.text();
      if(!dialog.open)return;
      const next=mergeCatalogue(saved,text),added=next.length-saved.length;
      if(!added){notice('Tots els lots ja eren a l’inventari.');return}
      if(persist(next)){
        populate(-1);
        notice(added===1?'S’ha afegit un lot.':added+' lots afegits.');
      }
    }catch{notice('No s’ha importat res. Tria un JSON de tauler modular o d’inventari de Terra a peces.')}
  };
  $('tryCurrent').onclick=()=>populate(-1);
  lot.onchange=load;mode.onchange=()=>stock?filter():load();input.onchange=()=>{anchor=null;filter()};
  $('variant').onclick=()=>{
    const b=nextVariant(preview,selected);
    if(b)display(b);
    else $('variantNote').textContent='Aquesta peça no té cap altra forma interior amb les quatre vores idèntiques.';
  };
  const file=()=>'terra-'+preview.seed+'-'+label(selected)+'-'+pieceCode(preview.tiles[selected])+'-v'+preview.tiles[selected].variant;
  $('sampleSTL').onclick=()=>save(stl(preview.tiles[selected]),file()+'.stl');
  $('sample3MF').onclick=async()=>{
    const name=file(),button=$('sample3MF');
    button.disabled=true;
    try{save(await bambuLot(preview,[selected],getBoard().capacity,false),name+'.3mf')}
    catch{notice('No s’ha pogut preparar el 3MF.')}
    finally{button.disabled=false}
  };
  $('sampleBoard').onclick=()=>save(serialize(preview),file()+'.json');
  $('planFile').onclick=()=>{
    const assigned=new Map(plan.map(p=>[p.j,p]));
    const rows=target.map((item,j)=>{
      const match=assigned.get(j),t=current.tiles[j];
      return (match?[label(match.i),position(t),match.turn*90,...stock[match.i].codes,pieceCode(source.tiles[match.i])]:
        ['Imprimeix',position(t),0,...item.codes,pieceCode(t)]).join(';');
    });
    save('\uFEFFOrigen '+title(source)+';Posició a '+title(current)+';Gir horari en graus;Nord;Est;Sud;Oest;Codi de peça\r\n'+rows.join('\r\n'),'muntatge-'+source.seed+'-'+current.seed+'.csv');
  };
  return (board,area)=>{
    const btn=$('keepExport'),status=$('exportSaved');
    status.hidden=true;btn.hidden=!board.modular||area!==1;
    if(btn.hidden)return;
    const omit=[...(board.skipPrint??[])],text=lotText(board,omit);
    btn.textContent='Desa les '+(board.tiles.length-omit.length)+' peces a l’inventari';
    btn.onclick=()=>{
      status.hidden=false;
      try{
        const list=read();
        if(list.includes(text))status.textContent='Aquest lot ja era a l’inventari.';
        else{
          localStorage.setItem(key,JSON.stringify([...list,text]));
          status.textContent='Joc desat en aquest navegador.';
        }
        btn.hidden=true;
      }catch{status.textContent='No s’ha pogut desar. Comprova l’espai i els permisos del navegador.'}
    };
  };
}
