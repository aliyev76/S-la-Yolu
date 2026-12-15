import { chromium } from 'playwright-core';
import fs from 'fs';
import path from 'path';

const CHROME_PATH =
  '/Users/aliyev/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const OUT_DIR = '/Users/aliyev/Documents/Startuplar/03_SilaYolu/docs/screenshots_v2';

fs.mkdirSync(OUT_DIR, { recursive: true });

async function main() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
  });

  const pageErrors = [];

  // =========================================================================
  // PART 1: ADDITIONAL VERTICAL PORTRAIT MOBILE SCREENS (390 x 844)
  // =========================================================================
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
    reducedMotion: 'reduce',
  });
  const mob = await mobileCtx.newPage();
  mob.on('pageerror', (e) => pageErrors.push(`MOBILE: ${e.message}`));

  await mob.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await mob.locator('header >> text=SILA YOLU >> visible=true').waitFor();
  await mob.waitForTimeout(2000);

  // mob_07: Quick-filtered mobile map (Helal + 20 km corridor)
  console.log('📱 Capturing mob_07_corridor_filtered.png...');
  await mob.locator('button:has-text("Helal") >> visible=true').first().click();
  await mob.waitForTimeout(800);
  await mob.screenshot({ path: path.join(OUT_DIR, 'mob_07_corridor_filtered.png') });
  // Turn off Helal filter so all places appear
  await mob.locator('button:has-text("Helal") >> visible=true').first().click();
  await mob.waitForTimeout(500);

  // mob_11: Auth Login / Register / Role Switch Modal (before login)
  console.log('📱 Capturing mob_11_auth_login.png...');
  await mob.locator('header button:has(svg.lucide-user) >> visible=true').click();
  await mob.locator('button:has-text("Yolcu Hesabı") >> visible=true').first().waitFor();
  await mob.waitForTimeout(500);
  await mob.screenshot({ path: path.join(OUT_DIR, 'mob_11_auth_login.png') });

  // Login as Traveler -> reopen Auth modal to show Profile + GDPR Account Deletion
  await mob.locator('button:has-text("Yolcu Hesabı") >> visible=true').first().click();
  await mob.waitForTimeout(900);

  console.log('📱 Capturing mob_12_profile_gdpr.png...');
  await mob.locator('header button:has(svg.lucide-user) >> visible=true').click();
  await mob.locator('text=Hesabımı Sil >> visible=true').first().waitFor();
  await mob.waitForTimeout(500);
  await mob.screenshot({ path: path.join(OUT_DIR, 'mob_12_profile_gdpr.png') });
  await mob.locator('button[aria-label="Kapat"] >> visible=true').first().click();
  await mob.waitForTimeout(400);

  // Switch to Tab 2 (Duraklar) -> open Place Detail -> capture top Hero (mob_08) and bottom Reviews/YouTube (mob_09)
  await mob.locator('nav >> visible=true').locator('button').nth(1).click();
  await mob.locator('text=İstanbul Restoran & Motel >> visible=true').first().waitFor();
  const istanbulCard = mob.locator('text=İstanbul Restoran & Motel >> visible=true').first();
  await istanbulCard.scrollIntoViewIfNeeded();
  await istanbulCard.click();
  await mob.locator('button:has-text("İndirim Kuponu Oluştur") >> visible=true').waitFor();
  await mob.waitForTimeout(600);

  console.log('📱 Capturing mob_08_place_detail_top.png...');
  await mob.screenshot({ path: path.join(OUT_DIR, 'mob_08_place_detail_top.png') });

  console.log('📱 Capturing mob_09_reviews_youtube.png...');
  await mob.evaluate(() => {
    const scrollBox = document.querySelector('div.fixed .overflow-y-auto');
    if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;
  });
  await mob.waitForTimeout(600);
  await mob.screenshot({ path: path.join(OUT_DIR, 'mob_09_reviews_youtube.png') });

  await mob.locator('button[aria-label="Kapat"] >> visible=true').first().click();
  await mob.waitForTimeout(400);

  // mob_10: Valid Border Telemetry Submission (Kapı Önü 550m -> Success)
  console.log('📱 Capturing mob_10_border_success.png...');
  await mob.locator('nav >> visible=true').locator('button').nth(2).click();
  await mob.waitForTimeout(600);
  await mob.locator('button:has-text("Bildir") >> visible=true').first().click();
  await mob.locator('text=Sınır Bekleme Süresi Bildir >> visible=true').waitFor();
  await mob.locator('button:has-text("Kapı Önü") >> visible=true').click();
  await mob.locator('button:has-text("Bekleme Süresini Gönder") >> visible=true').click();
  await mob.waitForTimeout(900);
  await mob.screenshot({ path: path.join(OUT_DIR, 'mob_10_border_success.png') });
  await mob.locator('button[aria-label="Kapat"] >> visible=true').first().click();
  await mob.waitForTimeout(400);

  // mob_13: German (DE) + Offline 50km Haversine Mode on Mobile Map
  console.log('📱 Capturing mob_13_offline_de.png...');
  await mob.locator('nav >> visible=true').locator('button').nth(0).click();
  await mob.waitForTimeout(400);
  // Click language toggle button (TR -> DE)
  await mob.locator('header button:has-text("TR") >> visible=true').click();
  await mob.waitForTimeout(400);
  // Click offline toggle button (wifi icon in header)
  await mob.locator('header button:has(svg.lucide-wifi) >> visible=true').click();
  await mob.waitForTimeout(900);
  await mob.screenshot({ path: path.join(OUT_DIR, 'mob_13_offline_de.png') });

  await mobileCtx.close();

  // =========================================================================
  // PART 2: ADDITIONAL WIDE DESKTOP SCREENS (1440 x 900)
  // =========================================================================
  const deskCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
    reducedMotion: 'reduce',
  });
  const desk = await deskCtx.newPage();
  desk.on('pageerror', (e) => pageErrors.push(`DESKTOP: ${e.message}`));

  await desk.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await desk.locator('text=İstanbul Restoran & Motel >> visible=true').first().waitFor();
  await desk.waitForTimeout(1800);

  // desk_03: Expanded 8-Border-Gates Live Telemetry Strip
  console.log('🖥️ Capturing desk_03_borders_expanded.png...');
  await desk.locator('button:has-text("8 Kapıyı Aç") >> visible=true').click();
  await desk.waitForTimeout(600);
  await desk.screenshot({ path: path.join(OUT_DIR, 'desk_03_borders_expanded.png') });
  await desk.locator('button:has-text("Daralt") >> visible=true').click();
  await desk.waitForTimeout(400);

  // desk_04: Emergency Roadside Assistance & 6 Turkish Consulates (Desktop)
  console.log('🖥️ Capturing desk_04_emergency_desktop.png...');
  await desk.locator('header button:has-text("ACİL YARDIM") >> visible=true').click();
  await desk.locator('text=AMSS 24/7 >> visible=true').waitFor();
  await desk.waitForTimeout(600);
  await desk.screenshot({ path: path.join(OUT_DIR, 'desk_04_emergency_desktop.png') });
  await desk.locator('button[aria-label="Kapat"] >> visible=true').first().click();
  await desk.waitForTimeout(400);

  // desk_05: Field Agent Onboarding Portal (Jüri Modu -> Tesis Öner)
  console.log('🖥️ Capturing desk_05_field_onboarding.png...');
  await desk.locator('header button:has(svg.lucide-graduation-cap) >> visible=true').click();
  await desk.waitForTimeout(300);
  await desk.locator('header button:has-text("Tesis Öner") >> visible=true').click();
  await desk.locator('text=Saha Ekibi Tesis Kayıt Portalı >> visible=true').waitFor();
  await desk.waitForTimeout(600);
  await desk.screenshot({ path: path.join(OUT_DIR, 'desk_05_field_onboarding.png') });

  await browser.close();

  if (pageErrors.length > 0) {
    console.error('❌ Browser runtime errors:', pageErrors);
    process.exit(1);
  }
  console.log('\n🎉 ALL 10 ADDITIONAL FULL-SHOWCASE SCREENSHOTS CAPTURED WITH ZERO ERRORS!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
