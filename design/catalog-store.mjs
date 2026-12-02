// Country packages are immutable and verified before any offer becomes visible.
export function createCatalogStore({index,initialOffers=[],fetcher=(...args)=>fetch(...args),crypto=globalThis.crypto,timeout=12000}={}){
 const offers=[...initialOffers],states=new Map(),pending=new Map();
 function status(country){return states.get(country)||'idle';}
 function load(country){
  if(pending.has(country))return pending.get(country);
  if(status(country)==='loaded')return Promise.resolve();
  const entry=Object.hasOwn(index,country)?index[country]:null;
  if(!/^[a-z]{2}$/.test(country)||!entry||entry.path!==`catalog/${country}-${entry.sha256?.slice(0,20)}.json`||!/^[a-f0-9]{64}$/.test(entry.sha256)||!Number.isSafeInteger(entry.size)||entry.size<1||entry.size>2000000||!Number.isSafeInteger(entry.count)||entry.count<0){
   states.set(country,'error');return Promise.reject(new Error('Ungültiges Länderpaket.'));
  }
  states.set(country,'loading');
  const task=(async()=>{
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
   try{
    const response=await fetcher(entry.path,{signal:controller.signal,credentials:'omit',redirect:'error',cache:'no-cache'});
    if(!response.ok)throw new Error('Länderpreise nicht erreichbar.');
    const buffer=await response.arrayBuffer();
    if(buffer.byteLength!==entry.size)throw new Error('Länderpreise unvollständig.');
    const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))].map(b=>b.toString(16).padStart(2,'0')).join('');
    if(digest!==entry.sha256)throw new Error('Länderpreise konnten nicht geprüft werden.');
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer));
    if(data.country!==country||!Array.isArray(data.offers)||data.offers.length!==entry.count)throw new Error('Länderpreise passen nicht zur Auswahl.');
    const ids=new Set(offers.map(o=>o.id));
    for(const offer of data.offers){
     if(!offer||offer.country!==country||typeof offer.id!=='string'||!offer.id||ids.has(offer.id))throw new Error('Länderpreise enthalten ungültige Einträge.');
     ids.add(offer.id);
    }
    offers.push(...data.offers);states.set(country,'loaded');
   }catch(error){states.set(country,'error');throw error;}
   finally{clearTimeout(timer);}
  })();
  pending.set(country,task);task.then(()=>pending.delete(country),()=>pending.delete(country));return task;
 }
 return {offers,status,load};
}
