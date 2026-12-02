import { currentFact, evaluateDestination } from './finder-model.mjs';

const basketQuantities = new Map([['espresso', 1], ['lunch', 1], ['ride', 2]]);
const modes = new Set(['flight', 'weather', 'budget']);
export const defaultSort = Object.freeze({flight:'flight',weather:'flight',budget:'budget'});
export const radarSorts = Object.freeze(['coverage','flight','climate','budget','name']);

export function sortRadarRows(rows,sort,metric,departureCity,compareNames) {
  const score = {
    coverage:row=>-Number(Boolean(row.flight))-Number(Boolean(row.trip?.total)),
    flight:row=>row.flight?.min ?? Infinity,
    climate:row=>-(row[metric]?.value ?? -Infinity),
    budget:row=>row.trip?.total?.[0] ?? Infinity,
    name:()=>0
  }[sort];
  const departure = row=>Number(row.city.name===departureCity);
  return rows.sort((a,b)=>departure(a)-departure(b) || score(a)-score(b) || compareNames(a,b));
}
const temperatures = new Set(['any', 'cool', 'warm', 'hot']);
const lastDay = /^\d{4}-\d{2}-\d{2}$/;
const validDay = day => typeof day === 'string' && lastDay.test(day) &&
  Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;

function httpsSource(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}

export function readTravelBasket(basket, today) {
  if (basket?.currency !== 'EUR' || !validDay(today) || basket.items?.length !== basketQuantities.size) return null;
  if (!Array.isArray(basket.items)) return null;
  const items = new Map(basket.items.map(item => [item?.id, item]));
  const valid = [...basketQuantities].every(([id, quantity]) => {
    const item = items.get(id);
    if (item?.quantity !== quantity || !Number.isSafeInteger(item.amountMinor) || item.amountMinor <= 0 ||
        !validDay(item.checkedOn) || item.checkedOn > today || !httpsSource(item.sourceUrl) || !item.sourceTitle) return false;
    const age = (Date.parse(today) - Date.parse(item.checkedOn)) / 86400000;
    return age <= 30 && (!item.validUntil || validDay(item.validUntil) && item.validUntil >= today);
  });
  if (!valid) return null;
  const ordered = [...basketQuantities.keys()].map(id => items.get(id));
  const totalMinor = ordered.reduce((sum, item) => sum + item.quantity * item.amountMinor, 0);
  return Number.isSafeInteger(totalMinor) ? { currency:basket.currency, items:ordered, totalMinor } : null;
}

const flightTime = value => Number.isInteger(value) && value > 0 && value <= 1200 && value % 30 === 0 ? value : 0;
const normalize = value => String(value).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function plannedRadarMonth(now, selected) {
  const current = now.getMonth()+1;
  const month = selected ?? current%12+1;
  return {month,year:now.getFullYear()+(month<current ? 1 : 0)};
}

export function searchRadarAirports(airports, query) {
  const term = normalize(query);
  return term ? airports.filter(airport=>normalize([airport.city,airport.id,...(airport.aliases || [])].join(' ')).includes(term)) : [];
}

export function readRadarState(params, { airports, cities, month, currencies = ['EUR'], defaultView = 'map' }) {
  const requestedMonth = Number(params.get('monat'));
  const min = flightTime(Number(params.get('von')));
  const max = flightTime(Number(params.get('bis')));
  const mode = modes.has(params.get('karte')) ? params.get('karte') : 'weather';
  const view = params.get('ansicht');
  return {
    origin:airports.includes(params.get('ab')) ? params.get('ab') : 'FRA',
    month:Number.isInteger(requestedMonth) && requestedMonth >= 1 && requestedMonth <= 12 ? requestedMonth : month,
    minFlight:max && min > max ? 0 : min,
    maxFlight:max,
    mode,
    sort:radarSorts.includes(params.get('sort')) ? params.get('sort') : defaultSort[mode],
    selected:cities.includes(params.get('ort')) ? params.get('ort') : null,
    metric:params.get('meer') === '1' ? 'sea' : 'air',
    view:view==='liste' ? 'list' : view==='karte' ? 'map' : defaultView,
    query:(params.get('q') || '').slice(0, 110),
    temperature:temperatures.has(params.get('temp')) ? params.get('temp') : 'any',
    family:params.get('familie') === '1',
    halal:params.get('halal') === '1',
    currency:currencies.includes(params.get('waehrung')) ? params.get('waehrung') : 'EUR'
  };
}

function climateValue(series, month, today, minimum, maximum) {
  if (!series || series.values?.length !== 12) return null;
  const value = series.values[month - 1];
  if (!Number.isFinite(value) || value < minimum || value > maximum) return null;
  const source = { ...series, status:'approved', reviewAfter:series.reviewAfter || '9999-12-31' };
  return currentFact(source,today) && httpsSource(source.sourceUrl) ? {value, source} : null;
}

export function makeRadarRows({cities, facts, climate, baskets, state, today, label = city => city.name}) {
  const result = { rows:[], gaps:[] };
  const query = normalize(state.query || '');
  const { temperature } = state;
  const filters = { ...state,
    minTemp:temperature === 'warm' ? 20 : temperature === 'hot' ? 28 : null,
    maxTemp:temperature === 'warm' ? 28 : temperature === 'cool' ? 20 : null
  };
  for (const city of cities) {
    if (query && !normalize([city.name, label(city), ...(city.aliases || [])].join(' ')).includes(query)) continue;
    const found = evaluateDestination(city.id, facts, filters, today);
    if (found.status === 'excluded') continue;
    if (found.status === 'unknown') {
      result.gaps.push({city, checks:found.checks.filter(check => check.status === 'unknown')});
      continue;
    }
    const routes = found.facts.filter(fact => fact.kind === 'flight' && fact.direct === true &&
      fact.unit === 'minutes' && Number.isFinite(fact.value) && fact.value > 0 && httpsSource(fact.sourceUrl));
    const times = routes.map(route => route.value);
    const series = climate[city.id]?.series || {};
    result.rows.push({
      city,
      flight:routes.length ? {min:Math.min(...times),max:Math.max(...times),sources:routes} : null,
      air:climateValue(series.mean_daily_max, state.month, today, -60, 65),
      sea:climateValue(series.sea_mean, state.month, today, -3, 45),
      basket:readTravelBasket(baskets[city.id],today)
    });
  }
  return result;
}
