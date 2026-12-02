import { countries, cities as catalogCities } from './destinations-data.mjs';
import { destinationCenters, discoveryPlaces } from './destination-centers.mjs';
import { finderAirports } from './finder-airports.mjs';
import { finderFacts } from './finder-facts.mjs';
import { mergeClimateFacts } from './finder-climate.mjs';
import { climateDestinations } from './klima-data.mjs';
import { nearestAirport } from './finder-model.mjs';
import { formatDate, languageLink, localeFor, resolveLanguage } from './i18n.mjs';
import { convertPrice, displayCurrencies, loadRates } from './fx.mjs';
import { fxSnapshot } from './fx-snapshot.mjs';
import { radarBaskets } from './radar-baskets.mjs';
import { defaultSort, makeRadarRows, plannedRadarMonth, radarSorts, readRadarState, searchRadarAirports, sortRadarRows } from './radar-model.mjs';
import { destinationBadge } from './destination-quality.mjs';
import { radarCopy } from './radar-copy.mjs';
import { createRadarMap } from './radar-map.mjs';
import { createMapLibreRadar } from './radar-maplibre.mjs';
import { createTravelBudget } from './travel-budget-view.mjs';
import { formatTripTotal, readTravelProfile, rememberTravelProfile, suggestBudgetDays, travelProfileLabel } from './travel-budget.mjs';

const $ = id => document.getElementById(id);
const cities = [...catalogCities, ...discoveryPlaces];
const now = new Date();
const today = now.toISOString().slice(0,10);
const facts = mergeClimateFacts(finderFacts,climateDestinations,today);
const airportAliases = {DUS:['Duesseldorf'],MUC:['Munich','Muenchen']};
const airports = finderAirports.map(airport=>({...airport,aliases:airportAliases[airport.id]}));
const url = new URL(location.href);
const externalPlaceId = url.searchParams.get('kartenort');
let externalPlace=null,externalPlaceError=false,externalPlaceMap;
const currencyCodes = displayCurrencies.map(([code])=>code);
let storage, saved, tabStorage;
try { storage = localStorage; saved = storage.getItem('localwink-language-v1'); } catch {}
try { tabStorage = sessionStorage; } catch {}
let lang = resolveLanguage({search:location.search,saved});
const narrowLayout = matchMedia('(max-width:690px)');
const state = readRadarState(url.searchParams,{
  airports:airports.map(airport=>airport.id), cities:cities.map(city=>city.id),
  month:plannedRadarMonth(now).month,currencies:currencyCodes,
  defaultView:narrowLayout.matches?'list':'map'
});
let explicitView = ['liste','karte'].includes(url.searchParams.get('ansicht'));
const budgetPanel = $('radar-trip-budget');
const mapContext = document.querySelector('.radar-context');
const budgetMonthButton = $('radar-budget-example');
const filterPanel = $('radar-filter-panel');
const filterToggle = $('radar-filter-toggle');
const adultInput = budgetPanel.querySelector('[name="adults"]');
const travelBudget = createTravelBudget(budgetPanel,cities,()=>render(),readTravelProfile(url.searchParams,tabStorage),tabStorage);
let profileToken = url.searchParams.get('profil') || '';
const EnglishCities = {
  athens:'Athens',cairo:'Cairo',copenhagen:'Copenhagen',krakow:'Kraków',lisbon:'Lisbon',
  prague:'Prague',rome:'Rome',tokyo:'Tokyo',venice:'Venice',vienna:'Vienna',zurich:'Zurich'
};
let map, mapLoading = false, pendingMapFit = false, rows = [], visibleRows = [], limit = 12, rates = fxSnapshot, ratesLoading = false, geoRun = 0;
let countryLabels, currentGaps = [], unavailableRows = [], photos = {};

const t = key => radarCopy[lang][key];
const locale = () => localeFor(lang);
const cityName = city => lang==='en' ? EnglishCities[city.id] || city.name : city.name;
const countryName = id => countryLabels.of(id.toUpperCase());
const innerLink = href => languageLink(href,lang,location.href);

function element(tag,text='',className='') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function action(text,className,handler) {
  const node = element('button',text,className);
  node.type = 'button';
  node.addEventListener('click',handler);
  return node;
}
function link(text,href,className='') {
  const node = element('a',text,className);
  node.href = href;
  return node;
}
function sourceLink(text,href) {
  try {
    const address = new URL(href);
    if (address.protocol === 'https:' && !address.username && !address.password) {
      return Object.assign(link(text,address.href),{target:'_blank',rel:'noopener noreferrer'});
    }
  } catch {}
  return element('span',text);
}
function monthName(month) {
  return new Intl.DateTimeFormat(locale(),{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2024,month-1,1)));
}
function duration(minutes) {
  const hours = Math.floor(minutes/60), remainder = minutes%60;
  return [hours ? hours+' '+t('hours') : '', remainder ? remainder+' '+t('minutes') : ''].filter(Boolean).join(' ');
}
function flightText(flight) {
  return flight.min === flight.max ? duration(flight.min) : duration(flight.min)+'–'+duration(flight.max);
}
function temperatureText(value,compact=false) {
  const formatted = new Intl.NumberFormat(locale()).format(Math.round(value) || 0);
  return formatted + (compact?'°':' °C');
}
function priceText(amount, currency) {
  return new Intl.NumberFormat(locale(),{style:'currency',currency}).format(amount);
}
function comparison(basket) {
  return state.currency === basket.currency ? null : convertPrice(basket.totalMinor/100,basket.currency,state.currency,rates);
}

