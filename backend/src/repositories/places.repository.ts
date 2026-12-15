import { query } from '../config/db';
import { PlaceCategory, PlaceProperties, CulturalFacilities } from '../types/models';
import { GeoJsonFeature, GeoJsonFeatureCollection, GeoJsonPoint } from '../types/geojson';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RawPlaceRow {
  id: string;
  partner_user_id?: string | null;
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
  status: any;
  created_at: Date;
  updated_at: Date;
  geojson_geom: GeoJsonPoint;
  distance_meters?: number;
}

function mapRowToGeoJsonFeature(row: RawPlaceRow): GeoJsonFeature<GeoJsonPoint, PlaceProperties> {
  const properties: PlaceProperties & { partner_user_id?: string | null } = {
    id: row.id,
    partner_user_id: row.partner_user_id || null,
    slug: row.slug,
    name: row.name,
    category: row.category,
    country_code: row.country_code,
    city: row.city,
    address: row.address,
    phone: row.phone,
    whatsapp: row.whatsapp,
    website: row.website,
    is_partner: row.is_partner,
    partner_discount_rate: row.partner_discount_rate,
    partner_discount_terms: row.partner_discount_terms,
    facilities: row.facilities || {},
    photos: row.photos || [],
    status: row.status,
    distance_meters:
      row.distance_meters !== undefined ? Math.round(row.distance_meters) : undefined,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };

  return {
    type: 'Feature',
    id: row.id,
    geometry: row.geojson_geom,
    properties,
  };
}

export class PlacesRepository {
  /**
   * Find places along a route corridor using route_segments GIST pre-filtering + ST_DWithin on native GEOGRAPHY.
   * Strict compliance with KONTROL_LISTESI Rules #2 & #3 (zero ::text casts, segmented bounding-box index scan).
   */
  async findAlongRoute(params: {
    routeId?: string;
    bufferMeters: number;
    category?: PlaceCategory;
    countryCode?: string;
    search?: string;
    facilitiesFilter?: Partial<CulturalFacilities>;
    limit?: number;
  }): Promise<GeoJsonFeatureCollection<GeoJsonPoint, PlaceProperties>> {
    const { bufferMeters, category, countryCode, search, facilitiesFilter, limit = 100 } = params;

    const queryParams: any[] = [bufferMeters];
    let paramIndex = 2;

    let routeJoinCond = '';
    if (params.routeId && UUID_REGEX.test(params.routeId)) {
      routeJoinCond = `AND rs.route_id = $${paramIndex++}::uuid`;
      queryParams.push(params.routeId);
    }

    let queryText = `
      SELECT 
        p.id, p.partner_user_id, p.slug, p.name, p.category, p.country_code, p.city, p.address,
        p.phone, p.whatsapp, p.website, p.is_partner, p.partner_discount_rate,
        p.partner_discount_terms, p.facilities, p.photos, p.status, p.created_at, p.updated_at,
        ST_AsGeoJSON(p.coordinates)::json AS geojson_geom,
        MIN(ST_Distance(p.coordinates, rs.geom)) AS distance_meters
      FROM places p
      JOIN route_segments rs
        ON ST_DWithin(p.coordinates, rs.geom, $1)
       ${routeJoinCond}
      WHERE p.status = 'ACTIVE'
    `;

    if (category) {
      queryText += ` AND p.category = $${paramIndex++}`;
      queryParams.push(category);
    }

    if (countryCode && countryCode.trim().length === 2) {
      queryText += ` AND p.country_code = $${paramIndex++}`;
      queryParams.push(countryCode.trim().toUpperCase());
    }

    if (search && search.trim().length > 0) {
      queryText += ` AND (p.name ILIKE $${paramIndex} OR p.city ILIKE $${paramIndex} OR p.address ILIKE $${paramIndex})`;
      queryParams.push(`%${search.trim()}%`);
      paramIndex++;
    }

    if (facilitiesFilter && Object.keys(facilitiesFilter).length > 0) {
      queryText += ` AND p.facilities @> $${paramIndex++}::jsonb`;
      queryParams.push(JSON.stringify(facilitiesFilter));
    }

    queryText += ` GROUP BY p.id ORDER BY distance_meters ASC LIMIT $${paramIndex++};`;
    queryParams.push(limit);

    const result = await query<RawPlaceRow>(queryText, queryParams);
    const features = result.rows.map(mapRowToGeoJsonFeature);

    return {
      type: 'FeatureCollection',
      total: features.length,
      features,
    };
  }

