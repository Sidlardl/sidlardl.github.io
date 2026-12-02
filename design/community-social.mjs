import {cities,countries} from './destinations-data.mjs';
import {destinationCenters} from './destination-centers.mjs';
import {requestNearbyDestinations} from './home-data.mjs';
import {createLightLanguage} from './leicht-language.mjs';
import {contributionClient as api} from './contribution-api.mjs';

const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const selectedPlace=query.get('platz')||'';
const L=createLightLanguage({cities,countries});
const lang=L.language;
const en=lang==='en';
const tr=(de,english)=>en?english:de;
const topics=new Map([
 ['planning',tr('Reiseplanung','Trip planning')],['food',tr('Essen','Food')],
 ['activities',tr('Aktivitäten','Activities')],['family',tr('Familie','Family')],
 ['transport',tr('Transport','Transport')]
]);
const names=new Map(cities.map(city=>[city.id,L.city(city.id)]));
const orderedCities=[...cities].sort((a,b)=>names.get(a.id).localeCompare(names.get(b.id),lang));
const copy={
 skip:'Skip to content',profile:'My profile',community:'Community',intro:'Questions and tips for your next trip.',
 newPost:'Write a post',presence:'Here now',all:'Explore',following:'Following',saved:'Saved',city:'Place',topic:'Topic',
 more:'Show more',yourCommunity:'Your community profile',editName:'Edit display name',badges:'Your travel stamps',
 yourPosts:'Your posts',shareFind:'Share a price or place',privacy:'Privacy',
 supporters:'Top 10 contributors',last30Days:'Last 30 days',
 supporterBasis:'Approved reviews, posts and price updates count once each.',
 supporterOptIn:'Show me in the top 10',
 supporterSettingNote:'Display name and contribution counts only. You can turn this off anytime.'
};
document.documentElement.lang=lang;
for(const element of document.querySelectorAll('[data-text]'))if(en)element.textContent=copy[element.dataset.text];
$('sheet-close').setAttribute('aria-label',tr('Schließen','Close'));
$('scope').setAttribute('aria-label',tr('Community-Ansicht','Community view'));
$('back').href='konto.html?lang='+lang;
$('privacy').href='datenschutz.html?lang='+lang+'#community';
const other=new URL(location.href);
other.searchParams.set('lang',en?'de':'en');
$('lang').href=other.href;$('lang').textContent=en?'Deutsch':'English';$('lang').lang=en?'de':'en';
document.querySelector('.brand').href='leicht.html?lang='+lang;

