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
   * Record crowdsourced border telemetry report from travellers.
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
  }): Promise<string> {
    const queryText = `
      INSERT INTO border_reports (
        gate_id, user_id, direction, wait_time_minutes,
        user_coordinates, distance_to_gate_meters, is_quarantined
      ) VALUES (
        $1, $2, $3, $4,
        ST_SetSRID(ST_MakePoint($5, $6), 4326)::geography, $7, $8
      ) RETURNING id;
    `;

    const result = await query<{ id: string }>(queryText, [
      report.gateId,
      report.userId || null,
      report.direction,
      report.reportedWaitMinutes,
      report.userLon,
      report.userLat,
      report.distanceMeters,
      report.isQuarantined || false,
    ]);

    if (!report.isQuarantined) {
      const col =
        report.direction === 'OUTBOUND_TURKEY'
          ? 'wait_time_minutes_outbound'
          : 'wait_time_minutes_inbound';
      const otherCol =
        report.direction === 'OUTBOUND_TURKEY'
          ? 'wait_time_minutes_inbound'
          : 'wait_time_minutes_outbound';

      await query(
        `
        UPDATE border_gates
        SET 
          ${col} = ROUND((${col} * 0.6) + ($2 * 0.4))::int,
          status_alert = CASE
            WHEN GREATEST(ROUND((${col} * 0.6) + ($2 * 0.4))::int, ${otherCol}) >= 90 THEN 'HEAVY_DELAY'
            WHEN GREATEST(ROUND((${col} * 0.6) + ($2 * 0.4))::int, ${otherCol}) >= 45 THEN 'BUSY'
            ELSE 'NORMAL'
          END,
          last_updated = NOW()
        WHERE id = $1;
        `,
        [report.gateId, report.reportedWaitMinutes]
      );
    }

    return result.rows[0].id;
  }
}
