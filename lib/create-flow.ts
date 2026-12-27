import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { MAX_IMAGE_BYTES, MAX_SCREENS, slugify } from './paths.ts';
import { checkApp, checkFlow } from './schemas.ts';
import type { App, Flow } from './types.ts';

/** Problems the contributor can fix, one readable message each. */
export class SubmissionError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(problems.join('\n'));
    this.problems = problems;
  }
}

export interface NewFlow {
  app: Omit<App, 'slug'>;
  /** Needed for an app that is not in the library yet. */
  icon?: Buffer;
  flow: Omit<Flow, 'screens'>;
  images: { data: Buffer; caption: string; alt: string }[];
}

/** Path relative to the project root -> file contents. */
export type NewFiles = Map<string, Buffer>;

export function readExistingApp(root: string, appName: string): App | undefined {
  const slug = slugify(appName);
  const path = join(root, 'apps', slug, 'app.json');
  return slug && existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined;
}

/**
 * Turn flow details and raw images into the files for a new flow folder.
 * An app that is already in the library keeps its app.json and icon.
 */
export async function createFlow(root: string, input: NewFlow): Promise<NewFiles> {
  const existing = readExistingApp(root, input.app.name);
  const app: App = existing ?? {
    name: input.app.name,
    slug: slugify(input.app.name),
    category: input.app.category,
    website: input.app.website,
  };
  const flowSlug = slugify(input.flow.title);

  const problems: string[] = [];
  if (!app.slug) problems.push('The app name needs at least one letter from a to z or a number, because it is used as the folder name.');
  if (!flowSlug) problems.push('The flow title needs at least one letter from a to z or a number, because it is used as the folder name.');
  if (!existing && !input.icon) problems.push('An app icon is needed, because this app is not in the library yet.');
  if (input.images.length > MAX_SCREENS) problems.push(`A flow can have at most ${MAX_SCREENS} screens.`);

  const flow: Flow = {
    ...input.flow,
    screens: input.images.map(({ caption, alt }, i) => ({
      file: `${String(i + 1).padStart(2, '0')}-${slugify(caption, 40) || 'screen'}.webp`,
      caption,
      alt,
    })),
  };
  if (app.slug && !existing) problems.push(...checkApp(app).map((message) => `App details: ${message}`));
  problems.push(...checkFlow(flow).map((message) => `Flow details: ${message}`));
  if (problems.length > 0) throw new SubmissionError(problems);

  const dir = `apps/${app.slug}/${flowSlug}-${flow.platform}-${flow.capturedAt.slice(0, 7)}`;
  if (existsSync(join(root, dir))) {
    throw new SubmissionError([`${dir} already exists. Use a different flow title.`]);
  }

  const files: NewFiles = new Map();
  if (!existing && input.icon) {
    files.set(`apps/${app.slug}/app.json`, toJson(app));
    try {
      files.set(`apps/${app.slug}/icon.webp`, await toIcon(input.icon));
    } catch (error) {
      problems.push(`App icon: ${(error as Error).message}`);
    }
  }
  files.set(`${dir}/flow.json`, toJson(flow));
  for (const [i, image] of input.images.entries()) {
    try {
      files.set(`${dir}/${flow.screens[i]!.file}`, await toWebp(image.data));
    } catch (error) {
      problems.push(`Screenshot ${i + 1}: ${(error as Error).message}`);
    }
  }
  if (problems.length > 0) throw new SubmissionError(problems);
  return files;
}

export function writeFiles(root: string, files: NewFiles): void {
  for (const [path, data] of files) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), data);
  }
}

const MAX_WIDTH = 1080;

const toJson = (value: unknown) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);

/**
 * Only PNG, JPEG and WebP go on to the image decoder. In particular this keeps
 * out SVG, which can reference other files.
 */
export function isSupportedImage(data: Buffer): boolean {
  const head = data.toString('latin1', 0, 12);
  return (
    head.startsWith('\x89PNG\r\n\x1a\n') ||
    head.startsWith('\xff\xd8\xff') ||
    (head.startsWith('RIFF') && head.endsWith('WEBP'))
  );
}

/** Make a 256 px square icon, cropping the longer side. */
export async function toIcon(data: Buffer): Promise<Buffer> {
  if (!isSupportedImage(data)) throw new Error('not a PNG, JPEG or WebP image');
  return sharp(data, { limitInputPixels: 50_000_000 })
    .autoOrient()
    .resize(256, 256, { fit: 'cover' })
    .toColourspace('srgb')
    .webp({ quality: 90 })
    .toBuffer()
    .catch(() => {
      throw new Error('the image is damaged or larger than 50 megapixels');
    });
}

/** Convert to WebP under the size limit. sharp drops all metadata by default. */
export async function toWebp(data: Buffer): Promise<Buffer> {
  if (!isSupportedImage(data)) throw new Error('not a PNG, JPEG or WebP image');

  for (const scale of [1, 0.8, 0.65, 0.5, 0.35]) {
    const { data: pixels, info } = await sharp(data, { limitInputPixels: 50_000_000 })
      .autoOrient()
      .resize({ width: Math.round(MAX_WIDTH * scale), height: 16_000, fit: 'inside', withoutEnlargement: true })
      .toColourspace('srgb')
      .raw()
      .toBuffer({ resolveWithObject: true })
      .catch(() => {
        throw new Error('the image is damaged or larger than 50 megapixels');
      });
    for (const quality of [85, 72, 60]) {
      const output = await sharp(pixels, { raw: { width: info.width, height: info.height, channels: info.channels } })
        .webp({ quality, smartSubsample: true })
        .toBuffer();
      if (output.length <= MAX_IMAGE_BYTES) return output;
    }
  }
  throw new Error(`could not be reduced to ${MAX_IMAGE_BYTES / 1024} KB; crop it or split it into two screens`);
}
