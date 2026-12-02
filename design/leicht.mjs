import {createOfferSearch,readSearchFragment,searchFragment} from './offer-search.mjs';
import {nearbyPlaceTerm,nearbyRadiusKm,searchNearbyPlaces} from './nearby-place-search.mjs';
import {compassDirection,distanceKm} from './places-model.mjs';
import {travelPlanKeys} from './travel-budget.mjs';
import {formatPersonUnit} from './i18n.mjs';
import {createLightLanguage} from './leicht-language.mjs';
import {cities,countries,cityContext,searchDestinations} from './reise-data.mjs';
import {catalogOffers,displayCatalogOffer,loadCatalog,catalogStatus,offerFreshness,contributionCityId} from './catalog-model.mjs';
import {lightSelection,lightPrice,compactNumber,mandatoryCosts,isPromotionalPrice,needsActivityPriceReview,homeSearchIntent,selectHomePrices,homePriceChannel,historicDiningPriceDate} from './leicht-model.mjs';
import {destinationBadge,destinationIsReviewed} from './destination-quality.mjs';
import {transportByCity} from './transport-data.mjs';
import {countryCatalogs} from './catalog-index.mjs';
import {activityPhotoAssignments,imageCaption,productImageKey} from './leicht-media.mjs';
import {convertPrice,loadRates,displayCurrencies} from './fx.mjs';
import {fxSnapshot} from './fx-snapshot.mjs';
import {travelImages} from './media-data.mjs';
import {countryDestinations,resolveHomeRoute,requestNearbyDestinations} from './home-data.mjs';
import {destinationCenters} from './destination-centers.mjs';
import {restaurantVenues} from './restaurant-venues.mjs';
import {restaurantProfile,restaurantRoute} from './restaurant-profile.mjs';
import {unitPrice} from './unit-price.mjs';
import {rangeEntries,rangePrices} from './observed-ranges.mjs';
import {comparisonGroups} from './comparison-data.mjs';

const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
const discover=document.documentElement.classList.contains('design-entdecken');
let activityPartnerLinks={},activityPartnerRequest;
function loadActivityPartners(){
 if(activityPartnerRequest)return;
 activityPartnerRequest=fetch('/api/activity-partners',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6000)})
  .then(response=>response.ok?response.json():null).then(data=>{
   if(!data?.offers||Object.keys(data.offers).length===0)return;
   activityPartnerLinks=data.offers;
   if(state.tab==='activities'&&state.cityId)render();
  }).catch(()=>{});
}
function partnerOffer(offer){
 const partner=activityPartnerLinks[offer.id];
 if(partner?.provider!=='Viator')return null;
 const href=safeLink(partner.href), original=safeLink(offer.sourceUrl);
 if(!href||!original)return null;
 const target=new URL(href), source=new URL(original);
 return target.origin==='https://www.viator.com'&&target.origin===source.origin&&
  target.pathname.replace(/\/$/,'')===source.pathname.replace(/\/$/,'')?{href,provider:partner.provider}:null;
}
function relatedCommunity(offer){
 const query=new URLSearchParams({lang:L.language,aktivitaet:offer.id});
 if(offer.city)query.set('ort',offer.city);
 return el('a',{class:'quiet activity-community',href:'community.html?'+query},
  L.language==='en'?'Questions & tips':'Fragen & Tipps');
}
function activityPartnerDisclosure(){
 return el('small',{class:'activity-partner-disclosure'},
  t('activityPartnerDisclosure'));
}
const L=createLightLanguage({cities,countries}),t=L.t;
const legacyCategory=params.get('kategorie');
const route=resolveHomeRoute(params),localCities=countryDestinations(route.countryId);
const initialCity=route.cityId||(localCities.length===1?localCities[0].id:null);
const selectedCountry=initialCity?null:route.countryId;
const fromPriceSearch=params.get('zur')==='preissuche';
const previousSearch=!initialCity&&!selectedCountry?history.state?.localwinkHomeSearch:null;
let restoreHomePosition=typeof previousSearch?.query==='string'&&previousSearch.query.length<=120?previousSearch:null;
let restoredQuery=restoreHomePosition?.query;
const parentCountry=initialCity&&params.get('land')===route.countryId&&localCities.length>1?route.countryId:null;
const state={cityId:initialCity,tab:['prices','dining','activities','transport'].includes(params.get('bereich'))?params.get('bereich'):['dining','activities'].includes(legacyCategory)?legacyCategory:'prices',category:['produce','groceries','essentials','shopping'].includes(legacyCategory)?legacyCategory:'food',scope:'nearby',segment:'all',promotions:params.get('aktionen')==='1',query:initialCity?readSearchFragment(location.hash):'',currency:['EUR','USD','GBP','CHF'].includes(params.get('waehrung'))?params.get('waehrung'):'EUR',limit:20,rates:new Map(),loading:false,error:false};
let storage;
try{storage=localStorage;}catch{}
const linkedPrice=params.get('beleg'),linkTab=state.tab;
let requestedPrice=linkedPrice;
let dining,sequence=0,transportView,transportLoading=false,transportError=false;
let cityOverview, overviewLanguage, countryPhotos={}, sharedNotes=new Set();

