import { SubmissionError, type NewFlow } from './create-flow.ts';
import { oneLine, slugify } from './paths.ts';
import type { Platform } from './types.ts';

/** Field labels, exactly as in .github/ISSUE_TEMPLATE/add-flow.yml. */
export const LABELS = {
  appName: 'App name',
  category: 'App category',
  website: 'App website',
  icon: 'App icon',
  title: 'Flow title',
  flowType: 'Flow type',
  platform: 'Platform',
  appVersion: 'App version',
  capturedAt: 'Date captured',
  tags: 'Tags',
  screenshots: 'Screenshots',
  captions: 'Captions and descriptions',
  rules: 'Contributor rules',
} as const;

type Field = keyof typeof LABELS;

export interface Submission extends Omit<NewFlow, 'images' | 'icon'> {
  iconUrl?: string;
  screens: { url: string; caption: string; alt: string }[];
}

// The only address images are ever downloaded from.
const ATTACHMENT = 'https://github\\.com/user-attachments/assets/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const IMAGE_RE = /!\[[^\]]*\]\(([^)\s]*)[^)]*\)|<img\b[^>]*?\bsrc\s*=\s*"([^"]*)"[^>]*>/gi;
const ATTACHMENT_RE = new RegExp(`^${ATTACHMENT}$`);

/** Read an issue made with the "Add a flow" form. The body is untrusted. */
export function parseIssue(body: string, author: string): Submission {
  const fields = splitFields(body);
  const problems: string[] = [];

  for (const [field, label] of Object.entries(LABELS) as [Field, string][]) {
    if (field !== 'icon' && field !== 'appVersion' && field !== 'tags' && !fields[field]) {
      problems.push(`"${label}" is empty or its heading is missing. Use the "Add a flow" form and keep its headings.`);
    }
  }
  if (problems.length > 0) throw new SubmissionError(problems);

  const rules = fields.rules.split('\n').filter((line) => line.startsWith('- ['));
  if (rules.length === 0 || rules.some((line) => !/^- \[x\]/i.test(line))) {
    problems.push('All contributor rules have to be ticked.');
  }

  const icons = imageUrls(fields.icon);
  if (fields.icon && (icons.length !== 1 || !ATTACHMENT_RE.test(icons[0]!))) {
    problems.push('The "App icon" box must contain exactly one uploaded image. Drag the file into the box instead of linking to it.');
  }

  const urls = imageUrls(fields.screenshots);
  if (urls.length === 0) problems.push('No screenshots found. Drag the image files into the "Screenshots" box and wait for the upload to finish.');
  urls.forEach((url, i) => {
    if (!ATTACHMENT_RE.test(url)) problems.push(`Screenshot ${i + 1} is not an uploaded image. Drag the file into the box instead of linking to it.`);
  });

  const lines = fields.captions.split('\n').map((line) => line.trim()).filter(Boolean);
  if (urls.length > 0 && lines.length !== urls.length) {
    problems.push(`There are ${urls.length} screenshots but ${lines.length} caption lines. Write one line per screenshot, in the same order.`);
  }
  const texts = lines.map((line, i) => {
    const at = line.indexOf('|');
    const caption = (at < 0 ? line : line.slice(0, at)).trim();
    const alt = at < 0 ? '' : line.slice(at + 1).trim();
    if (!caption || !alt) {
      problems.push(`Caption line ${i + 1} ("${oneLine(line, 60)}") must be written as: caption | description of the image`);
    }
    return { caption, alt };
  });
  if (problems.length > 0) throw new SubmissionError(problems);

  return {
    app: { name: fields.appName, category: fields.category, website: fields.website },
    ...(icons[0] && { iconUrl: icons[0] }),
    flow: {
      title: fields.title,
      flowType: fields.flowType,
      platform: fields.platform as Platform,
      ...(fields.appVersion && { appVersion: fields.appVersion }),
      capturedAt: fields.capturedAt,
      contributor: author,
      tags: parseTags(fields.tags),
    },
    screens: urls.map((url, i) => ({ url, ...texts[i]! })),
  };
}

const imageUrls = (text: string) => [...text.matchAll(IMAGE_RE)].map((match) => match[1] ?? match[2] ?? '');

/** "Dark mode, email" -> ["dark-mode", "email"] */
export function parseTags(text: string): string[] {
  return [...new Set(text.split(',').map((tag) => slugify(tag, 30)).filter(Boolean))];
}

function splitFields(body: string): Record<Field, string> {
  const byHeading = new Map((Object.entries(LABELS) as [Field, string][]).map(([field, label]) => [`### ${label}`, field]));
  const collected = Object.fromEntries(Object.keys(LABELS).map((field) => [field, [] as string[]])) as Record<Field, string[]>;
  const seen = new Set<Field>();
  let current: Field | undefined;

  for (const line of body.replaceAll('\r\n', '\n').split('\n')) {
    const field = byHeading.get(line.trimEnd());
    if (field) {
      if (seen.has(field)) throw new SubmissionError([`The heading "${LABELS[field]}" appears twice.`]);
      seen.add(field);
      current = field;
    } else if (current) {
      collected[current].push(line);
    }
  }
  return Object.fromEntries(
    Object.entries(collected).map(([field, lines]) => {
      const text = lines.join('\n').trim();
      return [field, text === '_No response_' ? '' : text];
    }),
  ) as Record<Field, string>;
}
