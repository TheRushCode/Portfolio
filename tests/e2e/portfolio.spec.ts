import { writeFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { testEmail, testPassword } from '../support/config';

test('visitor navigation, project filters, theme, contact and resume states', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Thoughtful code/ })).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/home-desktop.png', fullPage: true });
  const timing = await page.evaluate(() => {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    return {
      domContentLoadedMs: navigation.domContentLoadedEventEnd,
      loadMs: navigation.loadEventEnd,
      firstContentfulPaintMs: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
    };
  });
  await writeFile(
    'docs/PERFORMANCE_RESULTS.json',
    JSON.stringify(
      {
        measuredAt: new Date().toISOString(),
        environment:
          'Local Vite development server with isolated MongoDB, headless Edge, 1280x720 viewport, no CPU or network throttling',
        ...timing,
      },
      null,
      2,
    ),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'docs/screenshots/home-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole('button', { name: 'Toggle color theme' }).click();
  const theme = await page.locator('html').getAttribute('data-theme');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme!);
  await page.getByRole('link', { name: 'Explore my work' }).click();
  await expect(page.getByRole('heading', { name: 'Built to solve real problems.' })).toBeVisible();
  await page.getByLabel('Search', { exact: true }).fill('Calculator');
  await expect(page.getByRole('heading', { name: 'Calculator' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Portfolio Website' })).toHaveCount(0);
  await page.getByRole('heading', { name: 'Calculator' }).getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Calculator' })).toBeVisible();
  await page.goto('/resume');
  await expect(page.getByText('A downloadable PDF will appear')).toBeVisible();
  await page.goto('/contact');
  await page.getByRole('button', { name: 'Send inquiry' }).click();
  await expect(page.getByText('Please acknowledge the privacy policy.')).toBeVisible();
  await page.getByLabel('Full name').fill('Browser Visitor');
  await page.getByLabel('Email address').fill('browser@example.test');
  await page.getByLabel('Subject', { exact: true }).fill('Browser test inquiry');
  await page
    .getByLabel('Message', { exact: true })
    .fill('I would like to discuss a full-stack software project with you.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Send inquiry' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Your inquiry has been saved' }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test('administrator draft, publication, inquiry management and logout', async ({
  page,
  request,
}) => {
  await page.goto('/admin/dashboard');
  await expect(page).toHaveURL(/admin\/login/);
  await page.getByLabel('Email address').fill(testEmail);
  await page.getByLabel('Password', { exact: true }).fill(testPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your workspace' })).toBeVisible();
  await page.getByRole('link', { name: 'Projects', exact: true }).click();
  await page.getByRole('button', { name: 'Create record' }).click();
  await page.getByLabel('Title', { exact: true }).first().fill('Browser build');
  await page.getByLabel('Slug', { exact: true }).fill('browser-build');
  await page.getByRole('button', { name: 'Save changes' }).click();
  const draft = await request.get('http://127.0.0.1:5099/api/v1/content/projects/browser-build');
  expect(draft.status()).toBe(404);
  const row = page
    .locator('.record-row')
    .filter({ has: page.getByRole('heading', { name: 'Browser build', exact: true }) });
  await row.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Publication Status').selectOption('published');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(async () =>
    expect(
      (await request.get('http://127.0.0.1:5099/api/v1/content/projects/browser-build')).status(),
    ).toBe(200),
  ).toPass();
  await page.getByRole('link', { name: 'Inquiries', exact: true }).click();
  const inquiry = page
    .locator('.inquiry')
    .filter({ has: page.getByRole('heading', { name: 'Browser test inquiry' }) });
  await expect(inquiry).toBeVisible();
  await inquiry.getByLabel('Status', { exact: true }).selectOption('read');
  await inquiry.getByLabel('Internal notes').fill('Reviewed in browser test');
  await inquiry.getByRole('button', { name: 'Save inquiry' }).click();
  await expect(inquiry.locator('.tag')).toHaveText('read');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/admin\/login/);
  await page.goto('/admin/messages');
  await expect(page).toHaveURL(/admin\/login/);
});
test('responsive layouts, mobile menu and critical accessibility', async ({ page }) => {
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Thoughtful code/ })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page
    .getByRole('navigation', { name: 'Mobile navigation' })
    .getByRole('link', { name: 'Projects' })
    .click();
  await expect(page).toHaveURL(/\/projects/);
  for (const path of ['/', '/projects', '/contact', '/admin/login']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      results.violations.map((violation) => ({
        id: violation.id,
        description: violation.description,
        nodes: violation.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  }
});
