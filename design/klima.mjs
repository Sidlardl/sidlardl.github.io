import {climateDestinations} from './klima-data.mjs';
import {formatDate, languageLink, localeFor, resolveLanguage} from './i18n.mjs';

const copy = {
  de: {
    title:'Klima & Reisezeit', skip:'Zum Inhalt', loading:'Klimadaten werden geladen …',
    destination:'Reiseziel', search:'Stadt oder Land suchen', noDestinations:'Kein passendes Reiseziel', photo:'Foto', tableTitle:'Klima nach Monat',
    description:'Langjährige Mittelwerte für die Reiseplanung.', month:'Monat', air:'Luft', high:'Ø Maximum',
    water:'Meer', rain:'Regentage', sources:'Quellen und Messzeiträume', season:'Beste Reisezeit',
    warning:'Saisonhinweis', language:'Sprache', checked:'Geprüft am', data:'Messreihe',
    nearbyCoast: name => `Meerwerte von der Küste bei ${name}.`,
    edited:'Bild zugeschnitten und komprimiert',
    mild: months => `Für milde Tage mit weniger Niederschlag bieten sich ${months} an.`,
    coolest: months => `Für etwas weniger Hitze bieten sich ${months} an.`,
    warmest: months => `Die wärmsten Monate sind ${months}.`,
    hot: months => `In diesen Monaten erreichen die Tageshöchstwerte im Mittel mindestens 35 °C: ${months}.`,
    wet: months => `Mindestens 15 Tage mit Niederschlag pro Monat sind typisch für ${months}.`
  },
  en: {
    title:'Climate & when to visit', skip:'Skip to content', loading:'Loading climate data …',
    destination:'Destination', search:'Search by city or country', noDestinations:'No matching destinations', photo:'Photo', tableTitle:'Climate by month',
    description:'Long-term averages for planning your trip.', month:'Month', air:'Air', high:'Avg. high',
    water:'Sea', rain:'Rainy days', sources:'Sources and reference periods', season:'Best time to visit',
    warning:'Seasonal note', language:'Language', checked:'Checked on', data:'Data series',
    nearbyCoast: name => `Sea temperatures from the coast near ${name}.`,
    edited:'Image cropped and compressed',
    mild: months => `For mild weather with fewer wet days, consider ${months}.`,
    coolest: months => `For slightly less heat, consider ${months}.`,
    warmest: months => `The warmest months are ${months}.`,
    hot: months => `Average daily highs reach at least 35 °C in ${months}.`,
    wet: months => `At least 15 days with precipitation per month are typical in ${months}.`
  }
};

const languageKey = 'localwink-language-v1';
const metrics = ['mean_daily_max','sea_mean','rain_days'];
const cityNamesEn = {lisbon:'Lisbon',rome:'Rome',venice:'Venice',athens:'Athens',
  heraklion:'Heraklion · Crete',copenhagen:'Copenhagen',vienna:'Vienna',prague:'Prague',
  krakow:'Kraków',zurich:'Zurich',tokyo:'Tokyo',cairo:'Cairo','kuwait-city':'Kuwait City'};
const $ = id => document.getElementById(id);
const picker = $('climate-destination');
const popup = $('climate-popup');
const options = $('climate-options');
const languagePicker = $('language');
const grid = document.querySelector('.climate-grid');
const linkHome = document.querySelector('a.brand');

let savedLanguage;
try { savedLanguage = localStorage.getItem(languageKey); } catch {}
let language = resolveLanguage({search:location.search,saved:savedLanguage});
const params = new URLSearchParams(location.search);
let selected = params.get('ort');
const highlightMonth = Number(params.get('monat'));
if (!Object.hasOwn(climateDestinations,selected)) selected = 'barcelona';

function node(tag,value) {
  const element = document.createElement(tag);
  element.textContent = value;
  return element;
}
function sourceLink(title,href) {
  return Object.assign(node('a',title),{href});
}

const normalize = value => value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replaceAll('ß','ss');
let destinations = [], visible = [], active = -1;

