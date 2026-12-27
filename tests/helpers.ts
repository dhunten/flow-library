import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { afterEach } from 'vitest';

export const validApp = () => ({ name: 'My App', slug: 'my-app', category: 'finance', website: 'https://example.com' });

export const validFlow = () => ({
  title: 'Sign up',
  flowType: 'sign-up',
  platform: 'ios',
  capturedAt: '2026-01-15',
  contributor: 'octocat',
  tags: ['email'],
  screens: [
    { file: '01-welcome.webp', caption: 'Welcome', alt: 'Welcome screen' },
    { file: '02-email.webp', caption: 'Enter email', alt: 'Email form' },
  ],
});

const blank = (width = 40, height = 80) => sharp({ create: { width, height, channels: 3, background: '#3a7' } });
export const png = (width?: number, height?: number) => blank(width, height).png().toBuffer();
export const webp = (width?: number, height?: number) => blank(width, height).webp().toBuffer();
export const jpegWithExif = () => blank().withExif({ IFD0: { Copyright: 'Jo Secret' } }).jpeg().toBuffer();
export const webpWithExif = () => blank().withExif({ IFD0: { Copyright: 'Jo Secret' } }).webp().toBuffer();
export const noise = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#888', noise: { type: 'gaussian', mean: 128, sigma: 60 } } }).png().toBuffer();

export const FLOW = 'apps/my-app/sign-up-ios-2026-01';

const created: string[] = [];
afterEach(() => {
  for (const dir of created.splice(0)) rmSync(dir, { recursive: true, force: true });
});

export function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'flow-library-'));
  created.push(dir);
  return dir;
}

export type Tree = Record<string, string | Buffer | object | undefined>;

/** Write files into a new folder. Objects are stored as JSON, undefined is skipped. */
export function writeTree(tree: Tree): string {
  const root = tempDir();
  for (const [path, content] of Object.entries(tree)) {
    if (content === undefined) continue;
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof content === 'string' || Buffer.isBuffer(content) ? content : JSON.stringify(content));
  }
  return root;
}

/** A valid library with one app and one flow, plus any overrides. */
export async function library(overrides: Tree = {}): Promise<string> {
  return writeTree({
    'apps/my-app/app.json': validApp(),
    'apps/my-app/icon.webp': await webp(256, 256),
    [`${FLOW}/flow.json`]: validFlow(),
    [`${FLOW}/01-welcome.webp`]: await webp(),
    [`${FLOW}/02-email.webp`]: await webp(),
    ...overrides,
  });
}
