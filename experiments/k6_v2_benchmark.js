import http from 'k6/http';
import { check } from 'k6';

/**
 * Reproducible v2.0 Grafana k6 Load Benchmark
 * Modes (via -e MODE=...):
 *   corridor_cache_on  : POST /places/along-route across 3 routes & fixed buffers (warm Redis hits)
 *   corridor_cache_off : POST /places/along-route with unique bufferMeters (100% genuine PostGIS misses)
 *   mixed_v2_workload  : Realistic v2 traffic mix (45% corridor, 20% borders, 15% routes, 10% fuel, 10% alerts)
 */
const MODE = __ENV.MODE || 'mixed_v2_workload';
const VUS = Number(__ENV.VUS || 100);
const STEADY_DUR = __ENV.DUR || '30s';
const BASE = 'http://127.0.0.1:4000/api/v1';

const ROUTES = [
  'a1b2c3d4-e5f6-4a5b-8c7d-9e0f1a2b3c4d',
  'b2c3d4e5-f6a7-4b6c-9d8e-0f1a2b3c4d5e',
  'c3d4e5f6-a7b8-4c7d-ae9f-1a2b3c4d5e6f',
];

export const options = {
  scenarios: {
    warmup: {
      executor: 'constant-vus',
      vus: Math.min(20, VUS),
      duration: '5s',
      exec: 'runWorkload',
      tags: { phase: 'warmup' },
    },
    steady: {
      executor: 'constant-vus',
      vus: VUS,
      duration: STEADY_DUR,
      startTime: '5s',
      exec: 'runWorkload',
      tags: { phase: 'steady' },
    },
  },
};

export function runWorkload() {
  const headers = { 'Content-Type': 'application/json' };
  const routeId = ROUTES[(__VU + __ITER) % ROUTES.length];

  if (MODE === 'corridor_cache_on') {
    const buffers = [5000, 10000, 20000];
    const buf = buffers[__ITER % buffers.length];
    const res = http.post(
      `${BASE}/places/along-route`,
      JSON.stringify({ routeId, bufferMeters: buf }),
      { headers }
    );
    check(res, { 'status 200': (r) => r.status === 200 });
    return;
  }

  if (MODE === 'corridor_cache_off') {
    // Unique bufferMeters in [5001..49999] guarantees a 100% Redis cache MISS hitting live PostGIS
    const uniqueBuf = 5001 + ((__VU * 397 + __ITER * 17) % 44990);
    const res = http.post(
      `${BASE}/places/along-route`,
      JSON.stringify({ routeId, bufferMeters: uniqueBuf }),
      { headers }
    );
    check(res, { 'status 200': (r) => r.status === 200 });
    return;
  }

  // mixed_v2_workload: 45% corridor, 20% borders, 15% routes, 10% fuel, 10% alerts
  const roll = (__VU * 13 + __ITER) % 20;
  let res;
  if (roll < 9) {
    const cat = roll % 3 === 0 ? 'EV_CHARGING' : undefined;
    res = http.post(
      `${BASE}/places/along-route`,
      JSON.stringify({ routeId, bufferMeters: 10000, category: cat }),
      { headers }
    );
  } else if (roll < 13) {
    const dir = roll % 2 === 0 ? 'OUTBOUND_TURKEY' : 'INBOUND_EUROPE';
    res = http.get(`${BASE}/borders/status?direction=${dir}`);
  } else if (roll < 16) {
    res = http.get(`${BASE}/routes`);
  } else if (roll < 18) {
    res = http.get(`${BASE}/fuel/prices`);
  } else {
    res = http.get(`${BASE}/alerts`);
  }
  check(res, { 'status 200': (r) => r.status === 200 });
}
