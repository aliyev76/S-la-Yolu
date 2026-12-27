import { Request, Response } from 'express';
import { PlacesService } from '../services/places.service';
import { PlaceCategory, CulturalFacilities } from '../types/models';
import { z } from 'zod';

const placesService = new PlacesService();

const categoryEnum = z.enum([
  'REST_AREA',
  'FUEL_STATION',
  'HALAL_RESTAURANT',
  'MOSQUE',
  'HOTEL_MOTEL',
  'TIRE_REPAIR',
  'VEHICLE_MECHANIC',
  'ROADSIDE_ASSISTANCE',
  'BORDER_GATE',
  'EV_CHARGING',
]);

const alongRouteSchema = z.object({
  routeId: z.string().uuid().optional(),
  bufferMeters: z.number().int().min(500).max(50000).optional(),
  category: categoryEnum.optional(),
  countryCode: z.string().trim().length(2).optional(),
  search: z.string().trim().max(120).optional(),
  facilitiesFilter: z.record(z.string(), z.boolean()).optional(),
});

export async function getPlacesAlongRoute(req: Request, res: Response): Promise<void> {
  try {
    const parsed = alongRouteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Geçersiz filtre parametreleri.', details: parsed.error.issues });
      return;
    }

    const { routeId, bufferMeters, category, countryCode, search, facilitiesFilter } = parsed.data;
    const featureCollection = await placesService.getPlacesAlongRoute({
      routeId,
      bufferMeters,
      category: category as PlaceCategory | undefined,
      countryCode,
      search,
      facilitiesFilter: facilitiesFilter as Partial<CulturalFacilities>,
    });

    res.json(featureCollection);
  } catch {
    res.status(500).json({ error: 'Koridor üzerindeki tesisler sorgulanırken bir hata oluştu.' });
  }
}

const nearbySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  radiusMeters: z.coerce.number().int().min(500).max(100000).optional(),
  category: categoryEnum.optional(),
  is_halal_certified: z.enum(['true', 'false']).optional(),
  has_prayer_room: z.enum(['true', 'false']).optional(),
  speaks_turkish: z.enum(['true', 'false']).optional(),
});

export async function getNearbyPlaces(req: Request, res: Response): Promise<void> {
  try {
    const parsed = nearbySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Geçersiz konum parametreleri.', details: parsed.error.issues });
      return;
    }

    const { lat, lon, radiusMeters, category, is_halal_certified, has_prayer_room, speaks_turkish } = parsed.data;

    const facilitiesFilter: Partial<CulturalFacilities> = {};
    if (is_halal_certified === 'true') facilitiesFilter.is_halal_certified = true;
    if (has_prayer_room === 'true') facilitiesFilter.has_prayer_room = true;
    if (speaks_turkish === 'true') facilitiesFilter.speaks_turkish = true;

    const featureCollection = await placesService.getNearbyPlaces({
      latitude: lat,
      longitude: lon,
      radiusMeters,
      category: category as PlaceCategory | undefined,
      facilitiesFilter: Object.keys(facilitiesFilter).length > 0 ? facilitiesFilter : undefined,
    });

    res.json(featureCollection);
  } catch {
    res.status(500).json({ error: 'Yakındaki tesisler alınamadı.' });
  }
}

export async function getPlaceById(req: Request, res: Response): Promise<void> {
  try {
    const place = await placesService.getPlaceById(req.params.id);
    if (!place) {
      res.status(404).json({ error: 'Aranan tesis bulunamadı.' });
      return;
    }
    res.json(place);
  } catch {
    res.status(500).json({ error: 'Tesis detayı alınamadı.' });
  }
}
