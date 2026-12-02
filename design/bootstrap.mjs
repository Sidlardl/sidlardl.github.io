const status=document.getElementById('app-start');
const name=document.body.dataset.appModule;
const contribution=name==='beitrag.mjs'?new URL(location.href):null;
const retryKey='__lw_retry';
const clearRetry=()=>{
 if(!contribution?.searchParams.has(retryKey))return;
 const clean=new URL(location.href);
 clean.searchParams.delete(retryKey);
 history.replaceState(history.state,'',clean);
};
try{
 if(!['reise.mjs','orte.mjs','notizen.mjs','beitrag.mjs','meine-beitraege.mjs','verwaltung.mjs'].includes(name))throw Error('unknown page');
 await import('./'+name);document.body.dataset.appReady='true';if(status)status.hidden=true;clearRetry();
}catch(error){
 const importFailed=error?.name==='TypeError'&&/failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed/i.test(error.message);
 if(contribution&&importFailed&&navigator.onLine!==false&&!contribution.searchParams.has(retryKey)){
  contribution.searchParams.set(retryKey,'1');
  location.replace(contribution.href);
 }else{
  clearRetry();
  showError(error);
 }
}
function showError(error){
 console.error("LocalWink page initialization failed",error);
 if(status){status.replaceChildren(document.createTextNode('LocalWink konnte nicht vollständig geladen werden. Prüfe deine Verbindung. '));const button=document.createElement('button');button.type='button';button.className='text-button';button.textContent='Erneut laden';button.addEventListener('click',()=>location.reload());status.append(button);}
}
