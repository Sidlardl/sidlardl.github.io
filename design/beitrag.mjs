import {createContributionLanguage} from './contribution-language.mjs';
import {configureSharing} from './share-contribution.mjs';
import {cities,cityContext,productsForCity} from './reise-data.mjs';
import {loadCatalog} from './catalog-model.mjs';
import {contributionCategories,contributionCategory,validateContribution,canMovePin,destinationMapView,hasDraftChanges} from './contribution-model.mjs?v=20261128-nav';
import {localDate} from './price-notes-model.mjs';
import {addPriceNote} from './price-notes-store.mjs';
import {savePlaceDraft,preparePhoto} from './place-store.mjs';
import {serializePrivatePhoto} from './private-media.mjs';
import {lockFormControls} from './form-lock.mjs';
import {addMapTiles} from './map-tiles.mjs';
const L10n=createContributionLanguage(),t=L10n.t;L10n.apply();
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
const fromMap=params.get('zur')==='karte';
const city=cityContext(params.get('ort'))||cityContext('belle-mare');
const state={cityId:city.id,amountCurrency:city.currency,location:null,origin:null,manual:true,photo:null,photoUrl:null,photoLoading:false,photoSequence:0,geoSequence:0,saving:false,dirty:false};
let map,marker,limitCircle;
let catalogRequest=0,prefillPending=true;
const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
$('discovery-city').replaceChildren(...cities.map(c=>{const option=el('option',L10n.cityName(c)+' · '+L10n.countryName(cityContext(c.id)));option.value=c.id;return option;}));$('discovery-city').value=city.id;
for(const [value,name] of Object.entries(contributionCategories)){const label=el('label',''),radio=document.createElement('input');radio.type='radio';radio.name='category';radio.value=value;radio.checked=value===contributionCategory(params.get('kategorie'));label.append(radio,t(name));$('category-options').append(label);}
if(params.get('name'))$('discovery-shop').value=params.get('name').slice(0,120);
if(params.get('modus')==='place')$('discovery-form').elements.mode.value='place';
const preset={date:localDate(),shop:$('discovery-shop').value};
$('discovery-date').value=preset.date;$('discovery-date').max=preset.date;
function context(){const c=cityContext(state.cityId);$('city-summary').textContent=L10n.cityName(c)+' · '+L10n.countryName(c);$('amount-label').textContent=t('Bezahlt in {currency}',{currency:c.currency});const route=new URLSearchParams({ort:c.id});$('back-link').href=L10n.link((fromMap?'orte.html':'leicht.html')+'?'+route);if(fromMap)route.set('zur','karte');$('add-another').href=L10n.link('beitrag.html?'+route);suggestions();reviewCurrency();loadSuggestions();}
function loadSuggestions(){
 const request=++catalogRequest,selected=state.cityId;
 $('catalog-suggestion-status').hidden=false;$('catalog-suggestion-status').textContent=t('Artikelvorschläge werden geladen. Du kannst bereits selbst etwas eingeben.');
 return loadCatalog(cityContext(selected).country).then(()=>{
  if(request!==catalogRequest||state.cityId!==selected)return;
  if(prefillPending&&selected===city.id&&!state.dirty&&!state.saving&&!$('discovery-form').hidden&&!$('discovery-name').value&&!$('paid-unit').value){
   const prefill=productsForCity(selected).find(p=>p.id===params.get('artikel'));
   if(prefill){$('discovery-name').value=preset.name=prefill.name;$('paid-unit').value=preset.unit=prefill.unit;$('category-options').querySelector('[value="'+contributionCategory(prefill.category)+'"]').checked=true;mode();}
  }
  prefillPending=false;suggestions();$('catalog-suggestion-status').hidden=true;
 }).catch(()=>{if(request!==catalogRequest||state.cityId!==selected)return;$('catalog-suggestion-status').textContent=t('Weitere Artikelvorschläge sind gerade nicht erreichbar. Gib Artikel und Menge einfach selbst ein.');});
}
function reviewCurrency(){const current=cityContext(state.cityId).currency;if(!$('paid-amount').value.trim())state.amountCurrency=current;const changed=state.amountCurrency!==current;$('currency-change-notice').hidden=!changed;$('currency-change-text').textContent=changed?t('Du hast den Betrag in {previous} eingegeben. Für diesen Ort gilt {current}.',{previous:state.amountCurrency,current}):'';$('confirm-paid-currency').textContent=t('Der Betrag stimmt in {currency}',{currency:current});}
$('paid-amount').addEventListener('input',()=>{state.amountCurrency=cityContext(state.cityId).currency;reviewCurrency();});
$('confirm-paid-currency').addEventListener('click',()=>{state.amountCurrency=cityContext(state.cityId).currency;state.dirty=true;reviewCurrency();$('discovery-error').hidden=true;});
function suggestions(){const category=$('discovery-form').elements.category.value;$('article-suggestions').replaceChildren(...productsForCity(state.cityId).filter(p=>contributionCategory(p.category)===category).map(p=>{const option=el('option','');option.value=p.name;return option;}));}
const exampleByCategory={
 food:'Zum Beispiel Tomaten',dining:'Zum Beispiel große Pizza',
 activities:'Zum Beispiel Eintritt ins Museum',shopping:'Zum Beispiel Sonnencreme'
};
function mode(){const {mode,category}=$('discovery-form').elements;const place=mode.value==='place';$('entry-title').textContent=place?t('Welchen Ort hast du entdeckt?'):t('Was hast du bezahlt?');$('name-label').firstChild.textContent=place?t('Name des Ortes'):t('Artikel oder Aktivität');$('discovery-name').placeholder=place?t('Name des Geschäfts oder Anbieters'):t(exampleByCategory[category.value]);$('paid-unit').placeholder=t(category.value==='activities'?'z. B. 1 Person':'z. B. 1 Stück');$('price-fields').hidden=place;$('date-field').hidden=place;$('shop-label').hidden=place;for(const id of ['paid-amount','paid-unit','discovery-date'])$(id).required=!place;$('save-discovery').textContent=t('Privat speichern');if(place)$('pin-details').open=true;if(!state.location)status(place?t('Setze einen Pin per Standort oder auf der Karte.'):t('Standort optional, wenn du das Geschäft angibst.'));}
function status(message){$('location-status').textContent=message;}
function ensureMap(){
 $('pin-details').open=true;
 $('location-map-section').hidden=false;
 if(!globalThis.L){status(t('Die Karte konnte nicht geladen werden. Lade die Seite mit Verbindung erneut. Für einen Preis kannst du auch den Geschäftsnamen angeben.'));return false;}
 if(!map){const view=destinationMapView(state.cityId);map=L.map('discovery-map',{scrollWheelZoom:false}).setView(view.center,view.zoom);addMapTiles(map,$('tile-status'),$('retry-map'));map.on('click',event=>setPoint(event.latlng.lat,event.latlng.lng));if(view.sourceUrl){map._localWinkAttribution=t('Ortsmitte:')+' <a href="'+view.sourceUrl+'" target="_blank" rel="noopener noreferrer">'+view.source+'</a>';map.attributionControl?.addAttribution(map._localWinkAttribution);}}
 requestAnimationFrame(()=>map.invalidateSize());return true;
}
function setPoint(lat,lon,fromGps=false,accuracy){
 if(state.saving)return false;
 const target={lat,lon};if(!canMovePin(state.origin,target,state.manual)){if(marker&&state.location)marker.setLatLng([state.location.lat,state.location.lon]);status(t('Der Pin kann hier bis 20 m verschoben werden. Für eine andere Position: „Standort stimmt nicht“.'));return false;}
 if(!fromGps){state.geoSequence++;$('use-location').disabled=false;}
 state.location={...target,method:fromGps?'gps':state.manual?'manual':'corrected',...(!state.manual&&state.origin?{accuracy:state.origin.accuracy}:{}),...(accuracy!==undefined?{accuracy}:{})};state.dirty=true;
 if(map){if(marker)marker.setLatLng([lat,lon]);else marker=L.marker([lat,lon],{draggable:true,icon:L.divIcon({className:'discovery-pin',iconSize:[22,22],iconAnchor:[11,11]}),title:t('Dein Standort')}).addTo(map).on('dragend',event=>{const p=event.target.getLatLng();setPoint(p.lat,p.lng);});}
 $('remove-location').hidden=false;$('unlock-location').hidden=state.manual;
 $('pin-summary-state').textContent=t('Pin gesetzt');
 status((state.manual?t('Manuell gesetzter Pin'):fromGps?t('Standort übernommen'):t('Standort korrigiert'))+(state.location.accuracy!==undefined?' · '+t('gemeldete Genauigkeit ca. {metres} m',{metres:Math.round(state.location.accuracy)}):'')+'. '+t('Reiseort oben bitte prüfen.'));return true;
}
function manual(){if(state.saving)return;state.geoSequence++;state.manual=true;state.origin=null;if(limitCircle){limitCircle.remove();limitCircle=null;}$('use-location').disabled=false;$('unlock-location').hidden=true;if(ensureMap())status(t('Tippe auf den Ort oder verschiebe die Karte und übernimm die Kartenmitte.'));}
$('manual-location').addEventListener('click',manual);$('unlock-location').addEventListener('click',manual);
$('use-map-center').addEventListener('click',()=>{if(map){const p=map.getCenter();setPoint(p.lat,p.lng);}});
$('remove-location').addEventListener('click',()=>{if(state.saving)return;state.geoSequence++;state.location=null;state.origin=null;state.manual=true;marker?.remove();marker=null;limitCircle?.remove();limitCircle=null;$('remove-location').hidden=true;$('unlock-location').hidden=true;$('use-location').disabled=false;$('pin-summary-state').textContent=t('Auf Karte wählen');status(t('Pin entfernt. Du kannst einen anderen Ort setzen oder den Geschäftsnamen angeben.'));});
$('use-location').addEventListener('click',()=>{
 if(state.saving)return;if(!navigator.geolocation){manual();status(t('Standort ist hier nicht verfügbar. Wähle ihn manuell auf der Karte.'));return;}
 const sequence=++state.geoSequence;$('use-location').disabled=true;status(t('Standort wird ermittelt …'));
 navigator.geolocation.getCurrentPosition(position=>{if(sequence!==state.geoSequence||state.saving)return;$('use-location').disabled=false;const {latitude:lat,longitude:lon,accuracy}=position.coords;state.origin={lat,lon,accuracy};state.manual=false;ensureMap();setPoint(lat,lon,true,accuracy);if(map){map.setView([lat,lon],18);limitCircle?.remove();limitCircle=L.circle([lat,lon],{radius:20,color:'#365b50',weight:1,fillOpacity:.08}).addTo(map);}},error=>{if(sequence!==state.geoSequence||state.saving)return;manual();status(error.code===1?t('Standort nicht freigegeben. Wähle den Ort manuell auf der Karte.'):t('Standort konnte nicht ermittelt werden. Wähle den Ort manuell auf der Karte.'));},{enableHighAccuracy:true,maximumAge:0,timeout:10000});
});
$('change-city').addEventListener('click',()=>{$('city-select-wrap').hidden=!$('city-select-wrap').hidden;});
$('discovery-city').addEventListener('change',()=>{state.geoSequence++;state.cityId=$('discovery-city').value;context();if(map&&!state.location){const view=destinationMapView(state.cityId);map.setView(view.center,view.zoom);if(map._localWinkAttribution)map.attributionControl?.removeAttribution(map._localWinkAttribution);map._localWinkAttribution=view.sourceUrl?t('Ortsmitte:')+' <a href="'+view.sourceUrl+'" target="_blank" rel="noopener noreferrer">'+view.source+'</a>':null;if(map._localWinkAttribution)map.attributionControl?.addAttribution(map._localWinkAttribution);}if(state.location)status(t('Reiseort geändert. Prüfe, ob dein gesetzter Pin noch zu diesem Ort gehört.'));});
$('discovery-form').elements.mode.forEach(r=>r.addEventListener('change',mode));$('category-options').addEventListener('change',()=>{suggestions();mode();});
const photoInputs=[$('discovery-photo'),$('discovery-camera')];
function removePhoto(){
 state.photoSequence++;
 state.photo=null;
 state.photoLoading=false;
 for(const input of photoInputs)input.value='';
 $('photo-result').hidden=true;
 $('discovery-preview').removeAttribute('src');
 if(state.photoUrl)URL.revokeObjectURL(state.photoUrl);
 state.photoUrl=null;
 $('photo-status').textContent=t('Dein Foto bleibt hier privat.');
}
$('remove-photo').addEventListener('click',()=>{if(!state.saving)removePhoto();});
for(const input of photoInputs)input.addEventListener('change',async()=>{
 if(state.saving)return;
 const file=input.files[0];
 if(!file){
  if(!photoInputs.some(other=>other.files.length))removePhoto();
  return;
 }
 for(const other of photoInputs)if(other!==input)other.value='';
 const sequence=++state.photoSequence;
 state.photo=null;
 state.photoLoading=true;
 state.dirty=true;
 $('photo-result').hidden=true;
 $('discovery-preview').removeAttribute('src');
 if(state.photoUrl)URL.revokeObjectURL(state.photoUrl);
 state.photoUrl=null;
 $('photo-status').textContent=t('Foto wird vorbereitet …');
 try{
  const photo=await preparePhoto(file);
  if(sequence!==state.photoSequence)return;
  state.photo=photo;
  state.photoUrl=URL.createObjectURL(photo.blob);
  $('discovery-preview').src=state.photoUrl;
  $('photo-result').hidden=false;
  $('photo-status').textContent=t('Foto vorbereitet · privat und noch nicht inhaltlich geprüft.');
 }catch(error){
  if(sequence===state.photoSequence){
   $('photo-status').textContent=L10n.error(error.message);
   $('photo-result').hidden=false;
  }
 }finally{
  if(sequence===state.photoSequence)state.photoLoading=false;
 }
});
$('discovery-form').addEventListener('input',()=>{state.dirty=true;});
$('discovery-form').addEventListener('submit',async event=>{
 event.preventDefault();if(state.saving)return;
 const showError=message=>{$('discovery-error').textContent=message;$('discovery-error').hidden=false;};
 const values=Object.fromEntries(new FormData(event.target));
 const result=validateContribution({...values,location:state.location,amountCurrency:state.amountCurrency},localDate());
 if(!result.ok){showError(L10n.error(result.error));return;}if(state.photoLoading){showError(t('Bitte kurz warten, bis das Foto vorbereitet ist.'));return;}
 if(($('discovery-photo').files.length||$('discovery-camera').files.length)&&!state.photo){showError(t('Bitte ein lesbares Foto wählen oder die Auswahl entfernen.'));return;}
 state.saving=true;state.geoSequence++;const unlock=lockFormControls($('discovery-form'));marker?.dragging.disable();$('save-discovery').textContent=t('Wird gespeichert …');$('discovery-error').hidden=true;
 try{if(result.type==='price')await addPriceNote({...result.draft,photo:await serializePrivatePhoto(state.photo)});else await savePlaceDraft(result.draft,state.photo);
  state.dirty=false;$('discovery-form').hidden=true;$('discovery-success').hidden=false;$('view-saved').href=L10n.link((result.type==='price'?'notizen.html?ort=':'orte.html?ort=')+encodeURIComponent(state.cityId));$('view-saved').textContent=result.type==='price'?t('Meine Notizen ansehen'):t('Meine Orte ansehen');$('discovery-success').focus();
  configureSharing({values,location:state.location,photo:state.photo,currency:cityContext(state.cityId).currency});}
 catch(error){showError(L10n.error(error.message)||t('Speichern fehlgeschlagen. Deine Eingaben bleiben erhalten.'));}
 finally{state.saving=false;unlock();$('use-location').disabled=false;marker?.dragging.enable();mode();}
});
addEventListener('beforeunload',event=>{
 if(!state.saving&&!state.dirty)return;
 const edited=state.saving||state.location||photoInputs.some(input=>input.files.length)||hasDraftChanges(Object.fromEntries(new FormData($('discovery-form'))),preset);
 if(edited){event.preventDefault();event.returnValue='';}
});
if(L10n.language==='en'){const note=el('p',t('Vorschläge können Originaltexte auf Deutsch enthalten. Du kannst eigene Angaben eingeben.'));note.className='private-hint';$('catalog-suggestion-status').after(note);}
context();mode();
const rawLat=params.get('lat'),rawLon=params.get('lon');if(rawLat&&rawLon&&canMovePin(null,{lat:Number(rawLat),lon:Number(rawLon)},true)){ensureMap();setPoint(Number(rawLat),Number(rawLon));map?.setView([Number(rawLat),Number(rawLon)],17);}
