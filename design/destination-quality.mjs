import {destinationEvidence} from './catalog-index.mjs';
import {estimateTrip} from './travel-budget.mjs';
import {transportByCity} from './transport-data.mjs';

export function destinationIsReviewed(city, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const routes = transportByCity[city]?.routes || [];
  const evidence = destinationEvidence[city];
  const hasEvidence = category => Object.entries(evidence?.[category] || {})
    .some(([start, end]) => start <= today && end >= today);
  return routes.some(route => route.source.checkedOn <= today && (!route.validUntil || route.validUntil >= today)) &&
    hasEvidence('dining') && hasEvidence('activities') &&
    [0, 1].some(offset => {
      const travelMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
      return [8, 14].some(days => estimateTrip({
        city, days, today, origin:'FRA', month:travelMonth.getUTCMonth()+1, year:travelMonth.getUTCFullYear(),
        adults:2, children:[], rooms:1, level:'budget', breakfast:false, own:{}
      })?.total);
    });
}

const labels = {
  de: ['✓ Preise vor Ort geprüft', 'Preisdaten im Aufbau', 'Belegte Preise für Essen, Transport und Aktivitäten'],
  en: ['✓ Local prices checked', 'Price data in progress', 'Sourced prices for food, transport and activities']
};

export function destinationBadge(city, lang, reviewed = destinationIsReviewed(city)) {
  const [yes, no, definition] = labels[lang] || labels.de;
  const badge = document.createElement('span');
  badge.className = 'destination-quality' + (reviewed ? ' is-reviewed' : '');
  badge.textContent = reviewed ? yes : no;
  if (reviewed) badge.title = definition;
  return badge;
}
