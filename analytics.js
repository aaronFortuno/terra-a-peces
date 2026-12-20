// Només categories tancades. Descartem també la URL, el títol i el referent
// que proposa el client d'Umami abans d'enviar cap esdeveniment.
const page={website:'11c51a64-4d72-4216-b076-bec2f469799b',hostname:'terra.ortogra.fi',title:'Terra a peces',url:'/'};
const categories={
  genera_tauler:['local','regional','continental'],
  edita_paisatge:['paint','river','road'],
  descarrega:['json','stl','3mf','zip','html'],
  visita_guiada:['inici','final']
};
function allowed(){
  if(typeof window==='undefined'||location.protocol!=='https:'||location.hostname!==page.hostname||
      navigator.doNotTrack==='1'||window.doNotTrack==='1'||navigator.globalPrivacyControl)return false;
  try{return !localStorage.getItem('umami.disabled')}catch{return false}
}
export function payload(type,event){
  if(type!=='event'||!event)return false;
  const {name,data}=event;
  if(name===undefined)return {...page};
  if(typeof name!=='string'||!Object.hasOwn(categories,name)||!categories[name].includes(data?.tipus))return false;
  return {...page,name,data:{tipus:data.tipus}};
}
export function track(name,tipus){
  if(!allowed()||!payload('event',{name,data:{tipus}}))return;
  try{window.umami?.track?.(name,{tipus})?.catch?.(()=>{})}catch{/* Opcional. */}
}
if(allowed()){
  window.terraBeforeSend=(type,event)=>allowed()&&payload(type,event);
  const script=document.createElement('script');
  script.src='https://maquestria.tail72bc84.ts.net:8443/script.js';
  script.async=true;
  script.referrerPolicy='no-referrer';
  Object.assign(script.dataset,{websiteId:page.website,domains:page.hostname,
    excludeSearch:'true',excludeHash:'true',doNotTrack:'true',beforeSend:'terraBeforeSend'});
  document.head.append(script);
}
