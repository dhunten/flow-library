// Usage: node scripts/publish-submission.ts <submission folder>
// Runs in the "publish" job, the only one with write access. Uses no npm
// packages, and passes every value as a separate argument, never via a shell.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { problemComment, readResult, readSubmission } from '../lib/submission.ts';

const dir = process.argv[2];
const { GITHUB_EVENT_PATH: eventPath, GITHUB_REPOSITORY: repo } = process.env;
if (!dir || !eventPath || !repo) throw new Error('Missing submission folder, GITHUB_EVENT_PATH or GITHUB_REPOSITORY');

const event = JSON.parse(readFileSync(eventPath, 'utf8'));
const issue = Number(event.issue.number);
const base = String(event.repository.default_branch);
const run = (command: string, args: string[]) => execFileSync(command, args, { encoding: 'utf8' }).trim();
const comment = (body: string) => run('gh', ['api', `repos/${repo}/issues/${issue}/comments`, '-f', `body=${body}`]);

const result = readResult(dir);
if (!result.ok) {
  comment(problemComment(result.problems));
  console.error('The submission has problems. They were posted on the issue.');
  process.exit(1);
}

const { flowDir, files } = readSubmission(dir);
const branch = `submission/issue-${issue}`;
if (run('git', ['ls-remote', '--heads', 'origin', branch])) {
  comment(`The branch \`${branch}\` already exists. Delete it, then remove the \`approved\` label and add it again to retry.`);
  console.error(`Branch ${branch} already exists.`);
  process.exit(1);
}

for (const file of files) {
  mkdirSync(dirname(file), { recursive: true });
  copyFileSync(join(dir, file), file);
}
run('git', ['checkout', '-b', branch]);
run('git', ['add', '--', ...files]);
run('git', [
  '-c', 'user.name=github-actions[bot]',
  '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com',
  'commit', '-m', `Add ${flowDir}`,
]);
run('git', ['push', 'origin', branch]);

const url = run('gh', [
  'api', `repos/${repo}/pulls`,
  '-f', `title=Add ${flowDir}`,
  '-f', `head=${branch}`,
  '-f', `base=${base}`,
  '-f', `body=Closes #${issue}\n\nMade from the issue form. The images were converted to WebP, their metadata was removed, and the content check passed.\n\nBefore merging, look at every image for personal data and confidential content.`,
  '--jq', '.html_url',
]);
console.log(`Opened ${url}`);
