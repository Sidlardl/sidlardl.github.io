import { budgetExamples } from './travel-budget-data.mjs';
import { budgetCoverage } from './travel-budget-coverage.mjs';

export function parseBudgetAmount(value) {
  const cleaned = String(value ?? '').trim();
  if (!/^\d{1,6}([,.]\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned.replace(',','.'))*100);
}

export function formatTripRange([min,max],locale,currency='EUR') {
  const money = new Intl.NumberFormat(locale,{style:'currency',currency,maximumFractionDigits:0});
  if (min===max) {
    return min%100===0 ? money.format(min/100) :
      new Intl.NumberFormat(locale,{style:'currency',currency}).format(min/100);
  }
  // Round the ends outward so the displayed range contains the calculated one.
  const low = Math.floor(min/100), high = Math.ceil(max/100);
  return money.formatRange?.(low,high) ?? money.format(low)+' – '+money.format(high);
}

export function formatTripTotal([min,max],locale,currency='EUR') {
  const approximate = locale.startsWith('de') ? 'ca. ' : 'about ';
  if (max!==null) return approximate+formatTripRange([min,max],locale,currency);
  const from = locale.startsWith('de') ? 'ab ' : 'from ';
  return from+formatTripRange([min,min],locale,currency);
}

export function flightPriceBasis(part,locale) {
  const travelers=part?.partySize;
  if(!Number.isInteger(travelers)||travelers<1)return '';
  return locale.startsWith('de')?'gesamt für '+travelers+(travelers===1?' reisende Person':' Reisende'):
    'total for '+travelers+(travelers===1?' traveler':' travelers');
}

function integer(value,min,max) {
  return Number.isInteger(value) && value>=min && value<=max;
}

export const travelPlanKeys = ['ab','monat','tage','erwachsene','profil','waehrung','karte','meer','ansicht',
  'von','bis','temp','familie','halal','sort'];

const profileStorageKey = 'localwink-budget-profile-v1';
const documentedDurations = [...new Set([8,...[...Object.values(budgetExamples),...Object.values(budgetCoverage)]
  .map(example=>example.flight?.stayDays).filter(days=>integer(days,1,90))])];

function privateTravelProfile(profile) {
  return {
    children:Array.isArray(profile?.children) ? profile.children.slice(0,8).map(age=>integer(age,0,17)?age:null) : [],
    rooms:integer(profile?.rooms,1,12)?profile.rooms:1,
    period:['holidays','off'].includes(profile?.period)?profile.period:'any',
    level:['mid','comfort'].includes(profile?.level)?profile.level:'budget',
    breakfast:profile?.breakfast===true
  };
}

export function rememberTravelProfile(profile,storage) {
  const value = privateTravelProfile(profile);
  if (!value.children.length && value.rooms===1 && value.period==='any' && value.level==='budget' && !value.breakfast) return '';
  try {
    const saved = JSON.parse(storage.getItem(profileStorageKey) ?? 'null');
    if (saved?.token && JSON.stringify(saved.value)===JSON.stringify(value)) return saved.token;
    const token = Array.from(globalThis.crypto.getRandomValues(new Uint32Array(2))).join('-');
    storage.setItem(profileStorageKey,JSON.stringify({token,value}));
    return token;
  } catch {
    return 'lokal';
  }
}

export function readTravelProfile(params,storage) {
  const token = params.get('profil');
  let value;
  if (token) {
    try {
      const saved = JSON.parse(storage.getItem(profileStorageKey) ?? 'null');
      if (saved?.token===token) value=saved.value;
    } catch {}
  }
  const days=Number(params.get('tage')), adults=Number(params.get('erwachsene'));
  return {
    days:integer(days,1,90)?days:8, adults:integer(adults,1,12)?adults:2,
    ...privateTravelProfile(value), ...(token&&!value?{unavailable:true}:{})
  };
}

export function travelProfileLabel(plan,lang) {
  if (!integer(plan.days,1,90)) return '';
  const days = plan.days===1 ? (lang==='de'?'1 Tag':'1 day') : plan.days+(lang==='de'?' Tage':' days');
  const adults = plan.adults===1 ? (lang==='de'?'1 erwachsene Person':'1 adult') : plan.adults+(lang==='de'?' Erwachsene':' adults');
  const children = plan.children.length;
  const young = children===1 ? (lang==='de'?'1 Kind':'1 child') : children+(lang==='de'?' Kinder':' children');
  const rooms = plan.rooms+(lang==='de'?' Zimmer':plan.rooms===1?' room':' rooms');
  const period = plan.period==='holidays' ? (lang==='de'?'In den Schulferien':'During school holidays') :
    (lang==='de'?'Außerhalb der Schulferien':'Outside school holidays');
  return [days,adults,children?young:null,plan.rooms!==1?rooms:null,
    plan.period!=='any'?period:null].filter(Boolean).join(' · ');
}

