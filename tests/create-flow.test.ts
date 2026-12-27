import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createFlow, type NewFlow, toWebp, writeFiles } from '../lib/create-flow.ts';
import { slugify } from '../lib/paths.ts';
import { validateLibrary } from '../lib/validate.ts';
import { readWebp } from '../lib/webp.ts';
import { jpegWithExif, library, noise, png, tempDir, validApp, validFlow } from './helpers.ts';

const input = async (changes: Partial<NewFlow> = {}): Promise<NewFlow> => {
  const { screens: _screens, ...flow } = validFlow();
  return {
    app: { ...validApp(), name: 'New App' },
    icon: await png(300, 200),
    flow: { ...flow, platform: 'ios', title: 'Log in: "quick"' },
    images: [{ data: await jpegWithExif(), caption: 'Log in', alt: 'Form' }, { data: await png(), caption: '登録', alt: 'Done' }],
    ...changes,
  };
};

describe('createFlow', () => {
  it('creates files that pass validation, for a new and an existing app', async () => {
    const root = await library();
    const first = await createFlow(root, await input());
    writeFiles(root, first);
    expect(readWebp(first.get('apps/new-app/icon.webp')!)).toEqual({ width: 256, height: 256, metadata: [] });
    const second = await createFlow(root, await input({ app: { ...validApp() } }));
    writeFiles(root, second);
    expect(validateLibrary(root)).toEqual([]);
    expect([...second.keys()]).toEqual([
      'apps/my-app/log-in-quick-ios-2026-01/flow.json',
      'apps/my-app/log-in-quick-ios-2026-01/01-log-in.webp',
      'apps/my-app/log-in-quick-ios-2026-01/02-screen.webp',
    ]);
  });

  it('explains bad input and refuses to overwrite', async () => {
    const root = await library();
    await expect(createFlow(root, await input({ icon: undefined }))).rejects.toThrow('An app icon is needed');
    await expect(createFlow(root, await input({ icon: Buffer.from('<svg/>') }))).rejects.toThrow('App icon: not a PNG');
    await expect(createFlow(root, await input({ app: { ...validApp(), name: '!!!' } }))).rejects.toThrow('app name needs at least one letter');
    await expect(createFlow(root, await input({ images: [{ data: Buffer.from('<svg/>'), caption: 'a', alt: 'b' }] }))).rejects.toThrow('Screenshot 1: not a PNG, JPEG or WebP');
    writeFiles(root, await createFlow(root, await input()));
    await expect(createFlow(root, await input())).rejects.toThrow('already exists');
  });
});

describe('toWebp', () => {
  it('strips metadata and fits large images into the limit', async () => {
    expect(readWebp(await toWebp(await jpegWithExif())).metadata).toEqual([]);
    const output = await toWebp(await noise(1500, 1500));
    expect(output.length).toBeLessThanOrEqual(200 * 1024);
    expect(readWebp(output).width).toBeLessThanOrEqual(1080);
  });
});

it('slugify never returns an invalid slug', () => {
  expect(slugify('  Café -- Menü! ')).toBe('cafe-menu');
  expect(slugify('a'.repeat(59) + ' bcd')).toBe('a'.repeat(59));
  expect(slugify('日本')).toBe('');
});

describe('npm run add-flow', () => {
  const run = (cwd: string, args: string[]) => spawnSync('node', [resolve('scripts/add-flow.ts'), ...args], { cwd, encoding: 'utf8', env: { ...process.env, INIT_CWD: cwd } });

  it('scaffolds a flow in natural file order', async () => {
    const root = await library();
    mkdirSync(join(root, 'shots'));
    for (const name of ['10-done.png', '2-enter_email.png', '1.png']) writeFileSync(join(root, 'shots', name), await png());
    const result = run(root, ['--images', 'shots', '--app', 'My App', '--title', 'Log in', '--type', 'login', '--platform', 'android', '--date', '2026-05-01', '--contributor', '@octocat', '--tags', 'Dark mode, sso']);
    expect(result.stderr).toBe('');
    const flow = JSON.parse(readFileSync(join(root, 'apps/my-app/log-in-android-2026-05/flow.json'), 'utf8'));
    expect(flow.screens.map((s: { file: string }) => s.file)).toEqual(['01-screen.webp', '02-enter-email.webp', '03-done.webp']);
    expect(flow.tags).toEqual(['dark-mode', 'sso']);
    // The only thing left to do is to replace the TODO descriptions.
    const left = validateLibrary(root);
    expect(left).toHaveLength(3);
    expect(left.every((p) => p.message.includes('TODO'))).toBe(true);
  });

  it('lists missing options when it cannot ask', () => {
    const result = run(tempDir(), ['--app', 'X']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Missing --images, --category, --website, --icon, --title');
  });
});
