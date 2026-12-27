import { LangCode } from '../types';

export const TRANSLATIONS: Record<
  LangCode,
  {
    subtitle: string;
    online: string;
    offline: string;
    juryMode: string;
    addPlace: string;
    moderation: string;
    loginRole: string;
    emergency: string;
    searchPlaceholder: string;
    nearbyMe: string;
    nearbyActive: string;
    corridorDistance: string;
    allCountries: string;
    serviceCategory: string;
    culturalAmenities: string;
    corridorStops: string;
    stopsCount: string;
    inspect: string;
    discountSuffix: string;
    onHighway: string;
    borderLiveTitle: string;
    dirToTurkey: string;
    dirToEurope: string;
    reportQueue: string;
    expandGates: string;
    collapseGates: string;
    tabMap: string;
    tabStops: string;
    tabBorders: string;
    catAll: string;
    catHalal: string;
    catRest: string;
    catMosque: string;
    catFuel: string;
    catEv: string;
    catAssist: string;
    fuelPrices: string;
    roadAlerts: string;
    routeSelector: string;
    facHalal: string;
    facPrayer: string;
    facTurkish: string;
    facFamily: string;
    facParking: string;
  }
> = {
  TR: {
    subtitle: 'Avrupa – Türkiye Güvenli Yol Arkadaşınız',
    online: 'Canlı Bağlantı',
    offline: 'Çevrimdışı Mod',
    juryMode: 'Jüri Modu',
    addPlace: 'Tesis Öner',
    moderation: 'Yönetim',
    loginRole: 'Hesabım',
    emergency: 'ACİL YARDIM',
    searchPlaceholder: 'Şehir, tesis veya mola yeri ara (Niš, Sofya...)',
    nearbyMe: 'Yakınımdakiler',
    nearbyActive: 'Yakınımda (GPS)',
    corridorDistance: 'Otoyoldan Sapma Mesafesi',
    allCountries: 'Tüm Koridor',
    serviceCategory: 'Mola İhtiyacı',
    culturalAmenities: 'Aile & İbadet Olanakları',
    corridorStops: 'Güzergâh Üzerindeki Duraklar',
    stopsCount: 'Durak',
    inspect: 'Detay & Kupon',
    discountSuffix: 'İndirim',
    onHighway: 'Otoyol Üzeri',
    borderLiveTitle: 'Canlı Sınır Kapıları',
    dirToTurkey: 'Avrupa ➔ Türkiye (Gidiş)',
    dirToEurope: 'Türkiye ➔ Avrupa (Dönüş)',
    reportQueue: 'Süre Bildir',
    expandGates: '8 Kapıyı Aç',
    collapseGates: 'Daralt',
    tabMap: 'Harita',
    tabStops: 'Duraklar & Filtre',
    tabBorders: 'Sınırlar',
    catAll: 'Tümü',
    catHalal: 'Helal Restoran',
    catRest: 'Dinlenme & Otel',
    catMosque: 'Cami / Mescit',
    catFuel: 'Akaryakıt',
    catEv: '⚡ EV Şarj',
    catAssist: 'Tamir & Çekici',
    fuelPrices: 'Yakıt Fiyatları',
    roadAlerts: 'Yol Bildir',
    routeSelector: 'Güzergâh / Alternatif Rota',
    facHalal: 'Helal Sertifikalı',
    facPrayer: 'Mescit / Namazgâh',
    facTurkish: 'Türkçe İletişim',
    facFamily: 'Aile Salonu',
    facParking: 'Kameralı Otopark',
  },
  DE: {
    subtitle: 'Ihr sicherer Reisebegleiter Europa – Türkei',
    online: 'Live-Modus',
    offline: 'Offline-Modus',
    juryMode: 'Jury-Modus',
    addPlace: 'Ort melden',
    moderation: 'Moderation',
    loginRole: 'Konto',
    emergency: 'NOTRUF & PANNENHILFE',
    searchPlaceholder: 'Stadt oder Raststätte suchen (Niš, Sofia...)',
    nearbyMe: 'In meiner Nähe',
    nearbyActive: 'In der Nähe (GPS)',
    corridorDistance: 'Max. Abstand zur Autobahn',
    allCountries: 'Gesamte Route',
    serviceCategory: 'Kategorie',
    culturalAmenities: 'Familien- & Gebetsangebote',
    corridorStops: 'Zwischenstopps entlang der Route',
    stopsCount: 'Stopps',
    inspect: 'Details & Rabatt',
    discountSuffix: 'Rabatt',
    onHighway: 'Direkt an der Route',
    borderLiveTitle: 'Grenzübergänge Live',
    dirToTurkey: 'Europa ➔ Türkei (Hinreise)',
    dirToEurope: 'Türkei ➔ Europa (Rückreise)',
    reportQueue: 'Wartezeit melden',
    expandGates: 'Alle 8 Grenzen',
    collapseGates: 'Einklappen',
    tabMap: 'Karte',
    tabStops: 'Stopps & Filter',
    tabBorders: 'Grenzen',
    catAll: 'Alle',
    catHalal: 'Halal-Restaurant',
    catRest: 'Raststätte & Hotel',
    catMosque: 'Moschee / Gebetsraum',
    catFuel: 'Tankstelle',
    catEv: '⚡ E-Ladesäule',
    catAssist: 'Pannenhilfe',
    fuelPrices: 'Spritpreise',
    roadAlerts: 'Verkehrsmeldung',
    routeSelector: 'Route wechseln',
    facHalal: 'Halal-zertifiziert',
    facPrayer: 'Gebetsraum',
    facTurkish: 'Türkischsprachig',
    facFamily: 'Familienbereich',
    facParking: 'Sicherer Parkplatz',
  },
  EN: {
    subtitle: 'Trusted Highway Companion Europe – Türkiye',
    online: 'Online',
    offline: 'Offline Mode',
    juryMode: 'Jury Telemetry',
    addPlace: 'Add Stop',
    moderation: 'Moderation',
    loginRole: 'Account',
    emergency: 'ROADSIDE SOS',
    searchPlaceholder: 'Search city or stop (Niš, Sofia...)',
    nearbyMe: 'Near Me',
    nearbyActive: 'Near Me (GPS)',
    corridorDistance: 'Max Detour from Highway',
    allCountries: 'All Countries',
    serviceCategory: 'Stop Category',
    culturalAmenities: 'Family & Cultural Amenities',
    corridorStops: 'Verified Corridor Stops',
    stopsCount: 'Stops',
    inspect: 'View & Voucher',
    discountSuffix: 'Off',
    onHighway: 'On Highway',
    borderLiveTitle: 'Live Border Queues',
    dirToTurkey: 'Europe ➔ Türkiye (Outbound)',
    dirToEurope: 'Türkiye ➔ Europe (Inbound)',
    reportQueue: 'Report Wait',
    expandGates: 'Show 8 Gates',
    collapseGates: 'Collapse',
    tabMap: 'Map',
    tabStops: 'Stops & Filter',
    tabBorders: 'Borders',
    catAll: 'All',
    catHalal: 'Halal Dining',
    catRest: 'Rest & Lodging',
    catMosque: 'Mosque / Prayer',
    catFuel: 'Fuel Station',
    catEv: '⚡ EV Charging',
    catAssist: 'Tow & Mechanic',
    fuelPrices: 'Fuel Prices',
    roadAlerts: 'Road Alerts',
    routeSelector: 'Corridor Route',
    facHalal: 'Halal Certified',
    facPrayer: 'Prayer Room',
    facTurkish: 'Turkish Spoken',
    facFamily: 'Family Hall',
    facParking: 'CCTV Parking',
  },
};

