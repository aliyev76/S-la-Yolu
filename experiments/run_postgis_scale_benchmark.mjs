#!/usr/bin/env node
/**
 * Reproducible PostGIS Scalability & Spatial Index Benchmark Suite
 * Evaluates Pilot (17 POIs), 1,000, 10,000, and 50,000 synthetic POIs across:
 *   - Single full LineString (routes.geom) vs Geometrically Segmented (route_segments)
 *   - Unindexed vs Dual-Indexed (GiST on GEOGRAPHY SRID 4326 + GIN on JSONB + B-Tree status)
 *   - Multi-corridor (Route 1, 2, 3) & Buffer radius (2, 5, 10, 20 km)
 *   - Segment-junction deduplication audit (raw JOIN vs GROUP BY p.id)
 * Runs entirely in an isolated schema `bench_eval` and cleans up on exit.
 */

import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire('/Users/aliyev/Documents/Startuplar/03_SilaYolu/backend/package.json');
const { Pool } = require('pg');
require('dotenv').config({ path: '/Users/aliyev/Documents/Startuplar/03_SilaYolu/backend/.env' });

const OUT_PATH = '/Users/aliyev/Documents/Startuplar/03_SilaYolu/experiments/results/postgis_scale_results.json';
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const ROUTE_IDS = {
  classic: 'a1b2c3d4-e5f6-4a5b-8c7d-9e0f1a2b3c4d',
  croatia: 'b2c3d4e5-f6a7-4b6c-9d8e-0f1a2b3c4d5e',
  greece: 'c3d4e5f6-a7b8-4c7d-ae9f-1a2b3c4d5e6f',
};

function stats(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const pct = (p) => s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
  const mean = s.reduce((a, b) => a + b, 0) / s.length;
  return {
    n: s.length,
    min_ms: Number(s[0].toFixed(3)),
    p50_ms: Number(pct(50).toFixed(3)),
    p95_ms: Number(pct(95).toFixed(3)),
    p99_ms: Number(pct(99).toFixed(3)),
    max_ms: Number(s[s.length - 1].toFixed(3)),
    mean_ms: Number(mean.toFixed(3)),
  };
}

async function timeQuery(client, sql, params, warmup = 5, reps = 30) {
  let rowCount = 0;
  for (let i = 0; i < warmup; i++) {
    const r = await client.query(sql, params);
    rowCount = r.rows.length;
  }
  const durations = [];
  for (let i = 0; i < reps; i++) {
    const t0 = process.hrtime.bigint();
    const r = await client.query(sql, params);
    const t1 = process.hrtime.bigint();
    durations.push(Number(t1 - t0) / 1e6);
    rowCount = r.rows.length;
  }
  const exp = await client.query(`EXPLAIN (ANALYZE, BUFFERS) ${sql}`, params);
  const planLines = exp.rows.map((r) => r['QUERY PLAN']);
  return {
    rows: rowCount,
    latency: stats(durations),
    explain: planLines,
  };
}