function setOptions(id, choices, selection) {
  $(id).replaceChildren(...choices.map(([value,label])=>Object.assign(element('option',label),{value})));
  $(id).value = selection;
}
const longHaulMin = 480;
function isLongHaul() {
  return !state.maxFlight && state.minFlight>=longHaulMin;
}
function flightTimes(presets, selected) {
  return [...new Set([...presets,selected].filter(Boolean))].sort((a,b)=>a-b);
}
function syncFlightControls() {
  const minimum = flightTimes([60,120,240,360,480,600,720,960],state.minFlight);
  setOptions('radar-min',[[0,t('noMinimum')],...minimum.map(minutes=>[minutes,duration(minutes)])],state.minFlight);
  const maximum = flightTimes([120,240,480],state.maxFlight);
  setOptions('radar-max',[[0,t('anyFlight')],...maximum.map(minutes=>[minutes,t('flightUntil').replace('{time}',duration(minutes))]),
    ['long',t('flightLong')]],isLongHaul()?'long':state.maxFlight);
  for (const option of $('radar-min').options) option.disabled = state.maxFlight>0 && +option.value>state.maxFlight;
}
function airportLabel(airport) {
  return (airport.id==='FRA'?'Frankfurt':airport.city)+' · '+airport.id;
}
function chooseAirport(id) {
  const control = $('radar-origin');
  control.value = id;
  control.dispatchEvent(new Event('change',{bubbles:true}));
}
function renderAirportSearch() {
  const input = $('radar-airport-search');
  const results = $('radar-airport-results');
  const status = $('radar-airport-status');
  const matches = searchRadarAirports(airports,input.value);
  results.hidden = !matches.length;
  results.replaceChildren(...matches.map(airport=>{
    const entry = element('li');
    const button = action(airportLabel(airport),'radar-secondary',()=>{
      chooseAirport(airport.id);
      input.value = '';
      renderAirportSearch();
      $('radar-origin').focus();
    });
    button.dataset.airport = airport.id;
    entry.append(button);
    return entry;
  }));
  status.hidden = !input.value.trim() || matches.length>0;
  status.textContent = status.hidden ? '' : t('airportNoMatch');
}
function syncControls() {
  setOptions('radar-origin',airports.map(airport=>[airport.id,airportLabel(airport)]),state.origin);
  syncFlightControls();
  setOptions('radar-temperature',['any','cool','warm','hot'].map(key=>[key,t(key==='any'?'tempAny':key)]),state.temperature);
  setOptions('radar-currency',currencyCodes.map(code=>[code,code]),state.currency);
  $('radar-family').checked = state.family;
  $('radar-halal').checked = state.halal;
  $('radar-search').value = state.query;
  $('radar-month').value = state.month;
}
function updateMonth() {
  const text = monthName(state.month)+' '+plannedRadarMonth(now,state.month).year;
  $('radar-month-label').textContent = text;
  $('radar-month').setAttribute('aria-valuetext',text);
}
function routeFilters() {
  return {
    ab:state.origin, monat:state.month, von:state.minFlight, bis:state.maxFlight,
    karte:state.mode, sort:state.sort, meer:state.metric==='sea'?1:0,
    ansicht:explicitView ? state.view==='list'?'liste':'karte' : '',
    temp:state.temperature==='any'?'':state.temperature, familie:state.family?1:0, halal:state.halal?1:0
  };
}
function tripDays() {
  const days = travelBudget.days();
  return Number.isInteger(days) && days>=1 && days<=90 ? days : 0;
}
function cityHref(id) {
  const params = new URLSearchParams();
  for (const [key,value] of Object.entries({
    ...routeFilters(), ort:id, tage:tripDays(), erwachsene:adultInput.value, waehrung:state.currency,
    profil:profileToken, design:url.searchParams.get('design')==='entdecken'?'entdecken':''
  })) {
    if (value) params.set(key,value);
  }
  return innerLink('leicht.html?'+params);
}
function saveRoute() {
  const days = tripDays();
  const shared = new URL(location.href);
  for (const [key,value] of Object.entries({
    ...routeFilters(), lang, ort:state.selected, q:state.query, profil:profileToken,
    tage:days!==8 ? days : '', erwachsene:adultInput.value!=='2'?adultInput.value:'',
    waehrung:state.currency==='EUR'?'':state.currency
  })) {
    if (value) shared.searchParams.set(key,value);
    else shared.searchParams.delete(key);
  }
  if (shared.href!==location.href) history.replaceState(null,'',shared);
}
function renderExternalPlace(){
  const panel=$('radar-external-place');
  if(!panel||!externalPlace&&!externalPlaceError)return;
  panel.hidden=false;
  const en=lang==='en';
  if(externalPlaceError){
    panel.replaceChildren(element('p',en?'This map place is currently unavailable.':'Dieser Kartenort ist gerade nicht verfügbar.'));
    return;
  }
  const source=Object.assign(element('a','© OpenStreetMap'),{href:externalPlace.url,target:'_blank',rel:'noopener noreferrer'});
  const credit=Object.assign(element('a','ODbL'),{href:'https://www.openstreetmap.org/copyright',target:'_blank',rel:'noopener noreferrer'});
  const planner=Object.assign(element('a',en?'Open trip planner':'Zum Reiseplaner'),{href:innerLink('reiseradar.html')});
  const meta=element('p');
  meta.append(source,' · ',credit,' · ',planner);
  panel.replaceChildren(element('h2',externalPlace.name),element('p',externalPlace.area),
    element('strong',en?'Price not available yet':'Preis noch offen'),meta);
}

