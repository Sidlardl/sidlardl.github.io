import {comparisonGroups,photos,photoOfferIds} from './comparison-dining-data.mjs';

export const groups=comparisonGroups;
export const dishKey=item=>photoOfferIds[item.id]||item.id;

function link(text,href){
 const a=document.createElement('a');
 Object.assign(a,{textContent:text,href,target:'_blank',rel:'noopener noreferrer'});
 return a;
}

export function thumbnail(range,label,{language}){
 const photo=photos[dishKey(range)];
 if(!photo)return null;
 const wrapper=document.createElement('span');
 wrapper.className='product-label';
 const img=document.createElement('img');
 Object.assign(img,{className:'product-thumb',src:photo.image,alt:'',width:160,height:160,loading:'lazy',decoding:'async'});
 const example=document.createElement('span');
 const meta=label.querySelector('.price-location');
 example.className=meta?'dish-example-inline':'item-unit';
 example.textContent=(meta?.textContent?' · ':'')+(language==='en'?'Example photo':'Beispielbild');
 img.addEventListener('error',()=>{img.remove();example.remove();},{once:true});
 (meta||label).append(example);
 wrapper.append(img,label);
 return wrapper;
}

export function credit(range,{language}){
 const photo=photos[dishKey(range)];
 if(!photo)return null;
 const item=document.createElement('p');
 item.className='muted';
 const change=language==='en'?'Cropped and compressed':'Zugeschnitten und komprimiert';
 item.append(link(photo.title+' · '+photo.author,photo.source),' · ',link(photo.licenseLabel,photo.license),' · '+change);
 return item;
}
