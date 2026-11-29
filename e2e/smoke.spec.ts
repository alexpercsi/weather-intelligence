import { expect, test } from '@playwright/test';

import { CLUJ, mockApis } from './support/mockApis.ts';

test('search for a place and see its forecast', async ({ page }) => {
  const calls = await mockApis(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Choose a location' })).toBeVisible();

  await page
    .getByRole('button', { name: /Search (city or place|places)/ })
    .first()
    .click();
  await page.getByRole('dialog').getByRole('combobox').fill('Cluj');
  await page
    .getByRole('option', { name: /Cluj-Napoca/ })
    .first()
    .click();

  await expect(page.getByRole('heading', { level: 1, name: 'Cluj-Napoca' })).toBeVisible();
  await expect(page.getByText('Now · model estimate')).toBeVisible();
  await expect(page.getByText('Overcast').first()).toBeVisible();
  await expect(page.getByRole('list', { name: /Next 48 hours/ })).toBeVisible();
  expect(calls.nominatim).toBe(0); // type-ahead never touches Nominatim
  await expect(page).toHaveURL(/lat=46\.7667.*name=Cluj-Napoca/);
});

test('full search uses Nominatim only on request', async ({ page }) => {
  const calls = await mockApis(page);
  await page.goto('/');
  await page
    .getByRole('button', { name: /Search (city or place|places)/ })
    .first()
    .click();
  await page.getByRole('dialog').getByRole('combobox').fill('Cluj-Napoca');
  await expect(page.getByRole('option', { name: /Cluj-Napoca/ }).first()).toBeVisible();
  expect(calls.nominatim).toBe(0);

  await page.getByRole('option', { name: /Search all places/ }).click();
  await expect(
    page
      .getByText('Cluj Metropolitan Area')
      .or(page.getByRole('option', { name: /Cluj-Napoca.*Cluj, Romania/ }).last()),
  ).toBeVisible();
  expect(calls.nominatim).toBe(1);
});

test('changing units converts without downloading again', async ({ page }) => {
  const calls = await mockApis(page);
  await page.goto(CLUJ.query);
  await expect(page.getByText('3°C').first()).toBeVisible();
  const forecastRequests = calls.forecast;

  // Navigate in-app (no reload), as a user would.
  await page.getByRole('link', { name: 'Settings' }).first().click();
  await page.getByRole('radio', { name: 'Fahrenheit (°F)' }).click();
  await page
    .getByRole('link', { name: /Dashboard/ })
    .first()
    .click();

  await expect(page.getByText('37°F').first()).toBeVisible();
  expect(calls.forecast).toBe(forecastRequests);
});

test('theme choice survives a reload', async ({ page }) => {
  await mockApis(page);
  await page.goto('/settings');
  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('a forecast outage shows an error but the app stays usable', async ({ page }) => {
  await mockApis(page, { forecastStatus: 503 });
  await page.goto(CLUJ.query);
  await expect(page.getByRole('alert')).toContainText('The forecast service returned an error', {
    timeout: 15_000,
  });
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await page.getByRole('link', { name: 'Settings' }).first().click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
});

test('pressing Enter picks the first suggestion, not a full search', async ({ page }) => {
  const calls = await mockApis(page);
  await page.goto('/');
  await page.keyboard.press('/');
  const input = page.getByRole('dialog').getByRole('combobox');
  await input.fill('Cluj');
  await expect(page.getByRole('option', { name: /Cluj-Napoca/ }).first()).toBeVisible();
  await input.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Cluj-Napoca' })).toBeVisible();
  expect(calls.nominatim).toBe(0);
});

test('insights explain the forecast with evidence and labelled confidence', async ({ page }) => {
  await mockApis(page);
  await page.goto(CLUJ.query);
  const insights = page.getByRole('region', { name: 'Why this forecast?' });
  await expect(insights).toBeVisible();
  const firstCard = insights.getByRole('listitem').first();
  await expect(firstCard).toBeVisible();
  await expect(firstCard.getByText(/confidence/)).toBeVisible();
  await firstCard.getByText(/^Based on \d+ forecast value/).click();
  await expect(firstCard.getByRole('definition').first()).toBeVisible();
  await expect(insights.getByText(/ECMWF IFS ensemble \(0\.25°\), 51/)).toBeVisible();
});

test('when refreshing fails, the saved forecast stays visible and is flagged', async ({ page }) => {
  await mockApis(page);
  await page.goto(CLUJ.query);
  await expect(page.getByText('3°C').first()).toBeVisible();
  // The query cache is written to localStorage shortly after data arrives.
  await page.waitForFunction(() => localStorage.getItem('wi:query-cache')?.includes('forecast'));

  // Later, the forecast service is unreachable.
  await page.clock.fastForward('15:00');
  await page.unroute('https://api.open-meteo.com/v1/forecast**');
  await page.route('https://api.open-meteo.com/v1/forecast**', (route) => route.abort('failed'));
  await page.reload();

  await expect(page.getByRole('heading', { level: 1, name: 'Cluj-Napoca' })).toBeVisible();
  await expect(page.getByText('3°C').first()).toBeVisible();
  await expect(page.getByText('Not refreshed: showing saved data')).toBeVisible({
    timeout: 20_000,
  });
});
