import { Request, Response } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { pool } from '../config/db';
import { redis } from '../config/redis';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';

const ALERTS_CACHE_KEY = 'road_alerts:active:v1';
const NO_HTML_REGEX = /^[^<>]*$/;
const CORRIDOR_FENCE_METERS = 25000;
const DEDUP_RADIUS_METERS = 1000;
const DEDUP_WINDOW_MINUTES = 30;

const createAlertSchema = z.object({
  alertType: z.enum(['POLICE', 'ROADWORK', 'ROAD_CLOSURE', 'ACCIDENT']),
  title: z
    .string()
    .trim()
    .min(3, 'Başlık en az 3 karakter olmalıdır.')
    .max(160)
    .regex(NO_HTML_REGEX, 'Geçersiz HTML/script karakterleri kullanılamaz.'),
  description: z
    .string()
    .trim()
    .max(500)
    .regex(NO_HTML_REGEX, 'Geçersiz HTML/script karakterleri kullanılamaz.')
    .optional(),
  countryCode: z.string().trim().length(2),
  highwayName: z
    .string()
    .trim()
    .max(60)
    .regex(NO_HTML_REGEX)
    .optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  reporterName: z
    .string()
    .trim()
    .max(80)
    .regex(NO_HTML_REGEX)
    .optional(),
});

export async function getActiveRoadAlerts(_req: Request, res: Response): Promise<void> {
  try {
    try {
      const cached = await redis.get(ALERTS_CACHE_KEY);
      if (cached) {
        res.json(JSON.parse(cached));
        return;
      }
    } catch {
      // ignore redis read error
    }

    const result = await pool.query(`
      SELECT
        id,
        alert_type,
        title,
        description,
        country_code,
        highway_name,
        ST_Y(coordinates::geometry) AS lat,
        ST_X(coordinates::geometry) AS lon,
        reporter_name,
        confirmations,
        expires_at,
        created_at
      FROM road_alerts
      WHERE expires_at > NOW()
      ORDER BY created_at DESC
      LIMIT 50;
    `);

    const alerts = result.rows.map((r) => ({
      id: r.id,
      alertType: r.alert_type,
      title: r.title,
      description: r.description || '',
      countryCode: r.country_code,
      highwayName: r.highway_name || '',
      coordinates: { lat: Number(r.lat), lon: Number(r.lon) },
      reporterName: r.reporter_name || 'Sıla Yolu Sürücüsü',
      confirmations: Number(r.confirmations || 1),
      expiresAt: r.expires_at,
      createdAt: r.created_at,
    }));

    const payload = { total: alerts.length, alerts };
    try {
      await redis.setex(ALERTS_CACHE_KEY, 30, JSON.stringify(payload));
    } catch {
      // ignore
    }

    res.json(payload);
  } catch (err) {
    console.error('Error fetching road alerts:', err);
    res.status(500).json({ error: 'Canlı yol bildirimleri alınamadı.' });
  }
}

