// Inspect dimensions before the browser allocates decoded pixels. This is not
// a full image decoder; browser decoding and the post-decode limit still apply.
// Formats: W3C PNG §11.2.1, ITU-T T.81 §B.2.2, Google WebP container/bitstream specs.
// https://www.w3.org/TR/png-3/#11IHDR
// https://www.w3.org/Graphics/JPEG/itu-t81.pdf
// https://developers.google.com/speed/webp/docs/riff_container
// https://developers.google.com/speed/webp/docs/webp_lossless_bitstream_specification
export const MAX_PHOTO_PIXELS=80000000;
const invalid=()=>new Error('Die Bildgröße ist nicht sicher lesbar. Bitte das Foto als JPEG, PNG oder WebP neu speichern.');
const animated=()=>new Error('Bitte ein einzelnes Foto statt einer animierten Bilddatei auswählen.');
function dimensions(width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0)throw invalid();
 if(width*height>MAX_PHOTO_PIXELS)throw new Error('Bitte ein Foto mit höchstens 80 Megapixeln auswählen.');
 return {width,height};
}
export function readPhotoDimensions(input,mime){
 const b=input instanceof Uint8Array?input:input instanceof ArrayBuffer?new Uint8Array(input):null;
 if(!b||!b.length||b.length>12*1024*1024)throw invalid();
 const view=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const need=(offset,length)=>{if(offset<0||offset+length>b.length)throw invalid();};
 const u16=(offset,little=false)=>{need(offset,2);return view.getUint16(offset,little);};
 const u32=(offset,little=false)=>{need(offset,4);return view.getUint32(offset,little);};
 const u24=offset=>{need(offset,3);return b[offset]+b[offset+1]*256+b[offset+2]*65536;};
 const text=(offset,length)=>{need(offset,length);return String.fromCharCode(...b.subarray(offset,offset+length));};
 if(mime==='image/png'){
  need(0,33);
  if(![137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v)||u32(8)!==13||text(12,4)!=='IHDR')throw invalid();
  const result=dimensions(u32(16),u32(20));let ended=false;
  for(let offset=33;offset<b.length;){
   need(offset,12);const size=u32(offset),kind=text(offset+4,4);need(offset+12,size);
   if(kind==='acTL'||kind==='fcTL'||kind==='fdAT')throw animated();
   if(kind==='IHDR')throw invalid();
   offset+=size+12;
   if(kind==='IEND'){if(size!==0||offset!==b.length)throw invalid();ended=true;break;}
  }
  if(!ended)throw invalid();return result;
 }
 if(mime==='image/jpeg'){
  if(u16(0)!==0xffd8)throw invalid();let result=null,offset=2;
  while(offset<b.length){
   if(b[offset++]!==0xff)throw invalid();while(b[offset]===0xff)offset++;
   need(offset,1);const marker=b[offset++];
   if(marker===0xda){if(!result)throw invalid();return result;}
   if(marker===0xd9||marker===0x00||marker===0xd8||marker===0xde)throw invalid();
   if(marker===0x01||marker>=0xd0&&marker<=0xd7)continue;
   const size=u16(offset);if(size<2)throw invalid();need(offset,size);
   if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){
    if(result||size<8)throw invalid();result=dimensions(u16(offset+5),u16(offset+3));
    if(size!==8+3*b[offset+7])throw invalid();
   }
   offset+=size;
  }
  throw invalid();
 }
 if(mime==='image/webp'){
  if(text(0,4)!=='RIFF'||text(8,4)!=='WEBP'||u32(4,true)+8!==b.length)throw invalid();
  let canvas=null,frame=null;
  for(let offset=12;offset<b.length;){
   need(offset,8);const kind=text(offset,4),size=u32(offset+4,true),start=offset+8;need(start,size+(size%2));
   if(kind==='ANIM'||kind==='ANMF')throw animated();
   if(kind==='VP8X'){
    if(canvas||frame||size<10)throw invalid();if(b[start]&2)throw animated();
    canvas=dimensions(u24(start+4)+1,u24(start+7)+1);
   }else if(kind==='VP8 '){
    if(frame||size<10||b[start]&1||text(start+3,3)!=='\x9d\x01\x2a')throw invalid();
    frame=dimensions(u16(start+6,true)&0x3fff,u16(start+8,true)&0x3fff);
   }else if(kind==='VP8L'){
    if(frame||size<5||b[start]!==47)throw invalid();const bits=u32(start+1,true);if(bits>>>29)throw invalid();
    frame=dimensions((bits&0x3fff)+1,((bits>>>14)&0x3fff)+1);
   }
   offset=start+size+(size%2);
  }
  if(!frame||canvas&&(canvas.width!==frame.width||canvas.height!==frame.height))throw invalid();
  return canvas||frame;
 }
 throw invalid();
}
