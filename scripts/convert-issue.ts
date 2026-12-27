// Usage: node scripts/convert-issue.ts <output folder>
// Runs in the read-only "convert" job. Reads the issue from the event file, so
// its text never passes through a shell.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createFlow, SubmissionError, writeFiles } from '../lib/create-flow.ts';
import { parseIssue } from '../lib/issue.ts';
import { MAX_SCREENS } from '../lib/paths.ts';
import { RESULT_FILE, type Result } from '../lib/submission.ts';
import { validateLibrary } from '../lib/validate.ts';

const MAX_DOWNLOAD_BYTES = 10 * 1024 * 1024;

const out = process.argv[2];
const eventPath = process.env.GITHUB_EVENT_PATH;
if (!out || !eventPath) throw new Error('Usage: GITHUB_EVENT_PATH=event.json node scripts/convert-issue.ts <output folder>');

mkdirSync(out, { recursive: true });
let result: Result;
try {
  await convert(out, JSON.parse(readFileSync(eventPath, 'utf8')).issue);
  result = { ok: true };
  console.log('Submission converted.');
} catch (error) {
  if (!(error instanceof SubmissionError)) throw error;
  result = { ok: false, problems: error.problems };
  console.log(`Submission has ${error.problems.length} problem(s). They will be posted on the issue.`);
}
writeFileSync(join(out, RESULT_FILE), JSON.stringify(result));

async function convert(outDir: string, issue: { body: string | null; user: { login: string } }): Promise<void> {
  const root = process.cwd();
  const { app, iconUrl, flow, screens } = parseIssue(issue.body ?? '', issue.user.login);
  if (screens.length > MAX_SCREENS) throw new SubmissionError([`A flow can have at most ${MAX_SCREENS} screens.`]);

  const images = [];
  for (const [i, { url, caption, alt }] of screens.entries()) {
    images.push({ data: await download(url, `Screenshot ${i + 1}`), caption, alt });
  }
  const icon = iconUrl ? await download(iconUrl, 'App icon') : undefined;
  const files = await createFlow(root, { app, ...(icon && { icon }), flow, images });

  // Check the result against the whole library with the same rules as a PR.
  writeFiles(root, files);
  const problems = validateLibrary(root);
  if (problems.length > 0) throw new SubmissionError(problems.map((p) => `${p.file}: ${p.message}`));
  writeFiles(outDir, files);
}

async function download(url: string, what: string): Promise<Buffer> {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) }).catch(() => undefined);
  if (!response?.ok || !response.body) {
    throw new SubmissionError([`${what} could not be downloaded. Upload it again.`]);
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_DOWNLOAD_BYTES) throw new SubmissionError([`${what} is larger than 10 MB.`]);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
