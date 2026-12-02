const pointsByAction={report:10,correction:5,confirm:2};
const levels=[
 {min:0,de:'Neuling',en:'Newcomer'}, {min:100,de:'Entdecker',en:'Explorer'},
 {min:300,de:'Insider',en:'Insider'}, {min:600,de:'Local',en:'Local'},
 {min:1000,de:'Legende',en:'Legend'}
];
const badges=[
 {id:'first',goal:1,de:'Erster Zwinker',en:'First wink',icon:'i-plus'},
 {id:'confirm',goal:35,de:'Bestätiger',en:'Verifier',icon:'i-check'},
 {id:'correction',goal:10,de:'Korrektor',en:'Proofreader',icon:'i-edit'},
 {id:'coffee',goal:5,de:'Kaffee-Kenner',en:'Coffee expert',icon:'c-kaffee'},
 {id:'above',goal:3,de:'Spannen-Scout',en:'Price scout',icon:'i-tag'},
 {id:'streak',goal:7,de:'7-Tage-Serie',en:'7-day streak',icon:'i-clock'},
 {id:'deal',goal:1,de:'Deal-Jäger',en:'Deal hunter',icon:'i-gift'},
 {id:'night',goal:1,de:'Nachteule',en:'Night owl',icon:'i-moon'},
 {id:'city',goal:20,de:'Stadt-Insider',en:'City insider',icon:'i-globe'}
];
const validDate=value=>{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const date=new Date(value+'T12:00:00Z');
 return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value;
};
function safeAction(event){
 if(!event||typeof event.id!=='string'||!event.id||event.id.length>280||
  !Object.hasOwn(pointsByAction,event.type)||!validDate(event.day)||
  typeof event.cityId!=='string'||!event.cityId||event.cityId.length>80)return null;
 return {id:event.id,type:event.type,day:event.day,cityId:event.cityId,
  coffee:event.coffee===true,above:event.above===true,night:event.night===true};
}
export function readMapActions(json){
 try{
  const values=JSON.parse(json);
  if(!Array.isArray(values))return [];
  const entries=new Map();
  for(const candidate of values){
   const event=safeAction(candidate);
   if(event&&!entries.has(event.id))entries.set(event.id,event);
  }
  return [...entries.values()];
 }catch{return [];}
}
export function recordMapAction(events,candidate){
 const event=safeAction(candidate);
 return event&&!events.some(item=>item.id===event.id)?[...events,event]:events;
}
export function mapProgress(events){
 const counts={report:0,correction:0,confirm:0};
 const cities=new Map(),days=new Set();
 let points=0,coffee=0,above=0,night=0,city=0;
 for(const event of events){
  points+=pointsByAction[event.type];
  counts[event.type]++;
  if(event.coffee)coffee++;
  if(event.above)above++;
  if(event.night)night++;
  days.add(Date.parse(event.day+'T12:00:00Z')/86400000);
  const cityCount=(cities.get(event.cityId)||0)+1;
  cities.set(event.cityId,cityCount);
  city=Math.max(city,cityCount);
 }
 let streak=0,run=0,previous=-Infinity;
 for(const day of [...days].sort((a,b)=>a-b)){
  run=day===previous+1?run+1:1;
  previous=day;
  streak=Math.max(streak,run);
 }
 const values={...counts,first:counts.report+counts.correction,coffee,above,streak,deal:0,night,city};
 const level=levels.findLast(candidate=>candidate.min<=points);
 return {points,counts,level,next:levels.find(candidate=>candidate.min>points),
  badges:badges.map(badge=>({...badge,value:Math.min(badge.goal,values[badge.id])}))};
}
