import {climateDestinations} from './klima-data.mjs';
import {currentFact} from './finder-model.mjs';

function checkedForOneYear(day){
 const date=new Date(day+'T12:00:00Z');
 if(!Number.isFinite(+date))return null;
 date.setUTCFullYear(date.getUTCFullYear()+1);
 return date.toISOString().slice(0,10);
}

export function mergeClimateFacts(existing,destinations=climateDestinations,today=new Date().toISOString().slice(0,10)){
 const updatedCities=new Set();
 const facts=[];
 for(const [cityId,city] of Object.entries(destinations)){
  const series=city.series?.mean_daily_max;
  if(!Array.isArray(series?.values)||series.values.length!==12||!series.values.every(v=>Number.isFinite(v)&&v>=-60&&v<=65))continue;
  const {sourceUrl,sourceTitle,checkedOn,period,note,noteEn}=series;
  const deadline=checkedForOneYear(checkedOn);
  const reviewAfter=series.reviewAfter&&series.reviewAfter<deadline?series.reviewAfter:deadline;
  const metadata={cityId,kind:'climate',metric:'mean_daily_max',unit:'celsius',status:'approved',
   sourceUrl,sourceTitle,checkedOn,period,note,noteEn,reviewAfter};
  if(!currentFact(metadata,today))continue;
  updatedCities.add(cityId);
  series.values.forEach((value,i)=>facts.push({...metadata,month:i+1,value}));
 }
 const retained=existing.filter(f=>f.kind!=='climate'||f.metric!=='mean_daily_max'||!updatedCities.has(f.cityId));
 return [...retained,...facts];
}
