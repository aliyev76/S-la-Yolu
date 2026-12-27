export type PlaceCategory =
  | 'REST_AREA'
  | 'FUEL_STATION'
  | 'HALAL_RESTAURANT'
  | 'MOSQUE'
  | 'HOTEL_MOTEL'
  | 'TIRE_REPAIR'
  | 'VEHICLE_MECHANIC'
  | 'ROADSIDE_ASSISTANCE'
  | 'BORDER_GATE'
  | 'EV_CHARGING';

export type PlaceStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'INACTIVE' | 'REJECTED';

export type UserRole = 'TRAVELER' | 'FIELD_AGENT' | 'PARTNER' | 'ADMIN';

export type BorderDirection = 'OUTBOUND_TURKEY' | 'INBOUND_EUROPE';

export interface CulturalFacilities {
  is_halal_certified?: boolean;
  has_prayer_room?: boolean;
  has_ablution_male?: boolean;
  has_ablution_female?: boolean;
  has_family_hall?: boolean;
  speaks_turkish?: boolean;
  accepts_euro?: boolean;
  accepts_credit_card?: boolean;
  is_open_24h?: boolean;
  service_types?: string[];
  response_radius_km?: number;
}

export interface PlaceProperties {
  id: string;
  slug: string;
  name: string;
  category: PlaceCategory;
  country_code: string;
  city: string | null;
  address: string | null;
  phone: string | null;
  whatsapp: string | null;
  website: string | null;
  is_partner: boolean;
  partner_discount_rate: number;
  partner_discount_terms: string | null;
  facilities: CulturalFacilities;
  photos: string[];
  status: PlaceStatus;
  distance_meters?: number;
  created_at: string;
  updated_at: string;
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
  open_lanes: number;
  last_updated: string;
  coordinates: {
    lat: number;
    lon: number;
  };
  distance_meters?: number;
}
