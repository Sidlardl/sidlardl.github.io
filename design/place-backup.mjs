import {validateLocation} from './contribution-model.mjs';
import {cityContext} from './reise-data.mjs';
import {validatePlaceDraft} from './places-model.mjs';
export const backupLimitBytes=50*1024*1024;
export const backupLimitRecords=5000;
const invalid=detail=>new Error('Sicherung nicht eingelesen: '+detail+' Vorhandene Entwürfe bleiben erhalten.');
export function parsePlaceBackup(text){
 if(typeof text!=='string')throw invalid('Bitte eine LocalWink-Sicherung auswählen.');
 if(text.length>backupLimitBytes||new TextEncoder().encode(text).length>backupLimitBytes)throw invalid('Die Datei darf höchstens 50 MB groß sein.');
 let data;try{data=JSON.parse(text);}catch{throw invalid('Die Datei enthält kein lesbares JSON.');}
 if(data?.format!=='localwink-private-places'||data.version!==1||!Array.isArray(data.places))throw invalid('Dieses Dateiformat wird nicht unterstützt.');
 if(data.places.length>backupLimitRecords)throw invalid('Die Datei enthält mehr als 5.000 Entwürfe.');
 const ids=new Set();
 return data.places.map((record,index)=>{
  const prefix='Entwurf '+(index+1)+': ';
  if(!record||typeof record!=='object'||Array.isArray(record))throw invalid(prefix+'Ungültiger Datensatz.');
  if(typeof record.name!=='string'||typeof record.note!=='string'||typeof record.kind!=='string'||typeof record.lat!=='number'||typeof record.lon!=='number')throw invalid(prefix+'Textfelder oder Koordinaten haben ein ungültiges Format.');
  if(record.location){const point=validateLocation(record.location);if(point.lat!==record.lat||point.lon!==record.lon||!cityContext(record.cityId)||cityContext(record.cityId).country!==record.country)throw invalid(prefix+'Standort und Reiseort passen nicht zusammen.');}
  const validation=validatePlaceDraft(record);
  if(!validation.ok)throw invalid(prefix+validation.error);
  if(typeof record.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(record.id)||ids.has(record.id))throw invalid(prefix+'Fehlende oder doppelte Kennung.');
  ids.add(record.id);
  if(record.schemaVersion!==1||(!record.location&&record.country!=='mu')||record.status!=='private-unverified'||typeof record.archived!=='boolean')throw invalid(prefix+'Unbekannter Entwurfsstatus.');
  if(typeof record.createdAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(record.createdAt)||!Number.isFinite(Date.parse(record.createdAt))||new Date(record.createdAt).toISOString()!==record.createdAt)throw invalid(prefix+'Ungültiges Erstellungsdatum.');
  let photo=null;
  if(record.photo!==null&&record.photo!==undefined){
   const p=record.photo,encoded=typeof p?.dataUrl==='string'?p.dataUrl:'';
   if(!Number.isInteger(p?.width)||!Number.isInteger(p?.height)||p.width<1||p.height<1||p.width>1200||p.height>1200||encoded.length>Math.ceil(2*1024*1024/3)*4+24||!/^data:image\/jpeg;base64,(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded))throw invalid(prefix+'Fotoformat oder Fotogröße ist ungültig.');
   let bytes;try{bytes=atob(encoded.slice(encoded.indexOf(',')+1));}catch{throw invalid(prefix+'Das Foto ist beschädigt.');}
   if(bytes.length<4||bytes.charCodeAt(0)!==255||bytes.charCodeAt(1)!==216||bytes.charCodeAt(bytes.length-2)!==255||bytes.charCodeAt(bytes.length-1)!==217)throw invalid(prefix+'Kein gültiges JPEG-Foto.');
   photo={dataUrl:encoded,width:p.width,height:p.height};
  }
  return {...validation.draft,id:record.id,schemaVersion:1,createdAt:record.createdAt,archived:record.archived,photo,mediaReview:'unreviewed-private'};
 });
}
