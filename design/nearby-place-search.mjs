import {distanceKm} from './places-model.mjs';

export const nearbyRadiusKm=3;

export function nearbyPlaceTerm(value){
 const term=value.trim().replace(/\s+/g,' ');
 return term.length>=3&&term.length<=70&&/^[\p{L}\p{M} ’'.,·-]+$/u.test(term)&&/\p{L}/u.test(term)?term:'';
}

export function nearbyPlaceQuery(value,city){
 return nearbyPlaceTerm(value)?nearbyPlaceTerm(value+', '+city):'';
}

export async function searchNearbyPlaces(query,center,{lang,signal,radius=nearbyRadiusKm,category,known=[],geographic=false}){
 const area=geographic?{lat:center.lat,lon:center.lon,radius}:null;
 const response=await fetch('/api/places/search',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(area?{query,lang,category,area}:{query,lang}),
  signal:AbortSignal.any([signal,AbortSignal.timeout(7000)]),
  credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'
 });
 if(!response.ok)throw Error('Place lookup unavailable');
 const {places}=await response.json();
 const matches=[...known];
 const entities={N:'node',W:'way',R:'relation'};
 for(const place of places){
  const id=typeof place?.id==='string'&&/^[NWR][1-9][0-9]{0,15}$/.exec(place.id)?.[0];
  if(!id||typeof place.name!=='string'||!place.name.trim()||!['dining','shopping','attraction'].includes(place.category)||
   category&&place.category!==category)continue;
  const point={lat:place.latitude,lon:place.longitude};
  if(![point.lat,point.lon].every(Number.isFinite))continue;
  const distance=distanceKm(center,point);
  if(distance>radius||matches.some(match=>match.id===id||
   match.name.localeCompare(place.name,lang,{sensitivity:'base'})===0&&distanceKm(match,point)<0.08))continue;
  const url='https://www.openstreetmap.org/'+entities[id[0]]+'/'+id.slice(1);
  matches.push({...point,id,name:place.name,distanceKm:distance,url});
 }
 return matches.sort((a,b)=>a.distanceKm-b.distanceKm);
}