export function suggestBudgetDays(cityIds,plan,currentCount) {
  if (plan.unavailable || !integer(plan.days,1,90)) return null;
  const minimumGain = Math.max(5,Math.ceil(currentCount/4));
  const candidates = documentedDurations.filter(days=>days!==plan.days).map(days=>({
    days,count:cityIds.filter(city=>estimateTrip({...plan,city,days,own:{}})?.total).length
  })).filter(candidate=>candidate.count-currentCount>=minimumGain);
  candidates.sort((a,b)=>b.count-a.count || Math.abs(a.days-plan.days)-Math.abs(b.days-plan.days) || a.days-b.days);
  return candidates[0] || null;
}

export function estimateTrip({city,origin,month,year,days,adults,children,rooms,level,breakfast,today,period='any',own}) {
  if (!integer(days,1,90) || !integer(adults,1,12) || !integer(rooms,1,12) ||
      !Array.isArray(children) || children.length>8 || !children.every(age=>integer(age,0,17))) return null;

  const nights = days-1;
  const example = Object.hasOwn(budgetExamples,city) ? budgetExamples[city] :
    Object.hasOwn(budgetCoverage,city) ? budgetCoverage[city] : null;
  const current = key=>{
    const quote = example?.[key];
    const age = (Date.parse(today)-Date.parse(quote?.checkedOn || example?.checkedOn))/86400000;
    if (!(age>=0 && age<=30) || (quote?.fx && quote.fx.date>today) ||
        (quote?.departOn && quote.departOn<today) || (quote?.bookBy && quote.bookBy<today)) return null;
    return quote || null;
  };
  const flight = period==='any' ? current('flight') : null;
  const hotel = period==='any' ? current('hotel') : null;
  const meals = current('meals');
  const cite = source => ({title:source.title,url:source.url,checkedOn:source.checkedOn || example.checkedOn});
  const sourced = (range,quote,kind) => ({
    range,kind,source:cite(quote),fx:quote.fx,gateway:quote.gateway,room:quote.room,originalPrice:quote.originalPrice,
    stayDays:quote.stayDays,departOn:quote.departOn,returnOn:quote.returnOn
  });
  const ownPart = (amount,multiplier) => integer(amount,0,99999999) ?
    {kind:'own',range:[amount*multiplier,amount*multiplier]} : null;

  const parts = {
    flight:ownPart(own.flight,1),
    hotel:nights ? ownPart(own.hotel,nights) : {kind:'none',range:[0,0]},
    meals:ownPart(own.meals,days)
  };
  if(parts.flight)parts.flight.partySize=adults+children.length;
  let flightReference = null;
  if (!parts.flight && flight && flight.origin===origin && flight.month===month && flight.year===year && !children.length) {
    const groupPrice = flight.price*adults;
    const offer = {...sourced([groupPrice,groupPrice],flight,'from'),partySize:adults};
    if (flight.stayDays && flight.stayDays!==days) flightReference = offer;
    else parts.flight = offer;
  }
  let hotelReference = null;
  if (!parts.hotel && hotel && (!hotel.months || hotel.months.includes(month)) &&
      adults===2 && !children.length && rooms===1 && Object.hasOwn(hotel.levels,level)) {
    const perNight = hotel.levels[level];
    const monthStart = new Date(Date.UTC(year,month-1,1)).toISOString().slice(0,10);
    const monthEnd = new Date(Date.UTC(year,month,1)).toISOString().slice(0,10);
    const limited = hotel.weekdays || (hotel.checkIn && hotel.checkIn>monthStart) ||
      (hotel.checkOut && hotel.checkOut<monthEnd) ||
      hotel.blackoutDates?.some(day=>day>=monthStart && day<monthEnd);
    const quote = {
      ...sourced(limited ? [perNight,perNight] : [perNight*nights,perNight*nights],hotel,'from'),
      breakfastIncluded:hotel.breakfastIncluded===true,mealsIncluded:hotel.mealsIncluded===true
    };
    if (limited) {
      const overlaps = (!hotel.checkIn || hotel.checkIn<monthEnd) && (!hotel.checkOut || hotel.checkOut>monthStart);
      if (overlaps) hotelReference = {...quote,checkIn:hotel.checkIn,checkOut:hotel.checkOut};
    } else parts.hotel = quote;
  }
  const breakfasts = breakfast ? 0 : parts.hotel?.breakfastIncluded ? days-nights : days;
  if (!parts.meals && !parts.hotel?.mealsIncluded && meals?.lunch && meals.dinner && (!breakfasts || meals.breakfast)) {
    const groupSize = adults+children.length;
    const range = meals.lunch.map((lunch,i)=>((lunch+meals.dinner[i])*days+
      (breakfasts ? meals.breakfast[i]*breakfasts : 0))*groupSize);
    const sources = [...(meals.additionalSources || [])];
    if (breakfasts && meals.breakfastSource) sources.push(meals.breakfastSource);
    parts.meals = {...sourced(range,meals,'menu'),additionalSources:sources.map(cite),
      menuChargesExtra:meals.menuChargesExtra===true};
  }
  const available = Object.values(parts).filter(Boolean);
  let total = null;
  if (available.length===3) {
    const lower = available.reduce((sum,part)=>sum+part.range[0],0);
    const upper = available.some(part=>part.kind==='from') ? null :
      available.reduce((sum,part)=>sum+part.range[1],0);
    total = [lower,upper];
  }
  return {nights,parts,total,flightReference,hotelReference};
}
