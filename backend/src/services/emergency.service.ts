import { PlacesRepository } from '../repositories/places.repository';
import { query } from '../config/db';

export interface ConsularContact {
  id: string;
  country_code: string;
  country_name: string;
  mission_name: string;
  phone_emergency: string;
  phone_tel_url: string;
  address: string;
  city: string;
  distance_meters: number;
  coordinates: {
    lat: number;
    lon: number;
  };
}

export class EmergencyService {
  private placesRepo: PlacesRepository;

  constructor() {
    this.placesRepo = new PlacesRepository();
  }

  async getEmergencyAssistance(params: {
    latitude: number;
    longitude: number;
    radiusMeters?: number;
  }) {
    // 1. Fetch nearest roadside mechanics and tow trucks from PostGIS
    const roadsidePlaces = await this.placesRepo.findEmergency({
      latitude: params.latitude,
      longitude: params.longitude,
      radiusMeters: params.radiusMeters || 150000,
      limit: 10,
    });

    // 2. Query official Turkish Embassies & Consulates directly from PostGIS sorted by exact geodetic ST_Distance
    const consulatesResult = await query<any>(
      `
      SELECT
        id,
        country_code,
        country_name,
        mission_name,
        phone_emergency,
        phone_tel_url,
        address,
        city,
        ST_AsGeoJSON(coordinates)::json AS geojson_geom,
        ROUND(ST_Distance(coordinates, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography))::int AS distance_meters
      FROM consulates
      ORDER BY coordinates <-> ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography ASC;
      `,
      [params.longitude, params.latitude]
    );

    const consulates: ConsularContact[] = consulatesResult.rows.map((row) => ({
      id: row.id,
      country_code: row.country_code,
      country_name: row.country_name,
      mission_name: row.mission_name,
      phone_emergency: row.phone_emergency,
      phone_tel_url: row.phone_tel_url,
      address: row.address,
      city: row.city,
      distance_meters: Number(row.distance_meters),
      coordinates: {
        lat: row.geojson_geom.coordinates[1],
        lon: row.geojson_geom.coordinates[0],
      },
    }));

    return {
      roadside_assistance: roadsidePlaces,
      consulates,
    };
  }
}