async function loadExternalPlace(){
  if(!externalPlaceId||!(/^[NWR][1-9][0-9]{0,15}$/.test(externalPlaceId)))return;
  try{
    const response=await fetch('/api/places/'+externalPlaceId+'?lang='+lang,{credentials:'omit',cache:'no-store'});
    if(!response.ok)throw new Error('Place unavailable');
    externalPlace=await response.json();
  }catch{externalPlaceError=true;}
  renderExternalPlace();
  if(externalPlace)render();
}

function applyLanguage() {
  renderExternalPlace();
  countryLabels = new Intl.DisplayNames([locale()],{type:'region'});
  document.documentElement.lang = lang;
  document.title = 'LocalWink · '+t('title');
  for (const node of document.querySelectorAll('[data-text]')) node.textContent = t(node.dataset.text);
  for (const [id,key] of [['radar-modes','modeGroup'],['radar-views','viewGroup'],['radar-weather-metric','metricGroup'],['radar-map','mapLabel']]) {
    $(id).setAttribute('aria-label',t(key));
  }
  $('radar-language').value = lang;
  $('radar-search').placeholder = t('search');
  $('radar-airport-search').placeholder = t('airportPlaceholder');
  renderAirportSearch();
  $('radar-home').href = innerLink('leicht.html');
  $('radar-original').href = innerLink('finden.html');
  $('radar-climate').href = innerLink('klima.html');
  $('radar-climate').textContent = lang==='en'?'Climate charts':'Klimatabelle';
  $('radar-location-status').textContent = '';
  syncControls();
  map?.setLanguage();
  window.dispatchEvent(new CustomEvent('localwink:languagechange',{detail:{language:lang}}));
}

