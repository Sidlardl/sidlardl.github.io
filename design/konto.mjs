import {cities,countries} from './reise-data.mjs';
import {resolveLanguage,languageLink} from './i18n.mjs';
import {accountText} from './konto-copy.mjs';
const $=id=>document.getElementById(id);
let saved;try{saved=localStorage.getItem('localwink-language-v1');}catch{}
let lang=resolveLanguage({search:location.search,saved}),csrf='',challenge='',email='',account=null,profile=null,busy=false,generation=0;
let noticeKey='loading',noticeValues={},rawError='',presenceExpiry;
const t=(key,values)=>accountText(key,lang,values);
function communityReturn(){
 const candidate=new URLSearchParams(location.search).get('zurueck');if(!candidate)return null;
 try{
  const next=new URL(candidate,location.href);
  const scope=new URL('community.html',location.href);
  return next.origin===scope.origin&&next.pathname===scope.pathname&&!next.username&&!next.password?next.href:null;
 }catch{return null;}
}

function notice(key='',values={}){noticeKey=key;noticeValues=values;rawError='';$('notice').textContent=key?t(key,values):'';}
function lock(value){busy=value;for(const button of document.querySelectorAll('button'))button.disabled=value;}
function applyLanguage(){
 document.documentElement.lang=lang;document.title='LocalWink · '+t('yourArea');$('language').value=lang;
 for(const node of document.querySelectorAll('[data-copy]'))node.textContent=t(node.dataset.copy);
 for(const [id,path]of [['community-link','community.html'],['profile-legal','datenschutz.html'],['footer-home','leicht.html'],['notes-link','notizen.html'],['contributions','meine-beitraege.html']])$(id).href=languageLink(path,lang,location.href);
 document.querySelector('.brand').href=languageLink('leicht.html',lang,location.href);
 document.querySelector('.account-links').setAttribute('aria-label',t('yourArea'));
 $('notice').textContent=rawError|| (noticeKey?t(noticeKey,noticeValues):'');
 $('sent-to').textContent=email?t('sent',{email}):'';
 $('provider-status').textContent=profile?t(profile.status)+(profile.reviewNote?' '+profile.reviewNote:''):'';
 const current=$('business-city').value;
 $('business-city').replaceChildren(new Option(t('chooseCity'),''));
 for(const city of cities){const country=countries.find(c=>c.id===city.country);$('business-city').append(new Option(city.name+' · '+(country?.name||city.country),city.id));}
 $('business-city').value=current;
}
async function api(path,{method='GET',body}={}){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 try{
  const response=await fetch(path,{method,credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal,headers:{'Accept-Language':lang,...(body?{'Content-Type':'application/json'}:{}),...(method!=='GET'?{'X-CSRF-Token':csrf}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok){const error=new Error(typeof data.detail==='string'?data.detail:t('network'));error.status=response.status;throw error;}
  return data;
 }finally{clearTimeout(timer);}
}
async function refreshPresence(){
 clearTimeout(presenceExpiry);
 const button=$('profile-revoke-presence');
 const owner=account?.id,run=generation;
 if(!owner){button.hidden=true;return;}
 try{
  const {presence}=await api('/api/social/presence');
  if(account?.id!==owner||run!==generation)return;
  button.hidden=!presence;
  if(presence)presenceExpiry=setTimeout(()=>{button.hidden=true;},Math.max(0,presence.expires*1000-Date.now()+30));
 }catch{}
}
$('profile-revoke-presence').addEventListener('click',()=>action(async valid=>{
 await api('/api/social/presence',{method:'DELETE'});
 if(valid()){clearTimeout(presenceExpiry);$('profile-revoke-presence').hidden=true;notice('presenceStopped');}
}));
function render(data){
 account=data.account;profile=data.provider;csrf=data.csrf||csrf;
 $('signin').hidden=!!account||!data.loginConfigured;$('member').hidden=!account;$('contributions').hidden=false;
 if(account){$('identity').textContent=account.email;$('adoption').hidden=!(data.deviceContributions>0);$('business-name').value=profile?.name||'';$('business-city').value=profile?.cityId||'';$('business-website').value=profile?.website||'';if(profile)$('business').open=true;notice('');}
 else{ $('email-form').hidden=false;$('code-form').hidden=true;notice(data.loginConfigured?'':'notConfigured');}
 applyLanguage();
 refreshPresence();
}
async function refresh(){
 const run=++generation;lock(true);$('member').hidden=true;$('signin').hidden=true;$('retry').hidden=true;notice('loading');
 try{
  const data=await api('/api/account');if(run!==generation)return;
  if(!data.account&&data.loginConfigured){const session=await api('/api/session',{method:'POST'});if(run!==generation)return;csrf=session.csrf;}
  render(data);
 }catch(error){
  if(run!==generation)return;
  if(error.status===404){try{const health=await api('/api/health');if(run!==generation)return;if(health.mode==='public-readonly-preview'){notice('readonly');return;}}catch{}}
  rawError=error.message||t('network');$('notice').textContent=rawError;$('retry').hidden=false;
 }finally{if(run===generation)lock(false);}
}
async function action(work){
 if(busy)return;const run=++generation;lock(true);notice('working');
 try{await work(()=>run===generation);}catch(error){if(run!==generation)return;rawError=error.message||t('network');$('notice').textContent=rawError;}
 finally{if(run===generation)lock(false);}
}
$('email-form').addEventListener('submit',event=>{event.preventDefault();action(async valid=>{
 const requested=$('email').value.trim(),data=await api('/api/auth/request-code',{method:'POST',body:{email:requested}});if(!valid())return;
 email=requested;challenge=data.challenge;$('email-form').hidden=true;$('code-form').hidden=false;$('code').value='';notice('');applyLanguage();$('code').focus();
});});
$('code-form').addEventListener('submit',event=>{event.preventDefault();action(async valid=>{
 const data=await api('/api/auth/verify-code',{method:'POST',body:{challenge,code:$('code').value.trim()}});if(!valid())return;
 csrf=data.csrf;challenge='';$('code').value='';const current=await api('/api/account');
 if(!valid())return;
 const next=current.account&&communityReturn();
 if(next)location.assign(next);else render(current);
});});
$('change-email').addEventListener('click',()=>{if(busy)return;challenge='';$('code').value='';$('email-form').hidden=false;$('code-form').hidden=true;notice('');$('email').focus();});
$('logout').addEventListener('click',()=>action(async valid=>{
 await api('/api/auth/logout',{method:'POST'});if(!valid())return;account=null;profile=null;csrf='';email='';$('email').value='';$('member').hidden=true;
 const session=await api('/api/session',{method:'POST'});if(!valid())return;csrf=session.csrf;const current=await api('/api/account');if(valid())render(current);
}));
$('provider-form').addEventListener('submit',event=>{event.preventDefault();action(async valid=>{
 const result=await api('/api/account/provider',{method:'PUT',body:{name:$('business-name').value.trim(),cityId:$('business-city').value,website:$('business-website').value.trim()}});if(!valid())return;
 account=result.account;profile=result.provider;notice('saved');applyLanguage();
});});
$('adopt').addEventListener('click',()=>action(async valid=>{
 const result=await api('/api/account/adopt-device',{method:'POST',body:{confirm:true}});if(!valid())return;
 $('adoption').hidden=!result.remaining;notice(result.remaining?'remaining':'adopted');
}));
$('retry').addEventListener('click',refresh);
$('language').addEventListener('change',()=>{lang=$('language').value==='en'?'en':'de';try{localStorage.setItem('localwink-language-v1',lang);}catch{}const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url);applyLanguage();});
window.addEventListener('pagehide',()=>{generation++;$('member').hidden=true;});
window.addEventListener('pageshow',event=>{if(event.persisted)refresh();});
window.addEventListener('focus',refreshPresence);
applyLanguage();refresh();
