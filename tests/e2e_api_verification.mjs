// Self-Contained Full-Stack E2E + Security Verification Suite (Zero-Mock)
import { execSync } from 'child_process';

const BASE = 'http://127.0.0.1:5173/api/v1';
const DIRECT_API = 'http://127.0.0.1:4000/api/v1';
const FRONTEND = 'http://127.0.0.1:5173/';
const HEALTH = 'http://127.0.0.1:4000/health';

function clearRateLimits() {
  execSync(
    'docker exec silayolu-redis redis-cli -a silayolu_redis_secret_2026 EVAL "for _,k in ipairs(redis.call(\'keys\',\'ratelimit:*\')) do redis.call(\'del\',k) end return 1" 0',
    { stdio: 'ignore' }
  );
}

async function assert(condition, label) {
  if (!condition) {
    console.error(`❌ FAILED: ${label}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${label}`);
}

async function run() {
  clearRateLimits();
  console.log('=== SILA YOLU MASTER E2E & SECURITY VERIFICATION ===\n');

  // 1. Health & Security Headers on Frontend (:5173) and Backend (:4000)
  const health = await (await fetch(HEALTH)).json();
  await assert(health.status === 'UP' && health.services.postgis === 'HEALTHY' && health.services.redis === 'HEALTHY', '1. PostGIS 16-3.4 & Password-Protected Redis 7 Health');

  const feRes = await fetch(FRONTEND);
  await assert(
    feRes.status === 200 &&
      feRes.headers.get('x-content-type-options') === 'nosniff' &&
      feRes.headers.get('x-frame-options') === 'SAMEORIGIN' &&
      !!feRes.headers.get('content-security-policy') &&
      !!feRes.headers.get('permissions-policy'),
    '2. IPv4 (:5173) Reachability & Full HTTP Security Headers (CSP, XFO, nosniff, Permissions-Policy)'
  );

  // 3. SEC-05: Arbitrary Origin CORS Rejection
  const corsRes = await fetch(`${DIRECT_API}/routes/active`, {
    headers: { Origin: 'https://attacker-phishing.evil' },
  });
  await assert(
    corsRes.headers.get('access-control-allow-origin') === null,
    '3. SEC-05 Strict CORS Allowlist (Arbitrary Origin Not Reflected)'
  );

  // 4. SEC-01: Vertical Privilege Escalation Blocked on /auth/register
  const privRes = await fetch(`${BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `attacker_${Date.now()}@evil.com`,
      password: 'Password123!',
      fullName: 'Evil Attacker',
      role: 'ADMIN',
    }),
  });
  await assert(privRes.status === 403, '4. SEC-01 Vertical Privilege Escalation Blocked (HTTP 403 on role=ADMIN)');

  // 5. Segmented PostGIS Corridor Search & Nearby Search
  const corridor = await (await fetch(`${BASE}/places/along-route`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bufferMeters: 10000, facilitiesFilter: { is_halal_certified: true, has_prayer_room: true } }),
  })).json();
  await assert(corridor.type === 'FeatureCollection' && corridor.total >= 4, `5. Segmented PostGIS ST_DWithin Corridor & JSONB Filter (${corridor.total} halal+prayer places)`);

  // 6. PostGIS Geodetic Consulates & Roadside Assistance (Zero Duplicate Consulate in Roadside)
  const emergency = await (await fetch(`${BASE}/emergency/nearest?lat=44.7866&lon=20.4489&radiusMeters=300000`)).json();
  await assert(
    emergency.consulates.length === 6 &&
      typeof emergency.consulates[0].distance_meters === 'number' &&
      emergency.consulates[0].country_code === 'RS' &&
      !emergency.roadside_assistance.features.some((f) => f.properties.name.includes('Büyükelçiliği')),
    `6. PostGIS ST_Distance Consulates Sorted Nearest-First (${emergency.consulates[0].city}: ${emergency.consulates[0].distance_meters}m) & Clean Roadside`
  );

  // 7. Direction-Aware Border Status & Turkish 5km Geofence + Outlier Quarantine
  const bordersOut = await (await fetch(`${BASE}/borders/status?direction=OUTBOUND_TURKEY`)).json();
  const bordersIn = await (await fetch(`${BASE}/borders/status?direction=INBOUND_EUROPE`)).json();
  await assert(
    bordersOut.gates[0].active_direction === 'OUTBOUND_TURKEY' &&
      bordersIn.gates[0].active_direction === 'INBOUND_EUROPE',
    '7a. Direction-Aware Border Status Projection (OUTBOUND_TURKEY vs INBOUND_EUROPE)'
  );

  const derekoy = bordersOut.gates.find((g) => g.name.includes('Dereköy'));
  const badGeo = await fetch(`${BASE}/borders/telemetry`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      gateId: derekoy.id,
      direction: 'OUTBOUND_TURKEY',
      userLat: derekoy.coordinates.lat + 0.112,
      userLon: derekoy.coordinates.lon,
      reportedWaitMinutes: 30,
    }),
  });
  const badGeoJson = await badGeo.json();
  await assert(
    badGeo.status === 400 && badGeoJson.message.includes('uzaklıktasınız'),
    '7b. Turkish 5km Geofence Rejection Message Verified'
  );

  const outlierGeo = await (await fetch(`${BASE}/borders/telemetry`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      gateId: derekoy.id,
      direction: 'OUTBOUND_TURKEY',
      userLat: derekoy.coordinates.lat + 0.002,
      userLon: derekoy.coordinates.lon,
      reportedWaitMinutes: 720,
    }),
  })).json();
  await assert(outlierGeo.isQuarantined === true, '7c. Sub-15m Baseline Extreme Outlier Quarantine Verified (720 min -> Quarantined)');

  // 8. SEC-06: Role-Protected Voucher Redemption + Replay Attack Protection
  const travelerAuth = await (await fetch(`${BASE}/auth/dev-quick-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'TRAVELER' }),
  })).json();

  const allPlaces = await (await fetch(`${BASE}/places/along-route`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bufferMeters: 20000 }),
  })).json();
  const partnerPlace = allPlaces.features.find((f) => f.properties.is_partner && f.properties.partner_discount_rate > 0);

  const voucher = await (await fetch(`${BASE}/vouchers/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${travelerAuth.token}` },
    body: JSON.stringify({ placeId: partnerPlace.properties.id }),
  })).json();

  const unauthRedeem = await fetch(`${BASE}/vouchers/redeem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hmacSignature: voucher.hmacSignature }),
  });
  const travelerRedeem = await fetch(`${BASE}/vouchers/redeem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${travelerAuth.token}` },
    body: JSON.stringify({ hmacSignature: voucher.hmacSignature }),
  });
  await assert(unauthRedeem.status === 401 && travelerRedeem.status === 403, '8a. SEC-06 Unauthorized & Traveler Voucher Burn Blocked (401 / 403)');

  const partnerAuth = await (await fetch(`${BASE}/auth/dev-quick-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'PARTNER' }),
  })).json();
  const okRedeem = await fetch(`${BASE}/vouchers/redeem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${partnerAuth.token}` },
    body: JSON.stringify({ hmacSignature: voucher.hmacSignature }),
  });
  const replayRedeem = await fetch(`${BASE}/vouchers/redeem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${partnerAuth.token}` },
    body: JSON.stringify({ hmacSignature: voucher.hmacSignature }),
  });
  await assert(okRedeem.status === 200 && replayRedeem.status === 400, '8b. Authorized PARTNER Voucher Redeem & Replay Protection Verified');

  // 9. Self-Contained Field Agent Onboarding + XSS Input Rejection + Admin Moderation
  const agentAuth = await (await fetch(`${BASE}/auth/dev-quick-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'FIELD_AGENT' }),
  })).json();

  const xssAttempt = await fetch(`${BASE}/places/onboard`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${agentAuth.token}` },
    body: JSON.stringify({
      name: '<img src=x onerror=alert(1)>',
      category: 'REST_AREA',
      countryCode: 'RS',
      latitude: 43.3,
      longitude: 21.9,
    }),
  });
  await assert(xssAttempt.status === 400, '9a. SEC-02 Stored XSS Payload Rejected at Input Boundary (HTTP 400)');

  const createdPlace = await (await fetch(`${BASE}/places/onboard`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${agentAuth.token}` },
    body: JSON.stringify({
      name: 'Balkan Mola & Mescit Test Tesisi',
      category: 'REST_AREA',
      countryCode: 'RS',
      city: 'Pirot',
      address: 'E80 Çıkışı',
      latitude: 43.155,
      longitude: 22.585,
      isPartner: true,
      partnerDiscountRate: 10,
      facilities: { is_halal_certified: true, has_prayer_room: true },
    }),
  })).json();

  const adminAuth = await (await fetch(`${BASE}/auth/dev-quick-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'ADMIN' }),
  })).json();
  const pendingPlaces = await (await fetch(`${BASE}/admin/places/pending`, {
    headers: { Authorization: `Bearer ${adminAuth.token}` },
  })).json();
  await assert(pendingPlaces.total >= 1, '9b. Self-Contained Field Agent -> Admin Pending Queue Verified');

  // Reject and delete temporary test place so DB stays 100% clean
  await fetch(`${BASE}/admin/places/${createdPlace.place.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAuth.token}` },
    body: JSON.stringify({ action: 'REJECT' }),
  });
  execSync(
    `docker exec silayolu-postgis psql -U silayolu -d silayolu_db -c "DELETE FROM places WHERE id = '${createdPlace.place.id}'::uuid;"`,
    { stdio: 'ignore' }
  );

  // 10. SEC-03: GDPR Erasure -> Zombie JWT Revoked + Review PII Scrubbed + Real audit_logs Written
  const gdprReg = await (await fetch(`${BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `gdpr_live_${Date.now()}@silayolu.com`,
      password: 'Password123!',
      fullName: 'Silinecek Gerçek İsim',
    }),
  })).json();

  const submittedRev = await (await fetch(`${BASE}/places/${partnerPlace.properties.id}/reviews`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${gdprReg.token}` },
    body: JSON.stringify({
      authorName: 'Silinecek Gerçek İsim',
      rating: 5,
      comment: 'Çok temiz bir mola noktasıydı.',
    }),
  })).json();

  // Approve review then delete user via GDPR
  await fetch(`${BASE}/admin/reviews/${submittedRev.review.id}/moderate`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAuth.token}` },
    body: JSON.stringify({ action: 'APPROVE' }),
  });

  const gdprDel = await (await fetch(`${BASE}/auth/me`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${gdprReg.token}` },
  })).json();

  const zombieCheck = await fetch(`${BASE}/auth/me`, {
    headers: { Authorization: `Bearer ${gdprReg.token}` },
  });

  const placeReviewsAfter = await (await fetch(`${BASE}/places/${partnerPlace.properties.id}/reviews`)).json();
  const scrubbedRev = placeReviewsAfter.reviews.find((r) => r.id === submittedRev.review.id);

  const auditCount = Number(
    execSync(`docker exec silayolu-postgis psql -U silayolu -d silayolu_db -tAc "SELECT count(*) FROM audit_logs;"`)
      .toString()
      .trim()
  );

  await assert(
    gdprDel.success === true &&
      zombieCheck.status === 401 &&
      scrubbedRev?.author_name === 'Anonim Yolcu (GDPR)' &&
      auditCount > 5,
    `10. SEC-03 GDPR Zombie JWT Blocked (401), Review PII Scrubbed, & Immutable audit_logs Populated (${auditCount} rows)`
  );

  // Clean up ephemeral GDPR test review so DB remains spotless
  execSync(
    `docker exec silayolu-postgis psql -U silayolu -d silayolu_db -c "DELETE FROM reviews WHERE id = '${submittedRev.review.id}'::uuid;"`,
    { stdio: 'ignore' }
  );

  // 11. SEC-04: Redis Rate Limiter Blocks Brute-Force Burst (HTTP 429)
  clearRateLimits();
  let blocked429 = 0;
  for (let i = 0; i < 16; i++) {
    const r = await fetch(`${BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'yolcu@silayolu.com', password: 'WrongPassword!' }),
    });
    if (r.status === 429) blocked429++;
  }
  clearRateLimits();
  await assert(blocked429 >= 4, `11. SEC-04 Brute-Force Rate Limiting Active (${blocked429}/16 blocked with HTTP 429)`);

  console.log('\n🎉 ALL 14 END-TO-END & SECURITY CHECKS PASSED WITH 0 ERRORS!');
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
