import {mauritiusOffers,displayOffer,priceWithinTwelveMonths,offerFreshness as legacyFreshness} from './mauritius-data.mjs';
import {countryCatalogs} from './catalog-index.mjs';
import {createCatalogStore} from './catalog-store.mjs';
import {cities} from './destinations-data.mjs';
import {convertPrice} from './fx.mjs';
import {createOfferSearch} from './offer-search.mjs';
export {priceWithinTwelveMonths};
const catalog=createCatalogStore({index:countryCatalogs,initialOffers:mauritiusOffers,fetcher:(path,options)=>fetch(new URL(path,import.meta.url),options)});
export const catalogOffers=catalog.offers;
export const catalogStatus=catalog.status;
let lastCountry=null;
export async function warmCatalogCache(country=lastCountry){
 if(!globalThis.navigator?.serviceWorker?.controller||!country||catalog.status(country)!=='loaded')return false;
 try{const response=await fetch(new URL(countryCatalogs[country].path,import.meta.url),{credentials:'omit',redirect:'error',cache:'no-cache'});if(!response.ok)return false;await response.arrayBuffer();return true;}catch{return false;}
}
export async function loadCatalog(country){
 lastCountry=country;
 const controller=globalThis.navigator?.serviceWorker?.controller,loaded=catalog.status(country)==='loaded';
 await catalog.load(country);
 // A first installation may gain control while the page's fetch is running.
 // Revisit loaded countries through the worker too, so evicted data is restored.
 if(loaded||globalThis.navigator?.serviceWorker?.controller!==controller)await warmCatalogCache(country);
}
export function selectCatalogOffers({cityId,category,scope='nearby',query='',segment='all',asOf=new Date().toISOString().slice(0,10)},items=catalogOffers){
 const city=cities.find(c=>c.id===cityId);if(!city)return [];
 const search=createOfferSearch(query);
 return items.filter(o=>o.country===city.country&&o.category===category
  &&(o.amount==null||priceWithinTwelveMonths(o,asOf))
  &&(!o.validFrom||o.validFrom<=asOf)&&(!o.validUntil||o.validUntil>=asOf)
  &&(!o.validOn||o.validOn>=asOf)
  &&(scope==='all'||o.city===cityId||o.region===city.region||o.region==='online'||o.channel!=='store-advertisement'&&['country','island'].includes(o.region))
  &&(category!=='dining'||segment==='all'||o.segment===segment))
  .map(offer=>({offer,rank:search.rank(offer)})).filter(({rank})=>rank>0)
  .sort((a,b)=>b.rank-a.rank).map(({offer})=>offer);
}
export function displayCatalogOffer(offer,asOf){
 const result=displayOffer(offer,asOf);
 return {...result,price:result.price!=='Noch offen'&&offer.priceKind==='from'?'Ab '+result.price:result.price};
}
export function offerFreshness(offer,asOf=new Date().toISOString().slice(0,10)){
 if(offer.validOn&&offer.validOn<asOf)return {state:'expired',label:'Besuchstag vergangen · Preisbeispiel für '+offer.validOn.split('-').reverse().join('.')};
 if(offer.validUntil&&offer.validUntil<asOf)return {state:'expired',label:'Angebot abgelaufen · zuletzt gültig bis '+offer.validUntil.split('-').reverse().join('.')};
 return legacyFreshness(offer,asOf);
}
export function localPrice(offer,currency,rates=[],{now=Date.now()}={}){
 const valid=displayOffer(offer,new Date(now).toISOString().slice(0,10)).price!=='Noch offen';
 const result={amount:null,currency,sourceAmount:valid?offer.amount:null,sourceCurrency:offer.currency,priceKind:offer.priceKind||'exact',converted:false,rateDate:null};
 if(!valid||!/^[A-Z]{3}$/.test(currency))return result;
 if(offer.currency===currency)return {...result,amount:offer.amount};
 // Rates are loaded for the destination currency. The inverse preserves the
 // original platform quote; personal cash rates must not redefine that quote.
 const rate=convertPrice(1,currency,offer.currency,rates,{now});
 if(!rate)return result;
 const amount=offer.amount/rate.rate;
 return Number.isFinite(amount)?{...result,amount,converted:true,rateDate:rate.date}:result;
}
export function independentOfferCount(offers){
 const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('de').trim();
 return new Set(offers.map(o=>o.operatorId||o.providerId||norm(o.provider)||o.id)).size;
}
export function contributionCityId(id,selected){return catalogOffers.find(o=>o.id===id)?.city||selected;}
