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
    await expect(page.locator('main img')).not.toHaveCount(0);
    for (const image of await page.locator('main img').all()) {
      await expect(image).toHaveAttribute('alt', /logo$/);
    }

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
    await expect(page.getByRole('heading', { level: 1, name: '404' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expectNoA11yViolations(page, '404 page');
    await expectNoHorizontalOverflow(page, '404 page');

    await page.getByRole('link', { name: 'Go home' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Rob McGuinness' })).toBeVisible();
  });
});
