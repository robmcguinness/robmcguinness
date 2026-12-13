import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectNoA11yViolations } from './support/helpers.ts';

const EXTERNAL_LINKS = ['Bluesky', 'GitHub', 'LinkedIn'];

function mainNav(page: Page) {
  return page.getByRole('navigation', { name: 'Main navigation' });
}

test.describe('desktop navigation', () => {
  test.skip(({ isMobile }) => isMobile, 'Desktop links show at 640px and wider');

  test('shows all links and hides the mobile toggle', async ({ page }) => {
    await page.goto('/');
    const nav = mainNav(page);

    for (const name of ['Blog', ...EXTERNAL_LINKS]) {
      await expect(nav.getByRole('link', { exact: true, name })).toBeVisible();
    }
    await expect(page.getByRole('button', { name: 'Toggle mobile menu' })).toBeHidden();
    await expectNoA11yViolations(page, 'desktop nav on home');
  });

  test('marks the current page and moves between Home and Blog', async ({ page }) => {
    await page.goto('/');
    const nav = mainNav(page);
    const homeLink = nav.locator('a[href="/"]', { hasText: 'Home' }).first();
    const blogLink = nav.getByRole('link', { exact: true, name: 'Blog' });

    await expect(homeLink).toHaveAttribute('aria-current', 'page');
    await expect(blogLink).not.toHaveAttribute('aria-current', 'page');

    await blogLink.click();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Blog Posts' })).toBeVisible();
    await expect(nav.getByRole('link', { exact: true, name: 'Blog' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expectNoA11yViolations(page, 'desktop nav on blog');

    await homeLink.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Rob McGuinness' })).toBeVisible();
  });

  test('opens external links safely in a new tab', async ({ page }) => {
    await page.goto('/');
    const nav = mainNav(page);

    for (const name of EXTERNAL_LINKS) {
      const link = nav.getByRole('link', { exact: true, name });
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      await expect(link).not.toHaveAttribute('aria-current');
    }
  });

  test('logo link goes home', async ({ page }) => {
    await page.goto('/blog');
    await mainNav(page).getByRole('link', { name: '~/rm3 home' }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe('mobile navigation', () => {
  test.skip(({ isMobile }) => !isMobile, 'Mobile menu shows below 640px');

  test('hides desktop links and shows the menu toggle', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Toggle mobile menu' })).toBeVisible();
    await expect(mainNav(page).getByRole('link', { exact: true, name: 'Blog' })).toBeHidden();
    await expect(page.getByRole('menu')).toBeHidden();
    await expectNoA11yViolations(page, 'mobile nav closed');
  });

  test('opens and closes the menu with the toggle', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Toggle mobile menu' });
    const menu = page.getByRole('menu');
    const items = menu.getByRole('menuitem');

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(menu).toBeVisible();
    await expect(items).toHaveCount(5);
    await expect(items.first()).toBeFocused();
    await expect(menu).toHaveCSS('opacity', '1');
    await expectNoA11yViolations(page, 'mobile menu open');

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test('supports arrow, Home and End keys inside the menu', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Toggle mobile menu' }).click();
    const items = page.getByRole('menu').getByRole('menuitem');

    await expect(items.nth(0)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(items.nth(1)).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(items.nth(0)).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(items.last()).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(items.first()).toBeFocused();
    await page.keyboard.press('End');
    await expect(items.last()).toBeFocused();
    await page.keyboard.press('Home');
    await expect(items.first()).toBeFocused();
  });

  test('closes with Escape and returns focus to the toggle', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Toggle mobile menu' });

    await toggle.click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
  });

  test('closes when Tab leaves the last item', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Toggle mobile menu' });

    await toggle.click();
    await page.keyboard.press('End');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('menu')).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  test('closes on an outside tap', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Toggle mobile menu' });

    await toggle.click();
    await expect(page.getByRole('menu')).toBeVisible();
    await page.getByRole('heading', { level: 1 }).click();
    await expect(page.getByRole('menu')).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  test('navigates to the blog from a menu item', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Toggle mobile menu' }).click();
    await page.getByRole('menuitem', { exact: true, name: 'Blog' }).click();

    await expect(page).toHaveURL(/\/blog$/);
    await page.getByRole('button', { name: 'Toggle mobile menu' }).click();
    await expect(page.getByRole('menuitem', { exact: true, name: 'Blog' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByRole('menu')).toHaveCSS('opacity', '1');
    await expectNoA11yViolations(page, 'mobile menu open on blog');
  });
});

test('skip link moves keyboard focus to main content', async ({ page }) => {
  await page.goto('/');
  const skipLink = page.getByRole('link', { name: 'Skip to main content' });

  await page.keyboard.press('Tab');
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeInViewport();
  await expectNoA11yViolations(page, 'skip link focused');

  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
});
