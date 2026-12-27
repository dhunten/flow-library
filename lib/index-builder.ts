import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeText } from './paths.ts';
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

/** One entry of search-index.json. Paths are relative to the site's base path. */
export interface IndexEntry {
  url: string;
  title: string;
  app: string;
  category: string;
  flowType: string;
  platform: Platform;
  capturedAt: string;
  screenCount: number;
  cover: string;
  coverWidth: number;
  coverHeight: number;
  /** Lowercase text that searches are matched against. */
  text: string;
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
        .filter((name) => name !== 'app.json')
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
export const mediaPath = (flow: LibraryFlow, file: string) => `media/${flow.app.slug}/${flow.id}/${file}`;

/** Build the search index, newest flow first. */
export function buildIndex(apps: LibraryApp[]): IndexEntry[] {
  return apps
    .flatMap((app) => app.flows)
    .sort(newestFirst)
    .map((flow) => {
      const cover = flow.screens[0]!;
      return {
        url: flowPath(flow),
        title: flow.title,
        app: flow.app.name,
        category: flow.app.category,
        flowType: flow.flowType,
        platform: flow.platform,
        capturedAt: flow.capturedAt,
        screenCount: flow.screens.length,
        cover: mediaPath(flow, cover.file),
        coverWidth: cover.width,
        coverHeight: cover.height,
        text: normalizeText(
          [
            flow.app.name,
            flow.title,
            flow.app.category,
            flow.flowType,
            flow.platform,
            ...flow.tags,
            ...flow.screens.map((screen) => screen.caption),
          ].join(' '),
        ),
      };
    });
}
