// Choose generic example imagery only from recorded category/type, never a guessed venue name.
const exactDestinationPhotoOffers=new Set([
 'it-rome-colosseum-entry',
 'it-rome-colosseum-free',
 'es-palma-cathedral-entry'
]);

export function imageCaption(meta,t,activityCard=false,offer=null){
 if(meta.kind==='licensed-photo'){
  if(meta.example)return t('photoExample');
  if(!activityCard)return '';
  // The Dogenpalast image shows only one of the venues covered by the museum pass.
  const example=offer?.id==='it-venice-museum-pass'||
   (meta.role==='destination'&&!exactDestinationPhotoOffers.has(offer?.id));
  return example?t('photoExample'):'';
 }
 return meta.kind==='ai-generated-photo'?t('imageExample'):t('illustration');
}
export function activityPhotoAssignments(offers, assets){
 const chosen=new Map();
 const isLink=value=>typeof value==='string'&&value.startsWith('https://');
 for(const offer of offers){
  const key=activityImageKey(offer);
  const image=assets[key];
  if(image?.kind!=='licensed-photo'||!isLink(image.credit?.sourceUrl)||!isLink(image.credit?.licenseUrl))continue;
  const file=image.variants?.find(variant=>variant.width===480&&variant.type==='image/webp');
  if(!file)continue;
  const example=Boolean(imageCaption(image,value=>value,true,offer));
  const previous=chosen.get(file.src);
  if(!previous||(previous.example&&!example))chosen.set(file.src,{id:offer.id,key,example});
 }
 return new Map([...chosen.values()].map(({id,key})=>[id,key]));
}

export function placeImageKey(kind){
 const type={cafe:'cafe',coffee_shop:'cafe',restaurant:'restaurant',simple:'restaurant',upscale:'restaurant',hotel:'restaurant','leisure-venue':'restaurant',fast_food:'snack',food_court:'snack',street:'snack',takeaway:'snack',grocery:'grocery',supermarket:'grocery',groceries:'grocery'}[kind];
 return type?'place-'+type+'-real':null;
}
export function diningImageKey(offer){return placeImageKey(offer.segment);}

