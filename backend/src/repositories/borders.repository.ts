import { query } from '../config/db';
import { BorderGate, BorderDirection } from '../types/models';

interface RawBorderGateRow {
  id: string;
  name: string;
  from_country: string;
  to_country: string;
  is_schengen_border: boolean;
  status_alert: 'NORMAL' | 'BUSY' | 'HEAVY_DELAY' | 'CLOSED';
  wait_time_minutes_outbound: number;
  wait_time_minutes_inbound: number;
  active_wait_time_minutes?: number;
  direction_status_alert?: 'NORMAL' | 'BUSY' | 'HEAVY_DELAY' | 'CLOSED';
  open_lanes: number;
  last_updated: Date;
  geojson_geom: { type: 'Point'; coordinates: [number, number] };
  distance_meters?: number;
}

export class BordersRepository {
  /**
   * Get all border gates, projecting active wait time & status for the requested travel direction (FR-21, FR-22).
   */
  async getGates(direction?: BorderDirection): Promise<BorderGate[]> {
    const waitExpr =
      direction === 'OUTBOUND_TURKEY'
        ? 'wait_time_minutes_outbound'
        : direction === 'INBOUND_EUROPE'
        ? 'wait_time_minutes_inbound'
        : 'GREATEST(wait_time_minutes_outbound, wait_time_minutes_inbound)';

    const orderClause = direction
      ? `${waitExpr} DESC, name ASC`
      : 'name ASC';

    const queryText = `
      SELECT 
        id, name, from_country, to_country, is_schengen_border,
        status_alert, wait_time_minutes_outbound, wait_time_minutes_inbound,
        ${waitExpr} AS active_wait_time_minutes,
        CASE
          WHEN status_alert = 'CLOSED' THEN 'CLOSED'
          WHEN ${waitExpr} >= 90 THEN 'HEAVY_DELAY'
          WHEN ${waitExpr} >= 45 THEN 'BUSY'
          ELSE 'NORMAL'
        END AS direction_status_alert,
        open_lanes, last_updated,
        ST_AsGeoJSON(coordinates)::json AS geojson_geom
      FROM border_gates
      ORDER BY ${orderClause};
    `;

    const result = await query<RawBorderGateRow>(queryText);
    return result.rows.map((row) => ({
      id: row.id,
      name: row.name,
      from_country: row.from_country,
      to_country: row.to_country,
      is_schengen_border: row.is_schengen_border,
      status_alert: row.direction_status_alert || row.status_alert,
      wait_time_minutes_outbound: row.wait_time_minutes_outbound,
      wait_time_minutes_inbound: row.wait_time_minutes_inbound,
      ...(direction
        ? {
            active_direction: direction,
            active_wait_time_minutes: Number(row.active_wait_time_minutes),
          }
        : {}),
      open_lanes: row.open_lanes,
      last_updated: row.last_updated.toISOString(),
      coordinates: {
        lat: row.geojson_geom.coordinates[1],
        lon: row.geojson_geom.coordinates[0],
      },
    })) as BorderGate[];
  }

