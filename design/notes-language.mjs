import {resolveLanguage,languageLink} from './i18n.mjs';
import {notesEnglish} from './notes-copy.mjs';
export function notesText(original,language='de',values={}){
 const text=language==='en'?notesEnglish[original]:original;
 if(typeof text!=='string')throw new Error('Missing notes translation: '+original);
 return text.replace(/\{([A-Za-z]+)\}/g,(_,name)=>{if(!Object.hasOwn(values,name))throw new Error('Missing notes value: '+name);return String(values[name]);});
}
export function notesError(message,language='de'){
 const fallback='Die Aktion konnte nicht abgeschlossen werden. Bitte erneut versuchen.';
 return notesText(Object.hasOwn(notesEnglish,message)?message:fallback,language);
}
export function notesLink(href,language,baseUrl){return href.startsWith('#')?href:languageLink(href,language,baseUrl);}
export function localizeNotesBackup(container,parts,language){
 const t=(text,values)=>notesText(text,language,values);
 const message=container.querySelector('p');
 if(message)message.textContent=parts.length>1?t('Deine Sicherung besteht aus {count} Teilen. Lade alle Teile herunter und bewahre sie zusammen auf. Zum Wiederherstellen jeden Teil einzeln einlesen.',{count:parts.length}):t('Sicherung bereit. Falls der Download nicht startet, tippe auf den Link.');
 for(const [index,link] of [...container.querySelectorAll('a[download]')].entries())link.textContent=parts.length>1?t('Teil {part} herunterladen ({count} Einträge)',{part:index+1,count:parts[index].count}):t('Sicherung herunterladen');
}
export function createNotesLanguage(){
 let saved;try{saved=localStorage.getItem('localwink-language-v1');}catch{}
 const language=resolveLanguage({search:location.search,saved}),t=(text,values)=>notesText(text,language,values),link=href=>notesLink(href,language,location.href);
 document.documentElement.lang=language;
 function apply(){
  // Call once, before loading any private data. Never translate stored/user text.
  if(language==='en'){
   const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let node;
   while((node=walker.nextNode())){if(['SCRIPT','STYLE'].includes(node.parentElement?.tagName))continue;const raw=node.textContent,text=raw.trim();if(Object.hasOwn(notesEnglish,text))node.textContent=raw.replace(text,t(text));}
   for(const element of document.querySelectorAll('[placeholder],[aria-label],[alt]'))for(const attr of ['placeholder','aria-label','alt']){const text=element.getAttribute(attr);if(Object.hasOwn(notesEnglish,text))element.setAttribute(attr,t(text));}
   if(Object.hasOwn(notesEnglish,document.title))document.title=t(document.title);
  }
  for(const anchor of document.querySelectorAll('a[href]'))anchor.setAttribute('href',link(anchor.getAttribute('href')));
  const brand=document.querySelector('.brand');if(brand)brand.href=link('leicht.html');
 }
 return {language,t,link,apply,error:message=>notesError(message,language),backup:(container,parts)=>localizeNotesBackup(container,parts,language)};
}
