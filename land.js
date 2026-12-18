// Coordenades de la graella de nord a sud. Arestes en mm, eix Z amunt.
export const side=50, sea=4.4;
export const demo=['01112','00012','00012'];
export const island=[
  '000000000',
  '000110000',
  '011111000',
  '011121110',
  '001222110',
  '011111100',
  '011101110',
  '001000100',
  '000000000'
];
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const mix=(a,b,t)=>a+(b-a)*t;
const {sin,cos,hypot,PI}=Math;
export function codeAt(map,c,r){return [map[r][c],map[r][c+1],map[r+1][c+1],map[r+1][c]].join('')}
export function family(code){
  if(code==='0000')return 'mar';
  if(code.includes('2'))return code.includes('0')?'penya-segat':'serralada';
  const n=code.split('1').length-1;
  if(n===4)return 'plana';
  if(n===1)return 'cap';
  if(n===3)return 'cala';
  if(code[0]===code[2])return 'estret';
  return 'costa';
}
export const kinds={mar:'Mar obert',arxipelag:'Arxipèlag',illa:'Illa',cap:'Cap',badia:'Badia',cala:'Cala',costa:'Costa',platja:'Platja',serralada:'Serralada',plana:'Plana',estret:'Estret','penya-segat':'Penya-segat'};
export function board(large=false){
  const grid=(large?island:demo).map(s=>s.split(''));
  const tiles=[];
  for(let r=0;r<grid.length-1;r++)for(let c=0;c<grid[0].length-1;c++){
    const code=codeAt(grid,c,r);
    let kind=family(code);
    if(!large)kind=['cap','badia','cala','serralada','mar','arxipelag','platja','serralada'][r*4+c];
    else if(r===0&&c===6&&code==='0000')kind='arxipelag';
    else if(kind==='costa')kind=(r+c)%3===0?'badia':(r+c)%3===1?'platja':'costa';
    tiles.push({code,kind,c,r,variant:(r*7+c*3)%15+1});
  }
  return {grid,tiles,nx:grid[0].length-1,ny:grid.length-1};
}
export function options(code){
  const k=family(code);
  if(k==='mar')return ['mar','arxipelag','illa'];
  if(k==='costa')return ['costa','badia','platja'];
  return [k];
}
// A single continuous function of both corner types and distance along
// an edge. Variants change only the interior and die off with zero slope.
export function sampler({code,kind,variant}){
  const corners=[...code].map(Number),land=corners.map(v=>+(v>0)),high=corners.map(v=>+(v===2));
  const p=variant*2.39996323;
  const crest=high.map((a,i)=>a*high[(i+1)%4]);
  const dir=kind==='badia'?land.findIndex((v,i)=>v&&land[(i+1)%4]):0;
  const hash=(k)=>.5+.5*sin(p*1.7+k*34.7);
  const lobes=kind==='illa'?[[.5,.5,.31,.28]]:[
    [.29+.05*sin(p),.34+.055*cos(p),.15+.032*hash(1),.18+.04*hash(0)],
    [.69+.042*cos(p),.575+.05*sin(p),.14+.025*hash(3),.115+.025*hash(4)],
    [.38+.028*cos(p),.78+.03*sin(p),.048+.025*hash(5),.05+.02*hash(6)]
  ];
  return (u,v)=>{
    const b=16*u*(1-u)*v*(1-v),w=b*b;
    const x=smooth(u+w*.12*sin(7*v+p)),y=smooth(v+w*.11*sin(8*u-1.6*p));
    const field=q=>mix(mix(q[0],q[1],x),mix(q[3],q[2],x),y);
    const noise=.54*sin(13*u+5*v+p)*cos(10*v-2*u-p)+.26*sin(20*u-18*v+2*p)+.14*cos(37*u+23*v-p)+.06*sin(67*u-42*v+3*p);
    let d=field(land)-.5;
    const mountain=field(high);
    if(kind==='mar')return sea;
    if(kind==='arxipelag'||kind==='illa'){
      d=-.5;
      for(const [a,b,rx,ry] of lobes){
        const f=1-hypot((u-a)/rx,(v-b)/ry)+.28*noise;
        d=Math.max(d,f*.61);
      }
    }else{
      d+=w*(.115*noise+.065*sin(p+v*5));
      if(kind==='cap')d+=w*(.33+.14*hash(8));
      if(kind==='cala')d+=w*(.025+.15*hash(4));
      if(kind==='badia'){
        const t=[u,v,1-u,1-v][dir],a=t-.5-.065*sin(p);
        d-=w*(.55+1.35*hash(3))*Math.exp(-a*a/(.021+.042*hash(7)));
      }
      if(kind==='platja')d+=.065*w*cos(4*u+2*v+p);
      if(kind==='estret')d-=.23*w;
    }
    if(d<=0)return sea;
    const beach=kind==='platja'||kind==='badia';
    const hill=.55+.65*hash(1);
    const z=sea+1.95*smooth(d/.48)+w*smooth(d/.26)*hill*(.55+noise);
    // A ridge reaches its neighbour at a shared saddle. Bend and branch it
    // inside the tile, while preserving the heights on all four sides.
    const saddle=sin(PI*u)**2*mix(crest[0],crest[2],y)+sin(PI*v)**2*mix(crest[3],crest[1],x);
    const ridge=1-Math.abs(sin((u*1.35-v*.88)*PI+p+1.3*noise));
    const ledge=1-Math.abs(cos((u*2.36+v*1.94)*PI-2*p+.8*noise));
    const base=mountain**1.25*(11.2-3.1*saddle);
    const peak=base+w*mountain*(1.25+6.5*ridge+3.1*ledge+3.2*noise)+
      w*mountain*(1-mountain)*(7+8*ridge);
    const dune=beach?-.75*w*smooth(d/.18)*(1-smooth((d-.18)/.36)):0;
    return sea+Math.max(.0005,z-sea+dune+peak*smooth(d/.15));
  };
}
export function surface(tile,n){
  const sample=sampler(tile),data=new Float32Array((n+1)**2);
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)data[j*(n+1)+i]=sample(i/n,j/n);
  return data;
}
