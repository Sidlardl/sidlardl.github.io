import {translate} from './i18n.mjs';
import {offlineMessages} from './offline-messages.mjs';
export function addMapTiles(map,status,retry,tileOptions={}){
 const layer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',keepBuffer:1,...tileOptions});
 let loaded=0,failed=0,timer,statusKey='',hasError=false;
 const render=()=>{const language=document.documentElement.lang;status.textContent=statusKey?translate(offlineMessages,language,statusKey):'';status.hidden=!statusKey;retry.textContent=translate(offlineMessages,language,'mapRetry');retry.hidden=!hasError;};
 const show=(key,error=false)=>{statusKey=key;hasError=error;render();};
 window.addEventListener('localwink:languagechange',render);
 const begin=()=>{loaded=0;failed=0;clearTimeout(timer);show('mapLoading');timer=setTimeout(()=>{if(!loaded)show('mapUnavailable',true);},9000);};
 layer.on('loading',begin).on('tileload',()=>{loaded++;clearTimeout(timer);show(failed?'mapPartial':'',failed>0);}).on('tileerror',()=>{failed++;show('mapFailed',true);}).on('load',()=>{clearTimeout(timer);if(failed)show('mapMissing',true);else if(loaded)show('');});
 retry.addEventListener('click',()=>{begin();layer.redraw();map.invalidateSize();});
 begin();layer.addTo(map);return layer;
}
