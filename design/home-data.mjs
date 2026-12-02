import {countries,cities} from './destinations-data.mjs';
import {distanceKm} from './places-model.mjs';

// DRV / FUR Reiseanalyse 2026. Country shares, not city ranks.
export const homeRanking={
  "travelYear": 2025,
  "publicationYear": 2026,
  "minimumDays": 5,
  "sourceUrl": "https://www.drv.de/themen/reisen-in-zahlen/destinationen.html",
  "chartUrl": "https://www.drv.de/fileadmin/user_upload/Beliebteste_Urlaubsreiseziele.jpg",
  "methodUrl": "https://www.deutschertourismusverband.de/fileadmin/user_upload/Footer/Presse/2026/DTV_ZDF2026.pdf",
  "population": "German-speaking residents in Germany aged 14 and over",
  "measure": "holiday trips, not unique visitors",
  "rounding": "Poland and Denmark both 2.3%; retain source display order without claiming an exact tie-break"
};
export const featuredDestinations=[
  {
    "countryId": "de",
    "share": 22.2,
    "image": "berlin-unsplash-real"
  },
  {
    "countryId": "es",
    "share": 15,
    "image": "palma-unsplash-real"
  },
  {
    "countryId": "tr",
    "share": 7.8,
    "image": "istanbul-unsplash-real"
  },
  {
    "countryId": "it",
    "share": 7.7,
    "image": "rome-licensed-photo"
  },
  {
    "countryId": "gr",
    "share": 5.6,
    "image": "athens-licensed-photo"
  },
  {
    "countryId": "at",
    "share": 4.4,
    "image": "vienna-licensed-photo"
  },
  {
    "countryId": "hr",
    "share": 4.3,
    "image": "split-licensed-photo"
  },
  {
    "countryId": "fr",
    "share": 3.1,
    "image": "paris-licensed-photo"
  },
  {
    "countryId": "pl",
    "share": 2.3,
    "image": "krakow-licensed-photo"
  },
  {
    "countryId": "dk",
    "share": 2.3,
    "image": "copenhagen-licensed-photo"
  }
];
export function countryDestinations(countryId){return cities.filter(c=>c.country===countryId);}

export function resolveHomeRoute(params){
 const city=cities.find(c=>c.id===params.get('ort'));
 if(city)return {cityId:city.id,countryId:city.country};
 const country=countries.find(c=>c.id===params.get('land'));
 return {cityId:null,countryId:country?.id||null};
}

// Select only known travel destinations from the browser's position.
export function nearbyDestinationChoices(coords,centers){
  if(!Number.isFinite(coords?.accuracy)||coords.accuracy<0||coords.accuracy>10_000||
     !Number.isFinite(coords.latitude)||!Number.isFinite(coords.longitude)){
    return {status:'imprecise',choices:[]};
  }
  const point={lat:coords.latitude,lon:coords.longitude};
  const choices=cities.map(city=>({city,distance:distanceKm(point,centers[city.id])}))
    .filter(value=>value.distance<=35).sort((a,b)=>a.distance-b.distance).slice(0,4);
  const [nearest,next]=choices, uncertainty=coords.accuracy/1000;
  const clear=nearest&&nearest.distance+uncertainty<=12&&(!next||next.distance-nearest.distance>3+2*uncertainty);
  return {status:choices.length?'found':'empty',choices,direct:clear?nearest.city.id:null};
}

export async function requestNearbyDestinations(geolocation,centers,{secureContext=true,isCurrent=()=>true}={}){
  if(!secureContext)return {status:'insecure',choices:[]};
  if(!geolocation)return {status:'unavailable',choices:[]};

  const attempt=options=>new Promise((resolve,reject)=>{
    geolocation.getCurrentPosition(resolve,reject,options);
  }).then(({coords})=>nearbyDestinationChoices(coords,centers),error=>({
    status:error?.code===1||error?.name==='SecurityError'?'denied':error?.code===3?'timeout':'unavailable',
    choices:[]
  }));
  const first=await attempt({enableHighAccuracy:false,timeout:6000,maximumAge:60_000});
  if(!isCurrent()||!['timeout','unavailable','imprecise'].includes(first.status))return first;

  const second=await attempt({enableHighAccuracy:true,timeout:12000,maximumAge:0});
  if(first.status==='imprecise'&&['timeout','unavailable'].includes(second.status))return first;
  return second;
}
