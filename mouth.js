import {sea} from './land.js';

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;

// El costat comú queda definit pel tipus de desembocadura, sense cap
// dependència de la llavor. Els altres tres costats de cada peça es conserven.
export function planMouths(board){
  for(const path of board.routes){
    const j=path.at(-1),i=path.at(-2);
    const coast=board.tiles[j],river=board.tiles[i];
    if(board.land[j]||!['delta','estuari'].includes(coast.kind))continue;
    // Un pont, un estany o un meandre explícit mantenen el seu espai.
    if(!['riu','confluencia'].includes(river.kind)||river.links.length||river.town||
        river.summit||river.zone||coast.zone||river.lake||board.land[i]!==1)continue;
    const d=[-board.nx,1,board.nx,-1].indexOf(j-i);
    const edge=river.rim.edges[d];
    if(edge.river!==4.95||!coast.rim.edges.some(e=>e.crest<sea))continue;
    const shared={kind:coast.kind,h:edge.river,variant:coast.variant};
    river.hydro.mouth={...shared,edge:d,upper:true};
    coast.hydro.mouth={...shared,edge:(d+2)%4,upper:false};
    delete river.hydro.fan;delete coast.hydro.fan;
  }
}

// s mesura el recorregut des de la junta (negatiu riu amunt) i q la
// distància transversal. Les tres lleres del delta comparteixen rasant.
export function mouthSurface(t,base,noise){
  const {kind,h,edge,upper,variant}=t.hydro.mouth;
  const delta=kind==='delta',phase=t.seed%239+variant*17;
  const sign=noise(phase,41)>0?1:-1;
  const skew=t.revision>=48?noise(phase,13):0;
  const fan=t.revision>=48?noise(phase,79):0;
  const reach=t.revision>=48?noise(phase,21):0;
  return (u,v)=>{
    const ground=base(u,v);
    const d=edge%2?u:v;
    const s=(upper?-1:1)*(edge===0||edge===3?d:1-d);
    const q=(edge%2?v:u)-.5;
    const lateral=Math.abs(q);
    if(lateral>=.5||s<=-.39||s>=.92)return ground;
    const head=smooth((s+.39)/.14);
    const taper=smooth(Math.abs(s)/.22)*smooth((s+.26)/.14);
    const grain=noise(16*s+phase,18*q)+.42*noise(31*q,33*s+phase);
    const swell=noise(5*s,phase+7*q)+.24*grain;
    const z=mix(h,sea,smooth(s/.36));
    const spread=smooth((s+.265)/.265);
    const drift=taper*(.024*noise(phase,s*8)+.018*Math.sin(13*s+phase)+.095*skew*Math.sin(s*5));
    const offshore=smooth(s/.48);
    let distance;
    if(delta){
      const offset=.151*spread+(.099+.053*fan)*offshore;
      const arm=.025+.006*taper*noise(phase+2,11*s);
      const left=q+offset+drift+.047*offshore*Math.sin(11*s+phase);
      const right=q-offset+drift-.041*offshore*Math.sin(9*s+phase);
      const center=q-drift-.025*offshore*sign;
      distance=Math.min(Math.abs(left)-arm,Math.abs(right)-arm,
        Math.abs(center)-.034+.006*taper*noise(phase+4,s*9));
    }else{
      const width=.034+.094*spread+(.154+.092*fan)*offshore+.019*swell*taper;
      distance=Math.abs(q+drift+.044*sign*offshore)-width;
    }
    // A l'entrada, fonem el tram natural i les bifurcacions.
    if(upper&&ground[1]&&s<-.265)return ground;
    if(distance<=0&&s>=-.265&&lateral<.403&&s<.51)return [z,true];
    const bank=smooth(distance/.046);
    const lip=.532+.067*Math.sin(18*q+phase)+.073*swell-.53*q*q;
    const plain=(delta?lip-s:.38+.086*swell+.29*lateral-s)+offshore*(.14*reach+.28*skew*q);
    const boundary=smooth((plain+.046)/.1);
    // Aiguamolls als interfluvis del delta i a les ribes de l'estuari.
    // Les llacunes són planes a la cota del mar. Un cordó de sediments
    // les separa de la llera, amb vegetació baixa a les clapes més altes.
    const patch=noise(8*s+phase,q*9)+.38*grain;
    const marsh=smooth((s-.05)/.12)*smooth((.54-s)/.15);
    const belt=delta ? .102+.042*offshore : .284+.109*offshore;
    const across=lateral-belt+.012*grain+.016*Math.sin(22*s+phase);
    const along=s-(q*sign>0 ? .268 : .191)+.017*patch;
    const pool=Math.hypot(across/(delta ? .035 : .053),along/.099);
    const reeds=marsh*smooth((distance-.008)/.042);
    const dry=bank*(.62+.19*taper*swell)+reeds*(.48+.38*patch);
    const lag=smooth((1.12-pool+.19*grain)/.48)*smooth(distance/.021);
    const shelf=mix(z+dry,sea-.36,lag);
    // La costa sota l'aigua té una profunditat virtual per evitar que una
    // interpolació ínfima sobre la làmina creï parets rectes de terra.
    const natural=ground[1]&&ground[0]===sea?sea-.28:ground[0];
    const fringe=smooth((.5-lateral)/(.21-.094*offshore));
    const plainZ=upper?shelf:mix(sea-.27,shelf,boundary);
    const blend=head*fringe*smooth((.92-s)/.22);
    const height=mix(natural,plainZ,blend);
    return height<=sea?[sea,true]:[height,false];
  }
}
