import {installMapExperience,mapIcon} from './map-experience.mjs';
import {compactMapPrice} from './map-experience-model.mjs';
import {nearbyDestinationChoices} from './home-data.mjs';
import {cityContext} from './reise-data.mjs';
import {readSearchFragment,searchFragment} from './offer-search.mjs';
import {nearbyPlaceQuery,nearbyRadiusKm,searchNearbyPlaces} from './nearby-place-search.mjs';
import {createPlacesLanguage,localizeBackupDownloads,placesMediaText} from './places-language.mjs';
import {placeImageKey} from './leicht-media.mjs';
import {readPriceNotes} from './price-notes-store.mjs';
import {cities} from './destinations-data.mjs';
import {destinationCenters} from './destination-centers.mjs';
import {catalogOffers,loadCatalog,offerFreshness} from './catalog-model.mjs';
import {travelPlanKeys} from './travel-budget.mjs';
import {credit as dishCredit,dishKey,thumbnail as dishThumbnail} from './dining-pilot.mjs';
import {restaurantVenues} from './restaurant-venues.mjs';
import {restaurantProfile,restaurantRoute} from './restaurant-profile.mjs';
import {compassDirection,distanceKm,matchesPlaceKind,placeKinds,selectPlaces,validatePlaceDraft} from './places-model.mjs';
import {convertPrice,loadRates} from './fx.mjs';
import {fxSnapshot} from './fx-snapshot.mjs';
import {readPlaceDrafts,savePlaceDraft,archivePlaceDraft,preparePhoto,importPlaceDrafts} from './place-store.mjs';
import {parsePlaceBackup,backupLimitBytes,backupLimitRecords} from './place-backup.mjs';
import {lockFormControls} from './form-lock.mjs';
import {buildBackupParts,showBackupDownloads} from './backup-export.mjs';
import {travelImages} from './media-data.mjs';
const $=id=>document.getElementById(id);
const ui=createPlacesLanguage(),{t,link}=ui;ui.apply();
const params=new URLSearchParams(location.search);
const useExperience=params.get('design')!=='standard';
const initialCity=cities.find(city=>city.id===params.get('ort'))??
 (useExperience?cities.find(city=>city.id==='palma'):cities[0]);
const state={data:null,menuAvailable:false,cityId:initialCity.id,query:readSearchFragment(location.hash),kind:'all',radius:10,onlyWithPrices:false,view:'list',limit:24,results:[],drafting:false,drafts:[],notePins:[],photo:null,photoLoading:false,photoSequence:0,photoUrl:null,draftUrls:[],rates:fxSnapshot,mapFitRequested:true,saving:false};
let map,mapRequest,pendingMapFocus,extraMapEntry,privatePinsReady,loadId=0;
let experience,dark=false,localPosition;
let targetCurrency=params.get('waehrung')||preference('localwink-currency','EUR');
const mapCatalogs=new Map();
const compassLabels={N:'Nord',NE:'Nordost',E:'Ost',SE:'Südost',S:'Süd',SW:'Südwest',W:'West',NW:'Nordwest'};
const nearbyCategories={
 'food-and-drink':'dining',restaurant:'dining',cafe:'dining',fast_food:'dining',food_court:'dining',
 grocery:'shopping',shop:'shopping',essentials:'shopping',activity:'attraction',stay:'attraction'
};
let nearbySearch;
const allRadiusOption=Array.from($('places-radius').options).find(option=>option.value==='all');
const kindOptions=Array.from($('places-kind').options);
let preferredRadius;
function el(tag,attrs={},...children){const node=document.createElement(tag);for(const [key,value] of Object.entries(attrs))if(value!==null&&value!==undefined)node.setAttribute(key,String(value));for(const child of children.flat())if(child!==null&&child!==undefined)node.append(typeof child==='string'?document.createTextNode(child):child);return node;}
function preference(key,fallback){try{return localStorage.getItem(key)||fallback;}catch{return fallback;}}
function say(message){$('places-status').textContent=message;clearTimeout(say.timer);say.timer=setTimeout(()=>$('places-status').textContent='',5000);}
function error(message){$('places-error').textContent=message;$('places-error').hidden=!message;}
function dateLabel(value){return ui.date(value);}
const formatMenuPrice = offer => new Intl.NumberFormat(ui.locale,{style:'currency',currency:offer.currency,
 minimumFractionDigits:offer.currency==='MUR'?0:2,maximumFractionDigits:2}).format(offer.amount);
