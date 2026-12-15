import { Request, Response } from 'express';
import { pool } from '../config/db';
import { redis } from '../config/redis';

const ROUTE_CACHE_KEY = 'routes:active:payload:v1';
let memoryRouteCache: { data: any; expiresAt: number } | null = null;

export async function getActiveRoute(_req: Request, res: Response): Promise<void> {
  try {
    if (memoryRouteCache && memoryRouteCache.expiresAt > Date.now()) {
      res.json(memoryRouteCache.data);
      return;
    }

    try {
      const cached = await redis.get(ROUTE_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        memoryRouteCache = { data: parsed, expiresAt: Date.now() + 60_000 };
        res.json(parsed);
        return;
      }
    } catch {
      // fallback to DB
    }

    const queryText = `
      SELECT 
        id, 
        name, 
        origin_city, 
        destination_city, 
        distance_km, 
        duration_typical_hours, 
        is_scenic_alternative,
        ST_AsGeoJSON(geom)::json as geojson
      FROM routes 
      WHERE is_active = true 
      ORDER BY created_at ASC 
      LIMIT 1;
    `;
    const result = await pool.query(queryText);
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'No active transit route found' });
      return;
    }
    const row = result.rows[0];
    const payload = {
      id: row.id,
      name: row.name,
      origin: row.origin_city,
      destination: row.destination_city,
      distanceKm: row.distance_km,
      durationHours: row.duration_typical_hours,
      isScenic: row.is_scenic_alternative,
      geometry: row.geojson,
    };

    memoryRouteCache = { data: payload, expiresAt: Date.now() + 60_000 };
    try {
      await redis.setex(ROUTE_CACHE_KEY, 600, JSON.stringify(payload));
      await redis.setex('routes:active:id', 600, String(row.id));
    } catch {
      // ignore redis write error
    }

    res.json(payload);
  } catch (err: any) {
    console.error('Error fetching active route:', err);
    res.status(500).json({ error: 'Failed to fetch active route' });
  }
}
