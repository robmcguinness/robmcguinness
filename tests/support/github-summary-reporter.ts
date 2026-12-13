import type {
  FullConfig,
  FullResult,
  Reporter,
  TestCase,
  TestError,
  TestResult,
} from '@playwright/test/reporter';
import { appendFile } from 'node:fs/promises';
import { relative } from 'node:path';
import { cwd, env } from 'node:process';
import { stripVTControlCharacters } from 'node:util';

type BucketCounts = {
  failed: number;
  flaky: number;
  passed: number;
  skipped: number;
};

type SummaryEntry = {
  attempts: number;
  durationMs: number;
  errorText: string;
  file: string;
  line: number;
  outcome: ReturnType<TestCase['outcome']>;
  project: string;
  title: string;
};

function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${Math.round(ms)}ms`;
  }
  return `${(ms / 1000).toFixed(1)}s`;
}

function escapeCell(value: string): string {
  return value.replaceAll('|', String.raw`\|`).replaceAll('\n', ' ');
}

function cleanError(error: TestError | undefined): string {
  const raw = error?.message ?? error?.value ?? '';
  return stripVTControlCharacters(raw).trim();
}

function formatCell(counts: BucketCounts | undefined): string {
  if (!counts) {
    return '—';
  }
  const parts: string[] = [];
  if (counts.passed > 0) {
    parts.push(`✅ ${counts.passed}`);
  }
  if (counts.flaky > 0) {
    parts.push(`⚠️ ${counts.flaky}`);
  }
  if (counts.failed > 0) {
    parts.push(`❌ ${counts.failed}`);
  }
  if (counts.skipped > 0) {
    parts.push(`⏭️ ${counts.skipped}`);
  }
  return parts.length > 0 ? parts.join(' · ') : '—';
}

function outcomeIcon(outcome: ReturnType<TestCase['outcome']>): string {
  switch (outcome) {
    case 'expected': {
      return '✅';
    }
    case 'flaky': {
      return '⚠️';
    }
    case 'skipped': {
      return '⏭️';
    }
    default: {
      return '❌';
    }
  }
}

function addCount(counts: BucketCounts, outcome: ReturnType<TestCase['outcome']>): void {
  switch (outcome) {
    case 'expected': {
      counts.passed += 1;
      break;
    }
    case 'flaky': {
      counts.flaky += 1;
      break;
    }
    case 'skipped': {
      counts.skipped += 1;
      break;
    }
    default: {
      counts.failed += 1;
      break;
    }
  }
}

function buildEntry(test: TestCase): SummaryEntry {
  const file = relative(cwd(), test.location.file).replaceAll('\\', '/');
  const project = test.parent.project()?.name ?? 'default';
  const titleParts = test.titlePath().slice(3).filter(Boolean);
  const title = titleParts.length > 0 ? titleParts.join(' › ') : test.title;
  const lastResult = test.results.at(-1);
  const errorText = cleanError(lastResult?.error ?? lastResult?.errors.at(0));

  return {
    attempts: test.results.length,
    durationMs: lastResult?.duration ?? 0,
    errorText,
    file,
    line: test.location.line,
    outcome: test.outcome(),
    project,
    title,
  };
}

function renderSummary(
  entries: SummaryEntry[],
  runnerErrors: string[],
  result: FullResult,
): string {
  const totals: BucketCounts = { failed: 0, flaky: 0, passed: 0, skipped: 0 };
  const projects = new Set<string>();
  const matrix = new Map<string, Map<string, BucketCounts>>();

  for (const entry of entries) {
    addCount(totals, entry.outcome);
    projects.add(entry.project);
    const byProject = matrix.get(entry.file) ?? new Map<string, BucketCounts>();
    const counts = byProject.get(entry.project) ?? { failed: 0, flaky: 0, passed: 0, skipped: 0 };
    addCount(counts, entry.outcome);
    byProject.set(entry.project, counts);
    matrix.set(entry.file, byProject);
  }

  const projectNames = [...projects].toSorted();
  const specFiles = [...matrix.keys()].toSorted();
  let headline = `## ✅ Playwright Tests — All ${totals.passed} Passed`;
  if (totals.failed > 0) {
    headline = `## ❌ Playwright Tests — ${totals.failed} Failed, ${totals.passed} Passed`;
  } else if (runnerErrors.length > 0 || result.status !== 'passed') {
    headline = '## ❌ Playwright Tests — Runner Error';
  } else if (totals.flaky > 0) {
    headline = `## ⚠️ Playwright Tests — ${totals.passed} Passed, ${totals.flaky} Flaky`;
  }

  const lines: string[] = [
    headline,
    '',
    '| Metric | Value |',
    '| --- | ---: |',
    `| ✅ Passed | ${totals.passed} |`,
    `| ⏭️ Skipped | ${totals.skipped} |`,
    `| ⚠️ Flaky | ${totals.flaky} |`,
    `| ❌ Failed | ${totals.failed} |`,
    `| ⏱️ Duration | ${formatDuration(result.duration)} |`,
    '',
  ];

  if (runnerErrors.length > 0) {
    lines.push('### 🚨 Runner Errors', '');
    for (const message of runnerErrors) {
      lines.push('```text', message, '```', '');
    }
    lines.push(
      '- **Next step:** Run `pnpm preview` locally to verify the production build and preview server start cleanly.',
      '',
    );
  }

  const failures = entries.filter((entry) => entry.outcome === 'unexpected');
  if (failures.length > 0) {
    lines.push('### ❌ Failures & Next Steps', '');
    for (const [index, failure] of failures.entries()) {
      const safeFilter = failure.title.replaceAll('"', String.raw`\"`);
      lines.push(
        `#### ${index + 1}. \`${failure.file}:${failure.line}\` — ${failure.title} (\`${failure.project}\`)`,
        '',
        `- **Attempts:** ${failure.attempts} (${formatDuration(failure.durationMs)})`,
      );
      if (failure.errorText) {
        lines.push('- **Error:**', '', '```text', failure.errorText, '```');
      }
      lines.push(
        '- **Reproduce locally:**',
        '',
        '```bash',
        `pnpm exec playwright test ${failure.file} --project=${failure.project} -g "${safeFilter}"`,
        '```',
        '- **Inspect traces:** Download the **`playwright-report`** artifact from this workflow run and open `index.html`.',
        '',
      );
    }
  }

  const flakyTests = entries.filter((entry) => entry.outcome === 'flaky');
  if (flakyTests.length > 0) {
    lines.push('### ⚠️ Flaky Tests (Passed on Retry)', '');
    for (const flaky of flakyTests) {
      lines.push(
        `- \`${flaky.file}:${flaky.line}\` — ${flaky.title} (\`${flaky.project}\`, passed after ${flaky.attempts} attempts)`,
      );
    }
    lines.push('');
  }

  if (specFiles.length > 0) {
    lines.push(
      '### Results by Spec',
      '',
      `| Spec | ${projectNames.join(' | ')} |`,
      `| --- | ${projectNames.map(() => '---').join(' | ')} |`,
    );
    for (const file of specFiles) {
      const byProject = matrix.get(file);
      const cells = projectNames.map((name) => formatCell(byProject?.get(name)));
      lines.push(`| \`${file}\` | ${cells.join(' | ')} |`);
    }
    lines.push('');
  }

  if (entries.length > 0) {
    lines.push(
      '<details>',
      `<summary>All ${entries.length} test runs (${totals.passed} passed, ${totals.skipped} skipped, ${totals.flaky} flaky, ${totals.failed} failed)</summary>`,
      '',
      '| Result | Project | Spec | Test | Duration |',
      '| :---: | --- | --- | --- | ---: |',
    );
    const sortedEntries = entries.toSorted(
      (a, b) =>
        a.file.localeCompare(b.file) ||
        a.project.localeCompare(b.project) ||
        a.title.localeCompare(b.title),
    );
    for (const entry of sortedEntries) {
      lines.push(
        `| ${outcomeIcon(entry.outcome)} | \`${entry.project}\` | \`${entry.file}\` | ${escapeCell(entry.title)} | ${formatDuration(entry.durationMs)} |`,
      );
    }
    lines.push('', '</details>', '');
  }

  lines.push(
    '> Full interactive HTML report and retry traces are attached to this workflow run as the **`playwright-report`** artifact.',
    '',
  );

  return lines.join('\n');
}

export default class GithubSummaryReporter implements Reporter {
  private readonly runnerErrors: string[] = [];

  private readonly tests = new Map<string, TestCase>();

  onBegin(_config: FullConfig): void {
    this.tests.clear();
    this.runnerErrors.length = 0;
  }

  onTestEnd(test: TestCase, _result: TestResult): void {
    this.tests.set(test.id, test);
  }

  onError(error: TestError): void {
    const cleaned = cleanError(error);
    if (cleaned) {
      this.runnerErrors.push(cleaned);
    }
  }

  async onEnd(result: FullResult): Promise<void> {
    const summaryPath = env.GITHUB_STEP_SUMMARY;
    if (!summaryPath) {
      return;
    }
    const entries = Array.from(this.tests.values(), (test) => buildEntry(test));
    const markdown = renderSummary(entries, this.runnerErrors, result);
    await appendFile(summaryPath, markdown, 'utf8');
  }
}
