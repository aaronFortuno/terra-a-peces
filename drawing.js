import {startStroke,extendStroke} from './strokes.js';

// Un únic gest a la vegada. Capturem el punter abans d’OrbitControls
// només si comença damunt d’una peça amb una eina de dibuix activa.
export function bindDrawing({canvas,grid,board,mode,hit,begin,preview,commit}){
  let drag=null,skipClick=false;
  grid.addEventListener('click',e=>{
    if(skipClick&&e.detail)e.stopImmediatePropagation();
  },true);
  function index(e,surface){
    if(surface===canvas)return hit(e);
    const {left,top,width,height}=grid.getBoundingClientRect(),{nx,ny}=board();
    const x=Math.floor((e.clientX-left)*nx/width),y=Math.floor((e.clientY-top)*ny/height);
    return x>=0&&x<nx&&y>=0&&y<ny?x+y*nx:null;
  }
  function visit(i){
    if(i==null||drag.stroke.last===i||drag.stroke.complete)return;
    extendStroke(drag.board,drag.stroke,i);
    preview(drag.stroke);
  }
  function cancel(){
    if(!drag)return;
    const {surface,id}=drag;
    drag=null;
    if(surface.hasPointerCapture(id))surface.releasePointerCapture(id);
    preview(null);
  }
  for(const surface of [canvas,grid]){
    surface.addEventListener('pointerdown',e=>{
      if(drag){e.stopImmediatePropagation();return}
      if(e.button!==0||!e.isPrimary||e.shiftKey&&surface===canvas)return;
      skipClick=false;
      const options=mode();
      if(!options)return;
      const i=index(e,surface);
      if(i==null)return;
      e.stopImmediatePropagation();e.preventDefault();
      begin?.();
      skipClick=surface===grid;
      surface.setPointerCapture(e.pointerId);
      drag={surface,id:e.pointerId,board:board(),stroke:startStroke(options.tool,options)};
      visit(i);
    },true);
    for(const type of ['pointermove','pointerup','pointercancel','lostpointercapture']){
      surface.addEventListener(type,e=>{
        if(!drag||drag.surface!==surface||drag.id!==e.pointerId)return;
        e.stopImmediatePropagation();
        const {stroke,board:initial}=drag;
        if(type==='pointercancel'||type==='lostpointercapture'||board()!==initial||mode()?.tool!==stroke.tool){
          cancel();return;
        }
        visit(index(e,surface));
        if(type==='pointerup'){
          cancel();
          commit(stroke);
        }
      },true);
    }
  }
  window.addEventListener('blur',cancel);
  document.addEventListener('keydown',e=>{
    if(drag&&e.key==='Escape'){
      cancel();e.preventDefault();e.stopImmediatePropagation();
    }
  },true);
  return cancel;
}
