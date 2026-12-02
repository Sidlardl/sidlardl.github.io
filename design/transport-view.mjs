import {transportByCity} from './transport-data.mjs';
import {convertPrice,displayCurrencies} from './fx.mjs';

const copy = {
 de: {
  free:'Kostenlos',more:'Weitere Tarife',airport:'Vom Flughafen', city:'Unterwegs', rental:'Mietwagen',
  metro:'Metro',bus:'Bus',taxi:'Taxi',train:'Bahn',tram:'Tram',rentalMode:'Mietwagen',
  person:'pro Person',ride:'pro Fahrt',day:'pro Tag',routeKm:'pro Kilometer',
  currency:'Zweitwährung',network:'Liniennetz öffnen',checked:'Geprüft am',flagfall:'Taxameter-Startpreis', minimum:'Mindestpreis',
  expired:'Preis abgelaufen',empty:'Für dieses Reiseziel fehlen noch belegte Transportpreise.',
  rentalGap:'Für Mietwagen fehlt noch ein belegter Gesamtpreis.',
  referenceDate:'Referenzkurs vom', rateMissing:'Umrechnung derzeit offen',note:'Tarife können sich ändern. Bedingungen und Quelle stehen bei jedem Preis.'
 },
 en: {
  free:'Free',more:'More fares',airport:'From the airport', city:'Getting around', rental:'Car rental',
  metro:'Metro',bus:'Bus',taxi:'Taxi',train:'Train',tram:'Tram',rentalMode:'Car rental',
  person:'per person',ride:'per ride',day:'per day',routeKm:'per kilometre',
  currency:'Comparison currency',network:'Open network map',checked:'Checked on',flagfall:'Taxi meter starting fare', minimum:'Minimum fare',
  expired:'Fare expired',empty:'Verified transport fares are still missing for this destination.',
  rentalGap:'A verified total for car rental is still missing.',
  referenceDate:'Reference rate from', rateMissing:'Conversion unavailable',note:'Fares may change. Each entry includes its conditions and source.'
 }
};
const groups = ['airport','city','rental'];
const node = (tag,text,className) => {
 const item=document.createElement(tag);
 if(text!==undefined)item.textContent=text;
 if(className)item.className=className;
 return item;
};
function link(label,url){
 try{
  const address=new URL(url);
  if(address.protocol==='https:'&&!address.username&&!address.password)
   return Object.assign(node('a',label),{href:address.href,target:'_blank',rel:'noopener noreferrer'});
 }catch{}
 return node('span',label);
}
function showRange(from,to,code,format){
 return (from===to ? format(from) : format(from)+'–'+format(to))+' '+code;
}
function fare(item,{copy:text,L,currency,base,rates,today}){
 const row=node('details',undefined,'transport-fare');
 row.dataset.transportId=item.id;
 const summary=node('summary');
 const description=node('span',undefined,'transport-label');
 const mode=text[item.mode==='rental'?'rentalMode':item.mode]||item.mode;
 const basis=text[item.price.basis];
 const variant=['flagfall','minimum'].includes(item.price.kind)?text[item.price.kind]:null;
 const unit=[mode,variant,basis].filter(Boolean).join(' · ');
 description.append(node('strong',item.title[L.language]),node('small',unit));
 const prices=node('span',undefined,'transport-values');
 const expired=item.validUntil&&today>item.validUntil;
 const {min,max}=item.price;
 if(expired)prices.append(node('strong',text.expired));
 else if(min===0&&max===0)prices.append(node('strong',text.free));
 else {
  const local=showRange(min,max,base,L.number);
  const first=currency===base?null:convertPrice(min,base,currency,rates);
  const last=currency===base?null:convertPrice(max,base,currency,rates);
  if(first&&last)prices.append(node('strong','≈ '+showRange(first.amount,last.amount,currency,n=>L.number(n,true))),
   node('small',local));
  else {
   prices.append(node('strong',local));
   if(currency!==base)prices.append(node('small',text.rateMissing));
  }
 }
 summary.append(description,prices);
 const details=node('div',undefined,'transport-detail');
 details.append(node('p',item.details[L.language]),link(item.source.title,item.source.url),
  node('small',text.checked+' '+L.date(item.source.checkedOn)));
 row.append(summary,details);
 return row;
}

const baseRate=(base,currency,rates)=>base===currency?null:convertPrice(1,base,currency,rates);

export function renderTransport(panel,{city,L,currency,rates,setCurrency}){
 const text=copy[L.language];
 const data=transportByCity[city.id];
 const opened=new Set([...panel.querySelectorAll('details[open]')].map(row=>row.dataset.transportId));
 const focused=document.activeElement;
 const focusId=panel.contains(focused)?focused.closest('[data-transport-id]')?.dataset.transportId:null;
 const focusCurrency=focused?.id==='transport-currency';
 const filtersOpen=panel.querySelector('.transport-filters')?.open??false;
 if(!data||!data.routes.length){
  panel.replaceChildren(node('p',text.empty,'empty'));
  return;
 }
 if(!document.getElementById('transport-styles')){
  const style=Object.assign(node('link'),{id:'transport-styles',rel:'stylesheet',href:new URL('./transport.css',import.meta.url).href});
  document.head.append(style);
 }
 const today=new Date().toISOString().slice(0,10);
 const toolbar=node('div',undefined,'transport-toolbar');
 if(data.network)toolbar.append(link(text.network,data.network.url));
 const label=node('label',text.currency);
 const selector=Object.assign(node('select'),{id:'transport-currency'});
 selector.replaceChildren(...displayCurrencies.map(([code])=>Object.assign(node('option',code),{value:code})));
 selector.value=currency;
 selector.addEventListener('change',()=>setCurrency(selector.value));
 label.append(selector);
 const filters=node('details',undefined,'transport-filters');
 filters.open=filtersOpen;
 filters.append(node('summary',L.t('catalogFilters')),label);
 toolbar.append(filters);
 const sections=groups.flatMap(group=>{
  const routes=data.routes.filter(item=>item.group===group);
  if(!routes.length&&group!=='rental')return [];
  const section=node('section',undefined,'transport-group');
  section.append(node('h2',text[group]));
  if(!routes.length)section.append(node('p',text.rentalGap,'muted'));
  const fareOrder = ['taxi','bus','metro','train','tram'];
  const ordered = [...new Set(fareOrder.map(mode=>routes.find(item=>item.mode===mode)).filter(Boolean))];
  ordered.push(...routes.filter(item=>!ordered.includes(item)));
  const rendered = ordered.map(item=>{
   const row=fare(item,{copy:text,L,currency,base:data.currency,rates,today});
   row.open=opened.has(item.id);
   return row;
  });
  section.append(...rendered.slice(0,4));
  if(rendered.length>4){
   const more=node('details',undefined,'offer-rest');
   more.dataset.transportGroup=group;
   more.open=panel.querySelector('[data-transport-group="'+group+'"]')?.open??false;
   more.append(node('summary',text.more+' ('+(rendered.length-4)+')'),...rendered.slice(4));
   section.append(more);
  }
  return [section];
 });
 const rate=baseRate(data.currency,currency,rates);
 const notes=rate?text.note+' '+text.referenceDate+' '+L.date(rate.date)+'.':text.note;
 panel.replaceChildren(toolbar,...sections,node('p',notes,'data-note'));
 if(focusCurrency)selector.focus({preventScroll:true});
 else if(focusId)[...panel.querySelectorAll('details')].find(row=>row.dataset.transportId===focusId)
  ?.querySelector(focused.tagName==='A'?'a':'summary')?.focus({preventScroll:true});
}
