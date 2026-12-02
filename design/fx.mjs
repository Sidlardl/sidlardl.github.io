export const displayCurrencies=[['EUR','Euro'],['USD','US-Dollar'],['GBP','Britisches Pfund'],['CHF','Schweizer Franken']];
export const fxSource='https://frankfurter.dev/';
const DAY=86400000,MAX_AGE=7*DAY,CACHE_AGE=6*60*60*1000;
const allowed=new Set(displayCurrencies.map(([code])=>code));
function dateTime(date){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return NaN;
 const t=Date.parse(date+'T00:00:00Z');
 return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===date?t:NaN;
}
export function normalizeRates(payload,base,now=Date.now()){
 if(!Array.isArray(payload)||!/^[A-Z]{3}$/.test(base))return [];
 const today=Math.floor(now/DAY)*DAY,seen=new Set();
 return payload.filter(row=>{
  const t=dateTime(row?.date);
  if(row?.base!==base||!allowed.has(row.quote)||row.quote===base||typeof row.rate!=='number'||!Number.isFinite(row.rate)||row.rate<=0||!Number.isFinite(t)||t>today||seen.has(row.quote))return false;
  seen.add(row.quote);return true;
 }).map(({base,quote,date,rate})=>({base,quote,date,rate}));
}
function newerPairs(previous,incoming){
 const pairs=new Map(previous.map(row=>[row.quote,row]));
 for(const row of incoming){const known=pairs.get(row.quote);if(!known||row.date>=known.date)pairs.set(row.quote,row);}
 return [...pairs.values()];
}
export function convertPrice(amount,base,quote,rates=[],{now=Date.now(),mode='reference',personalRate=''}={}){
 if(typeof amount!=='number'||!Number.isFinite(amount)||amount<0||!/^[A-Z]{3}$/.test(base)||!allowed.has(quote))return null;
 if(base===quote)return {amount,rate:1,date:null,kind:'same'};
 if(mode==='personal'){
  const text=String(personalRate).trim();
  if(!/^\d+(?:[.,]\d+)?$/.test(text))return null;
  const localPerForeign=Number(text.replace(',','.'));
  if(!Number.isFinite(localPerForeign)||localPerForeign<=0)return null;
  const result=amount/localPerForeign;
  return Number.isFinite(result)?{amount:result,rate:1/localPerForeign,date:null,kind:'personal'}:null;
 }
 if(mode!=='reference')return null;
 const row=normalizeRates(rates,base,now).find(row=>row.quote===quote);
 if(!row||Math.floor(now/DAY)*DAY-dateTime(row.date)>MAX_AGE)return null;
 const result=amount*row.rate;
 return Number.isFinite(result)?{amount:result,rate:row.rate,date:row.date,kind:'reference'}:null;
}
export async function loadRates(base,{now=Date.now(),storage,fetcher=fetch,force=false,fallback=[]}={}){
 const key='localwink-fx-v1-'+base;
 let cached={rates:normalizeRates(fallback,base,now),fetchedAt:null};
 try{
  const saved=JSON.parse(storage?.getItem(key)||'null');
  if(saved?.base===base&&typeof saved.fetchedAt==='number'&&saved.fetchedAt<=now){
   const rates=normalizeRates(saved.rates,base,now);
   if(rates.length)cached={rates:newerPairs(cached.rates,rates),fetchedAt:saved.fetchedAt};
  }
 }catch{}
 if(!force&&cached.fetchedAt!==null&&now-cached.fetchedAt<CACHE_AGE&&displayCurrencies.every(([quote])=>quote===base||cached.rates.some(row=>row.quote===quote)))return {...cached,status:'cached',source:fxSource};
 try{
  const url='https://api.frankfurter.dev/v2/rates?base='+base+'&quotes='+displayCurrencies.map(([code])=>code).join(',');
  const response=await fetcher(url,{signal:AbortSignal.timeout(8000),credentials:'omit',referrerPolicy:'no-referrer'});
  if(!response.ok)throw new Error('rate unavailable');
  let rates=normalizeRates(await response.json(),base,now);
  const missing=displayCurrencies.map(([code])=>code).filter(code=>code!==base&&!rates.some(row=>row.quote===code));
  if(missing.length){
   try{const dated=await fetcher('https://api.frankfurter.dev/v2/rates?base='+base+'&quotes='+missing.join(',')+'&date='+new Date(now).toISOString().slice(0,10),{signal:AbortSignal.timeout(8000),credentials:'omit',referrerPolicy:'no-referrer'});if(dated.ok)rates=newerPairs(rates,normalizeRates(await dated.json(),base,now));}catch{}
  }
  if(!rates.length)throw new Error('no valid rates');
  // A partial response must not silently hide a newer valid cached pair.
  const merged=newerPairs(cached.rates,rates);
  const result={base,rates:merged,fetchedAt:now};
  try{storage?.setItem(key,JSON.stringify(result));}catch{}
  return {...result,status:'live',source:fxSource};
 }catch{
  return {...cached,status:cached.rates.length?'cached':'unavailable',source:fxSource};
 }
}