function currencyAmount({amount,currency}){
 const target=targetCurrency,mode=preference('localwink-fx-mode','reference');
 if(!['EUR','USD','GBP','CHF'].includes(target)||target===currency)return null;
 const result=convertPrice(amount,currency,target,state.rates,{mode,personalRate:preference('localwink-personal-fx-'+currency+'-'+target,'')});
 return result?{text:(result.kind==='same'?'':'≈ ')+new Intl.NumberFormat(ui.locale,{minimumFractionDigits:2,maximumFractionDigits:2}).format(result.amount)+' '+target,note:result.kind==='personal'?t('Dein Wechselkurs'):result.kind==='same'?t('Gleiche Währung'):t('Referenzkurs {date}',{date:dateLabel(result.date)})}:{text:'—',note:t('Umrechnung nicht verfügbar')};
}
function compactLabel(offer){
 if(!offer||!(offer.amount>0)||!Number.isFinite(offer.amount))return '';
 return compactMapPrice(offer.amount,offer.currency,ui.locale);
}
function markerIcon(kind){
 return {restaurant:'c-essen',fast_food:'c-essen',food_court:'c-essen',cafe:'c-kaffee',grocery:'c-lebensmittel',
  shop:'c-lebensmittel',activity:'c-erleben'}[kind]||'i-map';
}
function priceLink(place){
 const venue=place.venues[0];
 if(!venue.mapPoint){
  return link('reise.html?'+new URLSearchParams({ort:venue.city,kategorie:'dining',suche:venue.name}));
 }
 const route=new URLSearchParams({ort:state.cityId,bereich:'dining',beleg:place.offers[0].id});
 for(const key of travelPlanKeys)if(key!=='ansicht'&&params.has(key))route.set(key,params.get(key));
 return link('leicht.html?'+route);
}
function placePicture(kind){
 const key=placeImageKey(kind);
 const media=key&&travelImages[key];if(!media)return null;
 const fallback=media.variants.find(v=>v.type==='image/webp'&&v.width===480);if(!fallback)return null;
 const sizes='(max-width: 720px) calc(100vw - 82px), (max-width: 1050px) 42vw, 380px';
 const picture=el('picture');
 for(const type of ['image/avif','image/webp']){
  const variants=media.variants.filter(v=>v.type===type);
  if(variants.length)picture.append(el('source',{type,srcset:variants.map(v=>v.src+' '+v.width+'w').join(', '),sizes}));
 }
 const img=el('img',{src:fallback.src,width:fallback.width,height:fallback.height,alt:placesMediaText(media.alt,ui.language),loading:'lazy',decoding:'async',sizes});
 const figure=el('figure',{class:'place-visual'},picture,el('figcaption',{},['Beispielbild','KI-Illustration · Beispielmotiv'].includes(media.caption)?t(media.caption):media.caption));
 img.addEventListener('error',()=>{figure.hidden=true;},{once:true});
 picture.append(img);return figure;
}
function reviewAction(place,write=false){
 const params=new URLSearchParams({ort:state.cityId,platz:place.id,...(write?{schreiben:'1'}:{})});
 return el('a',{class:'map-review-action',href:link('community.html?'+params)},
  t(write?'Bewertung schreiben':'Bewertungen'));
}
const placeRatings=new Map();
function readPlaceRating(place){
 const params=new URLSearchParams({cityId:state.cityId,placeId:place.id});
 const key=params.toString();
 const entry=placeRatings.get(key);
 if(entry&&entry.until>Date.now())return entry.request;
 const request=fetch('/api/social/place-rating?'+params,{
  cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(6000)
 }).then(response=>response.ok?response.json():null).catch(()=>null);
 placeRatings.set(key,{request,until:Date.now()+30_000});
 return request;
}
async function showRating(place,node){
 const rating=await readPlaceRating(place);
 if(!rating||rating.id!==place.id)return;
 node.textContent=rating.count
  ?t('{average} von 5 · {count} Bewertungen',{average:new Intl.NumberFormat(ui.locale,{maximumFractionDigits:1}).format(rating.average),count:rating.count})
  :t('Noch keine Bewertungen');
 if(rating.count===1)node.textContent=t('{average} von 5 · eine Bewertung',{average:new Intl.NumberFormat(ui.locale,{maximumFractionDigits:1}).format(rating.average)});
 node.hidden=false;
}
window.addEventListener('pageshow',event=>{if(event.persisted){placeRatings.clear();const place=state.results.find(p=>p.id===state.selectedId);if(place)showPlaceDetail(place);}});
function placeCard(place){
 const card=el('article',{class:'place-card'});
 const profile=restaurantProfile(place),venue=profile.venue;
 const visual=!venue?.mapPoint&&(place.id.startsWith('point:')||place.id.startsWith('area:'))?placePicture(place.kind):null;if(visual)card.append(visual);
 card.append(el('div',{class:'place-meta'},el('span',{class:'kind-label'},t(placeKinds[place.kind]||'Ort')),el('span',{},t('{distance} km Luftlinie',{distance:new Intl.NumberFormat(ui.locale,{maximumFractionDigits:1}).format(place.distanceKm)}))),
  el('h3',{},venue?.name||place.name),
  venue?.address&&venue.mapPoint ? el('p',{class:'subtle'},venue.address,' · ',
   el('a',{href:venue.mapPoint.source,target:'_blank',rel:'noopener noreferrer'},'© '+(venue.mapPoint.credit||'OpenStreetMap'))) :
   el('p',{},t('Karteneintrag · Betrieb nicht unabhängig bestätigt')));
 const priced=place.offers?.length>0;
 card.append(el('p',{class:'price-availability'+(priced?' has-prices':'')},priced?t('{count} belegte Speisekartenpreise',{count:place.offers.length}):t('Orientierungspunkt · Preise im Aufbau')));
 if(priced){
  const list=el('ul',{class:'menu-examples'});
  const pictured=new Set(), credits=[];
  for(const offer of place.offers.slice(0,3)){
   const foreign=currencyAmount(offer);
   const title=el('span',{class:'dish-name'},offer.name),key=dishKey(offer);
   const thumbnail=pictured.has(key)?null:dishThumbnail(offer,title,ui);
   const attribution=thumbnail?dishCredit(offer,ui):null;
   if(thumbnail){pictured.add(key);if(attribution)credits.push(attribution);}
   list.append(el('li',{},thumbnail||title,
    el('div',{class:'dish-prices'},el('strong',{},formatMenuPrice(offer)),foreign?el('span',{},foreign.text):null),
    el('small',{},offer.unit+(foreign?' · '+foreign.note:''))));
  }
  const oldestShown=place.offers.slice(0,3).map(offer=>offer.checkedOn).sort()[0];
  card.append(list,el('div',{class:'menu-source'},
   el('a',{class:'secondary menu-link',href:place.venues[0].menuUrl,target:'_blank',rel:'noopener noreferrer'},t('Speisekarte öffnen')),
   el('small',{},t('Abgelesen {date}',{date:dateLabel(oldestShown)}))));
  if(credits.length)card.append(el('details',{class:'menu-photo-credits'},el('summary',{},t('Bildnachweise')),credits));
  if(place.offers.some(offer=>offerFreshness(offer).state==='review-due'))card.append(el('p',{class:'price-freshness'},t('Älterer Menüstand · aktuelle Preise beim Anbieter prüfen.')));
 }
 const actions=el('div',{class:'place-actions'},el('a',{class:'place-route',href:restaurantRoute(place,profile),target:'_blank',rel:'noopener noreferrer'},t('Route')),el('button',{type:'button','data-map-place':place.id},t('Auf der Karte')),el('button',{type:'button','data-note-place':place.id},t('Hinweis ergänzen')));
 actions.append(reviewAction(place));
 if(priced)actions.append(el('a',{href:priceLink(place)},t(venue.mapPoint?'Preisbeispiel öffnen':'Alle Preisbeispiele')));
 if(profile.menu&&!priced)actions.append(el('a',{class:'menu-link',href:profile.menu,target:'_blank',rel:'noopener noreferrer'},t('Speisekarte öffnen')));
 if(profile.hours?.[ui.language])card.append(el('p',{class:'subtle'},profile.hours[ui.language]));
 if(profile.phone)card.append(el('a',{href:'tel:'+profile.phone},profile.phone));
 const site=venue?.website||place.website||place.verifiedBy;
 if(site){
  try{
   const url=new URL(site);
   if(url.protocol==='https:'&&!url.username&&!url.password)actions.append(el('a',{href:url.href,target:'_blank',rel:'noopener noreferrer'},t(venue?.website||place.website?'Website öffnen':'Nachweis öffnen')));
  }catch{}
 }
 if(place.sourceUrl&&/^https:\/\/www\.openstreetmap\.org\/node\/\d+$/.test(place.sourceUrl))actions.append(el('a',{href:place.sourceUrl,target:'_blank',rel:'noopener noreferrer'},'OpenStreetMap'));
 if(!venue?.mapPoint?.credit&&place.sourceIds.some(id=>id.startsWith('overture:')))actions.append(el('a',{href:'https://docs.overturemaps.org/attribution/',target:'_blank',rel:'noopener noreferrer'},'Overture Maps'));
 card.append(actions);return card;
}
function cancelNearbySearch(){
 clearTimeout(nearbySearch?.timer);
 nearbySearch?.controller.abort();
 nearbySearch=undefined;
 if(extraMapEntry?.id.startsWith('nearby:'))extraMapEntry=undefined;
 $('nearby-place-search').hidden=true;
 $('nearby-place-status').textContent='';
 $('nearby-place-results').replaceChildren();
}
function nearbyMapEntry(place){
 const profile=restaurantProfile(place),priceNote=t('Keine aktuellen Preise gefunden');
 return {id:'nearby:'+place.id,name:profile.name,lat:place.lat,lon:place.lon,
  place,canSave:false,label:profile.name+' · '+priceNote,className:'map-pin map-pin-orientation',popup:()=>mapPlacePopup(place,profile)};
}
function renderNearby(){
 const status=$('nearby-place-status'),list=$('nearby-place-results');
 if(!nearbySearch)return;
 const {places,matchRadius,pending,failed}=nearbySearch;
 status.textContent=pending?t('Ich suche dir etwas in der Nähe raus …'):places.length?t('Orte in der Nähe'):
  failed?t('Die zusätzliche Suche ist gerade nicht verfügbar.'):
  t('Keine weiteren passenden Orte im {radius}-km-Umkreis gefunden.',{radius:matchRadius});
 list.hidden=!places.length;
 list.replaceChildren(...places.map(place=>{
  const button=el('button',{type:'button',class:'text-button'},t('Auf der Karte'));
  button.addEventListener('click',()=>{
   extraMapEntry=nearbyMapEntry(place);
   focusPlaceOnMap(extraMapEntry,16);
   $('map-section').scrollIntoView({block:'nearest'});
  });
  const distance=new Intl.NumberFormat(ui.locale,{maximumFractionDigits:1}).format(place.distanceKm);
  return el('li',{},el('div',{},el('strong',{},place.name),
   el('small',{},distance+' km · '+t('Keine aktuellen Preise gefunden'))),button);
 }));
}
async function searchNearby(search,center){
 try{
  search.places=await searchNearbyPlaces(search.query,center,{lang:ui.language,signal:search.controller.signal,
   radius:search.matchRadius,category:search.category,known:search.places});
 }catch{
  search.failed=true;
 }finally{
  search.pending=false;
  if(nearbySearch===search)renderNearby();
 }
}
function updateNearby(center,selection){
 const matchRadius=Math.min(nearbyRadiusKm,state.radius);
 const query=nearbyPlaceQuery(state.query,center.name);
 const eligible=query&&!state.results.some(place=>place.distanceKm<=matchRadius);
 const key=eligible?JSON.stringify([state.cityId,query,selection.kind,matchRadius,state.onlyWithPrices]):null;
 if(key===nearbySearch?.key||!key&&!nearbySearch)return;
 cancelNearbySearch();
 if(!key)return;
 const known=state.onlyWithPrices?selectPlaces(state.data,{...selection,radius:matchRadius,onlyWithPrices:false}):[];
 const search={key,query,matchRadius,category:nearbyCategories[state.kind],controller:new AbortController(),
  places:known,pending:true,failed:false};
 nearbySearch=search;
 $('nearby-place-search').hidden=false;
 renderNearby();
 search.timer=setTimeout(()=>void searchNearby(search,center),900);
}
function render(){
 if(!state.data||state.loading)return;
 const selection={cityId:state.cityId,query:state.query,kind:state.kind,radius:state.radius,onlyWithPrices:state.onlyWithPrices};
 const center=state.data.centers[state.cityId];
 state.results=selectPlaces(state.data,selection,restaurantVenues,catalogOffers).sort((a,b)=>Number(b.offers.length>0)-Number(a.offers.length>0));
 updateNearby(center,selection);
 experience?.update(state.kind,state.results.some(place=>place.offers.length>0));
 const count=state.results.length,shown=state.view==='map'?Math.min(count,250):Math.min(count,state.limit);
 $('places-result').hidden=!count&&Boolean(nearbySearch);
 $('places-result').textContent=t(count===1?'{count} passender Karteneintrag · {shown} angezeigt · ab Ortsmitte {city}':'{count} passende Karteneinträge · {shown} angezeigt · ab Ortsmitte {city}',{count,shown,city:state.data.centers[state.cityId].name});
 $('places-list').replaceChildren(...state.results.slice(0,state.limit).map(placeCard));
 $('activities-suggestion').hidden=!(state.kind==='activity'||/tauch|delfin|safari|ausflug|tour|diving|dolphin|trip|activity/i.test(state.query));$('activities-suggestion').href=link('leicht.html?ort='+encodeURIComponent(state.cityId)+'&bereich=activities');
 if(!count&&!nearbySearch)$('places-list').append(el('div',{class:'empty-places'},el('h2',{},t('Hier fehlt noch etwas')),el('p',{},state.onlyWithPrices?t('In dieser Auswahl gibt es noch keine belegten Speisekartenpreise. Vergrößere den Umkreis oder zeige auch Orte ohne Preise.'):t('Passe den Suchbegriff oder den Umkreis an. Du kannst auch einen eigenen Ort vormerken.'))));
 $('show-more').hidden=state.limit>=count;
 const selected=state.results.find(place=>place.id===state.selectedId);
 if(selected)showPlaceDetail(selected);else{$('map-selected').replaceChildren();state.selectedId=null;}
 if(state.view==='map')renderMarkers();
}
function mapMessage(key='',retry=false){
 $('places-map-feedback').hidden=!key;
 $('places-tile-status').textContent=key?t(key):'';
 $('places-retry-map').hidden=!retry;
}
function mapUnavailable(){
 map?.destroy();
 map=undefined;
 mapPanel.toggleAttribute('data-map-loading',false);
 $('places-map').removeAttribute('data-renderer');
 if(state.view!=='map')return;
 if(fullMap.open)fullMap.close();
 experience?.closePin();
 setView('list');
 experience?.showList();
 if(experience&&pendingMapFocus){
  const entry=pendingMapFocus.entry;
  pendingMapFocus=undefined;
  experience.pin({entry,content:entry.popup()});
 }
 mapMessage('Karte gerade nicht verfügbar. Ortsliste wird angezeigt.',true);
 if(!experience)$('view-list').focus({preventScroll:true});
}
async function loadMap(){
 if(map||mapRequest)return;
 mapMessage('Karte wird geladen …');
 mapPanel.toggleAttribute('data-map-loading',true);
 try{
  mapRequest=import('./places-map.mjs');
  const {createPlacesMap}=await mapRequest;
  if(state.view!=='map')return;
  map=await createPlacesMap($('places-map'),state.data.centers[state.cityId],t,mapUnavailable,{experience,dark,icon:mapIcon});
  if(experience)map.setTheme(dark);
  if(localPosition)map.locate(localPosition);
  $('places-map').dataset.renderer='maplibre';
  mapMessage();
  resizePlacesMap();
 }catch{
  mapUnavailable();
 }finally{
  mapRequest=undefined;
  mapPanel.toggleAttribute('data-map-loading',false);
 }
}
function resizePlacesMap(){
 requestAnimationFrame(()=>{
  if(!map||state.view!=='map'||!$('places-map').clientWidth)return;
  map.resize();
  renderMarkers();
 });
}
function mapPlacePopup(place,profile){
 const center=localPosition||state.data.centers[state.cityId];
 const distance=distanceKm(center,place),direction=compassDirection(center,place);
 const kind=placeKinds[place.kind]||(place.category==='dining'?'Restaurant':'Ort');
 const meta=[profile.typeLabels?.[ui.language]||t(kind),Number.isFinite(distance)?t('{distance} km Luftlinie',
  {distance:new Intl.NumberFormat(ui.locale,{maximumFractionDigits:1}).format(distance)}):null,direction?t(compassLabels[direction]):null];
 const price=profile.offer;
 const content=el('div',{class:'place-map-popup place-profile-popup'},el('strong',{},profile.name),
  el('p',{class:'place-popup-meta'},meta.filter(Boolean).join(' · ')));
 if(price){
  const shown=experience&&place.offers?.length?place.offers.slice(0,3):[price];
  const morePrices=el('details',{class:'map-more map-more-prices'},
   el('summary',{},ui.language==='de'?'Weitere Preise':'More prices'));
  for(const [index,offer] of shown.entries()){
   const target=index===0?content:morePrices;
   const foreign=experience?currencyAmount(offer):null;
   target.append(el('p',{class:'place-popup-price'},offer.name+' · '+formatMenuPrice(offer),
    foreign&&foreign.text!=='—'?el('small',{class:'map-pin-converted'},foreign.text+' · '+foreign.note):null),
    el('small',{},[offer.unit,t('Abgelesen {date}',{date:dateLabel(offer.observedOn||offer.checkedOn)})].filter(Boolean).join(' · ')));
  }
  if(morePrices.childElementCount>1)content.append(morePrices);
 }
 else{
  if(profile.dishes.length)content.append(el('p',{class:'place-popup-price'},t('{dish} laut Anbieter',{dish:profile.dishes[0]})));
  content.append(el('p',{class:'place-popup-meta'},t('Keine aktuellen Preise gefunden')));
 }
 const route=el('a',{class:'place-route',href:restaurantRoute(place,profile),target:'_blank',rel:'noopener noreferrer'},t('Route'));
 const original=profile.menu?el('a',{href:profile.menu,target:'_blank',rel:'noopener noreferrer'},t('Speisekarte öffnen')):null;
 content.append(el('div',{class:'place-popup-actions'},route,original));
 const morePrices=content.querySelector('.map-more-prices');
 if(morePrices)content.append(morePrices);
 const details=el('details',{class:'place-popup-details'},el('summary',{},t('Details anzeigen')),
  profile.address?el('p',{},profile.address):null,
  profile.hours?.[ui.language]?el('p',{},profile.hours[ui.language]):null,
  profile.phone?el('a',{href:'tel:'+profile.phone},profile.phone):null,
  price&&place.venues?.length?el('a',{href:priceLink(place)},t('Alle Preisbeispiele')):null,
  profile.source?el('a',{href:profile.source,target:'_blank',rel:'noopener noreferrer'},t('Quelle ansehen')):null,
  !profile.source&&place.sourceIds?.some(id=>id.startsWith('overture:'))?
   el('a',{href:'https://docs.overturemaps.org/attribution/',target:'_blank',rel:'noopener noreferrer'},'© Overture Maps'):null);
 if(details.childElementCount>1)content.append(details);
 if(experience&&state.data.places.some(item=>item.id===place.id||place.sourceIds?.includes(item.id))){
  const rating=el('p',{class:'map-review-summary',hidden:true});
  content.append(rating);
  details.append(reviewAction(place));
  if(!details.isConnected&&!details.parentElement)content.append(details);
  showRating(place,rating);
 }
 return content;
}
function publicMapEntry(place){
 const profile=restaurantProfile(place),price=profile.offer;
 const label=experience?compactLabel(price):'';
 return {id:place.id,name:profile.name,place,offer:price,canSave:true,lat:place.lat,lon:place.lon,
  priceLabel:label,icon:price?markerIcon(place.kind):null,
  label:profile.name+' · '+(label||t(price?'Speisekartenpreise vorhanden':'Keine aktuellen Preise gefunden')),
  className:'map-pin '+(price?'map-pin-priced':'map-pin-orientation'),
  select:()=>showPlaceDetail(place),popup:()=>mapPlacePopup(place,profile)};
}
function privateMapEntry(row){
 const note=Boolean(row.location);
 const point=row.location||row;
 const name=row.name||row.productName;
 const text=t(note?'Deine private Preisnotiz · ungeprüft':'Dein privater Fund · ungeprüft');
 const raw=note?{amount:row.amount,currency:row.currency}:null;
 const label=experience?compactLabel(raw):'';
 return {id:(note?'note:':'draft:')+row.id,private:true,name,lat:point.lat,lon:point.lon,priceLabel:label,label:name+' · '+text,className:'map-pin map-pin-draft',
  popup:()=>el('div',{class:'place-map-popup'},el('strong',{},name),el('p',{},text),label?el('p',{},label):null)};
}
function renderMarkers(){
 if(!map){void loadMap();return;}
 const center=state.data.centers[state.cityId];
 const pins=state.results.slice(0,250).map(publicMapEntry);
 for(const own of [...state.drafts.filter(draft=>!draft.archived),...state.notePins]){
  const pos=own.location||own,kind=own.kind||({food:'grocery',dining:'restaurant',activities:'activity',shopping:'shop'}[own.category]);
  if(!matchesPlaceKind(state.kind,kind)||distanceKm(center,pos)>state.radius||
   ![own.name||own.productName,own.shop,own.note].join(' ').toLocaleLowerCase('de').includes(state.query.toLocaleLowerCase('de')))continue;
  pins.push(privateMapEntry(own));
 }
 const requested = pendingMapFocus?.entry || extraMapEntry;
 if(requested&&!pins.some(pin=>pin.id===requested.id))pins.push(requested);
 if(map.update(pins,center,{fit:state.mapFitRequested&&!pendingMapFocus,
  preferPrices:experience&&!state.query&&state.kind==='all'}))state.mapFitRequested=false;
 if(pendingMapFocus){
  map.focus(pendingMapFocus.entry.id,pendingMapFocus.zoom);
  pendingMapFocus=undefined;
  state.mapFitRequested=false;
 }
}
function focusPlaceOnMap(entry,zoom){
 pendingMapFocus={entry,zoom};
 setView('map');
}
function showPlaceDetail(place){
 state.selectedId=place.id;
 const card=placeCard(place);
 const rating=el('p',{class:'map-review-summary',hidden:true});
 card.querySelector('.place-actions').before(rating);
 $('map-selected').replaceChildren(card);
 showRating(place,rating);
}
function setView(view){
 if(!state.data)return;if(view==='map'&&state.view!=='map')state.mapFitRequested=true;state.view=view;$('map-section').hidden=view!=='map';$('list-section').hidden=!experience&&view!=='list';
 $('view-list').setAttribute('aria-pressed',String(view==='list'));$('view-map').setAttribute('aria-pressed',String(view==='map'));
 if(view==='list')mapMessage();
 render();
 if(view==='map')resizePlacesMap();
}
function startDraft(place=null, mode=place?'price':'place', offer=null){
 const category={grocery:'food',activity:'activities',shop:'shopping',stay:'shopping',essentials:'shopping'}[place?.kind||state.kind]||'dining';
 const params=new URLSearchParams({ort:state.cityId,kategorie:category});
 if(place){params.set('name',place.name);params.set('lat',place.lat);params.set('lon',place.lon);}
 if(offer)params.set('artikel',offer.id);
 if(mode==='place')params.set('modus','place');
 if(experience)params.set('zur','karte');
 location.href=link('beitrag.html?'+params);
}
async function renderPrivate(){
 try{state.drafts=await readPlaceDrafts();state.notePins=(await readPriceNotes()).notes.filter(note=>note.location&&!note.archived);}catch(caught){$('private-note').textContent=ui.error(caught.message);return;}
 for(const url of state.draftUrls)URL.revokeObjectURL(url);state.draftUrls=[];
 const visible=state.drafts.filter(draft=>($('show-archived').checked||!draft.archived)&&matchesPlaceKind(state.kind,draft.kind)&&[draft.name,draft.note].join(' ').toLocaleLowerCase('de').includes(state.query.toLocaleLowerCase('de')));
 $('private-list').replaceChildren(...visible.map(draft=>{
  const card=el('article',{class:'place-card'});
  if(draft.photo?.blob instanceof Blob){const url=URL.createObjectURL(draft.photo.blob);state.draftUrls.push(url);card.append(el('img',{class:'private-photo',src:url,alt:t('Eigenes Foto zu {name}',{name:draft.name}),loading:'lazy'}));}
  else{const visual=placePicture(draft.kind);if(visual)card.append(visual);}
  card.append(el('p',{class:'kind-label'},draft.archived?t('Archivierter privater Entwurf'):t('Privater Entwurf · ungeprüft')),el('h3',{},draft.name),el('p',{class:'private-place-note'},draft.note||t('Noch kein Hinweis ergänzt.')),el('p',{},t('Vorgemerkt am {date}',{date:dateLabel(draft.createdAt)})));
  card.append(el('div',{class:'place-actions'},el('button',{type:'button','data-draft-map':draft.id},t('Pin anzeigen')),el('button',{type:'button','data-archive':draft.id,'data-archived':String(!draft.archived)},draft.archived?t('Wiederherstellen'):t('Archivieren'))));return card;
 }));
 $('export-drafts').hidden=!state.drafts.length;
 $('show-archived').closest('label').hidden=!state.drafts.some(draft=>draft.archived);
 if(!visible.length)$('private-list').append(el('p',{class:'subtle'},state.drafts.length?t('Keine passenden eigenen Orte in dieser Auswahl.'):t('Noch keine eigenen Orte gespeichert.')));
 $('private-note').textContent=state.drafts.length?t('Nur auf diesem Gerät gespeichert. Sichere wichtige Entwürfe, bevor du Browserdaten löschst.'):t('Deine lokalen Entwürfe erscheinen hier. Sie werden nicht an LocalWink übertragen.');
 if(map&&state.view==='map')renderMarkers();
}
$('places-city').addEventListener('change',event=>{
 const id=event.target.value;
 const next=new URLSearchParams({ort:id});
 if(state.view==='map')next.set('ansicht','karte');
 if(!experience)next.set('design','standard');
 history.replaceState(null,'',link('?'+next));
 void loadCity(id);
});
$('places-query').addEventListener('input',event=>{state.query=event.target.value;state.limit=24;state.mapFitRequested=true;render();renderPrivate();});
function syncMenuFilter(){
 const visible=state.menuAvailable&&['all','food-and-drink','restaurant','cafe','fast_food','food_court'].includes(state.kind);
 const control=$('only-priced');
 control.closest('label').hidden=!visible;
 if(!visible)state.onlyWithPrices=false;
 control.checked=state.onlyWithPrices;
}
function setKind(kind){
 state.kind=kind;
 syncMenuFilter();
 $('places-kind').value=kind;$('full-map-kind').value=kind;state.limit=24;state.mapFitRequested=true;render();renderPrivate();
}
$('places-kind').addEventListener('change',event=>setKind(event.target.value));
$('full-map-kind').addEventListener('change',event=>setKind(event.target.value));
const fullMap=$('full-map-dialog'),fullButton=$('full-map'),mapPanel=$('map-section');
fullButton.addEventListener('click',()=>{
 if(fullMap.open){fullMap.close();return;}
 fullMap.append(mapPanel);fullMap.showModal();$('full-map-filter').hidden=false;
 fullButton.textContent=t('Vollbild schließen');fullButton.focus();resizePlacesMap();
});
fullMap.addEventListener('close',()=>{
 $('map-anchor').after(mapPanel);$('full-map-filter').hidden=true;fullButton.textContent=t('Vollbild');
 if(!mapPanel.hidden)fullButton.focus();
 resizePlacesMap();
});
$('places-radius').addEventListener('change',event=>{preferredRadius=event.target.value;state.radius=preferredRadius==='all'?Infinity:Number(preferredRadius);state.limit=24;state.mapFitRequested=true;render();});
$('only-priced').addEventListener('change',event=>{state.onlyWithPrices=event.target.checked;state.limit=24;state.mapFitRequested=true;render();});
$('view-list').addEventListener('click',()=>setView('list'));$('view-map').addEventListener('click',()=>setView('map'));
$('places-retry-map').addEventListener('click',()=>setView('map'));
$('show-more').addEventListener('click',()=>{state.limit+=24;render();});
$('add-place').addEventListener('click',()=>startDraft());
$('show-archived').addEventListener('change',renderPrivate);
document.addEventListener('click',async event=>{
 const mapButton=event.target.closest('[data-map-place]');
 if(mapButton){
  const place=state.results.find(p=>p.id===mapButton.dataset.mapPlace);
  if(place){focusPlaceOnMap(publicMapEntry(place),16);$('map-section').scrollIntoView({block:'start'});}
  return;
 }
 const note=event.target.closest('[data-note-place]');if(note){startDraft(state.results.find(p=>p.id===note.dataset.notePlace));return;}
 const archive=event.target.closest('[data-archive]');if(archive){try{await archivePlaceDraft(archive.dataset.archive,archive.dataset.archived==='true');if(extraMapEntry?.id==='draft:'+archive.dataset.archive)extraMapEntry=undefined;await renderPrivate();}catch(caught){say(ui.error(caught.message));}return;}
 const draft=event.target.closest('[data-draft-map]');
 if(draft){
  const place=state.drafts.find(p=>p.id===draft.dataset.draftMap);
  if(place){extraMapEntry=privateMapEntry(place);focusPlaceOnMap(extraMapEntry,16);$('map-section').scrollIntoView({block:'start'});}
 }
});
$('export-drafts').addEventListener('click',async()=>{
 $('export-drafts').disabled=true;
 try{
  const records=await readPlaceDrafts();
  const parts=await buildBackupParts(records,{metadata:{format:'localwink-private-places',version:1,exportedAt:new Date().toISOString()},field:'places',maxBytes:backupLimitBytes,maxRecords:backupLimitRecords,serialize:async record=>{
   let photo=null;if(record.photo?.blob instanceof Blob){photo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({dataUrl:reader.result,width:record.photo.width,height:record.photo.height});reader.onerror=()=>reject(new Error(t('Foto konnte nicht gesichert werden.')));reader.readAsDataURL(record.photo.blob);});}return {...record,photo};
  }});
  showBackupDownloads($('place-backup-downloads'),parts,'LocalWink-private-Orte');localizeBackupDownloads($('place-backup-downloads'),parts,ui.language);say(t('Sicherung erstellt. Sie enthält deine privaten Ortsangaben und Fotos.'));
 }catch{say(t('Die Sicherung konnte nicht erstellt werden. Deine gespeicherten Entwürfe bleiben erhalten.'));}finally{$('export-drafts').disabled=false;}
});
$('import-drafts').addEventListener('click',()=>$('backup-file').click());
$('backup-file').addEventListener('change',async event=>{
 const file=event.target.files?.[0];if(!file)return;
 const status=$('backup-status');status.hidden=false;status.textContent=t('Sicherung wird geprüft …');$('import-drafts').disabled=true;
 try{
  if(file.size>backupLimitBytes)throw new Error('Die Sicherung darf höchstens 50 MB groß sein. Vorhandene Entwürfe bleiben erhalten.');
  const records=parsePlaceBackup(await file.text());
  for(const record of records){if(record.photo){const encoded=record.photo.dataUrl.split(',')[1],bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));record.photo=await preparePhoto(new Blob([bytes],{type:'image/jpeg'}));}}
  const result=await importPlaceDrafts(records);await renderPrivate();
  status.textContent=t('{added} Entwürfe eingelesen · {skipped} bereits vorhandene unverändert erhalten. Alle bleiben privat auf diesem Gerät.',{added:result.added,skipped:result.skipped});
 }catch(caught){status.textContent=ui.error(caught.message)||t('Sicherung konnte nicht eingelesen werden. Vorhandene Entwürfe bleiben erhalten.');}
 finally{$('import-drafts').disabled=false;event.target.value='';}
});
const regionNames=new Intl.DisplayNames([ui.language],{type:'region'});
const countries=new Map();
for(const city of cities){
 if(!countries.has(city.country))countries.set(city.country,el('optgroup',{label:regionNames.of(city.country.toUpperCase())}));
 countries.get(city.country).append(el('option',{value:city.id},city.name));
}
$('places-city').replaceChildren(...countries.values());
function fetchCatalog(url){
 if(!mapCatalogs.has(url))mapCatalogs.set(url,fetch(url).then(response=>{
  if(response.status===404)return null;
  if(!response.ok)throw Error('map catalog');
  return response.json();
 }).catch(caught=>{mapCatalogs.delete(url);throw caught;}));
 return mapCatalogs.get(url);
}
async function loadCity(id){
 const run=++loadId,city=experience?cityContext(id):cities.find(item=>item.id===id);
 if(!city)return;
 cancelNearbySearch();
 pendingMapFocus=undefined;extraMapEntry=undefined;
 state.cityId=id;localPosition=null;map?.clearLocation();experience?.cityChanged();state.loading=true;state.limit=24;state.selectedId=null;state.mapFitRequested=true;
 $('places-city').value=id;
 const back=$('prices-link');
 const route=new URLSearchParams({ort:id});
 if(id===initialCity.id){
  if(params.has('bereich'))route.set('bereich',params.get('bereich'));
  for(const key of travelPlanKeys)if(key!=='ansicht'&&params.has(key))route.set(key,params.get(key));
 }
 back.href=link('leicht.html?'+route+(route.get('bereich')==='dining'?searchFragment(state.query):''));
 back.textContent=t('Zurück zu {city}',{city:city.name});
 $('places-heading').textContent=t('Orte rund um {city}',{city:city.name});
 const center={...destinationCenters[id],name:city.name};
 state.data={centers:{[id]:center},places:[]};state.results=[];
 $('places-list').replaceChildren();$('map-selected').replaceChildren();$('show-more').hidden=true;
 $('places-result').hidden=false;
 $('places-result').textContent=t('Orte werden geladen …');error('');
 if(map&&state.view==='map')map.update([],center);
 const inMauritius=city.country==='mu',url='places/'+id+'.json';

 const osmUrl=inMauritius?'places-mauritius.json':id==='nungwi'?'places-osm/nungwi.json':null;
 const osmDownload=$('local-map-download');
 osmDownload.hidden=!osmUrl;
 if(osmUrl){osmDownload.href=osmUrl;osmDownload.textContent=t('OpenStreetMap-Auszug für dieses Ziel');}
 $('city-map-download').hidden=true;
 const mappedVenues=restaurantVenues.filter(venue=>venue.city===id&&venue.mapPoint);
 state.menuAvailable=false;syncMenuFilter();
 const [extra,legacy,menus]=await Promise.allSettled([
  fetchCatalog(url),osmUrl?fetchCatalog(osmUrl):null,mappedVenues.length?loadCatalog(city.country):null
 ]);
 if(run!==loadId)return;
 state.loading=false;
 const supplement=extra.status==='fulfilled'?extra.value:null;
 const existing=legacy.status==='fulfilled'?legacy.value:null;
 const coverage=supplement?.radiusKm||(inMauritius?10:8);
 const radii=[...new Set(inMauritius?[3,10,coverage,25]:[3,8,coverage])].sort((a,b)=>a-b);
 const control=$('places-radius');
 control.replaceChildren(...radii.map(km=>el('option',{value:km},km+' km')),allRadiusOption);
 const chosen=preferredRadius==='all'||radii.includes(Number(preferredRadius))?preferredRadius:String(coverage);
 control.value=chosen;state.radius=chosen==='all'?Infinity:Number(chosen);

 const mappedPlaces=mappedVenues.map(venue=>({
  id:venue.placeId,name:venue.name,kind:venue.kind,lat:venue.mapPoint.lat,lon:venue.mapPoint.lon,geometryMethod:'point'
 }));
 const curatedIds=new Set(mappedVenues.flatMap(venue=>[venue.placeId,...(venue.aliases||[])]));
 const basePlaces=[...(existing?.places??[]),...(supplement?.places??[])];
 state.data.places=[...mappedPlaces,...basePlaces.filter(place=>!curatedIds.has(place.id))];
 state.menuAvailable=inMauritius||mappedVenues.length>0&&menus.status==='fulfilled';
 state.onlyWithPrices=state.menuAvailable&&id===initialCity.id&&params.get('preise')==='1';
 const kinds=new Set(state.data.places.map(place=>place.kind));
 const choices=kindOptions.filter(option=>!['stay','essentials'].includes(option.value)||kinds.has(option.value));
 if(['stay','essentials'].includes(state.kind)&&!kinds.has(state.kind))state.kind='all';
 $('places-kind').replaceChildren(...choices);
 $('full-map-kind').replaceChildren(...choices.map(option=>option.cloneNode(true)));
 $('places-kind').value=state.kind;$('full-map-kind').value=state.kind;syncMenuFilter();
 if(supplement){
  const download=$('city-map-download');download.href=url;download.hidden=false;
 }
 $('map-source-date').textContent=supplement?t('Kartenauszug abgerufen am {date}. Preise und Karte haben getrennte Quellenstände.',{date:dateLabel(supplement.retrievedAt)}):'';
 state.mapFitRequested=true;render();
 if(menus.status==='rejected')error(t('Speisekartenpreise konnten nicht geladen werden. Lade die Seite erneut.'));
 else if(extra.status==='rejected'||legacy.status==='rejected')error(t('Ein Teil der Ortsdaten konnte nicht geladen werden. Die Karte und vorhandene Orte bleiben verfügbar.'));
 if(state.menuAvailable&&city.currency!==targetCurrency){
  let storage;try{storage=localStorage;}catch{}
  loadRates(city.currency,{storage,fallback:fxSnapshot}).then(result=>{
   if(run!==loadId)return;
   state.rates=result.rates;render();
  });
 }
 if(!state.data.places.length&&extra.status==='fulfilled')$('places-result').textContent=t('Für dieses Ziel sind noch keine Orte erfasst.');
 privatePinsReady=renderPrivate();
}
function cityLink(path,extra={}){
 return path+'?'+new URLSearchParams({ort:state.cityId,...extra});
}
async function locate(){
 const tr=(de,en)=>ui.language==='de'?de:en;
 if(!navigator.geolocation){say(tr('Standort nicht verfügbar.','Location unavailable.'));return;}
 const requestedAt=loadId;
 const position=await new Promise(resolve=>navigator.geolocation.getCurrentPosition(
  ({coords})=>resolve(coords),error=>{
   say(error.code===1?tr('Standortfreigabe abgelehnt.','Location permission denied.'):
    tr('Standort nicht verfügbar.','Location unavailable.'));
   resolve(null);
  },{enableHighAccuracy:true,timeout:10000,maximumAge:15000}));
 if(!position||requestedAt!==loadId)return;
 const result=nearbyDestinationChoices(position,destinationCenters);
 if(result.status!=='found'){
  say(result.status==='imprecise'?tr('Der Standort ist zu ungenau.','Your location is too imprecise.'):
   tr('Kein erfasstes Reiseziel in deiner Nähe.','There is no catalogued destination near you.'));
  return;
 }
 const current=result.choices.some(item=>item.city.id===state.cityId);
 if(!current&&result.direct){
  const route=cityLink('orte.html',{ort:result.direct,ansicht:'karte'});
  history.replaceState(null,'',link(route));
  await loadCity(result.direct);
 }else if(!current){
  $('places-city').focus({preventScroll:true});
  say(tr('Wähle ein Reiseziel in deiner Nähe.','Choose a destination near you.'));
  return;
 }
 localPosition={lat:position.latitude,lon:position.longitude,label:tr('Dein Standort','Your location')};
 if(state.view!=='map')setView('map');
 map?.locate(localPosition);
}
$('places-query').value=state.query;
if(useExperience)experience=installMapExperience({ui,cities,currentCity:()=>cityContext(state.cityId),cityLink,
 changeTheme(next){dark=next;map?.setTheme(next);},
 locate,report:startDraft,say,onClosePin(){map?.clearExperience();},
 onReportSaved:renderPrivate,
 openAlternative(entry,range){
  const currentUnits=range.members.find(member=>member.offerId===entry.offer.id)?.units;
  if(!currentUnits)return null;
  const available=selectPlaces(state.data,{cityId:state.cityId,radius:Infinity},restaurantVenues,catalogOffers);
  const candidates=range.offers.flatMap(offer=>{
   const units=range.members.find(member=>member.offerId===offer.id)?.units;
   if(!units||offer.amount/units>=entry.offer.amount/currentUnits)return [];
   const place=available.find(item=>item.id!==entry.id&&item.offers.some(price=>price.id===offer.id));
   return place&&distanceKm(entry.place,place)<=3?[{place,offer,amount:offer.amount/units}]:[];
  }).sort((a,b)=>a.amount-b.amount);
  const best=candidates[0];
  if(!best)return null;
  return {name:best.place.name,open:()=>focusPlaceOnMap(publicMapEntry({...best.place,offers:[best.offer,...best.place.offers.filter(offer=>offer.id!==best.offer.id)]}),16)};
 },
 onCurrency(value){
  if(!value)return ['EUR','CHF','USD','GBP'].includes(targetCurrency)?targetCurrency:'EUR';
  try{localStorage.setItem('localwink-currency',value);}catch{return false;}
  targetCurrency=value;
  const url=new URL(location.href);
  if(url.searchParams.has('waehrung')){
   url.searchParams.set('waehrung',value);
   history.replaceState(history.state,'',url);
  }
  render();
  const city=cityContext(state.cityId);
  let storage;try{storage=localStorage;}catch{}
  loadRates(city.currency,{storage,fallback:fxSnapshot}).then(result=>{
   if(city.id!==state.cityId)return;
   state.rates=result.rates;render();
  });
  return true;
 },priceLabel:compactLabel});
await loadCity(initialCity.id);
if(params.get('ansicht')==='karte'||experience){
 setView('map');
 if(params.get('ansicht')==='liste')experience?.showList();
}
const requestedReviewId=params.get('platz');
if(requestedReviewId){
 let place=state.results.find(place=>place.id===requestedReviewId);
 if(!place&&state.data.places.some(item=>item.id===requestedReviewId)){
  $('places-radius').value='all';state.radius=Infinity;render();
  place=state.results.find(place=>place.id===requestedReviewId);
 }
 if(place)focusPlaceOnMap(publicMapEntry(place),16);
 else if(experience)say(ui.language==='de'?'Dieser Ort ist derzeit nicht im Ortskatalog.':'This place is currently missing from the places catalogue.');
}
const requestedPin=params.get('preisnotiz');
if(requestedPin)void privatePinsReady?.then(()=>{
 if(state.cityId!==initialCity.id)return;
 const ownPin=state.notePins.find(note=>note.id===requestedPin);
 if(!ownPin)return;
 extraMapEntry=privateMapEntry(ownPin);
 focusPlaceOnMap(extraMapEntry,17);
});

if(!params.has('ort')&&!params.has('platz')&&!location.hash)experience?.startIntro();
