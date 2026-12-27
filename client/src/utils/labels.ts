import { PlaceCategory, UserRole } from '../types';

export const CATEGORY_LABELS: Record<PlaceCategory | string, string> = {
  HALAL_RESTAURANT: 'Helal Restoran',
  REST_AREA: 'Dinlenme Tesisi & Mescit',
  FUEL_STATION: 'Akaryakıt İstasyonu',
  EV_CHARGING: 'Elektrikli Araç Şarj (EV)',
  MOSQUE: 'Cami & Mescit',
  HOTEL_MOTEL: 'Otel & Konaklama',
  ROADSIDE_ASSISTANCE: '7/24 Yol Yardımı & Çekici',
  TIRE_REPAIR: 'Lastik Servisi',
  VEHICLE_MECHANIC: 'Oto Tamir Servisi',
  BORDER_GATE: 'Sınır Kapısı',
};

export const ROLE_LABELS: Record<UserRole | string, string> = {
  TRAVELER: 'Yolcu Hesabı',
  FIELD_AGENT: 'Saha Temsilcisi',
  PARTNER: 'Anlaşmalı İşletme',
  ADMIN: 'Sistem Yöneticisi',
};

export const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Yayında',
  PENDING_VERIFICATION: 'Onay Bekliyor',
  PENDING_REVIEW: 'İnceleme Bekliyor',
  REJECTED: 'Reddedildi',
};

export const COUNTRY_NAMES: Record<string, string> = {
  DE: 'Almanya',
  AT: 'Avusturya',
  SI: 'Slovenya',
  HU: 'Macaristan',
  HR: 'Hırvatistan',
  RS: 'Sırbistan',
  BG: 'Bulgaristan',
  MK: 'Kuzey Makedonya',
  GR: 'Yunanistan',
  TR: 'Türkiye',
};

export function formatCategory(cat?: string): string {
  if (!cat) return 'Tesis';
  return CATEGORY_LABELS[cat] || cat;
}

export function formatRole(role?: string): string {
  if (!role) return 'Ziyaretçi';
  return ROLE_LABELS[role] || role;
}

export function formatCountry(code?: string): string {
  if (!code) return '';
  return COUNTRY_NAMES[code] || code;
}
