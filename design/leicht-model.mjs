import {formatAmount} from './i18n.mjs';
import {selectCatalogOffers,displayCatalogOffer,localPrice,offerFreshness,priceWithinTwelveMonths} from './catalog-model.mjs';
import {publicRestaurantLink} from './restaurant-profile.mjs';
import {convertPrice} from './fx.mjs';
export const compactNumber=(n,fixed=false,language='de')=>formatAmount(n,language,{fixed});
export function mandatoryCosts(offer){return (offer.requiredExtras||[]).map(x=>x.label+': '+(x.amount===null||x.amount===undefined?'Betrag offen':compactNumber(Number(x.amount))+' '+x.currency)+(x.unit?' · '+x.unit:''));}

export function lightSelection({cityId,tab='prices',category='food',query='',scope='nearby',segment='all'},items){
 const categories=tab==='dining'?['dining']:tab==='activities'?['activities']:category==='food'?['produce','groceries']:[category];
 return categories.flatMap(category=>selectCatalogOffers({cityId,category,query,scope,segment},items)).sort((a,b)=>Number(displayCatalogOffer(a).price==='Noch offen')-Number(displayCatalogOffer(b).price==='Noch offen'));
}
export function isPromotionalPrice(offer){
 return /(?:Aktionspreis|Filialaktion|Online-?aktion|Regionale Aktion|^Aktion\b|Winterangebot|Sonderangebot)/i.test(offer.purchaseNote||'');
}

export function historicDiningPriceDate(offers,search,asOf=new Date().toISOString().slice(0,10)){
 let latest=null;
 for(const offer of offers){
  if(offer.category!=='dining'||offer.channel!=='provider-menu'||!Number.isFinite(offer.amount)||offer.amount<=0||
   !publicRestaurantLink(offer.sourceUrl)||!search.rank(offer))continue;
  const dates=[offer.sourceEditionOn,offer.observedOn,offer.checkedOn].filter(Boolean);
  if(!dates.length||dates.some(date=>!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>asOf))continue;
  if(priceWithinTwelveMonths(offer,asOf)&&offerFreshness(offer,asOf).state!=='expired')continue;
  const date=dates[0];
  if(!latest||date>latest)latest=date;
 }
 return latest;
}

const searchKey=value=>value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
 .replace(/[^\p{L}\d]+/gu,' ').trim();
const priceKey=value=>searchKey(value).replace(/\bdoener\b/g,'doner');

export function homeSearchIntent(input,cities,cityLabel=city=>city.name){
 const value=input.trim().replace(/\s+/g,' ');
 if(value.length<3||value.length>120)return null;
 const places=new Map();
 for(const city of cities){
  const labels=[city.name,city.name.split(' · ')[0],cityLabel(city),...(city.aliases||[])];
  if(city.id==='palma')labels.push('Palma de Mallorca');
  for(const label of labels){
   const key=searchKey(label);
   if(!places.has(key))places.set(key,city);
  }
 }
 if(places.has(searchKey(value)))return null;
 const query=value.replace(/^(?:was kostet(?:n)?|wie viel kostet(?:n)?|how much (?:is|are)|price of)\s+/iu,'')
  .replace(/[!?]+$/,'');
 const proximity=query.match(/^(.+?)\s+(?:in (?:meiner|der) nähe|bei mir|near me)$/iu);
 if(proximity)return {item:proximity[1].trim(),nearby:true};
 const explicit=query.match(/^(.+)\s+(?:in|near)\s+(.+)$/iu);
 if(explicit){
  const [,item,place]=explicit;
  const city=places.get(searchKey(place))||null;
  if(searchKey(place)&&searchKey(item))return {item:item.trim(),place:city?.name||place.trim(),city};
 }
 const words=query.split(' ');
 for(let start=1;start<words.length;start++){
  const city=places.get(searchKey(words.slice(start).join(' ')));
  if(city)return {item:words.slice(0,start).join(' ').replace(/[, ]+$/,'').trim(),place:city.name,city};
 }
 return null;
}

export function selectHomePrices(query,city,offers,today=new Date().toISOString().slice(0,10)){
 const term=priceKey(query);
 const words=term.split(' ').filter(Boolean);
 if(!words.length)return [];
 const relevance=offer=>{
  const title=priceKey(offer.name);
  return (' '+title+' ').includes(' '+term+' ')?0:title.includes(term)?1:2;
 };
 return offers.filter(offer=>offer.city===city.id&&offer.country===city.country&&
  (!offer.validFrom||offer.validFrom<=today)&&(!offer.validUntil||offer.validUntil>=today)&&
  (!offer.validOn||offer.validOn>=today)&&displayCatalogOffer(offer,today).price!=='Noch offen'&&
  words.every(word=>priceKey([offer.name,offer.unit,offer.provider].join(' ')).includes(word)))
  .sort((a,b)=>Number(isPromotionalPrice(a))-Number(isPromotionalPrice(b))||
   relevance(a)-relevance(b));
}

export function homePriceChannel(offer){
 const note=offer.purchaseNote||'';
 if(offer.region==='online'||offer.channel==='online-retail')return 'homePriceOnline';
 if(/Preis im Laden|Ladenpreis|Kassenbon/i.test(note))return 'homePriceStore';
 if(/Online[- ]Speisekarte/i.test(note))return 'homePriceOnlineMenu';
 if(offer.channel==='provider-menu')return 'homePriceMenu';
 return 'homePriceProvider';
}

export function needsActivityPriceReview(offer,euroEstimate,targetCurrency){
 const amount=offer.currency==='EUR'?Number(offer.amount):targetCurrency==='EUR'?euroEstimate:null;
 return offer.category==='activities'&&offer.unitBasis==='person'&&offer.durationMinutes>=360&&
  Number.isFinite(amount)&&amount>0&&amount<12;
}

export function lightPrice(offer,base,target,rates=[],now=Date.now(),language='de'){
 const shown=displayCatalogOffer(offer,new Date(now).toISOString().slice(0,10));
 const original=shown.price==='Noch offen'?null:language==='en'?((offer.priceKind==='from'?'From ':'')+formatAmount(Number(offer.amount),'en')+' '+offer.currency):shown.price;
 const valid=shown.price!=='Noch offen';
 const free=valid&&Number(offer.amount)===0;
 const p=localPrice(offer,base,rates,{now});
 const localAmount=p.amount===null?null:Number(p.amount);
 const converted=localAmount===null?null:convertPrice(localAmount,base,target,rates,{now});
 const prefix=offer.priceKind==='from'?(language==='en'?'From ':'Ab '):'';
 const fmt=(value,fixed=false)=>compactNumber(value,fixed,language);
 const sourceTarget=valid&&offer.currency===target&&target!==base?Number(offer.amount):null;
 const foreign=target===base?null:sourceTarget!==null?prefix+fmt(sourceTarget,offer.category==='dining'&&target==='EUR'):converted?prefix+'≈ '+fmt(converted.amount,true):null;
 return {local:localAmount===null?null:prefix+(p.converted?'≈ ':'')+fmt(localAmount,offer.category==='dining'&&base==='EUR'),
  foreign,original:offer.currency!==base?original:null,rateDate:p.rateDate,converted:p.converted,free,
  targetAmount:sourceTarget??converted?.amount??null};
}