async function seedScale(client, totalRows) {
  await client.query(`DROP TABLE IF EXISTS bench_eval.places CASCADE;`);
  await client.query(`
    CREATE TABLE bench_eval.places (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(160) NOT NULL,
      category VARCHAR(40) NOT NULL,
      country_code CHAR(2) NOT NULL,
      coordinates GEOGRAPHY(POINT, 4326) NOT NULL,
      facilities JSONB NOT NULL DEFAULT '{}'::jsonb,
      status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE'
    );
  `);

  // Deterministic seeding inside PostgreSQL using setseed(0.4012026)
  // 30% placed within ~0.22 deg (~0-25 km) of the 3 corridors, 70% pan-European background noise
  await client.query(`SELECT setseed(0.4012026);`);
  const nearCount = Math.floor(totalRows * 0.30);
  const noiseCount = totalRows - nearCount;

  // Near-corridor synthetic POIs sampled along all 3 route LineStrings
  await client.query(
    `
    WITH all_routes AS (
      SELECT id, geom::geometry AS g, row_number() OVER (ORDER BY id) AS rn
      FROM public.routes
    ),
    pts AS (
      SELECT
        gs AS i,
        ST_LineInterpolatePoint(r.g, random()) AS base_pt
      FROM generate_series(1, $1) gs
      JOIN all_routes r ON r.rn = ((gs - 1) % 3) + 1
    )
    INSERT INTO bench_eval.places (name, category, country_code, coordinates, facilities, status)
    SELECT
      'Synth Corridor POI #' || i,
      (ARRAY['HALAL_RESTAURANT','REST_AREA','EV_CHARGING','FUEL_STATION','MOSQUE','ROADSIDE_ASSISTANCE'])[1 + (i % 6)],
      (ARRAY['DE','AT','HU','HR','RS','MK','GR','BG','TR'])[1 + (i % 9)],
      ST_SetSRID(
        ST_MakePoint(
          ST_X(base_pt) + (random() - 0.5) * 0.42,
          ST_Y(base_pt) + (random() - 0.5) * 0.34
        ),
        4326
      )::geography,
      jsonb_build_object(
        'is_halal_certified', (i % 4 = 0),
        'has_prayer_room', (i % 4 = 0 OR i % 5 = 0),
        'speaks_turkish', (i % 3 = 0),
        'has_secure_parking', (i % 2 = 0),
        'has_ev_charging', (i % 6 = 2)
      ),
      CASE WHEN i % 20 = 0 THEN 'PENDING_VERIFICATION' ELSE 'ACTIVE' END
    FROM pts;
    `,
    [nearCount]
  );

  // Pan-European background noise POIs (lon 8..30, lat 38..52)
  await client.query(
    `
    INSERT INTO bench_eval.places (name, category, country_code, coordinates, facilities, status)
    SELECT
      'Synth Europe Noise #' || gs,
      (ARRAY['HALAL_RESTAURANT','REST_AREA','EV_CHARGING','FUEL_STATION','MOSQUE','ROADSIDE_ASSISTANCE'])[1 + (gs % 6)],
      (ARRAY['DE','AT','HU','HR','RS','MK','GR','BG','TR'])[1 + (gs % 9)],
      ST_SetSRID(
        ST_MakePoint(8.0 + random() * 22.0, 38.0 + random() * 14.0),
        4326
      )::geography,
      jsonb_build_object(
        'is_halal_certified', (gs % 5 = 0),
        'has_prayer_room', (gs % 5 = 0),
        'speaks_turkish', (gs % 6 = 0),
        'has_secure_parking', (gs % 2 = 0)
      ),
      'ACTIVE'
    FROM generate_series(1, $1) gs;
    `,
    [noiseCount]
  );

  await client.query(`ANALYZE bench_eval.places;`);
}

async function createIndexes(client) {
  await client.query(`CREATE INDEX idx_bench_places_coords_gist ON bench_eval.places USING GIST (coordinates);`);
  await client.query(`CREATE INDEX idx_bench_places_fac_gin ON bench_eval.places USING GIN (facilities);`);
  await client.query(`CREATE INDEX idx_bench_places_status ON bench_eval.places (status);`);
  await client.query(`ANALYZE bench_eval.places;`);
}

