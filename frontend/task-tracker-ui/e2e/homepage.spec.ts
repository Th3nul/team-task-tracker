import { test, expect } from '@playwright/test';

test('Homepage redirects guests to login', async ({ page }) => {

  await page.goto('/');

  await expect(page).toHaveURL(/\/login(?:\?|$)/, {
    timeout: 30000
  });

  await expect(
    page.locator('input[type="email"]')
  ).toBeVisible();

  await expect(
    page.locator('input[type="password"]')
  ).toBeVisible();
});

test('Homepage redirects authenticated users to dashboard', async ({ page }) => {

  await page.goto('/login');

  await page.locator('input[type="email"]')
    .fill(process.env.E2E_EMAIL!);

  await page.locator('input[type="password"]')
    .fill(process.env.E2E_PASSWORD!);

  await page.locator('button[type="submit"]').click();

  await expect(page).toHaveURL(/\/dashboard/, {
    timeout: 30000
  });

  await page.goto('/');

  await expect(page).toHaveURL(/\/dashboard/, {
    timeout: 30000
  });

  await page.reload();

  await expect(page).toHaveURL(/\/dashboard/, {
    timeout: 30000
  });
});