import { expect, test } from '@playwright/test';

import { CLUJ, mockApis } from './support/mockApis.ts';

test('save a place, make it the default and find it again', async ({ page }) => {
  await mockApis(page);
  await page.goto(CLUJ.query);
  await expect(page.getByRole('heading', { level: 1, name: 'Cluj-Napoca' })).toBeVisible();

  await page.getByRole('button', { name: 'Save this place' }).click();
  await expect(page.getByRole('button', { name: 'Remove from saved places' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Set as default location' }).click();

  // The default opens when the app starts without a place in the link.
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Cluj-Napoca' })).toBeVisible();

  // Saved places are offered in search…
  await page
    .getByRole('button', { name: /Search (city or place|places)/ })
    .first()
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('group', { name: 'Saved' })).toContainText('Cluj-Napoca');
  await page.keyboard.press('Escape');

  // …and managed in Settings.
  await page.getByRole('link', { name: 'Settings' }).first().click();
  const places = page.getByRole('region', { name: 'Saved places' });
  await expect(places).toContainText('Cluj-Napoca');
  await page.getByRole('button', { name: 'Remove Cluj-Napoca from saved places' }).click();
  await expect(places).toContainText('No saved places yet');
});

test('the preferred forecast view opens on the dashboard', async ({ page }) => {
  await mockApis(page);
  await page.goto('/settings');
  await page.getByRole('radio', { name: '7 days' }).click();
  await page.goto(CLUJ.query);
  await expect(page.getByRole('tab', { name: '7 days' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('list', { name: /7-day forecast/ })).toBeVisible();
});
