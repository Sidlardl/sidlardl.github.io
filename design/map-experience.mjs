import {mapProgress,readMapActions,recordMapAction} from './map-progress.mjs';
import {localDate} from './price-notes-model.mjs';
import {createMapReport} from './map-report.mjs';
import {observedRanges} from './observed-ranges.mjs';
import {comparisonGroups} from './comparison-data.mjs';
import {groups as diningGroups} from './dining-pilot.mjs';
import {displayOffer} from './mauritius-data.mjs';
import {catalogOffers, loadCatalog} from './catalog-model.mjs';
import {comparePrice, savedPlacesFrom, savedPlaceKey} from './map-experience-model.mjs';

const $=id=>document.getElementById(id);
const svgNamespace='http://www.w3.org/2000/svg';
const savedKey='localwink-saved-map-places-v1';
const themeKey='localwink-map-theme-v1';
const progressKey='localwink-map-progress-v1';
const introKey='localwink-map-intro-v1';
const confirmationKey=offer=>'confirm:'+offer.id+':'+(offer.observedOn||offer.checkedOn);
const rangesFor=offers=>observedRanges(offers,[...comparisonGroups,...diningGroups]);

export function mapIcon(id){
 const svg=document.createElementNS(svgNamespace,'svg');
 svg.classList.add('map-ui-icon');
 svg.setAttribute('aria-hidden','true');
 svg.setAttribute('focusable','false');
 const use=document.createElementNS(svgNamespace,'use');
 use.setAttribute('href','#lw-'+id);
 svg.append(use);
 return svg;
}

function el(tag, attrs={}, ...children){
 const node=document.createElement(tag);
 for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
 node.append(...children.flat().filter(child=>child!=null));
 return node;
}

function read(key){
 try{return localStorage.getItem(key);}catch{return null;}
}

function write(key,value){
 try{localStorage.setItem(key,value);return true;}catch{return false;}
}