const producePictures=[
 ['bananas',/\bbananen?\b/], ['tomatoes',/tomaten?\b/], ['potatoes',/\bkartoffeln?\b/],
 ['carrots',/\b(karotten?|mohren?|ru[eb]ben)\b/], ['white-onions',/\b(weisse zwiebeln?|zwiebeln? weiss)\b/],
 ['apples',/\b(apfel|aepfel)\b/], ['oranges',/\borangen?\b/],
];
const groceryPictures=[
 ['eggs',/\b(eier|ei)\b/], ['milk',/milch\b/],
 ['bread',/\b[\w-]*brot\b/], ['rice',/\b(basmati|jasmin|langkorn|rundkorn|natur)?reis\b/],
 ['water',/\b(stilles wasser|stilles mineralwasser|wasser ohne kohlensaure|volvic naturelle)\b/],
];
export function productImageKey({category,name}){
 const pictures=category==='produce'?producePictures:category==='groceries'?groceryPictures:null;
 if(!pictures||typeof name!=='string')return null;
 const label=name.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ß','ss');
 if(/saft|sauce|sosse|paste|chips|sup(p|pen)|aufstrich|susskartoffel|kokosmilch|hafermilch|sojamilch|milchpulver|reiswaffel|fertiggericht|vorgekocht|knackebrot|trockenobst/.test(label))return null;
 const match=pictures.find(([,pattern])=>pattern.test(label));
 return match?'product-'+match[0]+'-real':null;
}
// Reuses the existing editorial activity-image choices; no source-price changes.
const reviewedActivityPhotos={
 // These sources cover the activity price. A venue photo still needs a licence check.
 "de-berlin-ddr-museum": null,
 "de-berlin-dunkle-welten": null,
 "es-palma-es-baluard": null,
 "es-palma-miro-fundacio": null,
 "tr-antalya-antalya-aquarium": null,
 "tr-istanbul-dolmabahce": null,
 "it-rome-borghese": null,
 "it-rome-castel-santangelo": null,
 "gr-athens-goulandris": null,
 "gr-heraklion-historical-crete": null,
 "at-vienna-technik": null,
 "at-vienna-haus-der-musik": null,
 "hr-dubrovnik-rectors-palace": null,
 "hr-dubrovnik-maritime": null,
 "fr-paris-orsay": null,
 "fr-paris-arc-triomphe": null,
 "pl-krakow-schindler": null,
 "pl-krakow-rynek-underground": null,
 "dk-copenhagen-rosenborg": null,
 "dk-copenhagen-nationalmuseum": null,

 "gb-london-thames-round-trip": "london-licensed-photo",
 "gb-london-thames-one-way": "london-licensed-photo",
 "nl-amsterdam-stromma-damrak": "amsterdam-licensed-photo",
 "nl-amsterdam-stromma-gyg": "amsterdam-licensed-photo",
 "cz-prague-boats-sightseeing": "prague-licensed-photo",
 "ch-zurich-lindt-adult": "zurich-lindt-hall-real",
 "ch-zurich-lindt-child": "zurich-lindt-hall-real",
 "ch-zurich-lindt-small-child": "zurich-lindt-hall-real",
 "ch-zurich-gyg-lindt-evening": "zurich-lindt-hall-real",
 "ch-zurich-gyg-lindt-standard": "zurich-lindt-hall-real",
 "ch-zurich-kunsthaus-collection": "zurich-kunsthaus-hall-real",
 "ch-zurich-kunsthaus-exhibition": "zurich-kunsthaus-hall-real",
 "ch-zurich-kunsthaus-wednesday": "zurich-kunsthaus-hall-real",
 "ch-zurich-kunsthaus-child": "zurich-kunsthaus-hall-real",
 "eg-hurghada-museum-adult": "hurghada-museum-real",
 "eg-hurghada-aquarium-adult": "hurghada-aquarium-real",
 "eg-hurghada-waypoint-giftun": "red-sea-reef-example-real",
 "eg-hurghada-waypoint-desert": "hurghada-desert-example-real",
 "eg-hurghada-gyg-orange-bay-self-arrival": "red-sea-reef-example-real",
 "eg-hurghada-gyg-orange-bay-shared-transfer": "red-sea-reef-example-real",
 "eg-hurghada-egyptdive-intro": "scuba-diving-example-real",
 "eg-hurghada-egyptdive-snorkel": "red-sea-reef-example-real",
 "eg-hurghada-promaster-intro": "scuba-diving-example-real",

 "it-venice-palace-standard": "venice-doge-palace-real",
 "it-venice-palace-advance": "venice-doge-palace-real",
 "it-venice-museum-pass": "venice-doge-palace-real",
 "it-venice-basilica": "venice-stmarks-square-real",
 "it-venice-basilica-pala": "venice-stmarks-square-real",
 "it-venice-basilica-museum": "venice-stmarks-square-real",
 "it-venice-basilica-full": "venice-stmarks-square-real",
 "it-venice-gondola-day": "venice-gondolas-example-real",
 "it-venice-gondola-night": "venice-canal-night-example-real",
 "it-venice-gondola-viator": "venice-gondolas-example-real",

 "hu-budapest-szechenyi-day-week": "budapest-szechenyi-real",
 "hu-budapest-szechenyi-day-weekend": "budapest-szechenyi-real",
 "hu-budapest-szechenyi-day-peak": "budapest-szechenyi-real",
 "hu-budapest-szechenyi-fast-week": "budapest-szechenyi-real",
 "hu-budapest-szechenyi-fast-weekend": "budapest-szechenyi-real",
 "hu-budapest-szechenyi-fast-peak": "budapest-szechenyi-real",
 "hu-budapest-szechenyi-morning-week": "budapest-szechenyi-real",
 "hu-budapest-szechenyi-morning-friday": "budapest-szechenyi-real",
 "hu-budapest-legenda-day": "budapest-danube-day-example-real",
 "hu-budapest-legenda-evening": "budapest-danube-night-real",
 "hu-budapest-legenda-gyg": "budapest-danube-day-example-real",

 "pl-krakow-wawel-first": "krakow-wawel-courtyard-real",
 "pl-krakow-wawel-treasury": "krakow-wawel-courtyard-real",
 "pl-krakow-wawel-armoury": "krakow-wawel-courtyard-real",
 "pl-krakow-wawel-second-free": "krakow-wawel-courtyard-real",
 "pl-krakow-wawel-underground-free": "krakow-wawel-courtyard-real",
 "pl-krakow-wawel-walls-free": "krakow-wawel-real",
 "pl-krakow-wawel-monday-free": "krakow-wawel-courtyard-real",
 "pl-krakow-mine-tourist-en": "wieliczka-danilowicz-real",
 "pl-krakow-mine-miners-en": "wieliczka-regis-real",
 "pl-krakow-mine-tourist-pl": "wieliczka-danilowicz-real",
 "pl-krakow-mine-miners-pl": "wieliczka-regis-real",
 "pl-krakow-mine-transfer": "wieliczka-danilowicz-real",
 "pl-krakow-gyg-meet": "wieliczka-danilowicz-real",
 "pl-krakow-gyg-transfer": "wieliczka-danilowicz-real",
 "pl-krakow-gyg-hotel": "wieliczka-danilowicz-real",

 "at-vienna-riesenrad-direct": "vienna-riesenrad-night-real",
 "at-vienna-riesenrad-gyg": "vienna-riesenrad-night-real",
 "dk-copenhagen-tivoli-entry": "copenhagen-tivoli-real",
 "dk-copenhagen-tivoli-child-entry": "copenhagen-tivoli-real",
 "dk-copenhagen-tivoli-bundle": "copenhagen-tivoli-real",
 "dk-copenhagen-tivoli-ride": "copenhagen-tivoli-ride-real",
 "dk-copenhagen-stromma-vedstranden": "copenhagen-canal-example-real",
 "dk-copenhagen-stromma-nyhavn": "copenhagen-canal-example-real",
 "dk-copenhagen-stromma-extended": "copenhagen-canal-example-real",
 "dk-copenhagen-stromma-dark": "copenhagen-nyhavn-night-real",
 "dk-copenhagen-gyg-canal": "copenhagen-canal-example-real",

 "tr-istanbul-archeology-entry": "istanbul-archaeology-real",
 "tr-istanbul-pera-entry": "istanbul-pera-real",
 "tr-istanbul-pera-friday": "istanbul-pera-real",
 "tr-istanbul-modern-entry": "istanbul-modern-real",
 "tr-istanbul-galata-entry": "istanbul-galata-real",
 "tr-istanbul-viator-bosphorus": "istanbul-unsplash-real",

 "th-bangkok-grand-palace": "bangkok-grand-palace-real",
 "th-bangkok-wat-pho": "bangkok-wat-pho-real",
 "th-bangkok-sompong-morning": "ubud-cooking-example-real",
 "th-bangkok-jimthompson-house": "bangkok-jim-thompson-real",
 "th-bangkok-mahanakhon-daytime": "bangkok-mahanakhon-real",
 "th-bangkok-klook-mahanakhon-daytime": "bangkok-mahanakhon-real",
 "th-bangkok-tourist-boat-daypass": "bangkok-unsplash-real",

 "tr-antalya-aspendos": "antalya-aspendos-real",
 "tr-antalya-perge": "antalya-perge-real",
 "tr-antalya-termessos": "antalya-termessos-real",
 "tr-antalya-ataturk-house": "antalya-ataturk-real",
 "tr-antalya-gyg-city-tour": "antalya-unsplash-real",
 "tr-antalya-gyg-city-boat-tour": "antalya-unsplash-real",

 "mu-lions": "casela-lions-real",
 "mu-gyg-five-islands": "mauritius-boat-example-real",
 "mu-dolswim-mautourco": "mauritius-boat-example-real",
 "mu-dolphin-shared": "mauritius-boat-example-real",
 "mu-dolphin-private": "mauritius-boat-example-real",
 "pt-lisbon-castle": "lisbon-castle-real",
 "pt-lisbon-oceanario": "lisbon-oceanario-real",
 "pt-lisbon-gyg-sunset": "lisbon-tagus-sunset-real",
 "pt-porto-serralves": "porto-serralves-gardens-real",
 "pt-porto-serralves-park": "porto-serralves-gardens-real",
 "pt-porto-clerigos": "porto-clerigos-real",
 "pt-porto-bolsa": "porto-bolsa-real",
 "pt-porto-lello": "porto-lello-stairs-real",
 "pt-porto-fc-tour": "porto-dragao-real",
 "pt-porto-gyg-bridges": "porto-unsplash-real",
 "de-berlin-zoo-online": "berlin-zoo-real",
 "de-berlin-zoo-counter": "berlin-zoo-real",
 "de-berlin-museum": "berlin-neues-museum-real",
 "de-berlin-tv-tower": "berlin-unsplash-real",
 "de-berlin-gyg-boat": "berlin-spree-example-real",
 "de-berlin-reichstag": "berlin-reichstag-real",
 "mu-spirit-one": "scuba-diving-example-real",
 "mu-spirit-intro": "scuba-diving-example-real",
 "mu-spirit-six": "scuba-diving-example-real",
 "mu-spirit-safari": "scuba-diving-example-real",
 "mu-dive-one": "scuba-diving-example-real",
 "mu-dive-three": "scuba-diving-example-real",
 "mu-dive-belle-mare": "scuba-diving-example-real",
 "mu-crystal-own-equipment": "scuba-diving-example-real",
 "mu-crystal-discover": "scuba-diving-example-real"
};
export function activityImageKey(offer){
 if(Object.hasOwn(reviewedActivityPhotos,offer.id))return reviewedActivityPhotos[offer.id];
 if(offer.photoState==='pending')return null;
 if(offer.city==='beijing'){
  const photos={
   'beijing-forbidden-city':'beijing-destination-real',
   'beijing-summer-palace':'beijing-summer-palace-real',
   'beijing-mutianyu':'beijing-mutianyu-real'
  };
  return Object.hasOwn(photos,offer.activityId)?photos[offer.activityId]:null;
 }
 if(offer.city==='hong-kong'){
  const photos={
   'hong-kong-ngong-ping':'hong-kong-ngong-ping-real',
   'hong-kong-star-ferry':'hong-kong-star-ferry-real',
   'hong-kong-peak':'hong-kong-peak-real'
  };
  return Object.hasOwn(photos,offer.activityId)?photos[offer.activityId]:null;
 }
 if(offer.city==='doha'){
  const photos={
   'doha-national-museum':'doha-national-museum-real',
   'doha-islamic-art':'doha-islamic-art-real',
   'doha-city-tour':'doha-destination-real',
   'doha-dhow':'doha-dhow-example-real',
   'doha-desert':'doha-desert-example-real'
  };
  return Object.hasOwn(photos,offer.activityId)?photos[offer.activityId]:null;
 }
 if(offer.city==='male'){
  const photos={
   'male-walk':'male-destination-real',
   'male-food':'male-destination-real',
   'male-snorkel':'male-snorkel-example-real',
   'male-conservation':'male-snorkel-example-real',
   'male-sandbank':'male-sandbank-example-real'
  };
  return Object.hasOwn(photos,offer.activityId)?photos[offer.activityId]:null;
 }
 if(offer.city==='auckland'){
  const photos={
   'auckland-sky-tower':'auckland-destination-real',
   'auckland-zoo':'auckland-zoo-real',
   'auckland-aquarium':'auckland-aquarium-real',
   'auckland-museum':'auckland-museum-real',
   'auckland-maritime':'auckland-maritime-real'
  };
  return Object.hasOwn(photos,offer.activityId)?photos[offer.activityId]:null;
 }
 if(offer.city==='sydney'){
  const photos={
   'sydney-opera':'sydney-destination-real',
   'sydney-taronga':'sydney-taronga-real',
   'sydney-aquarium':'sydney-aquarium-real',
   'sydney-tower':'sydney-tower-real',
   'sydney-bridge':'sydney-bridge-real',
   'sydney-maritime':'sydney-maritime-real'
  };
  return Object.hasOwn(photos,offer.activityId)?photos[offer.activityId]:null;
 }
 if(offer.city==='rio'){
  const photos={
   'rio-christ':'rio-christ-real',
   'rio-sugarloaf':'rio-destination-real',
   'rio-botanical':'rio-botanical-real',
   'rio-tomorrow':'rio-tomorrow-real',
   'rio-aquarium':'rio-aquarium-real',
   'rio-maracana':'rio-maracana-real'
  };
  return Object.hasOwn(photos,offer.activityId)?photos[offer.activityId]:null;
 }
 if(offer.city==='cape-town'){
  const photos={
   'cape-town-table-mountain':'cape-town-destination-real',
   'cape-town-robben-island':'cape-town-robben-island-real',
   'cape-town-kirstenbosch':'cape-town-kirstenbosch-real',
   'cape-town-aquarium':'cape-town-aquarium-real',
   'cape-town-cape-point':'cape-town-cape-point-real'
  };
  return Object.hasOwn(photos,offer.activityId)?photos[offer.activityId]:null;
 }
 if(offer.city==='marrakech'){
  const photos={
   'marrakech-majorelle':'marrakech-majorelle-real',
   'marrakech-ysl':'marrakech-ysl-real',
   'marrakech-bahia':'marrakech-bahia-real',
   'marrakech-ben-youssef':'marrakech-destination-real',
   'marrakech-secret-garden':'marrakech-secret-garden-real',
   'marrakech-agafay':'marrakech-agafay-example-real'
  };
  return Object.hasOwn(photos,offer.activityId)?photos[offer.activityId]:null;
 }
 if(offer.city==='dubai'){
  const photos={
   'dubai-burj-khalifa':'dubai-destination-real',
   'dubai-frame':'dubai-frame-real',
   'dubai-museum-future':'dubai-museum-future-real',
   'dubai-miracle-garden':'dubai-miracle-garden-real',
   'dubai-desert-safari':'dubai-desert-safari-example-real'
  };
  return Object.hasOwn(photos,offer.activityId)?photos[offer.activityId]:null;
 }
 if(offer.city==='hanoi'){
  const photos={
   'hanoi-temple-literature':'hanoi-temple-literature-real',
   'hanoi-thang-long-citadel':'hanoi-thang-long-real',
   'hanoi-hoa-lo':'hanoi-hoa-lo-real',
   'hanoi-ethnology':'hanoi-ethnology-exterior-real',
   'hanoi-rose-cooking':'ubud-cooking-example-real'
  };
  return photos[offer.activityId]??null; // Water puppets and other unverified venues stay without imagery.
 }
 if(offer.city==='ubud'){
  if(offer.activityId==='ubud-monkey-forest')return 'ubud-monkey-forest-real';
  if(offer.activityId==='ubud-puri-lukisan')return 'ubud-puri-lukisan-real';
  if(offer.scene==='cooking')return 'ubud-cooking-example-real';
  if(offer.scene==='yoga')return 'ubud-yoga-example-real';
  if(offer.scene==='rafting')return 'ubud-rafting-example-real';
  if(offer.activityId==='ubud-private-day-tour'||offer.optionId==='maya-ebike-terraces')return 'ubud-destination-real';
  return null; // No licensed Tirta Empul tour photograph verified yet.
 }
 if(offer.activityId==='kuala-lumpur-birdpark')return 'kuala-lumpur-birdpark-real';
 if(['kuala-lumpur-petronas','kuala-lumpur-tower'].includes(offer.activityId))return 'kuala-lumpur-destination-real';
 if(offer.activityId==='singapore-national-museum')return 'singapore-national-museum-real';
 if(['singapore-gardens-domes','singapore-gardens-skyway','singapore-gardens-observatory','singapore-skypark'].includes(offer.activityId))return 'singapore-destination-real';
 if(offer.activityId==='seoul-gyeongbokgung')return 'seoul-palace-real';
 if(offer.activityId==='seoul-n-tower')return 'seoul-tower-real';
 if(offer.id==='es-madrid-campo-moro-free')return null;
 if(/^es-madrid-palace-/.test(offer.id||''))return 'madrid-licensed-photo';
 // Only use a location photo when its actual subject fits this recorded activity.
 const exactPhotos={
  'barcelona:cathedral':'barcelona-licensed-photo',
  'rome:colosseum':'rome-licensed-photo',
  'athens:acropolis':'athens-licensed-photo',
  'heraklion:knossos':'heraklion-licensed-photo',
  'palma:cathedral':'palma-unsplash-real',
  'vienna:palace':'vienna-licensed-photo',
  'paris:tower':'paris-licensed-photo',
  'orlando:lake':'orlando-licensed-photo',
  'toronto:tower':'toronto-licensed-photo',
  'new-york:skyline':'new-york-licensed-photo',
  'cairo:ancient-site':'cairo-unsplash-real'
 };
 const exact=exactPhotos[offer.city+':'+offer.scene];if(exact)return exact;
 if(/^mu-casela-/.test(offer.id||''))return 'cascavelle-unsplash-real';
 if(offer.id==='th-bangkok-gyg-three-temples')return 'bangkok-unsplash-real';

 if(offer.city==='tokyo')return offer.scene==='tower'?'tokyo-tower-photo':'tokyo-skyline-photo';
 if(offer.city==='san-jose')return offer.scene==='museum'?'san-jose-museum-photo':'san-jose-theatre-photo';
 if(offer.city==='nassau')return offer.scene==='snorkeling'?'nassau-reef-photo':'nassau-city-photo';
 const travelPicture=key=>key,picture=()=>null;
 if(offer.city==='montego-bay')return travelPicture(offer.scene==='great-house'?'montego-bay-house-photo':'montego-bay-coast-photo','activity-art');
 if(offer.city==='punta-cana')return travelPicture(offer.scene==='lagoon'?'punta-cana-lagoon-photo':'punta-cana-coast-photo','activity-art');
 if(offer.city==='toronto')return travelPicture(offer.scene==='castle'?'toronto-castle-photo':offer.scene==='niagara'?'toronto-niagara-photo':'toronto-skyline-photo','activity-art');
 if(offer.city==='las-vegas')return travelPicture(offer.scene==='wheel'?'vegas-wheel-photo':offer.scene==='museum'?'vegas-museum-photo':offer.scene==='desert'?'vegas-desert-photo':'vegas-fountains-photo','activity-art');
 if(offer.city==='orlando')return travelPicture(offer.scene==='themepark'?'orlando-themepark-photo':offer.scene==='wheel'?'orlando-wheel-photo':offer.scene==='science'?'orlando-science-photo':offer.scene==='airboat'?'orlando-airboat-photo':'orlando-lake-photo','activity-art');
 if(offer.city==='miami')return travelPicture(offer.scene==='garden'?'miami-garden-photo':'miami-bay-photo','activity-art');
 if(offer.city==='new-york')return travelPicture(offer.scene==='ferry'?'new-york-ferry-photo':'new-york-city-photo','activity-art');
 if(offer.city==='zurich')return travelPicture(offer.scene==='chocolate'?'zurich-chocolate-photo':'zurich-city-photo','activity-art');
 if(offer.city==='copenhagen')return travelPicture(offer.scene==='garden'?'copenhagen-garden-photo':'copenhagen-canal-photo','activity-art');
 if(offer.city==='krakow')return travelPicture(offer.scene==='mine'?'krakow-mine-photo':'krakow-castle-photo','activity-art');
 if(offer.city==='budapest')return travelPicture(offer.scene==='spa'?'budapest-spa-photo':'budapest-danube-photo','activity-art');
 if(offer.city==='prague')return travelPicture(offer.scene==='cruise'?'prague-river-photo':'prague-castle-photo','activity-art');
 if(offer.city==='amsterdam')return travelPicture(offer.scene==='museum'?'amsterdam-museum-photo':'amsterdam-canal-photo','activity-art');
 if(offer.city==='vienna')return travelPicture(offer.scene==='wheel'?'vienna-wheel-photo':'vienna-palace-photo','activity-art');
 if(offer.city==='london')return travelPicture(offer.scene==='museum'?'athens-museum-photo':'london-eye-photo','activity-art');
 if(offer.city==='paris')return travelPicture(offer.scene==='museum'?'istanbul-museum-photo':'paris-seine-photo','activity-art');
 if(offer.city==='dubrovnik')return travelPicture('dubrovnik-walls-photo','activity-art');
 if(offer.city==='split')return travelPicture(offer.scene==='museum'?'athens-museum-photo':offer.scene==='gallery'?'madrid-gallery-photo':offer.scene==='cellars'?'split-cellars-photo':'split-peristyle-photo','activity-art');
 if(offer.city==='heraklion')return travelPicture(offer.scene==='museum'?'athens-museum-photo':offer.scene==='aquarium'?'heraklion-aquarium-photo':offer.scene==='tasting'?'heraklion-olive-photo':'heraklion-knossos-photo','activity-art');
 if(offer.city==='athens')return travelPicture(offer.scene==='museum'?'athens-museum-photo':offer.scene==='bus'?'athens-bus-photo':'athens-acropolis-photo','activity-art');
 if(offer.city==='venice')return travelPicture(offer.scene==='palace'?'venice-palace-photo':offer.scene==='basilica'?'venice-basilica-photo':'venice-canal-photo','activity-art');
 if(offer.city==='rome')return travelPicture(offer.scene==='bus'?'rome-bus-photo':offer.scene==='pantheon'?'rome-pantheon-photo':'rome-colosseum-photo','activity-art');
 if(offer.city==='madrid')return travelPicture(offer.scene==='bus'?'madrid-bus-photo':offer.scene==='palace'?'madrid-palace-photo':'madrid-gallery-photo','activity-art');
 if(offer.city==='barcelona')return travelPicture(offer.scene==='park'?'barcelona-parkguell-photo':offer.scene==='museum'?'barcelona-museum-photo':offer.scene==='boat'?'barcelona-harbor-photo':'barcelona-sagrada-photo','activity-art');
 if(offer.city==='palma')return travelPicture(offer.scene==='castle'?'palma-bellver-real':offer.scene==='aquarium'?'palma-aquarium-real':'palma-unsplash-real','activity-art');
 if(offer.city==='istanbul')return travelPicture(offer.scene==='boat'?'istanbul-bosphorus-photo':offer.scene==='tower'?'istanbul-galata-photo':offer.scene==='antiquities'?'istanbul-antiquities-photo':'istanbul-museum-photo','activity-art');
 if(offer.country==='th'&&offer.region==='phuket')return travelPicture(offer.scene==='waterpark'?'phuket-waterpark-photo':offer.scene==='nightlights'?'phuket-nightlights-photo':'phangnga-canoe-photo','activity-art');
 if(offer.country==='tz'&&offer.region==='zanzibar-north')return travelPicture(offer.scene==='diving'?'zanzibar-reef-photo':'nungwi-dhow-photo','activity-art');
 if(offer.country==='sc'&&offer.region==='mahe')return travelPicture(offer.scene==='garden'?'mahe-garden-photo':offer.scene==='hiking'?'mahe-trail-photo':'mahe-coast-photo','activity-art');
 if(offer.country==='eg'&&offer.region==='cairo'&&offer.scene==='ancient-site')return travelPicture('cairo-giza-photo','activity-art');
 if(offer.city==='hurghada'&&['aquarium','snorkeling','diving'].includes(offer.scene))return travelPicture('hurghada-reef-photo','activity-art');
 if(offer.city==='hurghada'&&offer.scene==='desert')return travelPicture('hurghada-desert-photo','activity-art');
 if(offer.country==='mx'&&offer.region==='cancun'&&offer.scene==='snorkeling')return travelPicture('caribbean-snorkel','activity-art');
 if(offer.country==='mx'&&offer.region==='cancun')return travelPicture(['museum','ancient-site'].includes(offer.scene)?'maya-coast':'cancun-coast','activity-art');
 if(offer.scene==='cooking')return travelPicture('thai-cooking','activity-art');
 if(offer.country==='th'&&offer.region==='bangkok'&&offer.scene==='skyline')return travelPicture('bangkok-skyline','activity-art');
 if(offer.country==='th'&&offer.region==='bangkok')return travelPicture('bangkok-city','activity-art');
 if(offer.scene==='ancient-site')return travelPicture('ancient-site','activity-art');
 if(offer.country==='tr'&&offer.region==='antalya')return travelPicture('antalya-city','activity-art');
 if(offer.scene==='zoo')return travelPicture('zoo-panda','activity-art');
 if(offer.scene==='museum')return travelPicture('museum-hall','activity-art');
 if(offer.city==='berlin')return travelPicture('berlin-city','activity-art');
 if(offer.scene==='aquarium')return travelPicture('aquarium','activity-art');
 if(['garden','stadium','library'].includes(offer.scene))return travelPicture(offer.scene==='garden'?'museum-garden':offer.scene,'activity-art');
 if(offer.city==='lisbon')return travelPicture('lisbon-city','activity-art');
 if(offer.country==='pt'&&offer.region==='porto')return travelPicture('porto-city','activity-art');
 const key=offer.country==='mu'&&offer.scene==='boat'?'mauritius-boat':offer.country==='mu'&&offer.scene==='diving'||/^mu-(?:dive|crystal)/.test(offer.id)?'mauritius-diving':/^mu-dolphin/.test(offer.id)?'mauritius-boat':offer.id==='mu-lions'?'mauritius-safari':null;
 return key?travelPicture(key,'activity-art'):picture(offer.scene||'water','activity-art');
}