function fillPicker(locale,text) {
  const regions = new Intl.DisplayNames([locale],{type:'region'});
  const german = new Intl.DisplayNames(['de'],{type:'region'});
  const english = new Intl.DisplayNames(['en'],{type:'region'});
  destinations = Object.entries(climateDestinations).map(([id,city]) => {
    const name = (language==='en' && cityNamesEn[id]) || city.name;
    const label = name+' · '+regions.of(city.countryCode);
    const keys = [id.replaceAll('-',' '),city.name,cityNamesEn[id],
      german.of(city.countryCode),english.of(city.countryCode)].filter(Boolean);
    return {id,label,search:normalize(keys.join(' '))};
  }).sort((a,b)=>a.label.localeCompare(b.label,locale));
  picker.placeholder = text.search;
  closePicker();
}
function closePicker() {
  popup.hidden = true;
  picker.setAttribute('aria-expanded','false');
  picker.removeAttribute('aria-activedescendant');
  picker.value = destinations.find(item=>item.id===selected).label;
}
function showOptions(query) {
  active = -1;
  picker.removeAttribute('aria-activedescendant');
  const terms = normalize(query.trim()).split(/\s+/).filter(Boolean);
  visible = destinations.filter(item=>terms.every(term=>item.search.includes(term)));
  options.replaceChildren(...visible.map(item => {
    const option = node('li',item.label);
    option.id = 'climate-option-'+item.id;
    option.dataset.city = item.id;
    option.setAttribute('role','option');
    option.setAttribute('aria-selected',String(item.id===selected));
    return option;
  }));
  $('climate-empty').hidden = visible.length>0;
  popup.hidden = false;
  picker.setAttribute('aria-expanded','true');
  popup.scrollTop = 0;
}
function openPicker() {
  if (!popup.hidden) return;
  picker.select();
  showOptions('');
}
function chooseDestination(id) {
  if (!Object.hasOwn(climateDestinations,id)) return;
  selected = id;
  updateUrl('ort',selected);
  closePicker();
  renderDestination();
}
function moveActive(step) {
  openPicker();
  if (!visible.length) return;
  if (active>=0) options.children[active].removeAttribute('data-active');
  active = active<0 ? (step>0 ? 0 : visible.length-1) :
    Math.max(0,Math.min(visible.length-1,active+step));
  const option = options.children[active];
  option.dataset.active = 'true';
  picker.setAttribute('aria-activedescendant',option.id);
  option.scrollIntoView({block:'nearest'});
}

const temperatureScales = {
  mean_daily_max:{min:-10,max:45,style:'air'},
  sea_mean:{min:0,max:36,style:'water'}
};

function temperatureBar(value,{min,max,style}) {
  const track = document.createElement('span');
  track.className = 'climate-track climate-track-'+style;
  track.setAttribute('aria-hidden','true');
  const marker = document.createElement('span');
  marker.style.left = Math.max(0,Math.min(100,100*(value-min)/(max-min)))+'%';
  track.append(marker);
  return track;
}

function rainMeter(cell,value) {
  const reading=document.createElement('span');
  reading.className='climate-rain-reading';
  const meter=document.createElement('span');
  meter.className='climate-rain-meter';
  meter.setAttribute('aria-hidden','true');
  const fill=document.createElement('span');
  fill.style.height=Math.max(0,Math.min(100,value/30*100))+'%';
  meter.append(fill);
  reading.append(document.createTextNode(cell.textContent),meter);
  cell.replaceChildren(reading);
}

function renderTable(city,text,locale) {
  const months = new Intl.DateTimeFormat(locale,{month:'long',timeZone:'UTC'});
  const numbers = new Intl.NumberFormat(locale,{minimumFractionDigits:1,maximumFractionDigits:1});
  const temperatures = new Intl.NumberFormat(locale,{maximumFractionDigits:0});
  const threshold = new Intl.NumberFormat(locale).format(city.series.rain_days.thresholdMm);
  $('climate-threshold').textContent = `≥ ${threshold} mm`;
  const hasSea = Boolean(city.series.sea_mean);
  const coastalReference = city.series.sea_mean?.coastalReference;
  $('climate-water-heading').hidden = !hasSea;
  $('climate-description').textContent = coastalReference
    ? `${text.description} ${text.nearbyCoast(coastalReference.name)}`
    : text.description;
  const tableMetrics = hasSea ? metrics : metrics.filter(metric => metric !== 'sea_mean');
  $('climate-months').replaceChildren(...Array.from({length:12},(_,index) => {
    const month = months.format(new Date(Date.UTC(2024,index,1)));
    const label = Object.assign(node('th',month),{scope:'row'});
    const row = document.createElement('tr');
    if (index+1===highlightMonth) row.dataset.travelMonth = 'true';
    row.append(label,...tableMetrics.map(metric => {
      const value = city.series[metric]?.values[index];
      const unit = metric==='rain_days' ? '' : ' °C';
      const valid = Number.isFinite(value);
      const cell = node('td',valid ? (metric==='rain_days'?numbers:temperatures).format(value)+unit : '—');
      const scale = temperatureScales[metric];
      if (valid && scale) cell.append(temperatureBar(value,scale));
      if (valid && metric==='rain_days') rainMeter(cell,value);
      return cell;
    }));
    return row;
  }));

  const headings = [text.air,text.water,text.rain];
  $('climate-source-list').replaceChildren(...metrics.flatMap((metric,index) => {
    const series = city.series[metric];
    if (!series) return [];
    const item = document.createElement('li');
    const note = language==='en' ? series.noteEn : series.note;
    item.append(
      node('strong',headings[index]+' · '+series.period.replace('-','–')),
      node('p',note+(series.stationId ? ' · WMO '+series.stationId : '')),
      sourceLink(series.sourceTitle,series.sourceUrl),
      node('p',text.checked+' '+formatDate(series.checkedOn,language))
    );
    if (series.sourceDataUrl) item.append(sourceLink(text.data,series.sourceDataUrl));
    if (series.coastalReference) {
      const {name,sourceUrl} = series.coastalReference;
      item.append(sourceLink(name,sourceUrl));
    }
    return [item];
  }));
}
function showPhoto(visible) {
  $('climate-photo').hidden = !visible;
  grid.dataset.photo = String(visible);
}
function renderPhoto(photo,text) {
  showPhoto(Boolean(photo));
  if (!photo) return;
  Object.assign($('climate-photo-author'),{
    textContent:photo.title ? photo.title+' · '+photo.author : photo.author,href:photo.sourceUrl
  });
  Object.assign($('climate-photo-license'),{textContent:photo.license,href:photo.licenseUrl});
  $('climate-photo-modified').textContent = photo.modified ? ' · '+text.edited : '';
  $('climate-photo-img').alt = (language==='en' && photo.altEn) || photo.alt;
  $('climate-photo-avif').srcset = photo.avif.map(([url,width])=>`${url} ${width}w`).join(', ');
  $('climate-photo-img').src = photo.webp;
}

