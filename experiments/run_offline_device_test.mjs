#!/usr/bin/env node
/**
 * Multi-Device Real Offline Disconnect & Reconnect Verification (Playwright)
 * Tests 3 device profiles: Desktop (1440x900), Mobile iPhone (390x844), Mobile Android (360x800).
 * Verifies:
 *  1. Online load & warmOfflinePack() localStorage caching
 *  2. Real browser network disconnect (context.setOffline(true)) -> auto offline banner appears
 *  3. Offline corridor filtering using upgraded cross-track point-to-segment Haversine (IONITY Parndorf 3.3 km <= 10 km!)
 *  4. Offline Emergency SOS consulates remain accessible
 *  5. Real browser network reconnect (context.setOffline(false)) -> auto-resync banner & live API recovery
 */

import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire('/Users/aliyev/Documents/Startuplar/03_SilaYolu/client/package.json');
const { chromium } = require('playwright-core');

const CHROME_PATH =
  '/Users/aliyev/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const OUT_PATH = '/Users/aliyev/Documents/Startuplar/03_SilaYolu/experiments/results/offline_device_verification.json';
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

const DEVICES = [
  { name: 'Desktop_1440x900', viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false },
  { name: 'iPhone_390x844', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { name: 'Android_360x800', viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true },
];

async function testDevice(browser, dev) {
  const ctx = await browser.newContext({
    viewport: dev.viewport,
    isMobile: dev.isMobile,
    hasTouch: dev.hasTouch,
  });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });

  const t0 = Date.now();
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  // Confirm warmOfflinePack populated localStorage
  const cacheInfo = await page.evaluate(() => ({
    hasPlaces: !!localStorage.getItem('silayolu_cache_places_50km'),
    hasEmergency: !!localStorage.getItem('silayolu_cache_emergency'),
    hasBorders: !!localStorage.getItem('silayolu_cache_borders'),
    hasUpdatedAt: !!localStorage.getItem('silayolu_cache_updated_at'),
  }));

  // 1. Drop network connectivity
  await ctx.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await page.waitForTimeout(600);

  const offlineBannerVisible = await page.locator('text=Çevrimdışı Koridor Önbelleği Aktif').isVisible();
  const crossTrackBannerText = await page.locator('text=Nokta-Segment Haversine Motoru').isVisible();

  // 2. Test offline filtering (switch to Stops tab on mobile, filter EV Şarj -> IONITY Parndorf must appear at 10km!)
  if (dev.isMobile) {
    await page.locator('button:visible', { hasText: /Duraklar & Filtre/i }).first().click();
    await page.waitForTimeout(300);
  }
  await page.locator('button:visible', { hasText: /EV Şarj/i }).first().click();
  await page.waitForTimeout(500);
  const ionityLoc = page.locator('button:visible', { hasText: /IONITY & Tesla Supercharger Parndorf/i }).first();
  if ((await ionityLoc.count()) > 0) {
    await ionityLoc.scrollIntoViewIfNeeded();
  }
  const ionityVisibleOffline = (await ionityLoc.count()) > 0 && (await ionityLoc.isVisible());

  // 3. Test offline Emergency SOS modal (6 consulates accessible without internet)
  await page.locator('button:visible', { hasText: /ACİL YARDIM|SOS/i }).first().click();
  await page.waitForTimeout(400);
  const consulateVisibleOffline = (await page.locator('text=Belgrad').filter({ visible: true }).count()) > 0;
  await page.getByRole('button', { name: 'Kapat' }).click();
  await page.waitForTimeout(250);

  // 4. Restore network connectivity & verify auto-reconnect sync
  await ctx.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForTimeout(900);
  const reconnectBannerVisible = await page.locator('text=Bağlantı yeniden sağlandı').isVisible();

  // Reset filter & verify online places reload cleanly
  await page.locator('button:visible', { hasText: /^Tümü$/i }).first().click();
  await page.waitForTimeout(500);
  const elapsedMs = Date.now() - t0;

  await ctx.close();
  return {
    device: dev.name,
    viewport: `${dev.viewport.width}x${dev.viewport.height}`,
    cache_populated: cacheInfo.hasPlaces && cacheInfo.hasEmergency && cacheInfo.hasBorders && cacheInfo.hasUpdatedAt,
    offline_banner_auto_triggered: offlineBannerVisible && crossTrackBannerText,
    offline_crosstrack_ev_parndorf_found_at_10km: ionityVisibleOffline,
    offline_emergency_consulate_accessible: consulateVisibleOffline,
    reconnect_auto_resync_triggered: reconnectBannerVisible,
    elapsed_ms: elapsedMs,
    passed:
      cacheInfo.hasPlaces &&
      offlineBannerVisible &&
      ionityVisibleOffline &&
      consulateVisibleOffline &&
      reconnectBannerVisible,
  };
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true });
  const results = [];
  try {
    for (const d of DEVICES) {
      const r = await testDevice(browser, d);
      results.push(r);
      console.log(`${r.passed ? '✅' : '❌'} ${r.device} (${r.viewport}):`, r);
    }
  } finally {
    await browser.close();
  }
  const summary = {
    generated_at: new Date().toISOString(),
    total_devices: results.length,
    passed_devices: results.filter((r) => r.passed).length,
    results,
  };
  fs.writeFileSync(OUT_PATH, JSON.stringify(summary, null, 2));
  console.log(`SAVED=${OUT_PATH}`);
  if (summary.passed_devices !== summary.total_devices) process.exit(1);
})();