function rowValue(row) {
  if (state.mode === 'flight') return row.flight ? flightText(row.flight) : '';
  if (state.mode === 'budget') return row.trip?.total ? formatTripTotal(row.trip.total,locale()) : t('tripPriceOpen');
  const series = row[state.metric];
  return series ? temperatureText(series.value,true) : '';
}
function describe(row) {
  const name = cityName(row.city);
  const value = state.mode==='budget' && !row.trip?.total ? '' : rowValue(row);
  const mapValue = value;
  const temperature = row[state.metric]?.value;
  const warmThreshold = state.metric==='sea' ? 25 : 30;
  const tone = state.mode==='budget' && !row.trip?.total ? 'open' :
    state.mode!=='weather' ? '' : temperature<19 ? 'cool' : temperature>=warmThreshold ? 'warm' : '';
  return {name,value,mapValue,tone,description:[name,value,copyMode()].filter(Boolean).join(' · ')};
}
function copyMode() {
  return state.mode==='weather' ? t(state.metric) : t(state.mode);
}
function photoFor(city) {
  const media = photos[city.id];
  const fallback = media?.variants.find(variant=>variant.width===480&&variant.type==='image/webp');
  if (!fallback) return null;

  const figure = element('figure');
  const picture = element('picture');
  const sizes = '(max-width:690px) 93vw, 360px';
  for (const type of ['image/avif','image/webp']) {
    const variants = media.variants.filter(item=>item.type===type&&item.width<=960);
    if (!variants.length) continue;
    picture.append(Object.assign(element('source'),{type,sizes,srcset:variants.map(item=>item.src+' '+item.width+'w').join(', ')}));
  }
  const image = Object.assign(element('img'),{src:fallback.src,alt:media.alt,width:fallback.width,height:fallback.height,decoding:'async'});
  image.style.objectPosition = media.displayFraming==='top'?'center top':media.displayFraming==='bottom'?'center bottom':'center';
  image.addEventListener('error',()=>{figure.hidden=true;},{once:true});
  picture.append(image);
  figure.append(picture);
  if (media.credit?.required) {
    const credit = media.credit;
    const caption = element('figcaption','','radar-image-credit');
    caption.append(sourceLink(credit.title||media.alt,credit.sourceUrl),' · ',
      sourceLink(credit.authorLabel||credit.author,credit.authorUrl||credit.sourceUrl),' · ',
      sourceLink(credit.license,credit.licenseUrl),' · '+t('changedImage'));
    figure.append(caption);
  }
  return figure;
}
function reading(title,value) {
  const node = element('div');
  node.append(element('dt',title),element('dd',value));
  return node;
}
function detailedSource(entry, prefix='') {
  const item = element('li');
  if (prefix) item.append(element('strong',prefix),' · ');
  item.append(sourceLink(entry.sourceTitle,entry.sourceUrl));
  if (entry.checkedOn) item.append(' · '+t('checked')+' '+formatDate(entry.checkedOn,lang));
  if (entry.period) item.append(' · '+entry.period.replace('-','–'));
  return item;
}
function sourceDetails(row,open) {
  const details = element('details','','radar-facts');
  details.dataset.section = 'sources';
  details.open = open;
  details.append(element('summary',t('sources')));
  const list = element('ul');
  for (const route of row.flight?.sources || []) {
    list.append(detailedSource(route,t('direct')+' '+route.origin+' · '+duration(route.value)));
  }
  for (const [series,key] of [[row.air,'air'],[row.sea,'sea']]) {
    if (!series) continue;
    const note = series.source.coastalReference?.name;
    const prefix = t(key)+' · '+temperatureText(series.value)+(note?' · '+t('seaReference')+' '+note:'');
    list.append(detailedSource(series.source,prefix));
  }
  if (!list.children.length) return null;
  details.append(list);
  return details;
}
function budgetDetails(basket,open) {
  const details = element('details','','radar-facts');
  details.dataset.section = 'basket';
  details.open = open;
  details.append(element('summary',t('basketOpen')));
  const list = element('ul');
  for (const item of basket.items) {
    const price = priceText(item.quantity*item.amountMinor/100,basket.currency);
    const entry = detailedSource(item,t(item.id)+' · '+price);
    const note = lang==='en' ? item.noteEn : item.noteDe;
    if (note) entry.append(element('p',note));
    list.append(entry);
  }
  details.append(list);
  if (state.currency !== basket.currency) {
    const converted = comparison(basket);
    details.append(element('p',converted ? t('rateDate')+' '+formatDate(converted.date,lang) : t('rateUnavailable')));
  }
  return details;
}
function renderSpot(row) {
  const panel = $('radar-spot');
  if (!row) {panel.hidden=true;panel.replaceChildren();return;}
  const same = panel.dataset.placeId === row.city.id;
  const previouslyOpen = new Set(same ? [...panel.querySelectorAll('details[open]')].map(item=>item.dataset.section) : []);
  panel.hidden = false;
  panel.dataset.placeId = row.city.id;
  const close = action('', 'radar-close',()=>{
    state.selected = null;
    render();
    const previous = $('radar-results').querySelector('[data-select="'+row.city.id+'"]');
    (previous || filterToggle).focus();
  });
  close.setAttribute('aria-label',t('close'));
  const title = element('h3',cityName(row.city));
  title.id = 'radar-spot-title';
  title.tabIndex = -1;
  const body = element('div','','radar-spot-body');
  body.append(element('p',countryName(row.city.country),'radar-spot-country'),title);
  const $readings = element('dl','','radar-spot-metrics');
  const budget = row.basket ? priceText(row.basket.totalMinor/100,row.basket.currency) : t('noBudget');
  const translated = row.basket && comparison(row.basket);
  $readings.append(
    reading(t('direct')+' · '+state.origin,row.flight?flightText(row.flight):t('noFlight')),
    reading(t('airCard'),row.air?temperatureText(row.air.value):t('noAir')),
    reading(t('seaCard'),row.sea?temperatureText(row.sea.value):t('noSea')),
    reading(t('basketLabel'),budget+(translated?' · ≈ '+priceText(translated.amount,state.currency):''))
  );
  if (state.mode==='budget' && row.trip?.total) $readings.prepend(reading(t('tripResults'),rowValue(row)));
  body.append($readings);
  const links = element('div','','radar-spot-actions');
  links.append(Object.assign(link(lang==='en'?'View destination':'Zum Reiseziel',cityHref(row.city.id),'radar-primary'),
    {rel:'noopener'}));
  if (row.city.discoveryOnly) links.append(element('span',t('noPrices')));
  if (row.air) links.append(link(t('climateDetails'),innerLink('klima.html?ort='+row.city.id)));
  if (state.mode==='budget') links.append(action(t('tripDetails'),'radar-secondary',()=>{
    const calculator = $('radar-trip-details');
    calculator.open = true;
    calculator.querySelector('summary').focus();
    calculator.scrollIntoView({block:'start'});
  }));
  body.append(links);
  if (row.basket) body.append(budgetDetails(row.basket,previouslyOpen.has('basket')));
  const sources = sourceDetails(row,previouslyOpen.has('sources'));
  if (sources) body.append(sources);
  const picture = photoFor(row.city);
  panel.replaceChildren(close,...(picture?[picture]:[]),body);
}
function resultReading(key,value) {
  const item = element('div');
  item.dataset.reading = key;
  item.append(element('dt',t(key)),element('dd',value || t('readingOpen'),value?'value':'value is-open'));
  return item;
}
function renderRow(row,departureCity,hasEstimate) {
  const item = element('li');
  const destination = link('',cityHref(row.city.id),'radar-result');
  destination.rel = 'noopener';
  destination.dataset.select = row.city.id;
  if (state.selected===row.city.id) destination.setAttribute('aria-current','true');
  const title = element('span','','radar-result-title');
  title.append(element('strong',cityName(row.city)),element('small',countryName(row.city.country)));
  if (row.city.name===departureCity) title.append(element('span',t('departurePlace'),'radar-departure-place'));
  const metrics = element('dl','','radar-result-metrics'+(hasEstimate&&row.trip?.total?'':' without-budget'));
  const air = resultReading('air',row.air ? temperatureText(row.air.value) : '');
  const flight = resultReading('flight',row.flight ? flightText(row.flight) : '');
  const budget = resultReading('budget',row.trip?.total ? formatTripTotal(row.trip.total,locale()) : '');
  const info = budget.lastElementChild;
  if (row.trip?.total) {
    if (state.currency!=='EUR') {
      const bounds = row.trip.total.map(amount=>{
        if (amount===null) return null;
        const quote = convertPrice(amount/100,'EUR',state.currency,rates);
        return quote ? Math.round(quote.amount*100) : undefined;
      });
      if (!bounds.includes(undefined)) info.append(element('small',formatTripTotal(bounds,locale(),state.currency)));
    }
    if (Object.values(row.trip.parts).some(part=>part?.kind==='own')) {
      info.append(element('small',t('tripOwnPrices')));
    }
  }
  metrics.append(air,flight);
  if (hasEstimate && row.trip?.total) metrics.append(budget);
  destination.append(title,destinationBadge(row.city.id,lang),metrics);
  item.append(destination);
  return item;
}
function count(n,singular,plural) { return n+' '+t(n===1?singular:plural); }
function pressed(selector,field,value) {
  for (const button of document.querySelectorAll(selector)) {
    button.setAttribute('aria-pressed',String(button.dataset[field]===value));
  }
}
function updateGaps(gaps, unavailable) {
  const missing = state.mode==='flight'?'noFlight':state.metric==='sea'?'noSea':'noAir';
  const items = [
    ...gaps.map(({city,checks})=>[city,checks.map(check=>t(check.kind+'Kind')).join(', ')]),
    ...unavailable.map(({city})=>[city,t(missing)])
  ];
  $('radar-gaps').hidden = !items.length;
  $('radar-gap-count').textContent = count(items.length,'gapCountOne','gapCount');
  if (!$('radar-gaps').open) return;
  $('radar-gap-list').replaceChildren(...items.map(([city,reason])=>{
    const li = element('li');
    li.append(element('strong',cityName(city)),element('span',reason));
    return li;
  }));
}
function sortResults(departureCity,hasEstimate,hasFlight) {
  const metric = state.mode==='weather' ? state.metric : 'air';
  const sortLabels = {coverage:'sortCoverage',flight:'sortFlight',climate:metric==='sea'?'sortSea':'sortAir',budget:'sortBudget',name:'sortName'};
  const effectiveSort = state.sort==='budget' && !hasEstimate ? (hasFlight ? 'flight' : 'name') : state.sort;
  setOptions('radar-sort',radarSorts.filter(key=>hasEstimate || key!=='budget').map(key=>[key,t(sortLabels[key])]),effectiveSort);
  const names = new Intl.Collator(locale());
  sortRadarRows(visibleRows,effectiveSort,metric,departureCity,(a,b)=>names.compare(cityName(a.city),cityName(b.city)));
}
function layoutPlanner() {
  const compact = narrowLayout.matches && state.view==='list';
  const context = compact ? $('radar-list-controls') : mapContext;
  if ($('radar-weather-metric').parentElement!==context) context.append($('radar-weather-metric'),$('radar-currency-field'));
  return compact;
}
function render({fit=false}={}) {
  const compact = layoutPlanner();
  updateMonth();
  const flightLimit = state.maxFlight||isLongHaul() ? $('radar-max').selectedOptions[0]?.textContent : '';
  $('radar-filter-context').textContent = [state.origin,monthName(state.month),flightLimit].filter(Boolean).join(' · ');
  const result = makeRadarRows({cities,facts,climate:climateDestinations,baskets:radarBaskets,state,today,
    label:city=>[cityName(city),countryName(city.country),countries.find(c=>c.id===city.country)?.name].join(' ')});
  const planning = state.mode==='budget';
  if (!result.rows.some(row=>row.city.id===state.selected)) state.selected = null;
  travelBudget.update({active:planning,selected:state.selected,cityName,lang,locale:locale(),
    ...plannedRadarMonth(now,state.month),origin:state.origin,today});
  const plan = travelBudget.plan();
  if (!plan.unavailable) profileToken = rememberTravelProfile(plan,tabStorage);
  rows = result.rows.map(row=>({...row,point:row.city.point||destinationCenters[row.city.id],
    trip:travelBudget.estimateFor(row.city.id)}));
  const canDisplay = row=>planning || (state.mode==='flight' ? row.flight : row[state.metric]);
  visibleRows = rows.filter(canDisplay);
  const departureCity = airports.find(airport=>airport.id===state.origin)?.city;
  const selected = rows.find(row=>row.city.id===state.selected);
  const unavailable = rows.filter(row=>!canDisplay(row));
  currentGaps = result.gaps;
  unavailableRows = unavailable;
  $('radar-context-text').textContent = state.mode==='flight' ? t('flightFrom')+' '+state.origin :
    planning ? t('tripScope') :
    t('period')+' · '+monthName(state.month);
  const flightCount = visibleRows.filter(row=>row.flight).length;
  const budgetCount = visibleRows.filter(row=>row.trip?.total).length;
  const hasEstimate = budgetCount>0;
  sortResults(departureCity,hasEstimate,flightCount>0);
  const covered = (key,n)=>t(key).replace('{n}',n).replace('{all}',visibleRows.length);
  const coverage = $('radar-coverage');
  coverage.hidden = !visibleRows.length;
  coverage.textContent = compact ? [t('flight')+' '+flightCount+'/'+visibleRows.length,
    budgetCount?t('budget')+' '+budgetCount+'/'+visibleRows.length:null].filter(Boolean).join(' · ') :
    [covered('flightCoverage',flightCount),budgetCount?covered('budgetCoverage',budgetCount):null].filter(Boolean).join(' · ');
  $('radar-count').textContent = count(visibleRows.length,'countOne','count');
  const budgetBasis = $('radar-budget-basis');
  const basis = plan.unavailable?'':travelProfileLabel(plan,lang);
  budgetBasis.hidden = !basis || !hasEstimate;
  budgetBasis.textContent = basis?t('budgetBasis').replace('{profile}',basis):'';
  const showBudgetStatus = planning && !hasEstimate && visibleRows.length>0;
  $('radar-budget-status').hidden = !showBudgetStatus;
  $('radar-no-budget').textContent = !showBudgetStatus ? '' : plan.unavailable ? t('budgetProfileUnavailable') :
    t('budgetUnavailable').replace('{airport}',state.origin).replace('{month}',monthName(state.month));
  const durationHint = planning ? suggestBudgetDays(visibleRows.map(row=>row.city.id),plan,budgetCount) : null;
  const durationBox = $('radar-budget-duration');
  const durationButton = $('radar-budget-duration-switch');
  durationBox.hidden = !durationHint;
  durationButton.dataset.days = durationHint?.days || '';
  $('radar-budget-duration-text').textContent = durationHint ? t('budgetDuration').replace('{days}',durationHint.days)
    .replace('{n}',durationHint.count).replace('{all}',visibleRows.length):'';
  const durationAction = durationHint?t('changeDuration').replace('{days}',durationHint.days):'';
  durationButton.textContent = compact&&durationHint?t('durationCompact').replace('{days}',durationHint.days)
    .replace('{n}',durationHint.count).replace('{all}',visibleRows.length):durationAction;
  durationButton.setAttribute('aria-label',durationAction);
  $('radar-empty').hidden = visibleRows.length>0;
  $('radar-empty').textContent = t(rows.length ? 'noMetric' : 'noResults');
  const budgetMonth = showBudgetStatus ? travelBudget.suggestMonth(visibleRows.map(row=>row.city.id)) : null;
  budgetMonthButton.hidden = !budgetMonth;
  budgetMonthButton.dataset.month = budgetMonth || '';
  budgetMonthButton.textContent = budgetMonth ? t('budgetExample').replace('{month}',monthName(budgetMonth)) : '';
  $('radar-list-title').textContent = t(planning && hasEstimate ? 'tripResults' : 'destinations');
  $('radar-estimate-notice').hidden = !planning || !hasEstimate;
  $('radar-weather-metric').hidden = state.mode!=='weather';
  $('radar-currency-field').hidden = !planning || !hasEstimate;
  mapContext.hidden = planning && !hasEstimate;
  pressed('[data-mode]','mode',state.mode);
  pressed('[data-metric]','metric',state.metric);
  pressed('[data-view]','view',state.view);
  $('radar-main').toggleAttribute('data-external-map',Boolean(externalPlace&&state.view==='map'));
  $('radar-map-frame').hidden = state.view==='list';
  document.querySelector('.radar-workspace').classList.toggle('is-list',state.view==='list');
  $('radar-results').replaceChildren(...visibleRows.slice(0,limit).map(row=>renderRow(row,departureCity,hasEstimate)));
  $('radar-more').hidden = visibleRows.length<=limit;
  updateGaps(result.gaps,unavailable);
  renderSpot(selected);
  if (!map) {
    pendingMapFit ||= fit;
    if (state.view==='map') startMap();
  }
  map?.update(visibleRows.filter(row=>Number.isFinite(row.point?.lat)&&Number.isFinite(row.point?.lon)),
    {fit,selectedId:state.selected,activeMode:state.mode});
  if(map&&externalPlace&&state.view==='map'&&externalPlaceMap!==map){
    map.showExternalPlace(externalPlace);
    externalPlaceMap=map;
  }
  saveRoute();
}
function openDestination(id) {
  location.assign(cityHref(id));
}

