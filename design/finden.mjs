import {cities as priceCities,countries} from './destinations-data.mjs';
import {destinationCenters,discoveryPlaces} from './destination-centers.mjs';
import {finderFacts} from './finder-facts.mjs';
import {finderAirports} from './finder-airports.mjs';
import {evaluateDestination,nearestAirport,clusterPlaces} from './finder-model.mjs';
import {finderCopy} from './finder-copy.mjs';
import {resolveLanguage,languageLink,formatDate} from './i18n.mjs';
import {travelImages} from './media-data.mjs';
import {addMapTiles} from './map-tiles.mjs';
const cities=[...priceCities,...discoveryPlaces.map((city,index)=>({...city,rolloutOrder:priceCities.length+index}))];
const countryIds=[...new Set(cities.map(city=>city.country))];
const cityPoint=city=>city.point||destinationCenters[city.id];
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
let saved,climate,facts=finderFacts;try{saved=localStorage.getItem('localwink-language-v1');}catch{}
let lang=resolveLanguage({search:location.search,saved}),map,markers,limit=12,view='map',suggestion=null,geoRun=0,mapRows=[];
const t=key=>finderCopy[lang][key],norm=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const enCities={lisbon:'Lisbon',rome:'Rome',venice:'Venice',athens:'Athens',copenhagen:'Copenhagen',vienna:'Vienna',prague:'Prague',krakow:'Kraków',zurich:'Zurich',tokyo:'Tokyo',cairo:'Cairo','kuwait-city':'Kuwait City'};
const cityName=c=>lang==='en'?(enCities[c.id]||c.name):c.name;
function countryName(id){try{return new Intl.DisplayNames([lang],{type:'region'}).of(id.toUpperCase());}catch{return countries.find(c=>c.id===id)?.name||id;}}
function el(tag,text='',className=''){const n=document.createElement(tag);if(text)n.textContent=text;if(className)n.className=className;return n;}
function external(text,url){const a=el('a',text);try{const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password)return el('span',text);a.href=u.href;}catch{return el('span',text);}a.target='_blank';a.rel='noopener noreferrer';return a;}
function priceLink(city){if(city.discoveryOnly)return el('span',t('noLocalPrices'),'muted');const a=el('a',t('open')+' →','price-link');a.href=languageLink('leicht.html?ort='+encodeURIComponent(city.id),lang,location.href);return a;}
function setOptions(id,options){const value=$(id).value;$(id).replaceChildren(...options.map(([v,label])=>{const n=el('option',label);n.value=v;return n;}));if(options.some(([v])=>String(v)===value))$(id).value=value;}
function filters(){const temperature=$('temperature').value;return {origin:$('origin').value,month:Number($('month').value),minFlight:Number($('min-flight').value),maxFlight:Number($('max-flight').value),minTemp:temperature==='warm'?20:temperature==='hot'?28:null,maxTemp:temperature==='cool'?20:temperature==='warm'?28:null,family:$('family').checked,halal:$('halal').checked};}
function duration(minutes){
 const hours=Math.floor(minutes/60),rest=minutes%60;
 return [hours?hours+' '+t('hours'):'',rest?rest+' '+t('minute'):''].filter(Boolean).join(' ');
}
function factLabel(f){
 if(f.kind==='flight')return t('approx')+' '+duration(f.value)+' '+t('from')+' '+f.origin;
 if(f.kind==='climate')return new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(f.value)+' °C';
 return lang==='en'?(f.labelEn||f.label):f.label;
}
function photo(city){
 const candidates=[city.id+'-unsplash-real',city.id+'-licensed-photo',city.id+'-destination-real',city.id==='seoul'?'seoul-palace-real':''];
 const m=candidates.map(k=>travelImages[k]).find(m=>m?.kind==='licensed-photo'&&m.role==='destination');if(!m)return null;
 const fallback=m.variants.find(v=>v.width===480&&v.type==='image/webp');if(!fallback)return null;
 const figure=el('figure','','finder-photo'),picture=el('picture');
 for(const type of ['image/avif','image/webp']){const source=el('source');source.type=type;source.srcset=m.variants.filter(v=>v.type===type&&v.width<=960).map(v=>v.src+' '+v.width+'w').join(', ');source.sizes='(max-width:520px) calc(100vw - 36px), (max-width:800px) 45vw, 370px';picture.append(source);}
 const img=el('img');Object.assign(img,{src:fallback.src,width:480,height:320,alt:m.alt,loading:'lazy',decoding:'async'});img.style.objectPosition=m.displayFraming==='top'?'center top':m.displayFraming==='bottom'?'center bottom':'center';picture.append(img);figure.append(picture);
 if(m.example)figure.append(el('figcaption',t('example')));
 const c=m.credit;if(c?.required){const caption=el('figcaption');caption.append(external(c.authorLabel||c.author,c.authorUrl||c.sourceUrl),' · ',external(c.license,c.licenseUrl),' · ',external(t('source'),c.sourceUrl),el('span',' · '+t('credit')));figure.append(caption);}
 img.addEventListener('error',()=>{figure.hidden=true;},{once:true});return figure;
}
function card({city,result}){
 const article=el('article','','finder-card');article.id='destination-'+city.id;const image=photo(city);if(image)article.append(image);
 const body=el('div','','finder-card-body');body.append(el('p',countryName(city.country),'finder-country'),el('h3',cityName(city)));
 if(result.status==='match'||result.status==='unknown')body.append(el('p',t(result.status==='match'?'match':'unverified'),'finder-badge '+(result.status==='unknown'?'unknown':'')));
 const facts=el('div','','finder-facts');for(const f of result.facts.filter(f=>['flight','climate'].includes(f.kind)))facts.append(el('span',(f.kind==='climate'?'Ø ':'')+factLabel(f)));if(facts.childNodes.length)body.append(facts);
 body.append(priceLink(city));const details=el('details'),summary=el('summary',t('details')+' +');details.append(summary);
 const missing=result.checks.filter(c=>c.status==='unknown').map(c=>t(c.kind+'Kind'));if(missing.length)details.append(el('p',t('missing')+' '+missing.join(', ')));
 for(const f of result.facts){
  const entry=el('div','','finder-evidence');entry.append(el('strong',f.kind==='climate'?t('climateLabel'):f.kind==='flight'?t('flightLabel'):t(f.kind+'Kind')),el('p',factLabel(f)));
  if(f.period)entry.append(el('p',t('period')+': '+f.period));
  if(f.note)entry.append(el('p',lang==='en'?(f.noteEn||f.note):f.note));
  entry.append(external(f.sourceTitle,f.sourceUrl),el('p',t('checked')+': '+formatDate(f.checkedOn,lang)));details.append(entry);
 }
 const point=cityPoint(city);if(point?.sourceUrl)details.append(external(t('coordinateSource')+' · '+point.source,point.sourceUrl));
 if(result.facts.length||missing.length||point?.sourceUrl)body.append(details);
 article.append(body);return article;
}
function drawMap(rows,fit){
 if(!map)return;mapRows=rows;markers.clearLayers();
 const located=rows.filter(({city})=>{const p=cityPoint(city);return p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon);});
 const groups=clusterPlaces(located,({city})=>{const p=cityPoint(city);return map.project([p.lat,p.lon],map.getZoom());},50);
 for(const group of groups){
  const multi=group.length>1,{city,result}=group[0],points=group.map(r=>{const p=cityPoint(r.city);return [p.lat,p.lon];});
  const position=points.reduce((s,p)=>[s[0]+p[0]/points.length,s[1]+p[1]/points.length],[0,0]);
  const status=group.every(r=>r.result.status==='unknown')?'unknown':group.some(r=>r.result.status==='match')?'match':'explore';
  const title=multi?group.length+' '+t('explore'):cityName(city);
  const icon=L.divIcon({className:'finder-pin is-'+status+(multi?' is-cluster':''),html:'<span>'+(multi?group.length:'')+'</span>',iconSize:[44,44],iconAnchor:[22,22]});
  const marker=L.marker(position,{icon,title,alt:title,keyboard:true}).addTo(markers),popup=el('div');
  if(multi){
   popup.append(el('strong',title));for(const r of group.slice(0,12)){const link=priceLink(r.city);link.textContent=cityName(r.city)+(r.city.discoveryOnly?'':' →');popup.append(link);}
   marker.bindPopup(popup);marker.on('click',()=>{if(map.getZoom()<10){map.fitBounds(points,{padding:[55,55],maxZoom:Math.min(10,map.getZoom()+3),animate:false});}});
  }else{
   popup.append(el('strong',cityName(city)),el('p',countryName(city.country)));
   for(const f of result.facts.filter(f=>['flight','climate'].includes(f.kind)))popup.append(el('p',(f.kind==='climate'?'Ø ':'')+factLabel(f)));
   if(result.status==='unknown')popup.append(el('p',t('unverified')));popup.append(priceLink(city));marker.bindPopup(popup);
  }
 }
 if(fit&&located.length){map.fitBounds(located.map(({city})=>[cityPoint(city).lat,cityPoint(city).lon]),{padding:[45,45],maxZoom:6,animate:false});}
}
function renderGaps(gaps){
 $('unknown-section').hidden=!gaps.length;
 $('unknown-summary').textContent=gaps.length+' '+t(gaps.length===1?'unknownOne':'unknown');
 $('unknown-results').replaceChildren(...gaps.map(({city,result})=>{
  const row=el('div','','gap-row'),link=priceLink(city);
  link.textContent=cityName(city)+' · '+countryName(city.country);
  const missing=result.checks.filter(check=>check.status==='unknown').map(check=>t(check.kind+'Kind'));
  row.append(link,el('p',t('missing')+' '+missing.join(', ')));
  return row;
 }));
}
function matchCount(count){return count+' '+t(count===1?'matchOne':'matches');}
function render(fit=false){
 const f=filters(),q=norm($('destination-search').value),today=new Date().toISOString().slice(0,10);
 if(f.month&&climate===undefined){
  climate=null;
  import('./finder-climate.mjs').then(m=>{facts=m.mergeClimateFacts(finderFacts);climate=true;render(true);})
   .catch(()=>{climate=false;render();});
 }
 const scope=$('destination-scope').value;
 const all=cities.filter(c=>!scope||scope===c.id||scope==='country:'+c.country).filter(c=>norm([c.name,cityName(c),countryName(c.country),countries.find(x=>x.id===c.country)?.name,...(c.aliases||[])].join(' ')).includes(q))
  .map(city=>({city,result:evaluateDestination(city.id,facts,f,today)}));
 const hasFlightFilter=Boolean(f.minFlight||f.maxFlight);
 const flightCoverage=$('flight-coverage');
 flightCoverage.hidden=!hasFlightFilter||!all.length;
 if(hasFlightFilter){
  const withFlight=all.filter(({result})=>result.checks.some(check=>check.kind==='flight'&&check.facts.length)).length;
  flightCoverage.textContent=t('coverage')+' · '+f.origin+' · '+withFlight+'/'+all.length;
 }
 const rows=all.filter(x=>['match','explore'].includes(x.result.status));
 rows.sort((a,b)=>b.result.facts.length-a.result.facts.length||a.city.rolloutOrder-b.city.rolloutOrder);
 renderGaps(all.filter(x=>x.result.status==='unknown'));
 const explore=rows[0]?.result.status==='explore';
 $('result-count').textContent=f.month&&climate===null?t('loading'):explore?rows.length+' '+t(rows.length===1?'exploreOne':'explore'):matchCount(rows.length);
 const temperatureActive=Number.isFinite(f.minTemp)||Number.isFinite(f.maxTemp);
 const active=[scope,f.origin!=='FRA',f.month,hasFlightFilter,temperatureActive,f.family,f.halal].filter(Boolean).length;
 $('filter-count').textContent=active;
 $('filter-count').hidden=!active;
 $('month-warning').hidden=!(temperatureActive&&!f.month);
 const nodes=rows.slice(0,limit).map(card);
 if(!nodes.length){
  const empty=el('div','','finder-empty');
  empty.append(el('h3',t('noResults')),el('p',t('noResultsText')));
  nodes.push(empty);
 }
 $('finder-results').replaceChildren(...nodes);
 const showMap=view==='map'&&rows.length>0;
 const mapWasHidden=$('map-section').hidden;
 $('view-switch').hidden=!rows.length;
 $('map-section').hidden=!showMap;
 $('map-legend').hidden=!showMap;
 $('map-legend').textContent=t(explore?'mapExplore':'mapPoints');
 $('more-results').hidden=rows.length<=limit;
 const relaxed=rows.length||!temperatureActive?0:all.filter(({city})=>
  evaluateDestination(city.id,facts,{...f,minTemp:null,maxTemp:null},today).status==='match').length;
 const relaxButton=$('relax-temperature');
 relaxButton.hidden=!relaxed;
 if(relaxed)relaxButton.textContent=t('relaxTemperature')+' · '+matchCount(relaxed);
 mapRows=rows;
 if(!showMap){markers?.clearLayers();return;}
 initMap();
 if(mapWasHidden)map?.invalidateSize();
 drawMap(rows,fit);
}
function applyLanguage(){
 document.documentElement.lang=lang;document.title='LocalWink · '+(lang==='en'?'Find a destination':'Reiseziel finden');
 for(const n of document.querySelectorAll('[data-copy]'))n.textContent=t(n.dataset.copy);
 $('language').value=lang;$('destination-search').placeholder=t('search');$('view-switch').setAttribute('aria-label',t('view'));$('world-map').setAttribute('aria-label',t('mapLabel'));$('back-home').href=languageLink('leicht.html',lang,location.href);document.querySelector('.brand').href=$('back-home').href;
 const scope=$('destination-scope'),previous=scope.value;
 const option=(value,label)=>Object.assign(el('option',label),{value});
 const group=(label,items)=>{
  const group=Object.assign(el('optgroup'),{label});
  items.sort((a,b)=>a[1].localeCompare(b[1],lang));
  group.append(...items.map(([value,name])=>option(value,name)));
  return group;
 };
 scope.replaceChildren(option('',t('allPlaces')),
  group(t('countries'),countryIds.map(id=>['country:'+id,countryName(id)])),
  group(t('cities'),cities.map(c=>[c.id,cityName(c)])));
 scope.value=previous;
 setOptions('origin',finderAirports.map(a=>[a.id,(a.id==='FRA'?'Frankfurt':a.city)+' · '+a.id]));
 setOptions('month',[[0,t('anyMonth')],...Array.from({length:12},(_,i)=>[i+1,new Intl.DateTimeFormat(lang,{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2024,i,1)))])]);
 const times=[[0,t('any')],...Array.from({length:32},(_,i)=>(i+1)*30).map(v=>[v,duration(v)])];
 for(const id of ['min-flight','max-flight'])setOptions(id,times);
 for(const [value,key] of [['any','tempAny'],['cool','cool'],['warm','warm'],['hot','hot']])$('temperature').querySelector('[value="'+value+'"]').textContent=t(key);
 updateFlightOptions();if(suggestion)showSuggestion();window.dispatchEvent(new CustomEvent('localwink:languagechange',{detail:{language:lang}}));render();
}
function updateFlightOptions(){
 const min=$('min-flight'),max=$('max-flight');
 for(const option of min.options)option.disabled=+max.value>0&&+option.value>+max.value;
 for(const option of max.options)option.disabled=+option.value>0&&+option.value<+min.value;
}
function showSuggestion(){$('geo-status').textContent=t('geoSuggestion')+' '+suggestion.city+' · '+suggestion.id+' ('+Math.round(suggestion.distanceKm)+' '+t('distance')+')';$('use-airport').hidden=false;}
function setFiltersOpen(open){
 $('preferences').hidden=!open;
 $('toggle-filters').setAttribute('aria-expanded',String(open));
}
$('toggle-filters').addEventListener('click',()=>setFiltersOpen($('preferences').hidden));
$('preferences').addEventListener('submit',event=>{
 event.preventDefault();
 setFiltersOpen(false);
 $('toggle-filters').focus();
});
$('preferences').addEventListener('change',event=>{if(event.target.id==='destination-scope')$('destination-search').value='';updateFlightOptions();limit=12;render(true);});
$('destination-search').addEventListener('input',()=>{limit=12;render(true);});
$('clear-filters').addEventListener('click',()=>{$('preferences').reset();updateFlightOptions();$('origin').value='FRA';$('destination-search').value='';$('unknown-section').open=false;limit=12;render();showWorld();});
$('relax-temperature').addEventListener('click',()=>{$('temperature').value='any';limit=12;render(true);});
$('more-results').addEventListener('click',()=>{limit+=12;render();});
for(const choice of ['map','list'])$(choice+'-view').addEventListener('click',()=>{view=choice;for(const key of ['map','list'])$(key+'-view').setAttribute('aria-pressed',String(key===choice));render();});
$('world-view').addEventListener('click',showWorld);
$('language').addEventListener('change',()=>{lang=$('language').value==='en'?'en':'de';try{localStorage.setItem('localwink-language-v1',lang);}catch{}const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url);applyLanguage();});
$('locate').addEventListener('click',()=>{
 const run=++geoRun;suggestion=null;$('use-airport').hidden=true;$('geo-status').textContent=t('locating');
 if(!navigator.geolocation){$('geo-status').textContent=t('geoFail');return;}
 navigator.geolocation.getCurrentPosition(position=>{if(run!==geoRun)return;suggestion=nearestAirport(position.coords.latitude,position.coords.longitude,finderAirports);if(suggestion)showSuggestion();else $('geo-status').textContent=t('geoFail');},()=>{if(run===geoRun)$('geo-status').textContent=t('geoFail');},{timeout:10000,maximumAge:60000,enableHighAccuracy:false});
});
$('use-airport').addEventListener('click',()=>{if(suggestion){$('origin').value=suggestion.id;$('use-airport').hidden=true;limit=12;render(true);}});
function showWorld(){map?.fitBounds([[-57,-178],[80,178]],{padding:[4,4],maxZoom:2,animate:false});}
function initMap(){if(map)return;if(!window.L){$('tile-status').textContent=t('mapFallback');return;}map=L.map('world-map',{scrollWheelZoom:false,zoomControl:false,minZoom:0,maxZoom:16,zoomSnap:0,zoomDelta:1,worldCopyJump:false,maxBounds:[[-85,-180],[85,180]],maxBoundsViscosity:1}).setView([22,10],2);L.control.zoom({position:'topright'}).addTo(map);markers=L.layerGroup().addTo(map);map.on('zoomend',()=>drawMap(mapRows,false));showWorld();addMapTiles(map,$('tile-status'),$('retry-map'),{noWrap:true,bounds:[[-85,-180],[85,180]]});}
$('origin').value='FRA';applyLanguage();$('finder-loading').hidden=true;
window.addEventListener('pageshow',e=>{if(e.persisted){render();map?.invalidateSize();}});
