import {serialize,deserialize} from './composition.js';
import {geometry,stl} from './mesh.js';
import {scales} from './places.js';
import {alpineNames} from './glacial.js';
import {names} from './terrain.js';
import {indexTile,position,angle,directions,reuse,searchEdge,nextVariant} from './inventory.js';
import {describe,mate} from './fits.js';
import {fits} from './fits.js';

const $=id=>document.getElementById(id);
const key='terra-a-peces.lots.1';
const title=b=>({island:'Illa',basin:'Conca',random:'Aleatori'}[b.preset]+' · '+b.nx+' × '+b.ny+' · '+((b.side??50)/10)+' cm · '+scales[b.scale].name+' · Llavor '+b.seed);
const button=(text,handler)=>{
  const el=document.createElement('button');el.textContent=text;el.onclick=handler;return el;
};
const wait=()=>new Promise(resolve=>setTimeout(resolve,0));

function draw(tile){
  const g=geometry({...tile,engrave:false}),ctx=$('sample').getContext('2d');
  const stride=g.nx+1;
  ctx.canvas.width=ctx.canvas.height=2*stride;
  for(let k=0;k<stride*stride;k++){
    const z=g.positions[3*k+2],x=k%stride,y=Math.floor(k/stride);
    ctx.fillStyle=g.water[k]?'#4297ac':g.built[k]?'#dca257':g.canopy[k]?'#38734a':
      z<5.24?'#debe85':z<13.8?'#84a66b':z<20?'#928c80':'#efeade';
    ctx.fillRect(x*2,y*2,2,2);
    const slope=z-g.positions[3*Math.max(0,k-stride-1)+2];
    ctx.fillStyle=slope<0?'#142e24':'white';ctx.globalAlpha=Math.min(.33,Math.abs(slope)*.3);
    ctx.fillRect(x*2,y*2,2,2);ctx.globalAlpha=1;
  }
  return indexTile(tile,g);
}

export function inventory(getBoard,save){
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
    const t=board.tiles[selected],sample=draw(t);
    $('stockTitle').textContent=label(selected)+' · '+(t.lake?'Llac de muntanya':t.summit&&!t.zone?alpineNames[t.summit]:names[t.kind])+' · Variant '+t.variant;
    codes($('sampleCodes'),label(selected),sample,source===board?{source,i:selected}:null);
    $('variantNote').textContent=board===source?'Vista sense gir.':'Mateixes quatre vores. La peça del lot es conserva.';
    $('sampleBoard').hidden=board===source;
    $('pieceInfo').hidden=false;
  }
  function filter(){
    const type=mode.value,edge=type==='edge',code=input.value;
    input.hidden=!edge;$('targetCodes').hidden=!edge;$('tryCurrent').hidden=true;
    $('planFile').hidden=type!=='plan'||!plan.length;
    const shelf=$('shelf');shelf.replaceChildren();shelf.scrollTop=0;
    $('pieceInfo').hidden=true;
    if(!stock)return;
    let list,summary;
    if(type==='plan'){
      list=plan.map(({i,j,turn})=>({i,note:'→ '+position(current.tiles[j])+' · '+angle(turn)}));
      const land=plan.filter(x=>target[x.j].land).length;
      summary=list.length+' de '+target.length+' posicions cobertes alhora. '+land+' amb terra i '+(list.length-land)+' de mar. Cada peça es fa servir un sol cop.';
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
      list=stock.map((x,i)=>({i,note:source.tiles[i].town?'Amb població':x.land?'Amb terra':'Mar'}));
      summary='Tria una peça per consultar-ne les vores o generar una altra forma interior.';
    }
    $('summaryStock').textContent=summary;
    for(const {i,note} of list){
      const t=source.tiles[i];
      const row=button(label(i)+' · '+names[t.kind],()=>{
        shelf.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
        row.setAttribute('aria-pressed','true');selected=i;display(source);
      });
      const span=document.createElement('span');span.textContent=note;row.append(span);
      shelf.append(row);
    }
    shelf.firstChild?.click();
  }
  async function load(){
    const n=++run;
    const idx=+lot.value;
    $('removeLot').hidden=idx<0;
    stock=null;plan=[];filter();notice('');
    source=idx<0?current:deserialize(saved[idx]);
    if(source===current&&mode.value==='plan')mode.value='all';
    if(source!==current&&mode.value==='all')mode.value='plan';
    const board=source,entries=[];
    for(const [i,t] of board.tiles.entries()){
      if(n!==run)return;
      if(board!==current&&i%4===0){
        $('summaryStock').textContent='Comprovant les vores · '+i+' / '+board.tiles.length;
        await wait();if(n!==run)return;
      }
      entries.push(board===current?target[i]:indexTile(t));
    }
    stock=entries;plan=reuse(target,stock);
    const previous=input.value;
    const families=new Set([...target,...stock].flatMap(a=>a.codes));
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
    lot.replaceChildren(new Option('Tauler actual',-1),...saved.map((s,i)=>new Option('Lot '+(i+1)+' · '+title(deserialize(s)),i)));
    lot.value=String(index);return load();
  }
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
    try{
      const list=JSON.parse(localStorage.getItem(key)??'[]');
      saved=list.filter(s=>{try{return deserialize(s).modular}catch{return false}});
    }catch{saved=[];inaccessible=true}
    dialog.showModal();
    populate(saved.findIndex(s=>s!==serialize(current)));
    if(inaccessible)notice('L’emmagatzematge local no està disponible.');
  };
  $('closeLibrary').onclick=()=>dialog.close();
  dialog.onclose=()=>{run++;source=stock=target=current=preview=null;plan=[]};
  $('keepLot').onclick=()=>keep(current);
  $('removeLot').onclick=()=>{
    const idx=+lot.value;
    if(idx>=0&&confirm('Vols retirar aquest lot de l’inventari local? Es conservaran els fitxers descarregats.')&&persist(saved.filter((_,i)=>i!==idx)))populate(-1);
  };
  $('importLot').onclick=()=>$('lotFile').click();
  $('lotFile').onchange=async e=>{
    const f=e.target.files[0];if(!f)return;e.target.value='';
    try{
      if(f.size>100000)throw Error();
      const b=deserialize(await f.text());
      if(!b.modular){notice('Tria un JSON de tauler amb «Peces modulars» activat.');return}
      if(dialog.open)await keep(b);
    }catch{notice('No s’ha pogut llegir el tauler. Tria un JSON de Terra a peces.')}
  };
  $('tryCurrent').onclick=()=>populate(-1);
  lot.onchange=load;mode.onchange=filter;input.onchange=()=>{anchor=null;filter()};
  $('variant').onclick=()=>{
    const b=nextVariant(preview,selected);
    if(b)display(b);
    else $('variantNote').textContent='Aquesta peça no té cap altra forma interior amb les quatre vores idèntiques.';
  };
  const file=()=>'terra-'+preview.seed+'-'+label(selected)+'-v'+preview.tiles[selected].variant;
  $('sampleSTL').onclick=()=>save(stl(preview.tiles[selected]),file()+'.stl');
  $('sampleBoard').onclick=()=>save(serialize(preview),file()+'.json');
  $('planFile').onclick=()=>{
    const rows=plan.map(({i,j,turn})=>[label(i),position(current.tiles[j]),turn*90,...stock[i].codes].join(';'));
    save('\uFEFFOrigen '+title(source)+';Posició a '+title(current)+';Gir horari en graus;Nord;Est;Sud;Oest\r\n'+rows.join('\r\n'),'muntatge-'+source.seed+'-'+current.seed+'.csv');
  };
}
