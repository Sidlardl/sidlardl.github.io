// Advertised round-trip starting fares for December 2026, in minor EUR units.
function decemberFare(slug,destination,price) {
  return {origin:'FRA',month:12,year:2026,price,title:'Lufthansa · FRA–'+destination,
    url:'https://www.lufthansa.com/lhg/de/de/o-d/cy-cy/frankfurt-'+slug};
}

// These are named room and meal examples, independent of flight availability.
export const budgetExamples = {
  palma:{
    checkedOn:'2026-11-28',
    flight:decemberFare('palma-de-mallorca','PMI',13900),
    hotel:{
      levels:{budget:9200,mid:11600,comfort:29300},title:'Hotel Costa Azul',
      url:'https://www.hotelcostaazul.es/de/zimmer/'
    },
    meals:{
      // Eggs / full breakfast, burger / chicken, burger / salmon.
      breakfast:[800,1600],lunch:[1550,1950],dinner:[1800,2700],title:'Simbad',
      url:'https://www.simbadmallorca.com/en/menu/'
    }
  },
  berlin:{
    checkedOn:'2026-11-29',
    flight:decemberFare('berlin','BER',14600),
    hotel:{
      levels:{budget:9000},title:'Hotel am Hermannplatz · Doppelzimmer',
      url:'https://hotel-am-hermannplatz.de/preise.html'
    },
    meals:{
      // Scrambled eggs / cheese breakfast, eggs / chicken fricassee, chicken schnitzel / beef goulash.
      breakfast:[560,1240],lunch:[1090,1290],dinner:[1450,1650],title:'Spinner-Brücke',
      url:'https://spinner-bruecke.de/speisekarte'
    }
  },
  barcelona:{
    checkedOn:'2026-11-29',
    flight:decemberFare('barcelona','BCN',14600),
    hotel:{
      levels:{budget:11200,mid:12300},title:'Catalonia Barcelona Plaza',
      url:'https://www.cataloniahotels.com/en/hotel/catalonia-barcelona-plaza'
    },
    meals:{
      // Eggs / pancakes, pastrami / Philly cheesesteak, classic / special smash burger.
      breakfast:[690,990],lunch:[1290,1390],dinner:[1090,1450],title:'Café Menssana',
      url:'https://www.cafemenssana.com/carta'
    }
  },
  paris:{
    checkedOn:'2026-11-29',
    flight:decemberFare('paris','PAR',13200),
    hotel:{
      levels:{budget:9500},title:'Hôtel Paris Bercy · Double',
      url:'https://www.paris-bercy-hotel.com/en/rooms/'
    },
    meals:{
      // Parisien / Complet breakfast, linguine / club sandwich, steak-frites / sea bass.
      breakfast:[1050,1890],lunch:[1500,2000],dinner:[1900,2300],title:'Café Pierre',
      url:'https://cafepierre.fr/carte?lang=en'
    }
  },
  lisbon:{
    checkedOn:'2026-11-29',
    flight:decemberFare('lissabon','LIS',26000),
    hotel:{
      levels:{budget:6400,mid:7100},title:'Monte Belvedere by Shiadu',
      url:'https://www.shiadu.com/en/monte-belvedere/rooms/'
    },
    meals:{
      // Scrambled eggs / breakfast plate, burger / mushroom rice, chicken / cod.
      breakfast:[900,1000],lunch:[1690,1750],dinner:[1890,2650],title:'Casa Tradição',
      url:'https://casatradicao.pt/wp-content/uploads/2026/07/MENU-CASA-TRADICAO-STEAK-HOUSE-LISBOA-1.pdf',
      breakfastSource:{title:'Alba Lisbon',url:'https://albalisbon.com/menu/'}
    }
  }
};
