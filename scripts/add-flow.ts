// Usage: npm run add-flow -- --images <folder> [options]
import { readdirSync, readFileSync } from 'node:fs';
import { parse, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { createFlow, readExistingApp, SubmissionError, writeFiles } from '../lib/create-flow.ts';
import { parseTags } from '../lib/issue.ts';
import { CATEGORIES, FLOW_TYPES, PLATFORMS } from '../lib/schemas.ts';
import type { Platform } from '../lib/types.ts';

const HELP = `Create a flow from a folder of images.

  npm run add-flow -- --images <folder> [options]

Images are added in file name order, so name them 1.png, 2.png and so on.
You are asked for anything you leave out.

  --images        folder of PNG, JPEG or WebP screenshots
  --app           app name
  --category      ${CATEGORIES.join(', ')}
  --website       https://...
  --icon          image of the app icon, cropped to a square
  --title         flow title, like "Sign up with email"
  --type          ${FLOW_TYPES.join(', ')}
  --platform      ${PLATFORMS.join(', ')}
  --date          capture date, YYYY-MM-DD
  --contributor   your GitHub username
  --app-version   optional
  --tags          optional, separated by commas

--category, --website and --icon are only needed for an app that is not in the library yet.`;

const string = { type: 'string' } as const;

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      images: string, app: string, category: string, website: string, icon: string, title: string, type: string,
      platform: string, date: string, contributor: string, 'app-version': string, tags: string,
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) return console.log(HELP);

  const prompt = process.stdin.isTTY ? createInterface({ input: process.stdin, output: process.stdout }) : undefined;
  const missing: string[] = [];
  const ask = async (flag: Exclude<keyof typeof values, 'help'>, question: string, choices?: string[]) => {
    let answer = values[flag]?.trim() ?? '';
    if (!prompt && !answer) missing.push(`--${flag}`);
    while (prompt && (!answer || (choices && !choices.includes(answer)))) {
      if (answer) console.log(`"${answer}" is not one of the choices.`);
      if (choices) console.log(`Choices: ${choices.join(', ')}`);
      answer = (await prompt.question(`${question}: `)).trim();
    }
    return answer;
  };

  const folder = await ask('images', 'Folder of screenshots');
  const name = await ask('app', 'App name');
  const existing = readExistingApp(process.cwd(), name);
  if (existing) console.log(`Adding to ${existing.name}, which is already in the library.`);
  const category = existing?.category ?? (await ask('category', 'App category', CATEGORIES));
  const website = existing?.website ?? (await ask('website', 'App website (https://...)'));
  const iconFile = existing ? '' : await ask('icon', 'Image of the app icon');
  const title = await ask('title', 'Flow title, like "Sign up with email"');
  const flowType = await ask('type', 'Flow type', FLOW_TYPES);
  const platform = await ask('platform', 'Platform', PLATFORMS);
  const capturedAt = await ask('date', 'Date captured (YYYY-MM-DD)');
  const contributor = (await ask('contributor', 'Your GitHub username')).replace(/^@/, '');
  prompt?.close();
  if (missing.length > 0) throw new SubmissionError([`Missing ${missing.join(', ')}. Run with --help to see all options.`]);

  // npm changes the working directory; INIT_CWD is where the user ran it.
  const from = process.env.INIT_CWD ?? process.cwd();
  const dir = resolve(from, folder);
  const names = readImageNames(dir);
  const files = await createFlow(process.cwd(), {
    app: { name, category, website },
    ...(iconFile && { icon: readIcon(resolve(from, iconFile)) }),
    flow: {
      title,
      flowType,
      platform: platform as Platform,
      ...(values['app-version'] && { appVersion: values['app-version'].trim() }),
      capturedAt,
      contributor,
      tags: parseTags(values.tags ?? ''),
    },
    images: names.map((file) => ({
      data: readFileSync(resolve(dir, file)),
      caption: captionFrom(file),
      alt: 'TODO: describe what this screen shows',
    })),
  });
  writeFiles(process.cwd(), files);

  const flowJson = [...files.keys()].find((path) => path.endsWith('/flow.json'));
  console.log(`\nCreated ${files.size} files:`);
  for (const path of files.keys()) console.log(`  ${path}`);
  console.log(`\nNext:\n  1. Edit ${flowJson}: improve each caption and replace every TODO.\n  2. Check every image for personal data.\n  3. Run npm run validate`);
}

function readIcon(path: string): Buffer {
  try {
    return readFileSync(path);
  } catch {
    throw new SubmissionError([`Cannot read the icon ${path}`]);
  }
}

function readImageNames(dir: string): string[] {
  let all: string[];
  try {
    all = readdirSync(dir);
  } catch {
    throw new SubmissionError([`Cannot read the folder ${dir}`]);
  }
  const names = all
    .filter((file) => /\.(png|jpe?g|webp)$/i.test(file) && !file.startsWith('.'))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  if (names.length === 0) throw new SubmissionError([`No PNG, JPEG or WebP images found in ${dir}`]);
  return names;
}

/** "02_enter-email.png" -> "Enter email" */
function captionFrom(file: string): string {
  const words = parse(file).name.replace(/^\d+[\s._-]*/, '').replace(/[\s._-]+/g, ' ').trim();
  return words ? words[0]!.toUpperCase() + words.slice(1) : 'Screen';
}

try {
  await main();
} catch (error) {
  const known = error instanceof SubmissionError || String((error as { code?: string }).code).startsWith('ERR_PARSE_ARGS');
  if (!known) throw error;
  console.error((error as Error).message);
  process.exitCode = 1;
}
