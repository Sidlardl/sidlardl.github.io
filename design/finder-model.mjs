// Missing evidence is never false or zero.
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
export function currentFact(f,today){return f.status==='approved'&&day(today)&&day(f.checkedOn)&&day(f.reviewAfter)&&f.checkedOn<=today&&f.reviewAfter>=today&&/^https:\/\//.test(f.sourceUrl||'');}
const flightBound=v=>Number.isFinite(v)&&v>0?v:null;
export function evaluateDestination(cityId,facts,filters={},today=new Date().toISOString().slice(0,10)){
 const current=facts.filter(f=>f.cityId===cityId&&currentFact(f,today)&&(f.month==null||f.kind==='climate'||f.month===filters.month)),checks=[];
 function numeric(kind,enabled,select,predicate){
  if(!enabled)return;
  const rows=current.filter(f=>f.kind===kind&&select(f)&&typeof f.value==='number'&&Number.isFinite(f.value));
  const outcomes=rows.map(f=>predicate(f.value));
  checks.push({kind,status:!rows.length||outcomes.some(x=>x!==outcomes[0])?'unknown':outcomes[0]?'match':'excluded',facts:rows});
 }
 const minFlight=flightBound(filters.minFlight),maxFlight=flightBound(filters.maxFlight);
 numeric('flight',minFlight!==null||maxFlight!==null,f=>f.origin===filters.origin&&f.direct===true&&f.unit==='minutes'&&f.value>0,v=>(minFlight===null||v>=minFlight)&&(maxFlight===null||v<=maxFlight));
 numeric('climate',Number.isFinite(filters.minTemp)||Number.isFinite(filters.maxTemp),f=>Number.isInteger(filters.month)&&filters.month>=1&&filters.month<=12&&f.month===filters.month&&f.metric==='mean_daily_max'&&f.unit==='celsius'&&f.value>=-60&&f.value<=65,v=>(!Number.isFinite(filters.minTemp)||v>=filters.minTemp)&&(!Number.isFinite(filters.maxTemp)||v<=filters.maxTemp));
 for(const kind of ['family','halal'])if(filters[kind]){const rows=current.filter(f=>f.kind===kind&&f.value===true&&f.label);checks.push({kind,status:rows.length?'match':'unknown',facts:rows});}
 const status=!checks.length?'explore':checks.some(c=>c.status==='excluded')?'excluded':checks.some(c=>c.status==='unknown')?'unknown':'match';
 return {status,checks,facts:current.filter(f=>f.kind==='flight'?f.origin===filters.origin:f.kind==='climate'?f.month===filters.month:true)};
}
export function queryKey(f={}){return JSON.stringify({origin:/^[A-Z]{3}$/.test(f.origin||'')?f.origin:null,month:Number.isInteger(f.month)&&f.month>=1&&f.month<=12?f.month:null,minFlight:flightBound(f.minFlight),maxFlight:flightBound(f.maxFlight),minTemp:Number.isFinite(f.minTemp)?f.minTemp:null,maxTemp:Number.isFinite(f.maxTemp)?f.maxTemp:null,family:f.family===true,halal:f.halal===true});}
export function nearestAirport(lat,lon,airports){
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
 const rad=x=>x*Math.PI/180;
 return airports.filter(a=>Number.isFinite(a.lat)&&Number.isFinite(a.lon)).map(a=>{const h=Math.sin(rad(a.lat-lat)/2)**2+Math.cos(rad(lat))*Math.cos(rad(a.lat))*Math.sin(rad(a.lon-lon)/2)**2;return {...a,distanceKm:6371*2*Math.atan2(Math.sqrt(Math.min(1,h)),Math.sqrt(Math.max(0,1-h)))};}).sort((a,b)=>a.distanceKm-b.distanceKm)[0]||null;
}
// Group nearby pins into readable touch targets; membership is deterministic per zoom.
export function clusterPlaces(rows,project,size=48){
 const groups=[];
 for(const row of rows){const p=project(row);if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y))groups.push({rows:[row],x:p.x,y:p.y});}
 let merged=true;
 while(merged){merged=false;outer:for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){
  const a=groups[i],b=groups[j];if(Math.hypot(a.x-b.x,a.y-b.y)>=size)continue;
  const n=a.rows.length+b.rows.length;a.x=(a.x*a.rows.length+b.x*b.rows.length)/n;a.y=(a.y*a.rows.length+b.y*b.rows.length)/n;a.rows.push(...b.rows);groups.splice(j,1);merged=true;break outer;
 }}
 return groups.map(g=>g.rows);
}
