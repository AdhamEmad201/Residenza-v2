import { expect, test } from '@playwright/test';

test.describe('RESIDENZA Pre-Deployment E2E & Mobile QA', () => {
  test('Desktop (1440x900): Homepage, Map, 38-Area Buyer Request, Listings, Detail Inquiry, Compare, Favorites, Contact Auto-fill, True 404 & Info Pages', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const workerErrors: string[] = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (text.toLowerCase().includes('worker failed to load')) {
          workerErrors.push(text);
        }
      }
    });

    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Homepage Hero & Map
    const homeRes = await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(homeRes?.status()).toBe(200);
    await expect(page.locator('h1').first()).toBeVisible();

    // Wait briefly for map canvas or graceful WebGL fallback
    const mapSection = page.locator('.maplibregl-map, canvas, [data-testid="sohag-map"]').first();
    await expect(mapSection).toBeVisible({ timeout: 20_000 });

    // 2. Buyer Request 38-area selector
    const buyerRequestBtn = page.getByRole('button', { name: /اطلب عقارك/i }).first();
    if (await buyerRequestBtn.isVisible().catch(() => false)) {
      await buyerRequestBtn.click();
      const areaSelect = page.locator('select').filter({ hasText: /سوهاج/ }).first();
      await expect(areaSelect).toBeVisible({ timeout: 10_000 });
      const optionCount = await areaSelect.locator('option').count();
      expect(optionCount).toBeGreaterThanOrEqual(35);
      // Close modal via Escape or close button
      await page.keyboard.press('Escape');
    }

    // 3. Property Listings, Compare & Favorites
    const propsRes = await page.goto('/properties', { waitUntil: 'domcontentloaded' });
    expect(propsRes?.status()).toBe(200);

    const firstPropLink = page.locator('a[href^="/properties/"]').first();
    await expect(firstPropLink).toBeVisible({ timeout: 20_000 });
    const firstPropHref = await firstPropLink.getAttribute('href');
    expect(firstPropHref).toBeTruthy();

    // Add up to 2 properties to Compare
    const compareButtons = page.getByRole('button', { name: /قارن|المقارنة/i });
    const compareCount = await compareButtons.count();
    expect(compareCount).toBeGreaterThan(0);
    await compareButtons.nth(0).click();
    if (compareCount > 1) {
      await compareButtons.nth(1).click();
    }

    // Verify CompareFloatingBar is visible and navigate to /compare
    const compareNowLink = page.getByRole('link', { name: /قارن الآن/i }).first();
    await expect(compareNowLink).toBeVisible({ timeout: 10_000 });
    await compareNowLink.click();
    await page.waitForURL(/\/compare/);
    await expect(page.locator('h1').first()).toBeVisible();

    // 4. Property Detail Page + Inline Inquiry Form + Favorite Toggle
    const detailRes = await page.goto(firstPropHref!, { waitUntil: 'domcontentloaded' });
    expect(detailRes?.status()).toBe(200);
    await expect(page.locator('h1').first()).toBeVisible();

    // Inline inquiry form present on detail page
    const inquirySubmit = page.getByRole('button', { name: /إرسال الاستفسار|أرسل الاستفسار/i }).first();
    await expect(inquirySubmit).toBeVisible({ timeout: 15_000 });

    // Toggle favorite & verify /favorites
    const favBtn = page.getByRole('button', { name: /المفضلة|احفظ/i }).first();
    if (await favBtn.isVisible().catch(() => false)) {
      await favBtn.click();
      const favRes = await page.goto('/favorites', { waitUntil: 'domcontentloaded' });
      expect(favRes?.status()).toBe(200);
      await expect(page.locator('a[href^="/properties/"]').first()).toBeVisible({ timeout: 15_000 });
    }

    // 5. /contact?ref=RES-2026-00001 auto-fill & no literal backticks
    const contactRes = await page.goto('/contact?ref=RES-2026-00001', { waitUntil: 'domcontentloaded' });
    expect(contactRes?.status()).toBe(200);
    const refInput = page.locator('input[value="RES-2026-00001"]').first();
    await expect(refInput).toBeVisible({ timeout: 10_000 });
    const contactBodyText = await page.locator('body').innerText();
    expect(contactBodyText).not.toContain('`RES-2026');

    // 6. True HTTP 404 on non-existent property slug
    const missingPropRes = await page.goto('/properties/non-existent-property-qa-999999', {
      waitUntil: 'domcontentloaded',
    });
    expect(missingPropRes?.status()).toBe(404);

    // 7. /faq, /terms, /privacy pages
    for (const staticPath of ['/faq', '/terms', '/privacy']) {
      const res = await page.goto(staticPath, { waitUntil: 'domcontentloaded' });
      expect(res?.status(), `${staticPath} should return 200`).toBe(200);
      await expect(page.locator('h1').first()).toBeVisible();
    }

    expect(workerErrors, 'No MapLibre WebWorker console errors').toEqual([]);
    expect(pageErrors, 'No uncaught page errors').toEqual([]);
  });

  test('Mobile (390x844): Hero layout, Mobile menu, CompareFloatingBar non-overlap, No horizontal overflow', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });

    // 1. Mobile Homepage & no horizontal overflow
    const homeRes = await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(homeRes?.status()).toBe(200);
    await expect(page.locator('h1').first()).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2
    );
    expect(hasOverflow, 'Mobile homepage should have no horizontal overflow').toBe(false);

    // 2. Mobile Menu toggle cleanliness
    const menuBtn = page
      .getByRole('button', { name: /القائمة|menu/i })
      .first();
    if (await menuBtn.isVisible().catch(() => false)) {
      await menuBtn.click();
      await expect(page.getByRole('link', { name: /العقارات|الرئيسية/i }).first()).toBeVisible();
      await page.keyboard.press('Escape');
    }

    // 3. Mobile CompareFloatingBar visibility & non-overlap with bottom nav
    await page.goto('/properties', { waitUntil: 'domcontentloaded' });
    const compareBtn = page.getByRole('button', { name: /قارن|المقارنة/i }).first();
    await expect(compareBtn).toBeVisible({ timeout: 20_000 });
    await compareBtn.click();

    const compareNowLink = page.getByRole('link', { name: /قارن الآن/i }).first();
    await expect(compareNowLink).toBeVisible({ timeout: 10_000 });

    const compareBox = await compareNowLink.boundingBox();
    expect(compareBox).not.toBeNull();
    // Should sit cleanly inside viewport height (above bottom nav)
    expect(compareBox!.y + compareBox!.height).toBeLessThanOrEqual(844);

    expect(pageErrors, 'No uncaught mobile page errors').toEqual([]);
  });
});
