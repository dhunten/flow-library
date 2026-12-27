import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateLibrary } from '../lib/validate.ts';
import { readWebp } from '../lib/webp.ts';
import { FLOW, library, png, type Tree, validApp, validFlow, webp, webpWithExif } from './helpers.ts';
import sharp from 'sharp';

const problems = async (overrides: Tree) =>
  validateLibrary(await library(overrides)).map((p) => `${p.file}: ${p.message}`);

describe('validateLibrary', () => {
  it('accepts a valid library', async () => expect(await problems({})).toEqual([]));
  it('accepts the sample apps', () => expect(validateLibrary(resolve('.'))).toEqual([]));

  const cases: [string, () => Tree | Promise<Tree>, string][] = [
    ['missing app.json', () => ({ 'apps/my-app/app.json': undefined }), 'apps/my-app/app.json: required file is missing'],
    ['missing icon', () => ({ 'apps/my-app/icon.webp': undefined }), 'apps/my-app/icon.webp: required file is missing'],
    ['icon that is not square', async () => ({ 'apps/my-app/icon.webp': await webp(256, 200) }), 'icon is 256 x 200 px; it must be square'],
    ['tiny icon', async () => ({ 'apps/my-app/icon.webp': await webp(32, 32) }), 'between 128 and 512 px'],
    ['icon metadata', async () => ({ 'apps/my-app/icon.webp': await webpWithExif() }), 'apps/my-app/icon.webp: contains EXIF'],
    ['missing flow.json', () => ({ [`${FLOW}/flow.json`]: undefined }), `${FLOW}/flow.json: required file is missing`],
    ['broken JSON', () => ({ [`${FLOW}/flow.json`]: '{ "title": ' }), `${FLOW}/flow.json: not valid JSON`],
    ['schema error', () => ({ 'apps/my-app/app.json': { ...validApp(), category: 'x' } }), 'apps/my-app/app.json: "category" is "x"'],
    ['slug mismatch', () => ({ 'apps/my-app/app.json': { ...validApp(), slug: 'other' } }), 'the folder is named "my-app"'],
    ['app folder name', () => ({ 'apps/My_App/app.json': validApp() }), 'apps/My_App: app folder names'],
    ['flow folder name', () => ({ 'apps/my-app/signup/flow.json': validFlow() }), 'apps/my-app/signup: flow folders must be named'],
    ['month 13', () => ({ 'apps/my-app/a-ios-2026-13/flow.json': validFlow() }), 'flow folders must be named'],
    ['platform mismatch', () => ({ [`${FLOW}/flow.json`]: { ...validFlow(), platform: 'android' } }), 'the folder name says "ios"'],
    ['month mismatch', () => ({ [`${FLOW}/flow.json`]: { ...validFlow(), capturedAt: '2026-02-01' } }), 'the folder name says "2026-01"'],
    ['missing image', () => ({ [`${FLOW}/02-email.webp`]: undefined }), `${FLOW}/02-email.webp: listed in flow.json but the file does not exist`],
    ['orphaned image', async () => ({ [`${FLOW}/03-extra.webp`]: await webp() }), `${FLOW}/03-extra.webp: not listed under "screens"`],
    ['image name', async () => ({ [`${FLOW}/Screen 3.webp`]: await webp() }), 'image names must look like'],
    ['PNG file', async () => ({ [`${FLOW}/03-a.png`]: await png() }), `${FLOW}/03-a.png: only flow.json and .webp`],
    ['PNG renamed to .webp', async () => ({ [`${FLOW}/01-welcome.webp`]: await png() }), 'not a WebP image; renaming'],
    ['EXIF', async () => ({ [`${FLOW}/01-welcome.webp`]: await webpWithExif() }), 'contains EXIF metadata'],
    ['data after the image', async () => ({ [`${FLOW}/01-welcome.webp`]: Buffer.concat([await webp(), Buffer.from('hi')]) }), 'extra data after the image'],
    ['truncated image', async () => ({ [`${FLOW}/01-welcome.webp`]: (await webp()).subarray(0, 40) }), 'damaged WebP'],
    ['large image', () => ({ [`${FLOW}/01-welcome.webp`]: Buffer.alloc(200 * 1024 + 1) }), 'image is 201 KB; the limit is 200 KB'],
    ['nested folder', () => ({ [`${FLOW}/more/a.txt`]: 'x' }), `${FLOW}/more: must be a regular file`],
    ['stray file in app', () => ({ 'apps/my-app/notes.txt': 'x' }), 'apps/my-app/notes.txt: unexpected file'],
    ['stray file in apps', () => ({ 'apps/.DS_Store': 'x' }), 'apps/.DS_Store: unexpected file'],
    ['app without flows', () => ({ 'apps/empty/app.json': { ...validApp(), slug: 'empty' } }), 'apps/empty: this app has no flows'],
    ['TODO text', () => ({ [`${FLOW}/flow.json`]: { ...validFlow(), screens: validFlow().screens.map((s) => ({ ...s, alt: 'TODO: describe' })) } }), 'still says TODO'],
    ['numbering gap', async () => ({
      [`${FLOW}/flow.json`]: { ...validFlow(), screens: [validFlow().screens[0], { file: '03-b.webp', caption: 'b', alt: 'b' }] },
      [`${FLOW}/03-b.webp`]: await webp(), [`${FLOW}/02-email.webp`]: undefined,
    }), 'should start with "02-"'],
  ];
  it.each(cases)('reports %s', async (_name, overrides, message) => {
    expect((await problems(await overrides())).join('\n')).toContain(message);
  });

  it('refuses symbolic links', async () => {
    const root = await library({ [`${FLOW}/01-welcome.webp`]: undefined, [`${FLOW}/flow.json`]: undefined });
    symlinkSync('/etc/passwd', join(root, FLOW, '01-welcome.webp'));
    symlinkSync('/etc/passwd', join(root, FLOW, 'flow.json'));
    const files = validateLibrary(root).filter((p) => p.message.includes('regular file')).map((p) => p.file);
    expect(files.sort()).toEqual([`${FLOW}/01-welcome.webp`, `${FLOW}/flow.json`]);
  });

  it('does not crash on odd JSON', async () => {
    for (const data of ['null', '[]', '{"screens":[null,1]}', '{"screens":{}}']) {
      expect((await problems({ [`${FLOW}/flow.json`]: data })).length).toBeGreaterThan(0);
    }
  });
});

