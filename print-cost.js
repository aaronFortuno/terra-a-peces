import {tray} from './tray.js';

// Volum signat sota cada triangle i àrea exterior, en mm³ i mm².
// Integra també les cares inferiors dels ponts, ranures i gravats.
// Admet tant una malla indexada com les cares soltes de les safates.
export function measure(p,faces,start=0,end=faces?.length??p.length/3){
  let volume=0,area=0;
  for(let i=start;i<end;i+=3){
    const a=3*(faces?faces[i]:i),b=3*(faces?faces[i+1]:i+1),c=3*(faces?faces[i+2]:i+2);
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
    const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
    area+=Math.sqrt(nx*nx+ny*ny+nz*nz);
    volume+=nz*(p[a+2]+p[b+2]+p[c+2]);
  }
  return {volume:volume/6,area:area/2};
}

export function tileMeasure({positions,indices},walls,missingBand=0){
  const top=measure(positions,indices),base=measure(walls);
  return {volume:top.volume+base.volume,area:top.area+base.area+missingBand};
}

export function overviewMeasures(position,faces,count,side){
  const stride=faces.length/count;
  return Array.from({length:count},(_,i)=>{
    const m=measure(position,faces,stride*i,stride*(i+1));
    // La vista lleugera omet el fons pla a z=0.
    m.area+=side*side;
    return m;
  });
}

// El gruix és una mitjana de parets, tapa i fons. Limitem la pell al
// volum de cada sòlid per separat, també quan és una safata molt prima.
export function grams({volume,area},{shell,infill,density}){
  const skin=Math.min(volume,area*shell);
  return (skin+(volume-skin)*infill/100)*density/1000;
}

// Una sola mesura per mida. Les últimes files o columnes poden ser parcials.
export function trayModules(nx,ny,{cols,rows,side,gap,divider}){
  const modules=[];
  for(const [w,x] of [[cols,Math.floor(nx/cols)],[nx%cols,1]]){
    for(const [h,y] of [[rows,Math.floor(ny/rows)],[ny%rows,1]]){
      if(w*h*x*y)modules.push({w,h,count:x*y,shape:measure(tray(w,h,gap,divider,side))});
    }
  }
  return modules;
}

export function estimate(pieces,modules,options){
  const tiles=pieces.reduce((sum,m)=>sum+grams(m,options),0);
  const waste=tiles*options.purge/100;
  const trays=modules.reduce((sum,m)=>sum+m.count*grams(m.shape,options),0);
  const total=tiles+waste+trays;
  return {tiles,waste,trays,total,cost:total*options.price/1000};
}
