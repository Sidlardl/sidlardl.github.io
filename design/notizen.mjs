import {readPriceNotes,archivePriceNote,importPriceNotes} from './price-notes-store.mjs';
import {parseNotesBackup,selectPriceNotes,priceNoteSources,notesBackupLimitBytes,notesBackupLimitRecords} from './price-notes-model.mjs';
import {buildBackupParts,showBackupDownloads} from './backup-export.mjs';
import {cityContext,countries} from './reise-data.mjs';
import {convertPrice,loadRates,displayCurrencies} from './fx.mjs';
import {fxSnapshot} from './fx-snapshot.mjs';
import {createNotesLanguage} from './notes-language.mjs';
import {formatAmount,formatDate,localeFor} from './i18n.mjs';
const ui=createNotesLanguage(),{language,t,link}=ui;ui.apply();
const $=id=>document.getElementById(id),state={notes:[],legacy:null,cityId:'all',query:'',limit:30,rates:{MUR:fxSnapshot},requested:new Set()};
const params=new URLSearchParams(location.search);
const returnCity=cityContext(params.get('ort'));
const el=(tag,attrs={},...children)=>{const node=document.createElement(tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));for(const child of children.flat())if(child!==null&&child!==undefined)node.append(typeof child==='string'?document.createTextNode(child):child);return node;};
const dateLabel=date=>formatDate(date,language)||date;
function preference(key,fallback){try{return localStorage.getItem(key)||fallback;}catch{return fallback;}}
const preferred=preference('localwink-currency','EUR'),target=displayCurrencies.some(([code])=>code===preferred)?preferred:'EUR';
function converted(note){const result=convertPrice(note.amount,note.currency,target,state.rates[note.currency]||[],{mode:preference('localwink-fx-mode','reference'),personalRate:preference('localwink-personal-fx-'+note.currency+'-'+target,'')});return result?{amount:(result.kind==='same'?'':'≈ ')+formatAmount(result.amount,language,{fixed:true})+' '+target,label:result.kind==='personal'?t('Dein Wechselkurs'):result.kind==='same'?t('Gleiche Währung'):t('Referenzkurs {date}',{date:dateLabel(result.date)})}:{amount:'— '+target,label:t('Keine aktuelle Umrechnung verfügbar')};}
function noteCard(note){
 const amount=formatAmount(note.amount,language)+' '+note.currency,foreign=converted(note);
 const card=el('article',{class:'note-card'},el('p',{class:'note-kind'},t(note.archived?'Archivierte Preisnotiz':'Deine Beobachtung · ungeprüft')),el('h2',{},note.productName),el('p',{class:'note-place'},note.cityName+(note.shop?' · '+note.shop:' · '+t('Pin gespeichert'))),el('div',{class:'note-prices'},el('strong',{},amount),el('span',{},foreign.amount)),el('p',{class:'note-unit'},t('{unit} · beobachtet am {date}',{unit:note.unit,date:dateLabel(note.date)})),el('p',{class:'note-conversion'},foreign.label));
 if(note.photo?.dataUrl)card.append(el('img',{class:'note-photo',src:note.photo.dataUrl,alt:t('Dein privates Foto zu {name}',{name:note.productName}),loading:'lazy'}));
 if(note.location)card.append(el('a',{class:'text-button',href:link('orte.html?ort='+encodeURIComponent(note.cityId)+'&preisnotiz='+encodeURIComponent(note.id))},t('Pin auf Karte ansehen')));
 if(note.location)card.append(el('p',{class:'note-place'},'Pin: '+note.location.lat.toFixed(5)+', '+note.location.lon.toFixed(5)+(' · '+t(note.location.method==='manual'?'manuell gesetzt':'vom Gerät ermittelt / korrigiert'))));
 if(note.note)card.append(el('p',{class:'note-text'},note.note));
 card.append(el('p',{class:'note-source'},t('Deine Quellenangabe: {source}',{source:t(priceNoteSources[note.source]||'Unbekannt')})+(note.photo?' · '+t('Privates Foto vorhanden, noch nicht inhaltlich geprüft.'):'. '+t('Kein hochgeladener oder geprüfter Beleg.'))),el('div',{class:'note-actions'},el('a',{href:link('leicht.html?ort='+encodeURIComponent(note.cityId))},t('Preisübersicht öffnen')),el('button',{type:'button','data-note-archive':note.id,'data-archived':String(!note.archived)},t(note.archived?'Wiederherstellen':'Archivieren'))));return card;
}
function render(){
 const visible=selectPriceNotes(state.notes,{query:state.query,cityId:state.cityId,includeArchived:$('notes-archived').checked});
 $('notes-count').textContent=visible.length>1?t('{count} Notizen',{count:visible.length}):'';
 $('notes-list').replaceChildren(...visible.slice(0,state.limit).map(noteCard));$('notes-more').hidden=visible.length<=state.limit;
 if(!visible.length)$('notes-list').append(el('p',{class:'note-empty'},t(state.notes.length?'Keine passende Notiz':'Noch keine Notizen')));
 $('export-notes').disabled=!state.notes.length;
 const bases=[...new Set(visible.slice(0,60).map(note=>note.currency))].filter(base=>countries.some(country=>country.currency===base)).slice(0,5);
 for(const base of bases){if(state.requested.has(base))continue;state.requested.add(base);let storage;try{storage=localStorage;}catch{}loadRates(base,{storage,fallback:fxSnapshot}).then(result=>{state.rates[base]=result.rates;render();});}
}
async function reloadNotes(){
 try{const result=await readPriceNotes();state.notes=result.notes;state.legacy=result.legacy;
  const options=[...new Map(state.notes.map(note=>[note.cityId,note.cityName])).entries()].sort((a,b)=>a[1].localeCompare(b[1],localeFor(language)));
  $('notes-controls').hidden=!state.notes.length;
  $('notes-city').closest('div').hidden=options.length<2;
  $('notes-archived').closest('label').hidden=!state.notes.some(note=>note.archived);
  $('notes-query').closest('div').hidden=!state.notes.length;
  $('notes-city').replaceChildren(el('option',{value:'all'},t('Alle Orte')),...options.map(([value,label])=>el('option',{value},label)));$('notes-city').value=state.cityId;
  if(state.legacy.warning)$('notes-backup').open=true;
  $('legacy-note-warning').hidden=!state.legacy.warning;$('legacy-note-message').textContent=state.legacy.warning?ui.error(state.legacy.warning):'';render();
 }catch(caught){$('notes-error').textContent=ui.error(caught.message);$('notes-error').hidden=false;$('notes-count').textContent='';}
}
function download(filename,text){const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));el('a',{href:url,download:filename}).click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
const back=$('notes-prices-link');
if(returnCity){
 const route=new URLSearchParams({ort:returnCity.id});
 if(params.has('bereich'))route.set('bereich',params.get('bereich'));
 back.href=link('leicht.html?'+route);
 back.textContent=t('Zurück zu {city}',{city:returnCity.name});
 $('new-note-link').href=link('beitrag.html?ort='+encodeURIComponent(returnCity.id));
 $('notes-pin-link').href=link('orte.html?ort='+encodeURIComponent(returnCity.id));
}
$('notes-query').addEventListener('input',event=>{state.query=event.target.value;state.limit=30;render();});$('notes-city').addEventListener('change',event=>{state.cityId=event.target.value;state.limit=30;render();});$('notes-archived').addEventListener('change',()=>{state.limit=30;render();});$('notes-more').addEventListener('click',()=>{state.limit+=30;render();});
document.addEventListener('click',async event=>{const button=event.target.closest('[data-note-archive]');if(!button)return;button.disabled=true;try{await archivePriceNote(button.dataset.noteArchive,button.dataset.archived==='true');await reloadNotes();}catch(caught){$('notes-error').textContent=ui.error(caught.message);$('notes-error').hidden=false;button.disabled=false;}});
$('export-notes').addEventListener('click',async()=>{$('export-notes').disabled=true;try{const result=await readPriceNotes(),parts=await buildBackupParts(result.notes,{metadata:{format:'localwink-price-notes',version:1,exportedAt:new Date().toISOString()},field:'notes',maxBytes:notesBackupLimitBytes,maxRecords:notesBackupLimitRecords});showBackupDownloads($('notes-backup-downloads'),parts,'LocalWink-Preisnotizen');ui.backup($('notes-backup-downloads'),parts);}catch(caught){$('notes-error').textContent=ui.error(caught.message);$('notes-error').hidden=false;}finally{$('export-notes').disabled=!state.notes.length;}});
$('export-legacy').addEventListener('click',()=>{if(state.legacy?.raw)download('LocalWink-aeltere-Originalnotizen.json',state.legacy.raw);});
$('import-notes').addEventListener('click',()=>$('notes-backup-file').click());
$('notes-backup-file').addEventListener('change',async event=>{const file=event.target.files?.[0];if(!file)return;const status=$('notes-backup-status');status.hidden=false;status.textContent=t('Sicherung wird geprüft …');$('import-notes').disabled=true;
 try{if(file.size>notesBackupLimitBytes)throw new Error('Die Sicherung darf höchstens 10 MB groß sein.');const notes=parseNotesBackup(await file.text()),result=await importPriceNotes(notes);await reloadNotes();status.textContent=t('{added} Preisnotizen eingelesen · {skipped} vorhandene unverändert erhalten.',result);}
 catch(caught){status.textContent=ui.error(caught.message);}finally{$('import-notes').disabled=false;event.target.value='';}
});
addEventListener('pageshow',event=>{if(event.persisted)reloadNotes();});
await reloadNotes();
