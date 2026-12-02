import {validateLocation,contributionCategories} from './contribution-model.mjs';
import {validatePrivatePhoto} from './private-media.mjs';
import {cityContext,productsForCity} from './reise-data.mjs';
export const notesBackupLimitBytes=10*1024*1024,notesBackupLimitRecords=10000;
export const priceNoteSources={paid:'Selbst bezahlt',receipt:'Kassenbon / Rechnung',label:'Preisschild / Speisekarte',observation:'Eigene Beobachtung'};
export function localDate(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;
const idPattern=/^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|legacy-[0-9a-f]{8}-[0-9]+)$/i;
const bad=()=>new Error('Eine Preisnotiz enthält ungültige Angaben. Die gespeicherten Originaldaten bleiben erhalten.');
function text(value,max,required=false){if(typeof value!=='string'||value.length>max||(required&&!value.trim()))throw bad();return value;}
export function validateStoredNote(value,asOf=localDate()){
 if(!value||typeof value!=='object'||!idPattern.test(value.id||'')||value.schemaVersion!==1||typeof value.archived!=='boolean')throw bad();
 if(typeof value.amount!=='number'||!Number.isFinite(value.amount)||value.amount<=0||!validDate(value.date)||value.date>asOf||value.status!=='unreviewed-local-draft'||!Object.hasOwn(priceNoteSources,value.source))throw bad();
 if(!/^[a-z0-9-]{1,80}$/.test(value.cityId||'')||!/^[-a-z0-9]{1,100}$/.test(value.productId||'')||!/^[a-z]{2}$/.test(value.countryId||'')||!/^[A-Z]{3}$/.test(value.currency||''))throw bad();
 const city=cityContext(value.cityId);if(city&&(city.currency!==value.currency||city.country!==value.countryId))throw bad();
 const location=validateLocation(value.location),photo=validatePrivatePhoto(value.photo);
 if(value.category!==undefined&&!Object.hasOwn(contributionCategories,value.category))throw bad();
 const timestamp=Date.parse(value.createdAt);
 if(!Number.isFinite(timestamp)||new Date(timestamp).toISOString()!==value.createdAt)throw bad();
 return {id:value.id,schemaVersion:1,archived:value.archived,cityId:value.cityId,countryId:value.countryId,productId:value.productId,productName:text(value.productName||productsForCity(value.cityId).find(p=>p.id===value.productId)?.name||value.productId,200,true),cityName:text(value.cityName||city?.name||value.cityId,120,true),unit:text(value.unit,200,true),amount:value.amount,currency:value.currency,date:value.date,shop:text(value.shop,120,!location),source:value.source,note:text(value.note||'',300),status:'unreviewed-local-draft',createdAt:value.createdAt,...(value.category?{category:value.category}:{}),location,photo,mediaReview:'unreviewed-private'};
}
function legacyId(record,index){let hash=2166136261;for(const char of JSON.stringify(record)){hash^=char.charCodeAt(0);hash=Math.imul(hash,16777619);}return 'legacy-'+(hash>>>0).toString(16).padStart(8,'0')+'-'+index;}
export function parseLegacyNotes(raw,asOf=localDate()){
 if(raw===null||raw===undefined)return [];
 let records;try{records=JSON.parse(raw);}catch{throw bad();}if(!Array.isArray(records))throw bad();
 return records.map((record,index)=>validateStoredNote({...record,id:record?.id||legacyId(record,index),schemaVersion:1,archived:record?.archived===true},asOf));
}
export function parseNotesBackup(raw,asOf=localDate()){
 if(typeof raw!=='string'||raw.length>notesBackupLimitBytes||new TextEncoder().encode(raw).length>notesBackupLimitBytes)throw new Error('Bitte eine LocalWink-Notizensicherung mit höchstens 10 MB auswählen.');
 let data;try{data=JSON.parse(raw);}catch{throw bad();}
 if(data?.format!=='localwink-price-notes'||data.version!==1||!Array.isArray(data.notes)||data.notes.length>notesBackupLimitRecords)throw new Error('Dieses Sicherungsformat wird nicht unterstützt.');
 const seen=new Set();return data.notes.map(value=>{const note=validateStoredNote(value,asOf);if(seen.has(note.id))throw new Error('Die Sicherung enthält doppelte Notizkennungen. Nichts wurde übernommen.');seen.add(note.id);return note;});
}
export function mergePriceNotes(current,incoming){const ids=new Set(current.map(note=>note.id)),notes=current.slice();let skipped=0;for(const note of incoming){if(ids.has(note.id))skipped++;else{ids.add(note.id);notes.push(note);}}return {notes,added:notes.length-current.length,skipped};}
const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function selectPriceNotes(notes,{cityId='all',query='',includeArchived=false}={}){const q=norm(query);return notes.filter(note=>(includeArchived||!note.archived)&&(cityId==='all'||note.cityId===cityId)&&norm([note.productName,note.cityName,note.shop,note.note].join(' ')).includes(q)).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));}
