import { expect, test } from '@playwright/test';

import { mockApis } from './support/mockApis.ts';

test('map shows layer controls, legend and time, and switches layers', async ({ page }) => {
  await mockApis(page);
  await page.goto('/map');

  await expect(page.getByRole('application', { name: /Weather map/ })).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Forecast time' })).toBeVisible();
  await expect(page.getByRole('img', { name: /Colour scale for temperature/ })).toBeVisible();

  await page.getByRole('radio', { name: /Wind/ }).click();
  await expect(page).toHaveURL(/layer=wind/);
  await expect(page.getByRole('img', { name: /Colour scale for wind/ })).toBeVisible();
});

test('the time slider steps through valid times', async ({ page }) => {
  await mockApis(page);
  await page.goto('/map');
  const slider = page.getByRole('slider', { name: 'Forecast time' });
  const before = await slider.getAttribute('aria-valuetext');
  await page.getByRole('button', { name: 'Next time step' }).click();
  await expect(slider).not.toHaveAttribute('aria-valuetext', before ?? '');
});

test('clicking the map selects a point and shows its forecast', async ({ page }) => {
  await mockApis(page);
  await page.goto('/map');
  const map = page.getByRole('application', { name: /Weather map/ });
  await expect(map).toBeVisible();
  await page.waitForTimeout(500); // let MapLibre finish its first render
  await map.click({ position: { x: 200, y: 300 } });

  await expect(page).toHaveURL(/lat=.*lon=/);
  const panel = page.getByRole('region', { name: /Weather at/ });
  await expect(panel.getByRole('heading', { name: 'Cluj-Napoca' })).toBeVisible();
  await expect(panel.getByText('Temperature')).toBeVisible();
  await expect(panel.getByText('Humidity')).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Full forecast' })).toBeVisible();

  await panel.getByRole('button', { name: 'Close point details' }).click();
  await expect(panel).toBeHidden();
});

test('a map data outage is reported while the rest of the map keeps working', async ({ page }) => {
  const calls = await mockApis(page);
  await page.goto('/map');
  await expect(page.getByRole('alert')).toContainText('could not be loaded', { timeout: 20_000 });
  expect(calls.mapData).toBeGreaterThan(0);
  await expect(page.getByRole('slider', { name: 'Forecast time' })).toBeVisible();
});
