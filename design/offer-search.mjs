import {foodSearchTerms} from './food-search-terms.mjs';

const foodCategories = new Set(['dining','groceries','produce']);

function normalize(value) {
 return String(value??'').normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
  .replaceAll('ß','ss').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}

const foodIndex = new Map(foodSearchTerms.flatMap(([de,en,local='',variants=''])=>{
 const terms=[...new Set([de,en,local].flatMap(list=>list.split('|')).map(normalize).filter(Boolean))];
 const aliases=[...new Set([...terms,...variants.split('|').map(normalize).filter(Boolean)])];
 return terms.map(term=>[term,aliases]);
}));

const containsWords = (text, term) => (' '+text+' ').includes(' '+term+' ');

function findFragmentAliases(term) {
 const matches=new Set();
 for(const [alias,group] of foodIndex){
  if(alias.includes(term))for(const related of group)matches.add(related);
 }
 return [...matches];
}

const connectors=new Set(['mit','und','with','and','con','y','avec','et']);

function searchComponents(term) {
 const words=term.split(' ').filter(word=>!connectors.has(word));
 if(words.length<2||!words.some(word=>word.length>=2))return [];
 return words.map(word=>{
  const exact=foodIndex.get(word);
  return {word,exact,aliases:exact??(word.length>=3 ? findFragmentAliases(word) : [])};
 });
}

function matchesParts(text,parts,{food=false,expand=false}={}){
 return parts.length>0&&parts.every(({word,exact,aliases})=>{
  const literal=food&&exact ? containsWords(text,word) : text.includes(word);
  return literal||expand&&aliases.some(alias=>containsWords(text,alias));
 });
}

export function createOfferSearch(query) {
 const term = normalize(query);
 const exactAliases = foodIndex.get(term);
 const aliases = exactAliases ?? (term.length>=3 ? findFragmentAliases(term) : []);
 const components=exactAliases?[]:searchComponents(term);
 return {
  matchesText(value) {
   const text=normalize(value);
   return !term||text.includes(term)||matchesParts(text,components);
  },
  rank({name,category,unit,provider,area},{includeDetails=true}={}) {
   if(!term)return 1;
   const title = normalize(name);
   if(title===term)return 4;
   if(containsWords(title,term))return 3;
   const food=foodCategories.has(category);
   if(food&&exactAliases){
    if(aliases.some(alias=>containsWords(title,alias)))return 2;
    return includeDetails&&[unit,provider,area].some(value=>containsWords(normalize(value),term))?1:0;
   }
   if(title.includes(term)||matchesParts(title,components,{food}))return 3;
   if(food&&(aliases.some(alias=>containsWords(title,alias))||
    matchesParts(title,components,{food:true,expand:true})))return 2;
   return includeDetails&&normalize([name,unit,provider,area].join(' ')).includes(term)?1:0;
  }
 };
}

// A fragment keeps search text off the HTTP request when changing view.
export function searchFragment(query) {
 const value = typeof query==='string' ? query.trim().slice(0,120) : '';
 return value ? '#'+new URLSearchParams({suche:value}) : '';
}

export function readSearchFragment(hash='') {
 return hash.startsWith('#suche=') ? (new URLSearchParams(hash.slice(1)).get('suche')??'').slice(0,120) : '';
}
