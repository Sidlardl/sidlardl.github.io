import {resolveLanguage,languageLink} from './i18n.mjs';
import {contributionEnglish} from './contribution-copy.mjs';
export function contributionText(original,language='de',values={}){
 const text=language==='en'?contributionEnglish[original]:original;
 if(typeof text!=='string')throw new Error('Missing contribution translation: '+original);
 return text.replace(/\{([A-Za-z]+)\}/g,(_,name)=>{if(!Object.hasOwn(values,name))throw new Error('Missing contribution value: '+name);return String(values[name]);});
}
export function contributionError(message,language='de'){
 if(language!=='en')return message||'Etwas ist fehlgeschlagen. Deine Eingaben bleiben erhalten. Bitte erneut versuchen.';
 if(Object.hasOwn(contributionEnglish,message))return contributionText(message,language);
 const match=/^Die Währung hat sich geändert\. Bitte den Betrag in ([A-Z]{3}) prüfen und bestätigen oder neu eingeben\.$/.exec(message||'');
 if(match)return contributionText('Die Währung hat sich geändert. Bitte den Betrag in {currency} prüfen und bestätigen oder neu eingeben.',language,{currency:match[1]});
 return contributionText('Etwas ist fehlgeschlagen. Deine Eingaben bleiben erhalten. Bitte erneut versuchen.',language);
}
export function contributionLink(href,language,baseUrl){return href.startsWith('#')?href:languageLink(href,language,baseUrl);}
export function createContributionLanguage(){
 let saved;try{saved=localStorage.getItem('localwink-language-v1');}catch{}
 const language=resolveLanguage({search:location.search,saved}),t=(text,values)=>contributionText(text,language,values);
 document.documentElement.lang=language;
 const link=href=>contributionLink(href,language,location.href);
 function apply(){
  if(language==='en'){
   // Initial static UI only. Called before drafts, suggestions or server data are rendered.
   const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let node;
   while((node=walker.nextNode())){if(['SCRIPT','STYLE'].includes(node.parentElement?.tagName))continue;const raw=node.textContent,trimmed=raw.trim();if(Object.hasOwn(contributionEnglish,trimmed))node.textContent=raw.replace(trimmed,t(trimmed));}
   for(const element of document.querySelectorAll('[placeholder],[aria-label],[alt]'))for(const attr of ['placeholder','aria-label','alt']){const text=element.getAttribute(attr);if(Object.hasOwn(contributionEnglish,text))element.setAttribute(attr,t(text));}
   if(Object.hasOwn(contributionEnglish,document.title))document.title=t(document.title);
  }
  for(const anchor of document.querySelectorAll('a[href]'))anchor.setAttribute('href',link(anchor.getAttribute('href')));
  const brand=document.querySelector('.brand');if(brand)brand.href=link('leicht.html');
 }
 const city=id=>({rome:'Rome',venice:'Venice',athens:'Athens',copenhagen:'Copenhagen',vienna:'Vienna',prague:'Prague',krakow:'Kraków',zurich:'Zurich',lisbon:'Lisbon',tokyo:'Tokyo',cairo:'Cairo'})[id];
 const cityName=c=>language==='en'?(city(c.id)||c.name):c.name;
 const countryName=c=>{if(language==='en')try{return new Intl.DisplayNames(['en'],{type:'region'}).of(c.country.toUpperCase());}catch{}return c.countryName;};
 return {language,t,link,apply,cityName,countryName,error:message=>contributionError(message,language)};
}