let nearbyRun=0,nearbyStatus=null,nearbyChoices=[];
let nearbyPriceCity=restoreHomePosition?cities.find(city=>city.id===restoreHomePosition.nearbyCity):null;
let externalPlaceQuery='';
const pendingHomeCountries=new Set();
const pendingHomeRates=new Set();
const searchFeedback=$('search-feedback');
const shareSearches=searchFeedback.querySelector('#share-searches');
let searchFeedbackAvailable=false,externalPlacesAvailable=false,feedbackSearch=null;
let externalSearch=null;
const sharedSearches=new Set(),countedGaps=new Map();
const priorityFeedback=$('priority-feedback'),reportGap=$('report-search-gap');
const quality=new Map(cities.map(city=>[city.id,destinationIsReviewed(city.id)]));
const qualityFirst=(a,b)=>Number(quality.get(b.id))-Number(quality.get(a.id));
const badge=city=>destinationBadge(city.id,L.language,quality.get(city.id));
const automaticGapPreference='localwink-search-gaps-disabled';
const automaticGapDelay=1800;
let gapTerms=null,pendingGap=null,composingSearch=false;
const names=Object.fromEntries(['food','produce','groceries','essentials','shopping','dining','activities'].map(k=>[k,k]));
const date=value=>L.date(value);
function el(tag,attrs={},...children){const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs))if(v!==null&&v!==undefined)n.setAttribute(k,String(v));for(const child of children.flat())if(child!==null&&child!==undefined)n.append(typeof child==='string'?document.createTextNode(child):child);return n;}
function chevron(){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 16 16');svg.setAttribute('class','chevron');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d','m3 6 5 5 5-5');p.setAttribute('fill','none');p.setAttribute('stroke','currentColor');p.setAttribute('stroke-width','1.5');svg.append(p);return svg;}
function safeLink(url){try{const p=new URL(url);return p.protocol==='https:'&&!p.username&&!p.password?p.href:null;}catch{return null;}}
function photoCredit(meta){
 const c=meta?.credit;if(!c?.required)return null;
 const n=el('small',{class:'photo-credit'});
 const link=(label,url)=>safeLink(url)?el('a',{href:safeLink(url),target:'_blank',rel:'noopener noreferrer'},label):label;
 n.append(link(c.title||meta.alt,c.sourceUrl),' · ',link((c.authorLabel||c.author)+(c.authorUrl?.includes('arne-mueseler.com')?' / arne-mueseler.com':''),c.authorUrl),' · ',link(c.license,c.licenseUrl),el('span',{},t('photoChanges')+(c.shareAlike?' · '+t('photoShareAlike'):'')));
 return n;
}
function productLabel(label,item){
 const image=travelImages[productImageKey(item)];
 const file=image?.role==='product'&&image.variants.find(variant=>variant.width===120&&variant.type==='image/webp');
 if(!file)return label;
 const thumb=el('img',{class:'product-thumb',src:file.src,width:120,height:120,alt:'',loading:'lazy',decoding:'async'});
 thumb.addEventListener('error',()=>{thumb.hidden=true;},{once:true});
 return el('span',{class:'product-label'},thumb,label);
}
function photo(key,includeCredit=true,activityCard=false,eager=false,offer=null,sizes='(max-width:720px) calc(100vw - 40px), 480px'){const m=travelImages[key];if(!m)return null;const fallback=m.variants.find(v=>v.width===480&&v.type==='image/webp');if(!fallback)return null;const pic=el('picture');for(const type of ['image/avif','image/webp']){const variants=m.variants.filter(v=>v.type===type);if(variants.length)pic.append(el('source',{type,srcset:variants.map(v=>v.src+' '+v.width+'w').join(', '),sizes}));}const img=el('img',{src:fallback.src,width:fallback.width,height:fallback.height,alt:m.alt,loading:eager?'eager':'lazy',fetchpriority:eager?'high':null,decoding:'async'});pic.append(img);const caption=imageCaption(m,t,activityCard,offer);const fig=el('figure',{class:'photo','data-framing':m.displayFraming||'center'},pic,caption?el('figcaption',{},caption):null);if(includeCredit){const credit=photoCredit(m);if(credit)fig.append(el('figcaption',{class:'photo-license'},credit));}img.addEventListener('error',()=>{fig.hidden=true;},{once:true});return fig;}
function contribution(offer,cityId=state.cityId){const p=new URLSearchParams({ort:offer?contributionCityId(offer.id,cityId):cityId,kategorie:offer?.category||(state.tab==='prices'?(state.category==='food'?'produce':state.category):state.tab)});if(offer)p.set('artikel',offer.id);return L.link('beitrag.html?'+p);}
function locationLabel(offer){
 if(offer.region==='online')return t('online');
 if(offer.city&&cityContext(offer.city))return L.city(offer.city);
 if(['country','island'].includes(offer.region))return L.country(offer.country);
 return cityContext(state.cityId)?L.city(state.cityId):'';
}
function offerUnit(unit){
 const english=L.language==='en';
 const adult=formatPersonUnit(unit,L.language);
 if(!english)return adult;
 return adult.replace(/\b(?:1 Portion|1 Getränk|1 Tasse)\b/gi,
  term=>({'1 portion':'1 serving','1 getränk':'1 drink','1 tasse':'1 cup'})[term.toLowerCase()])
  .replace(/(\d+)\s+(?:Stunden|Std\.)/g,'$1 hr').replace(/(\d+)\s+Minuten/g,'$1 min');
}
function offerPrice(offer,city){return lightPrice(offer,city.currency,state.currency,state.rates.get(city.currency)?.rates||fxSnapshot,Date.now(),L.language);}
function priceDisplay(p,city){
 const suffix=(value,currency)=>value+' '+(currency==='EUR'?'€':currency);
 if(p.free)return {primary:t('free'),secondary:null};
 const local=p.local?suffix(p.local,city.currency):null;
 if(p.foreign)return {primary:suffix(p.foreign,state.currency),secondary:local};
 return {primary:local||p.original||null,secondary:null};
}
function priceCells(p,city){
 const values=priceDisplay(p,city);
 return [el('span',{class:'price-value price-primary','aria-label':values.primary||t('priceOpen')},
  values.primary||'—'),el('span',{class:'price-value foreign price-secondary'},values.secondary)];
}
const sharedCondition = /Aktionspreis|Filialpreis offen|Lieferadresse nicht gewählt|Onlinebeispiel|Enddatum offen|Versand zusätzlich/i;
function purchaseNotesFor(offer){
 const notes=(offer.purchaseNote||'').split(' · ').filter(Boolean);
 if(state.tab!=='prices'||offer.region!=='online')return notes;
 const country=countries.find(entry=>entry.id===offer.country)?.name;
 return notes.filter(note=>note!=='Online '+country&&!/^(?:örtlicher Preis offen|Filialpreis offen)$/i.test(note));
}
function diningVenueLink(offer){
 const city=cityContext(offer.city);
 if(!city||!offer.provider||offer.region==='online')return null;
 const venue=restaurantVenues.find(venue=>venue.city===city.id&&venue.providerId===offer.providerId);
 const params=new URLSearchParams({api:'1'});
 if(venue?.address){
  params.set('destination',[venue.name,venue.address,city.name].join(', '));
  return 'https://www.google.com/maps/dir/?'+params;
 }
 params.set('query',[offer.provider,city.name].join(', '));
 return 'https://www.google.com/maps/search/?'+params;
}
function details(offer,p,cityId=state.cityId,imageCredit=null){
 const forDining=offer.category==='dining';
 const content=el('div',{class:forDining?'offer-details dining-details':'offer-details'});
 const facts=forDining?el('div',{class:'dining-source-facts'}):content;
 const area=state.tab==='prices'&&offer.region==='online'?null:offer.area||locationLabel(offer);
 if(forDining){
  const href=diningVenueLink(offer);
  const title=href?el('a',{class:'dining-venue-link',href,target:'_blank',rel:'noopener noreferrer',
   'aria-label':t('diningVenueMap',{name:offer.provider})},offer.provider):el('strong',{},offer.provider);
  content.append(el('div',{class:'dining-venue'},title,offer.checkedOn?el('time',{datetime:offer.checkedOn},t('menuObserved',{date:date(offer.checkedOn)})):null));
  if(area)facts.append(el('p',{},area));
 }else{
  content.append(el('p',{class:'detail-label'},[offer.provider,area].filter(Boolean).join(' · ')),
   el('p',{},[offerUnit(offer.unit),t('checked',{date:date(offer.checkedOn)})].filter(Boolean).join(' · ')));
 }
 if(p.original)facts.append(el('p',{},t('original',{price:p.original})+' · '+
  (p.rateDate?t('conversionDate',{date:date(p.rateDate)}):t('conversionMissing'))));
 for(const cost of mandatoryCosts(offer))facts.append(el('p',{class:'detail-label'},t('extra',{cost})));

 const notes=purchaseNotesFor(offer).filter(note=>!sharedNotes.has(note)).join(' · ');
 if(notes&&notes!==offer.conditions)facts.append(el('p',{lang:'de'},notes));
 if(offer.conditions){
  const terms=el('p',{lang:'de'},offer.conditions);
  if(!forDining&&(offer.conditions.length>180||state.tab==='prices'&&offer.region==='online')){
   facts.append(el('details',{class:'full-source-note','data-source-offer':offer.id},
    el('summary',{},t('completeSourceNote')),
    !area&&offer.area?el('p',{lang:'de'},offer.area):null,terms));
  }else facts.append(terms);
 }
 if(offer.validOn)facts.append(el('p',{},t('visitDate',{date:date(offer.validOn)})));
 if(offer.validUntil)facts.append(el('p',{},t('validUntil',{date:date(offer.validUntil)})));
 const basis=unitPrice(offer);
 if(basis)facts.append(el('p',{},t('calculated',{price:L.number(basis.amount)+' '+offer.currency+'/'+basis.unit})));
 const actions=el('div',{class:'detail-actions'});
 const source=safeLink(offer.sourceUrl);
 if(source)actions.append(el('a',{class:forDining?'dining-source-button':null,href:source,target:'_blank',rel:'noopener noreferrer'},
  t(offer.channel==='provider-menu'&&forDining?'openMenu':offer.category==='activities'?'checkWithProvider':'source')));
 const contributionLink=el('a',{href:contribution(offer,cityId)},t('addOwnPrice'));
 if(forDining){
  if(source)content.append(actions);
  facts.append(el('p',{},t('menuPriceNote')),imageCredit,el('div',{class:'detail-actions'},contributionLink));
  content.append(el('details',{class:'full-source-note dining-source-note','data-source-offer':offer.id},
   el('summary',{},t(imageCredit?'menuDetailsWithPhoto':'menuDetails')),facts));
 }else{
  actions.append(contributionLink);
  content.append(actions);
 }
 return content;
}
function offerRow(offer,city,eager=false,imageKey=null,showDishPhoto=true){const p=offerPrice(offer,city),activity=state.tab==='activities';const row=el('details',{class:activity?'visual-card compact-activity':'price-item','data-offer-id':offer.id});const duration=discover&&activity?durationLabel(offer):null;const small=[offerUnit(offer.unit),duration,state.tab==='prices'&&offer.region==='online'?null:locationLabel(offer)].filter(Boolean).join(' · ');const freshness=offerFreshness(offer);const extras=mandatoryCosts(offer);const notices=purchaseNotesFor(offer).filter(note=>!sharedNotes.has(note));const warning=[...extras.map(x=>t('extra',{cost:x})),...notices,
 needsActivityPriceReview(offer,p.targetAmount,state.currency)?t('activityPriceReview'):null,
 freshness.state==='review-due'?t('oldPrice'):null].filter(Boolean).join(' · ');
 if(!activity){
  const place=state.tab==='prices'&&offer.region==='online'?null:locationLabel(offer);
  const summaryMeta=[offerUnit(offer.unit),state.tab==='dining'&&offer.city===city.id?null:place].filter(Boolean).join(' · ');
  const label=el('span',{class:'item-name'},offer.name,el('span',{class:'item-unit price-location'},summaryMeta));
  const alert=[...extras.map(cost=>t('extra',{cost})),
   freshness.state==='review-due'?t('oldPrice'):null,
   ...notices.filter(note=>/(?:vor Ort prüfen|Preis.*offen|Karte von|Aktion|Enddatum)/i.test(note))
  ].filter(Boolean).join(' · ');
  row.append(el('summary',{class:'price-summary price-overview'},(showDishPhoto&&dining?.thumbnail(offer,label,L))||productLabel(label,offer),...priceCells(p,city),chevron(),
   alert?el('span',{class:'price-summary-note cost-note'},alert):null));
 }else{
  const sum=el('summary'),image=photo(imageKey,!activity,activity,eager,offer);if(image)sum.append(image);
  const values=priceDisplay(p,city);
  sum.append(el('div',{class:'card-content'},el('div',{class:'card-top'},el('h3',{lang:'de'},offer.name),chevron()),
   el('p',{class:'card-unit'},small),el('div',{class:'card-price'},el('strong',{},values.primary||t('priceOpen')),
   values.secondary?el('span',{},values.secondary):null)));
  if(warning)sum.append(el('p',{class:'offer-warning'},warning));row.append(sum);
 }
 const dishCredit=showDishPhoto&&offer.category==='dining'?dining?.credit(offer,L):null;
 const content=details(offer,p,city.id,dishCredit);
 if(activity){
  appendActivityCredit(content,imageKey);
  const partner=partnerOffer(offer);
  if(!discover&&partner)content.append(el('p',{},el('a',{href:partner.href,target:'_blank',rel:'sponsored nofollow noopener noreferrer'},t('openOffer')),
   ' ',activityPartnerDisclosure()));
  content.append(relatedCommunity(offer));
 }
 row.append(content);return discover&&activity?discoverActivity(row,offer):row;}
