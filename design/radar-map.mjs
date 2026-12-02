import { addMapTiles } from './map-tiles.mjs';
import { countryLabels } from './radar-geography.mjs';
import { createRadarPin, mapGroups, positionRadarPin, radarBoxesOverlap, radarMapObstacles } from './radar-markers.mjs';

const projectionBounds = [[-85.05112878,-180],[85.05112878,180]];
const worldExtent = [[-54,-177],[73,177]];
const element = (tag, className, text) => Object.assign(document.createElement(tag),
  { className, textContent:text });

export function createRadarMap({ container, status, retry, copy, language, describe, select }) {
  const L = window.L;
  if (!L) return null;
  const map = L.map(container, {
    scrollWheelZoom:false, zoomControl:false, minZoom:0, maxZoom:11,
    zoomSnap:0, zoomDelta:1, maxBounds:projectionBounds, maxBoundsViscosity:1
  });
  map.createPane('radarBase').style.zIndex = '190';
  const zoomControl = L.control.zoom({position:'topright',zoomInTitle:copy('zoomIn'),zoomOutTitle:copy('zoomOut')});
  zoomControl.addTo(map);
  const baseUrl = new URL('./assets/maps/reiseradar-world-2400.webp',import.meta.url).href;
  const base = L.imageOverlay(baseUrl,projectionBounds,{pane:'radarBase'}).addTo(map);
  map.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com/" rel="noopener" target="_blank">Natural Earth</a>');
  const labelLayer = L.layerGroup().addTo(map);
  const markerLayer = L.layerGroup().addTo(map);
  const {makePin,textWidth} = createRadarPin({describe,copy,language});
  let rows = [], selected = null, mode = 'weather', details, baseFailed = false, vectorReady = false, deferredFit = false;

  base.on('error',()=>{
    if (vectorReady) return;
    baseFailed = true;
    status.textContent = copy('mapLoadFailed');
    status.hidden = false;
    retry.hidden = false;
  });
  base.on('load',()=>{
    if (!baseFailed) return;
    baseFailed = false;
    status.hidden = true;
    retry.hidden = true;
  });
  retry.addEventListener('click',()=>{
    if (!baseFailed) return;
    base.setUrl(baseUrl + '?retry=' + Date.now());
  });

  const signal = AbortSignal.timeout?.(7000);
  fetch(new URL('./assets/maps/reiseradar-countries.json',import.meta.url),{signal})
    .then(response=>{if(!response.ok) throw Error('Base map'); return response.json();})
    .then(geometry=>{
      const renderer = L.canvas({pane:'radarBase',padding:.35});
      if (!renderer) return;
      L.geoJSON(geometry,{pane:'radarBase',renderer,interactive:false,
        style:{color:'#a8beb5',fillColor:'#f9faf6',weight:1,fillOpacity:1,opacity:1}}).addTo(map);
      base.setOpacity(0);
      vectorReady = true;
      baseFailed = false;
      if (!details) {status.hidden=true;retry.hidden=true;}
    }).catch(()=>{});

  function point(row) { return [row.point.lat,row.point.lon]; }
  function showWorld() {
    deferredFit = false;
    map.fitBounds(worldExtent,{padding:[12,13],maxZoom:2.25,animate:false});
  }

  function fitRows() {
    deferredFit = false;
    if (rows.length) map.fitBounds(rows.map(point),{padding:[52,48],maxZoom:5.8,animate:false});
  }

  function drawLabels(visible, markerLocations, obstacles) {
    labelLayer.clearLayers();
    const zoom = map.getZoom();
    if (zoom >= 6.5 || zoom < 1.65) return;
    const en = language() === 'en';
    const candidates = countryLabels.filter(label => label[4] <= zoom + .35);
    const occupied = [];
    for (const [de,english,lat,lon] of candidates) {
      if (!visible.contains([lat,lon])) continue;
      const location = map.latLngToContainerPoint([lat,lon]);
      const name = en ? english : de;
      const span = Math.max(38,textWidth(name));
      if (location.x < span/2+6 || location.x > map.getSize().x-span/2-6 ||
          location.y < 12 || location.y > map.getSize().y-15) continue;
      const close = (other, gap) => Math.abs(other.y-location.y) < gap &&
        Math.abs(other.x-location.x) < (other.width+span)/2+5;
      const label = {x:location.x,y:location.y,width:span,height:16};
      if (occupied.some(other=>close(other,18)) || markerLocations.some(other=>close(other,24)) ||
          obstacles.some(box=>radarBoxesOverlap(label,box,5))) continue;
      occupied.push({x:location.x,y:location.y,width:span});
      const icon = L.divIcon({
        className:'radar-map-label',
        html:element('span','',name),iconSize:[span,16],iconAnchor:[span/2,8]
      });
      L.marker([lat,lon],{icon,interactive:false,keyboard:false,opacity:1}).addTo(labelLayer);
    }
  }

  function draw() {
    if (!container.clientWidth) return;
    const zoom = map.getZoom(), visible = map.getBounds().pad(.09);
    if (zoom >= 6.5 && !details) {
      details = addMapTiles(map,status,retry,{minZoom:7,noWrap:true,bounds:projectionBounds});
    } else if (zoom < 6.5 && !baseFailed) {
      status.hidden = true;
      retry.hidden = true;
    }
    markerLayer.clearLayers();
    const inView = rows.filter(row=>visible.contains(point(row)));
    const size = map.getSize();
    const groups = mapGroups(inView,zoom,mode,row=>map.project(point(row)),size.x);
    const markerLocations = [];
    const obstacles = radarMapObstacles(container);
    for (const {places:group,region} of groups) {
      const primary = group.find(row=>row.city.id===selected) || group[0];
      const count = group.length;
      const multiple = count > 1;
      const coordinates = multiple ? L.latLngBounds(group.map(point)).getCenter() : point(primary);
      const position = map.latLngToContainerPoint(coordinates);
      const positioned = positionRadarPin(makePin(primary,group,region,zoom,mode,selected,size.x),position,markerLocations,size,obstacles);
      if(!positioned)continue;
      const {pin,width,text,placed}=positioned;
      markerLocations.push(placed);
      if (position.distanceTo(L.point(placed.x,placed.y))>14 && visible.contains(coordinates)) {
        const target = map.containerPointToLatLng([placed.x,placed.y]);
        L.polyline([coordinates,target],{interactive:false,color:'#638c7d',weight:1.2}).addTo(markerLayer);
        L.circleMarker(coordinates,{interactive:false,radius:2.7,color:'#638c7d',weight:1,fillOpacity:1}).addTo(markerLayer);
      }
      const icon = L.divIcon({className:'radar-place-icon',html:pin,iconSize:[width,placed.height],
        iconAnchor:[width/2+position.x-placed.x,placed.height/2+position.y-placed.y]});
      const marker = L.marker(coordinates,{icon,title:text,alt:text,keyboard:true,zIndexOffset:primary.city.id===selected?1000:0}).addTo(markerLayer);

      function open() {
        if (!multiple) {
          select(primary.city.id);
          return;
        }
        if (zoom < 9) {
          map.fitBounds(group.map(point),{padding:[52,48],maxZoom:Math.min(9,zoom+2.1),animate:false});
          return;
        }
        const choices = document.createElement('div');
        for (const row of group) {
          const option = element('button','radar-secondary',describe(row).name);
          option.type='button';
          option.addEventListener('click',()=>{map.closePopup();select(row.city.id);});
          choices.append(option);
        }
        L.popup().setLatLng(coordinates).setContent(choices).openOn(map);
      }

      marker.on('click',open);
      const target = marker.getElement();
      target.setAttribute('aria-label',text);
      target.dataset.placeId = primary.city.id;
      target.addEventListener('keydown',event=>{
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          event.stopPropagation();
          open();
        }
      });
    }
    drawLabels(visible,markerLocations,obstacles);
  }

  map.on('movestart',()=>container.classList.add('radar-map-moving'));
  map.on('moveend',()=>{
    draw();
    container.classList.remove('radar-map-moving');
  });
  map.on('resize',draw);
  showWorld();

  return {
    update(nextRows, { fit, selectedId, activeMode }) {
      rows = nextRows;
      selected = selectedId;
      mode = activeMode;
      const canMeasure = container.clientWidth > 0;
      if (!canMeasure) { deferredFit ||= fit; return; }
      map.invalidateSize({pan:false});
      if (fit || deferredFit) fitRows();
      draw();
    },
    showExternalPlace(place) {
      const marker = element('span','external-map-pin',place.name);
      const icon = L.divIcon({className:'external-map-leaflet-pin',html:marker,iconSize:[0,0],iconAnchor:[0,0]});
      const points = [place.latitude,place.longitude];
      L.marker(points,{icon,interactive:false}).addTo(map);
      map.setView(points,10,{animate:false});
    },
    showWorld,
    setLanguage() {
      const controls = zoomControl.getContainer();
      for (const [selector,key] of [['.leaflet-control-zoom-in','zoomIn'],['.leaflet-control-zoom-out','zoomOut']]) {
        const control = controls.querySelector(selector);
        control.title = copy(key);
        control.setAttribute('aria-label',copy(key));
      }
      if (baseFailed) status.textContent = copy('mapLoadFailed');
    }
  };
}
