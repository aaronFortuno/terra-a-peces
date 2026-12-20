export const growthEdges=[
  {id:'growEast',button:'addColumn',dx:1,dy:0},
  {id:'growSouth',button:'addRow',dx:0,dy:1},
  {id:'growWest',button:'addWest',dx:-1,dy:0},
  {id:'growNorth',button:'addNorth',dx:0,dy:-1}
].flatMap(edge=>[edge,{...edge,id:edge.id.replace('grow','trim'),button:edge.id.replace('grow','cut'),cut:true}]);

// Capa d'edició en píxels. Només es projecten les cantonades a la pantalla.
// Les previsualitzacions no formen part de les malles ni de l'exportació.
export function boardActions(stage,project,rim,edit){
  const $=id=>document.getElementById(id);
  const strip=$('growStrip'),bar=$('tileActions'),outline=$('tileOutline');
  const edges=growthEdges.map(({id})=>$(id));
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
  const position=(node,x,y)=>node.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)';
  let selected=false,near=null,preview=null,model;
  const buttons=growthEdges.map(({button})=>$(button));
  function showStrip(i){
    if(preview===i)return;
    preview=i;
    strip.replaceChildren();
    if(i===null||!model||!model.canGrow||buttons[i].disabled)return;
    const {nx,ny,cell,w,h}=model;
    const nodes=[];
    const {dx,dy,cut}=growthEdges[i];
    strip.classList.toggle('cut',!!cut);
    for(let n=0;n<(dy?nx:ny);n++){
      const x=dx<0?-1:dx>0?nx:n,y=dy<0?-1:dy>0?ny:n;
      const points=cut?rim((y-dy)*nx+x-dx,w,h):cell(x,y,4);
      if(!points.length||points.some(p=>!p))continue;
      const polygon=document.createElementNS(strip.namespaceURI,'polygon');
      polygon.setAttribute('points',points.join(' '));
      nodes.push(polygon);
    }
    strip.append(...nodes);
  }
  function display(i){
    near=i;
    edges.forEach((b,j)=>{
      const edge=model?.edges[j];
      b.hidden=!edge;
      if(!edge)return;
      b.classList.toggle('near',edge.touch||i!==null&&Math.floor(j/2)===Math.floor(i/2));
      position(b,...edge.center);
    });
  }
  function reset(){
    model=null;display(null);showStrip(null);
    bar.hidden=true;outline.removeAttribute('points');
  }
  function dismiss(){
    selected=false;reset();
  }
  function render(board,active,pitch,length,canGrow,hover){
    const {nx,ny}=board,w=stage.clientWidth,h=stage.clientHeight;
    const {c,r,variant}=board.tiles[active];
    const coord=(x,y,z)=>project((x-nx/2)*pitch,(ny/2-y)*pitch,z,w,h);
    const cell=(x,y,z)=>{
      const d=(1-length/pitch)/2;
      return [[d,d],[1-d,d],[1-d,1-d],[d,1-d]].map(([u,v])=>coord(x+u,y+v,z));
    };
    const visible=p=>p&&p[0]>=0&&p[0]<=w&&p[1]>=0&&p[1]<=h;
    const sides=edges.map((_,i)=>{
      if(!canGrow||buttons[i].disabled)return null;
      const {dx,dy}=growthEdges[i],x=(1+dx)*nx/2,y=(1+dy)*ny/2;
      const a=coord(dx?x:0,dy?y:0,4),b=coord(dx?x:nx,dy?y:ny,4);
      const m=coord(x,y,4),outside=coord(x+dx,y+dy,4);
      if(!a||!b||!visible(m)||!outside)return null;
      const vx=outside[0]-m[0],vy=outside[1]-m[1],l=Math.hypot(vx,vy)||1;
      const paired=!buttons[i^1].disabled;
      const shift=paired?(growthEdges[i].cut?-21:21):0;
      const ux=b[0]-a[0],uy=b[1]-a[1],len=Math.hypot(ux,uy)||1;
      const padX=20+Math.abs(shift*ux/len),padY=20+Math.abs(shift*uy/len);
      const center=[clamp(m[0]+vx*23/l,padX,w-padX)+shift*ux/len,clamp(m[1]+vy*23/l,padY,h-padY)+shift*uy/len];
      const touch=selected&&(dx?c===(dx<0?0:nx-1):r===(dy<0?0:ny-1));
      return {a,b,center,touch};
    });
    model={nx,ny,cell,w,h,canGrow,edges:sides};
    display(near);
    const last=preview;
    if(last!==null){showStrip(null);if(sides[last])showStrip(last)}
    bar.hidden=true;outline.removeAttribute('points');
    if(!selected&&hover==null)return;
    // Seguim el contorn real de la malla, també en alta muntanya.
    const points=rim(hover??active,w,h);
    if(!points.length||points.some(p=>!p))return;
    outline.setAttribute('points',points.join(' '));
    outline.classList.toggle('brush',hover!=null);
    if(hover!=null)return;
    const mid=coord(c+.5,r+.5,6);
    if(!visible(mid))return;
    const adjustable=!$('next').disabled;
    $('quickPrev').hidden=$('quickNext').hidden=!adjustable;
    $('quickIndex').textContent=$('id').textContent+(adjustable?' · '+variant+'/15':'');
    $('quickIndex').setAttribute('aria-label','Edita la peça '+$('id').textContent+(adjustable?', variant '+variant+' de 15':''));
    bar.hidden=false;
    const half=bar.offsetWidth/2+5;
    const top=Math.min(...points.map(p=>p[1]))-32;
    const bottom=Math.max(...points.map(p=>p[1]))+30;
    const above=top>=23||bottom>h-23;
    let x=clamp(mid[0],half,w-half),y=clamp(above?top:bottom,23,h-23);
    for(const edge of sides){
      if(!edge||!edge.touch)continue;
      const [u,v]=edge.center;
      if(Math.abs(x-u)<half+20&&Math.abs(y-v)<44){
        if(u>2*half+22)x=u-half-22;
        else if(w-u>2*half+22)x=u+half+22;
        else y=v>h/2?v-45:v+45;
      }
    }
    position(bar,x,y);
  }
  stage.addEventListener('pointermove',e=>{
    if(!model||e.pointerType==='touch'||e.buttons||edges.includes(e.target.closest('button')))return;
    const box=stage.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
    let best=null,dist=48;
    model.edges.forEach((edge,i)=>{
      if(!edge)return;
      const {a,b}=edge,dx=b[0]-a[0],dy=b[1]-a[1];
      const t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
      const d=Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t);
      if(d<dist){best=i;dist=d}
    });
    if(best!==near)display(best);
  });
  stage.addEventListener('pointerleave',()=>display(null));
  for(const [i,b] of edges.entries()){
    b.onpointerenter=b.onfocus=()=>{display(i);showStrip(i)};
    b.onpointerleave=()=>showStrip(null);
    b.onblur=()=>{showStrip(null);display(null)};
    b.onclick=()=>{dismiss();buttons[i].click()};
    buttons[i].onpointerenter=buttons[i].onfocus=()=>showStrip(i);
    buttons[i].onpointerleave=buttons[i].onblur=()=>showStrip(null);
  }
  $('quickPrev').onclick=()=>$('prev').click();
  $('quickNext').onclick=()=>$('next').click();
  $('quickIndex').onclick=edit;
  return {render,reset,dismiss,select(){selected=true}};
}
