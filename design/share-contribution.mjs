import {createContributionLanguage} from './contribution-language.mjs';
import {serializePrivatePhoto} from './private-media.mjs';
import {submissionPayload,contributionClient as api} from './contribution-api.mjs';
const $=id=>document.getElementById(id);
export async function configureSharing(draft){
 const L10n=createContributionLanguage(),t=L10n.t;
 const panel=$('share-panel'),button=$('share-submit'),status=$('share-status');
 if(!panel)return;
 panel.hidden=false;button.disabled=true;status.textContent=t('Verbindung wird geprüft …');
 const requestId=crypto.randomUUID();let prepared=null;
 try{
  const health=await api.request('health');
  if(!health.contributions)throw Error(t('Gemeinsame Beiträge sind noch nicht verfügbar. Dein Fund bleibt privat gespeichert.'));
  status.textContent=health.moderationConfigured?t('Dein Beitrag wird vor der Freigabe geprüft.'):t('Du kannst den Beitrag einreichen. Die Freigabe wartet noch auf die Verbindung zur Bildprüfung.');
  $('share-consent').addEventListener('change',()=>{button.disabled=!$('share-consent').checked;});
  button.addEventListener('click',async()=>{
   if(!$('share-consent').checked||button.disabled)return;
   button.disabled=true;$('share-consent').disabled=true;status.textContent=t('Wird zur Prüfung eingereicht …');
   try{
    if(!prepared){let photo;try{photo=await serializePrivatePhoto(draft.photo);}catch(error){throw Error(L10n.error(error.message));}prepared=submissionPayload({...draft,requestId,photo});}
    const result=await api.submit(prepared);
    status.textContent=t('Eingereicht · {status}. Dein privater Eintrag bleibt erhalten.',{status:result.statusLabel});
    button.hidden=true;$('share-consent-label').hidden=true;$('shared-contributions-link').hidden=false;
   }catch(error){status.textContent=error.message;$('share-consent').disabled=false;button.disabled=false;}
  });
 }catch(error){status.textContent=error.message;}
}
