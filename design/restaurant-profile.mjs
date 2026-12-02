import {restaurantVenues} from './restaurant-venues.mjs';

export function publicRestaurantLink(value){
 try{
  const url=new URL(value);
  return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;
 }catch{return null;}
}

export function restaurantProfile(place){
 const osm=/^([NW])([1-9][0-9]{0,15})$/.exec(place.id||'');
 const id=osm?(osm[1]==='N'?'point:':'area:')+osm[2]:place.id;
 const ids=new Set([id,...(place.sourceIds||[])]);
 const venue=place.venues?.[0]||restaurantVenues.find(record=>record.id===id||
  (record.placeId&&ids.has(record.placeId))||record.aliases?.some(alias=>ids.has(alias)));
 const record=venue||place;
 const node=/^point:([1-9][0-9]{0,15})$/.exec(id||'');
 const source=publicRestaurantLink(record.profileSource||record.dishSource||record.website||place.url||place.sourceUrl||
  (node?'https://www.openstreetmap.org/node/'+node[1]:null));
 return {name:record.name||place.name,address:record.address,phone:record.phone,hours:record.hours,
  checkedOn:record.checkedOn,typeLabels:record.typeLabels,dishes:record.dishKeywords||[],menu:publicRestaurantLink(record.originalMenu||record.menuUrl),
  offer:place.offers?.[0],source,website:publicRestaurantLink(record.website||place.website),
  dishSource:publicRestaurantLink(record.dishSource),venue};
}

export function restaurantRoute(place,profile=restaurantProfile(place)){
 const target=profile.address?[profile.name,profile.address].join(', '):place.lat+','+place.lon;
 return 'https://www.google.com/maps/dir/?'+new URLSearchParams({api:'1',destination:target});
}
