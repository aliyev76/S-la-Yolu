export type PlaceCategory =
  | 'FUEL_STATION'
  | 'EV_CHARGING'
  | 'HALAL_RESTAURANT'
  | 'REST_AREA'
  | 'MOSQUE'
  | 'HOTEL_MOTEL'
  | 'TIRE_REPAIR'
  | 'VEHICLE_MECHANIC'
  | 'ROADSIDE_ASSISTANCE'
  | 'BORDER_GATE';

export type RoadAlertType = 'POLICE' | 'ROADWORK' | 'ROAD_CLOSURE' | 'ACCIDENT';

export type UserRole = 'TRAVELER' | 'FIELD_AGENT' | 'PARTNER' | 'ADMIN';
export type LangCode = 'TR' | 'DE' | 'EN';
export type BorderDirection = 'OUTBOUND_TURKEY' | 'INBOUND_EUROPE';

export interface UserAccount {
  id: string;
  email: string;
  fullName?: string | null;
  role: UserRole;
}

export interface CulturalFacilities {
  is_halal_certified?: boolean;
  has_prayer_room?: boolean;
  has_ablution_male?: boolean;
  has_ablution_female?: boolean;
  speaks_turkish?: boolean;
  has_family_hall?: boolean;
  has_secure_parking?: boolean;
  clean_wc?: boolean;
  free_wifi?: boolean;
  ev_charging?: boolean;
  has_ev_charging?: boolean;
  ev_max_kw?: number;
  ev_plug_count?: number;
  ev_connector?: string;
  tow_truck?: boolean;
  tire_service?: boolean;
  service_24_7?: boolean;
  [key: string]: boolean | number | string | undefined;
}

export interface PlaceProperties {
  id: string;
  partner_user_id?: string | null;
  slug: string;
  name: string;
  category: PlaceCategory;
  country_code: string;
  city: string;
  address: string;
  phone: string | null;
  whatsapp: string | null;
  website: string | null;
  is_partner: boolean;
  partner_discount_rate: number;
  partner_discount_terms: string | null;
  facilities: CulturalFacilities;
  photos: string[];
  status: 'PENDING_VERIFICATION' | 'ACTIVE' | 'REJECTED';
  distance_meters?: number;
  created_at: string;
  updated_at: string;
}

export interface PlaceFeature {
  type: 'Feature';
  id: string;
  geometry: {
    type: 'Point';
    coordinates: [number, number];
  };
  properties: PlaceProperties;
}

export interface FeatureCollection {
  type: 'FeatureCollection';
  total: number;
  features: PlaceFeature[];
}

export interface BorderGate {
  id: string;
  name: string;
  from_country: string;
  to_country: string;
  is_schengen_border: boolean;
  status_alert: 'NORMAL' | 'BUSY' | 'HEAVY_DELAY' | 'CLOSED';
  wait_time_minutes_outbound: number;
  wait_time_minutes_inbound: number;
  active_wait_time_minutes?: number;
  open_lanes: number;
  last_updated: string;
  coordinates: {
    lat: number;
    lon: number;
  };
}

export interface ActiveRoute {
  id: string;
  name: string;
  origin: string;
  destination: string;
  distanceKm: number;
  durationHours: number;
  isScenic: boolean;
  description?: string;
  geometry: {
    type: 'LineString';
    coordinates: [number, number][];
  };
}

export interface RoadAlert {
  id: string;
  alertType: RoadAlertType;
  title: string;
  description: string;
  countryCode: string;
  highwayName: string;
  coordinates: {
    lat: number;
    lon: number;
  };
  reporterName: string;
  confirmations: number;
  expiresAt: string;
  createdAt: string;
}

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

export interface ReviewItem {
  id: string;
  place_id: string;
  place_name?: string;
  author_name: string;
  rating: number | null;
  comment: string | null;
  video_url: string | null;
  video_id: string | null;
  video_platform: 'YOUTUBE' | 'YOUTUBE_SHORTS' | string | null;
  status: 'PENDING_REVIEW' | 'ACTIVE' | 'REJECTED';
  rejection_reason?: string | null;
  created_at: string;
}

export interface VoucherResponse {
  voucherId: string;
  voucherCode: string;
  placeName: string;
  placeSlug: string;
  discountPercentage: number;
  expiresAt: string;
  qrPayload: string;
  hmacSignature: string;
}

export interface VoucherRedeemResponse {
  success: boolean;
  voucherId: string;
  voucherCode: string;
  placeName: string;
  discountPercentage: number;
  message: string;
}

export interface ConsularContact {
  id?: string;
  country_code: string;
  country_name: string;
  mission_name: string;
  phone_emergency: string;
  phone_tel_url: string;
  address: string;
  city: string;
  distance_meters?: number;
  coordinates: {
    lat: number;
    lon: number;
  };
}

export interface EmergencyResponse {
  roadside_assistance: FeatureCollection;
  consulates: ConsularContact[];
}
