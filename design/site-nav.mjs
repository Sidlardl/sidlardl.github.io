import {languageLink} from './i18n.mjs';

const nav=document.querySelector('[data-site-nav]');
if(/^https?:$/.test(location.protocol)){
 fetch('/api/health',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6000)})
  .then(response=>response.ok?response.json():null)
  .then(health=>{
   document.documentElement.toggleAttribute('data-member-preview',health?.mode==='private-preview'&&health.contributions===true);
  }).catch(()=>{});
}
const routes=[
 {key:'finder',href:'reiseradar.html',de:'Reise planen',en:'Plan a trip',shortDe:'Planen',shortEn:'Plan',icon:'m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13'},
 {key:'activities',href:'leicht.html?bereich=activities',de:'Aktivitäten',en:'Activities',shortDe:'Erleben',shortEn:'Explore',icon:'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4V7Zm11 0v2m0 2v2m0 2v2'},
 {key:'prices',href:'leicht.html',de:'Preise vor Ort',en:'Local prices',shortDe:'Preise',shortEn:'Prices',icon:'M4 9h16l-2 10H6L4 9Zm4 0 4-5 4 5m-7 4v3m3-3v3m3-3v3'},
 {key:'climate',href:'klima.html',de:'Klima',en:'Climate',icon:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19m7-12a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z'},
 {key:'account',href:'konto.html',de:'Profil',en:'Profile',icon:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 8 0 0 1 16 0'}
];
function navIcon(path){
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg');
 for(const [name,value] of Object.entries({viewBox:'0 0 24 24',width:'16',height:'16',fill:'none',
  stroke:'currentColor','stroke-width':'1.65','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(name,value);
 const line=document.createElementNS(ns,'path');
 line.setAttribute('d',path);
 svg.append(line);
 return svg;
}
function render(){
 const url=new URL(location.href);
 const path=url.pathname.split('/').at(-1);
 const active=path==='klima.html'?'climate':/^(finden|reiseradar)\.html$/.test(path)?'finder':
  /^(konto|notizen|meine-beitraege|community)\.html$/.test(path)?'account':
  url.searchParams.get('bereich')==='activities'||url.searchParams.get('kategorie')==='activities'?'activities':'prices';
 const lang=document.documentElement.lang==='en'?'en':'de';
 const preview=url.searchParams.get('design')==='entdecken';
 const href=(target,city=null)=>{
  const next=new URL(target,url);
  if(city)next.searchParams.set('ort',city);
  if(preview)next.searchParams.set('design','entdecken');
  return languageLink(next.pathname+next.search,lang,url.href);
 };
 const brand=nav.closest('header')?.querySelector('a.brand');
 if(brand)brand.href=href('leicht.html');
 nav.setAttribute('aria-label',lang==='en'?'Main navigation':'Hauptnavigation');
 const items=document.body.dataset.uiPage==='leicht'?routes.filter(route=>route.key!=='account'):routes;
 nav.replaceChildren(...items.map(route=>{
  const link=document.createElement('a');
  const target=route.key==='finder'&&!navigator.onLine?'finden.html':route.href;
  link.href=href(target,route.key==='climate'?url.searchParams.get('ort'):null);
  link.className='site-nav-'+route.key;
  const label=document.createElement('span');
  label.textContent=route[lang];
  label.className='site-nav-label';
  const compact=document.createElement('span');
  compact.className='site-nav-label-compact';
  compact.textContent=(lang==='en'?route.shortEn:route.shortDe)||route[lang];
  link.setAttribute('aria-label',route[lang]);
  link.append(navIcon(route.icon),label,compact);
  if(route.key==='account')link.title=route[lang];
  if(route.key===active)link.setAttribute('aria-current','page');
  return link;
 }));
}
if(nav){
 render();
 for(const event of ['online','offline','localwink:navigationchange'])addEventListener(event,render);
 new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const viewport=window.visualViewport;
 if(viewport){
  const fitKeyboard=()=>{
   const field=document.activeElement;
   const editing=field?.matches('input:not([type]),input:is([type=text],[type=search],[type=email],[type=password],[type=number],[type=tel],[type=url]),textarea,[contenteditable="true"]');
   document.body.toggleAttribute('data-nav-keyboard',Boolean(editing)&&viewport.scale<=1.05&&innerHeight-viewport.height>120);
  };
  viewport.addEventListener('resize',fitKeyboard);
  for(const event of ['focusin','focusout'])document.addEventListener(event,()=>requestAnimationFrame(fitKeyboard));
 }
}
