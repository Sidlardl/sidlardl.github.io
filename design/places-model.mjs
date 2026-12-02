import {displayOffer} from './mauritius-data.mjs';
import {createOfferSearch} from './offer-search.mjs';
export const placeKinds={restaurant:'Restaurant',cafe:'Café',fast_food:'Imbiss',food_court:'Food Court',grocery:'Lebensmittel',activity:'Aktivität',shop:'Einkaufen & Souvenirs',stay:'Unterkunft',essentials:'Alltag & Versorgung'};
const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('de').replace(/\s+/g,' ').trim();
const validPoint=p=>typeof p?.lat==='number'&&typeof p?.lon==='number'&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
export function distanceKm(a,b){
 if(!validPoint(a)||!validPoint(b))return Infinity;
 const rad=Math.PI/180,lat=(b.lat-a.lat)*rad,lon=(b.lon-a.lon)*rad;
 const h=Math.sin(lat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(lon/2)**2;
 return 6371*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
}
export function compassDirection(origin,point){
 const distance=distanceKm(origin,point);
 if(!Number.isFinite(distance)||distance<0.05)return null;
 const rad=Math.PI/180;
 const originLat=origin.lat*rad,pointLat=point.lat*rad,deltaLon=(point.lon-origin.lon)*rad;
 const y=Math.sin(deltaLon)*Math.cos(pointLat);
 const x=Math.cos(originLat)*Math.sin(pointLat)-Math.sin(originLat)*Math.cos(pointLat)*Math.cos(deltaLon);
 const bearing=(Math.atan2(y,x)/rad+360)%360;
 return ['N','NE','E','SE','S','SW','W','NW'][Math.round(bearing/45)%8];
}
export function deduplicatePlaces(places){
 const result=[];
 for(const place of places){
  if(!validPoint(place)||!norm(place.name)||!Object.hasOwn(placeKinds,place.kind)||typeof place.id!=='string')continue;
  const match=result.find(previous=>{
   if(previous.kind!==place.kind||norm(previous.name)!==norm(place.name))return false;
   const crossSource=previous.id.startsWith('overture:')!==place.id.startsWith('overture:');
   return (crossSource||previous.geometryMethod!==place.geometryMethod)&&distanceKm(previous,place)<(crossSource ? .035 : .025);
  });
  if(match){
   const ids=[...match.sourceIds,place.id];
   const external=place.id.startsWith('overture:');
   if(external){
    if(!match.website&&place.website)match.website=place.website;
    if(!match.verifiedBy&&place.verifiedBy)match.verifiedBy=place.verifiedBy;
   }else if(place.geometryMethod==='point'||match.id.startsWith('overture:'))Object.assign(match,place);
   match.sourceIds=ids;
  }else result.push({...place,sourceIds:[place.id]});
 }
 return result;
}
export function matchesPlaceKind(filter,kind){
 return filter==='all'||filter===kind||filter==='food-and-drink'&&['restaurant','cafe','fast_food','food_court'].includes(kind);
}
export function selectPlaces(data,{cityId,radius=10,kind='all',query='',onlyWithPrices=false,asOf=new Date().toISOString().slice(0,10)}={},venues=[],offers=[]){
 const center=data?.centers?.[cityId];if(!validPoint(center))return [];
 const search=createOfferSearch(query);
 const byVenue = new Map(venues.map(venue=>[venue,offers.filter(offer=>{
  const matches = venue.providerId
   ? offer.providerId===venue.providerId && offer.city===venue.city && offer.category==='dining' &&
     offer.channel==='provider-menu' && offer.status==='website-observation' && offer.sourceUrl===venue.menuUrl
   : offer.venueId===venue.id;
  return matches && displayOffer(offer,asOf).price!=='Noch offen' &&
   (!offer.validUntil || offer.validUntil>=asOf) && (!offer.validFrom || offer.validFrom<=asOf) &&
   (!offer.validOn || offer.validOn===asOf) && !['unavailable','out-of-stock','sold-out'].includes(offer.availability);
 }).sort((a,b)=>Number(b.id===venue.featuredOfferId)-Number(a.id===venue.featuredOfferId))]));
 return deduplicatePlaces(data.places||[]).map(place=>{
  const matched=venues.filter(venue=>venue.placeId&&place.sourceIds.includes(venue.placeId));
  const prices=matched.flatMap(venue=>byVenue.get(venue));
  const nameMatches=search.matchesText([place.name,...matched.map(venue=>venue.name)].join(' '));
  const dishMatches=matched.some(venue=>venue.dishKeywords?.some(dish=>search.matchesText(dish)));
  const visibleOffers=prices.map(offer=>({offer,rank:search.rank(offer,{includeDetails:false})}))
   .filter(({rank})=>rank>0||nameMatches).sort((a,b)=>b.rank-a.rank).map(({offer})=>offer);
  return {...place,distanceKm:distanceKm(center,place),venues:matched,offers:visibleOffers,placeMatches:nameMatches||dishMatches};
 }).filter(place=>place.distanceKm<=radius&&matchesPlaceKind(kind,place.kind)&&
  (place.offers.length>0||place.placeMatches&&!onlyWithPrices))
  .sort((a,b)=>a.distanceKm-b.distanceKm||a.name.localeCompare(b.name,'de'));
}
export function validatePlaceDraft(input){
 const name=String(input?.name??'').trim(),note=String(input?.note??'').trim();
 const rawLat=String(input?.lat??'').trim(),rawLon=String(input?.lon??'').trim();
 if(!name||name.length>120)return {ok:false,error:'Bitte einen Namen mit höchstens 120 Zeichen angeben.'};
 if(!Object.hasOwn(placeKinds,input.kind))return {ok:false,error:'Bitte eine passende Ortsart auswählen.'};
 if(!rawLat||!rawLon)return {ok:false,error:'Bitte zuerst einen Pin auf der Karte setzen.'};
 const lat=Number(rawLat.replace(',','.')),lon=Number(rawLon.replace(',','.'));
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||(!input.location&&(lat< -20.55||lat> -19.95||lon<57.25||lon>57.90)))return {ok:false,error:'Der Pin muss im Mauritius-Pilot auf der Hauptinsel liegen.'};
 if(input.category!==undefined&&!['food','dining','activities','shopping'].includes(input.category))return {ok:false,error:'Ungültige Kategorie.'};
 if(note.length>500)return {ok:false,error:'Der Hinweis darf höchstens 500 Zeichen enthalten.'};
 return {ok:true,draft:{name,kind:input.kind,lat,lon,note,status:'private-unverified',country:input.location&&/^[a-z]{2}$/.test(input.country||'')?input.country:'mu',...(input.location?{location:input.location}:{}),...(input.cityId?{cityId:input.cityId}:{}),...(input.category?{category:input.category}:{})}};
}
