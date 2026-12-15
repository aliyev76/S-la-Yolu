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
  // PART 1: TRUE VERTICAL PORTRAIT MOBILE SHOWCASE (390 x 844)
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

  console.log('📱 1. Capturing Vertical Portrait Mobile Map (390x844, Balkan Corridor Focus)...');
  await mob.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await mob.locator('header >> text=SILA YOLU >> visible=true').waitFor();
  await mob.waitForTimeout(2500);
  await mob.screenshot({ path: path.join(OUT_DIR, 'mob_01_map.png') });

  // 2. Switch to Mobile Tab 2: Duraklar & Filtre
  console.log('📱 2. Capturing Vertical Mobile Stops, All Countries & Full Category Labels...');
  await mob.locator('nav >> visible=true').locator('button').nth(1).click();
  await mob.locator('text=İstanbul Restoran & Motel >> visible=true').first().waitFor();
  await mob.waitForTimeout(700);
  await mob.screenshot({ path: path.join(OUT_DIR, 'mob_02_places_sheet.png') });

  // 3. Login as Traveler -> Open Place Detail -> Generate QR -> Redeem with Ephemeral Merchant Token (verify Traveler session NOT overwritten!)
  await mob.locator('header button:has(svg.lucide-user) >> visible=true').click();
  await mob.locator('button:has-text("Yolcu Hesabı") >> visible=true').first().waitFor();
  await mob.locator('button:has-text("Yolcu Hesabı") >> visible=true').first().click();
  await mob.waitForTimeout(900);

  const istanbulCard = mob.locator('text=İstanbul Restoran & Motel >> visible=true').first();
  await istanbulCard.scrollIntoViewIfNeeded();
  await istanbulCard.click();

  await mob.locator('button:has-text("İndirim Kuponu Oluştur") >> visible=true').waitFor();
  await mob.locator('button:has-text("İndirim Kuponu Oluştur") >> visible=true').click();
  await mob.locator('text=Kupon Kodu: >> visible=true').waitFor();

  // Click Merchant Verify button and assert active session stayed TRAVELER!
  await mob.locator('button:has-text("İşletme Kasasında Doğrula") >> visible=true').click();
  await mob.locator('text=başarıyla uygulandı >> visible=true').waitFor();

  const storedUserAfterRedeem = await mob.evaluate(() =>
    JSON.parse(localStorage.getItem('silayolu_auth_user') || '{}')
  );
  if (storedUserAfterRedeem.role !== 'TRAVELER') {
    throw new Error(`Session overwrite regression! Expected TRAVELER, got ${storedUserAfterRedeem.role}`);
  }
  console.log('   ✓ Verified Traveler session preserved after Merchant QR redemption!');

  // Scroll cleanly inside PlaceDetailModal so QR Code + Countdown + Video Preview are 100% visible!
  await mob.evaluate(() => {
    const scrollBox = document.querySelector('div.fixed .overflow-y-auto');
    if (scrollBox) scrollBox.scrollTop = 335;
  });
  await mob.waitForTimeout(700);
  await mob.screenshot({ path: path.join(OUT_DIR, 'mob_03_place_detail_qr.png') });
  console.log('📱 3. Captured Uncropped Vertical Mobile QR Voucher + Video Preview!');

  await mob.locator('button[aria-label="Kapat"] >> visible=true').click();
  await mob.waitForTimeout(400);

  // 4. Switch to Mobile Tab 3: Sınırlar -> Capture Live Borders + Trigger Turkish 5km Geofence Warning
  console.log('📱 4. Capturing Vertical Mobile Live Borders & Turkish Geofence Warning...');
  await mob.locator('nav >> visible=true').locator('button').nth(2).click();
  await mob.waitForTimeout(700);
  await mob.screenshot({ path: path.join(OUT_DIR, 'mob_04_borders_sheet.png') });

  await mob.locator('button:has-text("Bildir") >> visible=true').first().click();
  await mob.locator('text=Sınır Bekleme Süresi Bildir >> visible=true').waitFor();
  await mob.locator('button:has-text("Uzaktan (12,5 km)") >> visible=true').click();
  await mob.locator('button:has-text("Bekleme Süresini Gönder") >> visible=true').click();
  await mob.locator('text=uzaklıktasınız >> visible=true').waitFor();
  await mob.waitForTimeout(500);
  await mob.screenshot({ path: path.join(OUT_DIR, 'mob_05_border_geofence_tr.png') });

  await mob.locator('button[aria-label="Kapat"] >> visible=true').click();
  await mob.waitForTimeout(400);

  // 5. Open Mobile SOS Emergency Modal & Scroll Gently So Full Consulate Call Button Shows Uncropped
  console.log('📱 5. Capturing Uncropped Vertical Mobile SOS Emergency & Consulates...');
  await mob.locator('header button:has-text("SOS") >> visible=true').click();
  await mob.locator('text=Acil Yol Yardımı ve T.C. Konsolosluklar >> visible=true').waitFor();
  await mob.locator('text=AMSS 24/7 >> visible=true').waitFor();
  await mob.evaluate(() => {
    const modalScroll = document.querySelector('div.fixed > div.overflow-y-auto');
    if (modalScroll) modalScroll.scrollTop = 150;
  });
  await mob.waitForTimeout(600);
  await mob.screenshot({ path: path.join(OUT_DIR, 'mob_06_emergency_tr.png') });

  await mobileCtx.close();

  // =========================================================================
  // PART 2: WIDE DESKTOP / IN-VEHICLE COCKPIT SHOWCASE (1440 x 900)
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

  console.log('🖥️ 6. Capturing Wide Desktop Cockpit (1440x900)...');
  await desk.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await desk.locator('text=İstanbul Restoran & Motel >> visible=true').first().waitFor();
  await desk.waitForTimeout(2500);
  await desk.screenshot({ path: path.join(OUT_DIR, 'desk_01_cockpit.png') });

  console.log('🖥️ 7. Capturing Desktop Admin Moderation Center (Full Uncropped SILA YOLU Logo)...');
  await desk.locator('header button:has(svg.lucide-graduation-cap) >> visible=true').click();
  await desk.waitForTimeout(300);
  await desk.locator('header button:has(svg.lucide-shield-check) >> visible=true').click();
  await desk.locator('text=Yönetim ve Onay Merkezi >> visible=true').waitFor();
  await desk.locator('button:has-text("Yönetici Hesabına Geç") >> visible=true').click();
  await desk.locator('text=Onay Bekleyen Yeni Tesisler >> visible=true').waitFor();
  await desk.waitForTimeout(700);
  await desk.screenshot({ path: path.join(OUT_DIR, 'desk_02_admin_moderation.png') });

  await browser.close();

  if (pageErrors.length > 0) {
    console.error('❌ Browser runtime errors:', pageErrors);
    process.exit(1);
  }
  console.log('\n🎉 ALL 8 UNCROPPED PORTRAIT MOBILE & WIDE COCKPIT SCREENSHOTS VERIFIED WITH ZERO ERRORS!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
