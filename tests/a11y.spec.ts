import { expect, test } from '@playwright/test';
import pino from 'pino';
import {
  expectNoA11yViolations,
  expectNoHorizontalOverflow,
  getSitemapUrls,
} from './support/helpers.ts';

const logger = pino();

test('every sitemap page passes axe in light and dark mode', async ({ page }) => {
  const sitemapUrls = await getSitemapUrls();

  expect(sitemapUrls.length, {
    message: 'No URLs found in sitemap',
  }).toBeGreaterThan(0);
  logger.info({ urlCount: sitemapUrls.length }, 'sitemap URLs loaded');

  const colorSchemes: ('dark' | 'light')[] = ['light', 'dark'];

  for (const url of sitemapUrls) {
    for (const colorScheme of colorSchemes) {
      await page.emulateMedia({ colorScheme });
      await page.goto(url, { waitUntil: 'networkidle' });
      await expectNoA11yViolations(page, `${colorScheme} mode`);
      await expectNoHorizontalOverflow(page, `${url} [${colorScheme} mode]`);
    }
  }
});
