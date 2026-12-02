// Explicit server submission is separate from all private device stores/backups.
export function submissionPayload({values,location,photo,currency,requestId}){
 return {requestId,mode:values.mode,cityId:values.cityId,category:values.category,
  name:values.name,amount:values.mode==='price'?String(values.amount).trim().replace(',','.'):null,
  currency,unit:values.unit||'',date:values.date,shop:values.shop||'',note:values.note||'',
  location:location||null,photo:photo?.dataUrl||null,consent:true};
}
const clientMessages={
 de:{parse:'Die Verbindung ist noch nicht verfügbar. Dein privater Entwurf bleibt erhalten.',
  network:'Verbindung nicht verfügbar. Dein privater Entwurf bleibt erhalten.',
  validation:'Bitte Angaben prüfen und erneut versuchen.',timeout:'Die Verbindung dauert zu lange. Bitte erneut versuchen.',
  session:'Verbindung konnte nicht geschützt werden.'},
 en:{parse:'The connection is not available yet. Your private draft is preserved.',
  network:'Connection unavailable. Your private draft is preserved.',
  validation:'Please check your details and try again.',timeout:'The connection is taking too long. Please try again.',
  session:'The connection could not be secured.'}
};
function uiLanguage(){return globalThis.document?.documentElement?.lang?.toLowerCase().split('-')[0]==='en'?'en':'de';}
export function createContributionClient(fetcher=(...args)=>fetch(...args)){
 let csrf=null;
 async function request(path,{method='GET',body,admin,write=false}={}){
  const language=admin||path.startsWith('admin/')?'de':uiLanguage(),messages=clientMessages[language];
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  try{
   let response;
   try{response=await fetcher('/api/'+path,{method,credentials:'same-origin',cache:'no-store',signal:controller.signal,
    headers:{'Accept-Language':language,...(body?{'Content-Type':'application/json'}:{}),...(write&&csrf?{'X-CSRF-Token':csrf}:{}),...(admin?{Authorization:'Bearer '+admin}:{})},
    ...(body?{body:JSON.stringify(body)}:{})});
   }catch(error){throw new Error(error.name==='AbortError'?messages.timeout:messages.network);}
   let data;try{data=await response.json();}catch(error){throw new Error(error.name==='AbortError'?messages.timeout:messages.parse);}
   if(!response.ok)throw new Error(typeof data?.detail==='string'?data.detail:messages.validation);
   return data;
  }finally{clearTimeout(timer);}
 }
 async function session(){if(!csrf){const data=await request('session',{method:'POST'});if(typeof data?.csrf!=='string')throw new Error(clientMessages[uiLanguage()].session);csrf=data.csrf;}return csrf;}
 async function mutate(path,body,method='POST'){await session();return request(path,{method,body,write:true});}
 return {request,session,submit:payload=>mutate('contributions',payload),
  remove:id=>mutate('contributions/'+encodeURIComponent(id),undefined,'DELETE'),
  appeal:id=>mutate('contributions/'+encodeURIComponent(id)+'/appeal'),
  report:(id,reason)=>mutate('contributions/'+encodeURIComponent(id)+'/report',{reason})};
}
export const contributionClient=createContributionClient();
