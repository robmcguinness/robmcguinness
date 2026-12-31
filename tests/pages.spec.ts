import { expect, test } from '@playwright/test';
import { expectNoA11yViolations, expectNoHorizontalOverflow } from './support/helpers.ts';

test.describe('home page', () => {
  test('shows identity, about text and work history', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveTitle('Rob McGuinness Personal Website');
    await expect(page.getByRole('heading', { level: 1, name: 'Rob McGuinness' })).toBeVisible();
    await expect(page.getByText('An engineering leader passionate')).toBeVisible();
    await expect(page.getByRole('main').getByRole('heading', { level: 2 }).first()).toBeVisible();
    await expect(page.getByRole('main').getByRole('heading', { level: 3 }).first()).toBeVisible();
    const roles = page.getByRole('region', { name: 'Experience' }).getByRole('listitem');
    await expect(roles.first()).toContainText('HEAD');
    const labels = roles.locator('.year [aria-hidden="true"]');
    await expect(labels.first()).toHaveText('Now');
    await expect(labels.nth(1)).toHaveText(/^\d{4}$/);
    await expectNoA11yViolations(page, 'home page');
    await expectNoHorizontalOverflow(page, 'home page');
  });
});

test.describe('blog flow', () => {
  test('lists posts and opens a post', async ({ page }) => {
    await page.goto('/blog');
    await expect(page.getByRole('heading', { level: 1, name: 'Blog Posts' })).toBeVisible();

    const postLinks = page.getByRole('main').locator('a.post-link');
    await expect(postLinks).not.toHaveCount(0);
    await expectNoA11yViolations(page, 'blog list');
    await expectNoHorizontalOverflow(page, 'blog list');

    const firstPost = postLinks.first();
    const href = await firstPost.getAttribute('href');
    const titleText = await firstPost.locator('span').last().textContent();
    const title = titleText?.trim() ?? '';
    expect(href).toMatch(/^\/blog\/.+/);
    expect(title).not.toBe('');

    await firstPost.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page).toHaveTitle(new RegExp(`^${title} \\|`));
    await expect(page.getByRole('article').locator('time')).toHaveAttribute('datetime', /.+/);

    await expectNoA11yViolations(page, 'blog post');
    await expectNoHorizontalOverflow(page, 'blog post');
  });

  test('returns to the blog list with browser back', async ({ page }) => {
    await page.goto('/blog');
    await page.getByRole('main').locator('a.post-link').first().click();
    await expect(page).toHaveURL(/\/blog\/.+/);

    await page.goBack();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Blog Posts' })).toBeVisible();
  });
});

test.describe('404 page', () => {
  test('returns 404 for an unknown path and links home', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist');

    expect(response?.status()).toBe(404);
    await expect(page.locator('#missing-path')).toHaveText('/this-page-does-not-exist');
    await expect(page.getByRole('heading', { level: 1, name: '404' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expectNoA11yViolations(page, '404 page');
    await expectNoHorizontalOverflow(page, '404 page');

    await page.getByRole('link', { name: 'Go home' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Rob McGuinness' })).toBeVisible();
  });
});

test('the spark climbs the timeline and becomes a pausable flame', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const list = page.getByRole('region', { name: 'Experience' }).getByRole('list');
  const flame = list.getByRole('listitem').first().locator('.flame');
  await list.scrollIntoViewIfNeeded();
  const skip = page.getByRole('button', { name: 'Skip career timeline' });
  await skip.click();
  await expect(flame).toBeVisible();
  await page.getByRole('button', { name: 'Replay career timeline' }).click();
  await expect(flame).toBeHidden();
  const sparks = list.locator('.spark');
  await expect(sparks.last()).toHaveCSS('opacity', '1');
  await expect(sparks.first()).toHaveCSS('opacity', '1', { timeout: 5500 });
  await expect(flame).toBeVisible();
  const icon = flame.locator('svg');
  await expect(icon).toHaveCSS('animation-play-state', 'running');
  await page.getByRole('button', { name: 'Pause flame' }).click();
  await expect(icon).toHaveCSS('animation-play-state', 'paused');
  await page.getByRole('button', { name: 'Resume flame' }).click();
  await expect(icon).toHaveCSS('animation-play-state', 'running');
  await expectNoHorizontalOverflow(page, 'career playback');
});

test('reduced motion shows the complete history immediately', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.timeline')).toBeHidden();
  await expect(page.locator('.flame svg')).toBeVisible();
  await expect(page.locator('.flame svg')).toHaveCSS('animation-name', 'none');
  await expect(page.getByRole('heading', { name: 'VP of Technology' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tibco Developer' })).toBeVisible();
});

test('the blog terminal lists, previews and navigates posts', async ({ page }) => {
  await page.goto('/blog');
  await page.getByRole('button', { name: 'Run ls -la' }).click();
  const log = page.getByRole('log');
  const file = log.getByRole('link').first();
  const name = await file.textContent();
  await file.click();
  await page.getByRole('button', { name: `Run cat ${name?.trim()}` }).click();
  const title = await page.getByRole('heading', { level: 1 }).textContent();
  await expect(log.getByRole('link')).toHaveText(title?.trim() ?? '');
  await expectNoA11yViolations(page, 'article preview');
  const input = page.getByRole('textbox', { name: 'Terminal command input' });
  await input.fill('cd ..');
  await input.press('Enter');
  await expect(page).toHaveURL(/\/blog$/);
  await page.getByRole('main').locator('a.post-link').first().click();
  await page.getByRole('link', { name: /Back to blog posts/ }).click();
  await expect(page).toHaveURL(/\/blog$/);
});