function requestRates() {
  if (state.currency==='EUR' || ratesLoading) return;
  ratesLoading = true;
  loadRates('EUR',{storage,fallback:fxSnapshot}).then(result=>{
    rates = result.rates;
    render();
  }).finally(()=>{ratesLoading=false;});
}

function readChanges(changed) {
  state.origin = $('radar-origin').value;
  if (changed==='radar-min') state.minFlight = Number($('radar-min').value);
  if (changed==='radar-max') {
    const value = $('radar-max').value;
    const wasLongHaul = isLongHaul();
    state.maxFlight = value==='long' ? 0 : Number(value);
    if (value==='long') state.minFlight = Math.max(state.minFlight,longHaulMin);
    else if (wasLongHaul || (state.maxFlight && state.minFlight>state.maxFlight)) state.minFlight = 0;
  }
  if (changed==='radar-min'||changed==='radar-max') syncFlightControls();
  state.temperature = $('radar-temperature').value;
  state.family = $('radar-family').checked;
  state.halal = $('radar-halal').checked;
}
narrowLayout.addEventListener('change',()=>render({fit:true}));
filterToggle.addEventListener('click',()=>{
  filterPanel.hidden = !filterPanel.hidden;
  filterToggle.setAttribute('aria-expanded',String(!filterPanel.hidden));
});
$('radar-controls').addEventListener('change',event=>{
  if (['radar-month','radar-airport-search'].includes(event.target.id)) return;
  if (event.target.id==='radar-origin') { geoRun++; $('radar-location-status').textContent=''; }
  readChanges(event.target.id);
  limit=12;
  render({fit:true});
});
$('radar-airport-search').addEventListener('input',renderAirportSearch);
$('radar-airport-form').addEventListener('submit',event=>{
  event.preventDefault();
  const matches = $('radar-airport-results').querySelectorAll('button');
  if (matches.length===1) matches[0].click();
  else matches[0]?.focus();
});
budgetMonthButton.addEventListener('click',event=>{
  const month = $('radar-month');
  month.value = event.currentTarget.dataset.month;
  month.dispatchEvent(new Event('input'));
  $('radar-list-title').focus();
});
$('radar-budget-duration-switch').addEventListener('click',event=>{
  const days = Number(event.currentTarget.dataset.days);
  if (!Number.isInteger(days) || days<1 || days>90) return;
  travelBudget.setDays(days);
  render();
  $('radar-budget-basis').focus();
});
$('radar-month').addEventListener('input',()=>{
  state.month = Number($('radar-month').value);
  render({fit:state.temperature!=='any'});
});
$('radar-search').addEventListener('input',()=>{
  state.query = $('radar-search').value;
  limit=12;
  render({fit:Boolean(state.query.trim())});
  if (!state.query.trim() && !state.minFlight && !state.maxFlight) map?.showWorld();
});
$('radar-search-form').addEventListener('submit',event=>{
  event.preventDefault();
  if (visibleRows.length) openDestination(visibleRows[0].city.id);
});
$('radar-more').addEventListener('click',()=>{
  const firstAdditional = visibleRows[limit];
  limit+=12;
  render();
  if (firstAdditional) $('radar-results').querySelector('[data-select="'+firstAdditional.city.id+'"]')?.focus();
});
$('radar-gaps').addEventListener('toggle',()=>updateGaps(currentGaps,unavailableRows));
$('radar-world').addEventListener('click',()=>map?.showWorld());
$('radar-language').addEventListener('change',()=>{
  lang=$('radar-language').value;
  try { storage?.setItem('localwink-language-v1',lang); } catch {}
  applyLanguage();
  render();
});
$('radar-currency').addEventListener('change',()=>{
  state.currency=$('radar-currency').value;
  render();
  requestRates();
});
$('radar-sort').addEventListener('change',event=>{
  state.sort=event.target.value;
  limit=12;
  render();
});
for (const button of document.querySelectorAll('[data-mode]')) button.addEventListener('click',()=>{
  if (state.mode===button.dataset.mode) return;
  state.mode=button.dataset.mode;state.sort=defaultSort[state.mode];limit=12;
  render({fit:state.mode!=='weather'});requestRates();
});
for (const button of document.querySelectorAll('[data-metric]')) button.addEventListener('click',()=>{
  state.metric=button.dataset.metric;limit=12;render({fit:Boolean(state.query||state.maxFlight)});
});
for (const button of document.querySelectorAll('[data-view]')) button.addEventListener('click',()=>{
  explicitView=true;state.view=button.dataset.view;render();
});
$('radar-reset').addEventListener('click',()=>{
  geoRun++;
  $('radar-location-status').textContent='';
  Object.assign(state,{origin:'FRA',minFlight:0,maxFlight:0,query:'',temperature:'any',family:false,halal:false,selected:null});
  $('radar-airport-search').value = '';
  renderAirportSearch();
  syncControls();
  limit=12;
  render({fit:state.mode==='budget'});
  if (state.mode!=='budget') map?.showWorld();
});
$('radar-nearby').addEventListener('click',()=>{
  const run=++geoRun, status=$('radar-location-status');
  status.textContent=t('locating');
  const fail=()=>{if(run===geoRun)status.textContent=t('locationOff');};
  if (!navigator.geolocation) {fail();return;}
  navigator.geolocation.getCurrentPosition(({coords})=>{
    if (run!==geoRun) return;
    const airport=nearestAirport(coords.latitude,coords.longitude,airports);
    if (!airport || airport.distanceKm>250) {fail();return;}
    $('radar-origin').value=airport.id;
    readChanges();
    status.textContent=t('nearest')+' · '+airport.city+' · '+airport.id;
    render({fit:true});
  },fail,{maximumAge:60000,timeout:8000});
});
applyLanguage();
async function startMap() {
  if (mapLoading) return;
  mapLoading = true;
  const container = $('radar-map');
  const status = $('radar-map-status');
  const retry = $('radar-map-retry');
  const options = {container,status,retry,copy:t,language:()=>lang,describe,select:openDestination};
  try {
    await loadMapAsset('link','./vendor/maplibre/maplibre-gl.css');
    map = await createMapLibreRadar(options);
    container.dataset.renderer = 'maplibre';
  } catch {
    try {
      await loadMapAsset('script','./vendor/leaflet/leaflet.js');
      map = createRadarMap(options);
      if (!map) throw new Error('Leaflet unavailable');
      container.dataset.renderer = 'leaflet';
    } catch {
      state.view = 'list';
      $('radar-error').hidden = false;
      $('radar-error').textContent = t('mapLoadFailed');
      $('radar-views').querySelector('[data-view=map]').disabled = true;
    }
  } finally {
    mapLoading = false;
    const fit = pendingMapFit;
    pendingMapFit = false;
    render({fit});
  }
}

function loadMapAsset(tag,path) {
  return new Promise((resolve,reject)=>{
    const asset = document.createElement(tag);
    const url = new URL(path,import.meta.url).href;
    if (tag==='link') { asset.rel = 'stylesheet'; asset.href = url; }
    else asset.src = url;
    const timer = setTimeout(()=>finish(new Error('Map asset timed out')),6000);
    function finish(error) {
      clearTimeout(timer);
      if (error) { asset.remove(); reject(error); }
      else resolve();
    }
    asset.onload = ()=>finish();
    asset.onerror = ()=>finish(new Error('Map asset unavailable'));
    document.head.append(asset);
  });
}
render({fit:Boolean(state.minFlight||state.maxFlight||state.query||state.mode==='budget')});
loadExternalPlace();
import('./radar-photos.mjs').then(({radarPhotos})=>{
  photos = radarPhotos;
  const selected = rows.find(row=>row.city.id===state.selected);
  const picture = selected && photoFor(selected.city);
  if (picture) $('radar-spot').insertBefore(picture,$('radar-spot').querySelector('.radar-spot-body'));
}).catch(()=>{});
requestRates();
