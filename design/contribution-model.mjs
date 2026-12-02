import {cityContext} from './reise-data.mjs';
import {distanceKm} from './places-model.mjs';
import {destinationCenters} from './destination-centers.mjs';
export function destinationMapView(cityId){
 const point=destinationCenters[cityId];
 return point&&Number.isFinite(point.lat)&&Number.isFinite(point.lon)&&Math.abs(point.lat)<=90&&Math.abs(point.lon)<=180
  ?{center:[point.lat,point.lon],zoom:point.zoom||12,source:point.source,sourceUrl:point.sourceUrl}
  :{center:[20,0],zoom:2,source:null,sourceUrl:null};
}
export const contributionCategories={food:'Lebensmittel',dining:'Restaurant',activities:'Aktivität',shopping:'Einkaufen & Souvenirs'};
export function contributionCategory(category){return ['produce','groceries'].includes(category)?'food':category==='essentials'?'shopping':Object.hasOwn(contributionCategories,category)?category:'food';}
export function validateLocation(value){
 if(value===null||value===undefined)return null;
 if(typeof value.lat!=='number'||typeof value.lon!=='number'||!Number.isFinite(value.lat)||!Number.isFinite(value.lon)||Math.abs(value.lat)>90||Math.abs(value.lon)>180||!['gps','corrected','manual'].includes(value.method))throw new Error('Bitte einen gültigen Standort auf der Karte wählen.');
 const point={lat:value.lat,lon:value.lon,method:value.method};
 if(value.accuracy!==undefined){if(typeof value.accuracy!=='number'||!Number.isFinite(value.accuracy)||value.accuracy<0)throw new Error('Ungültige Standortgenauigkeit.');point.accuracy=value.accuracy;}
 return point;
}
export function canMovePin(origin,target,manual=false){try{validateLocation({...target,method:'manual'});}catch{return false;}return manual||!origin||distanceKm(origin,target)*1000<=20;}
export function hasDraftChanges(input,preset){
 return ['name','amount','unit','date','shop','note'].some(key=>
  String(input[key]??'').trim()!==String(preset[key]??'').trim());
}
export function validateContribution(input,today){
 const fail=error=>({ok:false,error}),city=cityContext(input.cityId);
 if(!city)return fail('Bitte den Reiseort auswählen.');
 if(!Object.hasOwn(contributionCategories,input.category))return fail('Bitte eine Kategorie auswählen.');
 if(!['price','place'].includes(input.mode))return fail('Bitte Preis oder Ort auswählen.');
 const name=String(input.name??'').trim(),shop=String(input.shop??'').trim(),note=String(input.note??'').trim();
 if(!name||name.length>120)return fail(input.mode==='place'?'Wie heißt der Ort? Bitte höchstens 120 Zeichen.':'Was hast du bezahlt? Bitte Artikel oder Aktivität nennen.');
 if(shop.length>120||note.length>300)return fail('Bitte den Ortsnamen auf 120 und den Hinweis auf 300 Zeichen kürzen.');
 let location;try{location=validateLocation(input.location);}catch(error){return fail(error.message);}
 const kind={food:'grocery',dining:'restaurant',activities:'activity',shopping:'shop'}[input.category];
 if(input.mode==='place'){
  if(!location)return fail('Bitte den Standort verwenden oder einen Pin auf der Karte setzen.');
  return {ok:true,type:'place',draft:{name,kind,category:input.category,lat:location.lat,lon:location.lon,location,note,country:city.country,cityId:city.id,status:'private-unverified',mediaReview:'unreviewed-private'}};
 }
 if(input.amountCurrency!==undefined&&input.amountCurrency!==city.currency)return fail('Die Währung hat sich geändert. Bitte den Betrag in '+city.currency+' prüfen und bestätigen oder neu eingeben.');
 const raw=String(input.amount??'').trim().replace(',','.');
 if(!/^\d+(?:\.\d{1,4})?$/.test(raw)||!Number.isFinite(Number(raw))||Number(raw)<=0)return fail('Bitte den tatsächlich bezahlten Betrag größer als null eingeben.');
 const unit=String(input.unit??'').trim();if(!unit||unit.length>200)return fail('Wofür gilt der Preis? Zum Beispiel 1 Stück, 500 g oder 2 Personen.');
 const date=String(input.date??''),time=Date.parse(date+'T12:00:00Z');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==date||date>today)return fail('Bitte ein gültiges Kaufdatum bis einschließlich heute wählen.');
 if(!shop&&!location)return fail('Bitte Standort oder Name des Geschäfts ergänzen.');
 return {ok:true,type:'price',draft:{cityId:city.id,cityName:city.name,countryId:city.country,productId:'own-'+input.category,productName:name,category:input.category,unit,amount:Number(raw),currency:city.currency,date,shop,source:'paid',note,location,status:'unreviewed-local-draft',mediaReview:'unreviewed-private'}};
}
