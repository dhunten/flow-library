// The files passed from the read-only "convert" job to the "publish" job.
// The publish job has write access and installs no packages, so this module
// only uses Node built-ins and paths.ts.
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FLOW_DIR_RE, MAX_IMAGE_BYTES, SCREEN_FILE_RE, SLUG_RE } from './paths.ts';

export const RESULT_FILE = 'result.json';

export type Result = { ok: true } | { ok: false; problems: string[] };

/**
 * List the files of a converted submission. The convert job handled untrusted
 * images, so nothing it produced is trusted here: anything other than one
 * flow folder with the expected file names is refused.
 */
export function readSubmission(dir: string): { flowDir: string; files: string[] } {
  const files: string[] = [];
  const walk = (path: string) => {
    for (const name of readdirSync(join(dir, path))) {
      const child = path ? `${path}/${name}` : name;
      const stat = lstatSync(join(dir, child));
      if (stat.isDirectory()) walk(child);
      else if (!stat.isFile()) throw new Error('Submission contains something other than files and folders');
      else if (stat.size > MAX_IMAGE_BYTES) throw new Error('Submission contains a file over the size limit');
      else if (child !== RESULT_FILE) files.push(child);
    }
  };
  walk('');

  const flowDirs = new Set<string>();
  const appSlugs = new Set<string>();
  for (const file of files) {
    const [apps, slug = '', second = '', third, ...rest] = file.split('/');
    const isApp = (second === 'app.json' || second === 'icon.webp') && third === undefined;
    const isFlow =
      FLOW_DIR_RE.test(second) && third !== undefined && (third === 'flow.json' || SCREEN_FILE_RE.test(third));
    if (apps !== 'apps' || !SLUG_RE.test(slug) || rest.length > 0 || !(isApp || isFlow)) {
      throw new Error('Submission contains an unexpected file name');
    }
    appSlugs.add(slug);
    if (isFlow) flowDirs.add(`apps/${slug}/${second}`);
  }
  if (flowDirs.size !== 1 || appSlugs.size !== 1) throw new Error('Submission must contain exactly one flow');
  return { flowDir: [...flowDirs][0]!, files };
}

export function readResult(dir: string): Result {
  const result = JSON.parse(readFileSync(join(dir, RESULT_FILE), 'utf8'));
  if (result?.ok === true) return { ok: true };
  const problems = Array.isArray(result?.problems) ? result.problems.map(String) : [];
  return { ok: false, problems };
}

/** Problems can quote the issue, so they go in a code block that cannot be closed early. */
export function problemComment(problems: string[]): string {
  const lines = problems
    .slice(0, 50)
    .map((problem) => `- ${problem.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069`]+/gu, ' ').slice(0, 400)}`);
  return [
    'This submission could not be converted:',
    '',
    '```text',
    ...lines,
    '```',
    '',
    'Edit the issue to fix this. A maintainer can then remove the `approved` label and add it again to retry.',
  ].join('\n');
}