export function installMapExperience({ui,cities,currentCity,cityLink,changeTheme,locate,report,say,onClosePin,onCurrency,onReportSaved,priceLabel,openAlternative}){
 const de=ui.language==='de';
 const tr=(g,e)=>de?g:e;
 const link=(href)=>ui.link(href);
 const main=$('content');
 const fallback=$('prices-link');
 const byCity=new Map(cities.map(city=>[city.id,city]));
 const known=new Set(byCity.keys());
 const media=matchMedia('(prefers-color-scheme: dark)');
 let events=readMapActions(read(progressKey));
 let saved=savedPlacesFrom(read(savedKey),known);
 let theme=['dark','light','auto'].includes(read(themeKey))?read(themeKey):'auto';
 let panelName='',pinAnchor,priceRequest=0,introStep=0;
 const settings=$('places-city');
 const input=$('places-query');
 const selectKind=$('places-kind');
 const originalQuery=input.parentElement;
 const filterControls=$('places-radius').parentElement.parentElement;
 const oldControl=settings.parentElement;
 const priced=$('only-priced').closest('label');
 const feedback=$('places-map-feedback');

 const button=(label,handle,{icon,className='',id}={})=>{
  const node=el('button',{type:'button',class:className,...(id?{id}:{})},icon?mapIcon(icon):null,label);
  node.addEventListener('click',handle);
  return node;
 };
 const iconButton=(label,icon,handle,className='map-round')=>{
  const node=button('',handle,{icon,className});
  node.title=label;
  node.setAttribute('aria-label',label);
  return node;
 };
 const action=(title,href,icon)=>el('a',{class:'map-action',href},icon?mapIcon(icon):null,title);
 const title=el('h2',{id:'map-sheet-title',tabindex:-1});
 const award=el('aside',{class:'map-achievement',role:'status',hidden:''});
 const awardClose=iconButton(tr('Auszeichnung schliessen','Close award'),'i-x',()=>{award.hidden=true;},'map-close');
 const panelBody=el('div',{class:'map-sheet-body'});
 const closePanel=iconButton(tr('Schliessen','Close'),'i-x',()=>open(''), 'map-close');
 const sheet=el('section',{class:'map-sheet',hidden:'','aria-labelledby':title.id},
  el('header',{class:'map-sheet-head'},title,closePanel),panelBody);
 const pinBody=el('div',{class:'map-pin-body'});
 const pinHandle=button('',()=>{pin.toggleAttribute('data-expanded');},
  {className:'map-pin-handle'});
 pinHandle.setAttribute('aria-label',tr('Ortsdetails vergrössern oder verkleinern','Expand or collapse place details'));
 pinHandle.setAttribute('aria-expanded','false');
 pinHandle.addEventListener('click',()=>pinHandle.setAttribute('aria-expanded',String(pin.hasAttribute('data-expanded'))));
 const pinClose=iconButton(tr('Ort schliessen','Close place'),'i-x',()=>closePin(true),'map-close map-pin-close');
 const pin=el('section',{class:'map-pin-sheet',hidden:'','aria-labelledby':'map-pin-title'},pinHandle,pinClose,pinBody);
 let dragStart;
 pinHandle.addEventListener('pointerdown',event=>{dragStart=event.clientY;pinHandle.setPointerCapture(event.pointerId);});
 pinHandle.addEventListener('pointercancel',()=>{dragStart=undefined;});
 pinHandle.addEventListener('pointerup',event=>{
  if(dragStart===undefined)return;
  const delta=event.clientY-dragStart;
  dragStart=undefined;
  if(Math.abs(delta)<28)return;
  pinHandle.addEventListener('click',event=>event.stopImmediatePropagation(),{once:true,capture:true});
  if(delta>0&&!pin.hasAttribute('data-expanded'))closePin(true);
  else{
   pin.toggleAttribute('data-expanded',delta<0);
   pinHandle.setAttribute('aria-expanded',String(delta<0));
  }
 });

 const logo=()=>mapIcon('logo');
 const brand=el('a',{class:'map-wordmark',href:link('leicht.html'),'aria-label':tr('LocalWink Preisübersicht','LocalWink price overview')},logo(),'localwink');
 input.type='text';
 input.placeholder=tr('Ort oder Gericht suchen','Find a place or dish');
 input.setAttribute('aria-label',input.placeholder);
 input.setAttribute('enterkeyhint','search');
 const clear=iconButton(tr('Suche leeren','Clear search'),'i-x',()=>{
  input.value='';
  input.dispatchEvent(new Event('input',{bubbles:true}));
  input.focus();
 },'map-clear');
 clear.hidden=!input.value;
 const search=el('form',{class:'map-search',role:'search'},brand,input,clear);
 search.addEventListener('submit',event=>{event.preventDefault();open('list');});
 input.addEventListener('input',()=>{
  clear.hidden=!input.value;
  if(input.value.trim())open('list',{focus:false});
  else if(panelName==='list'&&input===document.activeElement)open('',{focus:false});
 });
 input.addEventListener('focus',()=>{if(input.value.trim())open('list',{focus:false});});

 const themeButton=iconButton(tr('Erscheinungsbild umschalten','Switch appearance'),'i-moon',()=>setTheme(isDark()?'light':'dark'));
 const searchRow=el('div',{class:'map-search-row'},search,themeButton);
 const cityBadge=el('label',{class:'map-city'},mapIcon('i-globe'),settings,mapIcon('i-chev'));
 settings.setAttribute('aria-label',tr('Reiseziel','Destination'));
 const locateButton=iconButton(tr('In meiner Nähe','Near me'),'i-locate',async()=>{
  locateButton.disabled=true;
  try{await locate();}finally{locateButton.disabled=false;}
 },'map-round map-locate');
 const listButton=button(tr('Liste','List'),()=>open(panelName==='list'?'':'list'),{icon:'i-map',className:'map-pill map-list-button'});
 const scoreBadge=button('',()=>open('profile'),{icon:'i-trophy',className:'map-pill map-score'});
 const scoreValue=el('span');
 scoreBadge.append(scoreValue);
 const filterButton=button(tr('Filter','Filters'),()=>open(panelName==='filters'?'':'filters'),{className:'map-pill'});
 const categories=[
  ['all',tr('Alle','All'),null],
  ['food-and-drink',tr('Essen','Food'),'c-essen'],
  ['cafe',tr('Kaffee','Coffee'),'c-kaffee'],
  ['grocery',tr('Lebensmittel','Groceries'),'c-lebensmittel'],
  ['activity',tr('Erleben','Things to do'),'c-erleben']
 ];
 const categoryButtons=new Map(categories.map(([id,label,icon])=>[id,button(label,()=>{
  open('',{focus:false});
  selectKind.value=id;
  selectKind.dispatchEvent(new Event('change'));
 },{icon,className:'map-pill'})]));
 const pricedButton=button(tr('Belegt','Sourced'),()=>{
  open('',{focus:false});
  $('only-priced').click();
 },{icon:'i-check',className:'map-pill map-priced-chip'});
 pricedButton.setAttribute('aria-label',tr('Nur Orte mit belegten Preisen','Only places with sourced prices'));
 const dealsButton=button(tr('Deals','Deals'),()=>open(panelName==='deals'?'':'deals'),{icon:'i-gift',className:'map-pill map-deals'});
 const chips=el('div',{class:'map-chips',role:'group','aria-label':tr('Kategorien','Categories')},
  pricedButton,dealsButton,...categoryButtons.values());
 const utilities=el('div',{class:'map-utilities'},cityBadge,el('div',{class:'map-utility-actions'},listButton,filterButton));
 const overlay=el('div',{class:'map-overlay'},searchRow,chips,utilities);

 const mapNav=el('nav',{class:'map-dock','aria-label':tr('Karten-Navigation','Map navigation')});
 const thumb=el('span',{class:'map-dock-thumb','aria-hidden':'true'});
 const badge=el('span',{class:'map-saved-count',hidden:''});
 const modes=[
  ['',tr('Karte','Map'),'i-map'],
  ['prices',tr('Preise','Prices'),'i-tag'],
  ['report',tr('Melden','Report'),'i-plus'],
  ['saved',tr('Gemerkt','Saved'),'i-heart'],
  ['profile',tr('Profil','Profile'),'i-user']
 ];
 const tabs=new Map(modes.map(([id,label,icon])=>[id,button(label,()=>open(id),{icon,className:'map-dock-button'})]));
 tabs.get('saved').append(badge);
 mapNav.append(thumb,...tabs.values());
 const rail=el('aside',{class:'map-desktop'},
  el('div',{class:'map-desktop-wordmark'},logo(),'localwink'),
  el('h1',{},tr('Finde Preise vor Ort.','Find local prices.')),
  el('p',{},tr('Entdecke Orte auf der Karte und vergleiche Preise mit nachvollziehbaren Quellen.',
   'Explore on the map and compare prices backed by sources.')),
  el('div',{class:'map-desktop-links'},
   action(tr('Preisübersicht','Price overview'),link('leicht.html'),'i-tag'),
   action(tr('Reise planen','Plan a trip'),link('reiseradar.html'),'i-globe')));
 const stage=el('div',{class:'map-stage','aria-label':tr('LocalWink Ortskarte','LocalWink places map')});

 const resultsBlock=el('div',{class:'map-results'},$('places-result'),$('nearby-place-search'),$('activities-suggestion'),$('list-section'));
 const filtersBlock=el('div',{class:'map-filters'},filterControls,priced,
  $('map-section').querySelector('.map-help'),$('map-section').querySelector('.map-legend'),
  main.querySelector('.source-info'),main.querySelector('footer'));
 const quickReport=createMapReport({el,ui,currentCity,cityLink,onSaved({note,place,offer}){
  const samePrice=offer&&offer.currency===note.currency&&offer.amount===note.amount;
  const type=samePrice?'confirm':offer?'correction':'report';
  const range=offer?rangesFor(catalogOffers.filter(item=>item.city===note.cityId)).find(group=>group.offerIds.includes(offer.id)):null;
  const units=range?.members.find(member=>member.offerId===offer.id)?.units;
  reward(type,samePrice?confirmationKey(offer):note.id,{cityId:note.cityId,coffee:place?.kind==='cafe',
   above:!!units&&offer.currency===note.currency&&note.amount/units>range.max});
  void onReportSaved();
 }});
 const reportPlace=button(tr('Ort vormerken','Save a place draft'),()=>report(null,'place'),{icon:'i-locate',className:'map-action'});
 const reportWithPin=button(tr('Preis mit Kartenposition erfassen','Record a price with map location'),()=>report(null,'price'),{icon:'i-map',className:'map-action'});
 const reportBlock=el('div',{class:'map-settings-stack'},quickReport.form,reportWithPin,reportPlace,
  action(tr('Meine Preisnotizen','My price notes'),link('notizen.html'),'i-edit'),
  el('p',{class:'map-muted'},tr('Deine Beiträge bleiben privat, bis du sie zur Prüfung einreichst.','Your contributions stay private until you submit them for review.')));
 const privateBlock=main.querySelector('.private-places');
 const inlineMapSection=$('map-section');
 const panels={list:resultsBlock,filters:filtersBlock,report:reportBlock};
 const cache=el('div',{hidden:''},Object.values(panels),privateBlock);
 originalQuery.remove();
 oldControl.remove();
 stage.append(cache,inlineMapSection,overlay,locateButton,scoreBadge,feedback,$('places-error'),pin,sheet,mapNav,award);
 main.prepend(rail,stage);
 main.classList.add('map-experience');
 document.body.classList.add('map-experience-body');

 function isDark(){return theme==='dark'||theme==='auto'&&media.matches;}
 function setTheme(next){
  theme=next;
  write(themeKey,next);
  applyTheme();
  if(panelName==='profile'){
   const restoreFocus=document.activeElement?.hasAttribute('data-theme-choice');
   renderProfile();
   if(restoreFocus)panelBody.querySelector('[data-theme-choice="'+next+'"]').focus({preventScroll:true});
  }
 }
 function applyTheme(){
  const dark=isDark();
  document.documentElement.dataset.mapTheme=dark?'dark':'light';
  document.querySelector('meta[name=theme-color]').content=dark?'#0b100f':'#f3f6f5';
  themeButton.replaceChildren(mapIcon(dark?'i-sun':'i-moon'));
  changeTheme(dark);
 }
 media.addEventListener('change',()=>{if(theme==='auto')applyTheme();});
 addEventListener('storage',event=>{
  if(event.key===progressKey||event.key===null){
   events=readMapActions(read(progressKey));
   refreshScore();
   if(panelName==='profile')renderProfile();
  }
  if(event.key!==savedKey&&event.key!==null)return;
  saved=savedPlacesFrom(read(savedKey),known);
  refreshNav();
  if(panelName==='saved')renderSaved();
 });

 function refreshScore(){
  const score=mapProgress(events).points;
  scoreValue.textContent=String(score);
  scoreBadge.setAttribute('aria-label',score+' '+tr('Punkte auf diesem Gerät','points on this device'));
 }
 function reward(type,id,details={}){
  const current=readMapActions(read(progressKey)),before=mapProgress(current);
  const hour=new Date().getHours();
  const next=recordMapAction(current,{type,id,day:localDate(),cityId:currentCity().id,night:hour>=21||hour<5,...details});
  if(next===current)return false;
  if(!write(progressKey,JSON.stringify(next))){
   if(type==='confirm')say(tr('Bestätigung konnte nicht gespeichert werden.','Unable to save the confirmation.'));
   return false;
  }
  events=next;
  const result=mapProgress(events);
  refreshScore();
  const newlyEarned=result.badges.find((badge,index)=>badge.value===badge.goal&&before.badges[index].value<badge.goal);
  const levelUp=result.level.min>before.level.min;
  say('+'+(result.points-before.points)+' '+tr('Punkte','points'));
  if(newlyEarned||levelUp){
   const item=levelUp?result.level:newlyEarned;
   award.replaceChildren(mapIcon(item.icon||'i-trophy'),el('strong',{},item[ui.language]),awardClose);
   award.hidden=false;
  }
  return true;
 }
 function refreshNav(){
  const active=tabs.has(panelName)?panelName:'';
  const index=modes.findIndex(([id])=>id===active);
  mapNav.style.setProperty('--tab-index',index);
  for(const [id,tab] of tabs){
   if(id===active)tab.setAttribute('aria-current','page');
   else tab.removeAttribute('aria-current');
  }
  badge.textContent=String(saved.length);
  badge.hidden=saved.length===0;
  tabs.get('saved').setAttribute('aria-label',saved.length
   ?tr('Gemerkt','Saved')+' ('+saved.length+')':tr('Gemerkt','Saved'));
  filterButton.setAttribute('aria-expanded',String(panelName==='filters'));
  listButton.setAttribute('aria-expanded',String(panelName==='list'));
  dealsButton.setAttribute('aria-expanded',String(panelName==='deals'));
 }
 function closePin(restore=false){
  if(pin.hidden)return;
  pin.hidden=true;
  pin.removeAttribute('data-expanded');
  pinHandle.setAttribute('aria-expanded','false');
  pinBody.replaceChildren();
  onClosePin();
  if(restore)(pinAnchor?.isConnected&&pinAnchor.getClientRects().length?pinAnchor:input).focus({preventScroll:true});
  pinAnchor=null;
 }
 function open(name,{focus=true}={}){
  if(name!=='intro'&&panelName==='intro')write(introKey,'1');
  if(name===panelName&&!sheet.hidden&&focus){title.focus({preventScroll:true});return;}
  if(name)closePin();
  if(panels[panelName])cache.append(panels[panelName]);
  if(panelName==='saved')cache.append(privateBlock);
  panelName=name;
  award.hidden=true;
  sheet.hidden=!name;
  stage.toggleAttribute('data-sheet-open',Boolean(name));
  refreshNav();
  if(!name){
   if(focus)tabs.get('').focus({preventScroll:true});
   return;
  }
  const texts={list:tr('Orte','Places'),filters:tr('Filter & Quellen','Filters & sources'),report:tr('Melden','Report'),
   saved:tr('Gemerkt','Saved'),profile:tr('Profil','Profile'),prices:tr('Preise','Prices'),intro:'LocalWink',deals:tr('Partner-Deals','Partner deals')};
  title.textContent=texts[name];
  panelBody.replaceChildren();
  panelBody.scrollTop=0;
  if(panels[name])panelBody.append(panels[name]);
  else if(name==='saved')renderSaved();
  else if(name==='profile')renderProfile();
  else if(name==='prices')void renderPrices();
  else if(name==='deals')void renderDeals();
  else renderIntro();
  if(focus)title.focus({preventScroll:true});
 }
 function toggleSaved(entry,control){
  const key=savedPlaceKey(entry),previous=saved;
  saved=saved.some(item=>savedPlaceKey(item)===key)?saved.filter(item=>savedPlaceKey(item)!==key):[entry,...saved];
  if(!write(savedKey,JSON.stringify(saved))){
   saved=previous;
   say(tr('Speichern auf diesem Gerät nicht möglich.','Unable to save on this device.'));
   return;
  }
  refreshNav();
  if(panelName==='saved'){
   renderSaved();
   (panelBody.querySelector('.map-remove')??title).focus({preventScroll:true});
  }
  if(control){
   const active=saved.some(item=>savedPlaceKey(item)===key);
   control.setAttribute('aria-pressed',String(active));
   control.lastChild.textContent=active?tr('Gemerkt','Saved'):tr('Merken','Save');
   say(active?tr('Gemerkt','Saved'):tr('Entfernt','Removed'));
  }
 }
 function renderSaved(){
  const list=el('ul',{class:'map-sheet-list'});
  for(const record of saved){
   const href='orte.html?'+new URLSearchParams({ort:record.cityId,platz:record.placeId});
   const remove=iconButton(tr('Entfernen','Remove')+' · '+record.name,'i-x',()=>toggleSaved(record),'map-close map-remove');
   list.append(el('li',{},el('a',{href:link(href)},mapIcon('i-heart'),el('span',{},el('strong',{},record.name),
    el('small',{},byCity.get(record.cityId).name))),remove));
  }
  const drafts=el('details',{class:'map-more'},el('summary',{},tr('Private Ortsentwürfe','Private place drafts')),privateBlock);
  panelBody.replaceChildren(saved.length?list:el('p',{class:'map-muted'},tr('Öffne einen Pin und tippe auf Merken.','Open a pin and tap Save.')),drafts);
 }
 function progressCard(){
  const {points,level,next,badges,counts}=mapProgress(events);
  const score=el('progress',{value:next?points-level.min:1,max:next?next.min-level.min:1,
   'aria-label':tr('Fortschritt zur nächsten Stufe','Progress toward the next level')});
  const badgesList=el('ul',{class:'map-progress-badges'},badges.map(badge=>el('li',{'data-earned':String(badge.value===badge.goal)},
   mapIcon(badge.icon),el('strong',{},badge[ui.language]),el('small',{},badge.value+'/'+badge.goal))));
  return el('section',{class:'map-progress-card','aria-label':tr('Fortschritt auf diesem Gerät','Progress on this device')},
   el('div',{class:'map-progress-level'},mapIcon('i-trophy'),el('div',{},el('strong',{},level[ui.language]),
    el('small',{},points+' '+tr('Punkte · auf diesem Gerät','points · on this device')))),score,
   next?el('small',{},next.min+' · '+next[ui.language]):null,
   el('dl',{class:'map-progress-counts'},[['report',tr('Gemeldet','Reported')],['correction',tr('Korrigiert','Corrected')],['confirm',tr('Bestätigt','Confirmed')]]
    .map(([type,label])=>el('div',{},el('dt',{},label),el('dd',{},String(counts[type]))))),badgesList);
 }
 function renderProfile(){
  const themePicker=el('div',{class:'map-theme-picker',role:'group','aria-label':tr('Erscheinungsbild','Appearance')});
  for(const [value,name,icon] of [['light',tr('Hell','Light'),'i-sun'],['dark',tr('Dunkel','Dark'),'i-moon'],['auto',tr('Auto','Auto'),'i-auto']]){
   const control=button(name,()=>setTheme(value),{icon,className:'map-pill'});
   control.setAttribute('aria-pressed',String(theme===value));
   control.dataset.themeChoice=value;
   themePicker.append(control);
  }
  const currency=el('select',{'aria-label':tr('Zweite Währung','Second currency')});
  for(const value of ['EUR','CHF','USD','GBP'])currency.append(el('option',{value},value));
  currency.value=onCurrency();
  currency.addEventListener('change',()=>{
   if(!onCurrency(currency.value))say(tr('Die Auswahl konnte nicht gespeichert werden.','The preference could not be saved.'));
  });
  const locale=new URL(location.href);
  locale.searchParams.set('lang',de?'en':'de');
  const localeHref=locale.pathname+locale.search+locale.hash;
  const board=new URL(link(cityLink('community.html')),location.href);
  board.hash='supporters';
  const account=action(tr('Konto & Beiträge','Account & contributions'),link('konto.html'),'i-user');
  const leaderboard=action(tr('Community & Rangliste','Community & leaderboard'),board.pathname+board.search+board.hash,'i-trophy');
  for(const entry of [account,leaderboard])entry.classList.add('map-member-only');
  const stamps=el('div',{class:'map-profile-stamps map-member-only',hidden:''});
  panelBody.replaceChildren(el('div',{class:'map-settings-stack'},progressCard(),themePicker,
   el('label',{class:'map-setting'},tr('Zweite Währung','Second currency'),currency),
   account,leaderboard,stamps,
   action(tr('Meine Preisnotizen','My price notes'),link('notizen.html'),'i-edit'),
   action(tr('Reiseziele','Destinations'),link('leicht.html'),'i-globe'),
   action(tr('Reise planen','Plan a trip'),link('reiseradar.html'),'i-map'),
   action(tr('Impressum & Datenschutz','Legal notice & privacy'),link('datenschutz.html'),'i-tag'),
   button(tr('Einführung ansehen','Show introduction'),()=>{introStep=0;open('intro');},{icon:'i-plus',className:'map-action'}),
   action(de?'English':'Deutsch',localeHref,'i-globe'),
   action(tr('Klassische Ortsliste','Classic places list'),link(cityLink('orte.html',{design:'standard',ansicht:'liste'})),'i-map')));
  if(document.documentElement.hasAttribute('data-member-preview'))void loadStamps(stamps);
 }
 async function loadStamps(stamps){
  try{
   const response=await fetch('/api/social/mine',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(6000)});
   if(!response.ok||!stamps.isConnected)return;
   const {profile,badges}=await response.json();
   if(!profile?.name||!Array.isArray(badges)||!stamps.isConnected)return;
   const labels={
    discoverer:tr('Entdecker','Discoverer'),price:tr('Preisdetektiv','Price detective'),
    tour:'Tour-Scout',local:tr('Ortskenner','Local expert')
   };
   const rows=Object.entries(labels).map(([id,label])=>el('li',{'data-earned':String(badges.includes(id))},mapIcon('i-trophy'),label,
    el('span',{class:'map-aural'},badges.includes(id)?tr('abgeschlossen','earned'):tr('offen','locked'))));
   stamps.append(el('strong',{},profile.name),el('p',{},tr('Reisestempel','Travel stamps')),el('ul',{},rows));
   stamps.hidden=false;
  }catch{}
 }
 function renderIntro(){
  const pages=[
   ['i-map',tr('Was kostet es hier?','What does it cost here?'),tr('Mintfarbene Pins zeigen belegte Preise. Öffne einen Ort, um die Quelle zu sehen.','Mint pins show sourced prices. Open a place to see its source.')],
   ['i-tag',tr('Vergleiche Preise vor Ort.','Compare local prices.'),tr('Der Preis-Check nutzt vergleichbare Angebote mit derselben Einheit.','Price Check uses comparable offers with the same unit.')],
   ['i-plus',tr('Teile, was du bezahlt hast.','Share what you paid.'),tr('Für deine Meldungen, Korrekturen und Bestätigungen sammelst du Punkte auf diesem Gerät.','Earn points on this device for reports, corrections and confirmations.')]
  ];
  const [icon,heading,copy]=pages[introStep];
  title.textContent=heading;
  const progress=el('div',{class:'map-intro-progress','aria-label':(introStep+1)+' / 3'},
   pages.map((_,index)=>el('span',{'data-active':String(index===introStep)})));
  panelBody.replaceChildren(el('div',{class:'map-intro-icon'},mapIcon(icon)),el('p',{},copy),progress,
   button(introStep===2?tr('Los','Start'):tr('Weiter','Next'),()=>{
    if(introStep===2)open('');
    else{introStep++;renderIntro();title.focus({preventScroll:true});}
   },{className:'map-cta'}));
 }

 async function renderPrices(){
  const city=currentCity(),token=++priceRequest;
  title.textContent=tr('Preise in ','Prices in ')+city.name;
  panelBody.append(el('p',{role:'status',class:'map-muted'},tr('Preisbelege werden geladen …','Loading price evidence…')));
  let error=false;
  try{await loadCatalog(city.country);}catch{error=true;}
  if(panelName!=='prices'||token!==priceRequest||city.id!==currentCity().id)return;
  const offers=catalogOffers.filter(offer=>offer.city===city.id);
  const ranges=rangesFor(offers);
  const full=action(tr('Alle Preise und Kategorien','All prices and categories'),fallback.href,'i-tag');
  panelBody.replaceChildren(el('div',{class:'map-settings-stack'},
   ranges.length?priceCheck(ranges):el('p',{class:'map-muted'},error
    ?tr('Preise konnten gerade nicht geladen werden.','Prices could not be loaded.')
    :tr('Für diesen Ort gibt es noch keine belegte Vergleichsspanne.','No sourced comparison range is available for this destination yet.')),
   ...ranges.map(rangeCard),priceExamples(offers,ranges),full));
 }
 function priceExamples(offers,ranges){
  const covered=new Set(ranges.flatMap(range=>range.offerIds));
  const sources=offers.filter(offer=>!covered.has(offer.id)&&offer.sourceUrl&&offer.amount>0&&displayOffer(offer).price!=='Noch offen');
  const visible=new Map();
  for(const offer of sources){
   if(!visible.has(offer.category))visible.set(offer.category,[]);
   if(visible.get(offer.category).length<2)visible.get(offer.category).push(offer);
  }
  if(!visible.size)return null;
  const rows=[...visible.values()].flat().slice(0,8).map(offer=>el('li',{},
   el('a',{href:offer.sourceUrl,rel:'noopener noreferrer',target:'_blank'},el('span',{},el('strong',{},offer.name),
    el('small',{},[offer.unit,offer.provider,ui.date(offer.observedOn||offer.checkedOn)].filter(Boolean).join(' · ')))),
   el('span',{class:'map-price-example-amount'},priceLabel(offer))));
  return el('section',{class:'map-price-examples'},el('h3',{},tr('Preisbeispiele','Price examples')),
   el('ul',{class:'map-sheet-list'},rows));
 }
 function amount(value,currency){
  const format=new Intl.NumberFormat(ui.locale,{style:'currency',currency,minimumFractionDigits:2,maximumFractionDigits:2});
  return value>0&&value<0.005?'< '+format.format(0.01):format.format(value);
 }
 function rangeCaption(range){
  return amount(range.min,range.currency)+(range.min===range.max?'':' – '+amount(range.max,range.currency));
 }
 function scale(range,point=null){
  const min=point==null?range.min:Math.min(range.min,point);
  const max=point==null?range.max:Math.max(range.max,point);
  const pad=Math.max((max-min)*.16,range.max*.05);
  const span=max-min+pad*2;
  const pos=value=>(value-min+pad)/span*100+'%';
  const node=el('div',{class:'map-price-scale','aria-hidden':'true'},el('span'),point==null?null:el('i'));
  node.style.setProperty('--range-from',pos(range.min));
  node.style.setProperty('--range-to',pos(range.max));
  if(point!==null)node.style.setProperty('--range-point',pos(point));
  return node;
 }
 function rangeCard(range){
  const evidence=el('details',{class:'map-more'},
   el('summary',{},tr('Quellen und Bedingungen','Sources and terms')),
   el('p',{},range.basis?.[ui.language]||''),
   el('ul',{},range.offers.map(offer=>el('li',{},
    el('a',{href:offer.sourceUrl,target:'_blank',rel:'noopener noreferrer'},offer.provider||offer.sourceTitle),
    ' · '+amount(offer.amount,offer.currency)+' · '+offer.unit+' · '+ui.date(offer.observedOn||offer.checkedOn)))));
  return el('article',{class:'map-price-card'},el('h3',{},range.title[ui.language]),scale(range),
   el('strong',{},rangeCaption(range)),evidence);
 }
 function priceCheck(ranges){
  const product=el('select',{'aria-label':tr('Artikel mit Vergleichsspanne','Item with a comparison range')});
  for(const [index,range] of ranges.entries())product.append(el('option',{value:index},range.title[ui.language]));
  const inputPrice=el('input',{type:'text',inputmode:'decimal',placeholder:tr('Betrag','Amount'),required:'','aria-label':tr('Gezahlter Betrag','Amount paid')});
  const unit=el('small',{class:'map-muted'});
  const output=el('div',{class:'map-price-verdict',role:'status'});
  const check=el('button',{class:'map-cta',type:'submit'},tr('Prüfen','Check'));
  const form=el('form',{class:'map-price-check'},el('h3',{},tr('Preis-Check','Price check')),product,unit,
   el('div',{class:'map-price-row'},inputPrice,check),output);
  const range=()=>ranges[Number(product.value)];
  function updateUnit(){
   unit.textContent=range().currency+' · '+(range().basis?.[ui.language]||'');
   output.replaceChildren();
   delete output.dataset.level;
  }
  updateUnit();
  product.addEventListener('change',updateUnit);
  inputPrice.addEventListener('input',()=>{output.replaceChildren();delete output.dataset.level;});
  form.addEventListener('submit',event=>{
   event.preventDefault();
   const group=range(),result=comparePrice(inputPrice.value,group);
   if(!result){output.textContent=tr('Gib einen positiven Betrag ein.','Enter an amount above zero.');return;}
   const labels={below:tr('Unter der belegten Spanne','Below the observed range'),
    within:tr('In der belegten Spanne','Within the observed range'),
    above:tr('Über der belegten Spanne','Above the observed range')};
   output.dataset.level=result.level;
   output.replaceChildren(el('strong',{},labels[result.level]),
    scale(group,result.amount),el('small',{},rangeCaption(group)));
   if(result.level==='above')output.append(el('small',{},' · '+
    new Intl.NumberFormat(ui.locale,{maximumFractionDigits:2}).format(result.factor)+'× '+tr('des oberen Belegs','the upper observed price')));
  });
  return form;
 }

 async function renderDeals(){
  const city=currentCity(),token=++priceRequest;
  const status=el('p',{class:'map-muted',role:'status'},tr('Partnerangebote werden geladen …','Loading partner offers…'));
  panelBody.append(status);
  try{
   const [response]=await Promise.all([fetch('/api/activity-partners',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6000)}),loadCatalog(city.country)]);
   const data=response.ok?await response.json():null;
   if(panelName!=='deals'||token!==priceRequest||city.id!==currentCity().id)return;
   const offers=catalogOffers.filter(offer=>offer.city===city.id&&offer.category==='activities'&&
    Object.hasOwn(data?.offers||{},offer.id)&&displayOffer(offer).price!=='Noch offen');
   status.textContent=offers.length?tr('Werbelinks · Bei einer Buchung kann LocalWink eine Provision bekommen.',
    'Affiliate links · LocalWink may earn a commission on bookings.')
    :tr('Für dieses Ziel sind derzeit keine Partner-Deals freigeschaltet.','No partner deals are currently available for this destination.');
   const list=el('div',{class:'map-settings-stack'});
   for(const offer of offers){
    list.append(action(offer.name+' · '+priceLabel(offer),link(cityLink('leicht.html',{bereich:'activities',beleg:offer.id})),'i-gift'));
   }
   list.append(action(tr('Aktivitäten ansehen','Browse activities'),link(cityLink('leicht.html',{bereich:'activities'})),'c-erleben'));
   panelBody.append(list);
  }catch{
   if(panelName==='deals'&&token===priceRequest)status.textContent=tr('Partnerangebote sind gerade nicht verfügbar.','Partner offers are currently unavailable.');
  }
 }

 stage.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  if(!pin.hidden)closePin(true);
  else if(!sheet.hidden)open('');
  else return;
  event.preventDefault();
  event.stopPropagation();
 });
 document.querySelector('.skip').setAttribute('href','#places-query');
 $('list-section').hidden=false;
 applyTheme();
 refreshNav();
 refreshScore();
 return {
  update(kind,hasPrices){
   stage.toggleAttribute('data-map-has-prices',hasPrices);
   pricedButton.hidden=priced.hidden;
   pricedButton.setAttribute('aria-pressed',String($('only-priced').checked));
   for(const [id,control] of categoryButtons)control.setAttribute('aria-pressed',String(id===kind));
  },
  cityChanged(){
   if(!quickReport.busy)quickReport.prepare();
   closePin();
   if(panelName==='prices'||panelName==='deals'){const mode=panelName;panelName='';open(mode,{focus:false});}
  },
  pin({content,entry,related,anchor}){
   open('',{focus:false});
   pinAnchor=anchor;
   const heading=content.querySelector('strong');
   if(heading){heading.id='map-pin-title';heading.tabIndex=-1;}
   const actions=content.querySelector('.place-popup-actions')??el('div',{class:'place-popup-actions'});
   if(!actions.isConnected&&!actions.parentElement)content.append(actions);
   if(entry.place){
    if(entry.canSave){
     const record={cityId:currentCity().id,placeId:entry.place.id,name:entry.name};
     const key=savedPlaceKey(record),active=saved.some(item=>savedPlaceKey(item)===key);
     const save=button(active?tr('Gemerkt','Saved'):tr('Merken','Save'),()=>toggleSaved(record,save),{icon:'i-heart'});
     save.setAttribute('aria-pressed',String(active));
     actions.append(save);
    }
    const label=entry.offer?tr('Preis aktualisieren','Update price'):tr('Preis melden','Report a price');
    actions.append(button(label,()=>{
     if(quickReport.busy){report(entry.place,'price',entry.offer);return;}
     quickReport.prepare(entry.place,entry.offer);
     open('report');
    },{icon:'i-edit'}));
    if(entry.offer){
     const offer=entry.offer,confirmationId=confirmationKey(offer);
     const confirmed=events.some(item=>item.id===confirmationId);
     const label=tr('Preis selbst geprüft','I checked this price');
     const confirmation=button(confirmed?tr('Privat bestätigt','Confirmed privately'):label,()=>{
      if(!reward('confirm',confirmationId,{coffee:entry.place.kind==='cafe'}))return;
      confirmation.disabled=true;
      confirmation.lastChild.textContent=tr('Privat bestätigt','Confirmed privately');
     },{icon:'i-check'});
     confirmation.disabled=confirmed;
     confirmation.title=tr('Bestätige diesen Preis nur, wenn du ihn selbst vor Ort gesehen hast. Die Bestätigung bleibt auf diesem Gerät.',
      'Confirm this price only if you saw it yourself. The confirmation stays on this device.');
     actions.append(confirmation);
     const ranges=rangesFor(catalogOffers.filter(offer=>offer.city===currentCity().id));
     const range=ranges.find(group=>group.offerIds.includes(entry.offer.id));
     if(range){
      const units=range.members.find(member=>member.offerId===entry.offer.id)?.units;
      if(units){
       const comparison=el('div',{class:'map-pin-comparison'},el('strong',{},tr('Belegte Vergleichsspanne','Observed price range')),
        scale(range,entry.offer.amount/units),el('small',{},rangeCaption(range)+' · '+range.title[ui.language]));
       if(actions.parentNode===content)actions.before(comparison);
       else content.append(comparison);
       const alternative=openAlternative(entry,range);
       if(alternative)comparison.append(button(tr('Günstigere Alternative','Lower-priced alternative')+' · '+alternative.name,alternative.open,
        {icon:'i-chev',className:'map-action'}));
      }
     }
    }
   }
   if(related)content.append(related);
   pinBody.replaceChildren(content);
   pinBody.scrollTop=0;
   pin.hidden=false;
   heading?.focus({preventScroll:true});
  },
  closePin,
  showList(){open('list',{focus:false});},
  startIntro(){if(!read(introKey))open('intro',{focus:false});}
 };
}
