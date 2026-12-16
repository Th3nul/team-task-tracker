import { test, expect, type Page } from '@playwright/test';

const email = process.env.E2E_EMAIL!;
const password = process.env.E2E_PASSWORD!;

async function login(page: Page) {
  await page.goto('/login');

  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);

  await page.locator('button[type="submit"]').click();

  await expect(page).toHaveURL(/\/dashboard/, {
    timeout: 30000
  });
}

test('01 - Login page renders', async ({ page }) => {
  await page.goto('/login');

  await expect(
    page.locator('input[type="email"]')
  ).toBeVisible();

  await expect(
    page.locator('input[type="password"]')
  ).toBeVisible();
});

test('02 - Dashboard requires authentication', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
});

test('03 - Workspaces require authentication', async ({ page }) => {
  await page.goto('/workspaces');
  await expect(page).toHaveURL(/\/login/);
});

test('04 - Profile requires authentication', async ({ page }) => {
  await page.goto('/profile');
  await expect(page).toHaveURL(/\/login/);
});

test('05 - Settings require authentication', async ({ page }) => {
  await page.goto('/settings');
  await expect(page).toHaveURL(/\/login/);
});

test('06 - Valid login succeeds', async ({ page }) => {
  await login(page);
});

test('07 - Session survives refresh', async ({ page }) => {
  await login(page);
  await page.reload();

  await expect(page).toHaveURL(/\/dashboard/);
});

test('08 - Authenticated users cannot revisit login', async ({ page }) => {
  await login(page);
  await page.goto('/login');

  await expect(page).toHaveURL(/\/dashboard/);
});

test('09 - Workspace navigation works', async ({ page }) => {
  await login(page);
  await page.goto('/workspaces');

  await expect(page).toHaveURL(/\/workspaces/);
  await expect(page.locator('main')).toBeVisible();
});

test('10 - Profile navigation works', async ({ page }) => {
  await login(page);
  await page.goto('/profile');

  await expect(page).toHaveURL(/\/profile/);
  await expect(page.locator('main')).toBeVisible();
});

test('11 - Settings navigation works', async ({ page }) => {
  await login(page);
  await page.goto('/settings');

  await expect(page).toHaveURL(/\/settings/);
  await expect(page.locator('main')).toBeVisible();
});

test('12 - Theme selection persists', async ({ page }) => {
  await login(page);
  await page.goto('/settings');

  const dark = page.getByRole('button', { name: 'Dark', exact: true });
  const light = page.getByRole('button', { name: 'Light', exact: true });

  await dark.click();
  await expect(dark).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect(dark).toHaveAttribute('aria-pressed', 'true');

  await light.click();
  await expect(light).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect(light).toHaveAttribute('aria-pressed', 'true');
});

test('13 - Mobile login fits viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/login');

  await expect(
    page.locator('input[type="email"]')
  ).toBeVisible();

  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth >
    window.innerWidth + 1
  );

  expect(overflow).toBe(false);
});

test('14 - Mobile dashboard fits viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);

  await expect(page.locator('main')).toBeVisible();

  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth >
    window.innerWidth + 1
  );

  expect(overflow).toBe(false);
});

test('15 - Logout removes authenticated access', async ({ page }) => {
  await login(page);

  await page.getByRole('button', {
    name: /log\s*out|sign\s*out/i
  }).first().click();

  await expect(page).toHaveURL(/\/login/);

  await page.goto('/dashboard');

  await expect(page).toHaveURL(/\/login/);
});