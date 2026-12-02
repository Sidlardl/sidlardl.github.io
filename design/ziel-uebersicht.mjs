import {finderAirports} from './finder-airports.mjs';
import {finderFacts} from './finder-facts.mjs';
import {mergeClimateFacts} from './finder-climate.mjs';
import {climateDestinations} from './klima-data.mjs';
import {makeRadarRows, plannedRadarMonth, readRadarState, readTravelBasket} from './radar-model.mjs';
import {radarBaskets} from './radar-baskets.mjs';
import {estimateTrip, flightPriceBasis, formatTripTotal, readTravelProfile, travelPlanKeys, travelProfileLabel} from './travel-budget.mjs';
import {localeFor} from './i18n.mjs';

const today = new Date().toISOString().slice(0, 10);
const facts = mergeClimateFacts(finderFacts, climateDestinations, today);
const now = new Date();
const airportIds = finderAirports.map(airport => airport.id);

const copy = {
  de: {
    basket:'Beispiel-Reisekorb', basketItems:'Espresso, Pizza und zwei Fahrten', days:'Tage', budget:'Reisebudget', flight:'Direktflug', climate:'Klima', open:'Daten offen',
    air:'Luft', sea:'Wasser', privateProfile:'Reiseprofil nur im ursprünglichen Tab verfügbar. Im Reiseplaner erneut wählen.',
    espresso:'Espresso', lunch:'Pizza Margherita', ride:'Nahverkehrsfahrten', comparable:'Vergleichsbasis für Deutschland',
    noComparison:'Für den Vergleich mit Berlin fehlen passende Reisekorbpreise.',
    cheaper:'günstiger', dearer:'teurer', equal:'kostet ähnlich viel wie',
    typical:'Belegte Preisbeispiele für denselben Reisekorb pro Person.',
    basketRead:'Abgelesen am ', basketReadRange:'Abgelesen vom ', basketReadUntil:' bis ',
    basketPriceNote:'Das ist keine Preisgarantie.',
    fullClimate:'Klimatabelle mit Quellen', detailBudget:'Budget im Reiseplaner anpassen',
    estimated:'Unverbindliche Budgetschätzung', unavailable:'Keine Schätzung',
    partLabels:{flight:'Hin- und Rückflug', hotel:'Unterkunft', meals:'Verpflegung'},
    budgetNote:'Gepäck, Ortstaxe, Transfers und Verfügbarkeit beim Anbieter prüfen.',
    budgetGap:'Für diesen Zeitraum liegen noch keine vollständigen Schätzdaten vor.',
    tempNote:'Langjährige Monatsmittel. Luft: mittlere Tageshöchsttemperatur.'
  },
  en: {
    basket:'Sample price basket', basketItems:'Espresso, pizza and two rides', days:'days', budget:'Trip budget', flight:'Direct flight', climate:'Climate', open:'Data unavailable',
    air:'Air', sea:'Sea', privateProfile:'Travel profile available in the original tab only. Set it again in the trip planner.',
    espresso:'espresso', lunch:'Margherita pizza', ride:'local transport rides', comparable:'Comparison baseline for Germany',
    noComparison:'Comparable prices for the basket and Berlin are unavailable.',
    cheaper:'cheaper', dearer:'more expensive', equal:'costs about the same as',
    typical:'Sourced examples for the same basket per person.',
    basketRead:'Checked on ', basketReadRange:'Checked from ', basketReadUntil:' to ',
    basketPriceNote:'Prices are subject to change.',
    fullClimate:'Climate table and sources', detailBudget:'Adjust budget in the trip planner',
    estimated:'Non-binding budget estimate', unavailable:'No estimate',
    partLabels:{flight:'Return flight', hotel:'Accommodation', meals:'Food'},
    budgetNote:'Check luggage, local tax, transfers and availability with the provider.',
    budgetGap:'Complete estimates are unavailable for this period.',
    tempNote:'Long-term monthly averages. Air: mean daily maximum.'
  }
};

function tripLink(city, params, link, mode) {
  const query = new URLSearchParams({ort:city.id});
  for (const key of travelPlanKeys) if (params.has(key)) query.set(key, params.get(key));
  if (mode) query.set('karte', mode);
  return link('reiseradar.html?' + query);
}