async function main() {
  const client = await pool.connect();
  const results = {
    generated_at: new Date().toISOString(),
    methodology: {
      warmup_runs: 5,
      measured_repetitions: 30,
      buffer_meters_default: 10000,
      cultural_filter: { is_halal_certified: true, has_prayer_room: true },
      prng_seed: 0.4012026,
      synthetic_mix: '30% near-corridor (all 3 routes, ±0.21° lon / ±0.17° lat) + 70% pan-European background (lon 8–30, lat 38–52)',
    },
    pilot_public_db: {},
    scales: {},
    multi_corridor_50k: {},
    buffer_sensitivity_50k: {},
    junction_deduplication_50k: {},
  };

  try {
    await client.query(`DROP SCHEMA IF EXISTS bench_eval CASCADE; CREATE SCHEMA bench_eval;`);

    const culturalJson = JSON.stringify({ is_halal_certified: true, has_prayer_room: true });

    // 0. Live pilot dataset baseline (17 active POIs)
    console.log('Running pilot baseline...');
    const pilotSqlSeg = `
      SELECT p.id, MIN(ST_Distance(p.coordinates, rs.geom)) AS dist
      FROM public.places p
      JOIN public.route_segments rs ON ST_DWithin(p.coordinates, rs.geom, $1) AND rs.route_id = $2::uuid
      WHERE p.status = 'ACTIVE' AND p.facilities @> $3::jsonb
      GROUP BY p.id ORDER BY dist ASC LIMIT 100
    `;
    const pilotSqlSingle = `
      SELECT p.id, ST_Distance(p.coordinates, r.geom) AS dist
      FROM public.places p
      JOIN public.routes r ON ST_DWithin(p.coordinates, r.geom, $1) AND r.id = $2::uuid
      WHERE p.status = 'ACTIVE' AND p.facilities @> $3::jsonb
      ORDER BY dist ASC LIMIT 100
    `;
    results.pilot_public_db.segmented_indexed = await timeQuery(client, pilotSqlSeg, [10000, ROUTE_IDS.classic, culturalJson]);
    results.pilot_public_db.single_linestring_indexed = await timeQuery(client, pilotSqlSingle, [10000, ROUTE_IDS.classic, culturalJson]);

    // 1. Scale benchmarks: 1,000, 10,000, 50,000 POIs
    const sqlSingle = `
      SELECT p.id, ST_Distance(p.coordinates, r.geom) AS dist
      FROM bench_eval.places p
      JOIN public.routes r ON ST_DWithin(p.coordinates, r.geom, $1) AND r.id = $2::uuid
      WHERE p.status = 'ACTIVE' AND p.facilities @> $3::jsonb
      ORDER BY dist ASC LIMIT 100
    `;
    const sqlSeg = `
      SELECT p.id, MIN(ST_Distance(p.coordinates, rs.geom)) AS dist
      FROM bench_eval.places p
      JOIN public.route_segments rs ON ST_DWithin(p.coordinates, rs.geom, $1) AND rs.route_id = $2::uuid
      WHERE p.status = 'ACTIVE' AND p.facilities @> $3::jsonb
      GROUP BY p.id ORDER BY dist ASC LIMIT 100
    `;
    // Unfiltered corridor scan (pure spatial selectivity test without JSONB filter)
    const sqlSingleSpatialOnly = `
      SELECT p.id, ST_Distance(p.coordinates, r.geom) AS dist
      FROM bench_eval.places p
      JOIN public.routes r ON ST_DWithin(p.coordinates, r.geom, $1) AND r.id = $2::uuid
      WHERE p.status = 'ACTIVE'
      ORDER BY dist ASC LIMIT 100
    `;
    const sqlSegSpatialOnly = `
      SELECT p.id, MIN(ST_Distance(p.coordinates, rs.geom)) AS dist
      FROM bench_eval.places p
      JOIN public.route_segments rs ON ST_DWithin(p.coordinates, rs.geom, $1) AND rs.route_id = $2::uuid
      WHERE p.status = 'ACTIVE'
      GROUP BY p.id ORDER BY dist ASC LIMIT 100
    `;

    for (const scale of [1000, 10000, 50000]) {
      console.log(`Seeding ${scale} synthetic POIs...`);
      await seedScale(client, scale);
      const scaleKey = String(scale);
      results.scales[scaleKey] = {};

      // Unindexed runs (use 15 reps at 50k unindexed to keep runtime brisk while accurate)
      const unidxReps = scale === 50000 ? 15 : 30;
      console.log(`  [${scale}] Unindexed Single LineString & Segmented...`);
      results.scales[scaleKey].unindexed_single_cultural = await timeQuery(
        client, sqlSingle, [10000, ROUTE_IDS.classic, culturalJson], 2, unidxReps
      );
      results.scales[scaleKey].unindexed_segmented_cultural = await timeQuery(
        client, sqlSeg, [10000, ROUTE_IDS.classic, culturalJson], 2, unidxReps
      );
      results.scales[scaleKey].unindexed_single_spatial_only = await timeQuery(
        client, sqlSingleSpatialOnly, [10000, ROUTE_IDS.classic], 2, unidxReps
      );
      results.scales[scaleKey].unindexed_segmented_spatial_only = await timeQuery(
        client, sqlSegSpatialOnly, [10000, ROUTE_IDS.classic], 2, unidxReps
      );

      // Build GiST + GIN + B-Tree indexes
      console.log(`  [${scale}] Creating GiST + GIN + B-Tree indexes...`);
      const tIdx0 = process.hrtime.bigint();
      await createIndexes(client);
      const idxBuildMs = Number(process.hrtime.bigint() - tIdx0) / 1e6;
      results.scales[scaleKey].index_build_ms = Number(idxBuildMs.toFixed(1));

      console.log(`  [${scale}] Dual-Indexed Single LineString & Segmented...`);
      results.scales[scaleKey].indexed_single_cultural = await timeQuery(
        client, sqlSingle, [10000, ROUTE_IDS.classic, culturalJson], 5, 30
      );
      results.scales[scaleKey].indexed_segmented_cultural = await timeQuery(
        client, sqlSeg, [10000, ROUTE_IDS.classic, culturalJson], 5, 30
      );
      results.scales[scaleKey].indexed_single_spatial_only = await timeQuery(
        client, sqlSingleSpatialOnly, [10000, ROUTE_IDS.classic], 5, 30
      );
      results.scales[scaleKey].indexed_segmented_spatial_only = await timeQuery(
        client, sqlSegSpatialOnly, [10000, ROUTE_IDS.classic], 5, 30
      );

      // Extra experiments at 50,000 POIs
      if (scale === 50000) {
        console.log('  [50000] Running multi-corridor comparison...');
        for (const [label, rid] of Object.entries(ROUTE_IDS)) {
          results.multi_corridor_50k[label] = await timeQuery(
            client, sqlSeg, [10000, rid, culturalJson], 5, 30
          );
        }
        // All 3 corridors combined (13 segments)
        const sqlAllSeg = `
          SELECT p.id, MIN(ST_Distance(p.coordinates, rs.geom)) AS dist
          FROM bench_eval.places p
          JOIN public.route_segments rs ON ST_DWithin(p.coordinates, rs.geom, $1)
          WHERE p.status = 'ACTIVE' AND p.facilities @> $2::jsonb
          GROUP BY p.id ORDER BY dist ASC LIMIT 100
        `;
        results.multi_corridor_50k.all_3_corridors_13_segments = await timeQuery(
          client, sqlAllSeg, [10000, culturalJson], 5, 30
        );

        console.log('  [50000] Running buffer radius sensitivity (2, 5, 10, 20 km)...');
        for (const buf of [2000, 5000, 10000, 20000]) {
          results.buffer_sensitivity_50k[`${buf / 1000}km`] = await timeQuery(
            client, sqlSeg, [buf, ROUTE_IDS.classic, culturalJson], 5, 30
          );
        }

        console.log('  [50000] Running segment-junction deduplication audit...');
        for (const [label, rid] of Object.entries(ROUTE_IDS)) {
          const dupAudit = await client.query(
            `
            SELECT
              count(*) AS raw_join_rows,
              count(DISTINCT p.id) AS unique_pois,
              count(*) - count(DISTINCT p.id) AS duplicate_junction_rows
            FROM bench_eval.places p
            JOIN public.route_segments rs
              ON ST_DWithin(p.coordinates, rs.geom, 10000)
             AND rs.route_id = $1::uuid
            WHERE p.status = 'ACTIVE';
            `,
            [rid]
          );
          results.junction_deduplication_50k[label] = dupAudit.rows[0];
        }
      }
    }

    fs.writeFileSync(OUT_PATH, JSON.stringify(results, null, 2));
    console.log('\n=== SUMMARY TABLE (p50 / p95 ms) ===');
    for (const scale of ['1000', '10000', '50000']) {
      const s = results.scales[scale];
      console.log(`SCALE=${scale} (index build ${s.index_build_ms} ms):`);
      console.log(`  Spatial-Only Unidx Single: ${s.unindexed_single_spatial_only.latency.p50_ms} / ${s.unindexed_single_spatial_only.latency.p95_ms} ms`);
      console.log(`  Spatial-Only Idx   Single: ${s.indexed_single_spatial_only.latency.p50_ms} / ${s.indexed_single_spatial_only.latency.p95_ms} ms`);
      console.log(`  Spatial-Only Idx   Segm  : ${s.indexed_segmented_spatial_only.latency.p50_ms} / ${s.indexed_segmented_spatial_only.latency.p95_ms} ms`);
      console.log(`  Cultural     Unidx Single: ${s.unindexed_single_cultural.latency.p50_ms} / ${s.unindexed_single_cultural.latency.p95_ms} ms`);
      console.log(`  Cultural     Idx   Single: ${s.indexed_single_cultural.latency.p50_ms} / ${s.indexed_single_cultural.latency.p95_ms} ms`);
      console.log(`  Cultural     Idx   Segm  : ${s.indexed_segmented_cultural.latency.p50_ms} / ${s.indexed_segmented_cultural.latency.p95_ms} ms`);
    }
    console.log('JUNCTION DEDUP (50k, 10km):', results.junction_deduplication_50k);
    console.log(`SAVED=${OUT_PATH}`);
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS bench_eval CASCADE;`);
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