function durationLabel(offer){
 if(offer.optionId==='iconic-24h')return null;
 const minutes=offer.durationMinutes;
 if(!Number.isSafeInteger(minutes)||minutes<=0||/(?:minuten|stunden|std\.|minutes?|hours?)/i.test(offer.unit))return null;
 return t('activityDuration',{minutes:L.number(minutes)});
}
function discoverActivity(row,offer){
 const summary=row.querySelector('summary');
 const image=summary.querySelector('.photo');
 const content=summary.querySelector('.card-content');
 content.querySelector('.card-top .chevron').remove();
 const price=content.querySelector('.card-price');
 const warning=summary.querySelector('.offer-warning');
 const partner=partnerOffer(offer);
 const source=partner?.href||safeLink(offer.sourceUrl);
 const action=source?el('a',{class:'discovery-offer',href:source,target:'_blank',rel:partner?'sponsored nofollow noopener noreferrer':'noopener noreferrer',
  'aria-label':t('openNamedOffer',{name:offer.provider})},t('openOffer')):null;
 const actions=price||action?el('div',{class:'discovery-card-actions'},price,action):null;
 const body=el('div',{class:'discovery-activity-body'},content,warning,actions,partner?activityPartnerDisclosure():null);
 summary.replaceChildren(t('activityDetails'),chevron());
 body.append(row);
 return el('article',{class:'discovery-activity'},image,body);
}
function appendActivityCredit(content,key){
 const credit=photoCredit(travelImages[key]);
 if(credit)content.append(el('p',{class:'activity-credit'},el('span',{},t('activityPhotoCredit')),credit));
}
const activityVariants=[
 {id:'zoo-berlin',name:'Zoo Berlin',tickets:new Map([
  ['de-berlin-zoo-online','zooOnline'],['de-berlin-zoo-counter','zooCounter']
 ])},
 {id:'bellver',name:'Castell de Bellver',tickets:new Map([
  ['es-palma-bellver-entry','bellverEntry'],['es-palma-bellver-sunday','bellverSunday']
 ])}
];
function activityVariantCard({group,offers},city,eager=false,imageKey=null){
 const card=el('details',{class:'visual-card compact-activity','data-offer-id':'activity-'+group.id,'data-activity':group.id});
 const summary=el('summary',{},photo(imageKey,false,true,eager,offers[0]));
 const content=el('div',{class:'card-content'},
  el('div',{class:'card-top'},el('h3',{},group.name),chevron()),
  el('p',{class:'card-unit'},offerUnit(offers[0].unit)));
 const options=el('ul',{class:'activity-options'});
 const sources=el('div',{class:'activity-variant-details'});
 for(const offer of offers){
  const price=offerPrice(offer,city);
  const label=t(group.tickets.get(offer.id));
  const values=priceDisplay(price,city);
  const warning=[...mandatoryCosts(offer).map(cost=>t('extra',{cost})),
   offerFreshness(offer).state==='review-due'?t('oldPrice'):null].filter(Boolean).join(' · ');
  options.append(el('li',{class:'activity-option'},el('span',{},label),
   el('strong',{},values.primary||t('priceOpen')),
   values.secondary?el('small',{},values.secondary):null,
   warning?el('small',{class:'cost-note'},warning):null));
  const source=details(offer,price);
  sources.append(el('section',{},el('h4',{},label),source,relatedCommunity(offer)));
 }
 content.append(options);
 summary.append(content);
 appendActivityCredit(sources,imageKey);
 card.append(summary,sources);
 return discover?discoverActivity(card,offers[0]):card;
}
const typicalGoods = [
 /espresso|kaffee|cappuccino/i, /mittag|pizza|hauptgericht|menü|burger|nudeln|pasta/i,
 /bier|wine|wein|cola/i, /wasser/i, /brot|brötchen/i, /apfel|banane|tomate/i
];
function typicalOrder(entries){
 const found=entries.filter(entry=>{
  const offer=entry.kind==='range'?entry.range.offers[0]:entry.offer;
  return offer&&displayCatalogOffer(offer).price!=='Noch offen';
 });
 const linked=linkedPrice&&state.tab===linkTab&&!state.query?entries.find(entry=>
  entry.offer?.id===linkedPrice||entry.range?.offers.some(offer=>offer.id===linkedPrice)):null;
 const pick=linked?[linked]:[];
 if(!state.query)for(const expression of typicalGoods){
  const entry=found.find(item=>!pick.includes(item)&&expression.test(item.kind==='range'?item.range.title.de:item.offer.name));
  if(entry)pick.push(entry);
 }
 return pick.concat(entries.filter(entry=>!pick.includes(entry)));
}
function shortenOffers(entries, renderOffer, key, limit=Infinity){
 const ordered=typicalOrder(entries).slice(0,limit);
 const count=state.query?ordered.length:4;
 const lead=ordered.slice(0,count).map(renderOffer);
 if(ordered.length<=count)return lead;
 const rest=el('details',{class:'offer-rest','data-list-key':key},
  el('summary',{},t('additionalItems',{count:ordered.length-count})),
  el('div',{class:'extra-price-list'},...ordered.slice(count).map(renderOffer)));
 return [...lead,rest];
}
function priceGroups(entries,city){
 const groups={local:[],mixed:[],online:[]};
 for(const entry of entries){
  const offers=entry.kind==='range'?entry.range.offers:[entry.offer];
  const online=offers.filter(offer=>offer.region==='online').length;
  groups[online===0?'local':online===offers.length?'online':'mixed'].push(entry);
 }
 const labels={local:t('localOffers'),mixed:t('mixedOffers'),online:t('onlineOffers',{country:L.country(city.country)})};
 let remaining=state.limit;
 const sections=[];
 for(const [key,group] of Object.entries(groups)){
  const visible=group.slice(0,remaining);
  remaining-=visible.length;
  if(!visible.length)continue;
  const id='offer-group-'+key;
  sections.push(el('section',{class:'price-group','aria-labelledby':id},
   el('h3',{id},labels[key]),
   ...shortenOffers(visible,entry=>entry.kind==='range'?rangeRow(entry.range,city):offerRow(entry.offer,city),key)));
 }
 return sections;
}
function activityEntries(entries){
 for(const group of activityVariants){
  const matching=entries.filter(entry=>entry.kind==='offer'&&group.tickets.has(entry.offer.id));
  if(matching.length!==group.tickets.size)continue;
  const offers=[...group.tickets.keys()].map(id=>matching.find(entry=>entry.offer.id===id).offer);
  entries=entries.flatMap(entry=>entry===matching[0]?[{kind:'variants',group,offers}]:matching.includes(entry)?[]:[entry]);
 }
 return entries;
}
function rangeRow(range,city){
 const text=value=>value[L.language]||value.de;
 const p=rangePrices(range,city.currency,state.currency,state.rates.get(city.currency)?.rates||fxSnapshot,Date.now(),L.language);
 const period=range.oldestOn===range.newestOn?date(range.oldestOn):date(range.oldestOn)+'–'+date(range.newestOn);
 const facts=t(range.min===range.max?'observedPrice':'observedRange')+' · '+t('rangeEvidence',{providers:range.operatorCount,count:range.evidenceCount})+' · '+t('rangePeriod',{date:period});
 const row=el('details',{class:'price-item comparison-item','data-offer-id':'range-'+range.id});
 const label=el('span',{class:'item-name'},text(range.title),el('span',{class:'item-unit price-location'},text(range.basis)));
 row.append(el('summary',{class:'price-summary price-overview'},dining?.thumbnail(range,label,L)||productLabel(label,{name:range.title.de,category:range.offers[0]?.category}),
  ...priceCells(p,city),chevron(),el('span',{class:'price-summary-note range-facts'},facts)));
 const content=el('div',{class:'range-details'},dining?.credit(range,L),el('p',{},t('rangeLimits')),el('p',{},text(range.notes)),
  p.original?el('p',{},t('original',{price:p.original})):null);
 for(const rateDate of p.rateDates)content.append(el('p',{class:'muted'},t('conversionDate',{date:date(rateDate)})));
 if(!p.local||state.currency!==city.currency&&!p.foreign)content.append(el('p',{class:'muted'},t('conversionMissing')));
 content.append(el('h3',{},t('rangeSources')),el('div',{class:'range-sources'},...range.offers.map(o=>offerRow(o,city,false,null,false))));
 row.append(content);return row;
}
function destinationUrl(cityId=null,countryId=null){
 const params=new URLSearchParams({lang:L.language});
 if(discover)params.set('design','entdecken');
 if(cityId){
  params.set('ort',cityId);
  if(cityId===route.cityId) for(const key of travelPlanKeys){
   const value=new URL(location.href).searchParams.get(key);
   if(value!==null)params.set(key,value);
  }
 }
 if(countryId)params.set('land',countryId);
 if(state.tab==='activities')params.set('bereich','activities');
 return 'leicht.html?'+params;
}
function rememberHomeSearch(){
 const query=$('destination-query').value.trim();
 if(state.cityId||selectedCountry||!query||query.length>120)return;
 const results=$('destination-results');
 const openOffers=[...results.querySelectorAll('details[data-offer-id][open]')].map(row=>row.dataset.offerId);
 const openSources=[...results.querySelectorAll('.full-source-note[open]')].map(note=>note.dataset.sourceOffer);
 history.replaceState({...history.state,localwinkHomeSearch:{
  query,scroll:scrollY,nearbyCity:nearbyPriceCity?.id,openOffers,openSources,more:results.querySelector('.home-price-more')?.open
 }},'');
}
function restoreHomeResults(){
 if(!restoreHomePosition)return;
 const {scroll,openOffers,openSources,more}=restoreHomePosition;
 restoreHomePosition=null;
 const results=$('destination-results');
 if(more&&results.querySelector('.home-price-more'))results.querySelector('.home-price-more').open=true;
 for(const row of results.querySelectorAll('details[data-offer-id]'))row.open=openOffers?.includes(row.dataset.offerId)||false;
 for(const note of results.querySelectorAll('.full-source-note'))note.open=openSources?.includes(note.dataset.sourceOffer)||false;
 if(Number.isFinite(scroll))requestAnimationFrame(()=>window.scrollTo(0,scroll));
}
function sync(){
 const href=new URL(destinationUrl(state.cityId,state.cityId?parentCountry:selectedCountry),location.href);
 if(state.cityId){
  href.searchParams.set('bereich',state.tab);
  if(fromPriceSearch)href.searchParams.set('zur','preissuche');
  if(state.cityId===initialCity&&state.tab===linkTab&&linkedPrice)href.searchParams.set('beleg',linkedPrice);
  if(state.currency!=='EUR')href.searchParams.set('waehrung',state.currency);else href.searchParams.delete('waehrung');
  if(state.tab==='prices'&&state.category!=='food')href.searchParams.set('kategorie',state.category);
  if(state.promotions)href.searchParams.set('aktionen','1');
 }
 history.replaceState(history.state,'',href);
 dispatchEvent(new Event('localwink:navigationchange'));
}
function renderTransport(city){
 const panel=$('transport-panel');
 if(transportView){
  transportView(panel,{city,L,currency:state.currency,rates:state.rates.get(city.currency)?.rates||fxSnapshot,
   setCurrency:value=>{state.currency=value;$('currency').value=value;render();}});
  return;
 }
 panel.replaceChildren(el('p',{role:'status'},t(transportError?'transportUnavailable':'transportLoading')));
 if(transportLoading||transportError)return;
 transportLoading=true;
 import('./transport-view.mjs').then(module=>{transportView=module.renderTransport;},()=>{transportError=true;})
  .finally(()=>{transportLoading=false;if(state.tab==='transport')render();});
}
function renderCatalogStatus(hasOffers,refining,promotions){
 const {loading,error}=state;
 const panel=$('load-status');
 const label=loading?t('loadingPrices'):error?t(hasOffers?'partialLoad':'catalogUnavailable'):
  refining?t('catalogNoMatch'):promotions?t('catalogOnlyPromos'):t('catalogEmpty');
 panel.toggleAttribute('data-catalog-warning',loading||error);
 panel.hidden=hasOffers&&!loading&&!error;
 panel.replaceChildren();
 if(panel.hidden)return;
 panel.append(el('span',{},label));
 if(loading)return;
 const action=error?el('button',{type:'button'},t('catalogReload')):refining?
  el('button',{type:'button'},t('resetSearch')):promotions?
  el('button',{type:'button'},t('promotions')):el('a',{href:contribution()},t('contribute'));
 if(error)action.addEventListener('click',()=>chooseCity(state.cityId));
 else if(refining)action.addEventListener('click',reset);
 else if(promotions)action.addEventListener('click',()=>{
  $('promotions').checked=true;
  $('promotions').dispatchEvent(new Event('change'));
 });
 panel.append(action);
}
const diningSearchRadii=[nearbyRadiusKm,5,10];
const diningMaxRadius=diningSearchRadii.at(-1);
let diningLookup,diningLocation;