describe('readWebp', () => {
  it('reads the size of lossy, lossless and transparent images', async () => {
    const source = () => sharp({ create: { width: 123, height: 45, channels: 4, background: { r: 1, g: 2, b: 3, alpha: 0.5 } } });
    for (const image of [await webp(123, 45), await source().webp({ lossless: true }).toBuffer(), await source().webp().toBuffer()]) {
      expect(readWebp(image)).toEqual({ width: 123, height: 45, metadata: [] });
    }
  });
});

describe('npm run validate', () => {
  const script = resolve('scripts/validate.ts');
  const env = { ...process.env, GITHUB_ACTIONS: '', GITHUB_STEP_SUMMARY: '' };

  it('passes for a valid library', async () => {
    expect(execFileSync('node', [script], { cwd: await library(), env, encoding: 'utf8' })).toContain('are valid');
  });

  it('fails with annotations and a summary that content cannot break out of', async () => {
    const root = await library({
      [`${FLOW}/flow.json`]: { ...validFlow(), platform: 'x\n::set-output name=a::b\n```' },
      [`${FLOW}/a\n::warning::x.png`]: 'x',
      'summary.md': '',
    });
    const summary = join(root, 'summary.md');
    const run = spawnSync('node', [script], { cwd: root, env: { ...env, GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: summary }, encoding: 'utf8' });
    expect(run.status).toBe(1);
    const lines = run.stdout.trim().split('\n');
    expect(lines.every((line) => line.startsWith('::error file='))).toBe(true);
    expect(run.stdout).toContain('it must be one of: ios, android');
    expect(readFileSync(summary, 'utf8').match(/```/g)).toHaveLength(2);
  });
});
