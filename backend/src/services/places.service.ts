import { PlacesRepository } from '../repositories/places.repository';
import { redis } from '../config/redis';
import { PlaceCategory, PlaceProperties, CulturalFacilities } from '../types/models';
import { GeoJsonFeatureCollection, GeoJsonPoint } from '../types/geojson';
import { query } from '../config/db';
import crypto from 'crypto';

let cachedDefaultRouteId: string | null = null;

export class PlacesService {
  private placesRepo: PlacesRepository;

  constructor() {
    this.placesRepo = new PlacesRepository();
  }

  private async resolveDefaultRouteId(): Promise<string | undefined> {
    if (cachedDefaultRouteId) return cachedDefaultRouteId;

    try {
      const fromRedis = await redis.get('routes:active:default_id');
      if (fromRedis) {
        cachedDefaultRouteId = fromRedis;
        return fromRedis;
      }
    } catch {
      // ignore redis read error
    }

    const activeRouteRes = await query<{ id: string }>(
      `SELECT id FROM routes WHERE is_active = TRUE ORDER BY created_at ASC LIMIT 1;`
    );
    if (activeRouteRes.rows.length > 0) {
      cachedDefaultRouteId = activeRouteRes.rows[0].id;
      try {
        await redis.setex('routes:active:default_id', 3600, cachedDefaultRouteId);
      } catch {
        // ignore
      }
      return cachedDefaultRouteId;
    }
    return undefined;
  }

  /**
   * Retrieves places along the route corridor with fast Redis + in-memory route ID caching.
   * Eliminates pre-cache SQL bottleneck under concurrent load (NFR-01 p99 < 50 ms).
   */
  async getPlacesAlongRoute(params: {
    routeId?: string;
    bufferMeters?: number;
    category?: PlaceCategory;
    countryCode?: string;
    search?: string;
    facilitiesFilter?: Partial<CulturalFacilities>;
  }): Promise<GeoJsonFeatureCollection<GeoJsonPoint, PlaceProperties>> {
    const routeId = params.routeId || (await this.resolveDefaultRouteId());
    const bufferMeters = Math.min(Math.max(params.bufferMeters || 5000, 500), 50000);
    const countryNorm = params.countryCode?.trim().toUpperCase() || 'all';
    const searchNorm = params.search?.trim().toLowerCase() || '';
    const searchHash = searchNorm
      ? crypto.createHash('md5').update(searchNorm).digest('hex')
      : 'all';
    const facilitiesHash = params.facilitiesFilter
      ? crypto.createHash('md5').update(JSON.stringify(params.facilitiesFilter)).digest('hex')
      : 'all';

    const cacheKey = `places:corridor:${routeId || 'default'}:${bufferMeters}:${params.category || 'all'}:${countryNorm}:${searchHash}:${facilitiesHash}`;

    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {
      // cache miss
    }

    const result = await this.placesRepo.findAlongRoute({
      routeId,
      bufferMeters,
      category: params.category,
      countryCode: countryNorm !== 'all' ? countryNorm : undefined,
      search: searchNorm || undefined,
      facilitiesFilter: params.facilitiesFilter,
    });

    try {
      await redis.setex(cacheKey, 300, JSON.stringify(result));
    } catch {
      // ignore
    }

    return result;
  }

  async getNearbyPlaces(params: {
    latitude: number;
    longitude: number;
    radiusMeters?: number;
    category?: PlaceCategory;
    facilitiesFilter?: Partial<CulturalFacilities>;
  }): Promise<GeoJsonFeatureCollection<GeoJsonPoint, PlaceProperties>> {
    const radiusMeters = Math.min(Math.max(params.radiusMeters || 10000, 500), 100000);

    return this.placesRepo.findNearby({
      latitude: params.latitude,
      longitude: params.longitude,
      radiusMeters,
      category: params.category,
      facilitiesFilter: params.facilitiesFilter,
    });
  }

  async getPlaceById(idOrSlug: string) {
    return this.placesRepo.findById(idOrSlug);
  }
}
