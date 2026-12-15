// RFC 7946 GeoJSON Standard Types

export interface GeoJsonPoint {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
}

export interface GeoJsonLineString {
  type: 'LineString';
  coordinates: [number, number][];
}

export interface GeoJsonFeature<G = GeoJsonPoint | GeoJsonLineString, P = Record<string, any>> {
  type: 'Feature';
  id?: string;
  geometry: G;
  properties: P;
}

export interface GeoJsonFeatureCollection<G = GeoJsonPoint | GeoJsonLineString, P = Record<string, any>> {
  type: 'FeatureCollection';
  features: GeoJsonFeature<G, P>[];
  total?: number;
}
