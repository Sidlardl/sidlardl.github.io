import {sanitizeImportedPhoto} from './private-media.mjs';
import {openPrivateDatabase} from './place-store.mjs';
import {parseLegacyNotes,validateStoredNote} from './price-notes-model.mjs';
let migration;
async function insertNotes(records){
 const db=await openPrivateDatabase();
 return new Promise((resolve,reject)=>{const tx=db.transaction('priceNotes','readwrite'),store=tx.objectStore('priceNotes');let added=0,skipped=0;
  for(const record of records){const request=store.get(record.id);request.onsuccess=()=>{if(request.result)skipped++;else{store.add(record);added++;}};}
  tx.oncomplete=()=>resolve({added,skipped});tx.onerror=tx.onabort=()=>reject(new Error('Preisnotizen konnten nicht gespeichert werden. Vorhandene Notizen bleiben erhalten.'));
 });
}
async function migrateLegacy(){
 if(migration)return migration;
 migration=(async()=>{let raw,oldDesign;try{raw=localStorage.getItem('localwink-price-drafts-v2');oldDesign=localStorage.getItem('localwink-price-drafts-v1');}catch{return {warning:null,raw:null};}
  const rescue={};
  if(oldDesign!==null){let empty=false;try{const parsed=JSON.parse(oldDesign);empty=Array.isArray(parsed)&&parsed.length===0;}catch{}if(!empty)rescue['localwink-price-drafts-v1']=oldDesign;}
  if(raw!==null){try{await insertNotes(parseLegacyNotes(raw));}catch{rescue['localwink-price-drafts-v2']=raw;}}
  if(!Object.keys(rescue).length)return {warning:null,raw:null};
  return {warning:'Ältere Entwurfsdaten benötigen eine Prüfung, zum Beispiel wegen fehlender Ortsangaben. Die Originaldaten sind erhalten und können separat gesichert werden.',raw:JSON.stringify({format:'localwink-legacy-price-rescue',version:1,originalStorage:rescue},null,2)};
 })();return migration;
}
export async function readPriceNotes(){
 const legacy=await migrateLegacy(),db=await openPrivateDatabase();
 const notes=await new Promise((resolve,reject)=>{const request=db.transaction('priceNotes','readonly').objectStore('priceNotes').getAll();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(new Error('Preisnotizen konnten nicht gelesen werden. Bitte später erneut versuchen.'));});
 return {notes,legacy};
}
export async function addPriceNote(draft){
 await migrateLegacy();const record=validateStoredNote({...draft,id:crypto.randomUUID(),schemaVersion:1,archived:false,createdAt:new Date().toISOString()});await insertNotes([record]);return record;
}
export async function archivePriceNote(id,archived){
 const db=await openPrivateDatabase();
 return new Promise((resolve,reject)=>{const tx=db.transaction('priceNotes','readwrite'),store=tx.objectStore('priceNotes'),request=store.get(id);request.onsuccess=()=>{if(request.result)store.put({...request.result,archived:!!archived});};tx.oncomplete=()=>resolve();tx.onerror=tx.onabort=()=>reject(new Error('Der Archivstatus konnte nicht gespeichert werden.'));});
}
export async function importPriceNotes(notes){await migrateLegacy();const records=[];for(const note of notes){const record=validateStoredNote(note);record.photo=await sanitizeImportedPhoto(record.photo);records.push(record);}return insertNotes(records);}