const state={
 city:names.has(query.get('ort'))?query.get('ort'):'',topic:topics.has(query.get('thema'))?query.get('thema'):'',
 activity:/^[\w-]{1,120}$/.test(query.get('aktivitaet')||'')?query.get('aktivitaet'):'',
 scope:'all',offset:0,version:0,mine:null,signed:false,available:true,
 posts:[],presence:[],activityName:'',place:null,more:false,openThreads:new Set(),seenProfile:false
};
let saving=false,expiryTimer,peopleExpiry,supporterRequest=0;
$('supporter-list').setAttribute('aria-label',tr('Rangliste','Leaderboard'));
function el(tag,props={},...children){
 const node=document.createElement(tag);
 for(const [key,value] of Object.entries(props))if(value!=null)node.setAttribute(key,String(value));
 for(const child of children.flat())if(child!=null)node.append(child);
 return node;
}
function button(label,act,kind='social-quiet',pressed=null){
 const node=el('button',{type:'button',class:kind,'aria-pressed':pressed},label);
 node.addEventListener('click',act);
 return node;
}
function show(message=''){ $('status').textContent=message; }
function path(value){return encodeURIComponent(value);}
function cityOptions(empty){
 return [[ '',empty],...orderedCities.map(city=>{
  const country=countries.find(c=>c.id===city.country);
  return [city.id,names.get(city.id)+(country?' · '+L.country(country.id):'')];
 })];
}
function options(entries){return Array.from(entries,([value,label])=>el('option',{value},label));}
function field(name,control){return el('label',{},el('span',{},name),control);}
const anyPlace=tr('Alle Orte','All places'),anyTopic=tr('Alle Themen','All topics');
const activityLabel=tr('Beiträge zu dieser Aktivität','Posts about this activity');
const time=date=>new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'short'}).format(new Date(date*1000));
const dateFormat=new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeZone:'UTC'});
const starText=value=>tr(value+' von 5 Sternen',value+' out of 5 stars');
const reviewText=tr('Bewertung schreiben','Write a review');
if(selectedPlace){
 $('scope').hidden=true;
 $('city').closest('.social-filters').hidden=true;
 $('presence-control').hidden=true;
 $('compose').textContent=reviewText;
 $('title').textContent=tr('Bewertungen','Reviews');
 $('title').nextElementSibling.textContent='';
 $('back').href='orte.html?'+new URLSearchParams({ort:state.city,ansicht:'karte',platz:selectedPlace,lang});
 $('back').textContent=tr('Zur Ortskarte','Back to the map');
}
const savedName=tr('Speichern','Save'),helpfulName=tr('Hilfreich','Helpful');
$('city').replaceChildren(...options(cityOptions(anyPlace)));$('city').value=state.city;
$('topic').replaceChildren(...options([['',anyTopic],...topics]));$('topic').value=state.topic;
$('title').textContent=state.city&&!state.activity?tr('Community · ','Community · ')+names.get(state.city):tr('Community','Community');

