import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { width: 320, height: 640, name: '320px' },
  { width: 375, height: 812, name: '375px' },
  { width: 768, height: 1024, name: '768px' },
  { width: 1024, height: 768, name: '1024px' },
  { width: 1440, height: 900, name: '1440px' },
] as const;

test.describe('FileSure Company Story Dashboard E2E', () => {
  for (const vp of VIEWPORTS) {
    test(`renders cleanly with zero horizontal overflow at ${vp.name}`, async ({ page }) => {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      page.on('pageerror', (err) => {
        pageErrors.push(err.message);
      });
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          const url = msg.location().url ?? '';
          const text = msg.text();
          const isOfflineFont =
            url.startsWith('https://fonts.') || text.includes('ERR_NAME_NOT_RESOLVED');
          if (!isOfflineFont) {
            consoleErrors.push(text);
          }
        }
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');

      await expect(
        page.getByRole('heading', { name: 'Tarangini Packaging Private Limited' }),
      ).toBeVisible();

      // Verify both Recharts SVG charts render with real positive dimensions
      const chartContainers = page.locator('.recharts-responsive-container svg');
      await expect(chartContainers).toHaveCount(2);
      const revBox = await chartContainers.nth(0).boundingBox();
      const profBox = await chartContainers.nth(1).boundingBox();
      expect(revBox?.width ?? 0).toBeGreaterThan(150);
      expect(revBox?.height ?? 0).toBeGreaterThan(150);
      expect(profBox?.width ?? 0).toBeGreaterThan(150);
      expect(profBox?.height ?? 0).toBeGreaterThan(150);

      // Verify no page-level horizontal overflow
      const hasOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth;
      });
      expect(hasOverflow).toBe(false);
      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);

      if (vp.width === 1440) {
        await page.screenshot({
          path: 'screenshots/desktop-1440.png',
          fullPage: true,
        });
      }
      if (vp.width === 375) {
        await page.screenshot({
          path: 'screenshots/mobile-375.png',
          fullPage: true,
        });
      }
    });
  }

  test('supports interactive hypothetical toggle, journey disclosure, diagnostics, explorer, empty & invalid states', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // Keyboard focus skip link check
    await page.keyboard.press('Tab');
    const focusedText = await page.evaluate(() => document.activeElement?.textContent ?? '');
    expect(focusedText).toContain('Skip to main content');

    // Toggle hypothetical comparison
    await page
      .getByRole('button', { name: /Compare Unverified FY 2023–24 Crores Hypothesis/i })
      .click();
    await expect(page.getByText(/UNVERIFIED · REPORTED DATA PRESERVED/i)).toBeVisible();

    // Expand FY 2021-22 in Company Journey
    const journey = page.getByRole('region', { name: 'Year-by-Year Company Journey' });
    await journey.getByRole('button', { name: /FY 2021–22/i }).click();
    await expect(journey.getByText(/Original accounts \(FY 2021–22\) — superseded/i)).toBeVisible();

    // Expand diagnostic in Data Quality Register
    const quality = page.getByRole('region', { name: /Data Quality & Transparency Register/i });
    await quality.getByRole('button', { name: /Potential loan chronology conflict/i }).click();
    await expect(quality.getByText(/No explicit loan or charge ID links them/i)).toBeVisible();

    // Empty dataset state screenshot
    await page.getByRole('button', { name: /Load Custom JSON/i }).click();
    await page.getByLabel(/Or paste raw JSON/i).fill(
      JSON.stringify({
        company: 'Empty State Packaging Private Limited',
        filings: [],
      }),
    );
    await page.getByRole('button', { name: /Analyze Pasted JSON/i }).click();
    await expect(
      page.getByRole('heading', { name: /No Filing Records Available for Empty State Packaging/i }),
    ).toBeVisible();
    await page.screenshot({
      path: 'screenshots/empty-state.png',
      fullPage: true,
    });

    // Invalid JSON state screenshot
    await page.getByRole('button', { name: /Load Custom JSON/i }).click();
    await page.getByLabel(/Or paste raw JSON/i).fill('{ "company": "Broken", ');
    await page.getByRole('button', { name: /Analyze Pasted JSON/i }).click();
    await expect(page.getByRole('alert')).toContainText(/Unable to Parse Company Dataset/i);
    await page.screenshot({
      path: 'screenshots/invalid-input.png',
      fullPage: true,
    });

    // Test large synthetic dataset (1,200 filings) via custom JSON loader
    const largeFilings = Array.from({ length: 1200 }, (_, i) => ({
      id: `L${1000 + i}`,
      form: 'Annual return',
      filed: `2024-02-${String((i % 28) + 1).padStart(2, '0')}`,
      financial_year: '2022-23',
      shareholders: 4,
    }));

    await page.getByRole('button', { name: /Load Custom JSON/i }).click();
    await page.getByLabel(/Or paste raw JSON/i).fill(
      JSON.stringify({
        company: 'Large Synthetic Enterprise With Extended Corporate Title Private Limited',
        filings: largeFilings,
      }),
    );
    await page.getByRole('button', { name: /Analyze Pasted JSON/i }).click();

    await expect(
      page.getByRole('heading', {
        name: /Large Synthetic Enterprise With Extended Corporate Title Private Limited/i,
      }),
    ).toBeVisible();
    await expect(page.getByText(/Showing 1200 of 1200 canonical records/i)).toBeVisible();

    // Verify no overflow even with very long company name at 320px
    await page.setViewportSize({ width: 320, height: 640 });
    const overflowLongName = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflowLongName).toBe(false);

    // Reset back to sample
    await page.getByRole('button', { name: /Reset to Sample/i }).click();
    await expect(
      page.getByRole('heading', { name: 'Tarangini Packaging Private Limited' }),
    ).toBeVisible();
  });
});
