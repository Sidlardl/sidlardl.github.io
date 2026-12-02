import {priceWithinTwelveMonths} from './mauritius-data.mjs';
// Observed source-price comparisons, never a model of typical market prices.
import {offerFreshness} from './catalog-model.mjs';
import {convertPrice} from './fx.mjs';
import {formatAmount} from './i18n.mjs';
const fields='name unit category country city region area currency provider providerId operatorId channel segment sourceUrl sourceTitle sourceProductCode conditions purchaseNote requiredExtras quantity priceKind availability validOn validFrom validUntil'.split(' ');
const sorted=value=>Array.isArray(value)?value.map(sorted):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,sorted(value[k])])):value??null;
export function comparisonTerms(offer){
 const result=Object.fromEntries(fields.map(k=>[k,sorted(offer[k])]));
 if(result.quantity)result.quantity=sorted({...result.quantity,value:Number(result.quantity.value)});
 if(Array.isArray(result.requiredExtras))result.requiredExtras=result.requiredExtras.map(x=>{const{amountDecimal,...fee}=x;return sorted({...fee,amount:typeof fee.amount==='string'?Number(fee.amount):fee.amount});});
 return result;
}
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
const age=(date,asOf)=>(Date.parse(asOf+'T12:00:00Z')-Date.parse(date+'T12:00:00Z'))/86400000;
function eligible(o,g,asOf){
 if(!['produce','groceries','dining'].includes(o.category)||o.category!==g.category||o.currency!==g.currency||o.status!=='website-observation'||!Number.isFinite(o.amount)||o.amount<=0||!['exact',undefined].includes(o.priceKind))return false;
 if(!priceWithinTwelveMonths(o,asOf)||age(o.checkedOn,asOf)>g.maxAgeDays)return false;
 if(o.observedOn&&(!validDate(o.observedOn)||o.observedOn>asOf||age(o.observedOn,asOf)>g.maxAgeDays))return false;
 for(const k of ['validFrom','validUntil','validOn'])if(o[k]&&!validDate(o[k]))return false;
 if(o.validFrom&&o.validFrom>asOf||o.validUntil&&o.validUntil<asOf||o.validOn&&o.validOn!==asOf)return false;
 if(['unavailable','out-of-stock','sold-out'].includes(o.availability))return false;
 return !['missing','review-due','expired','past-visit-date'].includes(offerFreshness(o,asOf).state);
}
export function observedRanges(offers,groups,{asOf=new Date().toISOString().slice(0,10)}={}){
 if(!validDate(asOf))return [];
 const byId=new Map(),conflicts=new Set(),used=new Set(),results=[];
 for(const o of offers){if(byId.has(o.id)&&JSON.stringify(sorted(byId.get(o.id)))!==JSON.stringify(sorted(o)))conflicts.add(o.id);else byId.set(o.id,o);}
 for(const g of groups){
  if(!Number.isInteger(g.maxAgeDays)||g.maxAgeDays<1||g.maxAgeDays>30||!Array.isArray(g.members))continue;
  const seen=new Set(),entries=[];
  for(const m of g.members){
   const o=byId.get(m.offerId);if(!o||used.has(o.id)||conflicts.has(o.id)||seen.has(o.id))continue;seen.add(o.id);
   if(!m.operatorKey||typeof m.operatorKey!=='string'||typeof m.units!=='number'||!Number.isFinite(m.units)||m.units<=0||!eligible(o,g,asOf))continue;
   if(JSON.stringify(sorted(comparisonTerms(o)))!==JSON.stringify(sorted(m.reviewed)))continue;
   const amount=o.amount/m.units;if(!Number.isFinite(amount)||amount<=0)continue;
   entries.push({offer:o,amount,operator:m.operatorKey,date:o.observedOn||o.checkedOn});
  }
  const operatorCount=new Set(entries.map(e=>e.operator)).size;if(operatorCount<2)continue;
  const amounts=entries.map(e=>e.amount),dates=entries.map(e=>e.date).sort();
  results.push({...g,min:Math.min(...amounts),max:Math.max(...amounts),operatorCount,evidenceCount:entries.length,oldestOn:dates[0],newestOn:dates.at(-1),offerIds:entries.map(e=>e.offer.id),offers:entries.map(e=>e.offer)});
  for(const e of entries)used.add(e.offer.id);
 }
 return results;
}
export function rangePrices(range,base,target,rates=[],now=Date.now(),language='de'){
 const fmt=(n,fixed=false)=>formatAmount(n,language,{fixed});
 const label=(min,max,fixed=false)=>min===max?fmt(min,fixed):fmt(min,fixed)+'–'+fmt(max,fixed);
 const converted=range.currency!==base,original=converted?label(range.min,range.max)+' '+range.currency:null;
 const rateDates=new Set();let min=range.min,max=range.max;
 if(converted){
  const inverse=convertPrice(1,base,range.currency,rates,{now});
  min=inverse?range.min/inverse.rate:null;max=inverse?range.max/inverse.rate:null;
  if(inverse?.date)rateDates.add(inverse.date);
 }
 const available=Number.isFinite(min)&&Number.isFinite(max);
 const local=available?(converted?'≈ ':'')+label(min,max):null;
 let foreign=null;
 if(target!==base){
  if(target===range.currency)foreign=label(range.min,range.max,true);
  else if(available){
   const low=convertPrice(min,base,target,rates,{now}),high=convertPrice(max,base,target,rates,{now});
   if(low&&high&&low.date===high.date){foreign='≈ '+label(low.amount,high.amount,true);if(low.date)rateDates.add(low.date);}
  }
 }
 const dates=[...rateDates].sort();
 return{local,foreign,original,rateDate:dates.length===1?dates[0]:null,rateDates:dates};
}
export function rangeEntries(offers,groups,options){
 const ranges=observedRanges(offers,groups,options),members=new Map(),emitted=new Set(),entries=[];
 for(const range of ranges)for(const id of range.offerIds)members.set(id,range);
 for(const offer of offers){const range=members.get(offer.id);if(!range)entries.push({kind:'offer',offer});else if(!emitted.has(range.id)){entries.push({kind:'range',range});emitted.add(range.id);}}
 return entries;
}