function focusDiningResult(){
 const status=$('nearby-dining-status');
 ($('nearby-dining-results').querySelector('.nearby-dining-heading')||status).focus({preventScroll:true});
}
function changeDiningOrigin(lookup){
 lookup.locationMessage=null;
 if(diningLocation?.cityId===lookup.cityId){
  diningLocation=undefined;
  showDiningPlaces(lookup);
  focusDiningResult();
  return;
 }
 if(!navigator.geolocation){
  lookup.locationMessage='diningLocationUnavailable';
  showDiningPlaces(lookup);
  return;
 }
 lookup.locating=true;
 showDiningPlaces(lookup);
 function finish(message,point){
  if(diningLookup!==lookup)return;
  lookup.locating=false;
  lookup.locationMessage=message;
  if(point)diningLocation={cityId:lookup.cityId,point};
  showDiningPlaces(lookup);
  focusDiningResult();
 }
 navigator.geolocation.getCurrentPosition(({coords})=>{
  const point={lat:coords.latitude,lon:coords.longitude};
  const distance=distanceKm(lookup.center,point);
  if(!Number.isFinite(distance)||coords.accuracy>1000)finish('diningLocationUnavailable');
  else if(distance>diningMaxRadius)finish('diningLocationOutside');
  else finish(null,point);
 },()=>finish('diningLocationUnavailable'),{maximumAge:60000,timeout:6500});
}
function chooseDiningRadius(lookup,radius){
 if(lookup.started&&lookup.radius===radius)return;
 lookup.radius=radius;
 if(lookup.started)showDiningPlaces(lookup);
 else startDiningLookup(lookup,0);
}
function diningRadiusControl(lookup){
 const buttons=diningSearchRadii.map(radius=>{
  const button=el('button',{type:'button','data-dining-radius':radius,'aria-pressed':String(lookup.radius===radius)},
   t('diningNearbyDistance',{amount:radius}));
  button.addEventListener('click',()=>chooseDiningRadius(lookup,radius));
  return button;
 });
 return el('div',{class:'nearby-dining-radius'},el('span',{},t('diningRadius')),
  el('div',{role:'group','aria-label':t('diningRadiusLabel')},...buttons));
}
function diningPriceExample(offer){
 const amount=new Intl.NumberFormat(L.language,{style:'currency',currency:offer.currency,maximumFractionDigits:2,
  minimumFractionDigits:offer.amount%1===0?0:2}).format(offer.amount);
 return [offer.name,offerUnit(offer.unit),amount].filter(Boolean).join(' · ');
}
function diningContributionLink(place,name,cityId){
 const context=new URLSearchParams({ort:cityId,kategorie:'dining'});
 if(place){
  context.set('name',name);
  context.set('lat',place.lat);
  context.set('lon',place.lon);
 }
 return L.link('beitrag.html?'+context);
}
function showDiningPlaces(lookup){
 const host=$('nearby-dining'),status=$('nearby-dining-status'),results=$('nearby-dining-results');
 const focusedRadius=results.contains(document.activeElement)?document.activeElement.dataset.diningRadius:null;
 const openProfiles=new Set([...results.querySelectorAll('details[data-dining-profile][open]')].map(node=>node.dataset.diningProfile));
 host.hidden=!lookup;
 $('catalog-panel').removeAttribute('data-dining-place-hits');
 status.textContent='';
 results.replaceChildren();
 const history=$('dining-history');
 history.hidden=true;
 if(!lookup)return;
 const {places,pending,failed,radius,hasLocalPrice,started}=lookup;
 const useDevice=diningLocation?.cityId===lookup.cityId;
 const origin=useDevice?diningLocation.point:lookup.center;
 const candidates=places.map(place=>({place,distance:distanceKm(origin,place)})).sort((a,b)=>a.distance-b.distance);
 const nearby=candidates.filter(item=>item.distance<=radius);
 const nearbyHistoric=nearby.some(({place})=>!place.offers?.length&&lookup.historicalByVenue.has(restaurantProfile(place).venue?.id));
 history.hidden=!lookup.historyDate||nearbyHistoric;
 history.textContent=history.hidden?'':t('diningHistoricPrice',{date:date(lookup.historyDate)});
 $('catalog-panel').toggleAttribute('data-dining-place-hits',nearby.length>0);
 if(!priorityFeedback.hidden)reportGap.textContent=t(nearby.length?'diningReportPrices':'prioritizePlace');
 const label=pending?'diningNearbyLoading':nearby.length?'diningNearbyPlaces':failed?'diningNearbyUnavailable':
  hasLocalPrice?'diningNearbyNoMore':'diningNearbyEmpty';
 status.hidden=!started;
 status.classList.toggle('sr-only',!pending&&nearby.length>0);
 status.textContent=t(label,{radius});
 const action=el('button',{class:'nearby-dining-location',type:'button'},
  t(lookup.locating?'nearbyLoading':useDevice?'diningOriginDevice':'diningLocationUse'));
 action.disabled=Boolean(lookup.locating);
 action.setAttribute('aria-label',t(useDevice?'diningLocationReset':'diningLocationUse'));
 action.addEventListener('click',()=>changeDiningOrigin(lookup));
 results.append(el('div',{class:'nearby-dining-origin'},diningRadiusControl(lookup),action));
 if(lookup.locationMessage)results.append(el('p',{class:'nearby-dining-note',role:'status'},t(lookup.locationMessage)));
 if(nearby.length){
  const list=el('ul',{role:'list',class:'nearby-dining-list'});
  const limit=lookup.showAll?nearby.length:6;
  for(const {place,distance} of nearby.slice(0,limit)){
   const profile=restaurantProfile(place);
   const [name,hotel]=profile.name.split(' · ',2);
   const amount=new Intl.NumberFormat(L.language,{maximumFractionDigits:1}).format(distance);
   const direction=compassDirection(origin,place);
   const confirmed=lookup.query&&profile.dishes.find(dish=>lookup.dishSearch.matchesText(dish));
   const note=confirmed?t('diningDishConfirmed',{dish:confirmed}):!profile.venue&&place.url?
    t(lookup.query?'diningOsmUnconfirmed':'diningOsmPlace'):hotel?null:t('diningNearbyMapped');
   const example=profile.offer;
   const historic=example?null:lookup.historicalByVenue.get(profile.venue?.id);
   const exampleText=example?diningPriceExample(example):null;
   const identity=el('div',{class:'nearby-dining-venue'},el('strong',{},name),
    hotel?el('span',{class:'nearby-dining-detail'},hotel):null,
    note?el('span',{class:'nearby-dining-detail'+(confirmed?' confirmed':'')},note):null,
    exampleText?el('span',{class:'nearby-dining-detail confirmed'},exampleText):null,
    historic?el('span',{class:'nearby-dining-detail'},t('diningHistoricPrice',{date:date(historic)})):null,
    example?.checkedOn?el('span',{class:'nearby-dining-detail'},t('checked',{date:date(example.checkedOn)})):null);
   const details=el('details',{class:'nearby-dining-place-details','data-dining-profile':place.id},
    el('summary',{},t('diningPlaceDetails')),
    profile.address?el('p',{},profile.address):null,
    profile.hours?.[L.language]?el('p',{},profile.hours[L.language]):null,
    profile.phone?el('a',{href:'tel:'+profile.phone},profile.phone):null,
    ...(place.offers||[]).slice(1,4).map(offer=>el('p',{},diningPriceExample(offer))),
    profile.source?el('a',{href:profile.source,target:'_blank',rel:'noopener noreferrer'},t('diningPlaceSource')):null,
    profile.dishSource&&profile.dishSource!==profile.source?el('a',{href:profile.dishSource,target:'_blank',rel:'noopener noreferrer'},t('diningDishSource')):null,
    profile.checkedOn?el('small',{},t('checked',{date:date(profile.checkedOn)})):null);
   details.open=openProfiles.has(place.id);
   list.append(el('li',{},identity,
    el('div',{class:'nearby-dining-distance'},el('span',{},t('diningNearbyDistance',{amount})),
     direction?el('small',{},t('diningDirection'+direction)):null,
     place.resortPoint?el('small',{},t('diningNearbyResortDistance')):null),
    el('a',{class:'nearby-dining-route',href:restaurantRoute(place,profile),target:'_blank',rel:'noopener noreferrer',
     'aria-label':t('diningNearbyRouteName',{name:profile.name})},t('diningNearbyRoute')),
    el('div',{class:'nearby-dining-place-links'},
     profile.menu?el('a',{href:profile.menu,target:'_blank',rel:'noopener noreferrer'},t('diningOriginalMenu')):null,
     el('a',{class:'nearby-dining-contribute',href:diningContributionLink(place,profile.name,lookup.cityId)},t('diningAddPrice')),
     details)));
  }
  const currentPrices=nearby.some(({place})=>place.offers?.length);
  const openPrices=nearby.some(({place})=>!place.offers?.length);
  results.append(!pending?el('h2',{class:'nearby-dining-heading',tabindex:'-1'},t('diningNearbyPlaces')):null,list,
   el('p',{class:'nearby-dining-note'},openPrices?el('span',{},t(currentPrices?'diningNearbySomePrices':'diningNearbyNoPrices')):null,
    el('span',{},t(useDevice?'diningNearbyDeviceBasis':'diningNearbyDistanceBasis'))));
  if(nearby.length>limit){
   const more=el('button',{class:'nearby-dining-more',type:'button'},t('more'));
   more.addEventListener('click',()=>{
    lookup.showAll=true;
    showDiningPlaces(lookup);
    results.querySelectorAll('.nearby-dining-route')[limit]?.focus();
   });
   results.append(more);
  }
 }
 if(started&&!pending&&!nearby.length){
  const actions=el('div',{class:'nearby-dining-fallback'});
  if(lookup.query&&!lookup.general){
   const broad=el('button',{type:'button',class:'nearby-dining-expand'},t('diningSearchAll'));
   broad.addEventListener('click',()=>{
    startDiningLookup(lookup,0,true);
    status.focus({preventScroll:true});
   });
   actions.append(broad);
  }
  if(!hasLocalPrice)actions.append(el('a',{class:'nearby-dining-route',href:diningContributionLink(null,null,lookup.cityId)},t('diningAddPrice')));
  if(actions.childElementCount)results.append(actions);
 }
 if(focusedRadius)results.querySelector('[data-dining-radius="'+focusedRadius+'"]')?.focus({preventScroll:true});
}
function startDiningLookup(lookup,delay,general=lookup.general){
 clearTimeout(lookup.timer);
 lookup.started=true;
 lookup.pending=true;
 lookup.general=general;
 lookup.failed=false;
 showDiningPlaces(lookup);
 lookup.timer=setTimeout(async()=>{
  lookup.timer=null;
  try{
   const term=general?(lookup.lang==='de'?'Restaurants':'Restaurant'):lookup.query;
   lookup.places=await searchNearbyPlaces(term,lookup.center,{lang:lookup.lang,signal:lookup.controller.signal,
    category:'dining',radius:diningMaxRadius*2,known:lookup.places,geographic:true});
   const knownVenues=new Set(lookup.places.filter(place=>place.dishKeywords).map(place=>place.id));
   lookup.places=lookup.places.filter(place=>place.dishKeywords||
    !knownVenues.has(restaurantProfile(place).venue?.id)&&!lookup.pricedVendors.has(place.name));
  }catch{lookup.failed=true;}
  lookup.pending=false;
  if(diningLookup===lookup)showDiningPlaces(lookup);
 },delay);
}
function updateDiningNearby(city,prices=[],submit=false){
 const center=city&&destinationCenters[city.id];
 const ready=center&&state.tab==='dining'&&!state.loading;
 const query=ready&&nearbyPlaceTerm(state.query);
 const general=ready&&!state.query.trim()&&(submit||diningLookup?.general&&diningLookup.cityId===city.id&&!diningLookup.query);
 const localPrice=query&&prices.some(offer=>{
  if(offer.city!==city.id)return false;
  const place=restaurantVenues.find(venue=>venue.city===city.id&&venue.providerId&&venue.providerId===offer.providerId);
  return !place?.mapPoint||distanceKm(center,place.mapPoint)<=nearbyRadiusKm;
 });
 const pricedVendors=new Set(prices.map(offer=>offer.provider));
 const key=query||general?JSON.stringify([city.id,query,L.language,Boolean(localPrice),[...pricedVendors]]):null;
 if(key===diningLookup?.key){
  if(submit&&(!diningLookup.started||diningLookup.timer||diningLookup.failed))startDiningLookup(diningLookup,0);
  return;
 }
 if(!key&&!diningLookup)return;
 clearTimeout(diningLookup?.timer);
 diningLookup?.controller.abort();
 diningLookup=undefined;
 if(!key){showDiningPlaces();return;}
 // Retain results for the possible wider view and re-sort locally if the user opts into GPS.
 const candidateRadius=diningMaxRadius*2;
 const matches=createOfferSearch(query||'');
 const cityMenus=catalogOffers.filter(offer=>offer.city===city.id&&offer.channel==='provider-menu');
 const matchedMenus=new Map();
 for(const offer of cityMenus){
  if(!offer.providerId||!matches.rank(offer))continue;
  const menuKey=offer.providerId+'\n'+offer.sourceUrl;
  if(!matchedMenus.has(menuKey))matchedMenus.set(menuKey,[]);
  matchedMenus.get(menuKey).push(offer);
 }
 const historicalByVenue=new Map();
 const known=restaurantVenues.flatMap(venue=>{
  const point=venue.mapPoint||venue.resortPoint;
  if(venue.city!==city.id||!point||distanceKm(center,point)>candidateRadius)return [];
  const matched=matchedMenus.get(venue.providerId+'\n'+venue.menuUrl)||[];
  if(query&&!matched.length&&!matches.matchesText([venue.name,...(venue.dishKeywords||[])].join(' ')))return [];
  const offers=venue.providerId?prices.filter(offer=>offer.city===city.id&&offer.providerId===venue.providerId&&
   offer.channel==='provider-menu'&&offer.sourceUrl===venue.menuUrl):[];
  if(query&&!offers.length&&venue.providerId&&venue.menuUrl){
   const history=historicDiningPriceDate(matched,matches);
   if(history)historicalByVenue.set(venue.id,history);
  }
  return [{...venue,...point,offers}];
 });
 const historyDate=query&&!prices.length?historicDiningPriceDate(cityMenus,matches):null;
 const lookup={key,query,lang:L.language,dishSearch:matches,pricedVendors,hasLocalPrice:Boolean(localPrice),cityId:city.id,center,
  radius:nearbyRadiusKm,controller:new AbortController(),started:false,pending:false,places:known,
  general:Boolean(general),historyDate,historicalByVenue};
 diningLookup=lookup;
 if(submit)startDiningLookup(lookup,0);
 else if(query&&!localPrice&&!composingSearch)startDiningLookup(lookup,900);
 else showDiningPlaces(lookup);
}
function render({submitDining=false}={}){
 const city=cityContext(state.cityId);
 const onHome=!city&&!selectedCountry;
 const neutralHome=onHome&&state.tab!=='activities';
 document.body.toggleAttribute('data-neutral-home',neutralHome);
 if(discover){
  document.body.dataset.discoveryPage=onHome?'home':city?'city':'country';
  document.body.dataset.discoverySection=state.tab;
  const standard=new URL(location.href);
  standard.searchParams.delete('design');
  $('standard-design').href=standard.href;
  $('standard-design').textContent=t('standardDesign');
  $('standard-design-note').textContent=t('standardDesignHint');
  $('standard-design-option').hidden=false;
 }
 const back=$('destination-back');
 back.hidden=onHome;
 back.href=destinationUrl(null,city?parentCountry:null);
 if(fromPriceSearch&&city&&!parentCountry){
  const home=new URL(back.href);
  home.searchParams.delete('bereich');
  back.href=home.href;
 }
 $('back-label').textContent=city&&parentCountry?t('countryBack',{country:L.country(parentCountry)}):t('homeBack');
 $('home-tools').hidden=!onHome;
 const openMap=$('open-place-map');
 openMap.hidden=!onHome;
 openMap.href=L.link('orte.html');
 $('explore').hidden=!city;
 $('title').textContent=city?L.city(city.id):selectedCountry?L.country(selectedCountry):t(neutralHome?'homeQuestion':'findActivities');
 $('city-quality').hidden=!city;
 if(city)$('city-quality').replaceChildren(badge(city));
 $('subtitle').hidden=!city;
 $('subtitle').textContent=city?L.country(city.country):'';
 $('destination-query').placeholder=t(state.tab==='activities'?'homeSearch':'homePricePlaceholder');
 $('destination-query').setAttribute('aria-label',t(state.tab==='activities'?'destinationSearch':'homePriceSearchLabel'));
 $('notes').href=L.link('notizen.html'+(city?'?'+new URLSearchParams({ort:city.id,bereich:state.tab}):''));
 const privacyLink=$('privacy-link');
 if(privacyLink)privacyLink.href=L.link('datenschutz.html');
 renderDestinationChoices();
 if(!city){updateDiningNearby();document.title='LocalWink · '+$('title').textContent;return;}

 document.title='LocalWink · '+L.city(city.id);
 document.body.classList.toggle('same-currency',state.currency===city.currency);
 const section=document.querySelector('[data-tab="'+state.tab+'"]');
 const panel=state.tab==='transport'?$('transport-panel'):$('catalog-panel');
 const cityNav=$('city-quick-links');
 cityNav.hidden=false;
 cityNav.setAttribute('aria-label',t('cityQuickNav'));
 for(const button of cityNav.querySelectorAll('[data-city-section]')){
  button.setAttribute('aria-pressed',String(button.dataset.citySection===state.tab));
 }
 for(const citySection of document.querySelectorAll('#stadt-abschnitte > [data-tab]'))citySection.hidden=citySection!==section;
 if(panel.parentElement!==section)section.prepend(panel);
 if(cityOverview&&overviewLanguage!==L.language){cityOverview(city,params,L,el);overviewLanguage=L.language;}
 const mapLink=$('map-link');
 const mapParams=new URLSearchParams({ort:city.id,ansicht:'karte',bereich:state.tab});
 for(const key of travelPlanKeys)if(key!=='ansicht'&&params.has(key))mapParams.set(key,params.get(key));
 if(city.id==='palma')mapParams.set('preise','1');
 mapLink.href=L.link('orte.html?'+mapParams+(state.tab==='dining'?searchFragment(state.query):''));
 mapLink.textContent=t(city.id==='palma'?'mapWithPrices':'map');
 $('city-community').href=L.link('community.html?ort='+city.id);
 if(state.tab==='activities')loadActivityPartners();
 const transport=state.tab==='transport';$('catalog-panel').hidden=transport;$('transport-panel').hidden=!transport;
 if(transport){
  updateDiningNearby();
  renderTransport(city);
  if(!transportByCity[city.id]||!transportByCity[city.id].routes.some(route=>!route.validUntil||route.validUntil>=new Date().toISOString().slice(0,10))){
   updateSearchFeedback($('query'),'transport:'+city.id,[],$('transport-panel'),'');
  }else updateSearchFeedback();
  return;
 }
 $('category-label').hidden=state.tab!=='prices';$('segment-label').hidden=state.tab!=='dining';$('list-title').textContent=t(names[state.tab==='prices'?state.category:state.tab]);
 const active=Number(state.promotions)+(state.scope!=='nearby'?1:0)+(state.tab==='prices'&&state.category!=='food'?1:0)+(state.tab==='dining'&&state.segment!=='all'?1:0);$('filter-count').textContent=active?' · '+active:'';
 const selected=lightSelection(state);
 const promos=selected.filter(isPromotionalPrice);
 const rows=state.promotions?selected:selected.filter(offer=>!isPromotionalPrice(offer));
 const hasOffers=rows.length>0;
 const refining=Boolean(state.query.trim()||active);
 const categories=state.tab==='prices'?['food','essentials','shopping']:[state.category];
 const alternative=!hasOffers&&!state.loading&&!state.error&&categories.some(category=>
  lightSelection({...state,category,query:'',scope:'all',segment:'all'}).length);
 const diningSearch=state.tab==='dining'&&!state.loading;
 const canSearch=diningSearch||hasOffers||(!state.loading&&!state.error&&(refining||Boolean(alternative)));
 $('catalog-toolbar').hidden=!canSearch;
 $('catalog-toolbar').toggleAttribute('data-dining-search',diningSearch);
 $('catalog-search').hidden=!diningSearch&&!hasOffers&&!state.query;
 $('catalog-search-submit').hidden=!diningSearch;
 $('catalog-search-label').textContent=t(diningSearch?'diningSearchPlaceholder':'query');
 $('query').placeholder=t(diningSearch?'diningSearchPlaceholder':'queryPlaceholder');
 $('catalog-heading').hidden=!hasOffers;
 $('list-title').hidden=!hasOffers;
 $('catalog-meta').hidden=!hasOffers;
 $('catalog-online-note').hidden=state.tab!=='prices'||!rows.some(offer=>offer.region==='online');
 const noteCounts=new Map();
 for(const row of rows)for(const note of purchaseNotesFor(row)){
  if(sharedCondition.test(note))noteCounts.set(note,(noteCounts.get(note)||0)+1);
 }
 sharedNotes=new Set([...noteCounts].filter(([,count])=>count>1).map(([note])=>note));
 const offerNotice=$('catalog-conditions');
 const messages=[!state.promotions&&promos.length?t('promotionsHidden',{count:promos.length}):null,
  sharedNotes.size?t('sharedConditions')+' · '+[...sharedNotes].join(' · '):null].filter(Boolean);
 offerNotice.hidden=!hasOffers||!messages.length;
 offerNotice.replaceChildren(...messages.map(message=>el('span',{},message)));
 const comparisons=rangeEntries(rows,dining?comparisonGroups.concat(dining.groups):comparisonGroups);
 const entries=state.tab==='activities'?activityEntries(comparisons):comparisons;
 const activityPhotos=state.tab==='activities'?activityPhotoAssignments(entries.map(entry=>entry.offer||entry.offers?.[0]).filter(Boolean),travelImages):null;
 document.querySelector('[data-i18n="dataNote"]').textContent=t(entries.some(entry=>entry.kind==='range')?'rangeDataNote':'dataNote');
 const focused=document.activeElement,focusedId=focused?.closest('[data-offer-id]')?.dataset.offerId;
 const focusedHref=focused?.tagName==='A'?focused.getAttribute('href'):null;
 const results=$('results');
 const open=new Set([...results.querySelectorAll('details[data-offer-id][open]')].map(row=>row.dataset.offerId));
 const openSources=new Set([...results.querySelectorAll('.full-source-note[open]')].map(note=>note.dataset.sourceOffer));
 results.className=state.tab==='activities'?'card-list':'';
 const openedLists=new Set([...results.querySelectorAll('.offer-rest[open]')].map(row=>row.dataset.listKey));
 const renderEntry=(entry,index)=>{
  if(entry.kind==='range')return rangeRow(entry.range,city);
  const eager=discover&&state.tab==='activities'&&index===0;
  if(entry.kind==='variants')return activityVariantCard(entry,city,eager,activityPhotos.get(entry.offers[0].id));
  return offerRow(entry.offer,city,eager,activityPhotos?.get(entry.offer.id));
 };
 const content=state.tab==='prices'?priceGroups(entries,city):state.tab==='dining'?shortenOffers(entries,renderEntry,'dining',state.limit):entries.slice(0,state.limit).map(renderEntry);
 results.replaceChildren(...content);
 for(const list of results.querySelectorAll('.offer-rest'))list.open=openedLists.has(list.dataset.listKey);
 const renderedRows=[...results.querySelectorAll('[data-offer-id]')];
 for(const row of renderedRows)if(open.has(row.dataset.offerId))row.open=true;
 for(const note of results.querySelectorAll('.full-source-note'))note.open=openSources.has(note.dataset.sourceOffer);
 if(focusedId){
  const row=renderedRows.find(item=>item.dataset.offerId===focusedId);
  const target=focusedHref?[...row?.querySelectorAll('a')||[]].find(a=>a.getAttribute('href')===focusedHref):row?.querySelector('summary');
  target?.focus({preventScroll:true});
 }
 const priced=rows.filter(offer=>displayCatalogOffer(offer).price!=='Noch offen');
 const known=priced.length,missing=rows.length-known;
 updateDiningNearby(city,priced,submitDining);
 $('context-note').textContent=rows.length?t(known===1?'examplesOne':'examplesMany',{count:known})+(missing?' · '+t('openCount',{count:missing}):''):'';
 const stored=state.rates.get(city.currency);
 const fx=convertPrice(1,city.currency,state.currency,stored?.rates||fxSnapshot);
 const rate=fx?t('rate',{quote:state.currency,amount:L.number(1/fx.rate),base:city.currency,date:date(fx.date)}):stored?t('rateMissing'):t('rateLoading');
 $('rate').hidden=city.currency===state.currency||!hasOffers;
 $('rate').textContent=$('rate').hidden?'':rate;
 $('fx-detail').textContent=$('rate').hidden?'':rate+' '+t('bankRates');
 renderCatalogStatus(hasOffers,refining,promos.length>0);
 const catalogArea=state.tab==='prices'?state.category:state.tab;
 if((state.query.trim()||!known&&!promos.length)&&!state.loading&&!state.error){
  updateSearchFeedback($('query'),catalogArea+':'+city.id,
   known?renderedRows.slice(0,16).map(row=>'offer:'+row.dataset.offerId):[],hasOffers?results:$('load-status'));
 }else updateSearchFeedback();
 $('product-image-note').hidden=!$('results').querySelector('.product-thumb');
 $('more').hidden=entries.length<=state.limit;
}
async function chooseCity(id){const city=cityContext(id);if(!city)return;const request=++sequence;state.cityId=id;state.loading=true;state.error=false;sync();render();
 const rateTask=loadRates(city.currency,{storage,fallback:fxSnapshot}).then(r=>{state.rates.set(city.currency,r);if(sequence===request)render();}).catch(()=>{state.rates.set(city.currency,{rates:[]});if(sequence===request)render();});
 try{
  const photos=['berlin','palma','antalya'].includes(city.id)&&!dining&&import('./dining-pilot.mjs').then(m=>{dining=m;},()=>{});
  await Promise.all([loadCatalog(city.country),photos]);
 }catch{if(sequence===request)state.error=true;}
 if(sequence===request){
  state.loading=false;
  state.error=state.error||catalogStatus(city.country)!=='loaded';
  render();
  if(requestedPrice&&['prices','dining'].includes(state.tab)&&!state.error){
   const match=[...$('results').querySelectorAll('details[data-offer-id]')].find(x=>x.dataset.offerId===requestedPrice);
   requestedPrice=null;
   if(match){
    match.open=true;
    const rest=match.closest('.offer-rest');if(rest)rest.open=true;
    match.closest('.range-details')?.closest('details')?.setAttribute('open','');
    match.querySelector('summary').focus({preventScroll:true});
    match.scrollIntoView({block:'nearest'});
   }
  }
 }await rateTask;
}
function reset(){state.promotions=false;$('promotions').checked=false;state.category='food';state.scope='nearby';state.segment='all';state.query='';state.limit=20;for(const [id,value] of [['category','food'],['scope','nearby'],['segment','all'],['query','']])$(id).value=value;render();}
function cityLink(city,{showCountry=false,distance=null}={}){
 const secondary=distance===null?(showCountry?L.country(city.country):null):t('nearbyDistance',{distance:L.number(Math.round(distance))});
 return el('a',{href:destinationUrl(city.id,selectedCountry),class:'destination-row'},
  el('span',{},L.city(city.id)),secondary?el('small',{},secondary):null,el('span',{'aria-hidden':'true',class:'destination-arrow'},'›'),badge(city));
}
function destinationMatches(query){
 const found=searchDestinations(query);
 const normalized=query.toLocaleLowerCase(L.language);
 const places=[...new Map([...found.cities,...cities.filter(city=>(L.city(city.id)+' '+L.country(city.country)).toLocaleLowerCase(L.language).includes(normalized))]
  .map(city=>[city.id,city])).values()].sort(qualityFirst).slice(0,12);
 const withoutAccents=value=>value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
 const countryQuery=withoutAccents(query);
 const regionMatches=state.tab!=='activities'&&countryQuery.length>=2?countries.filter(country=>
   countryDestinations(country.id).length>1&&[L.country(country.id),country.name].some(name=>
    withoutAccents(name).startsWith(countryQuery))).slice(0,4):[];
 return [
  ...regionMatches.map(country=>el('a',{href:destinationUrl(null,country.id),class:'destination-row'},
   el('span',{},L.country(country.id)),el('small',{},t('homePlaceCount',{count:countryDestinations(country.id).length})),
   el('span',{'aria-hidden':'true',class:'destination-arrow'},'›'))),
  ...places.map(city=>cityLink(city,{showCountry:true}))
 ];
}
function homePriceRow(offer,city){
 const price=offerPrice(offer,city);
 const show=priceDisplay(price,city);
 const meta=[offer.provider,offerUnit(offer.unit),t(homePriceChannel(offer)),
  isPromotionalPrice(offer)?t('homePricePromotion'):null].filter(Boolean).join(' · ');
 const caution=[offerFreshness(offer).state==='review-due'?t('oldPrice'):null,
  needsActivityPriceReview(offer,price.targetAmount,state.currency)?t('activityPriceReview'):null,
  ...mandatoryCosts(offer).map(cost=>t('extra',{cost}))].filter(Boolean).join(' · ');
 const content=details(offer,price,city.id);
 if(price.foreign?.includes('≈')){
  const rate=convertPrice(1,city.currency,state.currency,state.rates.get(city.currency)?.rates||fxSnapshot);
  if(rate)content.prepend(el('p',{},t('conversionDate',{date:date(rate.date)})));
 }
 return el('details',{class:'home-price-result','data-offer-id':offer.id},
  el('summary',{},el('span',{class:'home-price-item'},el('strong',{},offer.name),el('small',{},meta)),
   el('span',{class:'home-price-amount'},el('strong',{},show.primary||t('priceOpen')),
    show.secondary?el('small',{},show.secondary):null),chevron(),
   caution?el('small',{class:'home-price-caution'},caution):null),content);
}
function loadHomePriceCountry(country){
 if(pendingHomeCountries.has(country))return;
 pendingHomeCountries.add(country);
 const done=()=>{
  pendingHomeCountries.delete(country);
  if($('destination-results').dataset.priceCountry===country)renderDestinationChoices();
 };
 loadCatalog(country).then(done,done);
}
function loadHomePriceRates(currency){
 if(currency===state.currency||state.rates.has(currency)||pendingHomeRates.has(currency))return;
 pendingHomeRates.add(currency);
 const done=rates=>{
  state.rates.set(currency,rates);
  pendingHomeRates.delete(currency);
  const country=$('destination-results').dataset.priceCountry;
  if(countries.some(place=>place.id===country&&place.currency===currency))renderDestinationChoices();
 };
 loadRates(currency,{storage,fallback:fxSnapshot}).then(done,()=>done({rates:fxSnapshot}));
}
function renderHomePriceSearch(intent,city,results){
 const {item}=intent;
 const {country}=city;
 const context=cityContext(city.id);
 results.dataset.priceCountry=country;
 if(Object.hasOwn(countryCatalogs,country)&&['idle','loading'].includes(catalogStatus(country)))loadHomePriceCountry(country);
 const status=pendingHomeCountries.has(country)?'loading':catalogStatus(country);
 const prices=selectHomePrices(item,city,catalogOffers);
 if(prices.length)loadHomePriceRates(context.currency);
 const identity=JSON.stringify([city.id,item,L.language,state.currency]);
 const key=JSON.stringify([identity,status,prices.map(offer=>offer.id),state.rates.get(context.currency)?.rates]);
 if(results.dataset.priceKey!==key){
  const keep=results.dataset.priceIdentity===identity;
  const opened=new Set(keep?[...results.querySelectorAll('[data-offer-id][open]')].map(row=>row.dataset.offerId):[]);
  const sources=new Set(keep?[...results.querySelectorAll('.full-source-note[open]')].map(note=>note.dataset.sourceOffer):[]);
  const moreOpen=keep&&results.querySelector('.home-price-more')?.open;
  const current=document.activeElement;
  const focusedId=keep&&results.contains(current)?current.closest('[data-offer-id]')?.dataset.offerId:null;
  const href=focusedId&&current.closest('a')?.getAttribute('href');
  results.dataset.priceIdentity=identity;
  results.dataset.priceKey=key;
  const heading=el('h2',{class:'home-price-heading',tabindex:-1},t('homePriceHeading',{city:L.city(city.id)}));
  const rows=prices.slice(0,6).map(offer=>homePriceRow(offer,context));
  if(prices.length>6)rows.push(el('details',{class:'home-price-more'},el('summary',{},t('additionalItems',{count:prices.length-6})),
   ...prices.slice(6).map(offer=>homePriceRow(offer,context))));
  const statusNote=status==='loading'?el('p',{role:'status'},t('loadingPrices')):status==='error'?
   el('p',{role:'status'},t('partialLoad')):!rows.length?el('p',{role:'status'},t('homePriceMissing')):null;
  const retry=status==='error'?el('button',{type:'button',class:'nearby-button'},t('retry')):null;
  retry?.addEventListener('click',()=>{loadHomePriceCountry(country);renderHomePriceSearch(intent,city,results);});
  const category=prices[0]?.category;
  const destination=new URL(destinationUrl(city.id),location.href);
  const tab=['dining','activities'].includes(category)?category:'prices';
  destination.searchParams.set('bereich',tab);
  destination.searchParams.set('zur','preissuche');
  if(category&&tab==='prices')destination.searchParams.set('kategorie',category);
  const action=tab==='dining'?'homeMoreDining':tab==='activities'?'homeMoreActivities':category?'homeMoreCategory':'homePriceCityLink';
  const label=t(action,{city:L.city(city.id),category:category?t(category):''});
  results.replaceChildren(...[heading,...rows,statusNote,retry,
   el('a',{class:'home-price-city',href:destination.href},label)].filter(Boolean));
  if(moreOpen&&results.querySelector('.home-price-more'))results.querySelector('.home-price-more').open=true;
  for(const note of results.querySelectorAll('.full-source-note'))note.open=sources.has(note.dataset.sourceOffer);
  for(const row of results.querySelectorAll('[data-offer-id]')){
   row.open=opened.has(row.dataset.offerId);
   if(row.dataset.offerId===focusedId){
    const target=href?[...row.querySelectorAll('a')].find(link=>link.getAttribute('href')===href):row.firstElementChild;
    target?.focus({preventScroll:true});
   }
  }
 }
 if(status!=='loading')restoreHomeResults();
 if(status==='loading'||status==='error'){updateSearchFeedback();return;}
 const dining=/\b(?:d[oö]ner|doener|kebap|kebab|pizza|burger|falafel|sushi|espresso|kaffee|coffee)\b/iu.test(item);
 const activities=/\b(?:tauchen|diving|stadtf[uü]hrung|city tour|walking tour|museum|museen|museums)\b/iu.test(item);
 updateSearchFeedback($('destination-query'),(dining?'dining':activities?'activities':'food')+':'+city.id,
  prices.slice(0,16).map(offer=>'offer:'+offer.id),results,item);
}
function renderDestinationChoices(){
 const query=$('destination-query').value.trim();
 const onHome=!state.cityId&&!selectedCountry;
 const showSearch=onHome&&!!query;
 const showNearby=onHome&&!query&&nearbyChoices.length>0;
 const results=$('destination-results'),status=$('nearby-status');
 $('home').hidden=!onHome||showSearch||showNearby;
 status.hidden=!onHome||!nearbyStatus;
 status.textContent=nearbyStatus?t(nearbyStatus):'';
 $('nearby').disabled=nearbyStatus==='nearbyLoading';
 results.hidden=!(selectedCountry||showSearch||showNearby);
 if(onHome&&!showSearch)updateSearchFeedback();
 if(!showSearch)renderExternalPlaceSearch(false);
 if(!showSearch){
  delete results.dataset.priceCountry;
  delete results.dataset.priceKey;
  delete results.dataset.priceIdentity;
 }
 if(results.hidden)return;
 if(selectedCountry){results.classList.add('country-city-grid');results.replaceChildren(...[...localCities].sort(qualityFirst).map(cityCard));return;}
 results.classList.remove('country-city-grid');
 if(showNearby){results.replaceChildren(...nearbyChoices.map(({city,distance})=>cityLink(city,{distance})));return;}
 const intent=state.tab!=='activities'?homeSearchIntent(query,cities,city=>L.city(city.id)):null;
 const priceCity=intent?.city||(intent?.nearby?nearbyPriceCity:null);
 if(priceCity){
  renderExternalPlaceSearch(false);
  renderHomePriceSearch(intent,priceCity,results);
  return;
 }
 delete results.dataset.priceCountry;
 delete results.dataset.priceKey;
 delete results.dataset.priceIdentity;
 if(intent?.nearby){
  renderExternalPlaceSearch(false);
  updateSearchFeedback();
  results.replaceChildren(...(nearbyChoices.length?nearbyChoices.map(({city})=>{
   const option=el('button',{type:'button',class:'destination-row'},L.city(city.id),' ›');
   option.addEventListener('click',()=>{nearbyPriceCity=city;nearbyStatus=null;renderDestinationChoices();});
   return option;
  }):nearbyStatus?[]:[el('p',{class:'muted'},t('homePriceUseLocation'))]));
  return;
 }
 const place=intent?.place||query;
 const matches=destinationMatches(place);
 renderExternalPlaceSearch(!matches.length,place);
 const placeLinks=intent?matches.flatMap(link=>{
  const id=new URL(link.href).searchParams.get('ort');
  if(!id)return [];
  const button=el('button',{type:'button',class:'destination-row'},...link.childNodes);
  button.addEventListener('click',()=>{
   const input=$('destination-query');
   input.value=intent.item+' in '+L.city(id);
   input.dispatchEvent(new Event('input',{bubbles:true}));
   results.querySelector('.home-price-heading')?.focus({preventScroll:true});
  });
  return [button];
 }):matches;
 results.replaceChildren(...(placeLinks.length?placeLinks:[el('p',{class:'muted'},t('destinationEmpty'))]));
 restoreHomeResults();
 updateSearchFeedback($('destination-query'),state.tab==='activities'?'activities':'prices',
  (placeLinks.length?matches:[]).map(link=>{
   const route=new URL(link.href).searchParams;
   return route.has('ort')?'city:'+route.get('ort'):'country:'+route.get('land');
  }),results,intent?.place);
}
function renderExternalPlaceSearch(show,query=''){
 const panel=$('external-place-search');
 if(!panel)return;
 panel.hidden=!(show&&externalPlacesAvailable&&query.length>=2);
 externalPlaceQuery=panel.hidden?'':query;
 if(panel.hidden)return;
 panel.setAttribute('aria-label',t('externalPlaceLabel'));
 const state=externalSearch?.query===query&&externalSearch.lang===L.language?externalSearch:null;
 const button=$('external-place-button'),status=$('external-place-status');
 button.disabled=Boolean(state?.pending);
 button.hidden=Boolean(state?.places?.length);
 $('external-place-hint').hidden=button.hidden;
 status.hidden=!state?.message;
 status.textContent=state?.message?t(state.message):'';
 $('external-place-results').replaceChildren(...(state?.places||[]).map(place=>{
  const route=new URLSearchParams({kartenort:place.id,ansicht:'karte'});
  if(discover)route.set('design','entdecken');
  return el('article',{class:'external-place-row'},
   el('a',{href:L.link('reiseradar.html?'+route),class:'external-place-map'},
    el('span',{},el('strong',{},place.name),el('small',{},[t('externalCategory_'+place.category),place.area].filter(Boolean).join(' · '))),
    el('span',{},t('externalPlaceMap')+' →')),
   el('div',{class:'external-place-meta'},el('span',{},t('externalPlaceUnpriced')),
    el('a',{href:'https://www.openstreetmap.org/copyright',target:'_blank',rel:'noopener noreferrer'},'© OpenStreetMap')));
 }));
}
async function searchExternalPlace(){
 if(!externalPlaceQuery)return;
 const query=externalPlaceQuery;
 const search={query,lang:L.language,pending:true,message:'externalPlaceLoading',places:[]};
 externalSearch=search;
 renderExternalPlaceSearch(true,query);
 try{
  const response=await fetch('/api/places/search',{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,lang:search.lang}),
   credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'
  });
  if(response.ok){
   search.places=(await response.json()).places;
   search.message=search.places.length?null:'externalPlaceEmpty';
  }else{
   search.message=response.status===429?'externalPlaceBusy':response.status===400?'externalPlaceInvalid':'externalPlaceFailed';
  }
 }catch{search.message='externalPlaceFailed';}
 search.pending=false;
 if(externalSearch===search)renderDestinationChoices();
}
$('external-place-button')?.addEventListener('click',searchExternalPlace);
async function locateDestinations(){
 const run=++nearbyRun;
 restoreHomePosition=null;restoredQuery=null;
 const input=$('destination-query');
 const intent=state.tab!=='activities'?homeSearchIntent(input.value,cities,city=>L.city(city.id)):null;
 nearbyStatus='nearbyLoading';nearbyChoices=[];
 nearbyPriceCity=null;
 if(!intent?.nearby)input.value='';
 input.blur();
 renderDestinationChoices();
 const isCurrent=()=>run===nearbyRun;
 const result=await requestNearbyDestinations(navigator.geolocation,destinationCenters,{
  secureContext:window.isSecureContext,isCurrent
 });
 if(!isCurrent())return;
 if(result.direct){
  if(!intent?.nearby){location.assign(destinationUrl(result.direct));return;}
  nearbyPriceCity=cities.find(city=>city.id===result.direct);
  nearbyStatus=null;
  renderDestinationChoices();
  return;
 }
 nearbyChoices=result.choices;
 nearbyStatus={
  found:'nearbyResults',empty:'nearbyNone',imprecise:'nearbyImprecise',denied:'nearbyDenied',
  insecure:'nearbyInsecure',timeout:'nearbyTimeout',unavailable:'nearbyUnavailable'
 }[result.status];
 renderDestinationChoices();
}
function cityCard(city){
 const lookup=tab=>lightSelection({cityId:city.id,tab}).filter(offer=>offer.city===city.id&&offer.region!=='online');
 const offers=state.tab==='activities'?lookup('activities'):lookup('prices').concat(lookup('dining'),lookup('activities'));
 const example=offers.find(offer=>displayCatalogOffer(offer).price!=='Noch offen');
 const context=cityContext(city.id);
 const price=example?priceDisplay(offerPrice(example,context),context):null;
 const rate=price&&context.currency!==state.currency
  ?convertPrice(1,context.currency,state.currency,state.rates.get(context.currency)?.rates||fxSnapshot):null;
 const contextNote=price&&context.currency!==state.currency
  ? rate?t('cityRateDate',{date:date(rate.date)}):t('cityRateMissing',{currency:state.currency}):null;
 const media=countryPhotos[city.id];
 const variant=media?.variants.find(file=>file.width===480&&file.type==='image/webp');
 const img=variant?el('img',{src:variant.src,width:variant.width,height:variant.height,alt:media.alt,loading:'lazy',decoding:'async'}):null;
 const href=destinationUrl(city.id,selectedCountry)+(example?.category==='dining'?'&bereich=dining':'');
 return el('article',{class:'city-preview-card'},
  el('a',{href},img,el('span',{class:'city-card-copy'},el('strong',{},L.city(city.id)),badge(city),
   example?el('span',{},example.name):quality.get(city.id)?null:el('span',{},t('cityPreviewOpen')),
   price?el('span',{class:'city-quote'},el('strong',{},price.primary),
    price.secondary?el('small',{class:'city-local-quote'},price.secondary):null):null,
   price?el('small',{},t('exampleChecked',{date:date(example.checkedOn)})+(contextNote?' · '+contextNote:'')):null)),
  media?photoCredit(media):null);
}
function pilotChip(id,label,href,media=null){
 const file=media?.variants.find(variant=>variant.width===480&&variant.type==='image/webp');
 const picture=file?el('img',{src:file.src,width:file.width,height:file.height,alt:'',decoding:'async'}):null;
 picture?.addEventListener('error',()=>{picture.hidden=true;},{once:true});
 return el('div',{class:'destination-chip-cell'},
  el('a',{class:'destination-chip','data-destination-chip':id,href},picture,el('strong',{},label),
   el('span',{class:'destination-chip-arrow','aria-hidden':'true'})),media?photoCredit(media):null);
}
const featuredPhotos={palma:'palma-unsplash-real',paris:'paris-licensed-photo'};
function renderReviewed(){
 const label=id=>id==='palma'?'Palma de Mallorca':L.city(id);
 const reviewed=cities.filter(city=>quality.get(city.id));
 $('featured-reviewed').hidden=!reviewed.length;
 $('reviewed-destinations').replaceChildren(...reviewed.map(({id})=>
  pilotChip(id,label(id),destinationUrl(id),countryPhotos[id]??travelImages[featuredPhotos[id]])));
 const pilots=['dubai','palma','paris'].filter(id=>!quality.get(id)).map(id=>pilotChip(id,label(id),destinationUrl(id)));
 pilots.push(pilotChip('mauritius',L.country('mu'),destinationUrl(null,'mu')));
 $('featured-pilots').hidden=false;
 $('pilot-destinations').replaceChildren(...pilots);
}
function renderHome(){
 renderReviewed();
 const ordered=[...cities].sort(qualityFirst);
 $('all-destinations-label').textContent=t('allDestinations',{count:cities.length});
 $('all-destination-links').replaceChildren(...ordered.map(city=>cityLink(city,{showCountry:true})));
}
function updateSearchFeedback(input=null,surface=null,matches=[],anchor=null,query){
 const previousKey=feedbackSearch&&JSON.stringify([feedbackSearch.surface,feedbackQuery(feedbackSearch)]);
 feedbackSearch=input?{input,surface,matches,query:query??input.value}:null;
 const nextKey=feedbackSearch&&JSON.stringify([surface,feedbackQuery(feedbackSearch)]);
 if(previousKey!==nextKey)searchFeedbackStatus(null);
 priorityFeedback.hidden=!(feedbackSearch&&searchFeedbackAvailable&&!matches.length);
 if(!priorityFeedback.hidden){
  if(anchor.nextElementSibling!==priorityFeedback)anchor.after(priorityFeedback);
  reportGap.textContent=t(surface.startsWith('dining:')&&$('catalog-panel').hasAttribute('data-dining-place-hits')?
   'diningReportPrices':surface.includes(':')?'prioritizePlace':'prioritizeUnknown');
  $('priority-place-note').hidden=surface.includes(':');
  if(surface.includes(':'))reportGap.removeAttribute('aria-describedby');
  else reportGap.setAttribute('aria-describedby','priority-place-note');
  reportGap.disabled=false;
 }
 scheduleAutomaticGap();
 searchFeedback.hidden=!(feedbackSearch&&searchFeedbackAvailable);
 if(searchFeedback.hidden)return;
 const after=priorityFeedback.hidden?anchor:priorityFeedback;
 if(after.nextElementSibling!==searchFeedback)after.after(searchFeedback);
 $('search-feedback-toggle').textContent=t(matches.length?'searchFeedbackToggle':'searchGapReport');
 $('search-feedback-note').textContent=t(surface.includes(':')?'catalogSearchShareNote':'searchShareNote');
}
function searchFeedbackStatus(message){
 const status=$('search-feedback-status');
 status.hidden=!message;
 status.textContent=message?t(message):'';
}
const feedbackQuery=({input,query})=>(query??input.value).trim().normalize('NFKC').replace(/ +/g,' ');
function allowAutomaticGaps(){
 try{return localStorage.getItem(automaticGapPreference)!=='1';}
 catch{return false;}
}
function automaticGapCandidate(explicit=false){
 if(!gapTerms||(!explicit&&composingSearch)||!feedbackSearch||feedbackSearch.matches.length||(!explicit&&!allowAutomaticGaps()))return null;
 const {surface}=feedbackSearch;
 if(!explicit&&restoredQuery&&feedbackSearch.input.id==='destination-query')return null;
 const query=feedbackQuery(feedbackSearch);
 if(!explicit&&(query.length<2||query.length>100||!(/\p{L}/u.test(query))))return null;
 const normalized=query.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
 const term=surface.includes(':')?gapTerms.get(normalized)||null:null;
 return {key:JSON.stringify([surface,term||normalized]),surface,term};
}
function clearAutomaticGap(){
 if(pendingGap)clearTimeout(pendingGap.timer);
 pendingGap=null;
}
function sendAutomaticGap(gap){
 if(countedGaps.has(gap.key))return countedGaps.get(gap.key);
 const event={surface:gap.surface,term:gap.term};
 const request=fetch('/api/search-gap',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(event),
  credentials:'omit',keepalive:true,cache:'no-store',referrerPolicy:'no-referrer'
 }).then(response=>response.status===204).catch(()=>false).then(sent=>{
  if(!sent)countedGaps.delete(gap.key);
  return sent;
 });
 countedGaps.set(gap.key,request);
 return request;
}
function scheduleAutomaticGap(immediate=false){
 const gap=automaticGapCandidate();
 if(!gap||countedGaps.has(gap.key)){clearAutomaticGap();return;}
 if(immediate){clearAutomaticGap();sendAutomaticGap(gap);return;}
 if(pendingGap?.key===gap.key)return;
 clearAutomaticGap();
 pendingGap={key:gap.key,timer:setTimeout(()=>{
  pendingGap=null;
  if(automaticGapCandidate()?.key===gap.key)sendAutomaticGap(gap);
 },automaticGapDelay)};
}
for(const input of [$('destination-query'),$('query')]){
 input.addEventListener('compositionstart',()=>{composingSearch=true;clearAutomaticGap();});
 input.addEventListener('compositionend',()=>{composingSearch=false;scheduleAutomaticGap();});
 input.addEventListener('change',()=>scheduleAutomaticGap(true));
 input.addEventListener('keydown',event=>{
  if(event.key==='Enter'&&!event.isComposing)scheduleAutomaticGap(true);
 });
}
window.addEventListener('pagehide',()=>scheduleAutomaticGap(true));
async function shareSearch(){
 if(searchFeedback.hidden||!feedbackSearch)return;
 const {surface,matches}=feedbackSearch;
 const query=feedbackQuery(feedbackSearch);
 if(!/^[\p{L}\p{M} ’'·-]{2,70}$/u.test(query)||!(/\p{L}/u.test(query))){
  searchFeedbackStatus(surface.includes(':')?'searchOnlyOffer':'searchOnlyPlace');return;
 }
 const event={query,lang:L.language,surface,matches};
 const key=JSON.stringify({...event,query:query.toLowerCase()});
 if(sharedSearches.has(key)){searchFeedbackStatus('searchShared');return;}
 sharedSearches.add(key);
 let message='searchShareFailed';
 try{
  const response=await fetch('/api/search-feedback',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify(event),credentials:'omit',keepalive:true,cache:'no-store'
  });
  if(response.status===204)message='searchShared';
 }catch{}
 if(message==='searchShareFailed')sharedSearches.delete(key);
 if(feedbackSearch?.surface===surface&&feedbackQuery(feedbackSearch)===query)searchFeedbackStatus(message);
}
if(/^https?:$/.test(location.protocol)&&!selectedCountry){
 fetch('/api/health',{credentials:'omit',cache:'no-store'}).then(response=>response.ok?response.json():null)
  .then(health=>{
   searchFeedbackAvailable=health?.searchFeedback===true;
   externalPlacesAvailable=health?.externalPlaceSearch===true;
   if(health?.searchGapTerms){
    gapTerms=new Map(Object.entries(health.searchGapTerms).flatMap(([term,aliases])=>aliases.map(alias=>[alias,term])));
   }
   if(state.cityId)render();
   else renderDestinationChoices();
  }).catch(()=>{});
}
reportGap.addEventListener('click',async()=>{
 if(!feedbackSearch||priorityFeedback.hidden)return;
 if(!feedbackSearch.surface.includes(':')){shareSearch();return;}
 const gap=automaticGapCandidate(true);
 if(!gap)return;
 const requestKey=JSON.stringify([feedbackSearch.surface,feedbackQuery(feedbackSearch)]);
 reportGap.disabled=true;
 const sent=await sendAutomaticGap(gap);
 if(feedbackSearch&&requestKey===JSON.stringify([feedbackSearch.surface,feedbackQuery(feedbackSearch)])){
  searchFeedbackStatus(sent?'prioritySent':'searchShareFailed');
  reportGap.disabled=sent;
 }
});
shareSearches.addEventListener('change',()=>{
 if(shareSearches.checked)shareSearch();
});
$('destination-results').addEventListener('click',event=>{
 const anchor=event.target.closest('a[href]');
 if(!anchor)return;
 if(shareSearches.checked)shareSearch();
 if(event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey&&
    !anchor.target&&anchor.origin===location.origin&&anchor.pathname===location.pathname)rememberHomeSearch();
});
$('destination-query').addEventListener('input',()=>{
 externalSearch=null;
 restoreHomePosition=null;restoredQuery=null;
 searchFeedback.open=false;
 nearbyRun++;nearbyChoices=[];nearbyStatus=null;nearbyPriceCity=null;searchFeedbackStatus(null);renderDestinationChoices();
});
$('destination-query').addEventListener('keydown',event=>{
 if(event.key!=='Enter'||event.isComposing||!event.currentTarget.value.trim())return;
 if(shareSearches.checked)shareSearch();
 if(state.tab!=='activities'&&homeSearchIntent(event.currentTarget.value,cities,city=>L.city(city.id))){
  event.preventDefault();
  event.currentTarget.blur();
  return;
 }
 const first=$('destination-results').querySelector('a[href]');
 if(first){event.preventDefault();first.click();}
});
$('nearby').addEventListener('click',locateDestinations);
$('destination-back').addEventListener('click',event=>{
 if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 const back=new URL($('destination-back').href);
 const referrer=document.referrer?new URL(document.referrer):null;
 if(history.length>1&&referrer?.origin===back.origin&&referrer.pathname===back.pathname&&
    ['lang','design','ort','land','bereich'].every(key=>referrer.searchParams.get(key)===back.searchParams.get(key))){
  event.preventDefault();
  history.back();
 }
});
function selectSection(tab){
 if(tab!==state.tab){
  state.tab=tab;state.limit=20;state.query='';$('query').value='';$('filters').open=false;
  $('ziel-klima').open=false;$('ziel-budget').open=false;
  sync();render();
 }
}
$('city-quick-links')?.addEventListener('click',event=>{
 const button=event.target.closest('[data-city-section]');
 if(button)selectSection(button.dataset.citySection);
});
$('stadt-kennzahlen').addEventListener('click',event=>{
 const target=event.target.closest('a[data-city-jump]');
 if(!target)return;
 const section=document.querySelector(target.hash);
 if(!section||section.hidden)return;
 if(['basket','prices'].includes(target.dataset.cityJump))selectSection('prices');
 if(section.matches('details'))section.open=true;
});

