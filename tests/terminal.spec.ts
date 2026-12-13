import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectNoA11yViolations, expectNoHorizontalOverflow } from './support/helpers.ts';

type TermData = {
  about: string;
  experience: { company: string; positions: { from: string; title: string; to: string }[] }[];
  files: { href: string; name: string; title: string }[];
  whoami: string;
};

function terminal(page: Page) {
  const shell = page.getByRole('region', { name: 'Interactive terminal' });
  return {
    completions: shell.getByLabel('Available commands'),
    ghost: shell.locator('#term-ghost'),
    input: shell.getByRole('textbox', { name: 'Terminal command input' }),
    output: shell.getByRole('log'),
    shell,
  };
}

function isTermData(value: unknown): value is TermData {
  return (
    typeof value === 'object' &&
    value !== null &&
    'about' in value &&
    'experience' in value &&
    'files' in value &&
    'whoami' in value
  );
}

async function readTermData(page: Page): Promise<TermData> {
  const json = await page.locator('#term-data').textContent();
  const data: unknown = JSON.parse(json ?? '{}');
  if (!isTermData(data)) {
    throw new Error('#term-data does not match TermData');
  }
  return data;
}

async function run(page: Page, command: string): Promise<void> {
  const { input } = terminal(page);
  await input.fill(command);
  await input.press('Enter');
  await expect(input).toHaveValue('');
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('terminal commands', () => {
  test('whoami prints the author', async ({ page }) => {
    const data = await readTermData(page);
    const { output } = terminal(page);

    await run(page, 'whoami');
    await expect(output).toContainText('whoami');
    await expect(output).toContainText(data.whoami);
    await expectNoA11yViolations(page, 'terminal after whoami');
  });

  test('cat about.txt prints the about text', async ({ page }) => {
    const data = await readTermData(page);

    await run(page, 'cat about.txt');
    await expect(terminal(page).output).toContainText(data.about);
    await expectNoA11yViolations(page, 'terminal after cat about.txt');
  });

  test('cat experience.log prints every position', async ({ page }) => {
    const data = await readTermData(page);
    const { output } = terminal(page);
    const positionCount = data.experience.reduce((sum, job) => sum + job.positions.length, 0);

    await run(page, 'cat experience.log');
    await expect(output).toContainText(`total ${positionCount}`);
    for (const job of data.experience) {
      await expect(output).toContainText(job.company);
      for (const position of job.positions) {
        await expect(output).toContainText(`# ${position.title}`);
      }
    }
    await expectNoA11yViolations(page, 'terminal after cat experience.log');
    await expectNoHorizontalOverflow(page, 'terminal after cat experience.log');
  });

  for (const command of ['ls', 'ls -la', 'ls -al']) {
    test(`${command} lists blog posts as links`, async ({ page }) => {
      const data = await readTermData(page);
      const { output } = terminal(page);

      await run(page, command);
      await expect(output).toContainText(`total ${data.files.length}`);
      for (const file of data.files) {
        await expect(output.getByRole('link', { name: file.name })).toHaveAttribute(
          'href',
          file.href,
        );
      }
      await expectNoA11yViolations(page, `terminal after ${command}`);
      await expectNoHorizontalOverflow(page, `terminal after ${command}`);
    });
  }

  test('a post link from ls opens the post', async ({ page }) => {
    const data = await readTermData(page);
    const [file] = data.files;
    test.skip(!file, 'No blog posts');

    await run(page, 'ls -la');
    await terminal(page).output.getByRole('link', { name: file.name }).click();
    await expect(page).toHaveURL(new RegExp(`${file.href}$`));
    await expect(page.getByRole('heading', { level: 1, name: file.title })).toBeVisible();
  });

  const errors: [string, string][] = [
    ['foo', 'zsh: command not found: foo'],
    ['cat', 'cat: missing file operand'],
    ['cat secrets.txt', 'cat: secrets.txt: No such file or directory'],
    ['ls -R', "ls: unsupported option '-R'"],
    ['whoami --help', 'usage: whoami'],
  ];

  test('prints errors for bad commands', async ({ page }) => {
    const { output } = terminal(page);

    for (const [command, message] of errors) {
      await run(page, command);
      await expect(output).toContainText(message);
    }
    await expectNoA11yViolations(page, 'terminal with error output');
  });

  test('ignores an empty command', async ({ page }) => {
    await run(page, '   ');
    await expect(terminal(page).output).toBeEmpty();
  });

  test('clear empties the output', async ({ page }) => {
    const { output } = terminal(page);

    await run(page, 'whoami');
    await run(page, 'cat about.txt');
    await expect(output.locator(':scope > div')).toHaveCount(2);

    await run(page, 'clear');
    await expect(output).toBeEmpty();
  });

  test('the output region is a polite live log', async ({ page }) => {
    await expect(terminal(page).output).toHaveAttribute('aria-live', 'polite');
  });
});

test.describe('terminal input aids', () => {
  test('shows a ghost suggestion and accepts it with ArrowRight', async ({ page }) => {
    const { ghost, input } = terminal(page);

    await input.fill('who');
    await expect(ghost).toHaveText('ami');
    await expectNoA11yViolations(page, 'terminal ghost suggestion visible');
    await input.press('ArrowRight');
    await expect(input).toHaveValue('whoami');
    await expect(ghost).toHaveText('');
  });

  test('accepts the ghost suggestion with End', async ({ page }) => {
    const { input } = terminal(page);

    await input.fill('cat e');
    await input.press('End');
    await expect(input).toHaveValue('cat experience.log');
  });

  test('Tab completes a single match', async ({ page }) => {
    const { completions, input } = terminal(page);

    await input.fill('who');
    await input.press('Tab');
    await expect(input).toHaveValue('whoami');
    await expect(input).toBeFocused();
    await expect(completions).toBeHidden();
  });

  test('Tab completes a shared prefix and lists the matches', async ({ page }) => {
    const { completions, input } = terminal(page);

    await input.fill('ca');
    await input.press('Tab');
    await expect(input).toHaveValue('cat ');
    await expect(completions).toBeVisible();
    await expect(completions.getByRole('button')).toHaveCount(2);
    await expectNoA11yViolations(page, 'terminal completion list open');
  });

  test('a completion button fills the input', async ({ page }) => {
    const { completions, input } = terminal(page);

    await input.fill('c');
    await input.press('Tab');
    await expect(completions.getByRole('button')).toHaveCount(3);

    await completions.getByRole('button', { name: /clear/ }).click();
    await expect(input).toHaveValue('clear');
    await expect(input).toBeFocused();
    await expect(completions).toBeHidden();
  });

  test('Escape hides the completion list', async ({ page }) => {
    const { completions, input } = terminal(page);

    await input.fill('c');
    await input.press('Tab');
    await expect(completions).toBeVisible();
    await input.press('Escape');
    await expect(completions).toBeHidden();
  });

  test('a second Tab lets keyboard focus leave the input', async ({ page }) => {
    const { completions, input } = terminal(page);

    await input.focus();
    await input.press('Tab');
    await expect(completions.getByRole('button')).toHaveCount(16);
    await expect(input).toBeFocused();

    await input.press('Tab');
    await expect(completions).toBeHidden();
    await expect(input).not.toBeFocused();
  });

  test('clicking the terminal focuses the input', async ({ page }) => {
    const { input, output } = terminal(page);

    await run(page, 'whoami');
    await input.blur();
    await output.click();
    await expect(input).toBeFocused();
  });
});

test('a completed command lets Tab move to Run and Shift+Tab move back', async ({ page }) => {
  const { input, shell } = terminal(page);
  await input.fill('who');
  await input.press('Tab');
  await input.press('Tab');
  await expect(shell.getByRole('button', { name: 'Run command' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(input).toBeFocused();
  await input.press('Shift+Tab');
  await expect(input).not.toBeFocused();
});

test('keyboard users can select a suggestion and run help', async ({ page }) => {
  const { completions, input, output } = terminal(page);
  await input.focus();
  await input.press('Tab');
  await input.press('ArrowDown');
  await expect(completions.getByRole('button').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(input).toHaveValue('help');
  await input.press('Enter');
  await expect(output).toContainText('fortune');
  await expectNoA11yViolations(page, 'help');
});

test('terminal works at 320px with reduced motion', async ({ page }) => {
  await page.setViewportSize({ height: 640, width: 320 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await run(page, 'sudo make me a sandwich');
  await expect(terminal(page).output).toContainText('🥪');
  await run(page, 'fortune');
  await expect(terminal(page).output.locator('.tok-green').last()).toHaveText(/.+/);
  await run(page, 'cat experience.log');
  await expectNoHorizontalOverflow(page, 'narrow terminal');
});

test('animated commands have accessible descriptions and clear together', async ({ page }) => {
  const { output } = terminal(page);
  await run(page, 'matrix');
  await expect(output.getByRole('img', { name: /hexadecimal/ })).toBeVisible();
  await run(page, 'sl');
  await expect(output.getByRole('img', { name: /locomotive/ })).toBeVisible();
  await expectNoHorizontalOverflow(page, 'terminal art');
  await expectNoA11yViolations(page, 'terminal art');
  await run(page, 'clear');
  await expect(output).toBeEmpty();
});

test('displayed commands, shell history, themes and clearing', async ({ page }) => {
  const { input, output } = terminal(page);
  await page.getByRole('button', { name: 'Run whoami' }).click();
  await expect(output).toContainText('Rob McGuinness');
  await run(page, 'neofetch');
  await input.fill('unfinished');
  await input.press('ArrowUp');
  await expect(input).toHaveValue('neofetch');
  await input.press('ArrowDown');
  await expect(input).toHaveValue('unfinished');
  await input.press('Control+l');
  await expect(output).toBeEmpty();
  for (const theme of ['ocean', 'violet', 'amber']) {
    await run(page, 'theme');
    await expect(output).toContainText(`Theme: ${theme}`);
    await expectNoA11yViolations(page, theme);
  }
});

test('search covers post titles, descriptions and tags', async ({ page }) => {
  const { output } = terminal(page);
  for (const phrase of ['SWITCHING', 'bootstrap', 'web development']) {
    await run(page, `grep ${phrase}`);
    await expect(output.getByRole('link', { name: 'Switching to Astro' })).toHaveAttribute(
      'href',
      '/blog/switching-to-astro',
    );
    await run(page, 'clear');
  }
  await run(page, 'grep');
  await expect(output).toContainText('Usage: grep');
  await run(page, 'grep nonexistent');
  await expect(output).toContainText('No posts match');
  await run(page, 'history');
  await expect(output).toContainText('1  grep SWITCHING');
});

test('manual, site tree, uptime and hidden commands', async ({ page }) => {
  const { output } = terminal(page);
  await run(page, 'man rob');
  await expect(output).toContainText('SYNOPSIS');
  await run(page, 'tree');
  await expect(output.getByRole('link', { name: 'switching-to-astro.md' })).toHaveAttribute(
    'href',
    '/blog/switching-to-astro',
  );
  await run(page, 'uptime');
  await expect(output).toContainText(/\d+ years, \d+ months?, \d+ days?/);
  await run(page, 'git blame');
  await expect(output).toContainText("It's always DNS.");
  await run(page, 'sudo su');
  await expect(output).toContainText('Nice try.');
  await expectNoHorizontalOverflow(page, 'manual and tree');
  await expectNoA11yViolations(page, 'manual and tree');
});

test('normal mode shortcuts navigate, return focus and can be disabled', async ({ page }) => {
  const { input } = terminal(page);
  await page.keyboard.press('j');
  await page.keyboard.press('j');
  const name = page.getByRole('heading', { level: 1 });
  await expect(name).toBeFocused();
  await page.keyboard.press('/');
  await expect(input).toBeFocused();
  await input.press('Escape');
  await expect(name).toBeFocused();
  await page.keyboard.press('k');
  await expect(page.getByRole('button', { name: 'Run whoami' })).toBeFocused();
  await page.getByRole('button', { name: 'Single-key shortcuts' }).click();
  await page.reload();
  await page.keyboard.press('/');
  await expect(input).not.toBeFocused();
  await expectNoHorizontalOverflow(page, 'shortcuts off');
});

test('themes survive navigation and the Konami code unlocks CRT', async ({ page }) => {
  await run(page, 'theme');
  await page.goto('/blog');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'ocean');
  for (const key of [
    'ArrowUp',
    'ArrowUp',
    'ArrowDown',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ArrowLeft',
    'ArrowRight',
    'b',
    'a',
  ]) {
    await page.keyboard.press(key);
  }
  await expect(root).toHaveAttribute('data-theme', 'crt');
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'crt');
  await expectNoA11yViolations(page, 'CRT');
  await run(page, 'theme');
  await expect(root).toHaveAttribute('data-theme', 'amber');
});

test('removed commands stay out of help and return the unknown command message', async ({
  page,
}) => {
  const { output } = terminal(page);
  await run(page, 'help');
  await expect(output).not.toContainText(/\b(?:donut|burn|exit)\b/);
  for (const command of ['donut', 'burn', 'exit']) {
    await run(page, command);
    await expect(output).toContainText(`command not found: ${command}`);
  }
});
