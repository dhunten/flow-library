import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { App, Flow, Platform, Screen } from './types.ts';
import { validateLibrary } from './validate.ts';
import { readWebp } from './webp.ts';

export interface LibraryScreen extends Screen {
  width: number;
  height: number;
}

export interface LibraryFlow extends Omit<Flow, 'screens'> {
  id: string;
  app: App;
  screens: LibraryScreen[];
}

export interface LibraryApp extends App {
  /** Newest first. */
  flows: LibraryFlow[];
}

/** One entry of flows.json. Paths are relative to the site's base path. */
export interface IndexEntry {
  url: string;
  title: string;
  app: string;
  icon: string;
  category: string;
  flowType: string;
  platform: Platform;
  capturedAt: string;
  screens: { src: string; width: number; height: number; alt: string }[];
}

const newestFirst = (a: LibraryFlow, b: LibraryFlow) =>
  b.capturedAt.localeCompare(a.capturedAt) || a.app.slug.localeCompare(b.app.slug) || a.id.localeCompare(b.id);

/** Read every app and flow under <root>/apps. Refuses to load an invalid library. */
export function loadLibrary(root: string): LibraryApp[] {
  const problems = validateLibrary(root);
  if (problems.length > 0) {
    throw new Error(`Invalid content:\n${problems.map((p) => `${p.file}: ${p.message}`).join('\n')}`);
  }

  const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
  return readdirSync(join(root, 'apps'))
    .map((slug) => {
      const appDir = join(root, 'apps', slug);
      const app: App = json(join(appDir, 'app.json'));
      const flows = readdirSync(appDir)
        .filter((name) => name !== 'app.json' && name !== 'icon.webp')
        .map((id): LibraryFlow => {
          const flow: Flow = json(join(appDir, id, 'flow.json'));
          const screens = flow.screens.map((screen) => {
            const { width, height } = readWebp(readFileSync(join(appDir, id, screen.file)));
            return { ...screen, width, height };
          });
          return { ...flow, id, app, screens };
        })
        .sort(newestFirst);
      return { ...app, flows };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

export const flowPath = (flow: LibraryFlow) => `apps/${flow.app.slug}/${flow.id}/`;
export const iconPath = (app: App) => `media/${app.slug}/icon.webp`;
export const mediaPath = (flow: LibraryFlow, file: string) => `media/${flow.app.slug}/${flow.id}/${file}`;

/** Build the index the home page filters, newest flow first. */
export function buildIndex(apps: LibraryApp[]): IndexEntry[] {
  return apps
    .flatMap((app) => app.flows)
    .sort(newestFirst)
    .map((flow) => ({
      url: flowPath(flow),
      title: flow.title,
      app: flow.app.name,
      icon: iconPath(flow.app),
      category: flow.app.category,
      flowType: flow.flowType,
      platform: flow.platform,
      capturedAt: flow.capturedAt,
      screens: flow.screens.map(({ file, width, height, alt }) => ({ src: mediaPath(flow, file), width, height, alt })),
    }));
}
