import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { getSitemapUrls } from './support/helpers.ts';

type RecordedShift = {
  hadRecentInput: boolean;
  startTime: number;
  value: number;
};

type PreloadedFontAudit = {
  loadedFamilies: string[];
  preloaded: {
    families: string[];
    href: string;
    isLoaded: boolean;
  }[];
};

const MISSING_ROUTE =
  'http://localhost:3000/this-page-does-not-exist-with-a-long-mobile-wrapping-path';

function parseRecordedShift(rawEntry: string): RecordedShift | undefined {
  const parsed: unknown = JSON.parse(rawEntry);
  if (!(parsed instanceof Object)) {
    return undefined;
  }
  const fields = new Map<string, unknown>(Object.entries(parsed));
  const value = Number(fields.get('value'));
  if (!Number.isFinite(value) || value <= 0) {
    return undefined;
  }
  return {
    hadRecentInput: Boolean(fields.get('hadRecentInput')),
    startTime: Math.round(Number(fields.get('startTime'))),
    value: Number(value.toFixed(6)),
  };
}

async function readLayoutShifts(page: Page): Promise<RecordedShift[]> {
  const rawEntries = await page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const serialized: string[] = [];
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            serialized.push(JSON.stringify(entry));
          }
        });
        observer.observe({ buffered: true, type: 'layout-shift' });
        requestAnimationFrame(() => {
          for (const entry of observer.takeRecords()) {
            serialized.push(JSON.stringify(entry));
          }
          observer.disconnect();
          resolve(serialized);
        });
      }),
  );

  const shifts: RecordedShift[] = [];
  for (const rawEntry of rawEntries) {
    const shift = parseRecordedShift(rawEntry);
    if (shift) {
      shifts.push(shift);
    }
  }
  return shifts;
}

async function waitForAnimationFrames(page: Page, count: number): Promise<void> {
  await page.evaluate(async (frames) => {
    await document.fonts.ready;
    for (let index = 0; index < frames; index += 1) {
      await new Promise((resolve) => {
        requestAnimationFrame(resolve);
      });
    }
  }, count);
}

test('every sitemap page and 404 loads and animates without layout shift', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  const sitemapUrls = await getSitemapUrls();
  expect(sitemapUrls.length, { message: 'No URLs found in sitemap' }).toBeGreaterThan(0);

  for (const url of [...sitemapUrls, MISSING_ROUTE]) {
    await page.goto(url, { waitUntil: 'networkidle' });
    await waitForAnimationFrames(page, 10);

    const timeline = page.locator('#experience ol');
    if ((await timeline.count()) > 0) {
      await timeline.scrollIntoViewIfNeeded();
      await expect(page.locator('#experience')).toHaveClass(/playing|lit/);
      await waitForAnimationFrames(page, 15);
    }

    const articleSpark = page.locator('article .spark');
    if ((await articleSpark.count()) > 0) {
      await waitForAnimationFrames(page, 15);
    }

    const shifts = await readLayoutShifts(page);
    expect(shifts, { message: `Unexpected layout shifts on ${url}` }).toEqual([]);
  }
});

test('toggling single-key shortcuts does not shift the statusline path', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await waitForAnimationFrames(page, 4);

  const toggle = page.getByRole('button', { name: 'Single-key shortcuts' });
  const pathLabel = page.locator('.statusline > span.truncate');

  const beforeToggle = await toggle.boundingBox();
  const beforePath = await pathLabel.boundingBox();
  expect(beforeToggle).not.toBeNull();
  expect(beforePath).not.toBeNull();

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await waitForAnimationFrames(page, 4);

  const offToggle = await toggle.boundingBox();
  const offPath = await pathLabel.boundingBox();
  expect(offToggle?.width).toBeCloseTo(beforeToggle?.width ?? -1, 1);
  expect(offPath?.x).toBeCloseTo(beforePath?.x ?? -1, 1);
  expect(offPath?.width).toBeCloseTo(beforePath?.width ?? -1, 1);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await waitForAnimationFrames(page, 4);

  const onToggle = await toggle.boundingBox();
  const onPath = await pathLabel.boundingBox();
  expect(onToggle?.width).toBeCloseTo(beforeToggle?.width ?? -1, 1);
  expect(onPath?.x).toBeCloseTo(beforePath?.x ?? -1, 1);

  const shifts = await readLayoutShifts(page);
  expect(shifts, { message: 'Layout shifts while toggling #shortcuts' }).toEqual([]);
});

test('every preloaded font is actively used and loaded', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await waitForAnimationFrames(page, 2);

  const audit = await page.evaluate<PreloadedFontAudit>(() => {
    const loadedFamilies = new Set<string>();
    for (const face of document.fonts) {
      if (face.status === 'loaded') {
        loadedFamilies.add(face.family.trim().replaceAll(/^["']|["']$/g, ''));
      }
    }

    const familiesByUrl = new Map<string, Set<string>>();
    for (const sheet of document.styleSheets) {
      let rules: CSSRuleList;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      for (const rule of rules) {
        if (!(rule instanceof CSSFontFaceRule)) {
          continue;
        }
        const family = rule.style
          .getPropertyValue('font-family')
          .trim()
          .replaceAll(/^["']|["']$/g, '');
        const src = rule.style.getPropertyValue('src');
        for (const match of src.matchAll(/url\((?<quote>['"]?)(?<url>.*?)\k<quote>\)/g)) {
          const rawUrl = match.groups?.url;
          if (!rawUrl) {
            continue;
          }
          const { href: resolved } = new URL(rawUrl, location.href);
          const families = familiesByUrl.get(resolved) ?? new Set<string>();
          families.add(family);
          familiesByUrl.set(resolved, families);
        }
      }
    }

    const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel="preload"][as="font"]')];
    const preloaded = links.map((link) => {
      const { href } = new URL(link.href, location.href);
      const families = [...(familiesByUrl.get(href) ?? [])];
      return {
        families,
        href,
        isLoaded: families.some((family) => loadedFamilies.has(family)),
      };
    });

    return {
      loadedFamilies: [...loadedFamilies],
      preloaded,
    };
  });

  expect(audit.preloaded.length, {
    message: 'Expected at least one preloaded font',
  }).toBeGreaterThan(0);
  for (const font of audit.preloaded) {
    expect(font.isLoaded, {
      message: `Preloaded font ${font.href} is unused (families: ${font.families.join(', ')}; loaded: ${audit.loadedFamilies.join(', ')})`,
    }).toBe(true);
  }
});
