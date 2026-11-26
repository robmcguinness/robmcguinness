import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { load } from 'cheerio';
import pino from 'pino';

const logger = pino();
const localOrigin = 'http://localhost:3000';
const productionOrigin = 'https://robmcguinness.com';

function localizeUrl(url: string): string {
  return url.replaceAll(productionOrigin, localOrigin);
}

async function getSitemapUrls(): Promise<string[]> {
  const response = await fetch(`${localOrigin}/sitemap-index.xml`);
  const xmlText = await response.text();
  const sitemapDocument = load(xmlText, { xml: true });
  const allUrls: string[] = [];
  const sitemapElements = sitemapDocument('sitemap loc');

  if (sitemapElements.length > 0) {
    for (const sitemapElement of sitemapElements.toArray()) {
      const sitemapUrl = localizeUrl(sitemapDocument(sitemapElement).text());
      const sitemapResponse = await fetch(sitemapUrl);
      const sitemapXml = await sitemapResponse.text();
      const pageDocument = load(sitemapXml, { xml: true });

      pageDocument('url loc').each((_, pageElement) => {
        allUrls.push(localizeUrl(pageDocument(pageElement).text()));
      });
    }
  } else {
    sitemapDocument('url loc').each((_, pageElement) => {
      allUrls.push(localizeUrl(sitemapDocument(pageElement).text()));
    });
  }

  return allUrls;
}

test('site accessibility check', async ({ page }) => {
  const sitemapUrls = await getSitemapUrls();

  expect(sitemapUrls.length, {
    message: 'No URLs found in sitemap',
  }).toBeGreaterThan(0);
  logger.info({ urlCount: sitemapUrls.length }, 'sitemap URLs loaded');

  const viewports = [
    { name: 'desktop', viewport: { height: 800, width: 1280 } },
    { name: 'mobile', viewport: { height: 667, width: 375 } },
  ];
  const colorSchemes: ('dark' | 'light')[] = ['light', 'dark'];

  for (const url of sitemapUrls) {
    for (const { name: deviceName, viewport } of viewports) {
      for (const colorScheme of colorSchemes) {
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme });
        await page.goto(url, { waitUntil: 'networkidle' });

        const accessibilityScanResults = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa'])
          .analyze();

        expect(accessibilityScanResults.violations, {
          message: `Accessibility violations found on ${url} [${deviceName}, ${colorScheme} mode]`,
        }).toEqual([]);
      }
    }
  }
});
