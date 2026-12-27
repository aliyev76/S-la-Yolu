import { redis } from '../config/redis';

export interface CountryFuelPrice {
  countryCode: string;
  countryNameTr: string;
  flag: string;
  gasolineEur: number | null;
  dieselEur: number | null;
  lpgEur: number | null;
  gasolineLocal?: string | null;
  dieselLocal?: string | null;
  lpgLocal?: string | null;
}

export interface FuelPricesPayload {
  source: string;
  sourceUrl: string;
  asOfDate: string;
  fetchedAt: string;
  isLive: boolean;
  cheapestDieselCountry: string | null;
  cheapestGasolineCountry: string | null;
  countries: CountryFuelPrice[];
}

const FUEL_CACHE_KEY = 'fuel:prices:corridor:v1';
const CORRIDOR_COUNTRIES: Array<{ code: string; tollsName: string; nameTr: string; flag: string }> = [
  { code: 'DE', tollsName: 'Germany', nameTr: 'Almanya', flag: '🇩🇪' },
  { code: 'AT', tollsName: 'Austria', nameTr: 'Avusturya', flag: '🇦🇹' },
  { code: 'SI', tollsName: 'Slovenia', nameTr: 'Slovenya', flag: '🇸🇮' },
  { code: 'HR', tollsName: 'Croatia', nameTr: 'Hırvatistan', flag: '🇭🇷' },
  { code: 'HU', tollsName: 'Hungary', nameTr: 'Macaristan', flag: '🇭🇺' },
  { code: 'RS', tollsName: 'Serbia', nameTr: 'Sırbistan', flag: '🇷🇸' },
  { code: 'MK', tollsName: 'North Macedonia', nameTr: 'K. Makedonya', flag: '🇲🇰' },
  { code: 'GR', tollsName: 'Greece', nameTr: 'Yunanistan', flag: '🇬🇷' },
  { code: 'BG', tollsName: 'Bulgaria', nameTr: 'Bulgaristan', flag: '🇧🇬' },
  { code: 'TR', tollsName: 'Turkey', nameTr: 'Türkiye', flag: '🇹🇷' },
];

function parseCell(html: string, countryName: string, fuelLabel: 'Gasoline' | 'Diesel' | 'LPG'): {
  eur: number | null;
  local: string | null;
} {
  const escaped = countryName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rx = new RegExp(`title="${escaped}\\s*:\\s*${fuelLabel}"[^>]*>(.*?)</div>`, 'i');
  const m = html.match(rx);
  if (!m) return { eur: null, local: null };
  const cell = m[1];
  const eurMatch = cell.match(/€\s*([0-9]+(?:[.,][0-9]+)?)/);
  const localMatch = cell.match(/<span[^>]*class="fuel-price-small"[^>]*>(.*?)<\/span>/i);
  return {
    eur: eurMatch ? parseFloat(eurMatch[1].replace(',', '.')) : null,
    local: localMatch ? localMatch[1].replace(/<[^>]+>/g, '').trim() : null,
  };
}

