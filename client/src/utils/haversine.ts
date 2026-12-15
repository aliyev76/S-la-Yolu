/**
 * IEEE Std 1016 SDD Equation (7.1)
 * Haversine Great-Circle Distance Engine for Offline Spatial Calculation
 * R_earth = 6,371,000 meters
 */
export function calculateHaversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth mean radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const deltaPhi = toRad(lat2 - lat1);
  const deltaLambda = toRad(lon2 - lon1);

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Calculates distance in meters from a point [lon, lat] to a polyline segment array
 */
export function calculateMinDistanceToRoute(
  point: [number, number],
  routeCoords: [number, number][]
): number {
  if (!routeCoords || routeCoords.length === 0) return 0;
  let minDistance = Infinity;

  for (let i = 0; i < routeCoords.length; i++) {
    const dist = calculateHaversineMeters(point[1], point[0], routeCoords[i][1], routeCoords[i][0]);
    if (dist < minDistance) {
      minDistance = dist;
    }
  }

  return minDistance;
}