function renderGuide(city,text,locale) {
  const month = new Intl.DateTimeFormat(locale,{month:'long',timeZone:'UTC'});
  const list = new Intl.ListFormat(locale);
  const names = indexes => list.format([...indexes].sort((a,b)=>a-b)
    .map(index=>month.format(new Date(Date.UTC(2024,index,1)))));
  const highs = city.series.mean_daily_max.values;
  const rainy = city.series.rain_days.values;
  const byHeat = highs.map((_,index)=>index).sort((a,b)=>highs[a]-highs[b]||rainy[b]-rainy[a]);
  const dry = byHeat.filter(index=>highs[index]>=20&&highs[index]<=29)
    .sort((a,b)=>rainy[a]-rainy[b]||Math.abs(highs[a]-24)-Math.abs(highs[b]-24)).slice(0,3);
  const hot = byHeat.filter(index=>highs[index]>=35);
  const wet = byHeat.filter(index=>rainy[index]>=15);
  const guide = city.guide;
  const seasonAdvice = language==='en' ? guide?.seasonEn : guide?.season;
  const season = seasonAdvice || (dry.length ? text.mild(names(dry)) :
      highs.every(value=>value>29) ? text.coolest(names(byHeat.slice(0,3))) : text.warmest(names(byHeat.slice(-3))));
  const regionalWarning = language==='en' ? guide?.warningEn : guide?.warning;
  const warning = regionalWarning || (hot.length ? text.hot(names(hot)) : wet.length ? text.wet(names(wet)) : '');
  $('climate-season').textContent = season;
  $('climate-warning').textContent = warning || '';
  $('climate-warning-section').hidden = !warning;
  const source = $('climate-guide-source');
  source.hidden = !guide?.sourceUrl;
  if (guide?.sourceUrl) Object.assign(source,{href:guide.sourceUrl,textContent:guide.sourceTitle});
}

function renderDestination() {
  const city = climateDestinations[selected];
  const text = copy[language];
  const locale = localeFor(language);
  renderTable(city,text,locale);
  renderPhoto(city.photo,text);
  renderGuide(city,text,locale);
}

function renderLanguage() {
  const text = copy[language];
  document.documentElement.lang = language;
  document.title = 'LocalWink · '+text.title;
  languagePicker.value = language;
  linkHome.href = languageLink('leicht.html',language,location.href);
  for (const element of document.querySelectorAll('[data-copy]')) {
    element.textContent = text[element.dataset.copy];
  }
  fillPicker(localeFor(language),text);
  renderDestination();
  $('climate-content').hidden = false;
  $('climate-status').hidden = true;
}

function updateUrl(key,value) {
  const url = new URL(location.href);
  url.searchParams.set(key,value);
  history.replaceState(null,'',url);
}

picker.addEventListener('focus',openPicker);
picker.addEventListener('click',openPicker);
picker.addEventListener('blur',closePicker);
picker.addEventListener('input',()=>showOptions(picker.value));
picker.addEventListener('keydown',event=>{
  if (event.isComposing) return;
  if (event.key==='ArrowDown' || event.key==='ArrowUp') {
    event.preventDefault();
    moveActive(event.key==='ArrowDown' ? 1 : -1);
  } else if (!popup.hidden && event.key==='Escape') {
    event.preventDefault();
    closePicker();
  } else if (!popup.hidden && event.key==='Enter' && visible.length) {
    event.preventDefault();
    chooseDestination(visible[active<0 ? 0 : active].id);
  }
});
options.addEventListener('mousedown',event=>event.preventDefault());
options.addEventListener('click',event=>{
  const option = event.target.closest('[data-city]');
  if (!option) return;
  chooseDestination(option.dataset.city);
  if (matchMedia('(pointer: coarse)').matches) picker.blur();
});
$('climate-photo-img').addEventListener('error',()=>showPhoto(false));
languagePicker.addEventListener('change',() => {
  language = languagePicker.value;
  try { localStorage.setItem(languageKey,language); } catch {}
  updateUrl('lang',language);
  renderLanguage();
});
renderLanguage();
