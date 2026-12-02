
import {catalogOffers} from './catalog-model.mjs';
import {countries,cities} from './destinations-data.mjs';
export {countries,cities};
export const categories=[
 {id:'produce',name:'Obst & Gemüse',scene:'produce'},
 {id:'groceries',name:'Supermarkt',scene:'groceries'},
 {id:'dining',name:'Essen gehen',scene:'dining'},
 {id:'shopping',name:'Kleidung & Souvenirs',scene:'shopping'},
 {id:'essentials',name:'Reisebedarf',scene:'essentials'},
 {id:'activities',name:'Aktivitäten',scene:'water'}
];
const genericProducts=[
 {id:'tomatoes',name:'Tomaten',unit:'1 kg · lose Ware',category:'produce'},
 {id:'bananas',name:'Bananen',unit:'1 kg · lose Ware',category:'produce'},
 {id:'apples',name:'Äpfel',unit:'1 kg · lose Ware',category:'produce'},
 {id:'potatoes',name:'Kartoffeln',unit:'1 kg · lose Ware',category:'produce'},
 {id:'water',name:'Wasser, still',unit:'1 Liter · ohne Pfand',category:'groceries'},
 {id:'bread',name:'Frisches Brot',unit:'500 g · einfaches Brot',category:'groceries'},
 {id:'milk',name:'Milch',unit:'1 Liter · Vollmilch',category:'groceries'},
 {id:'eggs',name:'Eier',unit:'6 Stück · Standardgröße',category:'groceries'},
 {id:'street-meal',name:'Eine Mahlzeit am Imbiss',unit:'1 Portion · ohne Getränk',category:'dining',segment:'street'},
 {id:'simple-meal',name:'Hauptgericht im einfachen Restaurant',unit:'1 Hauptgericht · ohne Getränk',category:'dining',segment:'simple'},
 {id:'fine-meal',name:'Hauptgericht im gehobenen Restaurant',unit:'1 Hauptgericht · ohne Getränk',category:'dining',segment:'upscale'},
 {id:'shirt',name:'Baumwoll-T-Shirt',unit:'1 Stück · einfache Ausführung',category:'shopping'},
 {id:'magnet',name:'Souvenirmagnet',unit:'1 Stück · Standardmotiv',category:'shopping'},
 {id:'ceramic',name:'Kleine Keramikschale',unit:'1 Stück · etwa 12 cm',category:'shopping'},
 {id:'suncream',name:'Sonnencreme LSF 50',unit:'200 ml · Standardprodukt',category:'essentials'},
 {id:'adapter',name:'Reiseadapter',unit:'1 Stück · einfacher Adapter',category:'essentials'},
 {id:'city-tour',name:'Geführter Stadtspaziergang',unit:'Pro Person · etwa 2 Stunden',category:'activities',scene:'city'},
 {id:'boat-tour',name:'Bootsausflug',unit:'Pro Person · etwa 90 Minuten',category:'activities',scene:'water'},
 {id:'market-tour',name:'Marktrundgang',unit:'Pro Person · etwa 2 Stunden',category:'activities',scene:'market'}
];
function products(){return [...catalogOffers.map(o=>({id:o.id,name:o.name,unit:o.unit,category:o.category,segment:o.segment,onlyCountry:o.country})),...genericProducts];}
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('de').trim();
export function searchDestinations(query=''){
 const q=norm(query);
 return {countries:countries.filter(c=>norm(c.name).includes(q)),
 cities:cities.filter(c=>norm([c.name,countries.find(x=>x.id===c.country).name,...(c.aliases||[])].join(' ')).includes(q))};
}
export function cityContext(id){
 const city=cities.find(x=>x.id===id);
 if(!city)return null;
 return {...city,countryName:countries.find(x=>x.id===city.country).name,currency:countries.find(x=>x.id===city.country).currency};
}
export function selectProducts(category,query='',segment='all'){
 const q=norm(query);
 return genericProducts.filter(p=>p.category===category&&norm(p.name+' '+p.unit).includes(q)&&(category!=='dining'||segment==='all'||p.segment===segment));
}
export function productsForCity(cityId){const city=cityContext(cityId);return city?products().filter(p=>p.onlyCountry===city.country||(!p.onlyCountry&&city.country!=='mu')):[];}
export function priceSummary(cityId,productId){
 if(!cityContext(cityId)||!products().some(p=>p.id===productId))return null;
 // No imported observations exist. Never infer amounts from a city or category.
 return {range:null,observations:0,priceDate:null,venues:[],status:'missing'};
}
export function validateDraft(input,today){
 const city=cityContext(input.cityId),product=products().find(p=>p.id===input.productId);
 if(!city||!product||!productsForCity(city.id).some(p=>p.id===product.id))return {ok:false,error:'Bitte zuerst eine Stadt und einen passenden Artikel wählen.'};
 const offer=catalogOffers.find(offer=>offer.id===product.id);
 if(offer?.city&&offer.city!==city.id)return {ok:false,error:'Bitte den tatsächlichen Anbieterort '+(cityContext(offer.city)?.name||offer.city)+' für dieses Angebot verwenden.'};
 const raw=String(input.amount??'').trim().replace(',','.');
 const amount=Number(raw);
 if(!raw||!Number.isFinite(amount)||amount<=0)return {ok:false,error:'Bitte einen tatsächlich beobachteten Preis größer als null eingeben.'};
 const date=String(input.date||'');
 const parsed=new Date(date+'T12:00:00Z');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==date||date>today)
 return {ok:false,error:'Bitte ein gültiges Beobachtungsdatum bis einschließlich heute angeben.'};
 const shop=String(input.shop||'').trim();
 if(!shop)return {ok:false,error:'Bitte Geschäft, Markt oder Restaurant angeben.'};
 if(!['receipt','label','observation'].includes(input.source))return {ok:false,error:'Bitte die Herkunft deiner Preisbeobachtung wählen.'};
 return {ok:true,draft:{cityId:city.id,countryId:city.country,productId:product.id,unit:product.unit,amount,currency:city.currency,date,shop:shop.slice(0,120),source:input.source,note:String(input.note||'').trim().slice(0,300),status:'unreviewed-local-draft'}};
}
