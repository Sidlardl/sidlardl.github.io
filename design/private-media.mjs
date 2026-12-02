import {readPhotoDimensions} from './image-dimensions.mjs';
import {preparePhoto} from './place-store.mjs';
// These are private attachments. No client-side flag authorizes publication.
export function validatePrivatePhoto(photo){
 if(photo===null||photo===undefined)return null;
 const encoded=photo.dataUrl;
 if(typeof encoded!=='string'||encoded.length>2796230||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(encoded))throw new Error('Das Foto hat kein unterstütztes Format. Videos werden nicht angenommen.');
 let bytes;try{bytes=Uint8Array.from(atob(encoded.split(',')[1]),c=>c.charCodeAt(0));}catch{throw new Error('Das Foto ist beschädigt.');}
 const size=readPhotoDimensions(bytes.buffer,'image/jpeg');
 if(size.width!==photo.width||size.height!==photo.height||size.width>1200||size.height>1200||bytes.length>2*1024*1024)throw new Error('Ungültige Fotogröße.');
 return {dataUrl:encoded,width:size.width,height:size.height};
}
export async function serializePrivatePhoto(photo){
 if(!photo)return null;
 return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(validatePrivatePhoto({dataUrl:reader.result,width:photo.width,height:photo.height}));reader.onerror=()=>reject(new Error('Foto konnte nicht gespeichert werden.'));reader.readAsDataURL(photo.blob);});
}
export async function sanitizeImportedPhoto(photo){
 const valid=validatePrivatePhoto(photo);if(!valid)return null;
 const bytes=Uint8Array.from(atob(valid.dataUrl.split(',')[1]),c=>c.charCodeAt(0));
 return serializePrivatePhoto(await preparePhoto(new Blob([bytes],{type:'image/jpeg'})));
}
