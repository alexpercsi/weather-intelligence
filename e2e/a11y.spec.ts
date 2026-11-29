import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { CLUJ, mockApis } from './support/mockApis.ts';

/** WCAG 2.1 A/AA rules. The map canvas itself is excluded: it is a WebGL drawing surface. */
async function audit(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .exclude('.maplibregl-canvas')
    .analyze();
  const violations = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    targets: violation.nodes.slice(0, 5).map((node) => node.target.join(' ')),
    detail: violation.nodes[0]?.failureSummary,
  }));
  if (violations.length > 0) {
    await test.info().attach('axe-violations', {
      body: JSON.stringify(violations, null, 2),
      contentType: 'application/json',
    });
  }
  return violations;
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme });

    test('dashboard has no WCAG A/AA violations', async ({ page }) => {
      await mockApis(page);
      await page.goto(CLUJ.query);
      await expect(
        page.getByRole('region', { name: 'Why this forecast?' }).getByRole('listitem').first(),
      ).toBeVisible();
      await page.getByRole('button', { name: /Show all hourly details/ }).click();
      expect(await audit(page)).toEqual([]);
    });

    test('empty dashboard and search dialog have no violations', async ({ page }) => {
      await mockApis(page);
      await page.goto('/');
      expect(await audit(page)).toEqual([]);
      await page
        .getByRole('button', { name: /Search (city or place|places)/ })
        .first()
        .click();
      await page.getByRole('dialog').getByRole('combobox').fill('Cluj');
      await expect(page.getByRole('option', { name: /Cluj-Napoca/ }).first()).toBeVisible();
      expect(await audit(page)).toEqual([]);
    });

    test('map page has no violations', async ({ page }) => {
      await mockApis(page);
      await page.goto(`/map${CLUJ.query.slice(1)}`);
      await expect(page.getByRole('region', { name: /Weather at/ })).toBeVisible();
      expect(await audit(page)).toEqual([]);
    });

    test('settings page has no violations', async ({ page }) => {
      await mockApis(page);
      await page.goto('/settings');
      expect(await audit(page)).toEqual([]);
    });
  });
}
