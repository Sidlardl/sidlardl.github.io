import {placesText} from './places-language.mjs';
import {localeFor,formatDate} from './i18n.mjs';
import {contributionClient as api} from './contribution-api.mjs';
import {contributionCategory} from './contribution-model.mjs';
const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};let sequence=0;
export async function renderCommunity(cityId,category,{query='',renderPrice,language=document.documentElement.lang}={}){
 const t=(text,values)=>placesText(text,language,values);
 const root=document.getElementById('community-section');if(!root)return;const ticket=++sequence;root.replaceChildren();root.hidden=true;if(!cityId)return;
 try{
  const data=await api.request('community?cityId='+encodeURIComponent(cityId)+'&category='+encodeURIComponent(contributionCategory(category)));
  if(ticket!==sequence||!data.items?.length)return;
  const terms=query.toLocaleLowerCase('de').trim();data.items=data.items.filter(item=>!terms||(item.name+' '+item.shop).toLocaleLowerCase('de').includes(terms));if(!data.items.length)return;
  root.hidden=false;root.append(el('h2',t('Aus der Community')),el('p',t('Tatsächlich bezahlt, von Reisenden gemeldet. Inhaltsgeprüft; der Preis ist keine unabhängige Bestätigung oder Preisgarantie.')));
  const list=el('div','');list.className='community-list';
  for(const item of data.items){
   const card=el('article','');card.className='community-card';card.append(el('h3',item.name));
   if(item.photoUrl&&/^\/api\/media\/[a-f0-9-]+$/.test(item.photoUrl)){const img=document.createElement('img');img.src=item.photoUrl;img.alt=t('Foto zum Beitrag {name}',{name:item.name});img.loading='lazy';img.width=600;img.height=400;card.append(img);}
   if(item.amount&&renderPrice){card.append(renderPrice(item),el('p',item.unit));}
   else if(item.amount){const amount=el('p',new Intl.NumberFormat(localeFor(language),{maximumFractionDigits:4}).format(Number(item.amount))+' '+item.currency+' · '+item.unit);amount.className='amount';card.append(amount);}
   card.append(el('p',(item.shop?item.shop+' · ':'')+(formatDate(item.date,language)||item.date)));if(item.note)card.append(el('p',item.note));
   const details=el('details','');details.append(el('summary',t('Beitrag melden')));const label=el('label',t('Grund'));const select=document.createElement('select');for(const [value,name] of [['wrong_price',t('Preis stimmt nicht')],['offensive',t('Unangemessener Inhalt')],['privacy',t('Private Daten')],['other',t('Anderer Grund')]]){const option=el('option',name);option.value=value;select.append(option);}label.append(select);const report=el('button',t('Meldung senden'));report.className='text-button';const feedback=el('p','');feedback.setAttribute('role','status');report.addEventListener('click',async()=>{report.disabled=true;try{await api.report(item.id,select.value);card.replaceChildren(el('p',t('Danke. Der Beitrag wird erneut geprüft.')));}catch(error){feedback.textContent=t('Meldung konnte nicht gesendet werden. Bitte erneut versuchen.');report.disabled=false;}});details.append(label,report,feedback);card.append(details);list.append(card);
  }
  root.append(list);
 }catch{/* Source price browsing remains available offline and during API outages. */}
}
