/*! Adaptació de src/export.js de Relleu Obert
MIT License

Copyright (c) 2026 Relleu Obert contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
import {Zip,ZipDeflate,strToU8,ZipPassThrough} from 'fflate';
import {planAMS,coverage,choosePalette,validCapacity,defaultCapacity} from './ams.js';
import {skin} from './cover.js';
import {fittedGeometry} from './tray-block.js';
import {geometry,region,regions} from './mesh.js';
import {printParts} from './print-parts.js';
import {heightBands,planBase,standardLayers,guidance,windowText,inkReport,inkOptions,hasInk} from './print-height.js';
import {serialize} from './composition.js';
import {printProfile,protectedTypes,keepSand,namesFor} from './filaments.js';
import {matteName,spoolLabel} from './matte.js';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
function writeMesh(xml,part,id,index){
  xml.push(`<object id="${id}" name="${esc(part.name)}" type="model" pid="1" pindex="${index}"><mesh><vertices>`);
  for(let i=0;i<part.vertices.length;i+=3)
    xml.push(`<vertex x="${part.vertices[i].toFixed(6)}" y="${part.vertices[i+1].toFixed(6)}" z="${part.vertices[i+2].toFixed(6)}"/>`);
  xml.push('</vertices><triangles>');
  for(let i=0;i<part.faces.length;i+=3)
    xml.push(`<triangle v1="${part.faces[i]}" v2="${part.faces[i+1]}" v3="${part.faces[i+2]}"/>`);
  xml.push('</triangles></mesh></object>');
}
const bambuPart=(part,id,extruder)=>`<part id="${id}" subtype="normal_part"><metadata key="name" value="${esc(part.name)}"/><metadata key="extruder" value="${extruder}"/><metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/></part>`;


const headers={'[Content_Types].xml':strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="application/octet-stream"/><Default Extension="json" ContentType="application/json"/></Types>'),'_rels/.rels':strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')};
import {perPlate,sideOf} from './sizes.js';
const bed=256,pitch=bed*1.2;
const code=t=>t.c<26?String.fromCharCode(65+t.c)+(t.r+1):'C'+(t.c+1)+'-F'+(t.r+1);

// Fins a 4 × 4 cel·les per placa. Un bloc és un objecte amb diverses parts.
// Els blocs independents comparteixen placa amb 4 mm de separació.
export function plateLayout(board,cols,rows,groove=false){
  const side=sideOf(board),limit=perPlate(board);
  if(cols>limit||rows>limit)throw Error('El bloc no cap en una placa de 256 mm.');
  const groups=new Map(),across=Math.floor(limit/cols)*cols,down=Math.floor(limit/rows)*rows;
  for(const area of regions(board,cols,rows,groove)){
    const col=Math.floor(area.c/across),row=Math.floor(area.r/down);
    const key=col+','+row;
    if(!groups.has(key))groups.set(key,[]);
    const x=(area.c%across)*side+4*((area.c%across)/cols);
    const y=(area.r%down)*side+4*((area.r%down)/rows);
    groups.get(key).push({area,x,y,name:code(area.tiles[0])+(area.tiles.length>1?'-'+code(area.tiles.at(-1)):'')});
  }
  const plates=Array.from(groups.values()),columns=Math.ceil(Math.sqrt(plates.length));
  plates.forEach((blocks,i)=>{
    const width=Math.max(...blocks.map(b=>b.x+b.area.cols*side)),height=Math.max(...blocks.map(b=>b.y+b.area.rows*side));
    for(const block of blocks){
      block.x+=i%columns*pitch+(bed-width)/2;
      block.y=-Math.floor(i/columns)*pitch+(bed+height)/2-block.y-block.area.rows*side;
    }
  });
  return plates;
}

// Comprimeix l'XML a mesura que s'escriu per no duplicar-lo sencer en memòria.
export async function bambuProject(board,cols,rows,groove=false,onProgress=()=>{},counts,slotsAvailable=defaultCapacity,spec,layers=spec??standardLayers){
  const profile=printProfile(board);
  if(!profile.auto){
    const plates=plateLayout(board,cols,rows,groove);
    if(cols*rows===1&&hasInk(board.tiles[0]))for(const blocks of plates){
      const bands=blocks.map(t=>counts?.[t.area.r*board.nx+t.area.c]?.bands??heightBands(geometry(t.area)));
      const {base,masks}=planBase(bands,profile,slotsAvailable,layers,false);
      const {ink}=inkReport(masks,profile.colors,base,slotsAvailable,layers,true);
      for(const b of blocks)b.ink=ink;
    }
    return project(board,plates,profile,onProgress);
  }
  const plan=planAMS(board,cols,rows,groove,profile,counts,slotsAvailable,spec);
  const chunks=[],archive=new Zip((err,chunk)=>{if(err)throw err;chunks.push(chunk)});
  const put=(name,bytes)=>{const entry=new ZipPassThrough(name);archive.add(entry);entry.push(bytes,true)};
  const guide=['Lot;Filaments en ordre;Plaques;Peces'];
  const notes=[];
  let offset=0;
  for(const [i,lot] of plan.lots.entries()){
    if(!lot.reports&&cols*rows===1&&hasInk(board.tiles[0])&&lot.colors.length<=slotsAvailable){
      const slots=lot.order;
      for(const blocks of lot.plates){
        const used=blocks.reduce((m,b)=>b.selected.reduce((a,s)=>a|1<<slots.indexOf(s),m),0);
        for(const b of blocks)b.ink=inkOptions(lot.colors,b.localBase,used,layers)[0];
      }
    }
    const blob=await project(board,lot.plates,lot,(p,n,j,k)=>onProgress(offset+p,plan.plates,j,k));
    if(plan.lots.length===1)return blob;
    offset+=lot.plates.length;
    const name='lot-'+String(i+1).padStart(2,'0')+({auto:'-automatic',swap:'-pauses',review:'-revisa'}[lot.kind]??'');
    put(name+'.3mf',new Uint8Array(await blob.arrayBuffer()));
    if(lot.reports)notes.push(name+'\n'+lot.colors.map((c,i)=>'F'+(i+1)+' '+spoolLabel(c)).join('\n')+'\n'+plateGuide(lot.reports,lot.plates));
    guide.push([name,lot.colors.join(' '),lot.plates.length,lot.items.map(t=>t.name).join(' ')].join(';'));
  }
  put('filaments.csv',strToU8(guide.join('\r\n')));
  if(notes.length)put('capes.txt',strToU8(notes.join('\n\n')));
  put('composicio.json',strToU8(serialize(board)));
  archive.end();return new Blob(chunks,{type:'application/zip'});
}
function commonPalette(board,source,count,beach,capacity,limit){
  if(!source.auto)return {profile:source,merged:[]};
  const priorities=protectedTypes(board,source).slice(0,capacity);
  const choice=choosePalette(count,source,priorities,beach&&keepSand(board,source),!limit,capacity);
  const slots=choice.selected.sort((a,b)=>a-b);
  const profile={colors:slots.map(i=>source.colors[i]),assignments:choice.assignments.map(i=>slots.indexOf(i)),base:slots.indexOf(choice.base)};
  profile.names=namesFor(profile);
  return {profile,merged:choice.merged};
}

// Un sol conjunt de bobines per a tota la regió. El recompte es fa sobre
// la malla unida, que pot tenir colors diferents dels de les peces soltes.
export async function bambuBlock(board,area,size,capacity=defaultCapacity,limit=true,confirmColors=()=>true,spec=standardLayers){
  if(!validCapacity(capacity))throw Error('Capacitat de la impressora invàlida.');
  const source=printProfile(board);
  let profile=source;
  const lower=source.colors.length===1?0:skin;
  let prepared=fittedGeometry(area,size,lower);
  if(source.auto){
    const {count,beach}=coverage(prepared,lower);
    profile=commonPalette(board,source,count,beach,capacity,limit).profile;
    if(profile.colors.length===1)prepared=fittedGeometry(area,size);
  }
  if(profile.colors.length>capacity){
    const {report,base}=planBase([heightBands(prepared,lower)],profile,capacity,spec,source.auto);
    if(report.status!=='auto'&&!confirmColors(profile.colors.length,report))return null;
    profile={...profile,base,reports:[report]};
  }
  const name=code(area.tiles[0])+'-'+code(area.tiles.at(-1))+' B1';
  const offset=(bed-size.width)/2;
  const fit={model:'B1',c:area.c,r:area.r,cols:2,rows:2,groove:area.groove,...size,colors:profile.colors,assignments:profile.assignments,base:profile.base??profile.assignments[0]};
  return project(board,[[{area,x:offset,y:offset,name,prepared}]],profile,()=>{},fit);
}

// El lot es calcula amb els mostreigs del visor. En exportar, cada objecte
// torna a passar pel mateix camí 1 × 1 que les peces soltes del tauler.
export function lotPlan(board,indices,capacity=defaultCapacity,limit=true,samples,spec=standardLayers){
  if(!validCapacity(capacity))throw Error('Capacitat de la impressora invàlida.');
  const ids=[...indices].sort((a,b)=>a-b);
  if(!ids.length||new Set(ids).size!==ids.length||ids.some(i=>!Number.isInteger(i)||!board.tiles[i]))
    throw Error('Tria peces diferents del tauler.');
  if(ids.length>perPlate(board)**2)throw Error('Les peces no caben en una sola placa.');
  const source=printProfile(board),count=source.assignments.map(()=>0);
  let beach=false;
  const bands=[];
  for(const i of ids){
    const g=samples?.[i]?.bands?null:geometry(board.tiles[i]);
    const sample=samples?.[i]??coverage(g);
    bands.push(sample.bands??heightBands(g));
    sample.count.forEach((v,k)=>count[k]+=v);
    beach||=sample.beach;
  }
  const {profile,merged}=commonPalette(board,source,count,beach,capacity,limit);
  const {masks,base}=planBase(bands,profile,capacity,spec,source.auto);
  const report=inkReport(masks,profile.colors,base,capacity,spec,hasInk(board.tiles[ids[0]]));
  profile.base=base;
  const side=sideOf(board),step=side+4,cols=Math.ceil(Math.sqrt(ids.length)),rows=Math.ceil(ids.length/cols);
  const left=(bed-cols*step+4)/2,depth=rows*step-4;
  // Reservem marge posterior per a la torre quan hi caben les peces
  // i encara queden 5 mm al davant. El laminador en decideix la mida.
  let bottom=(bed-depth)/2;
  if(profile.colors.length>1&&depth+5+33<=bed)bottom=Math.min(bottom,bed-depth-33);
  const items=ids.map((i,k)=>({i,name:code(board.tiles[i]),x:left+k%cols*step,y:bottom+(rows-1-Math.floor(k/cols))*step}));
  return {items,side,bed,profile,merged,count,report};
}

export async function bambuLot(board,indices,capacity,limit,samples,onProgress=()=>{},spec=standardLayers){
  const {items,side,profile,report}=lotPlan(board,indices,capacity,limit,samples,spec);
  const plate=items.map(({i,...slot})=>({...slot,area:region(board,i,1,1)}));
  const lot={side,items,colors:profile.colors,assignments:profile.assignments,base:profile.base??profile.assignments[0]};
  return project(board,[plate],{...profile,reports:[report]},onProgress,null,lot);
}

const plateGuide=(reports,plates)=>reports.map((r,i)=>{
  const rows=plates[i],merged=rows.filter(t=>t.merged?.length).map(t=>t.name);
  return 'Placa '+(i+1)+' · '+rows.map(t=>t.name).join(', ')+
    (rows[0].localBase!=null?' · Base F'+(rows[0].localBase+1):'')+
    (merged.length?'\nColors reduïts · '+merged.join(', '):'')+
    '\n'+guidance(r)+'\nCapes per filament\n'+windowText(r);
}).join('\n\n');

export function localPlate(lot,p){
  const grid=Math.ceil(Math.sqrt(lot.plates.length));
  return lot.plates[p].map(t=>({...t,x:t.x-p%grid*pitch,y:t.y+Math.floor(p/grid)*pitch}));
}
export function bambuPlate(board,lot,p,onProgress=()=>{}){
  const blocks=localPlate(lot,p);
  return project(board,[blocks],{...lot,reports:[lot.reports[p]]},onProgress);
}

async function project(board,plates,profile,onProgress,fit,lot){
  const {colors,names}=profile;
  const chunks=[],zip=new Zip((err,bytes)=>{if(err)throw err;chunks.push(bytes)});
  function entry(name){
    const stream=new ZipDeflate(name,{level:3});
    zip.add(stream);return stream;
  }
  const put=(name,bytes)=>entry(name).push(bytes,true);
  for(const [name,bytes] of Object.entries(headers))put(name,bytes);
  put('Metadata/composicio.json',strToU8(serialize(board)));
  if(fit)put('Metadata/bloc.json',strToU8(JSON.stringify(fit)));
  if(lot)put('Metadata/lot.json',strToU8(JSON.stringify(lot)));
  if(profile.reports)put('Metadata/capes.txt',strToU8(colors.map((c,i)=>'F'+(i+1)+' '+spoolLabel(c)).join('\n')+'\n\n'+plateGuide(profile.reports,plates)));
  // GFA01 identifica Bambu PLA Matte a totes les màquines. El perfil de
  // procés i el broquet els tria Studio segons la impressora de l'usuari.
  const shades=colors.map(matteName);
  const config={printable_area:['0x0','256x0','256x256','0x256'],filament_colour:colors.map(c=>c.toUpperCase()),
    filament_ids:shades.map(name=>name?'GFA01':''),
    filament_vendor:shades.map(name=>name?'Bambu Lab':''),
    filament_type:colors.map(()=>'PLA'),filament_settings_id:colors.map(()=>'')};
  // Bambu Studio 2.9 necessita les llistes de perfils i purgues completes
  // en importar per CLI. Els identificadors buits deixen triar el perfil local.
  if(fit||lot||profile.reports)Object.assign(config,{
    printable_height:'256',different_settings_to_system:Array(colors.length+2).fill(''),
    print_settings_id:'',printer_model:'',printer_settings_id:'',
    filament_diameter:colors.map(()=>'1.75'),nozzle_diameter:['0.4'],
    wipe_tower_x:plates.map(()=>'15'),wipe_tower_y:plates.map((rows,i)=>
      rows.some(t=>t.y+Math.floor(i/Math.ceil(Math.sqrt(plates.length)))*pitch+sideOf(board)*t.area.rows>215)?'227':'220'),
    flush_volumes_vector:Array(colors.length*2).fill('140'),
    flush_volumes_matrix:colors.flatMap((_,i)=>colors.map((_,j)=>i===j?'0':'280')),
    version:'02.09.02.65'
  });
  put('Metadata/project_settings.config',strToU8(JSON.stringify(config)));
  const stream=entry('3D/3dmodel.model');
  let lines=[];
  const flush=()=>{stream.push(strToU8(lines.join('\n')+'\n'),false);lines=[]};
  const xml={push(...rows){lines.push(...rows);if(lines.length>=2048)flush()}};
  xml.push('<?xml version="1.0" encoding="UTF-8"?>','<model unit="millimeter" xml:lang="ca" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">',
    '<metadata name="Title">Terra a peces</metadata>','<metadata name="Application">BambuStudio-02.00.00.00</metadata>','<metadata name="BambuStudio:3mfVersion">1</metadata>','<metadata name="Designer">Terra a peces</metadata>',
    '<resources><basematerials id="1">');
  colors.forEach((c,i)=>xml.push('<base name="'+names[i]+(shades[i]?' · Bambu PLA Matte '+shades[i]:'')+'" displaycolor="'+c.toUpperCase()+'FF"/>'));
  xml.push('</basematerials>');
  const objects=[],settings=[],build=[];
  let next=2,instance=1;
  for(const [i,blocks] of plates.entries()){
    const instances=[];
    for(const [j,{area,x,y,name,local,localBase,prepared,ink}] of blocks.entries()){
      await onProgress(i+1,plates.length,j+1,blocks.length);
      const ids=[],parts=[];
      const current=local?{colors,names,assignments:local,base:localBase}:profile;
      for(const part of printParts(area,{...current,ink:profile.reports?.[i].ink??ink},prepared)){
        const id=next++;
        writeMesh(xml,part,id,part.id);
        parts.push(bambuPart(part,id,part.id+1));ids.push(id);
      }
      const assembly=next++;
      xml.push('<object id="'+assembly+'" name="'+name+'" type="model"><components>');
      for(const id of ids)xml.push('<component objectid="'+id+'"/>');
      xml.push('</components></object>');
      build.push('<item objectid="'+assembly+'" transform="1 0 0 0 1 0 0 0 1 '+x.toFixed(6)+' '+y.toFixed(6)+' 0" printable="1"/>');
      objects.push('<object id="'+assembly+'"><metadata key="name" value="'+name+'"/><metadata key="extruder" value="'+((current.base??current.assignments[0])+1)+'"/>'+parts.join('')+'</object>');
      instances.push('<model_instance><metadata key="object_id" value="'+assembly+'"/><metadata key="instance_id" value="0"/><metadata key="identify_id" value="'+(instance++)+'"/></model_instance>');
    }
    settings.push('<plate><metadata key="plater_id" value="'+(i+1)+'"/><metadata key="plater_name" value="'+blocks[0].name+'"/><metadata key="locked" value="false"/>'+instances.join('')+'</plate>');
  }
  xml.push('</resources><build>',...build,'</build></model>');flush();stream.push(new Uint8Array(),true);
  put('Metadata/model_settings.config',strToU8(['<?xml version="1.0" encoding="UTF-8"?>','<config>',...objects,...settings,'</config>'].join('\n')));
  zip.end();
  return new Blob(chunks,{type:'model/3mf'});
}