function dialog(title,content){
 $('sheet-title').textContent=title;
 $('sheet-body').replaceChildren(content);
 $('sheet-error').textContent='';
 if(!$('sheet').open)$('sheet').showModal();
}
$('sheet-close').addEventListener('click',()=>{if(!saving)$('sheet').close();});
$('sheet').addEventListener('cancel',event=>{if(saving)event.preventDefault();});
function unavailable(){
 dialog(tr('Community','Community'),el('p',{},tr('Die Community ist in dieser Vorschau noch nicht verbunden.',
    'The community is not connected on this preview.')));
}
function signIn(){
 const back=new URL(location.href);
 if(selectedPlace)back.searchParams.set('schreiben','1');
 const signin=new URL('konto.html',back);
 signin.searchParams.set('lang',lang);
 signin.searchParams.set('zurueck',back.pathname+back.search);
 dialog(tr('Anmelden','Sign in'),el('div',{class:'social-form'},
  el('p',{},tr('Mit einem Konto kannst du Fragen stellen, Tipps geben und Beiträgen folgen.',
          'Sign in to ask questions, share tips and follow updates.')),
  el('a',{href:signin.href,class:'social-primary'},tr('Zum Profil','Go to profile'))));
}
function requireMember(next){
 if(!state.available){unavailable();return;}
 if(!state.signed){signIn();return;}
 if(!state.mine?.profile){editName(next);return;}
 next();
}
async function mutate(route,body,method){
 await api.session();
 return api.request(route,{method,body,write:true});
}
async function loadMine(){
 if(!state.signed)return;
 state.mine=await api.request('social/mine');
 renderMine();
}
function form(submit,fields,commit,message,after){
 const submitButton=el('button',{class:'social-primary',type:'submit'},submit);
 const formEl=el('form',{class:'social-form'},fields,submitButton);
 formEl.addEventListener('submit',async event=>{
  event.preventDefault();
  if(saving)return;
  saving=true;$('sheet-close').disabled=true;submitButton.disabled=true;$('sheet-error').textContent='';
  try{
   await commit();
   if(after){after();return;}
   $('sheet').close();
   show(message);
  }catch(error){$('sheet-error').textContent=error.message;}
  finally{saving=false;$('sheet-close').disabled=false;submitButton.disabled=false;}
 });
 return formEl;
}
function editName(after){
 const input=el('input',{type:'text',required:true,maxlength:32,minlength:2,autocomplete:'nickname',
  value:state.mine?.profile?.name||''});
 dialog(tr('Öffentlicher Profilname','Public display name'),form(
  tr('Speichern','Save'),[field(tr('Profilname','Display name'),input),
   el('p',{},tr('Dieser Name steht an deinen freigegebenen Beiträgen und am freiwilligen Ortsstatus.',
    'This name appears on your approved posts and optional location status.'))],
  async()=>{await mutate('social/profile',{name:input.value},'PUT');await loadMine();},
  tr('Profilname gespeichert.','Display name saved.'),after));
}
function ratingControl(){
 const fieldset=el('fieldset',{class:'social-star-field'},el('legend',{},tr('Sterne','Stars')));
 const choices=el('div',{class:'social-star-choices'});
 const inputs=[];
 for(let value=1;value<=5;value++){
  const input=el('input',{type:'radio',name:'rating',value,required:true});
  const label=el('label',{class:'social-star'},input,el('span',{'aria-hidden':'true'},'☆'),el('span',{class:'sr-only'},starText(value)));
  inputs.push(input);choices.append(label);
 }
 choices.addEventListener('change',()=>{
  const number=Number(inputs.find(input=>input.checked)?.value);
  [...choices.children].forEach((label,index)=>{
   label.classList.toggle('is-filled',index<number);
   label.querySelector('[aria-hidden]').textContent=index<number?'★':'☆';
  });
 });
 fieldset.append(choices);
 return {fieldset,value:()=>Number(inputs.find(input=>input.checked)?.value)};
}
function compose(parent=null){
 const review=Boolean(!parent&&selectedPlace&&state.place);
 const headline=parent?tr('Antwort schreiben','Write a reply'):review?reviewText:tr('Beitrag schreiben','Write a post');
 const kind=el('select',{},options([['question',tr('Frage','Question')],['tip',tr('Tipp','Tip')]]));
 const place=el('select',{},options(cityOptions(tr('Ohne Ortsangabe','No location'))));place.value=state.city;
 const theme=el('select',{},options(topics));theme.value=state.activity?'activities':state.topic||'planning';
 const body=el('textarea',{maxlength:600,minlength:3,required:true,rows:4});
 const photos=state.mine?.photos||[];
 const photo=el('select',{},options([['',tr('Ohne Foto','No photo')],...photos.map(item=>[item.id,item.name])]));
 const consent=el('p',{},tr('Nach Prüfung ist dein Beitrag auch für Gäste sichtbar.',
                                  'After review, guests can read your post.'));
 const stars=review?ratingControl():null;
 const fields=parent?[]:review?[el('strong',{},state.place.name),stars.fieldset]:state.activity?[field(tr('Art','Type'),kind),el('p',{},activityLabel)]:[
  field(tr('Art','Type'),kind),el('div',{class:'social-form-row'},field(tr('Thema','Topic'),theme),field(tr('Ort · optional','Location · optional'),place))
 ];
 fields.push(field(parent?tr('Deine Antwort','Your reply'):review?tr('Deine Erfahrung','Your experience'):tr('Dein Beitrag','Your post'),body));
 if(!parent&&photos.length)fields.push(field(tr('Geprüftes Foto · optional','Approved photo · optional'),photo));
 fields.push(consent);
 const id=crypto.randomUUID();
 dialog(headline,form(tr('Zur Prüfung einreichen','Submit for review'),fields,async()=>{
  const payload=parent?{kind:'reply',parentId:parent.id,text:body.value}:review?{
   kind:'review',text:body.value,cityId:state.city,placeId:selectedPlace,rating:stars.value(),photoId:photo.value||null
  }:{
   kind:kind.value,text:body.value,topic:theme.value,cityId:place.value||null,activityId:state.activity||null,
   photoId:photo.value||null
  };
  await mutate('social/posts/'+id,payload,'PUT');
  await loadMine();
 },tr('Eingereicht. Der Beitrag erscheint nach der Freigabe.','Submitted. The post appears after approval.')));
}
function presenceDialog(){
 const place=el('select',{required:true},options(cityOptions(tr('Stadt wählen','Choose a city'))));place.value=state.city;
 const theme=el('select',{},options([['',tr('Ohne Thema','No topic')],...topics]));theme.value=state.topic;
 const checkbox=el('input',{type:'checkbox',required:true});
 const sharePreview=el('p',{class:'social-share-preview'});
 const updatePreview=()=>{
  sharePreview.textContent=[state.mine.profile.name,names.get(place.value),topics.get(theme.value)].filter(Boolean).join(' · ');
 };
 for(const selector of [place,theme])selector.addEventListener('change',updatePreview);
 updatePreview();
 const locationStatus=el('p',{role:'status'});
 const locate=button(tr('Meinen Ort finden','Find my city'),async()=>{
  locate.disabled=true;locationStatus.textContent=tr('Suche läuft …','Finding your city…');
  try{
   const result=await requestNearbyDestinations(navigator.geolocation,destinationCenters,{secureContext:window.isSecureContext});
   if(result.direct){place.value=result.direct;updatePreview();locationStatus.textContent=tr('Bitte prüfe die vorgeschlagene Stadt.','Please check the suggested city.');}
   else locationStatus.textContent=tr('Wähle deine Stadt in der Liste.','Choose your city from the list.');
  }finally{locate.disabled=false;}
 },'social-control');
 const formLabel=el('label',{class:'social-consent'},checkbox,
  tr('Ich möchte meine gewählte Stadt öffentlich teilen.','I want to share my selected city publicly.'));
 const notice=el('p',{},tr(
  'Auch Gäste sehen deinen Profilnamen, deine Stadt und dein ausgewähltes Thema. Die Freigabe endet nach 48 Stunden. Du kannst sie jederzeit beenden.',
  'Guests can see your display name, city and selected topic. Sharing ends after 48 hours and can be stopped any time.'));
 dialog(tr('Gerade vor Ort','Here now'),form(tr('Jetzt teilen','Share now'),[
  field(tr('Stadt','City'),place),locate,locationStatus,field(tr('Thema · optional','Topic · optional'),theme),
  sharePreview,notice,formLabel,el('a',{href:$('privacy').href},tr('Datenschutz','Privacy'))],
  async()=>{await mutate('social/presence',{cityId:place.value,topic:theme.value||null,consent:checkbox.checked},'PUT');
    await loadMine();await loadFeed();},
  tr('Dein Ortsstatus ist sichtbar.','Your location status is visible.')));
}
async function action(work){
 try{await work();}catch(error){show(error.message);}
}
async function revoke(){
 const control=$('presence-control');
 control.disabled=true;
 try{
  await mutate('social/presence',undefined,'DELETE');
  state.mine.presence=null;
  renderMine();
  renderPeople();
  show(tr('Die Freigabe ist beendet.','Location sharing ended.'));
  await loadFeed();
 }finally{control.disabled=false;}
}
$('compose').addEventListener('click',()=>{if(!selectedPlace||state.place)requireMember(()=>compose());else if(!state.available)unavailable();});
$('edit-name').addEventListener('click',()=>{if(state.signed)editName();});
$('presence-control').addEventListener('click',()=>{
 if(state.mine?.presence)action(revoke);
 else requireMember(presenceDialog);
});

