// Mostres del riu i de la calçada en coordenades locals de la peça.
// Cada tauler té dues fileres de contacte en sec, una a cada extrem.
const thickness=.96,clearance=1;
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const cell=(x,y,n)=>Math.round(y)*(n+1)+Math.round(x);

export function crossings(samples,n,wet,z,radius,plans){
  const anchors=[],start=plans.length;
  const at=i=>cell(...samples[i],n);
  for(let i=1;i<samples.length-1;i++){
    if(!wet[at(i)])continue;
    const first=i;
    while(i+1<samples.length-1&&wet[at(i+1)])i++;
    const [x,y]=samples[Math.floor((first+i)/2)];
    const a=samples[Math.max(0,first-4)],b=samples[Math.min(samples.length-1,i+4)];
    const vertical=Math.abs(b[1]-a[1])>=Math.abs(b[0]-a[0]);
    const half=Math.max(1,Math.round(radius*n/50));
    const center=Math.round(vertical?x:y),mid=Math.round(vertical?y:x);
    const key=(s,w)=>vertical?cell(center+w,s,n):cell(s,center-w,n);
    const river=s=>{
      for(let w=-half;w<=half;w++)if(wet[key(s,w)])return true;
      return false;
    };
    let lo=mid,hi=mid;
    while(lo>0&&(river(lo)||river(lo+1)))lo--;
    while(hi<n&&(river(hi)||river(hi-1)))hi++;
    const box=vertical?[center-half,lo,center+half,hi]:[lo,center-half,hi,center+half];
    const [l,t,r,d]=box;
    const overlaps=plans.some(({box:[L,T,R,D]})=>l<=R+2&&r>=L-2&&t<=D+2&&d>=T-2);
    // No envaïm cap vora compartida ni cobrim un estany amb un voladís llarg.
    const fits=lo>=3&&hi<=n-3&&center-half>=3&&center+half<=n-3&&
      !river(lo-1)&&!river(hi+1)&&(hi-lo-2)*50/n<=12&&[samples[first],samples[i]].every(p=>Math.abs(p[vertical?0:1]-center)<=half);
    if(fits&&!overlaps){
      plans.push({key,box,lo,hi,half,vertical,center});
    }else{
      for(let j=first;j<=i;j++)anchors.push([j,z[at(j)]]);
    }
  }
  // Un cop localitzats tots els passos, redrecem la tangent de cada accés.
  // El traçat corregit no ha de crear un segon gual durant la detecció.
  for(const {lo,hi,vertical,center,half} of plans.slice(start)){
    for(let j=1;j<samples.length-1;j++){
      const point=samples[j],s=point[vertical?1:0],w=vertical?0:1;
      const margin=Math.max(0,lo-s,s-hi);
      const weight=(1-smooth((margin-2)*50/n/8))*smooth(Math.min(j,samples.length-1-j)/10);
      if(Math.abs(point[w]-center)<half+margin+1)point[w]+=(center-point[w])*weight;
    }
  }
  return anchors;
}

export function approach(plans,n,z,wet,mask,distance,grade,radius){
  const pitch=50/n;
  for(const plan of plans){
    const {lo,hi,half,key,box:[l,t,r,b],vertical,center}=plan;
    let high=-Infinity;
    for(let s=lo;s<=hi;s++)for(let w=-half;w<=half;w++){
      const k=key(s,w);
      if(wet[k])high=Math.max(high,z[k]);
    }
    const mid=key(Math.round((lo+hi)/2),0);
    plan.level=Math.fround(Math.max(high+thickness+clearance,grade[mid]+.38));
    plan.gap=Math.fround(plan.level-thickness)-high;
    // Transició cúbica fins a la rasant comuna als dos estreps. La influència
    // arriba a zero als ports encara que el pont quedi a prop d'una junta.
    for(let y=1;y<n;y++)for(let x=1;x<n;x++){
      const k=y*(n+1)+x,across=Math.abs((vertical?x:y)-center);
      const along=vertical?Math.max(t-y,y-b,0):Math.max(l-x,x-r,0);
      if(wet[k]||along===0||along*pitch>=10||across>half+along+4)continue;
      const edge=Math.min(x,y,n-x,n-y);
      const ramp=1-smooth(Math.max((along-1)*pitch/9, (along-1)/(edge+along-1)));
      const lateral=1-smooth((distance[k]-radius)/2.6);
      const mouth=1-smooth((across-half)*pitch/1.5);
      const strength=ramp*Math.max(lateral,mouth*(1-smooth((along-1)/5)));
      if(!strength)continue;
      z[k]+=(plan.level-z[k])*strength;
      if(across<=half&&along<=2)mask[k]=1;
    }
  }
  // Reservem els estreps després de les rampes perquè un segon pont no
  // desplaci els punts compartits. Mantenim íntegra la llera sota el tauler.
  for(const {lo,hi,half,key,level} of plans){
    for(let s=lo;s<=hi;s++)for(let w=-half;w<=half;w++){
      const k=key(s,w),end=Math.min(s-lo,hi-s);
      if(wet[k])continue;
      z[k]=end===0?level:end===1?level-thickness:Math.min(z[k],level-thickness-.45);
      mask[k]=1;
    }
  }
}

// La superfície comuna s'empalma amb la calçada. Als estreps substituïm
// la cara de contacte pel tauler, sense parets internes ni sòlids superposats.
export function bridgeSurface(plans,positions,nx){
  const vertices=[],faces=[],contacts=new Set(),offset=positions.length/3;
  const point=(k,z)=>{
    const i=offset+vertices.length/3;
    vertices.push(positions[3*k],positions[3*k+1],Math.fround(z));
    return i;
  };
  const quad=(a,b,c,d)=>{
    if(a!==b&&b!==c&&c!==a)faces.push(a,b,c);
    if(a!==c&&c!==d&&d!==a)faces.push(a,c,d);
  };
  for(const {lo,hi,half,at,level} of plans){
    let prev,under;
    for(let s=lo;s<=hi;s++){
      const top=[],bottom=[],end=Math.min(s-lo,hi-s);
      for(let w=-half;w<=half;w++){
        const k=at(s,w);
        top.push(end===0?k:point(k,level));
        bottom.push(end<=1?k:point(k,level-thickness));
      }
      if(prev){
        const m=2*half;
        for(let j=0;j<m;j++){
          quad(prev[j],top[j],top[j+1],prev[j+1]);
          if(s===lo+1||s===hi){
            const k=Math.min(at(s-1,j-half),at(s,j-half),at(s-1,j+1-half),at(s,j+1-half));
            contacts.add(k-Math.floor(k/(nx+1)));
          }else quad(under[j],under[j+1],bottom[j+1],bottom[j]);
        }
        quad(prev[0],under[0],bottom[0],top[0]);
        quad(prev[m],top[m],bottom[m],under[m]);
      }
      prev=top;under=bottom;
    }
  }
  return {vertices,faces,contacts};
}
