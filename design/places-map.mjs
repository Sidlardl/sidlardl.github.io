const style = 'https://tiles.openfreemap.org/styles/positron';
const darkStyle = 'https://tiles.openfreemap.org/styles/dark';
const coordinates = ({lat, lon}) => [lon,lat];

// Group overlapping targets in the current view without moving their stored coordinates.
export function overlappingPrivatePins(entries, project) {
 const groups = new Map();
 const privatePins = entries.filter(entry=>entry.private);
 if(!privatePins.length)return groups;
 const publicPins = entries.filter(entry=>!entry.private).map(entry=>({id:entry.id,...project(coordinates(entry))}));
 for(const entry of privatePins){
  const point=project(coordinates(entry));
  let nearest, nearestDistance=44**2;
  for(const pin of publicPins){
   const distance=(pin.x-point.x)**2+(pin.y-point.y)**2;
   if(distance<nearestDistance){nearest=pin;nearestDistance=distance;}
  }
  if(!nearest)continue;
  if(!groups.has(nearest.id))groups.set(nearest.id,[]);
  groups.get(nearest.id).push(entry);
 }
 return groups;
}

export function stylePlacesMap(map,{quiet=false}={}) {
 const surfaceColors = [
  ['background','background','#f5f7f2'],
  ['water','fill','#b8dce2'],
  ['park','fill','#dbe9d1'],
  ['landcover_wood','fill','#cedfc8'],
  ['landuse_residential','fill','#edf0eb']
 ];
 const roadColors = [
  ['highway_minor',['interpolate',['linear'],['zoom'],11,'#c7d0c8',14,'#acb9b0']],
  ['highway_major_casing','#96a59a'],
  ['highway_motorway_casing','#82958a'],
  ['highway_motorway_bridge_casing','#82958a'],
  ['highway_major_subtle','#9eada1'],
  ['highway_motorway_subtle','#93a597']
 ];
 if(quiet){
  for(const entry of roadColors)entry[1]={
   highway_minor:'#d4ded7',highway_major_casing:'#bfcec4',highway_motorway_casing:'#adc2b6',
   highway_motorway_bridge_casing:'#adc2b6',highway_major_subtle:'#bfcec4',highway_motorway_subtle:'#b3c5bb'
  }[entry[0]];
 }
 for(const [id,type,color] of [...surfaceColors,...roadColors.map(([id,color])=>[id,'line',color])]){
  if(map.getLayer(id)?.type===type)map.setPaintProperty(id,type+'-color',color);
 }

 const labels = [
  ['label_other',8,10.5,12,12.5],
  ['label_village',7,11,11,13.5],
  ['label_town',7,13,11,15.5],
  ['label_city',4,12,7,14,11,19],
  ['label_city_capital',4,13,7,15,11,21],
  ['highway-name-major',13,13.5,16,15],
  ['highway-name-minor',13,13,16,14.5]
 ];
 for(const [id,...stops] of labels){
  if(map.getLayer(id)?.type!=='symbol')continue;
  map.setLayoutProperty(id,'text-size',['interpolate',['linear'],['zoom'],...stops]);
  map.setPaintProperty(id,'text-color','#253b32');
  map.setPaintProperty(id,'text-halo-color','#f8faf6');
 }
}

