import {cities as catalogCities} from './destinations-data.mjs';

// Source coordinates are map starting views, never verified venue pins.
export const destinationCenters={
  "lisbon": {
    "lat": 38.72527778,
    "lon": -9.15,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Lisbon",
    "pageId": 18091
  },
  "berlin": {
    "lat": 52.52,
    "lon": 13.405,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Berlin",
    "pageId": 3354
  },
  "cairo": {
    "lat": 30.04444444,
    "lon": 31.23583333,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Cairo",
    "pageId": 6293
  },
  "barcelona": {
    "lat": 41.38277778,
    "lon": 2.17694444,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Barcelona",
    "pageId": 4443
  },
  "athens": {
    "lat": 37.98416667,
    "lon": 23.72805556,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Athens",
    "pageId": 1216
  },
  "london": {
    "lat": 51.50722222,
    "lon": -0.1275,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/London",
    "pageId": 17867
  },
  "amsterdam": {
    "lat": 52.37277778,
    "lon": 4.89361111,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Amsterdam",
    "pageId": 844
  },
  "krakow": {
    "lat": 50.06138889,
    "lon": 19.93722222,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Krak%C3%B3w",
    "pageId": 16815
  },
  "copenhagen": {
    "lat": 55.67611111,
    "lon": 12.56833333,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Copenhagen",
    "pageId": 5166
  },
  "kuala-lumpur": {
    "lat": 3.14777778,
    "lon": 101.69527778,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Kuala_Lumpur",
    "pageId": 16854
  },
  "dubai": {
    "lat": 25.20472222,
    "lon": 55.27083333,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Dubai",
    "pageId": 211583
  },
  "marrakech": {
    "lat": 31.63,
    "lon": -8.00888889,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Marrakesh",
    "pageId": 20513
  },
  "cape-town": {
    "lat": -33.92527778,
    "lon": 18.42388889,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Cape_Town",
    "pageId": 6653
  },
  "rio": {
    "lat": -22.91111111,
    "lon": -43.20555556,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Rio_de_Janeiro",
    "pageId": 25936
  },
  "sydney": {
    "lat": -33.86777778,
    "lon": 151.21,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Sydney",
    "pageId": 27862
  },
  "auckland": {
    "lat": -36.8492,
    "lon": 174.7653,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Auckland",
    "pageId": 18660332
  },
  "male": {
    "lat": 4.17527778,
    "lon": 73.50888889,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Mal%C3%A9",
    "pageId": 57040
  },
  "doha": {
    "lat": 25.28666667,
    "lon": 51.53333333,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Doha",
    "pageId": 26214389
  },
  "hong-kong": {
    "lat": 22.3,
    "lon": 114.2,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Hong_Kong",
    "pageId": 13404
  },
  "beijing": {
    "lat": 39.90666667,
    "lon": 116.3975,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Beijing",
    "pageId": 18603746
  },
  "belle-mare": {
    "lat": -20.1983407,
    "lon": 57.774734,
    "zoom": 13,
    "source": "OpenStreetMap",
    "sourceUrl": "https://www.openstreetmap.org/"
  },
  "trou-aux-biches": {
    "lat": -20.05,
    "lon": 57.55,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Trou-aux-Biches",
    "pageId": 13749356
  },
  "poste-lafayette": {
    "lat": -20.1391452,
    "lon": 57.751286,
    "zoom": 13,
    "source": "OpenStreetMap",
    "sourceUrl": "https://www.openstreetmap.org/"
  },
  "cascavelle": {
    "lat": -20.2882742,
    "lon": 57.4153311,
    "zoom": 13,
    "source": "OpenStreetMap",
    "sourceUrl": "https://www.openstreetmap.org/"
  },
  "black-river": {
    "lat": -20.3619924,
    "lon": 57.3738005,
    "zoom": 13,
    "source": "OpenStreetMap",
    "sourceUrl": "https://www.openstreetmap.org/"
  },
  "porto": {
    "lat": 41.15,
    "lon": -8.6108,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Porto",
    "pageId": 100715
  },
  "antalya": {
    "lat": 36.88694444,
    "lon": 30.70333333,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Antalya",
    "pageId": 361527
  },
  "bangkok": {
    "lat": 13.7525,
    "lon": 100.49416667,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Bangkok",
    "pageId": 56615
  },
  "cancun": {
    "lat": 21.16055556,
    "lon": -86.8475,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Canc%C3%BAn",
    "pageId": 288134
  },
  "hurghada": {
    "lat": 27.25777778,
    "lon": 33.81166667,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Hurghada",
    "pageId": 619734
  },
  "victoria": {
    "lat": -4.6231,
    "lon": 55.4525,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Victoria%2C_Seychelles",
    "pageId": 670780
  },
  "nungwi": {
    "lat": -5.726,
    "lon": 39.296,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Nungwi",
    "pageId": 29559774
  },
  "istanbul": {
    "lat": 41.01361111,
    "lon": 28.955,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Istanbul",
    "pageId": 3391396
  },
  "palma": {
    "lat": 39.56666667,
    "lon": 2.65,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Palma_de_Mallorca",
    "pageId": 74592
  },
  "madrid": {
    "lat": 40.4169,
    "lon": -3.7033,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Madrid",
    "pageId": 41188263
  },
  "rome": {
    "lat": 41.89333333,
    "lon": 12.48277778,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Rome",
    "pageId": 25458
  },
  "venice": {
    "lat": 45.4375,
    "lon": 12.33583333,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Venice",
    "pageId": 32616
  },
  "heraklion": {
    "lat": 35.3403,
    "lon": 25.1344,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Heraklion",
    "pageId": 59741
  },
  "split": {
    "lat": 43.51,
    "lon": 16.44,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Split%2C_Croatia",
    "pageId": 18952408
  },
  "dubrovnik": {
    "lat": 42.64027778,
    "lon": 18.10833333,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Dubrovnik",
    "pageId": 55116
  },
  "paris": {
    "lat": 48.8567,
    "lon": 2.3522,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Paris",
    "pageId": 22989
  },
  "vienna": {
    "lat": 48.2083,
    "lon": 16.3725,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Vienna",
    "pageId": 55866
  },
  "prague": {
    "lat": 50.0875,
    "lon": 14.42138889,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Prague",
    "pageId": 23844
  },
  "budapest": {
    "lat": 47.4925,
    "lon": 19.05138889,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Budapest",
    "pageId": 36787
  },
  "zurich": {
    "lat": 47.37444444,
    "lon": 8.54111111,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Zurich",
    "pageId": 40334603
  },
  "new-york": {
    "lat": 40.7128,
    "lon": -74.0061,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/New_York_City",
    "pageId": 645042
  },
  "miami": {
    "lat": 25.77416667,
    "lon": -80.19361111,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Miami",
    "pageId": 53846
  },
  "orlando": {
    "lat": 28.54222222,
    "lon": -81.37916667,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Orlando%2C_Florida",
    "pageId": 100582
  },
  "las-vegas": {
    "lat": 36.16916667,
    "lon": -115.14055556,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Las_Vegas",
    "pageId": 47737
  },
  "toronto": {
    "lat": 43.6525,
    "lon": -79.38166667,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Toronto",
    "pageId": 64646
  },
  "punta-cana": {
    "lat": 18.53333333,
    "lon": -68.36666667,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Punta_Cana",
    "pageId": 1740446
  },
  "montego-bay": {
    "lat": 18.46666667,
    "lon": -77.91666667,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Montego_Bay",
    "pageId": 396757
  },
  "nassau": {
    "lat": 25.07805556,
    "lon": -77.33861111,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Nassau%2C_Bahamas",
    "pageId": 21871
  },
  "san-jose": {
    "lat": 9.9325,
    "lon": -84.08,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/San_Jos%C3%A9%2C_Costa_Rica",
    "pageId": 219665
  },
  "tokyo": {
    "lat": 35.68972222,
    "lon": 139.69222222,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Tokyo",
    "pageId": 30057
  },
  "seoul": {
    "lat": 37.56,
    "lon": 126.99,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Seoul",
    "pageId": 19159283
  },
  "singapore": {
    "lat": 1.28333333,
    "lon": 103.83333333,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Singapore",
    "pageId": 27318
  },
  "hanoi": {
    "lat": 21,
    "lon": 105.85,
    "zoom": 12,
    "source": "Wikipedia",
    "sourceUrl": "https://en.wikipedia.org/wiki/Hanoi",
    "pageId": 56667
  },
  "ubud": {
    "lat": -8.507,
    "lon": 115.262,
    "zoom": 12,
    "source": "Wikidata",
    "sourceUrl": "https://www.wikidata.org/wiki/Q210654"
  },
  "phuket": {
    "lat": 7.8880555555556,
    "lon": 98.3975,
    "zoom": 12,
    "source": "Wikidata",
    "sourceUrl": "https://www.wikidata.org/wiki/Q844430"
  }
};

const discoveryCoordinates=[
 ['tunis','Tunis','tn',36.81897,10.16579,2464470],
 ['djerba','Djerba','tn',33.87576,10.85745,2470384],
 ['abu-dhabi','Abu Dhabi','ae',24.45118,54.39696,292968],
 ['agadir','Agadir','ma',30.42018,-9.59815,2561668],
 ['casablanca','Casablanca','ma',33.58831,-7.61138,2553604],
 ['kuwait-city','Kuwait-Stadt','kw',29.36700,47.97429,285787]
];
const mapOnlyPlaces=discoveryCoordinates.map(([id,name,country,lat,lon,geoId])=>({
  id,name,country,discoveryOnly:true,point:{lat,lon,source:'GeoNames',sourceUrl:'https://www.geonames.org/'+geoId}
}));

const catalogCityIds=new Set(catalogCities.map(city=>city.id));
for(const place of mapOnlyPlaces)destinationCenters[place.id]={...place.point,zoom:11};
export const discoveryPlaces=mapOnlyPlaces.filter(place=>!catalogCityIds.has(place.id));