  /**
   * Proximity search: Find places around a GPS point (lat, lon) (FR-02c).
   */
  async findNearby(params: {
    latitude: number;
    longitude: number;
    radiusMeters: number;
    category?: PlaceCategory;
    facilitiesFilter?: Partial<CulturalFacilities>;
    limit?: number;
  }): Promise<GeoJsonFeatureCollection<GeoJsonPoint, PlaceProperties>> {
    const { latitude, longitude, radiusMeters, category, facilitiesFilter, limit = 50 } = params;

    let queryText = `
      SELECT 
        p.id, p.partner_user_id, p.slug, p.name, p.category, p.country_code, p.city, p.address,
        p.phone, p.whatsapp, p.website, p.is_partner, p.partner_discount_rate,
        p.partner_discount_terms, p.facilities, p.photos, p.status, p.created_at, p.updated_at,
        ST_AsGeoJSON(p.coordinates)::json AS geojson_geom,
        ST_Distance(p.coordinates, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) AS distance_meters
      FROM places p
      WHERE p.status = 'ACTIVE'
        AND ST_DWithin(p.coordinates, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $3)
    `;

    const queryParams: any[] = [longitude, latitude, radiusMeters];
    let paramIndex = 4;

    if (category) {
      queryText += ` AND p.category = $${paramIndex++}`;
      queryParams.push(category);
    }

    if (facilitiesFilter && Object.keys(facilitiesFilter).length > 0) {
      queryText += ` AND p.facilities @> $${paramIndex++}::jsonb`;
      queryParams.push(JSON.stringify(facilitiesFilter));
    }

    queryText += ` ORDER BY distance_meters ASC LIMIT $${paramIndex++};`;
    queryParams.push(limit);

    const result = await query<RawPlaceRow>(queryText, queryParams);
    const features = result.rows.map(mapRowToGeoJsonFeature);

    return {
      type: 'FeatureCollection',
      total: features.length,
      features,
    };
  }

  /**
   * Emergency / Roadside assistance points.
   */
  async findEmergency(params: {
    latitude: number;
    longitude: number;
    radiusMeters?: number;
    limit?: number;
  }): Promise<GeoJsonFeatureCollection<GeoJsonPoint, PlaceProperties>> {
    const { latitude, longitude, radiusMeters = 150000, limit = 10 } = params;

    const queryText = `
      SELECT 
        p.id, p.partner_user_id, p.slug, p.name, p.category, p.country_code, p.city, p.address,
        p.phone, p.whatsapp, p.website, p.is_partner, p.partner_discount_rate,
        p.partner_discount_terms, p.facilities, p.photos, p.status, p.created_at, p.updated_at,
        ST_AsGeoJSON(p.coordinates)::json AS geojson_geom,
        ST_Distance(p.coordinates, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) AS distance_meters
      FROM places p
      WHERE p.status = 'ACTIVE'
        AND p.category IN ('ROADSIDE_ASSISTANCE', 'TIRE_REPAIR', 'VEHICLE_MECHANIC')
        AND ST_DWithin(p.coordinates, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $3)
      ORDER BY distance_meters ASC
      LIMIT $4;
    `;

    const result = await query<RawPlaceRow>(queryText, [longitude, latitude, radiusMeters, limit]);
    const features = result.rows.map(mapRowToGeoJsonFeature);

    return {
      type: 'FeatureCollection',
      total: features.length,
      features,
    };
  }

