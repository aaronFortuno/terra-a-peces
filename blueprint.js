const $=id=>document.getElementById(id);
const fmt=z=>z.toLocaleString('ca',{maximumFractionDigits:2});
const water='#63e4fb',road='#ffd373';
export function deckPoints(g){
  const deck=new Map();
  for(const p of g.bridges)for(let s=p.lo;s<=p.hi;s++)
    for(let w=-p.half;w<=p.half;w++)deck.set(p.at(s,w),p.level);
  return deck;
}

// Coordenades de la graella física, abans dels colors del visor. En un
// pont mantenim dues lectures independents per al tauler i la llera.
export function blueprint(read){
  const dialog=$('blueprint'),canvas=$('bpMap'),box=$('bpBox'),note=$('bpNote');
  const ctx=canvas.getContext('2d'),layer=$('bpLayer');
  let tiles,nx,ny,step,zoom=1;
  function gridIndex(g,u,v){
    const n=g.nx;
    switch(g.turn){
      case 1:return v+(n-u)*(n+1);
      case 2:return n-u+(n-v)*(n+1);
      case 3:return n-v+u*(n+1);
      default:return u+v*(n+1);
    }
  }
  function sample(g,k){
    const deck=g.deckPoints?.get(k),z=g.positions[3*k+2];
    return {z,via:deck??(g.mapTypes[k]===5?z:null),wet:!!g.water[k]};
  }
  function draw(){
    const ratio=Math.min(2,window.devicePixelRatio||1);
    step=Math.max(42,Math.floor(Math.min(box.clientWidth/nx,box.clientHeight/ny)))*zoom;
    step=Math.min(step,Math.floor(4600/Math.max(nx,ny)/ratio));
    canvas.width=nx*step*ratio;canvas.height=ny*step*ratio;
    canvas.style.width=nx*step+'px';canvas.style.height=ny*step+'px';
    ctx.scale(ratio,ratio);
    const marks=[],via=layer.value!=='water',wet=layer.value!=='road';
    const tmp=document.createElement('canvas'),pen=tmp.getContext('2d');
    for(const [i,g] of tiles.entries()){
      if(!g)continue;
      const n=g.nx,m=n+1,x=i%nx*step,y=Math.floor(i/nx)*step;
      tmp.width=tmp.height=m;
      const pixels=pen.createImageData(m,m),buf=pixels.data;
      for(let k=0;k<m*m;k++){
        const u=k%m,v=Math.floor(k/m),j=gridIndex(g,u,v);
        const s=sample(g,j),r=via&&s.via!=null,a=wet&&s.wet;
        const line=Math.floor(s.z/2)!==Math.floor(g.positions[3*(j%m?j-1:j)+2]/2)||
          Math.floor(s.z/2)!==Math.floor(g.positions[3*(j>=m?j-m:j)+2]/2);
        const lum=9+Math.min(47,s.z*1.35)+(line?19:0);
        const sea=s.z<4.401&&s.wet;
        buf[4*k]=r?255:a?sea?22:99:lum;
        buf[4*k+1]=r?211:a?sea?98:228:lum+32;
        buf[4*k+2]=r?115:a?sea?136:251:lum+53;buf[4*k+3]=255;
        if(!r&&(!a||sea))continue;
        const edge=!u||!v||u===n||v===n;
        if(!edge&&(step<92||u%4&&v%4))continue;
        marks.push({x:x+step*u/n,y:y+step*v/n,z:r?s.via:s.z,r,edge});
      }
      pen.putImageData(pixels,0,0);ctx.drawImage(tmp,x,y,step,step);
      ctx.strokeStyle='#afc9df57';ctx.strokeRect(x,y,step,step);
      ctx.fillStyle='#cee3eb';ctx.font='11px monospace';ctx.textAlign='left';
      ctx.fillText(g.ref??String.fromCharCode(65+i%nx)+(1+Math.floor(i/nx)),x+4,y+12);
    }
    const used=new Set();
    ctx.textAlign='center';ctx.font='bold 12px monospace';
    for(const p of marks.sort((a,b)=>b.edge-a.edge)){
      const x=Math.max(23,Math.min(nx*step-23,p.x)),y=Math.max(15,Math.min(ny*step-6,p.y-4));
      const i=Math.round(x/49),j=Math.round(y/23),key=i+j*1000;
      if(used.has(key))continue;
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)used.add(key+a+1000*b);
      ctx.fillStyle='#091e31ed';ctx.fillRect(x-21,y-12,42,16);
      ctx.fillStyle=p.r?road:water;ctx.fillText(fmt(p.z),x,y);
    }
  }
  function inspect(e){
    const {left,top}=canvas.getBoundingClientRect(),x=(e.clientX-left)/step,y=(e.clientY-top)/step;
    const c=Math.floor(x),r=Math.floor(y),g=tiles[c+r*nx];
    if(!g||c>=nx){note.textContent='Posició lliure';return}
    const n=g.nx,k=gridIndex(g,Math.round((x-c)*n),Math.round((y-r)*n));
    let best=null,dist=Infinity;
    for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
      const l=k+j*(n+1)+i;
      if(l<0||l>=(n+1)**2||Math.abs(l%(n+1)-k%(n+1))>4)continue;
      const s=sample(g,l),d=i*i+j*j;
      if(d<dist&&(s.wet&&layer.value!=='road'||s.via!=null&&layer.value!=='water')){best=s;dist=d}
    }
    const s=best??sample(g,k);
    note.textContent=(g.ref??String.fromCharCode(65+c)+(r+1))+' · '+[
      s.wet?'Aigua '+fmt(s.z)+' mm':'',s.via!=null?'Via '+fmt(s.via)+' mm':'',
      !s.wet&&s.via==null?'Superfície '+fmt(s.z)+' mm':''
    ].filter(Boolean).join(' · ');
  }
  canvas.onpointermove=canvas.onclick=inspect;
  $('bpOpen').onclick=$('mixCotes').onclick=()=>{
    ({tiles,nx,ny}=read());
    if(tiles.length!==nx*ny)return;
    zoom=1;dialog.showModal();note.textContent='Toca el plànol per consultar una cota.';draw();
    box.scrollTo(0,0);
  };
  $('bpClose').onclick=()=>dialog.close();
  dialog.onclose=()=>{tiles=null;canvas.width=canvas.height=1};
  layer.onchange=draw;
  for(const d of [1,-1])$(d>0?'bpPlus':'bpMinus').onclick=()=>{
    const x=(box.scrollLeft+box.clientWidth/2)/step,y=(box.scrollTop+box.clientHeight/2)/step;
    zoom=Math.max(1,Math.min(6,zoom+d));draw();
    box.scrollTo(x*step-box.clientWidth/2,y*step-box.clientHeight/2);
  };
  new ResizeObserver(()=>{if(tiles&&dialog.open)draw()}).observe(box);
}
