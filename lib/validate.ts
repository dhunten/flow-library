import { type Dirent, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { FLOW_DIR_RE, MAX_IMAGE_BYTES, SCREEN_FILE_RE, SLUG_RE } from './paths.ts';
import { checkApp, checkFlow } from './schemas.ts';
import type { App, Flow } from './types.ts';
import { readWebp, type WebpInfo } from './webp.ts';

export interface Problem {
  /** Path relative to the project root, with forward slashes. */
  file: string;
  message: string;
}

/** Check everything under <root>/apps. An empty result means the library is valid. */
export function validateLibrary(root: string): Problem[] {
  const problems: Problem[] = [];
  const report = (file: string, message: string) => problems.push({ file, message });

  if (!existsSync(join(root, 'apps'))) {
    report('apps', 'folder not found');
    return problems;
  }

  for (const entry of list(root, 'apps')) {
    const path = `apps/${entry.name}`;
    if (!entry.isDirectory()) {
      report(path, 'unexpected file; apps/ may only contain one folder per app');
    } else if (!SLUG_RE.test(entry.name)) {
      report(path, 'app folder names may only use lowercase letters, numbers and single hyphens, like "my-app"');
    } else {
      validateApp(root, entry.name, report);
    }
  }
  return problems;
}

type Report = (file: string, message: string) => void;

function list(root: string, path: string): Dirent[] {
  return readdirSync(join(root, path), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
}

/** Read and parse a JSON file, reporting anything that goes wrong. */
function readJson(root: string, path: string, entry: Dirent | undefined, report: Report): unknown {
  if (!entry) {
    report(path, 'required file is missing');
    return undefined;
  }
  // Also rejects symbolic links, which could point outside the repository.
  if (!entry.isFile()) {
    report(path, 'must be a regular file');
    return undefined;
  }
  try {
    return JSON.parse(readFileSync(join(root, path), 'utf8'));
  } catch (error) {
    report(path, `not valid JSON: ${(error as Error).message}`);
    return undefined;
  }
}

function validateApp(root: string, slug: string, report: Report): void {
  const dir = `apps/${slug}`;
  const entries = list(root, dir);
  const appPath = `${dir}/app.json`;
  const data = readJson(root, appPath, entries.find((e) => e.name === 'app.json'), report);
  if (data !== undefined) {
    const errors = checkApp(data);
    for (const message of errors) report(appPath, message);
    if (errors.length === 0 && (data as App).slug !== slug) {
      report(appPath, `"slug" is "${(data as App).slug}" but the folder is named "${slug}"; they must match`);
    }
  }

  const iconPath = `${dir}/icon.webp`;
  const icon = entries.find((e) => e.name === 'icon.webp');
  if (!icon) {
    report(iconPath, 'required file is missing; add the app icon as a square WebP image');
  } else if (!icon.isFile()) {
    report(iconPath, 'must be a regular file');
  } else {
    const info = checkImage(join(root, iconPath), iconPath, report);
    if (info && (info.width !== info.height || info.width < 128 || info.width > 512)) {
      report(iconPath, `icon is ${info.width} x ${info.height} px; it must be square and between 128 and 512 px`);
    }
  }

  let flows = 0;
  for (const entry of entries) {
    if (entry.name === 'app.json' || entry.name === 'icon.webp') continue;
    const path = `${dir}/${entry.name}`;
    if (!entry.isDirectory()) {
      report(path, 'unexpected file; an app folder may only contain app.json, icon.webp and flow folders');
      continue;
    }
    flows += 1;
    validateFlow(root, path, entry.name, report);
  }
  if (flows === 0) report(dir, 'this app has no flows; add at least one flow folder');
}

function validateFlow(root: string, dir: string, name: string, report: Report): void {
  const named = FLOW_DIR_RE.exec(name);
  if (!named) {
    report(dir, 'flow folders must be named <flow>-<platform>-<yyyy-mm>, like "sign-up-ios-2026-01" (platform: ios or android)');
  }

  const entries = list(root, dir);
  const flowPath = `${dir}/flow.json`;
  const data = readJson(root, flowPath, entries.find((e) => e.name === 'flow.json'), report);
  const errors = data === undefined ? [] : checkFlow(data);
  for (const message of errors) report(flowPath, message);

  if (data !== undefined && errors.length === 0) {
    const flow = data as Flow;
    if (named && named[2] !== flow.platform) {
      report(flowPath, `"platform" is "${flow.platform}" but the folder name says "${named[2]}"`);
    }
    if (named && !flow.capturedAt.startsWith(named[3]!)) {
      report(flowPath, `"capturedAt" is "${flow.capturedAt}" but the folder name says "${named[3]}"`);
    }
    checkScreens(flow, flowPath, report);
  }

  // Compare files with flow.json even when other fields are wrong, so that
  // contributors see every problem at once.
  const referenced = data === undefined ? undefined : screenFiles(data);
  const present = new Set(entries.map((entry) => entry.name));
  for (const file of referenced ?? []) {
    if (SCREEN_FILE_RE.test(file) && !present.has(file)) {
      report(`${dir}/${file}`, 'listed in flow.json but the file does not exist');
    }
  }

  for (const entry of entries) {
    if (entry.name === 'flow.json') continue;
    const path = `${dir}/${entry.name}`;
    if (!entry.isFile()) {
      report(path, 'must be a regular file; flow folders cannot contain folders or links');
    } else if (!entry.name.endsWith('.webp')) {
      report(path, 'only flow.json and .webp images are allowed here; convert other image types to WebP');
    } else {
      if (!SCREEN_FILE_RE.test(entry.name)) {
        report(path, 'image names must look like "01-welcome.webp": two digits, a hyphen, then lowercase letters, numbers and hyphens');
      }
      if (referenced && !referenced.has(entry.name)) {
        report(path, 'not listed under "screens" in flow.json; add it there or delete the file');
      }
      checkImage(join(root, path), path, report);
    }
  }
}

function screenFiles(data: unknown): Set<string> | undefined {
  const screens = (data as Partial<Flow> | null)?.screens;
  if (!Array.isArray(screens)) return undefined;
  return new Set(screens.map((screen) => screen?.file).filter((file) => typeof file === 'string'));
}

function checkScreens(flow: Flow, flowPath: string, report: Report): void {
  flow.screens.forEach((screen, i) => {
    const expected = String(i + 1).padStart(2, '0');
    if (!screen.file.startsWith(`${expected}-`)) {
      report(flowPath, `"screens[${i}].file" is "${screen.file}" but should start with "${expected}-"; number the screens in order from 01 with no gaps`);
    }
    for (const field of ['caption', 'alt'] as const) {
      if (/^todo\b/i.test(screen[field])) {
        report(flowPath, `"screens[${i}].${field}" still says TODO; replace it with a real ${field === 'alt' ? 'description of the image' : 'caption'}`);
      }
    }
  });
}

function checkImage(absolutePath: string, path: string, report: Report): WebpInfo | undefined {
  const { size } = statSync(absolutePath);
  if (size > MAX_IMAGE_BYTES) {
    report(path, `image is ${Math.ceil(size / 1024)} KB; the limit is ${MAX_IMAGE_BYTES / 1024} KB`);
    return undefined;
  }
  try {
    const info = readWebp(readFileSync(absolutePath));
    const { metadata } = info;
    if (metadata.length > 0) {
      report(path, `contains ${metadata.join(' and ')} metadata, which can reveal personal data such as location; strip it (npm run add-flow does this for you)`);
    }
    return info;
  } catch (error) {
    report(path, (error as Error).message);
    return undefined;
  }
}