export async function createRoadAlert(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const parsed = createAlertSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Geçersiz yol bildirimi verisi.',
        details: parsed.error.issues,
      });
      return;
    }

    const d = parsed.data;
    const reporter = d.reporterName || (req.user?.email ? req.user.email.split('@')[0] : 'Sıla Yolu Sürücüsü');

    // 1. Corridor spatial fence: reject points >25 km away from all active Sıla Yolu corridors
    const fenceRes = await pool.query(
      `
      SELECT MIN(ST_Distance(geom, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography)) AS min_dist_m
      FROM route_segments;
      `,
      [d.longitude, d.latitude]
    );
    const minCorridorDist = Number(fenceRes.rows[0]?.min_dist_m ?? Infinity);
    if (!Number.isFinite(minCorridorDist) || minCorridorDist > CORRIDOR_FENCE_METERS) {
      const kmAway = (minCorridorDist / 1000).toFixed(1).replace('.', ',');
      res.status(400).json({
        error: 'OUT_OF_CORRIDOR',
        message: `Bildirim konumu Sıla Yolu otoyol koridorlarından ${kmAway} km uzakta. Yalnızca güzergâha en fazla 25 km mesafedeki yol bildirimleri kabul edilir.`,
        distanceMeters: Math.round(minCorridorDist),
      });
      return;
    }

    // 2. Spatial-temporal deduplication: reject duplicate same-type alert within 1,000 m & 30 min
    const dupRes = await pool.query(
      `
      SELECT id, title, confirmations
      FROM road_alerts
      WHERE alert_type = $1
        AND expires_at > NOW()
        AND created_at > NOW() - ($4::int * INTERVAL '1 minute')
        AND ST_DWithin(coordinates, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, $5)
      ORDER BY created_at DESC
      LIMIT 1;
      `,
      [d.alertType, d.longitude, d.latitude, DEDUP_WINDOW_MINUTES, DEDUP_RADIUS_METERS]
    );
    if (dupRes.rows.length > 0) {
      res.status(409).json({
        error: 'DUPLICATE_ALERT',
        message: 'Bu noktada aynı türde aktif bir yol bildirimi zaten mevcut. Yeni kayıt yerine mevcut bildirimi "+1 Hâlâ Orada" ile doğrulayabilirsiniz.',
        existingAlertId: dupRes.rows[0].id,
      });
      return;
    }

    const result = await pool.query(
      `
      INSERT INTO road_alerts (
        alert_type, title, description, country_code, highway_name,
        coordinates, reported_by, reporter_name, confirmations, expires_at
      )
      VALUES (
        $1, $2, $3, $4, $5,
        ST_SetSRID(ST_MakePoint($6, $7), 4326)::geography,
        $8, $9, 1, NOW() + INTERVAL '6 hours'
      )
      RETURNING
        id, alert_type, title, description, country_code, highway_name,
        ST_Y(coordinates::geometry) AS lat, ST_X(coordinates::geometry) AS lon,
        reporter_name, confirmations, expires_at, created_at;
      `,
      [
        d.alertType,
        d.title,
        d.description || '',
        d.countryCode.toUpperCase(),
        d.highwayName || '',
        d.longitude,
        d.latitude,
        req.user?.userId || null,
        reporter,
      ]
    );

    try {
      await redis.del(ALERTS_CACHE_KEY);
    } catch {
      // ignore
    }

    const r = result.rows[0];
    res.status(201).json({
      success: true,
      message: 'Yol bildiriminiz haritaya eklendi. Diğer sürücüler anında görebilecek!',
      alert: {
        id: r.id,
        alertType: r.alert_type,
        title: r.title,
        description: r.description || '',
        countryCode: r.country_code,
        highwayName: r.highway_name || '',
        coordinates: { lat: Number(r.lat), lon: Number(r.lon) },
        reporterName: r.reporter_name,
        confirmations: Number(r.confirmations),
        expiresAt: r.expires_at,
        createdAt: r.created_at,
      },
    });
  } catch (err) {
    console.error('Error creating road alert:', err);
    res.status(500).json({ error: 'Yol bildirimi kaydedilemedi.' });
  }
}

export async function confirmRoadAlert(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const id = req.params.id;
    // Idempotent Sybil guard: one confirmation per user or per hashed (IP + User-Agent) per alert TTL
    const rawActor = req.user?.userId
      ? `uid:${req.user.userId}`
      : `anon:${req.ip || 'unknown'}|${req.headers['user-agent'] || ''}`;
    const actorHash = crypto.createHash('sha256').update(rawActor).digest('hex').slice(0, 24);
    const lockKey = `alert:confirmed:${id}:${actorHash}`;

    try {
      const acquired = await redis.set(lockKey, '1', 'EX', 21600, 'NX');
      if (!acquired) {
        res.status(409).json({
          error: 'ALREADY_CONFIRMED',
          message: 'Bu yol bildirimini zaten doğruladınız.',
        });
        return;
      }
    } catch {
      // fallback if redis momentarily unavailable
    }

    const result = await pool.query(
      `
      UPDATE road_alerts
      SET confirmations = confirmations + 1,
          expires_at = GREATEST(expires_at, NOW() + INTERVAL '3 hours')
      WHERE id = $1::uuid AND expires_at > NOW()
      RETURNING id, confirmations, expires_at;
      `,
      [id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Yol bildirimi bulunamadı veya süresi doldu.' });
      return;
    }

    try {
      await redis.del(ALERTS_CACHE_KEY);
    } catch {
      // ignore
    }

    res.json({
      success: true,
      id: result.rows[0].id,
      confirmations: Number(result.rows[0].confirmations),
      expiresAt: result.rows[0].expires_at,
    });
  } catch {
    res.status(400).json({ error: 'Geçersiz bildirim kimliği.' });
  }
}
