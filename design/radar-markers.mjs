import { clusterPlaces } from './finder-model.mjs';
import { countryContinents } from './radar-geography.mjs';

const continentNames = {
  'North America':'Nordamerika','South America':'Südamerika',Africa:'Afrika',
  Europe:'Europa',Asia:'Asien',Oceania:'Ozeanien'
};

const element = (tag, className, text) => Object.assign(document.createElement(tag),
  { className, textContent:text });
const compactWorld = (zoom,width) => width<=420 && zoom<1.65;

export function mapGroups(inView,zoom,mode,project,width=Infinity) {
  if (compactWorld(zoom,width)) return groupContinents(inView);
  if (mode!=='budget') return groupNearby(inView,zoom,project);
  const withPrices = inView.filter(row=>row.trip?.total);
  const withoutPrices = inView.filter(row=>!row.trip?.total);
  return [...groupNearby(withPrices,zoom,project),...groupNearby(withoutPrices,zoom,project)];
}

function groupNearby(inView,zoom,project) {
  if (inView.length<=8) return inView.map(row=>({places:[row]}));
  if (zoom<1.65) return groupContinents(inView);
  return clusterPlaces(inView,row=>{const p=project(row);return {x:p.x*.60,y:p.y*1.23};},
    zoom>=7?42:52).map(places=>({places}));
}

function groupContinents(rows) {
  const regions = new Map();
  for (const row of rows) {
    const key = countryContinents[row.city.country] || row.city.country;
    if (!regions.has(key)) regions.set(key,[]);
    regions.get(key).push(row);
  }
  return [...regions].map(([region,places])=>({places,region}));
}

export function radarBoxesOverlap(a,b,padding=0) {
  return Math.abs(a.x-b.x)<(a.width+b.width)/2+padding &&
    Math.abs(a.y-b.y)<((a.height??44)+(b.height??44))/2+padding;
}

export function radarMapObstacles(container) {
  const map = container.getBoundingClientRect();
  const region = container.closest('.radar-map-region');
  return [...region.querySelectorAll('.radar-context, .radar-map-actions, .radar-map-feedback > :not([hidden]), .maplibregl-ctrl-group, .maplibregl-ctrl-attrib, .leaflet-control-zoom, .leaflet-control-attribution')]
    .map(element=>element.getBoundingClientRect())
    .filter(rect=>rect.width && rect.height && rect.right>map.left && rect.left<map.right &&
      rect.bottom>map.top && rect.top<map.bottom)
    .map(rect=>({x:rect.left-map.left+rect.width/2,y:rect.top-map.top+rect.height/2,
      width:rect.width,height:rect.height}));
}

export function placeLabel(position,width,occupied,size,obstacles=[],height=44) {
  const left=width/2+7, right=size.x-left, top=height/2+7, bottom=size.y-top;
  if(right<left||bottom<top)return null;
  const x=Math.min(right,Math.max(left,position.x));
  const y=Math.min(bottom,Math.max(top,position.y));
  const free=(px,py)=>{
    const label={x:px,y:py,width,height};
    return !obstacles.some(box=>radarBoxesOverlap(label,box,6)) &&
      !occupied.some(other=>radarBoxesOverlap(label,other,8));
  };
  if (free(x,y)) return {x,y,width,height};
  let best, distance=Infinity;
  for (let px=left;px<=right;px+=12) for (let py=top;py<=bottom;py+=12) {
    if (!free(px,py)) continue;
    const squared=(px-x)**2+(py-y)**2;
    if (squared<distance) { distance=squared; best={x:px,y:py,width,height}; }
  }
  return best || null;
}

export function positionRadarPin(marker,position,occupied,size,obstacles) {
  const placed=placeLabel(position,marker.width,occupied,size,obstacles);
  if(placed)return {...marker,placed};
  if(marker.nameWidth<marker.width){
    const name=placeLabel(position,marker.nameWidth,occupied,size,obstacles);
    if(name){
      marker.pin.querySelector('.pin-value')?.remove();
      return {...marker,width:name.width,placed:name};
    }
  }
  const dot=placeLabel(position,44,occupied,size,obstacles);
  if(!dot)return null;
  marker.pin.classList.add('radar-pin-dot');
  marker.pin.replaceChildren();
  return {...marker,width:dot.width,placed:dot};
}

export function createRadarPin({describe,copy,language}) {
  const ruler = document.createElement('canvas').getContext('2d');
  if (ruler) ruler.font = '700 14px system-ui';
  const textWidth = text => Math.ceil(ruler?.measureText(text).width||text.length*8);
  function makePin(primary, places, region, zoom, mode, selected, mapWidth) {
    const count = places.length;
    const multiple = count > 1;
    const {name,value,mapValue,tone,description} = describe(primary);
    const availableValue = compactWorld(zoom,mapWidth) || (zoom<1.65 && mode==='weather') ? '' : (mapValue??value);
    const regionName = multiple && continentNames[region] ? (language()==='en'?region:continentNames[region]) : '';
    const label = multiple ? regionName : name.split(' · ')[0];
    const clusterCount = multiple ? count+' '+copy('count') : '';
    const text = multiple ? [label,clusterCount].filter(Boolean).join(' · ') : description;
    const maxWidth = Math.min(mapWidth-14,224);
    const nameWidth = Math.max(45,textWidth(label)+21);
    const combinedWidth = nameWidth+textWidth(availableValue)+17;
    const shownValue = availableValue && combinedWidth<=maxWidth ? availableValue : '';
    const pin = element('span','radar-pin'+(multiple?' role-group':'')+
      (primary.city.id===selected?' is-selected':''),'');
    const mixedBudget = mode==='budget' && places.some(row=>Boolean(row.trip?.total)!==Boolean(primary.trip?.total));
    pin.dataset.tone = mixedBudget ? '' : tone;
    if(label)pin.append(element('span','pin-name',label));
    if (multiple) pin.append(element('span','pin-extra',clusterCount));
    else if (shownValue) pin.append(element('span','pin-value',shownValue));
    const width = multiple ? Math.max(45,textWidth(label)+textWidth(clusterCount)+(label?25:21)) :
      shownValue ? combinedWidth : nameWidth;
    return {pin,width,text,nameWidth:multiple?width:nameWidth};
  }
  return {makePin,textWidth};
}
