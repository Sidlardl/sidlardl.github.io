// Menu and fare samples, reviewed on the same date. Amounts are per unit in euro cents.
const checkedOn = '2026-11-28';

const berlinMenu = {
  sourceUrl: 'https://www.principessa-berlin.de/files/Speisekarte-August-2022.pdf',
  sourceTitle: 'Ristorante Principessa · Speisekarte',
};
const barcelonaMenu = {
  sourceUrl: 'https://artetecapizzeria.com/carta/',
  sourceTitle: 'Artéteca · Carta',
};

export const radarBaskets = {
  palma: {
    currency: 'EUR',
    items: [
      {
        id: 'espresso', quantity: 1, amountMinor: 200, checkedOn,
        sourceUrl: 'https://saximbomba.com/wp-content/uploads/2025/09/MENU-ESPANOL-2025.pdf',
        sourceTitle: 'Sa Ximbomba · Carta',
        noteDe: 'Ein einfacher Espresso laut Karte von Sa Ximbomba in Génova.',
        noteEn: 'One plain espresso from the Sa Ximbomba menu in Génova.',
      },
      {
        id: 'lunch', quantity: 1, amountMinor: 1200, checkedOn: '2026-12-02',
        sourceUrl: 'https://pizzeriavictoriapalma.es/en/menu-en/',
        sourceTitle: 'Pizzeria Victoria Palma · Menu',
        noteDe: 'Eine ganze Margherita mit Tomate, Mozzarella und Basilikum. Freitag ab 18 Uhr, Samstag und Sonntag ab 13 Uhr. Öffnungszeiten vor dem Besuch prüfen.',
        noteEn: 'One whole Margherita with tomato, mozzarella and basil. Opens Friday at 6 pm and Saturday and Sunday at 1 pm. Check opening hours before visiting.',
      },
      {
        id: 'ride', quantity: 2, amountMinor: 180, checkedOn: '2026-12-02',
        sourceUrl: 'https://www.tib.org/es/billetes-y-tarifas/tarjeta-bancaria',
        sourceTitle: 'TIB · Tarjeta bancaria',
        noteDe: 'Einzelfahrt in Palmas Metro M1 ohne Zonenwechsel. Dieselbe kontaktlose Bankkarte beim Ein- und Aussteigen verwenden.',
        noteEn: 'Single ride on Palma’s M1 metro with no zone crossing. Use the same contactless bank card to tap in and out.',
      },
    ],
  },
  paris: {
    currency: 'EUR',
    items: [
      {
        id: 'espresso', quantity: 1, amountMinor: 250, checkedOn,
        sourceUrl: 'https://www.extractioncoffee.fr/menus/',
        sourceTitle: 'Extraction Coffee · Carte',
        noteDe: 'Ein einfacher Espresso laut Getränkekarte von Extraction Coffee.',
        noteEn: 'One plain espresso from the Extraction Coffee drinks menu.',
      },
      {
        id: 'lunch', quantity: 1, amountMinor: 1400, checkedOn,
        sourceUrl: 'https://pizzacaratello.com/menu',
        sourceTitle: 'Pizza Caratello · Carte',
        noteDe: 'Eine ganze Margherita mit Tomate, Mozzarella und Basilikum in Montmartre.',
        noteEn: 'One whole Margherita with tomato, mozzarella and basil in Montmartre.',
      },
      {
        id: 'ride', quantity: 2, amountMinor: 255, checkedOn, validUntil: '2026-12-31',
        sourceUrl: 'https://www.iledefrance-mobilites.fr/tarifs-titre-de-transport-en-commun-2026',
        sourceTitle: 'Île-de-France Mobilités · Tarifs 2026',
        noteDe: 'Reguläres Métro–Train–RER-Einzelticket für Stadtfahrten auf einem kompatiblen Smartphone. Die optionale Navigo-Easy-Karte kostet einmalig 2 €.',
        noteEn: 'Full-fare Métro–Train–RER single ticket for city rides on a compatible smartphone. An optional Navigo Easy card costs €2 once.',
      },
    ],
  },
  berlin: {
    currency: 'EUR',
    items: [
      {
        id: 'espresso', quantity: 1, amountMinor: 220, checkedOn, ...berlinMenu,
        noteDe: 'Eine Tasse einfacher Espresso im Ristorante Principessa.',
        noteEn: 'One cup of plain espresso at Ristorante Principessa.',
      },
      {
        id: 'lunch', quantity: 1, amountMinor: 690, checkedOn, ...berlinMenu,
        noteDe: 'Eine ganze Margherita (32 cm) mit Tomate und Mozzarella im Ristorante Principessa.',
        noteEn: 'One whole 32 cm Margherita with tomato and mozzarella at Ristorante Principessa.',
      },
      {
        id: 'ride', quantity: 2, amountMinor: 400, checkedOn,
        sourceUrl: 'https://www.bvg.de/de/abos-und-tickets/alle-tickets/einzelfahrscheine/einzelfahrausweis',
        sourceTitle: 'BVG · Einzelfahrschein',
        noteDe: 'Regeltarif Berlin AB für eine Fahrt in eine Richtung, 120 Minuten. Am Automaten erhältlich.',
        noteEn: 'Full-fare Berlin AB ticket for one journey in one direction, valid for 120 minutes. Available from ticket machines.',
      },
    ],
  },
  barcelona: {
    currency: 'EUR',
    items: [
      {
        id: 'espresso', quantity: 1, amountMinor: 200, checkedOn, ...barcelonaMenu,
        noteDe: 'Ein einfacher Espresso laut Karte von Artéteca.',
        noteEn: 'One plain espresso from the Artéteca menu.',
      },
      {
        id: 'lunch', quantity: 1, amountMinor: 1090, checkedOn, ...barcelonaMenu,
        noteDe: 'Eine ganze Margherita mit Tomate, Mozzarella, Parmesan und Basilikum.',
        noteEn: 'One whole Margherita with tomato, mozzarella, Parmesan and basil.',
      },
      {
        id: 'ride', quantity: 2, amountMinor: 290, checkedOn,
        sourceUrl: 'https://www.tmb.cat/ca/tarifes-metro-bus-barcelona/preus-titols-transport',
        sourceTitle: 'TMB · Tarifes 2026',
        noteDe: 'TMB-Einzelticket, 1 Zone, für die Stadtmetro. An ausgewählten Eingängen mit kontaktloser Bankkarte erhältlich.',
        noteEn: 'TMB single fare, one zone, for the city metro. Contactless bank card purchase is available at selected entrances.',
      },
    ],
  },
  lisbon: {
    currency: 'EUR',
    items: [
      {
        id: 'espresso', quantity: 1, amountMinor: 150, checkedOn,
        sourceUrl: 'https://sandcastle.pt/menuweb',
        sourceTitle: 'SandCastle Lisboa · Café Menu',
        noteDe: 'Ein einfacher Espresso (20 ml) laut Cafékarte von SandCastle.',
        noteEn: 'One plain 20 ml espresso from the SandCastle café menu.',
      },
      {
        id: 'lunch', quantity: 1, amountMinor: 1150, checkedOn,
        sourceUrl: 'https://www.marrecreo.com/lisboa/ementa/',
        sourceTitle: 'M’arrecreo Lisboa · Ementa',
        noteDe: 'Eine ganze Margherita mit Tomate, Fior di Latte, Basilikum und Olivenöl. Mittags Freitag bis Sonntag.',
        noteEn: 'One whole Margherita with tomato, fior di latte, basil and olive oil. Lunch Friday to Sunday.',
      },
      {
        id: 'ride', quantity: 2, amountMinor: 192, checkedOn,
        sourceUrl: 'https://www.metrolisboa.pt/en/ride-on-metro-lisboa-with-contactless-payment-card/',
        sourceTitle: 'Metro Lisboa · Contactless fare',
        noteDe: 'Metro-Einzelfahrt zum kontaktlosen Bankkartentarif. Dieselbe Karte beim Ein- und Aussteigen verwenden.',
        noteEn: 'Metro single ride at the contactless bank card fare. Use the same card to tap in and out.',
      },
    ],
  },
};
