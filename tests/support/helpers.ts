import { AxeBuilder } from '@axe-core/playwright';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

export async function expectNoA11yViolations(page: Page, state: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const violations = results.violations.map((violation) => ({
    help: violation.help,
    id: violation.id,
    impact: violation.impact,
    targets: violation.nodes.map((node) => node.target.join(' ')),
  }));

  expect(violations, { message: `Accessibility violations: ${state} (${page.url()})` }).toEqual([]);
}

export async function expectNoHorizontalOverflow(page: Page, state: string): Promise<void> {
  const overflowing = await page.evaluate(() => {
    const viewportWidth = document.documentElement.clientWidth;
    const offenders: string[] = [];

    for (const element of document.body.querySelectorAll<HTMLElement>('*')) {
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.right > viewportWidth + 1) {
        offenders.push(
          `${element.tagName.toLowerCase()}.${element.className} (right ${Math.round(rect.right)}px)`,
        );
      }
    }

    if (document.documentElement.scrollWidth > viewportWidth) {
      offenders.push(`document (scrollWidth ${document.documentElement.scrollWidth}px)`);
    }
    return { offenders, viewportWidth };
  });

  expect(overflowing.offenders, {
    message: `Horizontal overflow past ${overflowing.viewportWidth}px: ${state}`,
  }).toEqual([]);
}