export class FuelService {
  async getCorridorFuelPrices(forceRefresh = false): Promise<FuelPricesPayload> {
    if (!forceRefresh) {
      try {
        const cached = await redis.get(FUEL_CACHE_KEY);
        if (cached) {
          return JSON.parse(cached);
        }
      } catch {
        // ignore redis read error
      }
    }

    let isLive = false;
    let asOfDate = 'Güncel Avrupa Ortalaması';
    let countries: CountryFuelPrice[] = [];

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const res = await fetch('https://www.tolls.eu/fuel-prices', {
        signal: controller.signal,
        headers: { 'User-Agent': 'SilaYolu-Corridor-Engine/2.0' },
      });
      clearTimeout(timer);

      if (res.ok) {
        const html = await res.text();
        const dateMatch = html.match(/as of\s+([0-9]{1,2}\.\s*[A-Za-z]+\s+[0-9]{4})/i);
        if (dateMatch) asOfDate = dateMatch[1];

        const parsed: CountryFuelPrice[] = CORRIDOR_COUNTRIES.map((c) => {
          const gas = parseCell(html, c.tollsName, 'Gasoline');
          const diesel = parseCell(html, c.tollsName, 'Diesel');
          const lpg = parseCell(html, c.tollsName, 'LPG');
          return {
            countryCode: c.code,
            countryNameTr: c.nameTr,
            flag: c.flag,
            gasolineEur: gas.eur,
            dieselEur: diesel.eur,
            lpgEur: lpg.eur,
            gasolineLocal: gas.local,
            dieselLocal: diesel.local,
            lpgLocal: lpg.local,
          };
        });

        const validCount = parsed.filter((c) => c.dieselEur !== null || c.gasolineEur !== null).length;
        if (validCount >= 5) {
          countries = parsed;
          isLive = true;
        }
      }
    } catch {
      // fallback below if upstream timeout
    }

    if (!isLive) {
      countries = [
        { countryCode: 'DE', countryNameTr: 'Almanya', flag: '🇩🇪', gasolineEur: 1.74, dieselEur: 1.68, lpgEur: 1.05 },
        { countryCode: 'AT', countryNameTr: 'Avusturya', flag: '🇦🇹', gasolineEur: 1.64, dieselEur: 1.62, lpgEur: null },
        { countryCode: 'SI', countryNameTr: 'Slovenya', flag: '🇸🇮', gasolineEur: 1.47, dieselEur: 1.54, lpgEur: 1.03 },
        { countryCode: 'HR', countryNameTr: 'Hırvatistan', flag: '🇭🇷', gasolineEur: 1.49, dieselEur: 1.48, lpgEur: 0.92 },
        { countryCode: 'HU', countryNameTr: 'Macaristan', flag: '🇭🇺', gasolineEur: 1.56, dieselEur: 1.59, lpgEur: 0.94 },
        { countryCode: 'RS', countryNameTr: 'Sırbistan', flag: '🇷🇸', gasolineEur: 1.63, dieselEur: 1.71, lpgEur: 0.91 },
        { countryCode: 'MK', countryNameTr: 'K. Makedonya', flag: '🇲🇰', gasolineEur: 1.32, dieselEur: 1.24, lpgEur: 0.72 },
        { countryCode: 'GR', countryNameTr: 'Yunanistan', flag: '🇬🇷', gasolineEur: 1.79, dieselEur: 1.61, lpgEur: 0.96 },
        { countryCode: 'BG', countryNameTr: 'Bulgaristan', flag: '🇧🇬', gasolineEur: 1.31, dieselEur: 1.33, lpgEur: 0.65 },
        { countryCode: 'TR', countryNameTr: 'Türkiye', flag: '🇹🇷', gasolineEur: 1.40, dieselEur: 1.48, lpgEur: 0.72 },
      ];
    }

    const withDiesel = countries.filter((c) => c.dieselEur !== null);
    const withGas = countries.filter((c) => c.gasolineEur !== null);
    withDiesel.sort((a, b) => (a.dieselEur ?? 99) - (b.dieselEur ?? 99));
    withGas.sort((a, b) => (a.gasolineEur ?? 99) - (b.gasolineEur ?? 99));

    const payload: FuelPricesPayload = {
      source: 'Tolls.eu Avrupa Yakıt Verisi',
      sourceUrl: 'https://www.tolls.eu/fuel-prices',
      asOfDate,
      fetchedAt: new Date().toISOString(),
      isLive,
      cheapestDieselCountry: withDiesel[0]?.countryNameTr || null,
      cheapestGasolineCountry: withGas[0]?.countryNameTr || null,
      countries,
    };

    try {
      await redis.setex(FUEL_CACHE_KEY, isLive ? 21600 : 600, JSON.stringify(payload));
    } catch {
      // ignore redis write error
    }

    return payload;
  }
}