export async function createPlacesMap(container, center, t, onFailure, {experience,dark=false,icon}={}) {
 const {Map: MapLibre, Marker, Popup, NavigationControl, AttributionControl, LngLatBounds} =
  await import('./vendor/maplibre/maplibre-gl.mjs');
 const map = new MapLibre({
  container, style:dark?darkStyle:style, center:coordinates(center), zoom:12, maxZoom:19,
  scrollZoom:false, dragRotate:false, pitchWithRotate:false, renderWorldCopies:false,
  attributionControl:false,
  locale:{'NavigationControl.ZoomIn':t('Vergrößern'),'NavigationControl.ZoomOut':t('Verkleinern'),
   'Popup.Close':t('Schließen')}
 });
 const markers = new Map();
 let popup, popupId, device, disposed = false, privateGroups = new Map();
 function groupPins(){
  privateGroups=overlappingPrivatePins([...markers.values()].map(({entry})=>entry),point=>map.project(point));
  const grouped=new Set([...privateGroups.values()].flat().map(entry=>entry.id));
  const occupied=[];
  const bounds=container.getBoundingClientRect();
  const ordered=[...markers.values()].sort((a,b)=>Number(b.entry.id===popupId)-Number(a.entry.id===popupId)||
   Number(!!b.entry.priceLabel)-Number(!!a.entry.priceLabel)||Number(!!b.entry.private)-Number(!!a.entry.private));
  for(const {entry,button,price} of ordered){
   button.hidden=grouped.has(entry.id);
   if(!experience||button.hidden)continue;
   const {x,y}=map.project(coordinates(entry));
   const inView=x>=8&&x<=bounds.width-8&&y>=145&&y<=bounds.height-106;
   const nearby=occupied.some(box=>Math.abs(box.x-x)<39&&Math.abs(box.y-y)<34);
   button.hidden=entry.id!==popupId&&(!inView||nearby);
   if(button.hidden)continue;
   const priceWidth=price?price.textContent.length*7+21:0;
   if(price)price.hidden=!inView||x+priceWidth>bounds.width-8||
    occupied.some(box=>x+priceWidth>box.x-19&&x<box.right&&Math.abs(box.y-y)<25);
   if(inView)occupied.push({x,y,right:x+(price&&!price.hidden?priceWidth:19)});
  }
 }
 function updateMarker(record){
  if(!experience)return;
  const {entry,button}=record;
  const dot=button.firstElementChild;
  dot.replaceChildren(...(entry.icon&&icon?[icon(entry.icon)]:[]));
  record.price?.remove();
  record.price=undefined;
  if(entry.priceLabel){
   const label=document.createElement('span');
   label.className='place-pin-price';
   label.setAttribute('aria-hidden','true');
   label.textContent=entry.priceLabel;
   button.append(label);
   record.price=label;
  }
  button.setAttribute('aria-pressed',String(entry.id===popupId));
 }
 function clearExperience(){
  if(!experience)return;
  markers.get(popupId)?.button.setAttribute('aria-pressed','false');
  popupId=undefined;
 }
 function tint(){
  container.dataset.mapTheme=dark?'dark':'light';
  if(!dark){stylePlacesMap(map,{quiet:Boolean(experience)});return;}
  for(const [id,color] of [['water','#182c2b'],['park','#24372d'],['landcover_wood','#20362a']]){
   if(map.getLayer(id)?.type==='fill')map.setPaintProperty(id,'fill-color',color);
  }
  if(map.getLayer('background')?.type==='background')map.setPaintProperty('background','background-color','#171e1b');
 }
 function destroy() {
  if(disposed)return;
  disposed=true;
  popup?.remove();
  device?.remove();
  for(const {marker} of markers.values())marker.remove();
  map.remove();
 }
 try {
  await new Promise((resolve,reject)=>{
   const timer = setTimeout(()=>finish(new Error('Map loading timed out')),9000);
   const loaded = ()=>finish();
   const failed = event=>finish(event.error||new Error('Map loading failed'));
   function finish(error) {
    clearTimeout(timer);
    map.off('load',loaded);
    map.off('error',failed);
    error?reject(error):resolve();
   }
   map.on('load',loaded);
   map.on('error',failed);
  });
  tint();
  map.addControl(new NavigationControl({showCompass:false}),'top-left');
  map.addControl(new AttributionControl({compact:true,
   customAttribution:'<a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noopener noreferrer">Overture Maps</a>'
  }),'bottom-right');
 } catch(error) {
  destroy();
  throw error;
 }
 map.on('moveend',groupPins);
 if(experience){
  map.on('style.load',tint);
  map.on('click',()=>experience.closePin());
 }
 map.on('error',onFailure);
 map.on('webglcontextlost',onFailure);

 function show(entry) {
  popup?.remove();
  clearExperience();
  popupId=entry.id;
  const opened=experience?null:new Popup({offset:20,maxWidth:'min(260px, 75vw)',focusAfterOpen:false});
  popup=opened;
  opened?.on('close',()=>{if(popup===opened){popup=undefined;popupId=undefined;}});
  const content=entry.popup();
  const related=privateGroups.get(entry.id);
  let relatedElement;
  if(related?.length){
   const list=document.createElement('section');
   const title=document.createElement('strong');
   const choices=document.createElement('div');
   list.className='map-private-choices';
   title.textContent=t('Meine Einträge in der Nähe');
   for(const own of related){
    const button=document.createElement('button');
    button.type='button';
    button.textContent=own.name;
    button.setAttribute('aria-label',own.label);
    button.addEventListener('click',event=>{
     event.stopPropagation();
     const personalPopup=show(own);
     const heading=personalPopup.querySelector('strong');
     heading.tabIndex=-1;
     heading.focus({preventScroll:true});
    });
    choices.append(button);
   }
   list.append(title,choices);
   if(experience)relatedElement=list;else content.append(list);
  }
  if(experience){
   const anchor=markers.get(entry.id)?.button;
   anchor?.setAttribute('aria-pressed','true');
   experience.pin({content,entry,related:relatedElement,anchor});
   const point=map.project(coordinates(entry));
   const safeTop=Math.min(container.clientHeight*.38,190);
   const safeBottom=Math.max(safeTop,container.clientHeight*.46);
   const y=Math.min(safeBottom,Math.max(safeTop,point.y));
   const x=Math.min(container.clientWidth-48,Math.max(30,point.x));
   if(point.x!==x||point.y!==y)map.panBy([point.x-x,point.y-y],{duration:0});
  }else opened.setLngLat(coordinates(entry)).setDOMContent(content).addTo(map);
  if(!experience&&related?.length)requestAnimationFrame(()=>{
   if(popup!==opened||disposed)return;
   const frame=container.getBoundingClientRect(), box=opened.getElement().getBoundingClientRect();
   const inset=8;
   const dx=Math.max(0,box.right-frame.right+inset)+Math.min(0,box.left-frame.left-inset);
   // Leave room for attribution and an asynchronous review summary on compact maps.
   const dy=Math.max(0,box.bottom-frame.bottom+60)+Math.min(0,box.top-frame.top-inset);
   if(dx||dy)map.panBy([dx,dy],{duration:0});
  });
  entry.select?.();
  return content;
 }

 return {
  update(entries, center, {fit=false,preferPrices=false}={}) {
   const remaining=new Set(entries.map(entry=>entry.id));
   for(const [id,{marker}] of markers)if(!remaining.has(id)){
    if(popupId===id){popup?.remove();experience?.closePin();}
    marker.remove();
    markers.delete(id);
   }
   for(const entry of entries){
    const existing=markers.get(entry.id);
    if(existing){
     existing.button.classList.remove(...existing.entry.className.split(' '));
     existing.entry=entry;
     existing.marker.setLngLat(coordinates(entry));
     existing.button.title=entry.label;
     existing.button.setAttribute('aria-label',entry.label);
     existing.button.classList.add(...entry.className.split(' '));
     updateMarker(existing);
     continue;
    }
    const button=document.createElement('button');
    button.type='button';
    button.className=entry.className;
    button.title=entry.label;
    button.setAttribute('aria-label',entry.label);
    button.append(Object.assign(document.createElement('span'),{className:'place-pin-dot'}));
    const marker=new Marker({element:button}).setLngLat(coordinates(entry)).addTo(map);
    const record={marker,button,entry};
    updateMarker(record);
    button.addEventListener('click',event=>{event.stopPropagation();show(record.entry);});
    markers.set(entry.id,record);
   }
   groupPins();
   if(!fit||!container.clientWidth||!container.clientHeight)return false;
   map.resize();
   if(entries.length){
    const bounds=new LngLatBounds().extend(coordinates(center));
    const priced=preferPrices?entries.filter(entry=>entry.priceLabel&&!entry.private):[];
    for(const entry of priced.length>=2?priced:entries)bounds.extend(coordinates(entry));
    const padding=experience?{top:Math.min(170,container.clientHeight*.28),bottom:Math.min(125,container.clientHeight*.22),left:34,right:54}:48;
    map.fitBounds(bounds,{padding,maxZoom:experience?15.6:14,duration:0});
   }else map.jumpTo({center:coordinates(center),zoom:12});
   return true;
  },
  focus(id,zoom) {
   const entry=markers.get(id)?.entry;
   if(!entry)return;
   map.resize();
   map.jumpTo({center:coordinates(entry),zoom});
   show(entry);
  },
  clearExperience,
  clearLocation(){device?.remove();device=undefined;},
  setTheme(next){
   if(next===dark)return;
   dark=next;
   map.setStyle(dark?darkStyle:style);
  },
  locate(point){
   if(!device){
    const dot=document.createElement('span');
    dot.className='map-device-pin';
    dot.setAttribute('role','img');
    dot.setAttribute('aria-label',point.label);
    device=new Marker({element:dot}).setLngLat(coordinates(point)).addTo(map);
   }
   device.setLngLat(coordinates(point));
   map.jumpTo({center:coordinates(point),zoom:Math.max(map.getZoom(),14)});
  },
  resize(){map.resize();},
  destroy
 };
}
