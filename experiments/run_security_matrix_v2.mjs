#!/usr/bin/env node
/**
 * Comprehensive 18-Case v2.0 Security, Concurrency, and Privacy Verification Matrix
 * Executes against live localhost:4000 / localhost:5173, saves exact evidence JSON,
 * and cleans up all synthetic test records so production DB stays pristine.
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { createRequire } from 'module';

const require = createRequire('/Users/aliyev/Documents/Startuplar/03_SilaYolu/backend/package.json');
const { Pool } = require('pg');
require('dotenv').config({ path: '/Users/aliyev/Documents/Startuplar/03_SilaYolu/backend/.env' });

const OUT_PATH = '/Users/aliyev/Documents/Startuplar/03_SilaYolu/experiments/results/security_matrix_v2.json';
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

const API = 'http://localhost:4000/api/v1';
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const cases = [];
function record(id, category, precondition, input, expected, actual, passed) {
  cases.push({ id, category, precondition, input, expected, actual, status: passed ? 'PASS' : 'FAIL' });
  console.log(`${passed ? '✅' : '❌'} ${id} [${category}]: ${actual}`);
}

async function main() {
  const createdPlaceIds = [];
  const createdReportIds = [];

  try {
    // TC-01: Health + DB + Redis
    const h = await fetch('http://localhost:4000/health');
    const hb = await h.json();
    record('TC-01', 'Infrastructure', 'Docker PostGIS + Redis running', 'GET /health', 'HTTP 200, postgis=HEALTHY & redis=HEALTHY', `HTTP ${h.status}, postgis=${hb.services?.postgis}, redis=${hb.services?.redis}`, h.status === 200 && hb.services?.postgis === 'HEALTHY' && hb.services?.redis === 'HEALTHY');

    // TC-02: Security Headers (Helmet)
    const csp = h.headers.get('content-security-policy');
    const xfo = h.headers.get('x-frame-options');
    const xcto = h.headers.get('x-content-type-options');
    const pp = h.headers.get('permissions-policy');
    record('TC-02', 'HTTP Hardening', 'Helmet middleware enabled', 'Inspect response headers', 'CSP, XFO, nosniff, Permissions-Policy present', `CSP=${!!csp}, XFO=${xfo}, XCTO=${xcto}, PP=${!!pp}`, !!(csp && xfo && xcto && pp));

    // TC-03: Strict CORS Allowlist
    const corsRes = await fetch('http://localhost:4000/health', { headers: { Origin: 'https://evil-phishing.example' } });
    const acao = corsRes.headers.get('access-control-allow-origin');
    record('TC-03', 'CORS Policy', 'Allowlist configured', 'Origin: https://evil-phishing.example', 'ACAO absent / not reflected', `ACAO=${acao}`, !acao);

    // TC-04: Vertical Privilege Escalation Block
    const regAdmin = await fetch(`${API}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `esc_${Date.now()}@test.com`, password: 'StrongPassword2026!', fullName: 'Esc Test', role: 'ADMIN' }),
    });
    record('TC-04', 'RBAC / Auth', 'Anonymous caller', 'POST /auth/register with role="ADMIN"', 'HTTP 403 Forbidden', `HTTP ${regAdmin.status}`, regAdmin.status === 403);

    // TC-05: Segmented Corridor + Cultural JSONB Query
    const cor = await fetch(`${API}/places/along-route`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ routeId: 'a1b2c3d4-e5f6-4a5b-8c7d-9e0f1a2b3c4d', bufferMeters: 10000, facilitiesFilter: { is_halal_certified: true, has_prayer_room: true } }),
    });
    const corBody = await cor.json();
    record('TC-05', 'Spatial Query', 'Route 1 seeded', 'POST /places/along-route (10km, halal+prayer)', 'HTTP 200, GeoJSON FeatureCollection >= 5', `HTTP ${cor.status}, total=${corBody.total}`, cor.status === 200 && corBody.total >= 5);

    // TC-06: Consulates Nearest-First PostGIS ST_Distance
    const em = await fetch(`${API}/emergency/nearest?lat=44.7866&lon=20.4489&radiusMeters=300000`);
    const emBody = await em.json();
    const firstCons = emBody.consulates?.[0];
    record('TC-06', 'Emergency GIS', 'Belgrade GPS coords', 'GET /emergency/nearest?lat=44.7866&lon=20.4489', 'Belgrad Embassy ranked #1 (<5km)', `HTTP ${em.status}, #1=${firstCons?.city} (${firstCons?.distance_meters}m)`, em.status === 200 && firstCons?.country_code === 'RS' && firstCons?.distance_meters < 5000);

    // TC-07: Direction-Aware Border Projection
    const bOut = await (await fetch(`${API}/borders/status?direction=OUTBOUND_TURKEY`)).json();
    const bIn = await (await fetch(`${API}/borders/status?direction=INBOUND_EUROPE`)).json();
    const diffDir = bOut.gates.some((g, i) => g.active_wait_time_minutes !== bIn.gates[i]?.active_wait_time_minutes);
    record('TC-07', 'Border Telemetry', '8 gates seeded', 'Compare OUTBOUND_TURKEY vs INBOUND_EUROPE', 'Distinct active_wait_time_minutes per direction', `gates=${bOut.gates.length}, directional_diff=${diffDir}`, bOut.gates.length === 8 && diffDir);

    // TC-08: 5 km Geofence Enforcement
    const gate = bOut.gates[0];
    const farTel = await fetch(`${API}/borders/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gateId: gate.id, userLat: gate.coordinates.lat + 0.12, userLon: gate.coordinates.lon, direction: 'OUTBOUND_TURKEY', reportedWaitMinutes: 35 }),
    });
    const farBody = await farTel.json();
    record('TC-08', 'Geofence Defense', 'Caller >12 km from gate', 'POST /borders/telemetry (+0.12° lat)', 'HTTP 400 GEOFENCE_VIOLATION', `HTTP ${farTel.status}, code=${farBody.error}, dist=${Math.round(farBody.distanceMeters)}m`, farTel.status === 400 && farBody.error === 'GEOFENCE_VIOLATION');

    // TC-09: Sub-15m Baseline Extreme Outlier Quarantine
    const outTel = await fetch(`${API}/borders/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gateId: gate.id, userLat: gate.coordinates.lat + 0.002, userLon: gate.coordinates.lon, direction: 'INBOUND_EUROPE', reportedWaitMinutes: 720 }),
    });
    const outBody = await outTel.json();
    if (outBody.reportId) createdReportIds.push(outBody.reportId);
    record('TC-09', 'Anomaly Quarantine', 'Caller ~222 m from gate', 'POST /borders/telemetry wait=720 min', 'HTTP 201, isQuarantined=true', `HTTP ${outTel.status}, isQuarantined=${outBody.isQuarantined}`, outTel.status === 201 && outBody.isQuarantined === true);

    // Obtain tokens for Traveler, Field Agent, Partner, Admin
    const loginRole = async (role) => (await (await fetch(`${API}/auth/dev-quick-login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role }),
    })).json()).token;

    const tokTraveler = await loginRole('TRAVELER');
    const tokPartner = await loginRole('PARTNER');
    const tokAgent = await loginRole('FIELD_AGENT');
    const tokAdmin = await loginRole('ADMIN');

    // TC-10: Voucher RBAC (Unauth 401 & Traveler 403 on /redeem)
    const partnerPlace = corBody.features.find((f) => f.properties.is_partner) || corBody.features[0];
    const vGen = await (await fetch(`${API}/vouchers/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokTraveler}` },
      body: JSON.stringify({ placeId: partnerPlace.properties.id }),
    })).json();
    const rUnauth = await fetch(`${API}/vouchers/redeem`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hmacSignature: vGen.hmacSignature }) });
    const rTrav = await fetch(`${API}/vouchers/redeem`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokTraveler}` }, body: JSON.stringify({ hmacSignature: vGen.hmacSignature }) });
    record('TC-10', 'Voucher RBAC', 'Valid HMAC voucher generated', 'POST /vouchers/redeem as anonymous & TRAVELER', 'HTTP 401 (anon) & HTTP 403 (TRAVELER)', `anon=${rUnauth.status}, traveler=${rTrav.status}`, rUnauth.status === 401 && rTrav.status === 403);

    // TC-11: Concurrent 10-Way Voucher Redemption Race Condition (Atomic Single-Use Replay Defense)
    const raceResults = await Promise.all(
      Array.from({ length: 10 }, () =>
        fetch(`${API}/vouchers/redeem`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokPartner}` },
          body: JSON.stringify({ hmacSignature: vGen.hmacSignature }),
        }).then((r) => r.status)
      )
    );
    const okCount = raceResults.filter((s) => s === 200).length;
    const rejectCount = raceResults.filter((s) => s === 400 || s === 409).length;
    record('TC-11', 'Concurrency / Replay', '10 parallel PARTNER requests on same HMAC', '10x concurrent POST /vouchers/redeem', 'Exactly 1x HTTP 200 + 9x rejected (HTTP 400)', `200_count=${okCount}, rejected_400=${rejectCount}, raw=[${raceResults.join(',')}]`, okCount === 1 && rejectCount === 9);

    // TC-12: Stored XSS Rejection on Field Onboarding
    const xssPlace = await fetch(`${API}/places/onboard`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokAgent}` },
      body: JSON.stringify({ name: '<script>alert(1)</script>', category: 'REST_AREA', countryCode: 'RS', city: 'Niš', address: 'E75', latitude: 43.32, longitude: 21.89, isPartner: false, partnerDiscountRate: 0, facilities: {} }),
    });
    record('TC-12', 'Input / XSS Defense', 'Authenticated FIELD_AGENT', 'POST /places/onboard with <script> name', 'HTTP 400 validation error', `HTTP ${xssPlace.status}`, xssPlace.status === 400);

    // TC-13: Field Agent -> Admin Pending Queue Lifecycle
    const onb = await (await fetch(`${API}/places/onboard`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokAgent}` },
      body: JSON.stringify({ name: 'Security Eval Rest Stop', category: 'EV_CHARGING', countryCode: 'RS', city: 'Niš', address: 'E75 Km 210', latitude: 43.32, longitude: 21.89, isPartner: false, partnerDiscountRate: 0, facilities: { has_ev_charging: true } }),
    })).json();
    const pid = onb.place?.id || onb.id;
    if (pid) createdPlaceIds.push(pid);
    const pend = await (await fetch(`${API}/admin/places/pending`, { headers: { Authorization: `Bearer ${tokAdmin}` } })).json();
    const inQueue = (pend.places || []).some((p) => p.id === pid);
    record('TC-13', 'Moderation Workflow', 'FIELD_AGENT submits EV_CHARGING place', 'POST /places/onboard -> GET /admin/places/pending', 'Status PENDING_VERIFICATION visible to ADMIN', `placeId=${pid}, inPendingQueue=${inQueue}`, !!pid && inQueue);

    // TC-14: GDPR Art. 17 Erasure, Zombie JWT Rejection & Pseudonymized audit_logs
    const gdprEmail = `gdpr_eval_${Date.now()}@test.com`;
    const gReg = await (await fetch(`${API}/auth/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: gdprEmail, password: 'GdprPassword2026!', fullName: 'GDPR Eval User' }),
    })).json();
    const gDel = await (await fetch(`${API}/auth/me`, { method: 'DELETE', headers: { Authorization: `Bearer ${gReg.token}` } })).json();
    const zombie = await fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${gReg.token}` } });
    const auditCnt = Number((await pool.query(`SELECT count(*) AS c FROM audit_logs WHERE event_type = 'GDPR_ACCOUNT_ERASED'`)).rows[0].c);
    record('TC-14', 'GDPR / Privacy', 'Fresh registered TRAVELER', 'DELETE /auth/me -> GET /auth/me with old JWT', 'Zombie JWT HTTP 401 + pseudonymized GDPR_ACCOUNT_ERASED audit row', `erased=${gDel.success}, zombie_http=${zombie.status}, gdpr_audit_rows=${auditCnt}`, gDel.success === true && zombie.status === 401 && auditCnt >= 1);

    // TC-15: v2.0 Road Alerts XSS Defense
    const xssAlert = await fetch(`${API}/alerts`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alertType: 'POLICE', title: '<svg onload=alert(1)>', countryCode: 'RS', latitude: 43.35, longitude: 21.85 }),
    });
    record('TC-15', 'v2 Road Alerts XSS', 'Anonymous road alert submission', 'POST /alerts with <svg onload=...> title', 'HTTP 400 validation rejection', `HTTP ${xssAlert.status}`, xssAlert.status === 400);

    // TC-16: v2.0 Multi-Route Invalid UUID Rejection
    const badRoute = await fetch(`${API}/places/along-route`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ routeId: "'; DROP TABLE places;--", bufferMeters: 10000 }),
    });
    record('TC-16', 'v2 SQLi / Zod Guard', 'Multi-route routeId parameter', "POST /places/along-route routeId=\"'; DROP TABLE...\"", 'HTTP 400 Zod UUID rejection', `HTTP ${badRoute.status}`, badRoute.status === 400);

    // TC-17: v2.0 Live Tolls.eu Fuel Prices Integrity
    const fuelRes = await fetch(`${API}/fuel/prices`);
    const fuelBody = await fuelRes.json();
    record('TC-17', 'v2 External Feed', 'Redis + Tolls.eu reachable', 'GET /fuel/prices', 'HTTP 200, 10 corridor countries, live flag', `HTTP ${fuelRes.status}, isLive=${fuelBody.isLive}, countries=${fuelBody.countries?.length}, asOf=${fuelBody.asOfDate}`, fuelRes.status === 200 && fuelBody.countries?.length === 10);

    // TC-18: v2.1 Out-of-Corridor Road Alert Spatial Fence (Tokyo -> HTTP 400 OUT_OF_CORRIDOR)
    const farAlert = await fetch(`${API}/alerts`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alertType: 'ROADWORK', title: 'Off Corridor Tokyo Test', countryCode: 'RS', latitude: 35.6762, longitude: 139.6503 }),
    });
    const farAlertBody = await farAlert.json();
    record('TC-18', 'v2.1 Alert Geofence', 'Point >25 km from all 3 corridors', 'POST /alerts (Tokyo 35.68, 139.65)', 'HTTP 400 OUT_OF_CORRIDOR', `HTTP ${farAlert.status}, code=${farAlertBody.error}`, farAlert.status === 400 && farAlertBody.error === 'OUT_OF_CORRIDOR');

    // TC-19: v2.1 Spatial-Temporal Duplicate Road Alert Rejection (HTTP 409 DUPLICATE_ALERT)
    const alert1Res = await fetch(`${API}/alerts`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alertType: 'POLICE', title: 'SecMatrix Unique Radar Check', countryCode: 'RS', highwayName: 'E75', latitude: 43.345, longitude: 21.865 }),
    });
    const alert1Body = await alert1Res.json();
    const createdAlertId = alert1Body.alert?.id;
    const alertDupRes = await fetch(`${API}/alerts`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alertType: 'POLICE', title: 'SecMatrix Duplicate Radar Check', countryCode: 'RS', highwayName: 'E75', latitude: 43.346, longitude: 21.866 }),
    });
    const alertDupBody = await alertDupRes.json();
    record('TC-19', 'v2.1 Alert Dedup', 'Same alertType within 1 km & 30 min', '2x POST /alerts at E75 Niš', '1st HTTP 201, 2nd HTTP 409 DUPLICATE_ALERT', `1st=${alert1Res.status}, 2nd=${alertDupRes.status} (${alertDupBody.error})`, alert1Res.status === 201 && alertDupRes.status === 409 && alertDupBody.error === 'DUPLICATE_ALERT');

    // TC-20: v2.1 Idempotent Alert Confirmation Sybil Guard (2nd click from same actor -> HTTP 409 ALREADY_CONFIRMED)
    const conf1 = await fetch(`${API}/alerts/${createdAlertId}/confirm`, { method: 'POST', headers: { Authorization: `Bearer ${tokTraveler}` } });
    const conf2 = await fetch(`${API}/alerts/${createdAlertId}/confirm`, { method: 'POST', headers: { Authorization: `Bearer ${tokTraveler}` } });
    const conf2Body = await conf2.json();
    if (createdAlertId) {
      await pool.query(`DELETE FROM public.road_alerts WHERE id = $1::uuid`, [createdAlertId]);
    }
    record('TC-20', 'v2.1 Confirm Sybil', 'Same authenticated TRAVELER confirms twice', '2x POST /alerts/:id/confirm', '1st HTTP 200, 2nd HTTP 409 ALREADY_CONFIRMED', `1st=${conf1.status}, 2nd=${conf2.status} (${conf2Body.error})`, conf1.status === 200 && conf2.status === 409 && conf2Body.error === 'ALREADY_CONFIRMED');

    // TC-21: v2.1 Multi-Reporter Border Surge Consensus Promotion (>=3 distinct drivers promote quarantined surge)
    const origWait = gate.wait_time_minutes_inbound;
    const origStatus = gate.status_alert;
    await pool.query(`UPDATE border_gates SET wait_time_minutes_inbound = 15 WHERE id = $1`, [gate.id]);
    const consensusTokens = [tokTraveler, tokPartner, tokAgent];
    const surgeResponses = [];
    for (let idx = 0; idx < 3; idx++) {
      const sr = await (await fetch(`${API}/borders/telemetry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${consensusTokens[idx]}` },
        body: JSON.stringify({
          gateId: gate.id,
          userLat: gate.coordinates.lat + 0.001 * (idx + 1),
          userLon: gate.coordinates.lon,
          direction: 'INBOUND_EUROPE',
          reportedWaitMinutes: 95 + idx * 5,
        }),
      })).json();
      if (sr.reportId) createdReportIds.push(sr.reportId);
      surgeResponses.push({ q: sr.isQuarantined, promoted: sr.consensusPromoted, eff: sr.effectiveWaitMinutes });
    }
    // Restore gate baseline cleanly
    await pool.query(`UPDATE border_gates SET wait_time_minutes_inbound = $2, status_alert = $3 WHERE id = $1`, [gate.id, origWait, origStatus]);
    record('TC-21', 'v2.1 Surge Consensus', 'Baseline=15m; 3 distinct drivers report 95/100/105m', '3x POST /borders/telemetry (distinct users)', '1st & 2nd quarantined; 3rd auto-promotes median=100m', JSON.stringify(surgeResponses), surgeResponses[0].q === true && surgeResponses[1].q === true && surgeResponses[2].q === false && surgeResponses[2].promoted === true);

    // TC-22: Auth Brute-Force Rate Limiting (run last so earlier auth calls are unaffected)
    const burst = await Promise.all(
      Array.from({ length: 16 }, () =>
        fetch(`${API}/auth/login`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'bruteforce@test.com', password: 'WrongPassword123!' }),
        }).then((r) => r.status)
      )
    );
    const blocked429 = burst.filter((s) => s === 429).length;
    record('TC-22', 'Rate Limiting', '16 rapid bad logins to /auth/login', '16x parallel POST /auth/login', '>=1 request throttled with HTTP 429', `blocked_429=${blocked429}/16`, blocked429 > 0);

    // Clean up test DB artifacts
    if (createdPlaceIds.length > 0) {
      await pool.query(`DELETE FROM public.places WHERE id = ANY($1::uuid[])`, [createdPlaceIds]);
    }
    if (createdReportIds.length > 0) {
      await pool.query(`DELETE FROM public.border_reports WHERE id = ANY($1::uuid[])`, [createdReportIds]);
    }

    // Supply-chain & secret scan snapshot with exact date/scope
    const runCmd = (cmd) => {
      try { return execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }
      catch (e) { return (e.stdout || e.stderr || String(e)).trim(); }
    };
    const backendAudit = JSON.parse(runCmd('cd /Users/aliyev/Documents/Startuplar/03_SilaYolu/backend && npm audit --json || true'));
    const clientAudit = JSON.parse(runCmd('cd /Users/aliyev/Documents/Startuplar/03_SilaYolu/client && npm audit --json || true'));
    const gitleaksOut = runCmd('cd /Users/aliyev/Documents/Startuplar/03_SilaYolu && gitleaks detect --source . --no-banner --exit-code 0 2>&1 | tail -n 5');
    const gitHead = runCmd('cd /Users/aliyev/Documents/Startuplar/03_SilaYolu && git rev-parse HEAD');

    const payload = {
      generated_at: new Date().toISOString(),
      git_commit: gitHead,
      summary: {
        total_cases: cases.length,
        passed: cases.filter((c) => c.status === 'PASS').length,
        failed: cases.filter((c) => c.status === 'FAIL').length,
      },
      cases,
      supply_chain_and_secrets: {
        scan_date: new Date().toISOString(),
        backend_npm_audit_vulnerabilities: backendAudit.metadata?.vulnerabilities || null,
        client_npm_audit_vulnerabilities: clientAudit.metadata?.vulnerabilities || null,
        gitleaks_summary: gitleaksOut,
      },
    };

    fs.writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2));
    console.log(`\nSECURITY MATRIX RESULT: ${payload.summary.passed}/${payload.summary.total_cases} PASSED`);
    console.log(`SAVED=${OUT_PATH}`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
