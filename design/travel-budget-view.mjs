import { estimateTrip, flightPriceBasis, formatTripRange, formatTripTotal, parseBudgetAmount, travelProfileLabel } from './travel-budget.mjs';

const copy = {
  de:{
    profile:'Reiseprofil', edit:'Ändern', prices:'Teilpreise & Quellen', destination:'Reiseziel', days:'Reisetage', adults:'Erwachsene', children:'Kinder',
    options:'Zimmer, Verpflegung & Ferien',
    age:'Alter bei Reiseantritt', rooms:'Zimmer', level:'Hotelniveau', budget:'Budget', mid:'Mittel', comfort:'Komfort',
    period:'Reisezeit', anyPeriod:'Noch offen', holidays:'In den Schulferien', off:'Außerhalb der Schulferien',
    seasonalGap:'Für diese Reisezeit fehlen passende Flug- oder Hotelpreise. Eigene Angebote kannst du eintragen.',
    breakfast:'Frühstück im Hotelpreis enthalten', flight:'Hin- und Rückflug', hotel:'Unterkunft', meals:'Verpflegung',
    ownPrices:'Eigene Preise eintragen (EUR)', ownFlight:'Flug für alle inkl. Gepäck',
    ownHotel:'Alle Zimmer pro Nacht', ownMeals:'Essen für alle pro Tag', from:'ab', own:'Eigene Angabe',
    none:'Keine Übernachtung', menu:'Beispielmenüs ohne Getränke · eine Standardportion je Person',
    unknown:'Preis offen', incomplete:'Für diesen Zeitraum liegen noch keine vollständigen Schätzdaten vor.', missingAges:'Trage das Alter aller Kinder ein.',
    profileUnavailable:'Dieses Profil war in einem anderen Browser-Tab gespeichert. Wähle deine Reisegruppe erneut.',
    confirmRoom:'Für diese Belegung kannst du den Preis eines passenden Zimmers eintragen.', daysInvalid:'Wähle 1 bis 90 Reisetage.',
    nights:'Nächte', checked:'Preisstand', exchange:'Referenzkurs', toAirport:'Zielflughafen', includedBreakfast:'Frühstück enthalten', includedMeals:'All-inclusive während des Hotelaufenthalts', flightExample:'Preisbeispiel für {days} Tage, außerhalb der Summe', hotelExample:'Preisbeispiel pro Nacht, außerhalb der Summe', chargesExtra:'Steuern und Service laut Karte zusätzlich',
    caveat:'Ab-Preise für Flug und Hotel. Gepäck, Ortstaxe und tatsächliche Verfügbarkeit prüfen. Transfers sind nicht eingerechnet.'
  },
  en:{
    profile:'Trip profile', edit:'Edit', prices:'Cost breakdown & sources', destination:'Destination', days:'Trip days', adults:'Adults', children:'Children',
    options:'Rooms, meals & school holidays',
    age:'Age when travelling', rooms:'Rooms', level:'Hotel tier', budget:'Budget', mid:'Mid-range', comfort:'Comfort',
    period:'Travel period', anyPeriod:'Flexible', holidays:'During school holidays', off:'Outside school holidays',
    seasonalGap:'Matching flight or hotel prices are unavailable for this period. You can enter your own quotes.',
    breakfast:'Breakfast included in hotel price', flight:'Round-trip flight', hotel:'Accommodation', meals:'Food',
    ownPrices:'Enter your own prices (EUR)', ownFlight:'Flights for everyone including baggage',
    ownHotel:'All rooms per night', ownMeals:'Food per day for everyone', from:'from', own:'Your price',
    none:'No overnight stay', menu:'Sample menus excluding drinks · one regular portion per person',
    unknown:'Price unavailable', incomplete:'Complete estimates are unavailable for this period.', missingAges:'Enter each child’s age.',
    profileUnavailable:'This profile was saved in another browser tab. Set up your travel group again.',
    confirmRoom:'You can enter the confirmed price for a room that fits your group.', daysInvalid:'Choose 1 to 90 trip days.',
    nights:'nights', checked:'Price checked', exchange:'Reference rate', toAirport:'Arrival airport', includedBreakfast:'Breakfast included', includedMeals:'All-inclusive during the hotel stay', flightExample:'Example for {days} days, excluded from total', hotelExample:'Example per night, excluded from total', chargesExtra:'Menu lists additional tax and service',
    caveat:'Flight and hotel starting prices. Check baggage, local tax and actual availability. Transfers are excluded.'
  }
};