export const CATEGORY_LABELS: Record<LangCode, Record<string, string>> = {
  TR: {
    HALAL_RESTAURANT: 'Helal Restoran',
    REST_AREA: 'Dinlenme Tesisi',
    MOSQUE: 'Mescit & Cami',
    HOTEL_MOTEL: 'Konaklama / Otel',
    FUEL_STATION: 'Akaryakıt İstasyonu',
    EV_CHARGING: '⚡ EV Hızlı Şarj',
    ROADSIDE_ASSISTANCE: '7/24 Yol Yardımı',
    TIRE_REPAIR: 'Mobil Lastikçi',
    VEHICLE_MECHANIC: 'Oto Tamir Servisi',
    BORDER_GATE: 'Sınır Kapısı',
  },
  DE: {
    HALAL_RESTAURANT: 'Halal-Restaurant',
    REST_AREA: 'Raststätte',
    MOSQUE: 'Gebetsraum / Moschee',
    HOTEL_MOTEL: 'Hotel / Motel',
    FUEL_STATION: 'Tankstelle',
    EV_CHARGING: '⚡ E-Schnelllader',
    ROADSIDE_ASSISTANCE: '24/7 Pannenhilfe',
    TIRE_REPAIR: 'Reifendienst',
    VEHICLE_MECHANIC: 'Kfz-Werkstatt',
    BORDER_GATE: 'Grenzübergang',
  },
  EN: {
    HALAL_RESTAURANT: 'Halal Restaurant',
    REST_AREA: 'Rest Area',
    MOSQUE: 'Prayer Room / Mosque',
    HOTEL_MOTEL: 'Hotel / Motel',
    FUEL_STATION: 'Fuel Station',
    EV_CHARGING: '⚡ EV Fast Charger',
    ROADSIDE_ASSISTANCE: '24/7 Tow Service',
    TIRE_REPAIR: 'Tire Repair',
    VEHICLE_MECHANIC: 'Auto Mechanic',
    BORDER_GATE: 'Border Gate',
  },
};
