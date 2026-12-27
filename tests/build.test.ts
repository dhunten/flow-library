import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import { tempDir } from './helpers.ts';

it.each(['/repo', '/'])('builds with base path %s and no broken links', (base) => {
  const out = tempDir();
  execFileSync('node', [resolve('node_modules/astro/bin/astro.mjs'), 'build', '--outDir', out], {
    env: { ...process.env, BASE_PATH: base, SITE_URL: 'https://example.github.io', ASTRO_TELEMETRY_DISABLED: '1' },
    stdio: 'pipe',
  });
  const prefix = base === '/' ? '/' : `${base}/`;
  const pages = readdirSync(out, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html'));
  expect(pages.length).toBeGreaterThanOrEqual(8);

  let checked = 0;
  for (const page of pages) {
    const html = readFileSync(join(out, page), 'utf8');
    for (const [, url = ''] of html.matchAll(/\s(?:href|src|data-index|data-base)="(\/[^"]*)"/g)) {
      expect(url.startsWith(prefix), `${page}: ${url}`).toBe(true);
      const [path = '', anchor] = url.slice(prefix.length).split('#');
      const target = join(out, decodeURI(path), url.split('#')[0]!.endsWith('/') ? 'index.html' : '');
      expect(existsSync(target), `${page}: ${url}`).toBe(true);
      if (anchor) expect(readFileSync(target, 'utf8'), `${page}: ${url}`).toContain(`id="${anchor}"`);
      checked += 1;
    }
  }
  expect(checked).toBeGreaterThan(50);
}, 120_000);