  /**
   * Find place by native UUID (B-Tree Primary Key scan) or unique slug (B-Tree Unique Index scan).
   * Zero ::text cast — strictly conforms to KONTROL_LISTESI Rule #2.
   */
  async findById(idOrSlug: string): Promise<GeoJsonFeature<GeoJsonPoint, PlaceProperties> | null> {
    const isUuid = UUID_REGEX.test(idOrSlug);
    const whereClause = isUuid ? 'p.id = $1::uuid' : 'p.slug = $1';

    const queryText = `
      SELECT 
        p.id, p.partner_user_id, p.slug, p.name, p.category, p.country_code, p.city, p.address,
        p.phone, p.whatsapp, p.website, p.is_partner, p.partner_discount_rate,
        p.partner_discount_terms, p.facilities, p.photos, p.status, p.created_at, p.updated_at,
        ST_AsGeoJSON(p.coordinates)::json AS geojson_geom
      FROM places p
      WHERE ${whereClause}
      LIMIT 1;
    `;
    const result = await query<RawPlaceRow>(queryText, [idOrSlug]);
    if (result.rows.length === 0) return null;
    return mapRowToGeoJsonFeature(result.rows[0]);
  }

  /**
   * Field Agent Onboarding: Register new place from on-site device GPS (FR-27, FR-28).
   */
  async createOnboardedPlace(data: {
    name: string;
    slug: string;
    category: PlaceCategory;
    countryCode: string;
    city?: string;
    address?: string;
    latitude: number;
    longitude: number;
    phone?: string;
    whatsapp?: string;
    website?: string;
    isPartner?: boolean;
    partnerDiscountRate?: number;
    partnerDiscountTerms?: string;
    facilities?: Partial<CulturalFacilities>;
    photos?: string[];
    partnerUserId?: string;
    status?: 'PENDING_VERIFICATION' | 'ACTIVE';
  }): Promise<GeoJsonFeature<GeoJsonPoint, PlaceProperties>> {
    const queryText = `
      INSERT INTO places (
        name, slug, category, country_code, city, address,
        coordinates, phone, whatsapp, website, is_partner,
        partner_discount_rate, partner_discount_terms, facilities, photos,
        partner_user_id, status
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        ST_SetSRID(ST_MakePoint($7, $8), 4326)::geography,
        $9, $10, $11, $12,
        $13, $14, $15, $16,
        $17, $18
      )
      RETURNING 
        id, partner_user_id, slug, name, category, country_code, city, address,
        phone, whatsapp, website, is_partner, partner_discount_rate,
        partner_discount_terms, facilities, photos, status, created_at, updated_at,
        ST_AsGeoJSON(coordinates)::json AS geojson_geom;
    `;

    const result = await query<RawPlaceRow>(queryText, [
      data.name,
      data.slug,
      data.category,
      data.countryCode.toUpperCase(),
      data.city || null,
      data.address || null,
      data.longitude,
      data.latitude,
      data.phone || null,
      data.whatsapp || null,
      data.website || null,
      data.isPartner || false,
      data.partnerDiscountRate || 0,
      data.partnerDiscountTerms || null,
      JSON.stringify(data.facilities || {}),
      data.photos || [],
      data.partnerUserId || null,
      data.status || 'PENDING_VERIFICATION',
    ]);

    return mapRowToGeoJsonFeature(result.rows[0]);
  }

  /**
   * Admin verification / moderation of places (FR-28) using native UUID index.
   */
  async updatePlaceStatus(id: string, status: 'ACTIVE' | 'REJECTED'): Promise<boolean> {
    if (!UUID_REGEX.test(id)) return false;
    const queryText = `
      UPDATE places
      SET status = $1, updated_at = NOW()
      WHERE id = $2::uuid;
    `;
    const result = await query(queryText, [status, id]);
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * List places pending admin verification.
   */
  async getPendingPlaces(): Promise<GeoJsonFeature<GeoJsonPoint, PlaceProperties>[]> {
    const queryText = `
      SELECT 
        p.id, p.partner_user_id, p.slug, p.name, p.category, p.country_code, p.city, p.address,
        p.phone, p.whatsapp, p.website, p.is_partner, p.partner_discount_rate,
        p.partner_discount_terms, p.facilities, p.photos, p.status, p.created_at, p.updated_at,
        ST_AsGeoJSON(p.coordinates)::json AS geojson_geom
      FROM places p
      WHERE p.status = 'PENDING_VERIFICATION'
      ORDER BY p.created_at DESC;
    `;
    const result = await query<RawPlaceRow>(queryText);
    return result.rows.map(mapRowToGeoJsonFeature);
  }
}
