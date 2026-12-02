// Every exported part must fit the same limits as its importer.
export async function buildBackupParts(records,{metadata,field,maxBytes,maxRecords,serialize=record=>record}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<=0||!Number.isSafeInteger(maxRecords)||maxRecords<=0)throw new Error('Ungültige Sicherungsgrenze.');
 const empty=JSON.stringify({...metadata,[field]:[]}),prefix=empty.slice(0,-2),suffix=']}',encoder=new TextEncoder(),baseBytes=encoder.encode(empty).length;
 if(baseBytes>maxBytes)throw new Error('Sicherungskopf überschreitet die Dateigrenze.');
 const parts=[];let entries=[],bytes=baseBytes;
 const flush=()=>{if(entries.length)parts.push({text:prefix+entries.join(',')+suffix,count:entries.length,bytes});entries=[];bytes=baseBytes;};
 for(const record of records){
  const text=JSON.stringify(await serialize(record));if(typeof text!=='string')throw new Error('Ein Datensatz kann nicht gesichert werden.');
  const size=encoder.encode(text).length;
  if(baseBytes+size>maxBytes)throw new Error('Einzelner Datensatz überschreitet die Sicherungsgrenze. Die gespeicherten Originaldaten bleiben erhalten.');
  if(entries.length&&(entries.length>=maxRecords||bytes+1+size>maxBytes))flush();
  bytes+=size+(entries.length?1:0);entries.push(text);
 }
 flush();return parts;
}

const activeDownloads=new Map();
export function showBackupDownloads(container,parts,basename){
 for(const url of activeDownloads.get(container)||[])URL.revokeObjectURL(url);
 const urls=[];activeDownloads.set(container,urls);container.replaceChildren();container.hidden=false;
 const message=document.createElement('p');message.textContent=parts.length>1?'Deine Sicherung besteht aus '+parts.length+' Teilen. Lade alle Teile herunter und bewahre sie zusammen auf. Zum Wiederherstellen jeden Teil einzeln einlesen.':'Sicherung bereit. Falls der Download nicht startet, tippe auf den Link.';container.append(message);
 const list=document.createElement('ol');container.append(list);
 for(const [index,part] of parts.entries()){
  const url=URL.createObjectURL(new Blob([part.text],{type:'application/json'}));urls.push(url);
  const item=document.createElement('li'),link=document.createElement('a');link.href=url;link.download=basename+(parts.length>1?'-Teil-'+String(index+1).padStart(2,'0')+'-von-'+parts.length:'')+'.json';link.textContent=parts.length>1?'Teil '+(index+1)+' herunterladen ('+part.count+' Einträge)':'Sicherung herunterladen';item.append(link);list.append(item);
  if(parts.length===1)link.click();
 }
}
if(typeof addEventListener==='function')addEventListener('pagehide',event=>{if(event.persisted)return;for(const urls of activeDownloads.values())for(const url of urls)URL.revokeObjectURL(url);activeDownloads.clear();});
