import { createRadarPin, mapGroups, positionRadarPin, radarMapObstacles } from './radar-markers.mjs';

const style = 'https://tiles.openfreemap.org/styles/positron';
const world = [[-177,-54],[177,73]];
const point = row => [row.point.lon,row.point.lat];

export async function createMapLibreRadar({container,copy,language,describe,select}) {
  const {Map, Marker, Popup, NavigationControl, AttributionControl, LngLatBounds} =
    await import('./vendor/maplibre/maplibre-gl.mjs');
  const map = new Map({
    container, style, center:[0,17], zoom:0, minZoom:-2, maxZoom:10,
    scrollZoom:false, dragRotate:false, pitchWithRotate:false, renderWorldCopies:false,
    attributionControl:false, cancelPendingTileRequestsWhileZooming:true
  });
  const zoomControl = new NavigationControl({showCompass:false});
  map.addControl(zoomControl,'top-right');
  map.addControl(new AttributionControl({compact:true}),'bottom-right');
  let rows = [], selected = null, mode = 'weather', deferredFit = false, popup;
  const markers = [];
  const labelFields = new globalThis.Map();
  let labelLanguage;
  const {makePin} = createRadarPin({describe,copy,language});

  function showWorld() {
    deferredFit = false;
    map.fitBounds(world,{padding:12,maxZoom:1.25,duration:0});
  }

  function fitRows(choices,maxZoom=4.8) {
    if (!choices.length) return;
    const bounds = new LngLatBounds();
    for (const row of choices) bounds.extend(point(row));
    map.fitBounds(bounds,{padding:48,maxZoom,duration:0});
  }

  function draw() {
    if (!container.clientWidth) return;
    const focusId = document.activeElement?.closest('#radar-map') && document.activeElement.dataset.placeId;
    for (const marker of markers.splice(0)) marker.remove();
    const zoom = map.getZoom()+1;
    const size = {x:container.clientWidth,y:container.clientHeight};
    const inView = rows.filter(row=>{
      const {x,y} = map.project(point(row));
      return x>=-24 && y>=-24 && x<=size.x+24 && y<=size.y+24;
    });
    const groups = mapGroups(inView,zoom,mode,row=>map.project(point(row)),size.x);
    const occupied = [];
    const obstacles = radarMapObstacles(container);
    const leaders = [];
    for (const {places,region} of groups) {
      const primary = places.find(row=>row.city.id===selected) || places[0];
      const bounds = new LngLatBounds();
      for (const row of places) bounds.extend(point(row));
      const coordinates = bounds.getCenter();
      const position = map.project(coordinates);
      const marker = positionRadarPin(makePin(primary,places,region,zoom,mode,selected,size.x),position,occupied,size,obstacles);
      if(!marker)continue;
      const {pin,width,text,placed}=marker;
      occupied.push(placed);
      const offset = [placed.x-position.x,placed.y-position.y];
      if (Math.hypot(...offset)>14) {
        leaders.push({type:'Feature',properties:{},geometry:{
          type:'LineString',coordinates:[coordinates.toArray(),map.unproject([placed.x,placed.y]).toArray()]
        }});
      }

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'radar-place-icon radar-maplibre-pin';
      button.style.width = width+'px';
      button.dataset.placeId = primary.city.id;
      button.setAttribute('aria-label',text);
      button.title = text;
      button.append(pin);
      button.addEventListener('click',()=>{
        if (places.length===1) {
          select(primary.city.id);
        } else if (zoom<9) {
          fitRows(places,Math.min(8,zoom+1.1));
        } else {
          popup?.remove();
          const choices = document.createElement('div');
          for (const row of places) {
            const option = document.createElement('button');
            option.type = 'button';
            option.className = 'radar-secondary';
            option.textContent = describe(row).name;
            option.addEventListener('click',()=>{popup.remove();select(row.city.id);});
            choices.append(option);
          }
          popup = new Popup().setLngLat(coordinates).setDOMContent(choices).addTo(map);
        }
      });
      markers.push(new Marker({element:button,offset}).setLngLat(coordinates).addTo(map));
      if (focusId===primary.city.id) button.focus({preventScroll:true});
    }
    map.getSource('radar-pin-leaders')?.setData({type:'FeatureCollection',features:leaders});
  }

  try {
    showWorld();
    await new Promise((resolve,reject)=>{
      const timer = setTimeout(()=>finish(new Error('OpenFreeMap timed out')),8500);
      function failed(event) { finish(event.error || new Error('OpenFreeMap could not load')); }
      function loaded() { finish(); }
      function finish(error) {
        clearTimeout(timer);
        map.off('load',loaded);
        map.off('error',failed);
        error ? reject(error) : resolve();
      }
      map.on('load',loaded);
      map.on('error',failed);
    });
    for (const layer of map.getStyle().layers) {
      const field = layer.layout?.['text-field'];
      if (field && ['place','water_name'].includes(layer['source-layer'])) labelFields.set(layer.id,field);
    }
    if (map.getLayer('water')?.type==='fill') map.setPaintProperty('water','fill-color','#dceeea');
    map.addSource('radar-pin-leaders',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
    map.addLayer({id:'radar-pin-leaders',type:'line',source:'radar-pin-leaders',
      paint:{'line-color':'#638c7d','line-width':1.2}});
    map.on('movestart',()=>container.classList.add('radar-map-moving'));
    map.on('moveend',()=>{
      draw();
      container.classList.remove('radar-map-moving');
    });
    map.on('resize',draw);
  } catch (error) {
    map.remove();
    throw error;
  }

  const adapter = {
    update(nextRows,{fit,selectedId,activeMode}) {
      rows = nextRows;
      selected = selectedId;
      mode = activeMode;
      if (!container.clientWidth) { deferredFit ||= fit; return; }
      map.resize();
      if (fit || deferredFit) {
        deferredFit = false;
        fitRows(rows);
      }
      draw();
    },
    showExternalPlace(place) {
      const marker = document.createElement('span');
      marker.className = 'external-map-pin';
      marker.textContent = place.name;
      new Marker({element:marker,anchor:'bottom'}).setLngLat([place.longitude,place.latitude]).addTo(map);
      map.setMaxZoom(16);
      map.jumpTo({center:[place.longitude,place.latitude],zoom:place.category==='locality'?11:15});
    },
    showWorld,
    setLanguage() {
      const locale = language()==='en' ? 'en' : 'de';
      if (locale!==labelLanguage) {
        for (const [id,field] of labelFields) {
          map.setLayoutProperty(id,'text-field',['coalesce',['get','name:'+locale],['get','name_'+locale],field]);
        }
        labelLanguage = locale;
      }
      for (const [selector,key] of [['.maplibregl-ctrl-zoom-in','zoomIn'],['.maplibregl-ctrl-zoom-out','zoomOut']]) {
        const button = container.querySelector(selector);
        button.title = copy(key);
        button.setAttribute('aria-label',copy(key));
      }
    }
  };
  adapter.setLanguage();
  return adapter;
}
