import {warmCatalogCache} from './catalog-model.mjs';
import {resolveLanguage,languageFor,languageLink,localeFor,translate} from './i18n.mjs';
import {offlineMessages} from './offline-messages.mjs';
let savedLanguage;try{savedLanguage=localStorage.getItem('localwink-language-v1');}catch{}
let language=resolveLanguage({search:location.search,saved:savedLanguage});
const t=(key,values)=>translate(offlineMessages,language,key,values);
const host=document.querySelector('footer');
const supported='serviceWorker' in navigator&&window.isSecureContext;
const details=document.querySelector('.offline-settings')||document.createElement('details');details.className='offline-settings';details.lang=language;
details.innerHTML='<summary data-offline-i18n="title"></summary><p class="offline-state" role="status"></p><div class="offline-actions"><button type="button" class="text-button" data-offline-save></button><button type="button" class="text-button" data-offline-remove hidden data-offline-i18n="remove"></button></div><p data-offline-i18n="explanation"></p><details class="offline-help"><summary data-offline-i18n="help"></summary><p data-offline-i18n="coverage"></p><p><strong data-offline-i18n="appTitle"></strong> <span data-offline-i18n="appHelp"></span></p><p data-offline-i18n="storageHelp"></p></details>';
if(!details.isConnected)host?.append(details);
const repair=document.createElement('p'),repairLink=document.createElement('a');repairLink.href='offline-recovery.html';repairLink.textContent=t('repair');repair.append(repairLink);details.querySelector('.offline-help').append(repair);
const message=details.querySelector('.offline-state'),save=details.querySelector('[data-offline-save]'),remove=details.querySelector('[data-offline-remove]');
const banner=document.createElement('div');banner.className='offline-banner';banner.setAttribute('role','status');banner.hidden=true;
const bannerText=document.createElement('span'),updateLink=document.createElement('a');updateLink.className='offline-update-link';updateLink.textContent=t('update');updateLink.hidden=true;
updateLink.href=new URL('../aktualisieren.html',location.href).href+'?return='+encodeURIComponent(location.pathname+location.search);
updateLink.addEventListener('click',event=>{
 if(document.querySelector('dialog[open],#discovery-form:not([hidden])')){
  event.preventDefault();setBanner('draftOpen');
 }
});
banner.append(bannerText,updateLink);document.querySelector('header')?.after(banner);
const mapNotice=document.createElement('p');mapNotice.className='offline-map-note';mapNotice.textContent=t('mapOffline');document.querySelector('#map-section')?.prepend(mapNotice);
let registration=null,busy=false,removing=false,messageState=null,bannerKey='offline';
function setBanner(key){bannerKey=key;bannerText.textContent=t(key);}
function renderMessage(){
 if(!messageState)return;
 const {key,values,countries}=messageState;
 const localized={...values};
 if(values.createdAt)localized.date=new Intl.DateTimeFormat(localeFor(language),{dateStyle:'medium',timeStyle:'short'}).format(new Date(values.createdAt));
 message.textContent=t(key,localized)+(countries===null?'':' '+t('countries',{count:countries}));
}
function setMessage(key,values={},countries=null){messageState={key,values,countries};renderMessage();}
function applyLanguage(){
 details.lang=language;banner.lang=language;mapNotice.lang=language;
 for(const node of details.querySelectorAll('[data-offline-i18n]'))node.textContent=t(node.dataset.offlineI18n);
 save.textContent=t(registration?'check':'save');remove.textContent=t('remove');
 repairLink.textContent=t('repair');repairLink.href=languageLink('offline-recovery.html',language,location.href);
 updateLink.textContent=t('update');
 updateLink.href=new URL('../aktualisieren.html',location.href).href+'?return='+encodeURIComponent(languageLink(location.pathname+location.search,language,location.href));
 mapNotice.textContent=t('mapOffline');setBanner(bannerKey);renderMessage();
}
window.addEventListener('localwink:languagechange',event=>{
 language=languageFor(event.detail?.language)||languageFor(document.documentElement.lang)||language;applyLanguage();
});
applyLanguage();
function connection(){
 const ready=Boolean(registration?.waiting)&&!removing;
 banner.hidden=navigator.onLine&&!ready;mapNotice.hidden=navigator.onLine;
 setBanner(ready?(navigator.onLine?'updateReady':'updateOffline'):'offline');
 updateLink.hidden=!ready||!navigator.onLine;
 save.disabled=busy||!supported||!navigator.onLine;
}
window.addEventListener('online',connection);window.addEventListener('offline',connection);connection();
function snapshot(worker,type='LOCALWINK_OFFLINE_STATUS'){return new Promise(resolve=>{
 if(!worker){resolve(null);return;}
 const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();resolve(null);},type==='LOCALWINK_STOP_MEDIA'?8000:2500);
 channel.port1.onmessage=event=>{clearTimeout(timer);channel.port1.close();resolve(event.data);};
 worker.postMessage({type},[channel.port2]);
});}
async function showState(){
 if(removing)return;
 connection();
 remove.hidden=!registration;save.textContent=t(registration?'check':'save');
 if(registration?.installing){setMessage('installing');return;}
 if(registration?.waiting){setMessage(navigator.onLine?'waiting':'waitingOffline');return;}
 if(registration?.active){
  const info=await snapshot(registration.active);
  const key=info?.complete===false?'incomplete':info?.complete&&info?.createdAt?'ready':'registered';
  setMessage(key,key==='ready'?{createdAt:info.createdAt}:{},info?.complete&&Array.isArray(info.savedCountries)?info.savedCountries.length:null);
 }else setMessage(supported?'empty':'unsupported');
}
function observe(reg){
 if(reg.scope!==new URL('./',location.href).href)throw new Error('Unexpected offline scope');
 registration=reg;
 const watch=()=>{const worker=reg.installing;if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='redundant'){busy=false;setMessage('redundant');connection();}else showState();});showState();};
 reg.addEventListener('updatefound',watch);watch();showState();
}
save.addEventListener('click',async()=>{
 busy=true;connection();setMessage('checking');
 try{if(registration)await registration.update();else observe(await navigator.serviceWorker.register('./offline-sw.js',{scope:'./',updateViaCache:'none'}));await showState();}
 catch{setMessage('downloadFailed');}
 finally{busy=false;connection();}
});
remove.addEventListener('click',async()=>{
 if(!registration)return;
 removing=true;save.disabled=true;remove.disabled=true;
 try{
  for(const worker of [registration.active,registration.waiting,registration.installing].filter(Boolean)){
   const info=await snapshot(worker);if(!info)throw new Error('Worker antwortet nicht.');
   if(info.supportsMediaStop&&!(await snapshot(worker,'LOCALWINK_STOP_MEDIA'))?.mediaStopped)throw new Error('Bildspeicher noch beschäftigt.');
  }
  await registration.unregister();
  // Only downloaded public assets; IndexedDB and localStorage are deliberately untouched.
  for(const key of await caches.keys())if(key.startsWith('localwink-offline-v1-'))await caches.delete(key);
  setMessage('removed');
  save.hidden=true;remove.hidden=true;
 }catch{removing=false;remove.disabled=false;connection();setMessage('removeFailed');}
});
if(supported){
 navigator.serviceWorker.addEventListener('controllerchange',async()=>{await warmCatalogCache();showState();});
 navigator.serviceWorker.getRegistration('./').then(reg=>{if(reg&&reg.scope===new URL('./',location.href).href&&[reg.active,reg.waiting,reg.installing].some(worker=>worker?.scriptURL===new URL('./offline-sw.js',location.href).href)){observe(reg);}else showState();}).catch(()=>{setMessage('unavailable');});
}else showState();
