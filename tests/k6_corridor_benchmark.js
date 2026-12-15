import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 20 },   // Warm-up to 20 VUs
    { duration: '15s', target: 50 },  // Sustained load at 50 VUs
    { duration: '5s', target: 100 },  // Peak burst at 100 VUs
    { duration: '5s', target: 0 },    // Ramp-down
  ],
  thresholds: {
    // NFR-01: p95 response time must be under 200ms
    http_req_duration: ['p(95)<200', 'p(99)<350'],
    // Error rate must be 0%
    http_req_failed: ['rate==0.00'],
  },
};

const BASE_URL = 'http://localhost:4000/api/v1';

export default function () {
  // 1. Benchmark ST_DWithin Corridor Query with Cultural Filters (FR-02b, FR-06)
  const corridorPayload = JSON.stringify({
    bufferMeters: 10000,
    category: 'REST_AREA',
    facilitiesFilter: {
      is_halal_certified: true,
      has_prayer_room: true,
    },
  });

  const corridorParams = {
    headers: { 'Content-Type': 'application/json' },
  };

  const corridorRes = http.post(`${BASE_URL}/places/along-route`, corridorPayload, corridorParams);
  check(corridorRes, {
    'corridor status is 200': (r) => r.status === 200,
    'has GeoJSON FeatureCollection': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.type === 'FeatureCollection' && Array.isArray(body.features);
      } catch (e) {
        return false;
      }
    },
  });

  // 2. Benchmark Border Gates Telemetry Status (FR-21)
  const borderRes = http.get(`${BASE_URL}/borders/status`);
  check(borderRes, {
    'borders status is 200': (r) => r.status === 200,
    'all 8 gates returned': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.total_gates === 8;
      } catch (e) {
        return false;
      }
    },
  });

  // 3. Benchmark Active Route LineString (FR-01)
  const routeRes = http.get(`${BASE_URL}/routes/active`);
  check(routeRes, {
    'route status is 200': (r) => r.status === 200,
    'distance is 1920 km': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.distanceKm === 1920;
      } catch (e) {
        return false;
      }
    },
  });

  sleep(0.2);
}
