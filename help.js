import {edgeCode,mate,describe,fits} from './fits.js';
import {modularHeights,passHeight} from './modular.js';
import {directions} from './terrain.js';
import {defaults} from './filaments.js';

const $=id=>document.getElementById(id);
const colors=defaults(8).colors;
const mm=z=>z.toLocaleString('ca',{maximumFractionDigits:2})+' mm';

// Un byte per mostra original. No cal conservar els triangles refinats
// ni regenerar el paisatge quan es consulta una de les quatre vores.
export function miniMap({labels,built,canopy,nx,bridges},tile){
  const map=labels.slice(0,(nx+1)**2).map((type,i)=>built[i]===1?5:built[i]===2?6:canopy?.[i]?4:type);
  if(tile.seaway)for(const p of bridges)for(let s=p.lo;s<=p.hi;s++)
    for(let w=-p.half;w<=p.half;w++)map[p.at(s,w)]=5;
  return map;
}

function drawTile(canvas,mesh,dir){
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if(!mesh?.mapTypes)return;
  const {mapTypes,positions,nx:n}=mesh,stride=n+1;
  const size=canvas.width/n;
  ctx.save();
  ctx.translate(canvas.width/2,canvas.height/2);
  ctx.rotate((1-dir)*Math.PI/2);
  ctx.translate(-canvas.width/2,-canvas.height/2);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=j*stride+i;
    ctx.fillStyle=colors[mapTypes[k]];
    ctx.fillRect(i*size,j*size,size+1,size+1);
    const slope=positions[3*(k+1)+2]+positions[3*(k+stride)+2]-2*positions[3*k+2];
    ctx.fillStyle=slope>0?'#fff':'#10261f';
    ctx.globalAlpha=Math.min(.38,Math.abs(slope)*.21);
    ctx.fillRect(i*size,j*size,size+1,size+1);
    ctx.globalAlpha=1;
  }
  ctx.restore();
}

function diagram({data,active,tiles,id},d){
  const tile=data.tiles[active],mesh=tiles[active].userData;
  const c=tile.c+[0,1,0,-1][d],r=tile.r+[-1,0,1,0][d],j=r*data.nx+c;
  const neighbor=c>=0&&c<data.nx&&r>=0&&r<data.ny?tiles[j].userData:null;
  const opposite=(d+2)%4,edge=mesh.rim[d],code=edgeCode(edge);
  const pair=neighbor?edgeCode(neighbor.rim[opposite]):mate(code);
  $('pieceHeading').textContent='Peça '+id(tile);
  $('pieceName').textContent=id(tile)+' · '+directions[d];
  $('mateName').textContent=neighbor?id(data.tiles[j])+' · '+directions[opposite]:'Vora lliure';
  $('pieceCode').textContent=code;
  $('mateCode').textContent=pair;
  $('mateBlank').hidden=!!neighbor;
  drawTile($('pieceMap'),mesh,d);
  drawTile($('mateMap'),neighbor,d);
  const match=neighbor&&fits(mesh.rim,neighbor.rim,0,d);
  $('edgeStatus').textContent=!neighbor?'Busca la parella '+pair:match?'Les vores encaixen':'Revisa els perfils';
  $('edgeText').textContent=describe(code,true);
  const a=edge.shape,points=[];
  for(let i=0;i<a.length;i+=3)points.push((260*a[i]/a.at(-3)).toFixed(2)+','+(88-2.7*a[i+1]/10000).toFixed(2));
  $('seamProfile').setAttribute('points','0,88 '+points.join(' ')+' 260,88');
  $('seamLeft').textContent=mm(a[1]/10000);
  $('seamRight').textContent=mm(a.at(-2)/10000);
  $('edgeHint').textContent=edge.lateral?'La fletxa indica a quin costat passa la carretera. Uneix 4=← amb 4=→.':
    edge.marine?'La P marca l’accés d’un pont marítim. Busca una altra vora amb P i el número complementari.':
    edge.pass?'Les dues crestes es troben al coll de '+mm(passHeight)+'.':
    edge.flow?'La fletxa de sortida ↓ ha de trobar una entrada ↑ a la mateixa cota.':
    code.includes('=')?'La carretera ha de continuar pel mateix punt de la vora.':
    'Els dos extrems i tot el perfil del mig han de coincidir.';
}

export function setupHelp(read){
  const dialog=$('howDialog'),body=dialog.querySelector('.info-body');
  const tabs=[...dialog.querySelectorAll('[data-page]')];
  const sides=[...$('helpSides').querySelectorAll('button')];
  function show(button){
    for(const tab of tabs){
      tab.setAttribute('aria-pressed',String(tab===button));
      $(tab.dataset.page).hidden=tab!==button;
    }
    body.scrollTop=0;
  }
  tabs.forEach(b=>b.onclick=()=>show(b));
  function pick(d){
    sides.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===d)));
    diagram(read(),d);
  }
  sides.forEach((b,i)=>b.onclick=()=>pick(i));
  $('helpHeights').querySelectorAll('b').forEach((el,i)=>el.textContent=mm([...modularHeights,passHeight][i]));
  $('howOpen').onclick=()=>{
    const {data,active,tiles}=read();
    const mesh=tiles[active]?.userData;
    const live=data.modular&&data.version>=17&&mesh?.mapTypes;
    $('oldSummits').hidden=data.version>=42;
    $('liveExample').hidden=!live;
    $('noExample').hidden=!!live;
    if(live){
      const {c,r}=data.tiles[active];
      const rank=mesh.rim.map((e,d)=>[r>0,c<data.nx-1,r<data.ny-1,c>0][d]?
        e.pass?5:e.flow?4:edgeCode(e).includes('=')?3:e.shape[1]!==e.shape.at(-2)?2:1:0);
      pick(rank.indexOf(Math.max(...rank)));
    }
    show(tabs[0]);
    dialog.showModal();
  };
  $('howClose').onclick=()=>dialog.close();
  dialog.onclick=e=>{
    if(e.target!==dialog)return;
    const b=dialog.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
  };
}