const draftKey = 'localwink-budget-drafts-v1';
const maxDrafts = 24;

export function createTravelBudget(panel, cities, onChange, initial, tabStorage) {
  const $ = name => panel.querySelector('[name="'+name+'"]');
  const number = name => $(name).valueAsNumber;
  for (const key of ['days','adults','rooms','level','period']) $(key).value = initial[key];
  $('children').value = initial.children.length;
  $('breakfast').checked = initial.breakfast;
  const ages = panel.querySelector('.travel-budget-ages');
  const summaryProfile = panel.querySelector('.travel-budget-summary-profile');
  const breakdown = panel.querySelector('.travel-budget-breakdown');
  const note = panel.querySelector('.travel-budget-note');
  const contextLine = panel.querySelector('.travel-budget-context');
  const parts = ['flight','hotel','meals'];
  const ownByPlan = new Map();
  function loadOwnPrices() {
    try {
      const saved = JSON.parse(tabStorage.getItem(draftKey) ?? '[]').slice(-maxDrafts);
      const drafts = new Map(saved);
      ownByPlan.clear();
      for (const [key,value] of drafts) ownByPlan.set(key,value);
    } catch {}
  }
  loadOwnPrices();
  let context, lastLang, selected, plan, priceScope;
  let profileUnavailable = Boolean(initial.unavailable);
  const priceKey = (city,trip=plan) => {
    const {today,...scope} = trip;
    return JSON.stringify([city,scope]);
  };

  function rememberOwnPrices() {
    const entered = Object.fromEntries(parts.map(key=>[key,$(key).value]));
    const existing = ownByPlan.get(priceScope);
    const active = Object.values(entered).some(Boolean);
    if (active ? parts.every(key=>existing?.[key]===entered[key]) : !existing) return;
    ownByPlan.delete(priceScope);
    if (active) ownByPlan.set(priceScope,entered);
    if (ownByPlan.size>maxDrafts) ownByPlan.delete(ownByPlan.keys().next().value);
    try {
      if (ownByPlan.size) tabStorage.setItem(draftKey,JSON.stringify([...ownByPlan]));
      else tabStorage.removeItem(draftKey);
    } catch {}
  }

  function estimateFor(city, trip=plan) {
    if (!trip || trip.unavailable) return null;
    const values = ownByPlan.get(priceKey(city,trip)) || {};
    const own = Object.fromEntries(parts.map(key=>[key,parseBudgetAmount(values[key])]));
    return estimateTrip({...trip,city,own});
  }

  function updateAges() {
    const count = Number($('children').value);
    if (count===ages.children.length) return;
    const previous = Array.from(ages.querySelectorAll('input'),el=>el.value);
    ages.replaceChildren();
    for (let i=0;i<count;i++) {
      const label = document.createElement('label');
      label.className = 'radar-field';
      const caption = document.createElement('span');
      caption.textContent = (i+1)+' · '+copy[context.lang].age;
      const age = document.createElement('input');
      age.type = 'number'; age.min = '0'; age.max = '17'; age.step = '1';
      age.inputMode = 'numeric'; age.required = true; age.value = previous[i] ?? '';
      label.append(caption,age);
      ages.append(label);
    }
  }

  function updateLabels() {
    const {lang,cityName,locale} = context;
    const labels = copy[lang];
    for (const el of panel.querySelectorAll('[data-budget-copy]')) el.textContent = labels[el.dataset.budgetCopy];
    const current = $('city').value || 'palma';
    const ordered = [...cities].sort((a,b)=>cityName(a).localeCompare(cityName(b),locale));
    $('city').replaceChildren(...ordered.map(city=>new Option(cityName(city),city.id)));
    $('city').value = current;
    [...ages.children].forEach((label,i)=>{label.firstElementChild.textContent = (i+1)+' · '+labels.age;});
  }

  function render() {
    if (!context || panel.hidden) return;
    const {month,year,origin,lang,locale} = context;
    const labels = copy[lang];
    const city = $('city').value;
    const {children,period} = plan;
    const nextScope = priceKey(city);
    if (priceScope!==nextScope) {
      const saved = ownByPlan.get(nextScope);
      for (const key of parts) $(key).value = saved?.[key] || '';
      priceScope = nextScope;
    }
    rememberOwnPrices();
    const result = estimateFor(city);
    const monthName = new Intl.DateTimeFormat(locale,{month:'long',year:'numeric',timeZone:'UTC'});
    const dateFormat = new Intl.DateTimeFormat(locale,{dateStyle:'short',timeZone:'UTC'});
    const rangeText = range=>formatTripRange(range,locale);
    const sourcedStartingPrice = result && Object.values(result.parts).some(part=>part?.kind==='from');
    contextLine.textContent = origin+' · '+monthName.format(new Date(Date.UTC(year,month-1,1)))+
      (result ? ' · '+result.nights+' '+labels.nights : '');
    const name = $('city').selectedOptions[0]?.textContent;
    const profile = profileUnavailable ? '' : travelProfileLabel(plan,lang);
    const amount = result?.total ? formatTripTotal(result.total,locale) : labels.incomplete;
    summaryProfile.textContent = profile || labels.profile;
    if (name) contextLine.prepend(name+' · ');
    panel.querySelector('.travel-budget-total').textContent = amount;
    breakdown.replaceChildren();
    breakdown.closest('details').hidden = !result?.total;
    note.textContent = profileUnavailable ? labels.profileUnavailable :
      !result && children.some(age=>!Number.isInteger(age) || age<0 || age>17) ? labels.missingAges :
      !result ? labels.daysInvalid :
      period!=='any' && (!result.parts.flight || !result.parts.hotel) ? labels.seasonalGap :
      result.nights && !result.parts.hotel && (children.length || plan.rooms>1 || plan.adults!==2) ? labels.confirmRoom :
      sourcedStartingPrice ? labels.caveat : '';
    if (!result?.total) return;
    for (const key of parts) {
      const reference = key==='flight' ? result.flightReference : key==='hotel' ? result.hotelReference : null;
      const part = result.parts[key] || reference;
      const entry = document.createElement('div');
      const title = document.createElement('dt');
      title.textContent = labels[key];
      const amount = document.createElement('dd');
      amount.textContent = part ? (part.kind==='from' ? labels.from+' ' : '')+rangeText(part.range) : labels.unknown;
      if(key==='flight'&&part)amount.append(' · '+flightPriceBasis(part,locale));
      entry.append(title,amount);
      if (part) {
        const details = document.createElement('dd');
        details.className = 'travel-budget-source';
        if (part.source) {
          if (part.kind==='menu') details.append(labels.menu+' · ');
          for (const source of [part.source,...(part.additionalSources || [])]) {
            const link = document.createElement('a');
            link.href = source.url; link.target = '_blank'; link.rel = 'noopener';
            link.textContent = source.title;
            details.append(link,' · ');
          }
          details.append(labels.checked+' '+dateFormat.format(new Date(part.source.checkedOn)));
          if (reference) details.append(' · '+(key==='flight' ?
            labels.flightExample.replace('{days}',reference.stayDays) : labels.hotelExample));
          if (part.checkIn && part.checkOut) {
            details.append(' · '+dateFormat.format(new Date(part.checkIn))+'–'+dateFormat.format(new Date(part.checkOut)));
          }
          if (part.departOn) {
            const departure = dateFormat.format(new Date(part.departOn));
            const itinerary = part.returnOn ? departure+'–'+dateFormat.format(new Date(part.returnOn)) : departure;
            details.append(' · '+itinerary);
          }
          if (part.gateway) details.append(' · '+labels.toAirport+' '+part.gateway);
          if (part.room) details.append(' · '+part.room);
          if (part.breakfastIncluded) details.append(' · '+labels.includedBreakfast);
          if (part.mealsIncluded) details.append(' · '+labels.includedMeals);
          if (part.menuChargesExtra) details.append(' · '+labels.chargesExtra);
          if (part.fx) {
            const {currency,rate,date} = part.fx;
            if (part.originalPrice) {
              const local = new Intl.NumberFormat(locale,{style:'currency',currency}).format(part.originalPrice);
              details.append(' · '+labels.from+' '+local+' / '+(lang==='de'?'Nacht':'night'));
            }
            const fxLink = document.createElement('a');
            fxLink.href = 'https://api.frankfurter.dev/v2/rates?base=EUR&quotes='+currency+'&date='+date;
            fxLink.target = '_blank'; fxLink.rel = 'noopener';
            fxLink.textContent = labels.exchange+' '+dateFormat.format(new Date(date))+' (1 EUR = '+
              new Intl.NumberFormat(locale,{maximumSignificantDigits:7}).format(rate)+' '+currency+')';
            details.append(' · ',fxLink);
          }
        } else {
          details.textContent = labels[part.kind];
        }
        entry.append(details);
      }
      breakdown.append(entry);
    }
  }

  const updatesWhileTyping = target=>target.inputMode==='decimal' || target===$('days') || ages.contains(target);
  window.addEventListener('pageshow',event=>{
    if (!event.persisted) return;
    loadOwnPrices();
    priceScope=null;
    onChange();
  });
  panel.addEventListener('submit',event=>event.preventDefault());
  panel.addEventListener('change',event=>{
    if (updatesWhileTyping(event.target)) return;
    if (event.target===$('children')) updateAges();
    if (event.target!==$('city')) profileUnavailable=false;
    onChange();
  });
  panel.addEventListener('input',event=>{
    if (updatesWhileTyping(event.target)) {
      profileUnavailable=false;
      onChange();
    }
  });
  return {
    estimateFor,
    days:()=>number('days'),
    plan:()=>plan,
    setDays(days) { $('days').value = days; },
    suggestMonth(cityIds) {
      if (!plan) return null;
      const date = new Date(plan.today);
      for (let offset=0;offset<=1;offset++) {
        const sample = new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+offset,1));
        const month = sample.getUTCMonth()+1, year = sample.getUTCFullYear();
        if (month===plan.month && year===plan.year) continue;
        if (cityIds.some(city=>{
          const result = estimateFor(city,{...plan,month,year});
          return result?.total || result?.parts.flight || result?.flightReference;
        })) return month;
      }
      return null;
    },
    update(nextContext) {
      const firstUpdate = !context;
      context = nextContext;
      if (firstUpdate) {
        updateAges();
        initial.children.forEach((age,index)=>{ages.children[index].lastElementChild.value=age??'';});
      }
      const {month,year,origin,today} = context;
      plan = {month,year,origin,today,days:number('days'),
        children:[...ages.querySelectorAll('input')].map(el=>el.valueAsNumber),period:$('period').value,
        adults:Number($('adults').value),rooms:Number($('rooms').value),level:$('level').value,
        breakfast:$('breakfast').checked,unavailable:profileUnavailable};
      panel.hidden = !context.active;
      if (panel.hidden) return;
      if (context.lang!==lastLang) {
        updateLabels();
        lastLang = context.lang;
      }
      if (context.selected && selected!==context.selected) $('city').value = context.selected;
      selected = context.selected;
      render();
    }
  };
}