$('query').addEventListener('input',e=>{state.query=e.target.value;state.limit=20;searchFeedbackStatus(null);render();});
$('query').addEventListener('change',()=>{if(shareSearches.checked)shareSearch();});
$('query').addEventListener('keydown',event=>{
 if(event.key==='Enter'&&!event.isComposing&&shareSearches.checked)shareSearch();
});
$('catalog-search').addEventListener('submit',event=>{
 event.preventDefault();
 if(state.tab!=='dining'||state.loading||composingSearch)return;
 render({submitDining:true});
});
for(const id of ['category','scope','segment','currency'])$(id).addEventListener('change',e=>{state[id]=e.target.value;state.limit=20;sync();render();});$('reset-filters').addEventListener('click',reset);$('more').addEventListener('click',()=>{state.limit+=20;render();});
$('language').addEventListener('change',e=>{if(L.set(e.target.value)){sync();renderHome();render();}});
$('promotions').addEventListener('change',event=>{
 state.promotions=event.target.checked;state.limit=20;sync();render();
});
$('filters').open=false;
window.addEventListener('pageshow',event=>{
 if(!event.persisted)return;
 for(const panel of document.querySelectorAll('#filters[open],.transport-filters[open]'))panel.open=false;
});
L.apply();renderHome();$('query').value=state.query;$('category').value=state.category;$('currency').value=state.currency;$('promotions').checked=state.promotions;
if(restoredQuery)$('destination-query').value=restoredQuery;
if(!state.cityId){
 const photos=import('./radar-photos.mjs').then(module=>{countryPhotos=module.radarPhotos;});
 if(selectedCountry)Promise.allSettled([loadCatalog(selectedCountry),photos]).then(renderDestinationChoices);
 else photos.then(renderReviewed).catch(()=>{});
}
if(selectedCountry){
 const base=cityContext(localCities[0].id).currency;
 if(base!==state.currency)loadRates(base,{storage,fallback:fxSnapshot}).then(rates=>{
  state.rates.set(base,rates);
  const focused=document.activeElement;
  const href=$('destination-results').contains(focused)?focused.href:null;
  renderDestinationChoices();
  if(href)[...$('destination-results').querySelectorAll('a')].find(a=>a.href===href)?.focus({preventScroll:true});
 });
}
$('app-start').hidden=true;
$('initial-destinations').hidden=true;
if(state.cityId){
 import('./ziel-uebersicht.mjs').then(module=>{
  cityOverview=module.renderCityOverview;
  cityOverview(cityContext(state.cityId),params,L,el);
  overviewLanguage=L.language;
  if(location.hash==='#stadt-reisekorb'&&!$('stadt-reisekorb').hidden)$('stadt-reisekorb').open=true;
  if(['#ziel-klima','#ziel-budget'].includes(location.hash))$(location.hash.slice(1)).open=true;
 },()=>{
  const tiles=$('stadt-kennzahlen');
  tiles.removeAttribute('aria-busy');
  tiles.replaceChildren(el('p',{class:'muted'},t('partialLoad')));
 });
 await chooseCity(state.cityId);
}else{
 render();
}
