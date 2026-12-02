import {resolveLanguage,languageFor,languageLink,formatAmount,formatDate,translate} from './i18n.mjs';
import {uiMessages} from './ui-messages.mjs';

const englishCities={rome:'Rome',venice:'Venice',athens:'Athens',copenhagen:'Copenhagen',vienna:'Vienna',prague:'Prague',krakow:'Kraków',zurich:'Zurich',lisbon:'Lisbon',tokyo:'Tokyo','cairo':'Cairo'};
export function createLightLanguage({cities,countries}){
  let saved;try{saved=localStorage.getItem('localwink-language-v1');}catch{}
  let language=resolveLanguage({search:location.search,saved});
  const t=(key,values)=>translate(uiMessages,language,key,values);
  const city=id=>{const c=cities.find(x=>x.id===id);return language==='en'?(englishCities[id]||c?.name||id):c?.name||id;};
  const country=id=>{const fallback=countries.find(x=>x.id===id)?.name||id;try{return language==='en'?new Intl.DisplayNames(['en'],{type:'region'}).of(id.toUpperCase()):fallback;}catch{return fallback;}};
  function apply(){
    document.documentElement.lang=language;
    document.querySelector('.brand').href=languageLink('leicht.html',language,location.href);
    for(const node of document.querySelectorAll('[data-i18n]'))node.textContent=t(node.dataset.i18n);
    for(const node of document.querySelectorAll('[data-i18n-placeholder]'))node.placeholder=t(node.dataset.i18nPlaceholder);
    for(const node of document.querySelectorAll('[data-i18n-label]'))node.setAttribute('aria-label',t(node.dataset.i18nLabel));
    const selector=document.getElementById('language');if(selector)selector.value=language;
    window.dispatchEvent(new CustomEvent('localwink:languagechange',{detail:{language}}));
  }
  return {get language(){return language;},t,city,country,apply,
    number:(value,fixed=false)=>formatAmount(value,language,{fixed}),
    date:value=>formatDate(value,language)||t('dateUnknown'),
    link:href=>languageLink(href,language,location.href),
    set(value){if(!languageFor(value))return false;language=value;try{localStorage.setItem('localwink-language-v1',value);}catch{}apply();return true;}
  };
}
