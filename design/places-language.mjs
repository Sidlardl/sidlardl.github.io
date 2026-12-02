import {resolveLanguage,languageLink,localeFor,formatDate} from './i18n.mjs';
import {placesEnglish} from './places-copy.mjs';
import {contributionEnglish} from './contribution-copy.mjs';
export function placesText(original,language='de',values={}){
 const text=language==='en'?placesEnglish[original]:original;
 if(typeof text!=='string')throw Error('Missing places translation: '+original);
 return text.replace(/\{([A-Za-z]+)\}/g,(_,name)=>{if(!Object.hasOwn(values,name))throw Error('Missing places value: '+name);return String(values[name]);});
}
export function placesError(message,language='de'){
 if(language!=='en')return message||'Sicherung konnte nicht eingelesen werden. Vorhandene Entwürfe bleiben erhalten.';
 if(Object.hasOwn(placesEnglish,message))return placesEnglish[message];
 if(Object.hasOwn(contributionEnglish,message))return contributionEnglish[message];
 const backup=/^Sicherung nicht eingelesen: (.+) Vorhandene Entwürfe bleiben erhalten\.$/.exec(message||'');
 if(backup){
  const record=/^Entwurf (\d+): (.+)$/.exec(backup[1]),reason=record?record[2]:backup[1];
  const translated=placesEnglish[reason]||contributionEnglish[reason];
  if(translated)return placesText('Sicherung nicht eingelesen: {detail} Vorhandene Entwürfe bleiben erhalten.',language,{detail:record?placesText('Entwurf {index}: {detail}',language,{index:record[1],detail:translated}):translated});
 }
 return 'This action could not be completed. Your saved drafts have been kept. Please try again.';
}
export function placesLink(href,language,baseUrl){
 if(href.startsWith('#'))return href;
 try{if(!new URL(href,baseUrl).pathname.endsWith('.html'))return href;}catch{return href;}
 return languageLink(href,language,baseUrl);
}
export function localizeBackupDownloads(container,parts,language){
 const t=(text,values)=>placesText(text,language,values);
 container.querySelector('p').textContent=parts.length>1?t('Deine Sicherung besteht aus {count} Teilen. Lade alle Teile herunter und bewahre sie zusammen auf. Zum Wiederherstellen jeden Teil einzeln einlesen.',{count:parts.length}):t('Sicherung bereit. Falls der Download nicht startet, tippe auf den Link.');
 [...container.querySelectorAll('a')].forEach((anchor,index)=>anchor.textContent=parts.length>1?t('Teil {index} herunterladen ({count} Einträge)',{index:index+1,count:parts[index].count}):t('Sicherung herunterladen'));
}
export function createPlacesLanguage(){
 let saved;try{saved=localStorage.getItem('localwink-language-v1');}catch{}
 const language=resolveLanguage({search:location.search,saved}),t=(text,values)=>placesText(text,language,values),link=href=>placesLink(href,language,location.href);
 document.documentElement.lang=language;
 const apply=()=>{
  // Initial static markup only, before any private or source records are rendered.
  if(language==='en'){
   const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let node;
   while((node=walker.nextNode())){if(['SCRIPT','STYLE'].includes(node.parentElement?.tagName))continue;const raw=node.textContent,key=raw.trim();if(Object.hasOwn(placesEnglish,key))node.textContent=raw.replace(key,t(key));}
   for(const node of document.querySelectorAll('[placeholder],[aria-label],[alt]'))for(const attr of ['placeholder','aria-label','alt']){const key=node.getAttribute(attr);if(Object.hasOwn(placesEnglish,key))node.setAttribute(attr,t(key));}
   if(Object.hasOwn(placesEnglish,document.title))document.title=t(document.title);
  }
  for(const anchor of document.querySelectorAll('a[href]'))anchor.setAttribute('href',link(anchor.getAttribute('href')));
  document.querySelector('.brand').href=link('leicht.html');
 };
 return {language,t,link,apply,locale:localeFor(language),date:value=>formatDate(String(value||'').slice(0,10),language)||'—',error:message=>placesError(message,language)};
}

// Exact reviewed example descriptions; unknown/source attribution stays original.
export function placesMediaText(text,language){return language==='en'&&Object.hasOwn(placesEnglish,text)?placesEnglish[text]:text;}
