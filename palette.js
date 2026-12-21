// Siluetes esquemàtiques en secció per distingir formes de la mateixa família.
const forms=[
  ['wood','Bosc','M2 19L9 4L14 12L19 1L30 19Z','M9 15V22M19 11V22','#215b3b'],
  ['crop','Conreus','M0 10L20 3L32 10V22H0Z','M2 21L21 5M11 22L26 8M21 22L31 12','#be8843'],
  ['grass','Prat','M0 11Q12 6 32 12V22H0Z','M9 16L7 12M9 16L11 10M24 19L26 14','#7a994e'],
  ['auto','Natural','M2 18L12 6L18 12L24 8L32 19Z','M2 20H32','#56897c'],
  ['0','Mar','M0 10 Q4 7 8 10T16 10T24 10T32 10V22H0Z','M0 15Q4 12 8 15T16 15T24 15T32 15','#418ca4'],
  ['1','Plana','M0 12Q8 10 16 12T32 12V22H0Z','M5 16H19M21 16H26','#72934e'],
  ['2','Muntanya','M0 19L10 6L17 14L23 9L32 18V22H0Z','M10 6L14 17L17 14Z','#72815a'],
  ['3','Alta muntanya','M0 18L11 2L19 12L24 5L32 18V22H0Z','M7 8L11 2L16 8L11 6ZM21 9L24 5L27 10Z','#807564'],
  ['peak','Pic alpí','M0 21L11 10L17 1L23 13L32 21Z','M11 10L17 1L22 11L17 8Z'],
  ['ridge','Cresta alpina','M0 18L7 6L11 10L16 3L22 9L26 5L32 17V22H0Z','M3 13L7 6L11 10L16 3L22 9L26 5L30 13L25 9L21 12L16 8L12 13L7 10Z'],
  ['valley','Vall glacial','M0 4H5Q7 17 16 17T27 4H32V22H0Z','M4 4Q6 17 16 17T28 4'],
  ['cirque','Circ glacial','M0 19L6 6L12 8L18 3L24 6L32 20V22H0Z','M8 10Q16 16 24 10Q17 23 8 10Z'],
  ['tarn','Estany alpí','M0 18L9 5L17 13L23 6L32 19V22H0Z','M6 17Q18 14 26 17Q19 21 6 17Z','#488799'],
  ['volcano','Volcà','M0 20L8 13L12 6H21L25 13L32 20V22H0Z','M12 6L16 10L21 6Z','#af644a'],
  ['plateau','Altiplà','M0 18L6 15L10 6H24L27 14L32 19V22H0Z','M9 9H24','#ae8551'],
  ['fluvial','Vall fluvial en V','M0 5H4L16 18L29 5H32V22H0Z','M4 5L16 18L29 5','#84905c'],
  ['dunes','Dunes','M0 15Q10 1 17 12Q26 6 32 14V22H0Z','M4 17Q13 7 22 17M13 18Q24 10 30 16','#d29a43'],
  ['desert','Desert rocós','M0 18L6 15L9 5H14L17 16L21 15L23 9H27L30 17L32 18V22H0Z','M9 8H14M23 12H27M5 19H26','#b07049'],
];

export function createPalette(panel,stage,anchor,change){
  const grid=panel.querySelector('#paintOptions'),grip=panel.querySelector('#paintGrip');
  let selected,drag;
  function select(button){
    selected?.setAttribute('aria-pressed','false');
    selected=button;
    button.setAttribute('aria-pressed','true');
  }
  const buttons=forms.map(([key,label,shape,detail,color='#797872'])=>{
    const button=document.createElement('button');
    button.dataset.brush=key;
    button.setAttribute('aria-pressed','false');
    button.innerHTML=`<svg width="26" height="19" viewBox="0 0 32 22" aria-hidden="true">
      <path d="${shape}" fill="${color}"/><path d="${detail}" stroke="white" fill="${detail.endsWith('Z')?'white':'none'}" stroke-width="1"/></svg>`;
    button.append(label);
    button.onclick=()=>{select(button);change()};
    grid.append(button);
    return button;
  });
  select(buttons.find(b=>b.dataset.brush==='0'));
  function move(x,y){
    panel.style.left=Math.max(6,Math.min(x,stage.clientWidth-panel.offsetWidth-6))+'px';
    panel.style.top=Math.max(6,Math.min(y,stage.clientHeight-panel.offsetHeight-6))+'px';
  }
  function position(){
    if(panel.hidden)return;
    const compact=stage.clientWidth<620||stage.clientHeight<390;
    if(compact){
      if(panel.parentNode===stage){
        anchor.before(panel);
        panel.scrollIntoView({block:'nearest'});
      }
      panel.style.removeProperty('left');panel.style.removeProperty('top');
    }else{
      if(panel.parentNode!==stage)stage.append(panel);
      move(panel.offsetLeft,panel.offsetTop);
    }
  }
  grip.onpointerdown=e=>{
    if(e.button||panel.parentNode!==stage)return;
    grip.setPointerCapture(e.pointerId);
    drag={x:e.clientX-panel.offsetLeft,y:e.clientY-panel.offsetTop,id:e.pointerId};
  };
  grip.onpointermove=e=>{if(drag?.id===e.pointerId)move(e.clientX-drag.x,e.clientY-drag.y)};
  grip.onlostpointercapture=()=>{drag=null};
  new ResizeObserver(position).observe(stage);
  return {
    get value(){return selected.dataset.brush},
    get label(){return selected.textContent.trim()},
    sync(version){
      for(const button of buttons){
        const key=button.dataset.brush;
        const required=['wood','crop','grass','auto'].includes(key)?47:key.length===1?0:['peak','ridge'].includes(key)?17:
          ['valley','cirque','tarn'].includes(key)?18:['dunes','desert'].includes(key)?38:33;
        button.hidden=!(version>=required);
      }
      if(selected.hidden)select(buttons.find(b=>b.dataset.brush==='3'));
    },
    show(on){
      panel.hidden=!on;
      position();
      if(on&&panel.parentNode!==stage)panel.scrollIntoView({block:'nearest'});
      if(on)selected.focus({preventScroll:true});
    }
  };
}