function follows(kind,target){return Boolean(state.mine?.follows.some(item=>item.kind===kind&&item.target===target));}
function followButton(kind,target,label){
 const on=follows(kind,target);
 const control=button(on?tr('Gefolgt','Following'):label,()=>requireMember(()=>action(async()=>{
  control.disabled=true;
  try{
   await mutate('social/follows/'+kind+'/'+path(target),undefined,on?'DELETE':'PUT');
   await refresh();
  }finally{control.disabled=false;}
 })),kind==='person'?'social-quiet':'social-control',on);
 return control;
}
function renderFollowFilters(){
 const filters=$('follow-filters'),items=[];
 if(selectedPlace){filters.hidden=true;return;}
 if(state.city)items.push(followButton('city',state.city,tr('Ort folgen','Follow place')));
 if(state.topic)items.push(followButton('topic',state.topic,tr('Thema folgen','Follow topic')));
 filters.replaceChildren(...items);filters.hidden=!items.length;
 if(state.activity){
  $('activity-context').replaceChildren(state.activityName||activityLabel,' ',button(tr('Alle Aktivitäten anzeigen','Show all activities'),()=>{
   state.activity='';filterChanged();
  }));
  $('activity-context').hidden=false;
 }else $('activity-context').hidden=true;
}
const stamps=[
 ['discoverer','⌖',tr('Entdecker','Discoverer'),tr('Ein veröffentlichter Ortsfund','A published place find')],
 ['price','▤',tr('Preisdetektiv','Price detective'),tr('Drei freigegebene Preise mit Foto','Three approved prices with photos')],
 ['tour','✧',tr('Tour-Scout','Tour scout'),tr('Tipps zu drei Aktivitäten','Tips for three activities')],
 ['local','✦',tr('Ortskenner','Local expert'),tr('Drei hilfreiche Antworten','Three helpful replies')]
];
async function loadSupporters(){
 const panel=$('supporters');
 if(panel.hidden||!panel.open)return;
 const request=++supporterRequest,list=$('supporter-list'),status=$('supporter-status');
 list.replaceChildren();
 list.setAttribute('aria-busy','true');
 status.textContent=tr('Rangliste wird geladen …','Loading leaderboard…');
 try{
  const {supporters}=await api.request('social/supporters');
  if(request!==supporterRequest)return;
  list.replaceChildren(...supporters.map(person=>{
   const counts=[
    [person.reviews,tr('Bewertung','review'),tr('Bewertungen','reviews')],
    [person.posts,tr('Beitrag','post'),tr('Beiträge','posts')],
    [person.prices,tr('Preisupdate','price update'),tr('Preisupdates','price updates')]
   ].filter(([count])=>count).map(([count,singular,plural])=>count+' '+(count===1?singular:plural));
   return el('li',{},el('div',{},el('strong',{},person.name),el('small',{},counts.join(' · '))),
    el('span',{class:'supporter-total','aria-label':person.total+tr(' insgesamt',' total')},String(person.total)));
  }));
  status.textContent=supporters.length?'':tr('Hier erscheinen die ersten Unterstützer, sobald sie sich freigeben.','Contributors will appear here once they opt in.');
 }catch{
  if(request===supporterRequest)status.textContent=tr('Rangliste gerade nicht verfügbar.','Leaderboard is currently unavailable.');
 }finally{
  if(request===supporterRequest)list.removeAttribute('aria-busy');
 }
}
$('supporters').addEventListener('toggle',loadSupporters);
$('supporter-opt-in').addEventListener('change',async event=>{
 const control=event.currentTarget,enabled=control.checked;
 control.disabled=true;
 try{
  await mutate('social/supporters',{enabled},'PUT');
  state.mine.supporterOptIn=enabled;
  await loadSupporters();
 }catch(error){show(error.message);}
 finally{
  control.checked=Boolean(state.mine?.supporterOptIn);
  control.disabled=false;
 }
});
function renderMine(){
 const me=state.mine;clearTimeout(expiryTimer);
 $('personal').hidden=!state.signed;
 if(!me)return;
 $('supporter-setting').hidden=!me.profile;
 const optIn=$('supporter-opt-in');
 if(!optIn.disabled)optIn.checked=Boolean(me.supporterOptIn);
 const active=me.presence&&me.presence.expires>Date.now()/1000;
 if(!active)me.presence=null;
 const control=$('presence-control');
 control.textContent=active?tr('Freigabe beenden','Stop sharing'):tr('Gerade vor Ort','Here now');
 control.setAttribute('aria-pressed',String(Boolean(active)));
 if(active)expiryTimer=setTimeout(()=>{renderMine();renderPeople();},Math.max(0,me.presence.expires*1000-Date.now()+30));
 $('public-name').textContent=(me.profile?.name||tr('Wähle einen Profilnamen, um mitzumachen.','Choose a display name to take part.'))+
  (active?' · '+names.get(me.presence.cityId)+' · '+tr('bis ','until ')+time(me.presence.expires):'');
 $('presence-summary').hidden=!active;
 $('presence-summary').textContent=active?tr('Sichtbar · ','Visible · ')+names.get(me.presence.cityId)+' · '+
  tr('bis ','until ')+time(me.presence.expires):'';
 $('badges').replaceChildren(...stamps.map(([key,symbol,title,description])=>{
  const earned=me.badges.includes(key);
  return el('div',{class:'social-stamp'+(earned?' is-earned':'')},
   el('span',{class:'social-stamp-symbol','aria-hidden':'true'},symbol),
   el('strong',{},title),el('small',{},(earned?tr('Verdient · ','Earned · '):'')+description));
 }));
 $('own-feed').replaceChildren(...(me.posts.length?me.posts.map(item=>card(item,{ownList:true})):
  [el('p',{},tr('Hier erscheinen deine eingereichten Beiträge.','Your submitted posts appear here.'))]));
 $('submit-price').href='beitrag.html?'+new URLSearchParams({lang,...(state.city?{ort:state.city}:{})});
}
function renderPeople(){
 clearTimeout(peopleExpiry);
 const box=$('nearby-people');
 const people=state.presence.filter(item=>item.expires>Date.now()/1000&&item.id!==state.mine?.profile?.id);
 box.hidden=!people.length;
 if(people.length)peopleExpiry=setTimeout(renderPeople,Math.max(0,Math.min(...people.map(p=>p.expires))*1000-Date.now()+30));
 box.replaceChildren(el('h2',{},tr('Gerade vor Ort','Here now')),
  ...people.map(person=>el('div',{class:'social-panel-title'},
   el('span',{},person.name+' · '+names.get(person.cityId)+(person.topic?' · '+topics.get(person.topic):'')),
   followButton('person',person.id,tr('Folgen','Follow')))));
}
function marker(item,kind,label){
 const on=item.marks?.includes(kind)||false;
 return button(label,()=>requireMember(()=>action(async()=>{
  await mutate('social/marks/'+kind+'/'+path(item.id),undefined,on?'DELETE':'PUT');
  await refresh();
 })), 'social-quiet',on);
}
function report(item){
 const reason=el('select',{},options([['spam','Spam'],['privacy',tr('Private Angaben','Private information')],
  ['offensive',tr('Anstößiger Inhalt','Offensive content')],['other',tr('Sonstiges','Other')]]));
 dialog(tr('Beitrag melden','Report post'),form(tr('Meldung senden','Send report'),[field(tr('Grund','Reason'),reason)],
  ()=>mutate('social/reports/'+path(item.id),{reason:reason.value},'PUT'),tr('Meldung eingegangen.','Report received.')));
}
function remove(item){
 return button(tr('Entfernen','Delete'),()=>dialog(tr('Beitrag entfernen','Delete post'),form(
  tr('Beitrag entfernen','Delete post'),[el('p',{},tr('Der Beitrag und seine Antworten werden entfernt.','The post and its replies will be removed.'))],
  async()=>{await mutate('social/posts/'+path(item.id),undefined,'DELETE');await refresh();},
  tr('Beitrag entfernt.','Post removed.'))));
}
function details(item){
 const container=el('details',{},el('summary',{},item.replies?tr(item.replies+' Antworten',item.replies+' replies'):tr('Antworten','Replies')));
 const replies=el('div',{class:'social-replies'});container.append(replies);
 let offset=0;
 const more=button(tr('Mehr Antworten','More replies'),()=>action(fetchReplies),'social-control');
 async function fetchReplies(){
  const data=await api.request('social/posts/'+path(item.id)+'/replies?offset='+offset);
  if(!offset)replies.replaceChildren();
  replies.append(...(data.posts.length?data.posts.map(reply=>card(reply,{reply:true})):
   [el('p',{},tr('Hier passt dein erster Tipp.','Share the first tip here.'))]));
  offset+=data.posts.length;
  more.remove();if(data.more)replies.append(more);
 }
 container.addEventListener('toggle',()=>{
  if(container.open){state.openThreads.add(item.id);if(!offset)action(fetchReplies);}
  else state.openThreads.delete(item.id);
 });
 if(state.openThreads.has(item.id))container.open=true;
 return container;
}
function card(item,{ownList=false,reply=false}={}){
 const label=item.kind==='review'?tr('Bewertung','Review'):item.kind==='question'?tr('Frage','Question'):item.kind==='tip'?tr('Tipp','Tip'):tr('Antwort','Reply');
 const relation=[label,item.placeName||topics.get(item.topic),names.get(item.cityId)].filter(Boolean).join(' · ');
 const meta=[item.name,item.date?dateFormat.format(new Date(item.date+'T12:00:00Z')):''].filter(Boolean).join(' · ');
 const node=el(reply?'div':'article',{class:reply?'social-reply':'social-card'},
  el('p',{class:'social-card-meta'},relation),item.rating?el('p',{class:'social-review-stars','aria-label':starText(item.rating)},
    el('span',{'aria-hidden':'true'},'★'.repeat(item.rating)+'☆'.repeat(5-item.rating))):null,
  el('p',{class:'social-card-body'},item.text),
  el('p',{class:'social-card-meta'},meta));
 if(item.photoUrl&&/^\/api\/media\/[\da-f-]{36}$/.test(item.photoUrl))
  node.append(el('img',{src:item.photoUrl,alt:tr('Foto zum Beitrag','Photo for this post'),loading:'lazy',class:'social-card-photo'}));
 const actions=el('div',{class:'social-card-actions'});
 if(ownList){
  actions.append(el('span',{class:'social-card-meta'},item.state==='pending'?tr('In Prüfung','In review'):tr('Veröffentlicht','Published')),remove(item));
 }else{
  if(!reply)actions.append(button(item.kind==='review'?tr('Antworten','Reply'):tr('Tipp geben','Reply'),()=>requireMember(()=>compose(item)),'social-control'));
  if(!item.own)actions.append(marker(item,'helpful',helpfulName+(item.helpful?' · '+item.helpful:'')));
  if(!reply)actions.append(marker(item,'saved',savedName));
  if(item.own)actions.append(remove(item));
  else actions.append(followButton('person',item.authorId,tr('Folgen','Follow')),button(tr('Melden','Report'),()=>requireMember(()=>report(item))));
 }
 node.append(actions);
 if(!ownList&&!reply)node.append(details(item));
 return node;
}
async function loadFeed(append=false){
 const version=++state.version;
 if(!append){state.offset=0;$('feed').setAttribute('aria-busy','true');}
 const filters=new URLSearchParams({scope:state.scope,offset:state.offset});
 if(state.city)filters.set('cityId',state.city);
 if(state.topic)filters.set('topic',state.topic);
 if(state.activity&&!selectedPlace)filters.set('activityId',state.activity);
 if(selectedPlace)filters.set('placeId',selectedPlace);
 try{
  const data=await api.request('social?'+filters);
  if(version!==state.version)return;
  state.available=true;
  $('supporters').hidden=Boolean(selectedPlace);
  state.presence=data.presence;state.activityName=data.activity||'';state.place=data.place;renderFollowFilters();
  if(selectedPlace&&state.place){
   $('title').textContent=state.place.name;
   document.title='LocalWink · '+state.place.name;
   const average=new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(state.place.average);
   $('title').nextElementSibling.textContent=state.place.count?
     tr(average+' von 5 · '+state.place.count+(state.place.count===1?' Bewertung':' Bewertungen'),
        average+' out of 5 · '+state.place.count+(state.place.count===1?' review':' reviews')):
     tr('Noch keine Bewertungen','No reviews yet');
  }
  state.posts=append?state.posts.concat(data.posts):data.posts;
  state.offset+=data.posts.length;state.more=data.more;
  renderPeople();
  const empty=selectedPlace?tr('Teile deine Erfahrung mit diesem Ort.','Share your experience of this place.'):state.scope==='saved'?tr('Noch keine gespeicherten Beiträge.','No saved posts yet.'):
   state.scope==='following'?tr('Hier erscheinen Beiträge aus deinen gefolgten Themen, Orten und Profilen.','New posts from topics, places and people you follow appear here.'):
   tr('Hier ist Platz für deine Frage oder deinen ersten Tipp.','Ask the first question or share a tip.');
  $('feed').replaceChildren(...(state.posts.length?state.posts.map(item=>card(item)):[el('p',{class:'social-card social-empty'},empty)]));
  $('more').hidden=!state.more;
 }catch(error){
  if(version!==state.version)return;
  if(!state.seenProfile){state.available=false;$('feed').replaceChildren(el('p',{class:'social-card social-empty'},
   tr('Die Community ist in dieser Vorschau noch nicht verbunden.','The community is not connected on this preview.')));}
  else show(error.message);
 }finally{
  if(version===state.version)$('feed').setAttribute('aria-busy','false');
 }
}
async function refresh(){await loadMine();renderFollowFilters();await loadFeed();}
function filterChanged(){
 state.city=$('city').value;state.topic=$('topic').value;
 const url=new URL(location.href);
 for(const [key,value] of [['ort',state.city],['thema',state.topic],['aktivitaet',state.activity]]){
  if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);
 }
 history.replaceState(null,'',url);
 $('title').textContent=state.city&&!state.activity?'Community · '+names.get(state.city):'Community';
 renderFollowFilters();action(()=>loadFeed());
}
for(const key of ['city','topic'])$(key).addEventListener('change',()=>{state.activity='';filterChanged();});
$('scope').addEventListener('click',event=>{
 const choice=event.target.closest('button[data-scope]');if(!choice)return;
 if(choice.dataset.scope!=='all'&&!state.signed){if(state.available)signIn();else unavailable();return;}
 state.scope=choice.dataset.scope;
 for(const node of $('scope').querySelectorAll('button'))node.setAttribute('aria-pressed',String(node===choice));
 action(()=>loadFeed());
});
$('more').addEventListener('click',()=>action(async()=>{$('more').disabled=true;try{await loadFeed(true);}finally{$('more').disabled=false;}}));
if(state.activity)state.topic='';
renderFollowFilters();
try{
 const account=await api.request('account');
 state.seenProfile=true;
 state.signed=Boolean(account.account);
 await loadMine();
}catch(error){if(state.signed)show(error.message);}
await loadFeed();
if(selectedPlace&&state.place&&query.get('schreiben')==='1'){
 const view=new URL(location.href);
 view.searchParams.delete('schreiben');
 history.replaceState(null,'',view);
 requireMember(()=>compose());
}
window.addEventListener('focus',()=>{
 if(state.available&&(state.city||state.topic||state.mine?.presence))action(refresh);
 if(state.available)loadSupporters();
});
