import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';

const SCREENSHOTS_DIR = path.join(__dirname, 'screenshots');

function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
}

function createSolidPng(width: number, height: number, r: number, g: number, b: number): Buffer {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  function crc32(buf: Buffer): number {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function chunk(type: string, data: Buffer): Buffer {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowSize = 1 + width * 3;
  const raw = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y++) {
    const offset = y * rowSize;
    raw[offset] = 0;
    for (let x = 0; x < width; x++) {
      const px = offset + 1 + x * 3;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
    }
  }

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

async function saveShot(page: Page, filename: string): Promise<string> {
  ensureDir(SCREENSHOTS_DIR);
  const fullPath = path.join(SCREENSHOTS_DIR, filename);
  await page.screenshot({ path: fullPath, fullPage: false });
  return fullPath;
}

test('Staging full E2E smoke test', async ({ page, context }) => {
  ensureDir(SCREENSHOTS_DIR);
  const ts = Date.now();
  const testEmail = `test_co_${ts}@residenza.eg`;
  const testPhone = `010${String(ts).slice(-8)}`;
  const testPass = 'TestPass2026!';
  const companySlug = `test-co-${ts}`;
  const propTitle = `[TEST] شقة تجريبية ${ts}`;
  const buyerName = `[TEST] مشتري تجريبي ${ts}`;

  const testPngPath = path.join(SCREENSHOTS_DIR, '_test-upload.png');
  fs.writeFileSync(testPngPath, createSolidPng(640, 480, 159, 119, 83));

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const httpErrors: string[] = [];
  const stepResults: Array<{ step: string; status: 'PASS' | 'FAIL'; detail?: string }> = [];
  const savedShots: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('response', (res) => {
    const status = res.status();
    if (status >= 500 || (status >= 400 && res.url().includes('/api/'))) {
      httpErrors.push(`${status} ${res.request().method()} ${res.url()}`);
    }
  });

  const runStep = async (name: string, fn: () => Promise<void>) => {
    try {
      await fn();
      stepResults.push({ step: name, status: 'PASS' });
      console.log(`PASS: ${name}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      stepResults.push({ step: name, status: 'FAIL', detail: msg });
      console.error(`FAIL: ${name} -> ${msg}`);
      try {
        const failShot = await saveShot(page, `FAIL-${ts}-${stepResults.length}.png`);
        savedShots.push(failShot);
      } catch {
        // ignore screenshot failure
      }
      throw err;
    }
  };

  try {
    // 1. Public & Map
    await runStep('1. Public Homepage, Map Modes, Area Filter, Pin Preview & Buyer Request', async () => {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      const mapContainer = page.locator('.residenza-map-container').first();
      await expect(mapContainer).toBeVisible();
      await expect(mapContainer.locator('.maplibregl-canvas')).toBeVisible();
      await page.waitForTimeout(2000);

      // Switch map modes
      await mapContainer.getByRole('button', { name: 'شوارع وأحياء' }).click();
      await page.waitForTimeout(1200);
      await mapContainer.getByRole('button', { name: 'ليلي' }).click();
      await page.waitForTimeout(1200);
      await mapContainer.getByRole('button', { name: 'قمر صناعي' }).click();
      await page.waitForTimeout(1500);
      savedShots.push(await saveShot(page, '01-home-map-satellite.png'));

      // Check markers & area filter
      const markers = mapContainer.locator('.maplibregl-marker');
      const markerCount = await markers.count();
      expect(markerCount).toBeGreaterThan(0);

      const areaButtons = mapContainer.locator('button').filter({ hasText: /\(\d+\)/ });
      if ((await areaButtons.count()) > 1) {
        await areaButtons.nth(1).click();
        await page.waitForTimeout(800);
        await mapContainer.getByRole('button', { name: /^الكل/ }).click();
        await page.waitForTimeout(800);
      }

      // Click first pin to open floating preview card
      await markers.first().click({ force: true });
      await expect(mapContainer.getByRole('link', { name: /التفاصيل/ })).toBeVisible();
      savedShots.push(await saveShot(page, '02-map-pin-preview.png'));

      // Submit "اطلب عقارك" buyer request
      await page.getByRole('button', { name: /اطلب عقارك الآن/ }).click();
      const dialog = page.getByRole('dialog', { name: 'نموذج اطلب عقارك' });
      await expect(dialog).toBeVisible();
      await dialog.getByPlaceholder('مثال: أحمد محمود').fill(buyerName);
      await dialog.getByPlaceholder('010xxxxxxxx').fill('01012345678');
      await dialog.locator('button[type="submit"]').click();
      await expect(dialog.getByText('✓')).toBeVisible();
      await dialog.getByRole('button', { name: 'حسناً' }).click();
    });

    // 2. Company Storefront
    await runStep('2. Register Company, Branding, Project & Public Storefront', async () => {
      await page.goto('/register', { waitUntil: 'domcontentloaded' });
      await page.getByRole('button', { name: /شركة عقارية/ }).click();
      await page.getByPlaceholder('مثال: شركة النخبة للتطوير العقاري بسوهاج').fill(`شركة اختبار سوهاج ${ts}`);
      await page.getByPlaceholder('أدخل الاسم الثلاثي بالعربية').fill('مدير شركة الاختبار');
      await page.getByPlaceholder('name@example.com').fill(testEmail);
      await page.getByPlaceholder('010xxxxxxxx').fill(testPhone);
      await page.getByPlaceholder('اتركه فارغاً لاستخدام رقم الهاتف نفسه').fill(testPhone);
      await page.locator('input[type="password"]').nth(0).fill(testPass);
      await page.locator('input[type="password"]').nth(1).fill(testPass);
      await page.locator('button[type="submit"]').click();
      await page.waitForURL((url) => url.pathname === '/', { timeout: 25_000 });

      await page.goto('/dashboard/company', { waitUntil: 'domcontentloaded' });
      await expect(page.getByText('هوية الشركة والمتجر العقاري المخصص')).toBeVisible();

      // Fill company form (first form)
      const companyForm = page.locator('form').first();
      const textInputs = companyForm.locator('input[type="text"], input:not([type])');
      await textInputs.nth(0).fill(`شركة اختبار سوهاج ${ts}`);
      await textInputs.nth(1).fill(companySlug);
      await companyForm.locator('textarea').first().fill('شركة تطوير عقاري تجريبية متخصصة في سوهاج الجديدة.');
      await companyForm.locator('button[type="submit"]').click();
      await expect(page.getByText(/تم حفظ هوية الشركة|بنجاح/)).toBeVisible();

      // Fill project form (second form)
      const projectForm = page.locator('form').nth(1);
      await projectForm.getByPlaceholder('مثال: كمبوند ريزيدنزا الكوامل').fill(`كمبوند النخيل التجريبي ${ts}`);
      await projectForm.getByPlaceholder('مثال: مدينة سوهاج الجديدة - الحي الثاني').fill('سوهاج الجديدة');
      await projectForm.getByPlaceholder(/مشروع سكني متكامل/).fill('مشروع سكني تجريبي متكامل الخدمات في سوهاج الجديدة.');
      await projectForm.getByRole('button', { name: /\+ إضافة المشروع/ }).click();
      await expect(page.getByText(`كمبوند النخيل التجريبي ${ts}`)).toBeVisible();
      savedShots.push(await saveShot(page, '03-company-dashboard.png'));

      // Verify public storefront
      await page.goto(`/companies/${companySlug}`, { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('heading', { name: `شركة اختبار سوهاج ${ts}` })).toBeVisible();
      await page.getByRole('button', { name: /المشاريع والكمبوندات/ }).click();
      await expect(page.getByText(`كمبوند النخيل التجريبي ${ts}`).first()).toBeVisible();
      savedShots.push(await saveShot(page, '04-company-storefront.png'));
    });

    // 3. Property + Installments + Map Picker + Image Upload
    let createdPropEditUrl = '';
    await runStep('3. Create Sale Property (Both Cash & Installments + Map Picker + Image)', async () => {
      await page.goto('/portal/properties/new', { waitUntil: 'domcontentloaded' });
      await expect(page.getByText('بيانات التصنيف العقاري')).toBeVisible();

      // Select category & location (first real option)
      const selects = page.locator('select');
      await selects.nth(0).selectOption({ index: 1 });
      await selects.nth(1).selectOption({ index: 1 });

      await page.getByPlaceholder('مثال: شقة فاخرة بإطلالة مفتوحة في مدينة سوهاج الجديدة').fill(propTitle);
      await page.getByPlaceholder('مثال: مدينة سوهاج الجديدة — الحي الأول — بجوار الجامعة').fill('سوهاج الجديدة — الحي الأول — قطعة 12');

      // Payment option = both ('كاش أو تقسيط')
      await page.getByRole('button', { name: 'كاش أو تقسيط' }).click();
      await page.getByPlaceholder('مثال: 2500000').fill('3500000');
      await page.getByPlaceholder('مثال: 2950000').fill('3000000');
      await page.getByPlaceholder('مثال: 350000 أو 0').fill('500000');
      await page.getByPlaceholder('مثال: 5').fill('5');

      // Engineering specs & description
      await page.getByPlaceholder('مثال: 185').fill('165');
      await page.getByRole('spinbutton', { name: 'عدد غرف النوم' }).fill('3');
      await page.getByRole('spinbutton', { name: 'عدد الحمامات' }).fill('2');
      await page.locator('#prop-desc-ar').fill('شقة تجريبية فاخرة في سوهاج الجديدة بإطلالة مفتوحة وتشطيب سوبر لوكس مع خطة تقسيط مرنة.');

      // Map picker: open accordion, click quick jump & click map canvas
      await page.getByRole('button', { name: /تحديد الموقع على الخريطة/ }).click();
      const mapContainer = page.locator('.residenza-map-container').first();
      await expect(mapContainer.locator('.maplibregl-canvas')).toBeVisible({ timeout: 20_000 });
      await mapContainer.getByRole('button', { name: 'سوهاج الجديدة' }).click();
      await page.waitForTimeout(800);
      const canvas = mapContainer.locator('.maplibregl-canvas');
      const box = await canvas.boundingBox();
      if (box) {
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      }

      // Submit property for review
      await page.getByRole('button', { name: 'حفظ وإرسال للمراجعة' }).click();
      await page.waitForURL(/\/portal\/properties\/\d+\/edit/, { timeout: 30_000 });
      createdPropEditUrl = page.url();

      // Upload test PNG image
      const imageInput = page.locator('#property-images-input');
      await imageInput.setInputFiles(testPngPath);
      await page.getByRole('button', { name: /رفع الصور/ }).click();
      await expect(page.locator('img[src*="/storage/"]').first()).toBeVisible({ timeout: 25_000 });
      savedShots.push(await saveShot(page, '05-portal-property-created.png'));
    });

    // 4. Admin Approval & Leads
    let createdPropSlug = '';
    await runStep('4. Admin Login, KPIs, Property Approval & Buyer Request Check', async () => {
      await context.clearCookies();
      await page.evaluate(() => localStorage.clear());

      await page.goto('/login', { waitUntil: 'domcontentloaded' });
      await page.locator('input[name="email"]').fill(process.env.ADMIN_EMAIL || 'adhammemadd201@gmail.com');
      await page.locator('input[name="password"]').fill(process.env.ADMIN_PASSWORD || 'Aa2012002@');
      await page.locator('button[type="submit"]').click();
      await page.waitForURL((url) => url.pathname === '/', { timeout: 25_000 });

      await page.goto('/admin', { waitUntil: 'domcontentloaded' });
      await expect(page.getByText(/لوحة التحكم|طابور المراجعة/)).toBeVisible();
      await page.waitForTimeout(1000);
      savedShots.push(await saveShot(page, '06-admin-dashboard.png'));

      await page.goto('/admin/properties', { waitUntil: 'domcontentloaded' });
      await expect(page.getByText(propTitle).first()).toBeVisible({ timeout: 20_000 });
      const propCard = page.locator('div.rounded-3xl, tr, article').filter({ hasText: propTitle }).filter({
        has: page.getByRole('button', { name: /قبول ونشر|اعتماد|موافقة/ }),
      }).first();
      await propCard.getByRole('button', { name: /قبول ونشر|اعتماد|موافقة/ }).first().click();
      await expect(page.getByText(/تم تحديث حالة العقار/).first()).toBeVisible({ timeout: 20_000 });

      await page.goto('/admin/leads-reports', { waitUntil: 'domcontentloaded' });
      await expect(page.getByText(buyerName).first()).toBeVisible({ timeout: 20_000 });
      savedShots.push(await saveShot(page, '07-admin-leads.png'));
    });

    // 5. Public Listing, Detail, Poster & Mobile
    await runStep('5. Public Listing, Property Detail, Posters & Mobile Layout', async () => {
      await page.goto('/properties', { waitUntil: 'domcontentloaded' });
      const propLink = page.locator('a').filter({ hasText: propTitle }).first();
      await expect(propLink).toBeVisible({ timeout: 20_000 });
      const href = await propLink.getAttribute('href');
      createdPropSlug = href || '';
      await propLink.click();
      await page.waitForURL(/\/properties\//, { timeout: 20_000 });

      await expect(page.getByText('خطة السداد').first()).toBeVisible();
      await expect(page.locator('a[href*="wa.me/"]').first()).toBeVisible();
      savedShots.push(await saveShot(page, '08-property-detail.png'));

      // Verify on homepage map
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.residenza-map-container .maplibregl-marker').first()).toBeVisible();

      // Log back in as company user & open PropertyPosterModal
      await context.clearCookies();
      await page.evaluate(() => localStorage.clear());
      await page.goto('/login', { waitUntil: 'domcontentloaded' });
      await page.locator('input[name="email"]').fill(testEmail);
      await page.locator('input[name="password"]').fill(testPass);
      await page.locator('button[type="submit"]').click();
      await page.waitForURL((url) => url.pathname === '/', { timeout: 25_000 });

      await page.goto('/portal', { waitUntil: 'domcontentloaded' });
      const row = page.locator('div, article').filter({ hasText: propTitle }).filter({
        has: page.getByRole('button', { name: 'تحميل بوستر للنشر' }),
      }).first();
      await row.getByRole('button', { name: 'تحميل بوستر للنشر' }).click();

      const posterDialog = page.getByRole('dialog', { name: 'تحميل بوستر للنشر' });
      await expect(posterDialog).toBeVisible();
      await page.waitForTimeout(800);
      savedShots.push(await saveShot(page, '09-poster-story.png'));

      await posterDialog.getByRole('button', { name: /بوست فيسبوك/ }).click();
      await page.waitForTimeout(800);
      savedShots.push(await saveShot(page, '10-poster-square.png'));

      // Mobile viewport check
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1500);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      expect(overflow).toBe(false);
      savedShots.push(await saveShot(page, '11-mobile-home.png'));

      console.log(`Created property edit URL: ${createdPropEditUrl}, slug: ${createdPropSlug}`);
    });

    // 6. Compare, Favorites, Contact ?ref Auto-fill, True HTTP 404 & Info Pages
    await runStep('6. Compare, Favorites, Contact Auto-fill, True 404 & Static Pages', async () => {
      await page.setViewportSize({ width: 1440, height: 900 });

      // Contact ?ref= auto-fill & no literal backticks
      const contactRes = await page.goto('/contact?ref=RES-2026-00001', { waitUntil: 'domcontentloaded' });
      expect(contactRes?.status()).toBe(200);
      await expect(page.locator('input[value="RES-2026-00001"]').first()).toBeVisible({ timeout: 10_000 });
      const contactText = await page.locator('body').innerText();
      expect(contactText).not.toContain('`RES-2026');

      // True HTTP 404 on non-existent property
      const missingRes = await page.goto('/properties/non-existent-property-smoke-999999', {
        waitUntil: 'domcontentloaded',
      });
      expect(missingRes?.status()).toBe(404);

      // Static pages (/faq, /terms, /privacy, /favorites, /compare)
      for (const route of ['/faq', '/terms', '/privacy', '/favorites', '/compare']) {
        const res = await page.goto(route, { waitUntil: 'domcontentloaded' });
        expect(res?.status(), `${route} should return 200`).toBe(200);
        await expect(page.locator('h1').first()).toBeVisible();
      }
    });
  } finally {
    console.log('\n=== STAGING E2E SUMMARY ===');
    console.table(stepResults);
    console.log('Saved screenshots:', savedShots);
    console.log('Console errors:', consoleErrors.length, consoleErrors.slice(0, 10));
    console.log('Page errors:', pageErrors.length, pageErrors.slice(0, 10));
    console.log('HTTP >=400 API/500 errors:', httpErrors.length, httpErrors.slice(0, 10));
  }
});