export function renderCityOverview(city, params, L, el) {
  const locale = localeFor(L.language);
  const c = copy[L.language];
  const state = readRadarState(params, {airports:airportIds, cities:[city.id], month:plannedRadarMonth(now).month,
    currencies:['EUR','USD','GBP','CHF']});
  const clean = {...state, query:'', minFlight:0, maxFlight:0, temperature:'any', family:false, halal:false};
  const rows = makeRadarRows({cities:[city], facts, climate:climateDestinations, baskets:radarBaskets, state:clean, today}).rows;
  const {flight, air, sea, basket} = rows[0] || {};
  const baseline = readTravelBasket(radarBaskets.berlin, today);
  let tabStorage;
  try { tabStorage = sessionStorage; } catch {}
  const group = readTravelProfile(params,tabStorage);
  const trip = group.unavailable ? null : estimateTrip({city:city.id,origin:state.origin,month:state.month,
    year:plannedRadarMonth(now,state.month).year,...group,today,own:{}});
  const month = new Intl.DateTimeFormat(locale,{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2024,state.month-1,1)));
  const money = amount => new Intl.NumberFormat(locale,{style:'currency',currency:'EUR'}).format(amount/100);
  const duration = minutes => [Math.floor(minutes/60)?Math.floor(minutes/60)+' h':'', minutes%60?minutes%60+' min':''].filter(Boolean).join(' ');
  const temperature = value => value ? new Intl.NumberFormat(locale,{maximumFractionDigits:0}).format(value.value)+' °C' : c.open;
  const budget = trip?.total ? formatTripTotal(trip.total,locale) : c.unavailable;
  const profile = group.unavailable ? c.privateProfile : travelProfileLabel(group,L.language);
  const metrics = document.getElementById('stadt-kennzahlen');
  const tile = (label, value, href, note, jump) => el('a',{href,'data-city-jump':jump},
    el('span',{},label),el('strong',{},value),note?el('small',{},note):null);
  metrics.replaceChildren(
    tile(c.climate,temperature(air),'#ziel-klima',month,'climate'),
    tile(c.flight,flight?(flight.min===flight.max?duration(flight.min):duration(flight.min)+'–'+duration(flight.max)):c.open,
      tripLink(city,params,L.link,'flight'),state.origin),
    tile(c.budget,budget,'#ziel-budget',trip?.total?group.days+' '+c.days+' · '+month:month,'budget')
  );
  metrics.removeAttribute('aria-busy');

  const change = baseline&&basket?(basket.totalMinor/baseline.totalMinor-1)*100:null;
  const percent = change===null?null:Math.abs(change)<5?0:Math.round(change);
  const text = L.language==='de'
    ? (percent===0 ? 'Reisekorb ähnlich teuer wie in Berlin' :
      Math.abs(percent)+' % '+(percent<0?c.cheaper:c.dearer)+' als in Berlin')
    : (percent===0 ? 'Sample basket costs about the same as in Berlin' :
      Math.abs(percent)+'% '+(percent<0?c.cheaper:c.dearer)+' than in Berlin');
  const label = city.id==='berlin'&&baseline ? c.comparable : percent===null ? c.noComparison : text;
  const indicator = city.id!=='berlin'&&percent ? el('span',{'aria-hidden':'true'},percent<0?'↓ ':'↑ ') : null;

  const basketDetails = document.getElementById('stadt-reisekorb');
  const palma = city.id === 'palma';
  if (palma) document.getElementById('stadt-ueberblick').prepend(basketDetails);
  basketDetails.hidden = !basket;
  basketDetails.replaceChildren(el('summary',{},c.basket,
    basket?el('strong',{class:'stadt-korb-betrag'},money(basket.totalMinor)):null,
    palma&&basket?el('small',{class:'stadt-korb-inhalt'},c.basketItems):null),
    basket?el('p',{},c.typical):null,
    basket?el('p',{class:'stadt-vergleich'+(baseline?' stadt-vergleich-badge':'')},indicator,label):null,
    basket?el('ul',{class:'stadt-korb-liste'},...basket.items.map(item=>
      el('li',{class:'stadt-korb-position'},
        el('span',{},item.quantity+' × '+c[item.id]),
        el('strong',{class:'stadt-korb-betrag'},money(item.amountMinor*item.quantity)),
        palma && item.id !== 'espresso' ? el('small',{class:'stadt-korb-bedingung'},L.language==='en'?item.noteEn:item.noteDe) : null,
        el('a',{class:'stadt-korb-quelle',href:item.sourceUrl,target:'_blank',rel:'noopener noreferrer',
          title:c.basketRead+L.date(item.checkedOn)},item.sourceTitle)))):null);
  if (city.id!=='berlin' && basket && baseline) {
    basketDetails.append(el('a',{href:L.link('leicht.html?ort=berlin#stadt-reisekorb')},'Berlin · '+money(baseline.totalMinor)));
  }
  if (basket) {
    const dates = basket.items.map(item=>item.checkedOn).sort();
    const first = dates[0], last = dates.at(-1);
    const notice = first===last ? c.basketRead+L.date(first) :
      c.basketReadRange+L.date(first)+c.basketReadUntil+L.date(last);
    basketDetails.append(el('p',{class:'stadt-korb-stand'},notice+'. '+c.basketPriceNote));
  }

  const climateLink = new URLSearchParams({ort:city.id,monat:String(state.month)});
  document.getElementById('klima-inhalt').replaceChildren(
    el('p',{},month+' · '+c.air+' '+temperature(air)+' · '+c.sea+' '+temperature(sea)),
    el('p',{},c.tempNote),el('a',{href:L.link('klima.html?'+climateLink)},c.fullClimate)
  );
  const parts = trip?.total ? Object.entries(trip.parts).filter(([,part])=>part && part.kind!=='none') : [];
  document.getElementById('budget-inhalt').replaceChildren(
    el('p',{},profile+' · '+month+' · '+state.origin),
    el('p',{},trip?.total?c.estimated+' · '+budget:c.budgetGap),
    parts.length ? el('ul',{},...parts.map(([key,part])=>el('li',{},c.partLabels[key]+' · '+
      formatTripTotal([part.range[0],part.kind==='from'?null:part.range[1]],locale),
      key==='flight'?' · '+flightPriceBasis(part,locale):null,
      part.source?el('span',{},' · ',el('a',{href:part.source.url,target:'_blank',rel:'noopener noreferrer'},part.source.title),
        ' · '+L.t('checked',{date:L.date(part.source.checkedOn)})):null))) : null,
    trip?.total?el('p',{},c.budgetNote):null,el('a',{href:tripLink(city,params,L.link,'budget')},c.detailBudget)
  );
}
