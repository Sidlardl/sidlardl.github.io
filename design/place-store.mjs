// Private device drafts only. No upload endpoint or public publishing path.
import {readPhotoDimensions,MAX_PHOTO_PIXELS} from './image-dimensions.mjs';
let database;
function openDatabase(){
 if(database)return database;
 database=new Promise((resolve,reject)=>{
  if(!('indexedDB' in globalThis)){reject(new Error('Lokale Fotospeicherung wird von diesem Browser nicht unterstützt.'));return;}
  const request=indexedDB.open('localwink-place-drafts-v1',2);
  request.onupgradeneeded=()=>{for(const name of ['places','priceNotes'])if(!request.result.objectStoreNames.contains(name))request.result.createObjectStore(name,{keyPath:'id'});};
  request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();database=null;};resolve(db);};
  request.onerror=()=>reject(new Error('Lokaler Speicher nicht verfügbar. Deine Eingaben bleiben erhalten.'));
  request.onblocked=()=>reject(new Error('Bitte andere LocalWink-Tabs schließen und erneut versuchen.'));
 }).catch(error=>{database=null;throw error;});
 return database;
}
export {openDatabase as openPrivateDatabase};
// Store image bytes so local drafts also work where WebKit rejects Blob writes.
async function encodeDraft(record){
 if(!record.photo?.blob)return record;
 const {blob,...photo}=record.photo;
 return {...record,photo:{...photo,bytes:await blob.arrayBuffer()}};
}
function decodeDraft(record){
 if(!record.photo?.bytes)return record;
 const {bytes,...photo}=record.photo;
 return {...record,photo:{...photo,blob:new Blob([bytes],{type:photo.mimeType})}};
}
export async function readPlaceDrafts(){
 const db=await openDatabase();
 return new Promise((resolve,reject)=>{const request=db.transaction('places','readonly').objectStore('places').getAll();request.onsuccess=()=>resolve(request.result.map(decodeDraft).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))));request.onerror=()=>reject(new Error('Gespeicherte Orte konnten nicht gelesen werden.'));});
}
export async function savePlaceDraft(draft,photo=null){
 const db=await openDatabase();
 const record={...draft,id:crypto.randomUUID(),schemaVersion:1,createdAt:new Date().toISOString(),archived:false,photo};
 const stored=await encodeDraft(record);
 return new Promise((resolve,reject)=>{const tx=db.transaction('places','readwrite');tx.objectStore('places').add(stored);tx.oncomplete=()=>resolve(record);tx.onerror=()=>reject(new Error('Speichern fehlgeschlagen. Möglicherweise ist der Gerätespeicher voll. Deine Eingaben bleiben erhalten.'));tx.onabort=()=>reject(new Error('Der lokale Speichervorgang wurde abgebrochen. Deine Eingaben bleiben erhalten.'));});
}
export async function archivePlaceDraft(id,archived){
 const db=await openDatabase();
 return new Promise((resolve,reject)=>{const tx=db.transaction('places','readwrite'),store=tx.objectStore('places'),request=store.get(id);request.onsuccess=()=>{if(request.result)store.put({...request.result,archived:!!archived});};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(new Error('Der Entwurf konnte nicht aktualisiert werden.'));});
}
// Validate the entire backup and decode every photo before opening this transaction.
// Existing IDs are deliberately preserved, including an archive status changed later.
export async function importPlaceDrafts(records){
 const db=await openDatabase();
 const stored=await Promise.all(records.map(encodeDraft));
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('places','readwrite'),store=tx.objectStore('places');let added=0,skipped=0;
  for(const record of stored){const request=store.get(record.id);request.onsuccess=()=>{if(request.result)skipped++;else{store.add(record);added++;}};}
  tx.oncomplete=()=>resolve({added,skipped});
  tx.onerror=tx.onabort=()=>reject(new Error('Die Sicherung konnte nicht gespeichert werden. Es wurden keine Entwürfe aus dieser Datei übernommen.'));
 });
}
export async function preparePhoto(file){
 if(!file)return null;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Bitte ein Foto als JPEG, PNG oder WebP auswählen.');
 if(file.size>12*1024*1024)throw new Error('Bitte ein Foto mit höchstens 12 MB auswählen.');
 readPhotoDimensions(await file.arrayBuffer(),file.type);
 const url=URL.createObjectURL(file);
 try{
  const image=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('Das Foto konnte nicht geöffnet werden. Bitte ein anderes Bild wählen.'));image.src=url;});
  if(!image.naturalWidth||!image.naturalHeight)throw new Error('Das Foto hat keine lesbare Bildgröße.');
  if(image.naturalWidth*image.naturalHeight>MAX_PHOTO_PIXELS)throw new Error('Bitte ein Foto mit höchstens 80 Megapixeln auswählen.');
  const ratio=Math.min(1,1200/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
  const context=canvas.getContext('2d');if(!context)throw new Error('Fotovorbereitung wird nicht unterstützt.');
  context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.82));
  if(!blob||blob.size>2*1024*1024)throw new Error('Das Foto konnte nicht ausreichend verkleinert werden.');
  return {blob,width:canvas.width,height:canvas.height,mimeType:'image/jpeg'};
 }finally{URL.revokeObjectURL(url);}
}
