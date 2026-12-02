import {createContributionLanguage} from './contribution-language.mjs';
import {contributionClient as api} from './contribution-api.mjs';
const L10n=createContributionLanguage(),t=L10n.t;L10n.apply();
const $=id=>document.getElementById(id),el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
async function load(){
 $('reload-contributions').disabled=true;$('contributions-status').textContent=t('Beiträge werden geladen …');
 try{
  await api.session();const data=await api.request('contributions');$('own-contributions').replaceChildren();
  $('contributions-status').textContent=data.items.length?(data.items.length===1?t('1 eingereichter Beitrag'):t('{count} eingereichte Beiträge',{count:data.items.length})):t('Du hast noch nichts eingereicht. Private Notizen werden nicht automatisch geteilt.');
  for(const item of data.items){
   const card=el('article','');card.className='community-card';card.append(el('h2',item.name));const status=el('p',item.statusLabel);status.className='status';card.append(status);
   if(item.reason)card.append(el('p',item.reason));
   const actions=el('div','');actions.className='community-actions';
   if(item.canAppeal){const appeal=el('button',t('Erneut prüfen lassen'));appeal.className='text-button';appeal.addEventListener('click',async()=>{appeal.disabled=true;try{await api.appeal(item.id);await load();}catch(error){$('contributions-status').textContent=error.message;appeal.disabled=false;}});actions.append(appeal);}
   const remove=el('button',t('Entfernen'));remove.className='text-button';remove.addEventListener('click',async()=>{if(!confirm(t('Diesen eingereichten Beitrag entfernen? Deine private Notiz bleibt erhalten.')))return;remove.disabled=true;try{await api.remove(item.id);await load();}catch(error){$('contributions-status').textContent=error.message;remove.disabled=false;}});actions.append(remove);card.append(actions);$('own-contributions').append(card);
  }
 }catch(error){$('contributions-status').textContent=error.message;}
 finally{$('reload-contributions').disabled=false;}
}
$('reload-contributions').addEventListener('click',load);load();
