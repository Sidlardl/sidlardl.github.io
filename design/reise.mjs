import {formatPersonUnit} from './i18n.mjs';
import {activityImageKey} from './leicht-media.mjs';
import {renderCommunity} from './community-view.mjs';

import {countries,cities,categories,productsForCity,searchDestinations,cityContext,selectProducts,priceSummary,validateDraft} from './reise-data.mjs';
import {catalogOffers,loadCatalog,catalogStatus,selectCatalogOffers as selectOffers,displayCatalogOffer as displayOffer,contributionCityId,offerFreshness,localPrice} from './catalog-model.mjs';
import {art} from './reise-art.mjs';
import {displayCurrencies,fxSource,convertPrice,loadRates} from './fx.mjs';
import {fxSnapshot} from './fx-snapshot.mjs';
import {unitPrice} from './unit-price.mjs';
import {travelImages} from './media-data.mjs';
import {featuredDestinations,resolveHomeRoute} from './home-data.mjs';
const $=id=>document.getElementById(id);
const route=new URLSearchParams(location.search);
const initial=resolveHomeRoute(route);
const initialCategory=categories.some(category=>category.id===route.get('kategorie'))?route.get('kategorie'):'produce';
function storedPreference(key,fallback){try{return localStorage.getItem(key)||fallback;}catch{return fallback;}}
const preferred=storedPreference('localwink-currency','EUR');
const preferredMode=storedPreference('localwink-fx-mode','reference');
const state={...initial,category:initialCategory,query:(route.get('suche')||'').slice(0,120),segment:'all',scope:'nearby',contributionCity:null,currency:displayCurrencies.some(([code])=>code===preferred)?preferred:'EUR',fxMode:preferredMode==='personal'?'personal':'reference',fxByBase:{},fxLoading:new Set(),personalRates:{}};
function syncRoute(){const params=new URLSearchParams();if(state.countryId){params.set(state.cityId?'ort':'land',state.cityId||state.countryId);params.set('kategorie',state.category);if(state.query)params.set('suche',state.query);}history.replaceState(null,'',location.pathname+(params.size?'?'+params.toString():''));}
function personalRate(base){const key=base+'-'+state.currency;return Object.hasOwn(state.personalRates,key)?state.personalRates[key]:storedPreference('localwink-personal-fx-'+key,'');}
async function ensureFx(base,force=false){
 if(state.fxLoading.has(base)||(!force&&state.fxByBase[base]))return;
 state.fxLoading.add(base);
 let storage;try{storage=localStorage;}catch{}
 const result=await loadRates(base,{storage,force,fallback:fxSnapshot});
 state.fxByBase[base]=result;state.fxLoading.delete(base);
 if(cityContext(state.cityId)?.currency===base)renderProducts();
}
function convertedAmount(amount,base){return convertPrice(amount,base,state.currency,state.fxByBase[base]?.rates||fxSnapshot,{mode:state.fxMode,personalRate:personalRate(base)});}
function pricePair(original,amount,base,report,hasPrice=false,basis=null,priceKind='exact'){
 const converted=convertedAmount(amount,base);
 const formatted=converted?(priceKind==='from'?'Ab ':'')+(converted.kind==='same'?'':'≈ ')+new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}).format(converted.amount)+' '+state.currency:'—';
 const foreignBasis=basis?convertedAmount(basis.amount,base):null;
 const formatBasis=value=>value>0&&value<.01?'<0,01':new Intl.NumberFormat('de-DE',{maximumFractionDigits:2}).format(value);
 const localBasis=basis?el('small',{class:'basis-price'},'Berechnet: '+formatBasis(basis.amount)+' '+base+'/'+basis.unit):null;
 const targetBasis=foreignBasis?el('small',{class:'basis-price'},'Berechnet: '+(foreignBasis.kind==='same'?'':'≈ ')+formatBasis(foreignBasis.amount)+' '+state.currency+'/'+basis.unit):null;
 const sameCurrency=base===state.currency;
 return el('div',{class:'price-pair'+(sameCurrency?' single-currency':'')},el('div',{class:'price-cell'},el('strong',{class:hasPrice?'observed-price':'missing-price'},original),localBasis,report),sameCurrency?null:el('div',{class:'price-cell converted-cell'},el('strong',{class:converted?'converted-price':'missing-price'},formatted),targetBasis,el('span',{class:'conversion-kind'},converted?(converted.kind==='personal'?'Dein Kurs':'Referenzkurs'):(hasPrice?'Kurs fehlt':'Preis fehlt'))));
}
function renderFx(base){
 const sameCurrency=base===state.currency;
 document.body.classList.toggle('same-display-currency',sameCurrency);
 $('converted-price-heading').hidden=sameCurrency;
 document.querySelector('.price-pair-heading').classList.toggle('single-currency',sameCurrency);
 $('display-currency').value=state.currency;$('fx-mode').value=state.fxMode;
 $('personal-fx').hidden=state.fxMode!=='personal'||base===state.currency;
 $('personal-fx-label').textContent='1 '+state.currency+' = wie viele '+base+'?';
 if(document.activeElement!==$('personal-fx-rate'))$('personal-fx-rate').value=personalRate(base);
 $('personal-fx-rate').setAttribute('aria-invalid',String(state.fxMode==='personal'&&base!==state.currency&&!convertedAmount(1,base)));
 const sample=convertedAmount(1,base),result=state.fxByBase[base];
 $('fx-summary-title').textContent=state.currency+' · '+(sameCurrency?'Landeswährung':state.fxMode==='personal'?'Dein Wechselkurs':'Referenzkurs');
 $('fx-summary-rate').textContent=base===state.currency?'Identisch mit der Landeswährung':sample?'1 '+state.currency+' ≈ '+new Intl.NumberFormat('de-DE',{maximumFractionDigits:2}).format(1/sample.rate)+' '+base+(sample.kind==='personal'?' · selbst angegeben':' · '+dateLabel(sample.date)):state.fxLoading.has(base)&&state.fxMode==='reference'?'Kurs wird geladen …':'Umrechnung nicht verfügbar';
 const note=$('fx-note');note.replaceChildren();
 if(base===state.currency){note.append('Landes- und Anzeigewährung sind identisch.');return;}
 if(state.fxMode==='personal'){
  note.append(sample?'Dein Wechselkurs: 1 '+state.currency+' = '+personalRate(base)+' '+base+'. Nur auf diesem Gerät; kein allgemeiner Marktkurs.':'Trage ein, wie viel '+base+' du tatsächlich für 1 '+state.currency+' erhalten hast. Gebühren gegebenenfalls einrechnen.');return;
 }
 if(sample){
  const age=Math.floor((Date.now()-Date.parse(sample.date+'T00:00:00Z'))/86400000);
  note.append('1 '+state.currency+' ≈ '+new Intl.NumberFormat('de-DE',{maximumFractionDigits:4}).format(1/sample.rate)+' '+base+' · Kursstand '+dateLabel(sample.date)+(age>3?' · Älterer Kurs':'')+(result?.status==='live'?'':' · Gespeicherter Stand')+'. ');
 }else note.append(state.fxLoading.has(base)?'Referenzkurs wird geladen. ':'Kein ausreichend aktueller Referenzkurs verfügbar. ');
 note.append(el('a',{href:fxSource,target:'_blank',rel:'noopener noreferrer'},'Kursquelle: Frankfurter'),'. Referenzkurs; Bank-, Bargeld- und Kartenkurse können abweichen.');
}
function el(tag,attrs={},...children){const n=document.createElement(tag);for(const [key,value]of Object.entries(attrs)){if(value!==null&&value!==undefined)n.setAttribute(key,String(value));}for(const child of children.flat()){if(child!==null&&child!==undefined)n.append(typeof child==='string'?document.createTextNode(child):child);}return n;}
function picture(scene,cls=''){const box=el('div',{class:cls,'aria-hidden':'true'});box.innerHTML=art(scene);return box;}
function travelPicture(key,cls='',eager=false,sizeOverride=null){
 const media=travelImages[key];if(!media)return null;
 const sizes=sizeOverride||(eager?'(max-width: 720px) calc(100vw - 40px), 320px':'(max-width: 720px) calc(100vw - 40px), (max-width: 1000px) 45vw, 380px');
 const fallback=media.variants.find(v=>v.type==='image/webp'&&v.width===480);
 const visual=el('picture');
 for(const type of ['image/avif','image/webp']){
  const variants=media.variants.filter(v=>v.type===type);
  if(variants.length)visual.append(el('source',{type,srcset:variants.map(v=>v.src+' '+v.width+'w').join(', '),sizes}));
 }
 const img=el('img',{src:fallback.src,width:fallback.width,height:fallback.height,alt:media.alt,loading:eager?'eager':'lazy',decoding:'async',fetchpriority:eager?'high':'auto',sizes});
 const caption=el('figcaption',{},media.caption||(cls==='activity-art'&&media.role==='destination'?'Beispielbild':''));
 if(media.credit?.required){
  const {title,sourceUrl,author,authorLabel,authorUrl,license,licenseUrl}=media.credit;
  const link=(label,href)=>el('a',{href,target:'_blank',rel:'noopener noreferrer'},label);
  if(caption.textContent)caption.append(' · ');
  caption.append(link(title||media.alt,sourceUrl),' · ',link(authorLabel||author,authorUrl),' · ',link(license,licenseUrl),' · Zugeschnitten und komprimiert');
 }
 const figure=el('figure',{class:'travel-visual '+cls},visual,caption);
 img.addEventListener('error',()=>{visual.hidden=true;caption.textContent='Bild gerade nicht verfügbar';figure.classList.add('media-unavailable');},{once:true});
 visual.append(img);return figure;
}
function activityPicture(offer){
 return travelPicture(activityImageKey(offer),'activity-art');
}
function notify(text){$('status').textContent=text;clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('status').textContent='',4500);}
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function closePlaces(){$('place-results').hidden=true;}
function showDestinations(){
 const query=$('place-query').value,found=searchDestinations(query),target=$('place-results');target.replaceChildren();target.hidden=false;$('clear-place-query').hidden=!query;
 if(!query.trim()){
  target.append(el('p',{class:'result-label'},'Reiseziel auswählen'));
  const suggested=[cityContext(state.cityId),...cities.filter(c=>['belle-mare','lisbon','antalya','bangkok','cancun','hurghada'].includes(c.id))].filter((c,i,all)=>c&&all.findIndex(x=>x?.id===c.id)===i);
  for(const c of suggested)target.append(el('button',{class:'place-result',type:'button','data-city':c.id},el('strong',{},c.name),el('span',{},countries.find(x=>x.id===c.country).name)));
  target.append(el('p',{class:'no-places'},'Land oder Ort eingeben · '+cities.length+' Ziele im Aufbau.'));return;
 }
 if(found.countries.length){target.append(el('p',{class:'result-label'},'Länder'));
 for(const c of found.countries.slice(0,6)){target.append(el('button',{class:'place-result',type:'button','data-country':c.id},el('strong',{},c.name),el('span',{},'Orte ansehen')));}}
 if(found.cities.length){target.append(el('p',{class:'result-label'},'Städte & Urlaubsorte'));
 for(const c of found.cities.slice(0,12)){target.append(el('button',{class:'place-result',type:'button','data-city':c.id},el('strong',{},c.name),el('span',{},countries.find(x=>x.id===c.country).name)));}}
 if(found.countries.length>6||found.cities.length>12)target.append(el('p',{class:'no-places'},'Weitere Treffer vorhanden. Gib den Ortsnamen genauer ein.'));
 if(!found.countries.length&&!found.cities.length)target.append(el('p',{class:'no-places'},'Dieser Ort ist noch nicht angelegt. Versuche einen nahegelegenen Ort oder das Land.'));
}
function chooseCity(id){const city=cityContext(id);if(!city)return;state.cityId=id;state.countryId=city.country;state.query='';state.segment='all';$('product-query').value='';$('restaurant-segment').value='all';syncRoute();closePlaces();$('place-query').value='';$('clear-place-query').hidden=true;loadVisibleCatalog(city.country);renderPlace();$('heading').setAttribute('tabindex','-1');$('heading').focus({preventScroll:true});}
function chooseCountry(id){if(!countries.some(c=>c.id===id))return;state.countryId=id;state.cityId=null;state.query='';syncRoute();closePlaces();$('place-query').value='';$('clear-place-query').hidden=true;renderPlace();}
function renderHome(){
 document.title='LocalWink · Was kostet dein Reiseziel?';
 document.querySelector('.prototype-note').textContent='Private Vorschau · Preise mit Quelle und Datum';
 $('places-link').hidden=true;$('notes-link').href='notizen.html';
 renderCommunity(null,state.category);
 if(!$('featured-destinations').children.length){
  $('featured-destinations').replaceChildren(...featuredDestinations.map((item,index)=>{
   const image=travelPicture(item.image,'home-destination-image',index<2,'(max-width: 720px) 44vw, (max-width: 1000px) 19vw, 208px');
   const credit=image?.querySelector('figcaption');
   if(image)image.querySelector('img').alt='';
   credit?.remove();
   return el('li',{},el('a',{class:'home-destination',href:'reise.html?land='+encodeURIComponent(item.countryId)},
    image,el('strong',{},countries.find(country=>country.id===item.countryId)?.name)),credit?.textContent?el('small',{class:'photo-license'},...credit.childNodes):null);
  }));
 }
}
function loadVisibleCatalog(country){
 return loadCatalog(country).catch(()=>{}).then(()=>{if(cityContext(state.cityId)?.country===country)renderPlace();});
}
function renderPlace(){
 const country=countries.find(c=>c.id===state.countryId),city=cityContext(state.cityId);
 const home=!country;
 document.body.classList.toggle('home-page',home);
 $('home-view').hidden=!home;$('destination-intro').hidden=home;
 $('place-query-label').textContent=home?'Oder suche dein Reiseziel':'Wohin geht’s?';
 $('country-view').hidden=home||!!city;$('city-view').hidden=home||!city;
 if(home){renderHome();return;}
 if(!city)renderCommunity(null,state.category);
 $('notes-link').href='notizen.html?ort='+encodeURIComponent(city?.id||'belle-mare');
 const hasCatalog=city&&catalogOffers.some(o=>o.country===city.country);
 $('heading').textContent=city?'Preischeck für '+city.name:'Wohin in '+country.name+'?';
 $('intro-text').textContent=city?(hasCatalog||catalogStatus(city.country)!=='loaded'?'Lebensmittel, Essen gehen und Erlebnisse. Herkunft und Preisstand stehen beim Angebot.':'Die Preisübersicht für diesen Ort entsteht gerade. Eigene bezahlte Preise kannst du schon festhalten.'):'Wähle eine Stadt oder einen Urlaubsort, um Preise im passenden Umfeld zu vergleichen.';
 const pilot=city?.country==='mu';
 $('places-link').hidden=!pilot;$('places-link').href='orte.html?ort='+encodeURIComponent(city?.id||'belle-mare');
 document.title='LocalWink · '+(city?city.name:country.name);
 document.querySelector('.prototype-note').textContent=hasCatalog||city&&catalogStatus(city.country)!=='loaded'?'Private Vorschau · Preisstand direkt am Angebot':'Private Vorschau · Preise für diesen Ort werden recherchiert';
 $('breadcrumb').replaceChildren(el('button',{type:'button','data-country':country.id},country.name),el('span',{'aria-hidden':'true'},'/'),el('span',{},city?city.name:'Ort auswählen'));
 const cityPhoto=city&&[city.id+'-unsplash-real',city.id+'-licensed-photo',city.id+'-destination-real',
  city.id==='seoul'?'seoul-palace-real':null].find(key=>travelImages[key]?.role==='destination');
 const image=travelPicture(city?cityPhoto:featuredDestinations.find(item=>item.countryId===country.id)?.image,'destination-visual',true);
 const introArt=$('intro-art');
 introArt.replaceChildren(image||picture('city'));
 introArt.classList.toggle('has-travel-image',!!image);
 introArt.classList.toggle('has-photo',!!image);
 if(image)introArt.removeAttribute('aria-hidden');else introArt.setAttribute('aria-hidden','true');
 $('country-view').hidden=!!city;$('city-view').hidden=!city;
 if(!city){$('country-heading').textContent='Orte in '+country.name;$('city-options').replaceChildren(...cities.filter(c=>c.country===country.id).map(c=>el('button',{type:'button',class:'city-option','data-city':c.id},picture(c.country==='mu'||c.id==='porto'?'water':'city','city-art'),el('strong',{},c.name),el('span',{},'Preisübersicht ansehen'))));}
 else renderProducts();
}
function revealActiveCategory(){
 const strip=$('categories');
 if(strip.dataset.active===state.category)return;
 strip.dataset.active=state.category;
 requestAnimationFrame(()=>{
  const active=[...strip.querySelectorAll('[data-category]')].find(button=>button.dataset.category===state.category);
  if(!active)return;
  const buttonBox=active.getBoundingClientRect(),stripBox=strip.getBoundingClientRect();
  // Move only the horizontal category strip; retain the reader's page position.
  strip.scrollLeft+=buttonBox.left-stripBox.left-(strip.clientWidth-buttonBox.width)/2;
 });
}
function renderCatalogAvailability(city){
 const availability=catalogStatus(city.country),partial=catalogOffers.some(o=>o.country===city.country);
 const notice=$('catalog-load-status');notice.hidden=availability==='loaded';notice.replaceChildren();
 $('product-list').setAttribute('aria-busy',String(!partial&&(availability==='idle'||availability==='loading')));
 if(availability==='loaded')return false;
 const failed=availability==='error';
 const message=partial?(failed?'Du siehst die gespeicherten Preise. Weitere Länderpreise konnten nicht geladen werden.':'Du siehst einen gespeicherten Teilstand. Weitere Länderpreise werden geladen …'):(failed?'Die Preise konnten nicht geladen werden. Prüfe deine Verbindung und versuche es erneut.':'Preise für '+city.countryName+' werden geladen …');
 notice.append(el('p',{role:'status'},message));
 if(failed)notice.append(el('button',{type:'button',class:'text-button','data-retry-catalog':city.country},'Erneut laden'));
 if(availability==='idle')loadVisibleCatalog(city.country);
 if(partial)return false;
 $('scope-filter').hidden=true;$('empty-search').hidden=true;document.querySelector('.table-heading').hidden=true;
 $('product-list').className='';$('product-list').replaceChildren();
 $('data-note').textContent=failed?'Nicht geladene Länderpreise sind keine Aussage über das Preisangebot vor Ort.':'';
 $('places-title').textContent='Preise vor Ort';$('places-text').textContent='Eigene bezahlte Preise kannst du auch jetzt festhalten.';
 return true;
}
function renderProducts(){
 revealActiveCategory();
 renderCommunity(state.cityId,state.category,{query:state.query,renderPrice:item=>pricePair(new Intl.NumberFormat('de-DE',{maximumFractionDigits:4}).format(Number(item.amount))+' '+item.currency,Number(item.amount),item.currency,null,true)});
 const city=cityContext(state.cityId);if(!city)return;
 ensureFx(city.currency);renderFx(city.currency);
 const category=categories.find(c=>c.id===state.category);
 $('category-title').textContent=category.name;
 $('comparison-context').textContent=city.name+' · Originalwährung '+city.currency;
 $('restaurant-filter').hidden=state.category!=='dining';
 document.querySelectorAll('[data-category]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===state.category)));
 if(renderCatalogAvailability(city))return;
 const hasCatalog=catalogOffers.some(o=>o.country===city.country);
 const menuMode=hasCatalog?'catalog':'legacy';
 if($('restaurant-segment').dataset.mode!==menuMode){
  const options=hasCatalog?[['all','Alle Restaurantarten'],['restaurant','Restaurant'],['takeaway','Zum Mitnehmen'],['street','Imbiss & Streetfood'],['hotel','Hotelrestaurant'],['simple','Einfaches Restaurant'],['upscale','Gehobenes Restaurant']]:[['all','Alle Restaurantarten'],['street','Imbiss & Streetfood'],['simple','Einfaches Restaurant'],['upscale','Gehobenes Restaurant']];
  $('restaurant-segment').replaceChildren(...options.map(([value,label])=>el('option',{value},label)));$('restaurant-segment').dataset.mode=menuMode;state.segment='all';
 }
 $('scope-filter').hidden=!hasCatalog;
 $('offer-scope').options[0].textContent='Region + Online';
 $('offer-scope').options[1].textContent='Ganz '+city.countryName;
 $('offer-scope').value=state.scope;
 document.querySelector('.filter-row').classList.toggle('pilot-filters',hasCatalog);
 $('product-query').placeholder=state.category==='produce'?'Zum Beispiel Tomaten':state.category==='dining'?'Zum Beispiel Hauptgericht':'Artikel oder Leistung suchen';
 if(hasCatalog){renderCatalog(city,category);return;}
 $('local-price-heading').textContent='Landeswährung · '+city.currency;
 $('converted-price-heading').textContent=state.currency;
 const items=selectProducts(state.category,state.query,state.segment);
 const target=$('product-list');target.replaceChildren();target.className=state.category==='activities'?'activity-prices':'';
 document.querySelector('.table-heading').hidden=state.category==='activities';
 for(const p of items){
  const summary=priceSummary(city.id,p.id);
  const report=el('button',{type:'button',class:'report-price','data-report':p.id,'aria-label':'Preis melden: '+p.name+' · '+formatPersonUnit(p.unit)},'Preis melden');
  const price=pricePair(summary.range===null?'Noch offen':'Preisbelege prüfen',null,city.currency,report);
  const body=el('div',{},el(state.category==='activities'?'h3':'div',{class:'product-name'},p.name),el('p',{class:'product-unit'},formatPersonUnit(p.unit)));
  const row=el('article',{class:state.category==='activities'?'activity-price':'product-row'},...(state.category==='activities'?[picture(p.scene,'activity-art')]:[]),body,price);target.append(row);
 }
 $('empty-search').hidden=items.length>0;
 $('data-note').textContent=state.category==='activities'?'Vergleichskategorien für Aktivitäten, keine buchbaren Angebote. Noch keine geprüften Preisbelege für '+city.name+'.':'Noch keine geprüften Preisbelege für '+city.name+'. Später siehst du hier Preisbereich, Preisstand und die Zahl der Meldungen.';
 $('places-title').textContent=state.category==='dining'?'Wo günstig essen?':state.category==='activities'?'Wo lohnt es sich?':'Wo günstig einkaufen?';
 $('places-text').textContent='Für '+city.name+' liegen noch keine belegten Empfehlungen in dieser Kategorie vor. Hier erscheinen später konkrete Orte mit gemeldetem Preis und Datum.';
 document.querySelectorAll('[data-category]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===state.category)));
}
function dateLabel(value){return value?value.split('-').reverse().join('.'):'';}
function renderCatalog(city,category){
 const items=selectOffers({category:state.category,cityId:city.id,scope:state.scope,query:state.query,segment:state.segment});
 $('category-title').textContent=category.name;
 $('comparison-context').textContent=(state.scope==='all'?'Angebote in '+city.countryName:'Region '+city.name+' + Onlineangebote')+' · Landeswährung '+city.currency;
 $('local-price-heading').textContent='Landeswährung · '+city.currency;
 $('converted-price-heading').textContent=state.currency;
 const target=$('product-list');target.replaceChildren();target.className=state.category==='activities'?'activity-prices':'';
 document.querySelector('.table-heading').hidden=state.category==='activities';
 for(const o of items){
  const shown=displayOffer(o),hasPrice=shown.price!=='Noch offen';
  const body=el('div',{},el(state.category==='activities'?'h3':'div',{class:'product-name'},o.name),el('p',{class:'product-unit'},formatPersonUnit(o.unit)),el('p',{class:'offer-provider'},o.provider+' · '+o.area));
  const local=localPrice(o,city.currency,state.fxByBase[city.currency]?.rates||fxSnapshot);
  const localLabel=local.amount===null?(hasPrice?'Kurs fehlt':'Noch offen'):(o.priceKind==='from'?'Ab ':o.priceKind==='free'?'Kostenlos · ':'')+(local.converted?'≈ ':'')+new Intl.NumberFormat('de-DE',{maximumFractionDigits:2}).format(local.amount)+' '+city.currency;
  if(hasPrice&&o.currency!==city.currency)body.append(el('p',{class:'offer-source-currency'},'Originalangebot: '+shown.price+(local.converted?' · umgerechnet mit Referenzkurs vom '+dateLabel(local.rateDate):' · Umrechnung derzeit nicht verfügbar')));
  const freshness=offerFreshness(o);if(freshness.label)body.append(el('p',{class:'price-freshness'},freshness.label));
  if(o.validUntil)body.append(el('p',{class:'price-freshness'},'Preis gültig'+(o.validFrom?' ab '+dateLabel(o.validFrom):'')+' bis '+dateLabel(o.validUntil)));
  if(o.purchaseNote)body.append(el('p',{class:'required-extra'},o.purchaseNote));
  for(const extra of o.requiredExtras||[]){const converted=convertedAmount(extra.amount,extra.currency);body.append(el('p',{class:'required-extra'},'Zusätzlich: '+new Intl.NumberFormat('de-DE').format(extra.amount)+' '+extra.currency+(converted&&converted.kind!=='same'?' (≈ '+new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}).format(converted.amount)+' '+state.currency+')':'')+' '+extra.label+'. '+extra.unit));}
  const price=pricePair(localLabel,local.amount,city.currency,el('button',{type:'button',class:'report-price','data-report':o.id,'aria-label':(hasPrice?'Preis ergänzen: ':'Preis melden: ')+o.name+' · '+formatPersonUnit(o.unit)},hasPrice?'Preis ergänzen':'Preis melden'),hasPrice,local.amount!==null?unitPrice({...o,amount:local.amount}):null,o.priceKind);
  const details=el('details',{class:'offer-source'},el('summary',{'aria-label':hasPrice?'Quelle zu '+o.name+' · '+o.provider+' · abgelesen '+dateLabel(o.checkedOn):'Was fehlt noch bei '+o.name+'?'},hasPrice?'Quelle · abgelesen '+dateLabel(o.checkedOn):'Was fehlt noch?'),el('p',{},o.conditions));
  if(o.validOn)details.append(el('p',{},'Ausgewählter Besuchstag: '+dateLabel(o.validOn)));
  if(shown.sourceUrl)details.append(el('a',{href:shown.sourceUrl,target:'_blank',rel:'noopener noreferrer'},'Originalquelle öffnen'));
  const row=el('article',{class:state.category==='activities'?'activity-price':'product-row'},...(state.category==='activities'?[activityPicture(o)]:[]),body,price,details);
  if(state.category==='activities'&&shown.sourceUrl&&hasPrice)row.append(el('a',{class:'activity-provider-link',href:shown.sourceUrl,target:'_blank',rel:'noopener noreferrer','aria-label':'Angebot ansehen: '+o.name+' bei '+o.provider},'Beim Anbieter ansehen',el('span',{'aria-hidden':'true'},' ↗')));
  target.append(row);
 }
 $('empty-search').hidden=items.length>0;
 const priced=items.filter(o=>displayOffer(o).price!=='Noch offen').length;
 $('data-note').textContent=priced+(priced===1?' Einzelangebot':' Einzelangebote')+' mit Preis · '+(items.length-priced)+((items.length-priced)===1?' offene Angabe.':' offene Angaben.')+' Ablesedatum ist kein bestätigtes Gültigkeitsdatum. Keine Erhebung eines ortsüblichen Preisbereichs.';
 $('places-title').textContent='So liest du die Preise';
 $('places-text').textContent=state.category==='activities'?'Achte auf Ort, Datum und Bezugsgröße: pro Person, Paket oder ganze Gruppe. Ab-Preise sind kein bestätigter Endpreis für deinen Termin. Enthaltene Leistungen und Verfügbarkeit direkt beim Anbieter prüfen.':state.category==='produce'||state.category==='groceries'?'Onlinepreise können von den Regalpreisen abweichen. Eine geprüfte Abholfiliale steht beim Angebot. Vergleiche Packungsgrößen und beachte mögliche Liefer- oder Abholgebühren.':state.category==='dining'?'Mitnahme, Restaurant und Hotel sind unterschiedliche Angebote. Vergleiche das konkrete Gericht und enthaltene Leistungen; einzelne Speisekarten belegen noch keinen ortsüblichen Preisbereich.':'Vergleiche die genaue Größe, Marke und Ausführung. Versand und Lieferzeit können zusätzlich relevant sein. Ein einzelnes Angebot zeigt noch keinen ortsüblichen Preisbereich.';
 document.querySelectorAll('[data-category]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===state.category)));
}
function chooseCategory(id){if(!categories.some(c=>c.id===id))return;state.category=id;state.query='';state.segment='all';$('product-query').value='';$('restaurant-segment').value='all';syncRoute();renderProducts();}
function openContribution(productId){
 const city=cityContext(contributionCityId(productId,state.cityId));if(!city)return;
 location.href='beitrag.html?ort='+encodeURIComponent(city.id)+'&kategorie='+encodeURIComponent(state.category)+(productId?'&artikel='+encodeURIComponent(productId):'');
}
$('categories').replaceChildren(...categories.map(c=>el('button',{type:'button',class:'category','data-category':c.id,'aria-pressed':String(c.id===state.category)},picture(c.scene,'category-visual'),el('span',{class:'category-name'},c.name))));
$('place-query').addEventListener('input',showDestinations);
$('place-query').addEventListener('focus',showDestinations);
$('place-query').addEventListener('keydown',e=>{if(e.key==='Escape')closePlaces();});
$('clear-place-query').addEventListener('click',()=>{$('place-query').value='';showDestinations();$('place-query').focus();});
for(const [id,direction] of [['destinations-back',-1],['destinations-next',1]]){
 $(id).addEventListener('click',()=>{const list=$('featured-destinations');list.scrollBy({left:direction*list.clientWidth*.8,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});
}
document.addEventListener('click',e=>{
 const retry=e.target.closest('[data-retry-catalog]');if(retry){const country=cityContext(state.cityId)?.country;if(country){loadVisibleCatalog(country);renderProducts();}return;}
 const city=e.target.closest('[data-city]');if(city){chooseCity(city.dataset.city);return;}
 const country=e.target.closest('[data-country]');if(country){chooseCountry(country.dataset.country);return;}
 const category=e.target.closest('[data-category]');if(category){chooseCategory(category.dataset.category);return;}
 const report=e.target.closest('[data-report]');if(report){openContribution(report.dataset.report);return;}
 if(!e.target.closest('.place-picker')&&!e.target.closest('#change-place'))closePlaces();
});
$('product-query').addEventListener('input',e=>{state.query=e.target.value;syncRoute();renderProducts();});
$('restaurant-segment').addEventListener('change',e=>{state.segment=e.target.value;renderProducts();});
$('offer-scope').addEventListener('change',e=>{state.scope=e.target.value;renderProducts();});
$('display-currency').replaceChildren(...displayCurrencies.map(([code,name])=>el('option',{value:code},code+' · '+name)));
$('display-currency').addEventListener('change',e=>{state.currency=e.target.value;try{localStorage.setItem('localwink-currency',state.currency);}catch{}renderProducts();});
$('fx-mode').addEventListener('change',e=>{state.fxMode=e.target.value;try{localStorage.setItem('localwink-fx-mode',state.fxMode);}catch{}renderProducts();});
$('personal-fx-rate').addEventListener('input',e=>{
 const base=cityContext(state.cityId)?.currency;if(!base)return;
 state.personalRates[base+'-'+state.currency]=e.target.value;
 try{localStorage.setItem('localwink-personal-fx-'+base+'-'+state.currency,e.target.value);}catch{}
 renderProducts();
});
$('refresh-fx').addEventListener('click',()=>{state.fxMode='reference';try{localStorage.setItem('localwink-fx-mode','reference');}catch{}const base=cityContext(state.cityId)?.currency;if(base)ensureFx(base,true);renderProducts();});
$('reset-product-query').addEventListener('click',()=>{state.query='';state.segment='all';$('product-query').value='';$('restaurant-segment').value='all';syncRoute();renderProducts();$('product-query').focus();});
$('open-contribution').addEventListener('click',()=>openContribution());
$('contribute-place').addEventListener('click',()=>openContribution());
$('product-query').value=state.query;
renderPlace();