  /**
   * Find border gate by ID with exact distance from given coordinates.
   */
  async getGateWithDistance(
    gateId: string,
    userLat: number,
    userLon: number
  ): Promise<{ gate: BorderGate; distanceMeters: number } | null> {
    const queryText = `
      SELECT 
        id, name, from_country, to_country, is_schengen_border,
        status_alert, wait_time_minutes_outbound, wait_time_minutes_inbound,
        open_lanes, last_updated,
        ST_AsGeoJSON(coordinates)::json AS geojson_geom,
        ST_Distance(coordinates, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography) AS distance_meters
      FROM border_gates
      WHERE id = $1
      LIMIT 1;
    `;

    const result = await query<RawBorderGateRow>(queryText, [gateId, userLon, userLat]);
    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      gate: {
        id: row.id,
        name: row.name,
        from_country: row.from_country,
        to_country: row.to_country,
        is_schengen_border: row.is_schengen_border,
        status_alert: row.status_alert,
        wait_time_minutes_outbound: row.wait_time_minutes_outbound,
        wait_time_minutes_inbound: row.wait_time_minutes_inbound,
        open_lanes: row.open_lanes,
        last_updated: row.last_updated.toISOString(),
        coordinates: {
          lat: row.geojson_geom.coordinates[1],
          lon: row.geojson_geom.coordinates[0],
        },
      },
      distanceMeters: Number(row.distance_meters),
    };
  }

  /**
   * Record crowdsourced border telemetry report with:
   *  1) Multi-reporter consensus promotion for quarantined surge clusters (>=3 distinct nearby sources within 30 min)
   *  2) Robust 60-minute rolling median aggregation (resists single-attacker bounded spoofing)
   */
  async saveTelemetryReport(report: {
    gateId: string;
    userId?: string;
    direction: BorderDirection;
    reportedWaitMinutes: number;
    userLat: number;
    userLon: number;
    distanceMeters: number;
    isQuarantined?: boolean;
  }): Promise<{ reportId: string; consensusPromoted: boolean; effectiveWaitMinutes?: number }> {
    const insertRes = await query<{ id: string }>(
      `
      INSERT INTO border_reports (
        gate_id, user_id, direction, wait_time_minutes,
        user_coordinates, distance_to_gate_meters, is_quarantined
      ) VALUES (
        $1, $2, $3, $4,
        ST_SetSRID(ST_MakePoint($5, $6), 4326)::geography, $7, $8
      ) RETURNING id;
      `,
      [
        report.gateId,
        report.userId || null,
        report.direction,
        report.reportedWaitMinutes,
        report.userLon,
        report.userLat,
        report.distanceMeters,
        report.isQuarantined || false,
      ]
    );

    const reportId = insertRes.rows[0].id;
    let consensusPromoted = false;
    let shouldRecompute = !report.isQuarantined;

    // Multi-reporter surge consensus: if >=3 distinct sources report a consistent surge (+/-25% or +/-15m) within 30 min, auto-promote!
    if (report.isQuarantined && report.reportedWaitMinutes >= 0 && report.reportedWaitMinutes <= 720) {
      const tol = Math.max(15, Math.round(report.reportedWaitMinutes * 0.25));
      const clusterRes = await query<{ distinct_sources: string; median_wait: string }>(
        `
        SELECT
          COUNT(DISTINCT COALESCE(user_id::text, ROUND(ST_X(user_coordinates::geometry)::numeric, 3)::text || ':' || ROUND(ST_Y(user_coordinates::geometry)::numeric, 3)::text)) AS distinct_sources,
          PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY wait_time_minutes) AS median_wait
        FROM border_reports
        WHERE gate_id = $1
          AND direction = $2
          AND is_quarantined = TRUE
          AND created_at >= NOW() - INTERVAL '30 minutes'
          AND ABS(wait_time_minutes - $3) <= $4;
        `,
        [report.gateId, report.direction, report.reportedWaitMinutes, tol]
      );

      const distinctSources = Number(clusterRes.rows[0]?.distinct_sources || 0);
      if (distinctSources >= 3) {
        consensusPromoted = true;
        shouldRecompute = true;
        await query(
          `
          UPDATE border_reports
          SET is_quarantined = FALSE
          WHERE gate_id = $1
            AND direction = $2
            AND is_quarantined = TRUE
            AND created_at >= NOW() - INTERVAL '30 minutes'
            AND ABS(wait_time_minutes - $3) <= $4;
          `,
          [report.gateId, report.direction, report.reportedWaitMinutes, tol]
        );
      }
    }

    let effectiveWaitMinutes: number | undefined;
    if (shouldRecompute) {
      const col =
        report.direction === 'OUTBOUND_TURKEY'
          ? 'wait_time_minutes_outbound'
          : 'wait_time_minutes_inbound';
      const otherCol =
        report.direction === 'OUTBOUND_TURKEY'
          ? 'wait_time_minutes_inbound'
          : 'wait_time_minutes_outbound';

      // Robust 60-minute rolling median prevents a single bounded spoof report from skewing the gate
      const medRes = await query<{ cnt: string; med_wait: string }>(
        `
        SELECT
          COUNT(*) AS cnt,
          ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY wait_time_minutes))::int AS med_wait
        FROM border_reports
        WHERE gate_id = $1
          AND direction = $2
          AND is_quarantined = FALSE
          AND created_at >= NOW() - INTERVAL '60 minutes';
        `,
        [report.gateId, report.direction]
      );

      const recentCnt = Number(medRes.rows[0]?.cnt || 0);
      const rollingMedian = Number(medRes.rows[0]?.med_wait ?? report.reportedWaitMinutes);

      // When >=3 active reports exist in the last 60 min (or consensus surge promoted), adopt rolling median directly;
      // otherwise blend conservatively (0.85 baseline + 0.15 single report) so one uncorroborated spoof moves wait minimally.
      const updateSql =
        consensusPromoted || recentCnt >= 3
          ? `
            UPDATE border_gates
            SET
              ${col} = $2::int,
              status_alert = CASE
                WHEN GREATEST($2::int, ${otherCol}) >= 90 THEN 'HEAVY_DELAY'
                WHEN GREATEST($2::int, ${otherCol}) >= 45 THEN 'BUSY'
                ELSE 'NORMAL'
              END,
              last_updated = NOW()
            WHERE id = $1
            RETURNING ${col} AS new_wait;
          `
          : `
            UPDATE border_gates
            SET
              ${col} = ROUND((${col} * 0.85) + ($2 * 0.15))::int,
              status_alert = CASE
                WHEN GREATEST(ROUND((${col} * 0.85) + ($2 * 0.15))::int, ${otherCol}) >= 90 THEN 'HEAVY_DELAY'
                WHEN GREATEST(ROUND((${col} * 0.85) + ($2 * 0.15))::int, ${otherCol}) >= 45 THEN 'BUSY'
                ELSE 'NORMAL'
              END,
              last_updated = NOW()
            WHERE id = $1
            RETURNING ${col} AS new_wait;
          `;

      const upd = await query<{ new_wait: number }>(updateSql, [report.gateId, rollingMedian]);
      effectiveWaitMinutes = Number(upd.rows[0]?.new_wait);
    }

    return { reportId, consensusPromoted, effectiveWaitMinutes };
  }
}
