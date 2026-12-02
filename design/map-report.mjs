import {contributionCategories, validateContribution} from './contribution-model.mjs';
import {addPriceNote} from './price-notes-store.mjs';
import {localDate} from './price-notes-model.mjs';
import {serializePrivatePhoto} from './private-media.mjs';
import {preparePhoto} from './place-store.mjs';
import {lockFormControls} from './form-lock.mjs';

export function createMapReport({el,ui,currentCity,cityLink,onSaved}){
 const tr=(de,en)=>ui.language==='de'?de:en;
 const label=(title,field)=>el('label',{},el('span',{},title),field);
 const options={food:tr('Lebensmittel','Groceries'),dining:tr('Essen','Food'),
  activities:tr('Erleben','Things to do'),shopping:tr('Einkaufen','Shopping')};
 const category=el('select',{name:'category'});
 for(const key of Object.keys(contributionCategories))category.append(el('option',{value:key},options[key]));
 const name=el('input',{name:'name',maxlength:120,required:'',placeholder:tr('z. B. Espresso','e.g. espresso')});
 const amount=el('input',{name:'amount',required:'',inputmode:'decimal',placeholder:'0.00'});
 const amountLabel=el('span');
 const unit=el('input',{name:'unit',maxlength:200,required:'',placeholder:tr('z. B. 1 Tasse','e.g. 1 cup')});
 const shop=el('input',{name:'shop',maxlength:120,required:''});
 const date=el('input',{name:'date',type:'date',required:''});
 const photo=el('input',{name:'photo',type:'file',accept:'image/*'});
 const result=el('p',{class:'map-muted',role:'status',hidden:''});
 const notes=el('a',{class:'map-action',hidden:''},tr('In meinen Preisnotizen öffnen','Open in my price notes'));
 const save=el('button',{type:'submit',class:'map-cta'},tr('Privat speichern','Save privately'));
 const form=el('form',{class:'map-quick-report'},
  label(tr('Kategorie','Category'),category),label(tr('Artikel oder Aktivität','Item or activity'),name),
  el('div',{class:'map-report-amount'},el('label',{},amountLabel,amount),label(tr('Einheit','Unit'),unit)),
  label(tr('Ort oder Geschäft','Place or shop'),shop),label(tr('Kaufdatum','Purchase date'),date),
  label(tr('Belegfoto (optional)','Photo of receipt (optional)'),photo),save,result,notes);
 let city,basePlace,baseOffer,dirty=false,saving=false;

 function setCity(){
  city=currentCity();
  amountLabel.textContent=tr('Betrag in ','Amount in ')+city.currency;
  date.max=localDate();
  if(!date.value)date.value=date.max;
 }
 function prepare(place=null,offer=null){
  if(saving||dirty)return;
  form.reset();
  setCity();
  basePlace=place;
  baseOffer=offer;
  name.value=offer?.name||'';
  unit.value=offer?.unit||'';
  shop.value=place?.name||'';
  const byKind={grocery:'food',shop:'shopping',activity:'activities'};
  category.value=byKind[place?.kind]||'dining';
  result.hidden=true;
  notes.hidden=true;
 }
 form.addEventListener('input',()=>{
  dirty=true;
  result.hidden=true;
  notes.hidden=true;
 });
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(saving)return;
  const values=Object.fromEntries(new FormData(form));
  const location=basePlace&&values.shop.trim()===basePlace.name?{lat:basePlace.lat,lon:basePlace.lon,method:'manual'}:null;
  const draft=validateContribution({...values,mode:'price',cityId:city.id,amountCurrency:city.currency,location},localDate());
  const file=photo.files[0];
  const tell=(text)=>{result.hidden=false;result.textContent=text;};
  if(!draft.ok){tell(ui.error(draft.error));return;}
  saving=true;
  const unlock=lockFormControls(form);
  tell(tr('Wird gespeichert …','Saving…'));
  let note;
  try{
   const prepared=file?await preparePhoto(file):null;
   note=await addPriceNote({...draft.draft,photo:await serializePrivatePhoto(prepared)});
  }catch{
   tell(tr('Speichern fehlgeschlagen. Deine Eingaben bleiben erhalten.','Saving failed. Your entries are still in the form.'));
   return;
  }finally{unlock();saving=false;}
  const place=basePlace;
  const sameOffer=baseOffer&&location&&values.name.trim()===baseOffer.name&&values.unit.trim()===baseOffer.unit;
  const offer=sameOffer?baseOffer:null;
  dirty=false;
  basePlace=null;
  baseOffer=null;
  const dest=cityLink('notizen.html',{ort:city.id});
  form.reset();
  setCity();
  notes.href=ui.link(dest);
  notes.hidden=false;
  tell(tr('Preis privat gespeichert.','Price saved privately.'));
  onSaved({note,place,offer});
 });
 addEventListener('beforeunload',event=>{
  if(!saving&&!dirty)return;
  event.preventDefault();
  event.returnValue='';
 });
 prepare();
 return {form,prepare,get busy(){return dirty||saving;}};
}
