export function comparePrice(input,{min,max}){
 const text=String(input).trim();
 if(!/^\d+(?:[.,]\d+)?$/.test(text)||!Number.isFinite(max)||!(min>0&&max>=min))return null;
 const amount=Number(text.replace(',','.'));
 if(!Number.isFinite(amount)||amount<=0)return null;
 const level=amount<min?'below':amount>max?'above':'within';
 return {level,amount,factor:amount/max};
}

export function compactMapPrice(amount,currency,locale){
 const format=new Intl.NumberFormat(locale,{style:'currency',currency,currencyDisplay:'narrowSymbol',
  minimumFractionDigits:Number.isInteger(amount)?0:2,maximumFractionDigits:2});
 return amount>0&&amount<0.005?'<'+format.format(0.01):format.format(amount);
}

export const savedPlaceKey=({cityId,placeId})=>JSON.stringify([cityId,placeId]);

export function savedPlacesFrom(raw,knownCities){
 let entries;
 try{entries=JSON.parse(raw);}catch{return [];}
 if(!Array.isArray(entries))return [];
 const unique=new Map();
 for(const {cityId,placeId,name} of entries.filter(value=>value&&typeof value==='object')){
  if(!knownCities.has(cityId)||typeof placeId!=='string'||!placeId||placeId.length>240||
   typeof name!=='string'||!name.trim()||name.length>240)continue;
  const entry={cityId,placeId,name};
  unique.set(savedPlaceKey(entry),entry);
 }
 return [...unique.values()];
}
